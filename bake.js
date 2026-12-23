// Pizzaabend – Phase 3: Backen (Warteschlange, aktuelle Pizza mit Checklisten, Erledigt, Abschluss)
//
// „Zu zweit backen“ (S.settings.duo): Eine Pizza wird belegt („Jetzt belegen“) und wandert dann nach
// „Im Ofen“, wo ihre kalten Zutaten stehen bleiben, während schon die nächste belegt wird.
// Ausgeschaltet: eine Karte mit allem und ein Knopf „Fertig gebacken“.
import { S, on, emit, queued, ovenList, doneList, current, markOven, markDone, undoLastStep, restore, reorderQueue, shuffleQueue, toggleCheck, sortItems, stats, newDay, isBakeDevice } from './store.js';
import { h, toast, sheet, confirmBox } from './ui.js';
import { createPizza } from './pizza.js';
import { symbol } from './drawings.js';
import { sfx, buzz, burstFrom, flyTo, pulse, keepAwake, motionOK } from './fx.js';
import { editOrderSheet } from './order.js';
import { pairCard } from './pair.js';
import { enableDrag } from './drag.js';

let root = null;
let el = {}; // Teilbereiche
let shownId = null; // welche Pizza wird gerade groß gezeigt
let dragging = false;
let pending = null;
let queueOpen = false;
let doneOpen = false;

export const bakeView = {
  mount(main) {
    root = main;
    root.className = 'view view-bake';
    shownId = null;
    build();
    update({});
    keepAwake(S.settings.awake);
  },
  unmount() {
    keepAwake(false);
    root = null;
    el = {};
  },
  back() {
    if (queueOpen && !matchMedia('(min-width: 900px)').matches) { setQueueOpen(false); return true; }
    return false;
  },
};

on('orders', (d) => {
  if (!root) return;
  if (dragging) { pending = { ...(pending || {}), ...d }; return; }
  update(d || {});
});
on('conn', () => { if (root) renderEmpty(); });
// Schalter oder Belag-Reihenfolge geändert → alles neu zeichnen
on('settings', () => { if (root) { keepAwake(S.settings.awake); redraw(); } });
on('ings', () => { if (root) redraw(); });
function redraw() {
  if (dragging) pending = { ...(pending || {}), force: true };
  else update({ force: true });
}
const itemNames = (o) => sortItems(o.items).map((i) => i.name).join(', ') || 'nur Teig';

function build() {
  el.progress = h('div.progress');
  el.oven = h('section.oven-zone', { hidden: true, 'aria-label': 'Im Ofen' });
  el.current = h('div.current-wrap');
  el.actions = h('div.bake-actions');
  el.next = h('div.next-preview');
  el.empty = h('div.empty-wrap');
  el.queueToggle = h('button.queue-toggle', { onclick: () => setQueueOpen(!queueOpen), 'aria-expanded': 'false' });
  el.shuffle = h('button.btn.small.dice-btn', { onclick: dice, 'aria-label': 'Reihenfolge würfeln' }, h('span.dice', { text: '🎲' }), ' Würfeln');
  el.queue = h('ol.queue', { 'aria-label': 'Warteschlange' });
  el.doneToggle = h('button.done-toggle', { onclick: () => { doneOpen = !doneOpen; renderDone(); } });
  el.done = h('ul.done-list');
  enableDrag(el.queue, {
    onStart: () => { dragging = true; },
    onEnd: (ids) => {
      dragging = false;
      const d = pending;
      pending = null;
      const before = queued().map((o) => o.id);
      if (ids.join() !== before.filter((id) => ids.includes(id)).join()) reorderQueue(ids);
      if (d) update(d);
    },
  });

  const footer = h('div.bake-footer',
    S.device.mode === 'single' ? h('button.btn.ghost', { onclick: () => emit('nav', 'order') }, '🧾 Weitere Bestellung aufnehmen') : null,
    h('button.btn.ghost', { onclick: statsSheet }, '🏁 Abend beenden'));

  root.append(
    el.progress,
    h('div.bake-grid',
      h('div.bake-main', el.oven, el.empty, el.current, el.actions, el.next),
      h('div.bake-side' + (queueOpen ? '.open' : ''),
        el.queueToggle,
        h('div.queue-box',
          h('div.queue-head', h('h3', { text: 'Warteschlange' }), el.shuffle),
          el.queue,
          h('p.muted.small.drag-hint', { text: '☰ gedrückt halten und ziehen, um die Reihenfolge zu ändern' })),
        h('div.done-box', el.doneToggle, el.done))),
    footer);
}

function setQueueOpen(v) {
  queueOpen = v;
  root?.querySelector('.bake-side')?.classList.toggle('open', v);
  el.queueToggle?.setAttribute('aria-expanded', String(v));
}

function update(d) {
  const cur = current();
  if (d.force) renderCurrent(false);
  else if ((cur?.id || null) !== shownId || d.changed === shownId || d.restored) renderCurrent(!!shownId);
  else renderActions(); // „Zurück“ kann möglich geworden sein
  renderOven(d.oven);
  renderQueue(d.added && d.remote ? d.added : null);
  renderDone();
  renderProgress();
  renderNext();
  renderEmpty();
  if (d.added && d.remote) {
    sfx('bell');
    buzz([90, 60, 90]);
    const o = S.day.orders.find((x) => x.id === d.added);
    toast(`🔔 Neue Bestellung von ${o?.guest || 'Gast'}`);
    pulse(el.queueToggle, 'wiggle');
  }
}

// ---------- Fortschritt ----------
function renderProgress() {
  const all = S.day.orders.length;
  const done = doneList().length;
  const oven = ovenList().length;
  const cur = current();
  el.progress.replaceChildren(
    h('div.progress-text', all
      ? (cur ? h('span', h('strong', { text: `Pizza ${done + oven + 1}` }), ` von ${all}`)
        : oven ? h('strong', { text: oven === 1 ? 'Alles belegt – noch 1 Pizza im Ofen' : `Alles belegt – noch ${oven} Pizzen im Ofen` })
          : h('strong', { text: `Alle ${all} Pizzen gebacken 🎉` }))
      : h('span', { text: 'Noch keine Bestellungen' })),
    all ? h('div.progress-dots', { 'aria-hidden': 'true' }, S.day.orders.map((o) => h('span', { class: o.status === 'done' ? 'd' : o.status === 'oven' ? 'o' : o === cur ? 'c' : '' }))) : '');
}

// Zutat zum Abhaken
function checkRow(o, it, onChange) {
  const row = h('button.check-row', {
    class: o.checked[it.id] ? 'checked' : '',
    'aria-pressed': String(!!o.checked[it.id]),
    onclick: () => {
      const v = toggleCheck(o.id, it.id);
      row.classList.toggle('checked', v);
      row.setAttribute('aria-pressed', String(v));
      sfx(v ? 'pop' : 'unpop');
      if (v) buzz(12);
      onChange?.(v);
    },
  }, h('span.box', { 'aria-hidden': 'true' }), h('span.ico', { 'aria-hidden': 'true' }, symbol(it)), h('span.label', { text: it.name }));
  return row;
}

// ---------- Im Ofen (zu zweit backen) ----------
function renderOven(freshId) {
  // Auch bei ausgeschaltetem „zu zweit backen“ bleiben Pizzen sichtbar, die noch im Ofen sind
  const list = ovenList();
  el.oven.hidden = !list.length;
  el.oven.replaceChildren(...(list.length ? [h('h3.zone-title', { text: list.length > 1 ? `🔥 Im Ofen (${list.length})` : '🔥 Im Ofen' }), ...list.map((o) => ovenCard(o, o.id === freshId))] : []));
}
function ovenCard(o, fresh) {
  const cold = sortItems(o.items).filter((i) => i.cold);
  const ready = () => cold.length > 0 && cold.every((i) => o.checked[i.id]);
  const btn = h('button.btn.primary.oven-done', { class: ready() ? 'ready' : '', 'aria-label': `Pizza von ${o.guest} ist fertig`, onclick: (e) => finishOven(o, e.currentTarget) }, '✅ Fertig');
  return h('article.oven-card' + (fresh && motionOK() ? '.pop-in' : ''), { dataset: { id: o.id } },
    h('div.oven-head',
      h('div.oven-title', h('strong.oven-guest', { text: o.guest }), h('span.cur-seq', { text: `#${o.seq}` })),
      h('button.icon-btn', { 'aria-label': `Bestellung von ${o.guest} bearbeiten`, text: '✏️', onclick: () => editOrderSheet(o) }),
      btn),
    o.note ? h('p.note-inline', { text: '📝 ' + o.note }) : null,
    cold.length
      ? h('div.oven-cold', h('span.oven-cold-title', { text: '❄️ Danach drauf:' }),
        cold.map((it) => checkRow(o, it, (v) => { btn.classList.toggle('ready', ready()); if (v && ready()) pulse(btn, 'glow'); })))
      : h('p.oven-plain', { text: 'Nichts mehr drauf – direkt servieren' }));
}

// ---------- Aktuelle Pizza ----------
let finishBtn = null;
function renderActions() {
  const o = current();
  const hasBack = doneList().length + ovenList().length > 0;
  if (!o) {
    finishBtn = null;
    el.actions.replaceChildren(...(hasBack ? [h('button.btn.ghost', { onclick: back }, '◀ Zurück')] : []));
    return;
  }
  const hot = o.items.filter((i) => !i.cold);
  finishBtn = h('button.btn.primary.grow.finish-btn', { onclick: finish }, S.settings.duo ? '🔥 Ab in den Ofen' : '✅ Fertig gebacken');
  if (hot.length && hot.every((i) => o.checked[i.id])) finishBtn.classList.add('ready');
  el.actions.replaceChildren(h('button.btn.ghost', { disabled: !hasBack, onclick: back, 'aria-label': 'Letzten Schritt zurücknehmen' }, '◀ Zurück'), finishBtn);
}

function renderCurrent(animate) {
  const o = current();
  const duo = S.settings.duo;
  shownId = o?.id || null;
  el.current.replaceChildren();
  renderActions();
  if (!o) return;
  const p = createPizza({ label: o.pizzaName || 'Pizza' });
  p.set(o.items, false);
  const items = sortItems(o.items);
  const hot = items.filter((i) => !i.cold);
  const cold = items.filter((i) => i.cold);
  const onHot = (v) => {
    const all = hot.every((i) => o.checked[i.id]);
    finishBtn?.classList.toggle('ready', all);
    if (v && all) { if (!duo) toast('Ab in den Ofen! 🔥', { ms: 1800 }); pulse(finishBtn, 'glow'); }
  };
  const card = h('article.current-card' + (animate && motionOK() ? '.enter' : ''),
    h('header.cur-head',
      h('div.cur-pizza', p.el),
      h('div.cur-title',
        h('span.cur-seq', { text: `#${o.seq}` + (o.src === 'remote' ? ' · 📲' : '') }),
        h('h2.cur-guest', { text: o.guest }),
        o.pizzaName ? h('p.cur-name', { text: o.pizzaName }) : null),
      h('button.icon-btn.cur-edit', { 'aria-label': 'Bestellung bearbeiten', text: '✏️', onclick: () => editOrderSheet(o) })),
    o.note ? h('p.note.big-note', { text: '📝 ' + o.note }) : null,
    h('div.check-cols',
      h('section.check-block.hot',
        duo ? null : h('h3', { text: '🔥 In den Ofen' }),
        hot.length ? hot.map((it) => checkRow(o, it, onHot)) : h('p.muted', { text: 'Nur Teig – nichts zu belegen.' }),
        duo && cold.length ? h('p.cold-later', { text: cold.length === 1 ? '❄️ 1 Zutat kommt nach dem Backen' : `❄️ ${cold.length} Zutaten kommen nach dem Backen` }) : null),
      cold.length && !duo ? h('section.check-block.cold',
        h('h3', { text: '❄️ Nach dem Backen' }),
        h('p.small', { text: 'erst drauf, wenn die Pizza aus dem Ofen kommt' }),
        cold.map((it) => checkRow(o, it))) : null));
  if (duo) el.current.append(h('h3.zone-title', { text: '👩‍🍳 Jetzt belegen' }));
  el.current.append(card);
}

// Schutz vor Doppeltipp (bemehlte Finger): derselbe Knopf wirkt höchstens alle 0,8 s.
// Getrennt je Knopf, damit sich zwei Personen am selben Gerät nicht gegenseitig blockieren.
const lastTap = {};
function tapLocked(name) {
  const now = Date.now();
  if (now - (lastTap[name] || 0) < 800) return true;
  lastTap[name] = now;
  return false;
}

function finish(e) {
  const o = current();
  if (!o || tapLocked('finish')) return;
  const svg = el.current.querySelector('.cur-pizza svg');
  if (S.settings.duo) {
    sfx('pop');
    buzz(35);
    flyTo(svg, el.oven.hidden ? el.progress : el.oven);
    markOven(o.id);
    return;
  }
  const target = el.doneToggle.offsetParent ? el.doneToggle : el.progress;
  sfx('done');
  buzz(35);
  burstFrom(e.currentTarget);
  flyTo(svg, target).then(() => pulse(el.doneToggle, 'pop-in'));
  markDone(o.id);
}

// Pizza aus dem Ofen, kalte Zutaten drauf → erledigt
function finishOven(o, btn) {
  if (tapLocked('oven')) return;
  sfx('done');
  buzz(35);
  burstFrom(btn);
  markDone(o.id);
  pulse(el.doneToggle, 'pop-in');
}

// Letzten Schritt zurücknehmen („Fertig“ oder „Ab in den Ofen“)
function back() {
  if (tapLocked('back')) return;
  const r = undoLastStep();
  if (r) toast(r.to === 'oven' ? `↩ ${r.o.guest} ist wieder im Ofen` : `↩ ${r.o.guest} ist wieder dran`);
}

function renderNext() {
  const q = queued();
  const n = q[1];
  el.next.replaceChildren(n
    ? h('p', h('span.muted', { text: 'Als Nächstes: ' }), h('strong', { text: n.guest }), ' – ' + itemNames(n) + (n.note ? ' · 📝' : ''))
    : (q.length === 1 ? h('p.muted', { text: 'Das ist die letzte Pizza in der Warteschlange.' }) : ''));
}

function renderEmpty() {
  if (!el.empty) return;
  const all = S.day.orders.length;
  const cur = current();
  el.empty.replaceChildren();
  if (cur) return;
  if (ovenList().length) {
    el.empty.append(h('p.all-topped', { text: '👍 Alles belegt. Neue Bestellungen erscheinen hier automatisch.' }));
    return;
  }
  if (!all) {
    el.empty.append(h('div.empty',
      h('div.big-emoji', { text: '🍕' }),
      h('h2', { text: 'Noch keine Bestellungen' }),
      isBakeDevice()
        ? [h('p.muted', { text: 'Bestellungen vom Bestellgerät erscheinen hier sofort.' }), S.conn.state === 'on' ? null : pairCard()]
        : h('p.muted', { text: 'Lass deine Gäste bestellen – oder wechsle zurück zu den Bestellungen.' })));
  } else {
    el.empty.append(h('div.empty',
      h('div.big-emoji', { text: '🎉' }),
      h('h2', { text: 'Alle Pizzen sind gebacken!' }),
      h('p.muted', { text: 'Neue Bestellungen erscheinen hier automatisch.' }),
      h('button.btn.primary', { onclick: statsSheet }, '🏁 Abend beenden & Statistik')));
  }
}

// ---------- Warteschlange ----------
function renderQueue(freshId) {
  const q = queued();
  el.queueToggle.replaceChildren(h('span', { text: `🧾 Warteschlange (${q.length})` }), h('span.chev', { text: '▾' }));
  el.shuffle.disabled = q.length < 2;
  el.queue.replaceChildren(...q.map((o, i) => h('li.q-item', { class: (i === 0 ? 'now ' : '') + (o.id === freshId ? 'fresh' : ''), dataset: { id: o.id } },
    h('span.handle', { 'aria-label': 'Ziehen zum Verschieben', title: 'Ziehen', text: '☰' }),
    h('div.q-main',
      h('div.q-top', h('strong.q-guest', { text: o.guest }), i === 0 ? h('span.badge.now-badge', { text: S.settings.duo ? '👩‍🍳 jetzt' : '🔥 jetzt' }) : h('span.q-num', { text: `#${o.seq}` })),
      h('small.q-items', { text: itemNames(o) }),
      o.note ? h('small.note-inline', { text: '📝 ' + o.note }) : null),
    h('button.icon-btn.q-edit', { 'aria-label': `Bestellung von ${o.guest} bearbeiten`, text: '✏️', onclick: () => editOrderSheet(o) }))));
  if (!q.length) el.queue.append(h('li.q-empty.muted', { text: ovenList().length ? 'Leer – alles belegt.' : 'Leer – alles gebacken.' }));
}

function renderDone() {
  const d = doneList();
  el.doneToggle.replaceChildren(h('span', { text: `✅ Erledigt (${d.length})` }), h('span.chev', { text: doneOpen ? '▴' : '▾' }));
  el.doneToggle.setAttribute('aria-expanded', String(doneOpen));
  el.done.hidden = !doneOpen;
  el.done.replaceChildren(...[...d].reverse().map((o) => h('li.done-item',
    h('div.q-main', h('strong', { text: o.guest }), h('small.q-items', { text: itemNames(o) })),
    h('button.btn.small.ghost', { onclick: () => { restore(o.id); toast(`↩ ${o.guest} ist wieder dran`); } }, '↩ Zurückholen'))));
}

// ---------- Würfeln mit Misch-Animation ----------
function dice() {
  const items = [...el.queue.querySelectorAll('.q-item')];
  if (items.length < 2) return;
  const before = new Map(items.map((li) => [li.dataset.id, li.getBoundingClientRect().top]));
  const oldOrder = queued().map((o) => o.id);
  sfx('dice');
  pulse(el.shuffle.querySelector('.dice'), 'roll');
  if (motionOK()) items.forEach((li) => pulse(li, 'shake'));
  setTimeout(() => {
    shuffleQueue();
    toast('🎲 Neu gemischt!', { action: 'Rückgängig', onAction: () => reorderQueue(oldOrder), ms: 5000 });
    if (!motionOK()) return;
    for (const li of el.queue.querySelectorAll('.q-item')) {
      const old = before.get(li.dataset.id);
      if (old === undefined) continue;
      const dy = old - li.getBoundingClientRect().top;
      li.animate([{ transform: `translateY(${dy}px) rotate(${(Math.random() - 0.5) * 6}deg)` }, { transform: 'none' }],
        { duration: 380 + Math.random() * 120, easing: 'cubic-bezier(.3,1.3,.5,1)' });
    }
  }, motionOK() ? 220 : 0);
}

// ---------- Abschluss des Abends ----------
export function statsSheet() {
  const s = stats();
  const countUp = (n) => {
    const span = h('span.stat-num', { text: motionOK() ? '0' : String(n) });
    if (motionOK() && n > 0) {
      const t0 = performance.now();
      const step = (t) => {
        const k = Math.min(1, (t - t0) / 550);
        span.textContent = String(Math.round(n * (1 - (1 - k) ** 3)));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    return span;
  };
  const card = (ico, n, label) => h('div.stat-card', h('span.stat-ico', { text: ico }), countUp(n), h('span.stat-label', { text: label }));
  const body = [
    s.n ? h('p.stats-intro', { text: 'Was für ein Abend! 🎉' }) : h('p.muted', { text: 'Heute wurde noch nichts bestellt.' }),
    s.n ? h('div.stat-grid', card('🍕', s.n, s.n === 1 ? 'Pizza' : 'Pizzen'), card('👥', s.guests, s.guests === 1 ? 'Gast' : 'Gäste'), card('🌱', s.veg, 'vegetarisch')) : null,
    s.top.length ? h('div.stat-row',
      h('h3', { text: '🏆 Beliebteste Zutat' }),
      h('p.stat-big', symbol(s.top[0].item, ''), ` ${s.top[0].item.name} (${s.top[0].n}×)`),
      s.top.length > 1 ? h('p.muted', { text: 'danach: ' + s.top.slice(1).map((t) => `${t.item.name} (${t.n}×)`).join(', ') }) : null) : null,
    s.bold ? h('div.stat-row',
      h('h3', { text: '🦁 Mutigste Pizza' }),
      h('p.stat-big', { text: `${s.bold.guest}: ${s.bold.pizzaName || 'Pizza'}` }),
      h('p.muted', { text: s.bold.items.map((i) => i.name).join(', ') || 'nur Teig – auch mutig!' })) : null,
    s.topGuest && s.topGuest[1] > 1 ? h('div.stat-row',
      h('h3', { text: '😋 Größter Hunger' }),
      h('p.stat-big', { text: `${s.topGuest[0]} (${s.topGuest[1]} Pizzen)` })) : null,
    h('div.row.end',
      h('button.btn.ghost', { onclick: () => sh.close() }, 'Schließen'),
      h('button.btn.primary', {
        onclick: async () => {
          const open = queued().length + ovenList().length;
          const ok = await confirmBox('Neuen Backtag starten?', {
            ok: 'Neuer Backtag', detail: (open ? `Achtung: ${open === 1 ? '1 Pizza ist' : `${open} Pizzen sind`} noch nicht fertig! ` : '') + 'Die Bestellungen von heute werden als vergangener Abend abgelegt. Deine Zutaten bleiben und die Beliebtheit wird aktualisiert.',
          });
          if (!ok) return;
          await newDay();
          sh.close();
          toast('Neuer Backtag – viel Spaß! 🍕');
          emit('nav', 'setup');
        },
      }, '🍕 Neuer Backtag')),
  ];
  const sh = sheet('Abend beenden', body, { wide: true, cls: 'stats' });
  if (s.n) setTimeout(() => burstFrom(sh.el.querySelector('.stat-grid') || sh.el), 200);
}
