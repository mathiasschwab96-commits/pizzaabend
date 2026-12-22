// Pizzaabend – Zustand der App und alle Änderungen daran (speichert sofort in IndexedDB)
import * as db from './db.js';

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
  S.remote = db.normRemote({ dayId: msg.dayId, list: msg.list, at: Date.now() });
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

export const queued = () => S.day.orders.filter((o) => o.status !== 'done');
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
  o.doneAt = null;
  const rest = S.day.orders.filter((x) => x !== o);
  const first = rest.findIndex((x) => x.status !== 'done');
  rest.splice(first < 0 ? rest.length : first, 0, o);
  S.day.orders = rest;
  saveDay();
  emit('orders', { restored: id });
}
export function undoLastDone() {
  const d = doneList();
  if (d.length) restore(d[d.length - 1].id);
  return d.length > 0;
}

export function reorderQueue(ids) {
  const q = ids.map(findOrder).filter((o) => o && o.status !== 'done');
  const rest = queued().filter((o) => !q.includes(o));
  S.day.orders = [...S.day.orders.filter((o) => o.status === 'done'), ...q, ...rest];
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
