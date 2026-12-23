// Pizzaabend – Speicher (IndexedDB), Datenversion und Sicherungen
//
// SCHEMA = Version des Datenformats. Jedes gespeicherte Objekt (Zutat, Backtag, Bestellung,
// vergangener Abend, Einstellungen, Sicherungsdatei) trägt `schema`. Ältere Daten werden beim
// Lesen über die norm…-Funktionen auf den aktuellen Stand gebracht; unbekannte Felder (z. B. aus
// einer neueren App-Version) bleiben dabei immer erhalten.
//
// Versionsgeschichte:
//   1 (App 1.0) – erste Version
//   2 (App 1.1) – Zutat: Platz beim Belegen (pos = vor dem Backen, posCold = nach dem Backen; null = Vorschlag
//                 der App), Bestellung: Zustand „oven“ mit ovenAt, Einstellungen: Schalter für Backen und
//                 Bestellen, Zutatenliste ans Bestellgerät mit opts, Sicherung enthält die Einstellungen
//   3 (App 1.2) – Zutat und Zutat in der Bestellung: gezeichnetes Symbol (draw = Schlüssel aus drawings.js;
//                 leer = wie bisher Emoji aus icon)
export const SCHEMA = 3;

import { kindOf } from './drawings.js';

const DB_NAME = 'pizzaabend';
const DB_VERSION = 1; // Aufbau der IndexedDB (Speicherbereiche) – unabhängig von SCHEMA

let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('ingredients')) db.createObjectStore('ingredients', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('history')) db.createObjectStore('history', { keyPath: 'id' });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return dbp;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    let out;
    const req = fn(t.objectStore(store));
    if (req) req.onsuccess = () => { out = req.result; };
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const getAll = (store) => tx(store, 'readonly', (s) => s.getAll());
export const put = (store, obj) => tx(store, 'readwrite', (s) => s.put(obj));
export const del = (store, id) => tx(store, 'readwrite', (s) => s.delete(id));
export async function kvGet(key) {
  const row = await tx('kv', 'readonly', (s) => s.get(key));
  return row ? row.value : undefined;
}
export const kvSet = (key, value) => put('kv', { key, value });

// ---------- Hilfen ----------
export const uid = () => (crypto.randomUUID ? crypto.randomUUID()
  : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v, d = 0) => (Number.isFinite(+v) && v !== null && v !== '' ? +v : d);
const numOrNull = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const sch = (o) => Math.max(SCHEMA, num(o.schema, 0)); // höhere Kennung aus neueren Versionen nie herabsetzen

// ---------- Normalisieren (= Migration auf den aktuellen Stand) ----------
export function normIngredient(raw) {
  const o = obj(raw);
  if (!o) return null;
  const name = str(o.name, 40);
  if (!name) return null;
  return {
    ...o,
    schema: sch(o),
    id: str(o.id, 80) || uid(),
    name,
    cat: o.cat === 'meat' ? 'meat' : 'veg', // 'veg' = Vegetarisch, 'meat' = Fleisch & Fisch
    cold: !!o.cold, // kommt erst nach dem Backen drauf
    std: !!o.std, // Standardzutat (bei neuen Bestellungen vorausgewählt)
    avail: !!o.avail, // heute vorhanden
    icon: str(o.icon, 16),
    draw: str(o.draw, 30), // gezeichnetes Symbol, hat Vorrang vor icon
    uses: Math.max(0, Math.round(num(o.uses))),
    lastUsed: num(o.lastUsed),
    created: num(o.created, Date.now()),
    pos: numOrNull(o.pos), // Platz beim Belegen; null = noch nicht selbst sortiert (Vorschlag nach Namen)
    posCold: numOrNull(o.posCold), // dasselbe für „nach dem Backen“
  };
}

// Zutat, wie sie in einer Bestellung steht (Kopie – Bestellungen bleiben lesbar, auch wenn die Zutat später geändert wird)
export function normItem(raw) {
  const o = obj(raw);
  if (!o || !str(o.name, 40)) return null;
  return { ...o, id: str(o.id, 80) || uid(), name: str(o.name, 40), icon: str(o.icon, 16), draw: str(o.draw, 30), cat: o.cat === 'meat' ? 'meat' : 'veg', cold: !!o.cold };
}

export function normOrder(raw) {
  const o = obj(raw);
  if (!o) return null;
  const items = (Array.isArray(o.items) ? o.items : []).map(normItem).filter(Boolean);
  const checked = {};
  for (const [k, v] of Object.entries(obj(o.checked) || {})) if (v) checked[k] = true;
  return {
    ...o,
    schema: sch(o),
    id: str(o.id, 80) || uid(),
    guest: str(o.guest, 30) || 'Gast',
    items,
    note: str(o.note, 300),
    pizzaName: str(o.pizzaName, 80),
    createdAt: num(o.createdAt, Date.now()),
    status: ['done', 'oven'].includes(o.status) ? o.status : 'queued', // queued → (oven →) done
    checked,
    ovenAt: o.status === 'oven' ? num(o.ovenAt, 0) || Date.now() : o.status === 'done' ? num(o.ovenAt, 0) || null : null,
    doneAt: o.status === 'done' ? num(o.doneAt, Date.now()) : null,
    seq: Math.max(0, Math.round(num(o.seq))),
  };
}

export function normDay(raw) {
  const o = obj(raw) || {};
  const orders = (Array.isArray(o.orders) ? o.orders : []).map(normOrder).filter(Boolean);
  return {
    ...o,
    schema: sch(o),
    id: str(o.id, 80) || uid(),
    startedAt: num(o.startedAt, Date.now()),
    phase: [1, 2, 3].includes(o.phase) ? o.phase : 1,
    orders,
    seq: Math.max(num(o.seq), ...orders.map((x) => x.seq), 0),
  };
}

export function normHistory(raw) {
  const o = obj(raw);
  if (!o) return null;
  return {
    ...o,
    schema: sch(o),
    id: str(o.id, 80) || uid(),
    startedAt: num(o.startedAt, Date.now()),
    endedAt: num(o.endedAt, Date.now()),
    orders: (Array.isArray(o.orders) ? o.orders : []).map(normOrder).filter(Boolean),
  };
}

export function normSettings(raw) {
  const o = obj(raw) || {};
  return {
    ...o,
    schema: sch(o),
    anim: o.anim !== false,
    sound: o.sound !== false,
    vibrate: o.vibrate !== false,
    theme: ['auto', 'light', 'dark'].includes(o.theme) ? o.theme : 'auto',
    // Backen
    duo: o.duo !== false, // zu zweit backen: „Im Ofen“ und „Jetzt belegen“ gleichzeitig
    topOrder: o.topOrder !== false, // Zutaten in Belag-Reihenfolge
    awake: o.awake !== false, // Bildschirm anlassen
    // Bestellen
    selTop: o.selTop !== false, // gewählte Zutaten oben sammeln
    noteStep: o.noteStep !== false, // Schritt „Wunsch“
    guestLock: o.guestLock === true, // Rechenaufgabe vor ⚙️
  };
}

export function normDevice(raw) {
  const o = obj(raw) || {};
  const mode = ['single', 'dual'].includes(o.mode) ? o.mode : null;
  return {
    ...o,
    schema: sch(o),
    mode, // null = noch nicht gewählt
    role: mode === 'dual' && ['bake', 'order'].includes(o.role) ? o.role : null,
    room: str(o.room, 8).toUpperCase(),
  };
}

// Bestellgerät: Zutatenliste vom Backgerät
export function normRemote(raw) {
  const o = obj(raw) || {};
  const opts = obj(o.opts); // Schalter vom Backgerät; null = Backgerät hat noch eine ältere Version
  return {
    ...o,
    schema: sch(o),
    dayId: str(o.dayId, 80),
    list: (Array.isArray(o.list) ? o.list : []).map(normIngredient).filter(Boolean),
    opts: opts ? { ...opts, selTop: opts.selTop !== false, topOrder: opts.topOrder !== false, noteStep: opts.noteStep !== false, guestLock: opts.guestLock === true } : null,
    at: num(o.at),
  };
}

// Bestellgerät: heute verschickte Bestellungen (acked = Backgerät hat den Empfang bestätigt)
export function normOrderLog(raw) {
  const o = obj(raw) || {};
  return {
    ...o,
    schema: sch(o),
    list: (Array.isArray(o.list) ? o.list : []).map((x) => {
      const n = normOrder(x);
      return n ? { ...n, acked: !!x.acked } : null;
    }).filter(Boolean),
  };
}

// ---------- Beispiel-Zutaten ----------
const SEED = [
  ['Tomatensauce', '🍅', 'veg', false, true],
  ['Mozzarella', '🧀', 'veg', false, true],
  ['Basilikum', '🌿', 'veg', false, true],
  ['Parmesan', '🧀', 'veg', false, true],
  ['Champignons', '🍄', 'veg', false, false],
  ['Schwarze Oliven', '🫒', 'veg', false, false],
  ['Paprika', '🫑', 'veg', false, false],
  ['Rote Zwiebeln', '🧅', 'veg', false, false],
  ['Kirschtomaten', '🍅', 'veg', false, false],
  ['Mais', '🌽', 'veg', false, false],
  ['Peperoncini', '🌶️', 'veg', false, false],
  ['Ananas', '🍍', 'veg', false, false],
  ['Gorgonzola', '🧀', 'veg', false, false],
  ['Knoblauch', '🧄', 'veg', false, false],
  ['Rucola', '🥬', 'veg', true, false],
  ['Burrata', '🤍', 'veg', true, false],
  ['Parmesansplitter', '🧀', 'veg', true, false],
  ['Salami', '🍕', 'meat', false, false],
  ['Kochschinken', '🍖', 'meat', false, false],
  ['Thunfisch', '🐟', 'meat', false, false],
  ['Sardellen', '🐟', 'meat', false, false],
  ["'Nduja", '🌶️', 'meat', false, false],
  ['Prosciutto crudo', '🥓', 'meat', true, false],
];
export function seedIngredients() {
  const now = Date.now();
  return SEED.map(([name, icon, cat, cold, std], i) => normIngredient({
    id: 'seed-' + i, name, icon, draw: kindOf(name), cat, cold, std, avail: i < 12 || i === 14 || i === 17 || i === 18 || i === 22,
    uses: 0, lastUsed: 0, created: now + i,
  }));
}

// ---------- Sicherung ----------
export async function exportBackup(withHistory) {
  const data = {
    app: 'pizzaabend',
    schema: SCHEMA,
    exportedAt: new Date().toISOString(),
    ingredients: (await getAll('ingredients')).map(normIngredient).filter(Boolean),
    settings: normSettings(await kvGet('settings')),
  };
  if (withHistory) data.history = (await getAll('history')).map(normHistory).filter(Boolean);
  return data;
}

// Führt eine Sicherung mit dem Bestand zusammen (nichts wird gelöscht).
export async function importBackup(data) {
  if (!obj(data) || data.app !== 'pizzaabend') throw new Error('Das ist keine Pizzaabend-Sicherung.');
  const existing = (await getAll('ingredients')).map(normIngredient).filter(Boolean);
  const byId = new Map(existing.map((i) => [i.id, i]));
  const byName = new Map(existing.map((i) => [i.name.toLowerCase(), i]));
  let ing = 0;
  let hist = 0;
  for (const raw of Array.isArray(data.ingredients) ? data.ingredients : []) {
    const i = normIngredient(raw);
    if (!i) continue;
    const ex = byId.get(i.id) || byName.get(i.name.toLowerCase());
    const merged = ex
      ? { ...ex, ...i, id: ex.id, draw: 'draw' in raw ? i.draw : ex.draw, avail: ex.avail, uses: Math.max(ex.uses, i.uses), lastUsed: Math.max(ex.lastUsed, i.lastUsed),
        schema: Math.max(ex.schema, i.schema), pos: i.pos ?? ex.pos, posCold: i.posCold ?? ex.posCold } // ältere Dateien kennen den Platz nicht
      : i;
    await put('ingredients', merged);
    ing++;
  }
  for (const raw of Array.isArray(data.history) ? data.history : []) {
    const h = normHistory(raw);
    if (!h) continue;
    await put('history', h);
    hist++;
  }
  // Einstellungen gibt es in Sicherungen erst ab Datenversion 2 – sonst bleiben die vorhandenen
  if (obj(data.settings)) await kvSet('settings', normSettings({ ...(obj(await kvGet('settings')) || {}), ...data.settings }));
  return { ing, hist, newer: num(data.schema) > SCHEMA };
}
