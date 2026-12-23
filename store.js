// Pizzaabend – Zustand der App und alle Änderungen daran (speichert sofort in IndexedDB)
import * as db from './db.js';
import { kindOf } from './drawings.js';

export const S = {
  settings: null, // Darstellung, Töne …
  device: null, // Modus (single/dual), Rolle (bake/order), Raumcode
  day: null, // aktueller Backtag mit Bestellungen
  ings: [], // alle Zutaten (Single/Backgerät)
  remote: null, // Bestellgerät: Zutaten vom Backgerät
  log: null, // Bestellgerät: verschickte Bestellungen
  conn: { state: 'off', peers: 0, note: '' },
};

const bus = new EventTarget();
export const on = (ev, fn) => bus.addEventListener(ev, (e) => fn(e.detail));
export const emit = (ev, detail) => bus.dispatchEvent(new CustomEvent(ev, { detail }));

export async function loadAll() {
  S.settings = db.normSettings(await db.kvGet('settings'));
  S.device = db.normDevice(await db.kvGet('device'));
  S.day = db.normDay(await db.kvGet('day'));
  S.remote = db.normRemote(await db.kvGet('remote'));
  S.log = db.normOrderLog(await db.kvGet('orderlog'));
  S.ings = (await db.getAll('ingredients')).map(db.normIngredient).filter(Boolean);
  if (!S.ings.length && !(await db.kvGet('seeded'))) {
    S.ings = db.seedIngredients();
    for (const i of S.ings) await db.put('ingredients', i);
    await db.kvSet('seeded', true);
  }
  await db.kvSet('day', S.day);
}

export const saveSettings = () => db.kvSet('settings', S.settings);
export const saveDevice = () => db.kvSet('device', S.device);
export const saveDay = () => db.kvSet('day', S.day);
const saveLog = () => db.kvSet('orderlog', S.log);

export const isOrderDevice = () => S.device.mode === 'dual' && S.device.role === 'order';
export const isBakeDevice = () => S.device.mode === 'dual' && S.device.role === 'bake';

// ---------- Zutaten ----------
export function sortIngs(list) {
  return [...list].sort((a, b) => (b.uses - a.uses) || (b.lastUsed - a.lastUsed) || a.name.localeCompare(b.name, 'de'));
}

// ---------- Belag-Reihenfolge ----------
// Vorschlag nach Namen, solange der Platz nicht selbst sortiert wurde (pos/posCold an der Zutat)
const key = (name) => name.toLowerCase().replace(/[^a-zäöüß]/g, '');
const HOT_ORDER = ['Tomatensauce', 'Parmesan', 'Mozzarella', 'Basilikum', 'Gorgonzola', 'Knoblauch', 'Champignons', 'Paprika', 'Rote Zwiebeln',
  'Mais', 'Ananas', 'Kochschinken', 'Salami', "'Nduja", 'Thunfisch', 'Sardellen', 'Kirschtomaten', 'Schwarze Oliven', 'Peperoncini'].map(key);
const COLD_ORDER = ['Rucola', 'Prosciutto crudo', 'Burrata', 'Parmesansplitter', 'Basilikum'].map(key);
const LAST = 1e6; // unbekannte und neue Zutaten: ans Ende ihres Blocks
function rank(ing, cold) {
  const own = cold ? ing.posCold : ing.pos;
  if (own !== null && own !== undefined) return own;
  const k = key(ing.name);
  const i = (cold ? COLD_ORDER : HOT_ORDER).indexOf(k);
  return i < 0 ? LAST : (i + 1) * 10;
}
// Alle Zutaten eines Blocks in Belag-Reihenfolge (für die Sortierliste)
export const topList = (cold) => S.ings.filter((i) => i.cold === cold)
  .sort((a, b) => rank(a, cold) - rank(b, cold) || a.created - b.created);
// Zutaten einer Pizza sortieren: erst Ofen, dann kalt – sortiert wird erst beim Anzeigen
export function sortItems(items) {
  if (!opt('topOrder')) return items;
  const known = isOrderDevice() ? S.remote.list : S.ings;
  const r = new Map(items.map((it) => [it, rank(known.find((x) => x.id === it.id) || known.find((x) => x.name === it.name) || it, !!it.cold)]));
  return [...items].sort((a, b) => (!!a.cold - !!b.cold) || (r.get(a) - r.get(b)));
}
export async function saveTopOrder(ids, cold) {
  const f = cold ? 'posCold' : 'pos';
  for (const [n, id] of ids.entries()) {
    const i = S.ings.find((x) => x.id === id);
    if (i) { i[f] = (n + 1) * 10; await db.put('ingredients', i); }
  }
  emit('ings');
}
// Zurück zum Vorschlag; liefert den alten Stand für „Rückgängig“
export async function resetTopOrder() {
  const before = S.ings.map(({ id, pos, posCold }) => ({ id, pos, posCold }));
  await applyTopOrder(before.map(({ id }) => ({ id, pos: null, posCold: null })));
  return before;
}
export async function applyTopOrder(list) {
  for (const { id, pos, posCold } of list) {
    const i = S.ings.find((x) => x.id === id);
    if (i) { i.pos = pos; i.posCold = posCold; await db.put('ingredients', i); }
  }
  emit('ings');
}

// Zeichnungen statt Emojis für alle Zutaten, zu denen es eine passende gibt; liefert den alten Stand für „Rückgängig“
export async function useDrawings() {
  const before = [];
  for (const i of S.ings) {
    const k = kindOf(i.name);
    if (i.draw || k === 'emoji') continue;
    before.push(i.id);
    i.draw = k;
    await db.put('ingredients', i);
  }
  emit('ings');
  return before;
}
export async function dropDrawings(ids) {
  for (const i of S.ings) if (ids.includes(i.id)) { i.draw = ''; await db.put('ingredients', i); }
  emit('ings');
}

// ---------- Schalter ----------
// Bestell-Schalter kommen am Bestellgerät von der Küche; eine ältere Küche schickt keine → Verhalten wie früher
const OLD_OPTS = { selTop: false, topOrder: false, noteStep: true, guestLock: false };
export const opt = (k) => (isOrderDevice() ? (S.remote.opts || OLD_OPTS)[k] : S.settings[k]);
export const orderOpts = () => ({ selTop: S.settings.selTop, topOrder: S.settings.topOrder, noteStep: S.settings.noteStep, guestLock: S.settings.guestLock });

// Zutaten, aus denen Gäste wählen können
export function menuIngs() {
  const list = isOrderDevice() ? S.remote.list : S.ings.filter((i) => i.avail);
  return sortIngs(list);
}

export async function upsertIng(raw) {
  const i = db.normIngredient(raw);
  const idx = S.ings.findIndex((x) => x.id === i.id);
  if (idx >= 0) S.ings[idx] = i; else S.ings.push(i);
  await db.put('ingredients', i);
  emit('ings');
  return i;
}
export async function deleteIng(id) {
  const i = S.ings.find((x) => x.id === id);
  S.ings = S.ings.filter((x) => x.id !== id);
  await db.del('ingredients', id);
  emit('ings');
  return i;
}
export function patchIng(id, patch) {
  const i = S.ings.find((x) => x.id === id);
  if (i) return upsertIng({ ...i, ...patch });
}
export async function setAllAvail(on) {
  for (const i of S.ings) { i.avail = on; await db.put('ingredients', i); }
  emit('ings');
}

export function setRemote(msg) {
  const newDay = S.remote.dayId && msg.dayId && S.remote.dayId !== msg.dayId;
  S.remote = db.normRemote({ dayId: msg.dayId, list: msg.list, opts: msg.opts, at: Date.now() });
  db.kvSet('remote', S.remote);
  if (newDay) { S.log.list = S.log.list.filter((o) => !o.acked); saveLog(); emit('log'); }
  emit('remote');
}

// ---------- Backtag ----------
export function setPhase(p) {
  S.day.phase = p;
  saveDay();
  emit('phase');
}

export const queued = () => S.day.orders.filter((o) => o.status === 'queued');
export const ovenList = () => S.day.orders.filter((o) => o.status === 'oven').sort((a, b) => a.ovenAt - b.ovenAt);
export const doneList = () => S.day.orders.filter((o) => o.status === 'done').sort((a, b) => a.doneAt - b.doneAt);
export const current = () => queued()[0] || null;
export const findOrder = (id) => S.day.orders.find((o) => o.id === id);

export function newOrder({ guest, items, note, pizzaName }) {
  return db.normOrder({ id: db.uid(), guest, items, note, pizzaName, createdAt: Date.now(), status: 'queued' });
}

// Bestellung auf diesem Gerät (Single-Modus oder am Backgerät)
export function addOrder(o, remote = false) {
  const n = db.normOrder(o);
  if (!n) return false;
  if (findOrder(n.id)) return true; // schon da (doppelt gesendet) → trotzdem bestätigen
  n.status = 'queued';
  n.checked = {};
  n.ovenAt = null;
  n.doneAt = null;
  n.seq = ++S.day.seq;
  if (remote) { n.src = 'remote'; n.receivedAt = Date.now(); }
  S.day.orders.push(n);
  saveDay();
  emit('orders', { added: n.id, remote });
  return true;
}

export function updateOrder(id, patch) {
  const o = findOrder(id);
  if (!o) return;
  Object.assign(o, patch);
  saveDay();
  emit('orders', { changed: id });
}

export function deleteOrder(id) {
  const idx = S.day.orders.findIndex((o) => o.id === id);
  if (idx < 0) return null;
  const [o] = S.day.orders.splice(idx, 1);
  saveDay();
  emit('orders', { removed: id });
  return { o, idx };
}
export function reinsertOrder({ o, idx }) {
  if (findOrder(o.id)) return;
  S.day.orders.splice(Math.min(idx, S.day.orders.length), 0, o);
  saveDay();
  emit('orders', { changed: o.id });
}

export function toggleCheck(orderId, itemId) {
  const o = findOrder(orderId);
  if (!o) return false;
  if (o.checked[itemId]) delete o.checked[itemId]; else o.checked[itemId] = true;
  saveDay();
  return !!o.checked[itemId];
}

// Belegt → in den Ofen (zu zweit backen)
export function markOven(id) {
  const o = findOrder(id);
  if (!o) return;
  o.status = 'oven';
  o.ovenAt = Date.now();
  saveDay();
  emit('orders', { oven: id });
}

export function markDone(id) {
  const o = findOrder(id);
  if (!o) return;
  o.status = 'done';
  o.doneAt = Date.now();
  saveDay();
  emit('orders', { done: id });
}

// Gebackene Pizza zurück an den Anfang der Warteschlange
export function restore(id) {
  const o = findOrder(id);
  if (!o) return;
  o.status = 'queued';
  o.ovenAt = null;
  o.doneAt = null;
  const rest = S.day.orders.filter((x) => x !== o);
  const first = rest.findIndex((x) => x.status === 'queued');
  rest.splice(first < 0 ? rest.length : first, 0, o);
  S.day.orders = rest;
  saveDay();
  emit('orders', { restored: id });
}
// „Zurück“: den letzten Schritt zurücknehmen – „Fertig“ (→ Ofen bzw. Warteschlange) oder „Ab in den Ofen“ (→ belegen)
export function undoLastStep() {
  const at = (o) => (o.status === 'done' ? o.doneAt : o.ovenAt);
  const o = [...ovenList(), ...doneList()].reduce((best, x) => (!best || at(x) >= at(best) ? x : best), null);
  if (!o) return null;
  if (o.status === 'done' && o.ovenAt && S.settings.duo) {
    o.status = 'oven';
    o.doneAt = null;
    saveDay();
    emit('orders', { oven: o.id });
    return { o, to: 'oven' };
  }
  restore(o.id);
  return { o, to: 'queue' };
}

export function reorderQueue(ids) {
  const q = ids.map(findOrder).filter((o) => o && o.status === 'queued');
  const rest = queued().filter((o) => !q.includes(o));
  S.day.orders = [...S.day.orders.filter((o) => o.status !== 'queued'), ...q, ...rest];
  saveDay();
  emit('orders', { reordered: true });
}

// Würfeln: Reihenfolge der noch nicht gebackenen Pizzen mischen.
// Eine bereits angefangene Pizza (etwas abgehakt) bleibt vorne.
export function shuffleQueue() {
  const q = queued();
  const keep = q.length && Object.keys(q[0].checked).length ? [q.shift()] : [];
  for (let i = q.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [q[i], q[j]] = [q[j], q[i]];
  }
  reorderQueue([...keep, ...q].map((o) => o.id));
}

// ---------- Bestellgerät: Postausgang ----------
export const outbox = () => S.log.list.filter((o) => !o.acked);
export function logOrder(o) {
  S.log.list.push({ ...o, acked: false });
  saveLog();
  emit('log');
}
export function ackOrder(id) {
  const o = S.log.list.find((x) => x.id === id);
  if (!o || o.acked) return;
  o.acked = true;
  saveLog();
  emit('log');
  emit('acked', id);
}
export function clearLog() {
  S.log.list = S.log.list.filter((o) => !o.acked);
  saveLog();
  emit('log');
}

// ---------- Statistik & neuer Backtag ----------
export function stats(orders = S.day.orders) {
  const n = orders.length;
  const ingCount = new Map();
  const guests = new Map();
  for (const o of orders) {
    guests.set(o.guest, (guests.get(o.guest) || 0) + 1);
    for (const it of o.items) {
      const e = ingCount.get(it.name) || { item: it, n: 0 };
      e.n++;
      ingCount.set(it.name, e);
    }
  }
  const ranked = [...ingCount.values()].sort((a, b) => b.n - a.n);
  // „Mutigste Pizza“: viele und vor allem seltene Zutaten
  let bold = null;
  let boldScore = -1;
  for (const o of orders) {
    const score = o.items.reduce((s, it) => s + (1 - (ingCount.get(it.name).n - 1) / Math.max(1, n)), 0)
      + (o.items.some((it) => /ananas|chili|peperon|nduja|sardell/i.test(it.name)) ? 1.5 : 0);
    if (score > boldScore) { boldScore = score; bold = o; }
  }
  const topGuest = [...guests.entries()].sort((a, b) => b[1] - a[1])[0];
  const veg = orders.filter((o) => o.items.every((it) => it.cat !== 'meat')).length;
  return { n, guests: guests.size, top: ranked.slice(0, 3), bold, topGuest, veg };
}

export async function newDay() {
  const d = S.day;
  const now = Date.now();
  if (d.orders.length) {
    await db.put('history', db.normHistory({ id: d.id, startedAt: d.startedAt, endedAt: now, orders: d.orders }));
  }
  const counts = new Map();
  for (const o of d.orders) for (const it of o.items) counts.set(it.id, (counts.get(it.id) || 0) + 1);
  for (const i of S.ings) {
    const byName = d.orders.reduce((s, o) => s + o.items.filter((it) => it.id !== i.id && it.name === i.name).length, 0);
    const c = (counts.get(i.id) || 0) + byName;
    if (c) {
      i.uses += c;
      i.lastUsed = now;
      await db.put('ingredients', i);
    }
  }
  S.day = db.normDay({ phase: 1 });
  await saveDay();
  emit('ings');
  emit('day');
}
