// Pizzaabend – Gerätekopplung Bestellgerät ↔ Backgerät (WebRTC über PeerJS, ohne Konto/Datenbank)
//
// Das Backgerät ist der Master. Es meldet sich beim öffentlichen PeerJS-Vermittlungsserver unter
// „pizzaabend-<Raumcode>“ an. Das Bestellgerät verbindet sich direkt dorthin.
// Nachrichten (JSON):
//   Bestellgerät → Backgerät: hello · order {order} · ping
//   Backgerät → Bestellgerät: ings {list, dayId, opts} · ack {id} · pong   (opts = Bestell-Schalter, ab Datenversion 2)
// Bestellungen bleiben im Postausgang des Bestellgeräts, bis ein „ack“ kommt (eindeutige IDs –
// doppelt ankommende Bestellungen erkennt das Backgerät und bestätigt sie nur erneut).
import { S, on, emit, addOrder, saveDay, setRemote, ackOrder, outbox, menuIngs, orderOpts } from './store.js';
import { SCHEMA } from './db.js';

const PREFIX = 'pizzaabend-v1-';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // ohne I, O, 0, 1 (Verwechslungsgefahr)
export const ROOM_LEN = 5;

export function newRoom() {
  const b = crypto.getRandomValues(new Uint8Array(ROOM_LEN));
  return Array.from(b, (x) => ALPHABET[x % ALPHABET.length]).join('');
}
export function cleanRoom(s) {
  return (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}
export function joinLink(room) {
  return location.origin + location.pathname.replace(/index\.html$/, '') + '#join=' + room;
}
export function roomFromText(text) {
  const t = String(text || '');
  const m = t.match(/join=([A-Za-z0-9]{4,6})/) || t.trim().match(/^([A-Za-z0-9]{4,6})$/);
  return m ? cleanRoom(m[1]) : '';
}

let peer = null;
let conn = null; // Bestellgerät: Verbindung zum Backgerät
const conns = new Map(); // Backgerät: verbundene Bestellgeräte
let retryTimer = null;
let retryDelay = 1000;
let pingTimer = null;
let lastSeen = 0;
let idTaken = 0;
let gen = 0; // erhöht sich bei jedem Neustart – alte Rückrufe werden ignoriert

function setConn(state, extra = {}) {
  S.conn = { ...S.conn, note: '', ...extra, state };
  emit('conn', S.conn);
}
const send = (c, msg) => { try { if (c?.open) c.send(msg); } catch { /* Verbindung weg */ } };

export function stop() {
  gen++;
  clearTimeout(retryTimer);
  clearInterval(pingTimer);
  retryTimer = null;
  pingTimer = null;
  for (const { c } of conns.values()) try { c.close(); } catch { /* egal */ }
  conns.clear();
  try { conn?.close(); } catch { /* egal */ }
  conn = null;
  try { peer?.destroy(); } catch { /* egal */ }
  peer = null;
  setConn('off', { peers: 0 });
}

export function start() {
  stop();
  const d = S.device;
  if (d.mode !== 'dual' || !d.room) return;
  if (!window.Peer) { setConn('error', { note: 'Verbindungsbaustein fehlt' }); return; }
  if (!navigator.onLine) { setConn('offline', { note: 'Kein Internet' }); return; }
  if (d.role === 'bake') startBake(); else startOrder();
}

function restartLater(note) {
  const my = gen;
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => { if (my === gen) start(); }, retryDelay);
  retryDelay = Math.min(retryDelay * 2, 15000);
  if (note !== undefined) S.conn.note = note;
}

// Nach Sperrbildschirm, Funkloch oder Neuladen: Verbindung prüfen und ggf. neu aufbauen
export function kick() {
  if (!S.device || S.device.mode !== 'dual' || !S.device.room) return;
  retryDelay = 1000;
  if (!peer || peer.destroyed) { start(); return; }
  if (peer.disconnected) { try { peer.reconnect(); } catch { start(); } return; }
  if (S.device.role === 'order') {
    if (!conn?.open) connectToBake();
    else send(conn, { t: 'ping' });
  }
}
addEventListener('online', kick);
addEventListener('offline', () => { if (S.device?.mode === 'dual') setConn('offline', { note: 'Kein Internet' }); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') kick(); });
addEventListener('pageshow', kick);

function commonPeerEvents(my) {
  peer.on('disconnected', () => {
    if (my !== gen) return;
    // Verbindung zum Vermittlungsserver weg – direkte Verbindungen können weiterlaufen
    setTimeout(() => { if (my === gen && peer && !peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch { restartLater(); } }, 1500);
  });
  peer.on('close', () => { if (my === gen) restartLater(); });
}

// ---------- Backgerät ----------
function bakeState() {
  const n = conns.size;
  setConn(n ? 'on' : (peer?.open ? 'wait' : 'connecting'), { peers: n, note: n ? '' : S.conn.note });
}

function startBake() {
  const my = gen;
  setConn('connecting');
  peer = new window.Peer(PREFIX + S.device.room, { debug: 0 });
  commonPeerEvents(my);
  peer.on('open', () => { if (my !== gen) return; retryDelay = 1000; idTaken = 0; bakeState(); });
  peer.on('connection', (c) => { if (my === gen) attachBake(c); });
  peer.on('error', (err) => {
    if (my !== gen) return;
    if (err.type === 'unavailable-id') {
      // Code noch vom letzten Start belegt (dauert ein paar Sekunden) – oder anderes Gerät nutzt ihn
      idTaken++;
      restartLater(idTaken > 4 ? 'Code ist belegt – läuft die App noch auf einem anderen Gerät als Backgerät?' : 'Code wird freigegeben …');
      setConn('connecting', { note: S.conn.note });
    } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
      setConn('offline', { note: 'Vermittlungsserver nicht erreichbar' });
      restartLater();
    }
  });
  clearInterval(pingTimer);
  pingTimer = setInterval(() => {
    // stille Bestellgeräte (z. B. Akku leer) nach 25 s austragen
    const now = Date.now();
    for (const [id, e] of conns) if (now - e.last > 25000) { try { e.c.close(); } catch { /* egal */ } conns.delete(id); }
    bakeState();
  }, 5000);
}

function attachBake(c) {
  c.on('open', () => {
    conns.set(c.peer, { c, last: Date.now() });
    bakeState();
    send(c, ingsMsg());
  });
  c.on('data', (m) => {
    const e = conns.get(c.peer);
    if (e) e.last = Date.now();
    if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') send(c, { t: 'pong' });
    else if (m.t === 'hello') send(c, ingsMsg());
    else if (m.t === 'order' && m.order?.id) {
      // Erst quittieren, wenn die Bestellung sicher im Speicher des Backgeräts liegt
      if (addOrder(m.order, true)) saveDay().then(() => send(c, { t: 'ack', id: m.order.id }), () => {});
    }
  });
  const gone = () => { if (conns.get(c.peer)?.c === c) conns.delete(c.peer); bakeState(); };
  c.on('close', gone);
  c.on('error', gone);
}

function ingsMsg() {
  return {
    t: 'ings',
    schema: SCHEMA,
    dayId: S.day.id,
    opts: orderOpts(),
    list: menuIngs().map(({ id, name, cat, cold, std, icon, draw, pos, posCold, uses, lastUsed }) => ({ id, name, cat, cold, std, icon, draw, pos, posCold, uses, lastUsed, schema: SCHEMA })),
  };
}
function broadcastIngs() {
  if (S.device.role !== 'bake') return;
  const m = ingsMsg();
  for (const { c } of conns.values()) send(c, m);
}
on('ings', broadcastIngs);
on('settings', broadcastIngs);
on('day', broadcastIngs);

// ---------- Bestellgerät ----------
function startOrder() {
  const my = gen;
  setConn('connecting');
  peer = new window.Peer({ debug: 0 });
  commonPeerEvents(my);
  peer.on('open', () => { if (my === gen) connectToBake(); });
  peer.on('error', (err) => {
    if (my !== gen) return;
    if (err.type === 'peer-unavailable') {
      setConn('off', { note: 'Backgerät nicht gefunden – ist die App dort offen?' });
      reconnectLater();
    } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
      setConn('offline', { note: 'Vermittlungsserver nicht erreichbar' });
      restartLater();
    }
  });
  clearInterval(pingTimer);
  pingTimer = setInterval(() => {
    if (my !== gen) return;
    if (!conn?.open) return;
    if (Date.now() - lastSeen > 14000) { // keine Antwort mehr → neu verbinden
      try { conn.close(); } catch { /* egal */ }
      conn = null;
      setConn('off', { note: 'Verbindung unterbrochen' });
      connectToBake();
      return;
    }
    send(conn, { t: 'ping' });
  }, 4500);
}

function reconnectLater() {
  const my = gen;
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => { if (my === gen) connectToBake(); }, retryDelay);
  retryDelay = Math.min(retryDelay * 2, 10000);
}

function connectToBake() {
  if (!peer || peer.destroyed) { start(); return; }
  if (peer.disconnected) { try { peer.reconnect(); } catch { restartLater(); } return; }
  try { conn?.close(); } catch { /* egal */ }
  const my = gen;
  const c = peer.connect(PREFIX + S.device.room, { reliable: true });
  conn = c;
  if (S.conn.state !== 'on') setConn('connecting', { note: S.conn.note });
  const timeout = setTimeout(() => {
    if (my === gen && conn === c && !c.open) { try { c.close(); } catch { /* egal */ } conn = null; reconnectLater(); }
  }, 12000);
  c.on('open', () => {
    clearTimeout(timeout);
    if (my !== gen || conn !== c) return;
    lastSeen = Date.now();
    retryDelay = 1000;
    send(c, { t: 'hello', schema: SCHEMA });
    setConn('on', { peers: 1 });
  });
  c.on('data', (m) => {
    if (my !== gen || conn !== c) return;
    lastSeen = Date.now();
    if (!m || typeof m !== 'object') return;
    if (m.t === 'ings') { setRemote(m); flushOutbox(); } else if (m.t === 'ack') ackOrder(m.id);
  });
  const gone = () => {
    clearTimeout(timeout);
    if (my !== gen || conn !== c) return;
    conn = null;
    setConn('off', { note: 'Verbindung unterbrochen' });
    reconnectLater();
  };
  c.on('close', gone);
  c.on('error', gone);
}

export function flushOutbox() {
  if (!conn?.open) return false;
  for (const o of outbox()) {
    const { acked, ...order } = o;
    send(conn, { t: 'order', order });
  }
  return true;
}
export const isConnected = () => S.conn.state === 'on';
