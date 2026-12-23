// Pizzaabend – Phase 2: Gäste stellen ihre Pizza zusammen (Name → Belag → Wunsch → Check → Fertig)
import { S, on, emit, menuIngs, sortItems, opt, isOrderDevice, addOrder, logOrder, newOrder, updateOrder, deleteOrder, reinsertOrder, queued, ovenList, doneList, findOrder } from './store.js';
import { h, toast, sheet } from './ui.js';
import { createPizza, pizzaName, namePool } from './pizza.js';
import { symbol } from './drawings.js';
import { sfx, buzz, burstFrom, flyTo, pulse, motionOK } from './fx.js';
import { scrollParent } from './drag.js';
import * as sync from './sync.js';

const STEPS = ['Name', 'Belag', 'Wunsch', 'Check'];
const NOTE_CHIPS = ['extra knusprig 🔥', 'wenig Käse', 'extra Käse 🧀', 'scharf 🌶️', 'in Stücke schneiden ✂️', 'für ein Kind 🧒'];

let root = null;
let st = null; // { step, d: { guest, sel:Set, note, name, pool } }
let timers = [];
let pizza = null;
const later = (fn, ms) => timers.push(setTimeout(fn, ms));

// Halbfertige Bestellung übersteht Neuladen / kurzes Wegwischen (nur im Tab, 15 Minuten)
const DRAFT_KEY = 'pizzaabend-entwurf';
function saveDraft() {
  try {
    if (st?.d && st.step >= 1 && st.step <= 4) {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ at: Date.now(), step: st.step, guest: st.d.guest, sel: [...st.d.sel], note: st.d.note, name: st.d.name, pool: st.d.pool }));
    } else sessionStorage.removeItem(DRAFT_KEY);
  } catch { /* privat-Modus o. Ä. */ }
}
function loadDraft() {
  try {
    const x = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
    if (!x || Date.now() - x.at > 15 * 60000) return null;
    const d = newDraft();
    d.guest = String(x.guest || '');
    d.sel = new Set((x.sel || []).filter((id) => d.items.has(id)));
    d.note = String(x.note || '');
    d.name = String(x.name || '');
    d.pool = String(x.pool || '');
    return { step: d.guest.trim() ? Math.min(4, Math.max(1, x.step | 0)) : 1, d };
  } catch { return null; }
}

export const orderView = {
  mount(main) {
    root = main;
    st = loadDraft() || { step: 0, d: null };
    draw();
  },
  unmount() {
    timers.forEach(clearTimeout);
    timers = [];
    root = null;
  },
  back() {
    if (!st) return false;
    if (st.step >= 5) { goStep(0); return true; }
    if (st.step > 0) { goStep(st.step === 4 && !opt('noteStep') ? 2 : st.step - 1); return true; }
    return false;
  },
};

// Zutaten vom Backgerät oder aus der Küche geändert
on('remote', refreshMenu);
on('ings', refreshMenu);
on('settings', refreshMenu);
on('orders', () => { if (root && st?.step === 0) draw(); });
on('log', () => { if (root && st?.step === 0) draw(); });
on('conn', () => { if (root && st?.step === 0) draw(); });

function refreshMenu() {
  if (!root || !st) return;
  if (st.step === 0) { draw(); return; }
  if (!st.d) return;
  const ids = new Set(menuIngs().map((i) => i.id));
  const gone = [...st.d.sel].filter((id) => !ids.has(id));
  if (gone.length) {
    const names = gone.map((id) => st.d.items.get(id)?.name).filter(Boolean);
    gone.forEach((id) => st.d.sel.delete(id));
    if (names.length) toast(`Leider aus: ${names.join(', ')} 😕`);
  }
  if (st.step === 2) draw();
}

function newDraft() {
  const menu = menuIngs();
  return {
    guest: '',
    sel: new Set(menu.filter((i) => i.std).map((i) => i.id)),
    items: new Map(menu.map((i) => [i.id, i])), // Kopie, falls die Zutat zwischendurch verschwindet
    note: '',
    name: '',
    pool: '',
  };
}

function selItems() {
  const menu = menuIngs();
  menu.forEach((i) => st.d.items.set(i.id, i));
  // Reihenfolge wie auf der Karte
  return menu.filter((i) => st.d.sel.has(i.id)).map(({ id, name, icon, draw, cat, cold }) => ({ id, name, icon, draw, cat, cold }));
}

function updateName(force = false) {
  const items = selItems();
  const pool = namePool(items);
  if (force || pool !== st.d.pool || !st.d.name) {
    st.d.pool = pool;
    st.d.name = pizzaName(items, st.d.guest);
  }
}

function goStep(n) {
  st.step = n === 3 && !opt('noteStep') ? 4 : n; // Schritt „Wunsch“ lässt sich unter ⚙️ abschalten
  draw();
  root?.scrollTo?.(0, 0);
  window.scrollTo(0, 0);
}

function draw() {
  if (!root) return;
  root.replaceChildren();
  root.className = 'view view-order step-' + st.step;
  saveDraft();
  if (st.step === 0) return drawStart();
  if (st.step >= 5) return; // Danke-Bildschirm wird direkt gezeichnet
  const body = h('div.wiz-body');
  const bar = h('div.wiz-bar');
  root.append(stepDots(), body, bar);
  [null, drawName, drawToppings, drawNote, drawSummary][st.step](body, bar);
}

function stepDots() {
  const steps = STEPS.map((label, i) => [label, i + 1]).filter(([, n]) => n !== 3 || st.step === 3 || opt('noteStep'));
  return h('ol.steps', { 'aria-label': 'Fortschritt' }, steps.map(([label, n], i) => {
    const state = n < st.step ? 'done' : n === st.step ? 'now' : '';
    const canJump = n < st.step && (n !== 2 || st.d.guest);
    return h('li', { class: state },
      h('button.step-dot', { disabled: !canJump, 'aria-current': n === st.step ? 'step' : null, onclick: () => goStep(n) },
        h('span.dot', { text: n < st.step ? '✓' : String(i + 1) }), h('span.lbl', { text: label })));
  }));
}

// ---------- Start ----------
function drawStart() {
  const menu = menuIngs();
  const count = isOrderDevice() ? S.log.list.length : S.day.orders.length;
  const hero = createPizza({ label: 'Pizza' });
  const demo = [...menu.filter((i) => i.std), ...menu.filter((i) => !i.std && !i.cold).slice(0, 3)];
  hero.set(demo, false);
  let hint = null;
  if (!menu.length) {
    hint = isOrderDevice()
      ? h('p.notice', { text: S.conn.state === 'on' ? 'Die Küche hat noch keine Zutaten freigegeben.' : '⏳ Warte auf das Backgerät …' })
      : h('p.notice', { text: 'Noch keine Zutaten ausgewählt – ⚙️ → „1 Zutaten“.' });
  }
  const waiting = isOrderDevice() ? S.log.list.filter((o) => !o.acked).length : 0;
  root.append(h('section.start',
    h('div.start-pizza', hero.el),
    h('div.start-text',
      h('p.kicker', { text: 'Benvenuti!' }),
      h('h1.start-title', { text: 'Hunger auf Pizza?' }),
      h('button.btn.hero', {
        disabled: !menu.length,
        onclick: () => { st.d = newDraft(); goStep(1); },
      }, h('span', { text: '🍕' }), ' Meine Pizza zusammenstellen'),
      hint,
      count ? h('p.muted.count', { text: count === 1 ? 'Heute schon 1 Pizza bestellt' : `Heute schon ${count} Pizzen bestellt` }) : null,
      waiting ? h('p.muted', { text: `📨 ${waiting} ${waiting === 1 ? 'Bestellung wartet' : 'Bestellungen warten'} auf die Küche` }) : null,
      S.device.mode === 'single'
        ? h('button.btn.link.to-bake', { onclick: () => emit('nav', 'bake') }, '👨‍🍳 Zum Backen wechseln')
        : null)));
}

// ---------- 1 Name ----------
function drawName(body, bar) {
  const input = h('input.big-input', {
    type: 'text', value: st.d.guest, maxlength: 30, placeholder: 'Dein Name',
    autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'next', 'aria-label': 'Dein Name',
    oninput: () => { st.d.guest = input.value; next.disabled = !input.value.trim(); saveDraft(); },
    onkeydown: (e) => { if (e.key === 'Enter' && input.value.trim()) go(); },
  });
  const names = [...new Set((isOrderDevice() ? S.log.list : S.day.orders).map((o) => o.guest))].slice(-8);
  body.append(h('div',
    h('h2.q', { text: 'Wie heißt du?' }),
    input,
    names.length ? h('div.again',
      h('p.muted', { text: 'Noch eine Pizza für …' }),
      h('div.chips', names.map((n) => h('button.chip', { text: n, onclick: () => { st.d.guest = n; input.value = n; go(); } })))) : null));
  const go = () => { st.d.guest = input.value.trim(); st.d.name = ''; goStep(2); };
  const next = h('button.btn.primary.grow', { disabled: !st.d.guest.trim(), onclick: go }, 'Weiter ➜');
  bar.append(h('button.btn.ghost', { onclick: () => goStep(0) }, '◀ Zurück'), next);
  input.focus();
  setTimeout(() => input.focus(), 60);
}

// ---------- 2 Belag ----------
function tile(i, on, toggle) {
  const b = h('button.tile', {
    'aria-pressed': String(on),
    class: (on ? 'on ' : '') + (i.cold ? 'cold' : ''),
    onclick: (e) => toggle(b, e),
  },
  h('span.tile-check', { 'aria-hidden': 'true', text: '✓' }),
  h('span.tile-ico', { 'aria-hidden': 'true' }, symbol(i, '🍽️')),
  h('span.tile-name', { text: i.name }),
  i.cat === 'meat' ? h('span.tile-meat', { title: 'Fleisch & Fisch', text: '🥩' }) : null,
  i.cold ? h('span.tile-cold', { text: '❄️ nach dem Backen' }) : null);
  return b;
}

const GROUPS = [
  ['veg', 'Vegetarisch', '🌱'],
  ['meat', 'Fleisch & Fisch', '🥩'],
];

export function tileGroups(list, isOn, onToggle) {
  return opt('selTop') ? collectedGroups(list, isOn, onToggle) : plainGroups(list, isOn, onToggle);
}

// Gewählte Zutaten sammeln sich oben („Schon drauf“), abgewählte wandern zurück in ihre Gruppe
function collectedGroups(list, isOn, onToggle) {
  const tiles = new Map(list.map((i) => [i.id, tile(i, isOn(i), (b, e) => toggle(i, b, e))]));
  const secs = [['sel', 'Schon drauf', '✅'], ...GROUPS].map(([cat, title, ico]) => {
    const grid = h('div.tiles');
    return { cat, grid, sec: h('section.tile-group.' + cat, h('h3.group-title', h('span', { text: ico }), ' ' + title), grid) };
  });
  const wrap = h('div.tile-groups.collect', secs.map((s) => s.sec));
  const place = () => {
    for (const { cat, grid, sec } of secs) {
      const items = cat === 'sel' ? sortItems(list.filter(isOn)) : list.filter((i) => i.cat === cat && !isOn(i));
      grid.replaceChildren(...items.map((i) => tiles.get(i.id)));
      sec.hidden = !items.length;
    }
  };
  let last = { t: 0, x: 0, y: 0 };
  function toggle(i, b, e) {
    // Nach dem Antippen rückt eine andere Kachel unter den Finger – ein Doppeltipp darf sie nicht mitnehmen
    if (e.detail && Date.now() - last.t < 450 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 40) return;
    last = { t: Date.now(), x: e.clientX, y: e.clientY };
    const from = b.closest('.tile-group');
    const scroller = scrollParent(wrap);
    const y = from.getBoundingClientRect().top;
    const old = new Map([...tiles].map(([id, t]) => [id, t.getBoundingClientRect()]));
    const now = onToggle(i);
    b.classList.toggle('on', now);
    b.setAttribute('aria-pressed', String(now));
    place();
    // Die Liste bleibt unter dem Finger stehen, auch wenn oben eine Reihe dazukommt
    if (!from.hidden) scroller.scrollTop += from.getBoundingClientRect().top - y;
    if (!e.detail) b.focus({ preventScroll: true });
    sfx(now ? 'pop' : 'unpop');
    if (!motionOK()) return;
    for (const [id, t] of tiles) {
      const a = old.get(id);
      const z = t.getBoundingClientRect();
      const dx = a.left - z.left;
      const dy = a.top - z.top;
      if (Math.abs(dx) + Math.abs(dy) < 2) continue;
      t.style.zIndex = id === i.id ? 3 : '';
      t.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: id === i.id ? 380 : 220, easing: 'cubic-bezier(.3,.9,.4,1)' })
        .finished.catch(() => {}).then(() => { t.style.zIndex = ''; });
    }
  }
  place();
  return wrap;
}

function plainGroups(list, isOn, onToggle) {
  const groups = GROUPS;
  return h('div.tile-groups', groups.map(([cat, title, ico]) => {
    const items = list.filter((i) => i.cat === cat);
    if (!items.length) return null;
    return h('section.tile-group.' + cat,
      h('h3.group-title', h('span', { text: ico }), ' ' + title),
      h('div.tiles', items.map((i) => tile(i, isOn(i), (b) => {
        const now = onToggle(i);
        b.classList.toggle('on', now);
        b.setAttribute('aria-pressed', String(now));
        pulse(b, now ? 'pop-in' : 'pop-out');
        sfx(now ? 'pop' : 'unpop');
      }))));
  }));
}

function drawToppings(body, bar) {
  const menu = menuIngs();
  pizza = createPizza({ label: 'Deine Pizza' });
  updateName();
  const nameEl = h('p.pizza-name', { text: st.d.name });
  const countEl = h('p.muted.sel-count');
  const reroll = h('button.icon-btn.reroll', {
    'aria-label': 'Anderen Namen würfeln', text: '🎲',
    onclick: () => { updateName(true); nameEl.textContent = st.d.name; pulse(nameEl); pulse(reroll, 'spin'); sfx('dice'); },
  });
  const refresh = (animate) => {
    const items = selItems();
    pizza.set(items, animate);
    updateName();
    nameEl.textContent = st.d.name;
    const cold = items.filter((i) => i.cold).length;
    countEl.textContent = items.length
      ? `${items.length} ${items.length === 1 ? 'Zutat' : 'Zutaten'}${cold ? ` · ${cold} ❄️ kommt danach` : ''}`
      : 'Noch nichts drauf – nur Teig 😉';
  };
  const hasCold = menu.some((i) => i.cold);
  body.append(h('div.build',
    h('aside.build-side',
      h('div.pizza-stage', pizza.el),
      h('div.name-line', nameEl, reroll),
      countEl),
    h('div.build-main',
      h('h2.q', { text: `Was soll drauf, ${st.d.guest}?` }),
      h('p.muted.hint', { text: opt('selTop') ? 'Tippe an, was du möchtest – es wandert nach oben. Nochmal tippen = weg.' : 'Tippe an, was du möchtest. Nochmal tippen = weg.' }),
      hasCold ? h('p.cold-hint', { text: '❄️ = kommt frisch nach dem Backen drauf' }) : null,
      tileGroups(menu, (i) => st.d.sel.has(i.id), (i) => {
        if (st.d.sel.has(i.id)) st.d.sel.delete(i.id); else st.d.sel.add(i.id);
        refresh(true);
        saveDraft();
        return st.d.sel.has(i.id);
      }))));
  refresh(false);
  bar.append(h('button.btn.ghost', { onclick: () => goStep(1) }, '◀ Zurück'),
    h('button.btn.primary.grow', { onclick: () => goStep(3) }, 'Weiter ➜'));
}

// ---------- 3 Wunsch ----------
function drawNote(body, bar) {
  const area = h('textarea.big-input.note-input', {
    rows: 3, maxlength: 300, value: st.d.note, placeholder: 'z. B. extra knusprig, wenig Käse …', 'aria-label': 'Dein Wunsch',
    oninput: () => { st.d.note = area.value; syncChips(); saveDraft(); },
  });
  const chips = NOTE_CHIPS.map((c) => h('button.chip', {
    text: c,
    onclick: () => {
      const parts = splitNote(st.d.note);
      const i = parts.indexOf(c);
      if (i >= 0) parts.splice(i, 1); else parts.push(c);
      st.d.note = parts.join(', ');
      area.value = st.d.note;
      syncChips();
      saveDraft();
      sfx('tick');
    },
  }));
  const next = h('button.btn.primary.grow', { onclick: () => goStep(4) });
  function syncChips() {
    const parts = splitNote(st.d.note);
    chips.forEach((c) => c.classList.toggle('on', parts.includes(c.textContent)));
    next.textContent = st.d.note.trim() ? 'Weiter ➜' : 'Ohne Wunsch weiter ➜';
  }
  body.append(h('div.narrow',
    h('h2.q', { text: 'Noch ein Wunsch an die Küche?' }),
    h('p.muted', { text: 'Freiwillig – einfach antippen oder schreiben.' }),
    h('div.chips.note-chips', chips),
    area));
  syncChips();
  bar.append(h('button.btn.ghost', { onclick: () => goStep(2) }, '◀ Zurück'), next);
}
const splitNote = (t) => t.split(',').map((s) => s.trim()).filter(Boolean);

// ---------- 4 Check ----------
export function ticket(o, { big = false } = {}) {
  const hot = o.items.filter((i) => !i.cold);
  const cold = o.items.filter((i) => i.cold);
  const p = createPizza({ label: o.pizzaName || 'Pizza' });
  p.set(o.items, false);
  return h('article.ticket' + (big ? '.big' : ''),
    h('div.ticket-pizza', p.el),
    h('div.ticket-text',
      h('h2.ticket-guest', { text: o.guest }),
      o.pizzaName ? h('p.ticket-name', { text: o.pizzaName }) : null,
      h('h4', { text: '🔥 Kommt in den Ofen' }),
      h('ul.item-list', hot.length ? hot.map((i) => h('li', symbol(i), ' ' + i.name)) : h('li.muted', { text: 'nur Teig' })),
      cold.length ? [h('h4.cold-title', { text: '❄️ Nach dem Backen' }), h('ul.item-list.cold', cold.map((i) => h('li', symbol(i), ' ' + i.name)))] : null,
      o.note ? h('p.note', { text: '📝 ' + o.note }) : null));
}

function drawSummary(body, bar) {
  const o = { guest: st.d.guest, items: selItems(), note: st.d.note.trim(), pizzaName: st.d.name };
  body.append(h('div.narrow.summary', h('h2.q', { text: 'Passt alles so?' }), ticket(o, { big: true })));
  bar.append(h('button.btn.ghost', { onclick: () => goStep(2) }, '✏️ Ändern'),
    h('button.btn.primary.grow.finish', { onclick: (e) => finish(e.currentTarget) }, '✅ Fertig!'));
}

// ---------- Fertig ----------
function finish(btn) {
  btn.disabled = true;
  const o = newOrder({ guest: st.d.guest, items: selItems(), note: st.d.note.trim(), pizzaName: st.d.name });
  const pizzaEl = root.querySelector('.ticket-pizza svg');
  st.step = 5;
  saveDraft(); // Entwurf löschen
  if (!isOrderDevice()) {
    addOrder(o);
    thanks(o, pizzaEl);
    return;
  }
  logOrder(o);
  sync.flushOutbox();
  sending(o, pizzaEl);
}

function thanksScreen(o, pizzaEl, sub) {
  const oven = h('div.oven', { 'aria-hidden': 'true' }, h('span.oven-mouth'), h('span.oven-fire', { text: '🔥' }));
  const screen = h('section.thanks',
    oven,
    h('h1.thanks-title', { text: `Danke, ${o.guest}! 🍕` }),
    h('p.thanks-sub', { text: sub }),
    h('p.muted', { text: 'Tippen für die nächste Bestellung' }));
  const home = () => { if (st?.step >= 5) goStep(0); };
  screen.addEventListener('click', home);
  const ghost = pizzaEl ? pizzaEl.cloneNode(true) : null;
  root.replaceChildren(screen);
  if (ghost) {
    ghost.classList.add('thanks-pizza');
    screen.prepend(ghost);
    requestAnimationFrame(() => {
      flyTo(ghost, oven).then(() => { ghost.remove(); pulse(oven, 'glow'); burstFrom(oven); });
      ghost.style.visibility = 'hidden';
    });
  } else burstFrom(oven);
  sfx('done');
  buzz(40);
  later(home, 3200);
}

function thanks(o, pizzaEl) {
  const n = S.day.orders.findIndex((x) => x.id === o.id) + 1;
  thanksScreen(o, pizzaEl, isOrderDevice() ? 'Die Küche hat deine Bestellung bekommen.' : `Deine Pizza ist in der Warteschlange (Nr. ${n}).`);
}

function sending(o, pizzaEl) {
  root.replaceChildren(h('section.thanks.sending',
    h('div.paper-plane', { 'aria-hidden': 'true', text: '🧾' }),
    h('h1.thanks-title', { text: 'Wird an die Küche geschickt …' }),
    h('p.muted', { text: S.conn.state === 'on' ? 'Einen Moment.' : 'Die Verbindung zur Küche wird aufgebaut.' })));
  let done = false;
  const onAck = (id) => {
    if (id !== o.id || done || st?.step !== 5) return;
    done = true;
    thanks(o, pizzaEl);
  };
  on('acked', onAck);
  later(() => {
    if (done || st?.step !== 5 || !root) return;
    done = true;
    // Ehrlich bleiben: gespeichert, kommt automatisch nach
    const screen = h('section.thanks.waiting',
      h('div.big-emoji', { text: '📦' }),
      h('h1.thanks-title', { text: `Gespeichert, ${o.guest}!` }),
      h('p.thanks-sub', { text: 'Die Küche ist gerade nicht erreichbar. Deine Bestellung ist sicher hier gespeichert und wird automatisch nachgeschickt.' }),
      h('button.btn.primary', { onclick: () => goStep(0) }, 'OK 👍'));
    root.replaceChildren(screen);
    later(() => { if (st?.step === 5) goStep(0); }, 9000);
  }, 8000);
}

// ---------- Für mich (⚙️): Bestellungen bearbeiten ----------
export function editOrderSheet(order) {
  const o = findOrder(order.id);
  if (!o) return;
  const sel = new Set(o.items.map((i) => i.id));
  const menu = menuIngs();
  const extra = o.items.filter((i) => !menu.some((m) => m.id === i.id));
  const list = [...menu, ...extra];
  const name = h('input.big-input', { type: 'text', value: o.guest, maxlength: 30, 'aria-label': 'Name' });
  const note = h('textarea.big-input', { rows: 2, maxlength: 300, value: o.note, 'aria-label': 'Wunsch', placeholder: 'Wunsch / Notiz' });
  const s = sheet('Bestellung bearbeiten', [
    h('label.field', h('span', { text: 'Name' }), name),
    tileGroups(list, (i) => sel.has(i.id), (i) => { if (sel.has(i.id)) sel.delete(i.id); else sel.add(i.id); return sel.has(i.id); }),
    h('label.field', h('span', { text: 'Wunsch' }), note),
    h('div.row.end',
      h('button.btn.danger.ghost', {
        onclick: () => {
          s.close();
          const removed = deleteOrder(o.id);
          if (removed) toast(`Bestellung von ${o.guest} gelöscht`, { action: 'Rückgängig', onAction: () => reinsertOrder(removed), ms: 6000 });
        },
      }, '🗑️ Löschen'),
      h('button.btn.primary', {
        onclick: () => {
          const items = list.filter((i) => sel.has(i.id)).map(({ id, name: n, icon, draw, cat, cold }) => ({ id, name: n, icon, draw, cat, cold }));
          const keep = new Set(items.map((i) => i.id));
          const checked = Object.fromEntries(Object.entries(o.checked).filter(([k]) => keep.has(k)));
          updateOrder(o.id, { guest: name.value.trim() || o.guest, items, note: note.value.trim(), checked });
          s.close();
          toast('Gespeichert ✓');
        },
      }, 'Speichern')),
  ], { wide: true });
}

export function ordersListSheet() {
  const body = h('div.order-list');
  const s = sheet('Bestellungen heute', body, { wide: true });
  const render = () => {
    const q = queued();
    const oven = ovenList();
    const d = doneList();
    body.replaceChildren(h('div',
      !q.length && !oven.length && !d.length ? h('p.muted', { text: 'Noch keine Bestellungen.' }) : null,
      q.length ? h('h3', { text: `Warten (${q.length})` }) : null,
      ...q.map(row),
      oven.length ? h('h3', { text: `Im Ofen (${oven.length})` }) : null,
      ...oven.map(row),
      d.length ? h('h3', { text: `Gebacken (${d.length})` }) : null,
      ...d.map(row)));
  };
  const row = (o) => h('div.list-row',
    h('div.list-main', h('strong', { text: `${o.guest}` }), h('small.muted', { text: o.items.map((i) => i.name).join(', ') || 'nur Teig' }), o.note ? h('small.note-inline', { text: '📝 ' + o.note }) : null),
    h('button.icon-btn', { 'aria-label': 'Bearbeiten', text: '✏️', onclick: () => editOrderSheet(o) }),
    h('button.icon-btn', {
      'aria-label': 'Löschen', text: '🗑️',
      onclick: () => {
        const removed = deleteOrder(o.id);
        if (removed) toast(`Bestellung von ${o.guest} gelöscht`, { action: 'Rückgängig', onAction: () => reinsertOrder(removed), ms: 6000 });
      },
    }));
  render();
  const off = () => { if (document.body.contains(body)) render(); };
  on('orders', off);
  return s;
}

// Bestellgerät: was heute verschickt wurde
export function sentListSheet() {
  const body = h('div.order-list');
  const render = () => {
    const list = [...S.log.list].reverse();
    body.replaceChildren(h('div',
      !list.length ? h('p.muted', { text: 'Heute noch nichts verschickt.' }) : null,
      ...list.map((o) => h('div.list-row',
        h('span.state', { text: o.acked ? '✅' : '⏳', title: o.acked ? 'angekommen' : 'wartet' }),
        h('div.list-main', h('strong', { text: o.guest }), h('small.muted', { text: o.items.map((i) => i.name).join(', ') || 'nur Teig' })))),
      list.some((o) => !o.acked) ? h('button.btn.primary', { onclick: () => { if (!sync.flushOutbox()) toast('Keine Verbindung – wird automatisch nachgeschickt.'); } }, '📨 Jetzt erneut senden') : null,
      list.some((o) => o.acked) ? h('p.muted.small', { text: '✅ = in der Küche angekommen · ⏳ = wartet auf Verbindung' }) : null));
  };
  render();
  on('log', () => { if (document.body.contains(body)) render(); });
  return sheet('Heute verschickt', body, { wide: true });
}
