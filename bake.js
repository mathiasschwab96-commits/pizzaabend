// Pizzaabend – Phase 3: Backen (Warteschlange, aktuelle Pizza mit Checklisten, Erledigt, Abschluss)
import { S, on, emit, queued, doneList, current, markDone, undoLastDone, restore, reorderQueue, shuffleQueue, toggleCheck, stats, newDay, isBakeDevice } from './store.js';
import { h, toast, sheet, confirmBox } from './ui.js';
import { createPizza } from './pizza.js';
import { sfx, buzz, burstFrom, flyTo, pulse, keepAwake, motionOK } from './fx.js';
import { editOrderSheet } from './order.js';
import { pairCard } from './pair.js';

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
    keepAwake(true);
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

function build() {
  el.progress = h('div.progress');
  el.current = h('div.current-wrap');
  el.actions = h('div.bake-actions');
  el.next = h('div.next-preview');
  el.empty = h('div.empty-wrap');
  el.queueToggle = h('button.queue-toggle', { onclick: () => setQueueOpen(!queueOpen), 'aria-expanded': 'false' });
  el.shuffle = h('button.btn.small.dice-btn', { onclick: dice, 'aria-label': 'Reihenfolge würfeln' }, h('span.dice', { text: '🎲' }), ' Würfeln');
  el.queue = h('ol.queue', { 'aria-label': 'Warteschlange' });
  el.doneToggle = h('button.done-toggle', { onclick: () => { doneOpen = !doneOpen; renderDone(); } });
  el.done = h('ul.done-list');
  enableDrag(el.queue);

  const footer = h('div.bake-footer',
    S.device.mode === 'single' ? h('button.btn.ghost', { onclick: () => emit('nav', 'order') }, '🧾 Weitere Bestellung aufnehmen') : null,
    h('button.btn.ghost', { onclick: statsSheet }, '🏁 Abend beenden'));

  root.append(
    el.progress,
    h('div.bake-grid',
      h('div.bake-main', el.empty, el.current, el.actions, el.next),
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
  if ((cur?.id || null) !== shownId || d.changed === shownId || d.restored) renderCurrent(!!shownId);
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
  const cur = current();
  el.progress.replaceChildren(
    h('div.progress-text', all
      ? (cur ? h('span', h('strong', { text: `Pizza ${done + 1}` }), ` von ${all}`) : h('strong', { text: `Alle ${all} Pizzen gebacken 🎉` }))
      : h('span', { text: 'Noch keine Bestellungen' })),
    all ? h('div.progress-dots', { 'aria-hidden': 'true' }, S.day.orders.map((o) => h('span', { class: o.status === 'done' ? 'd' : o === cur ? 'c' : '' }))) : '');
}

// ---------- Aktuelle Pizza ----------
function renderCurrent(animate) {
  const o = current();
  shownId = o?.id || null;
  el.current.replaceChildren();
  el.actions.replaceChildren();
  const hasDone = doneList().length > 0;
  if (!o) {
    if (hasDone) el.actions.append(h('button.btn.ghost', { onclick: back }, '◀ Zurück'));
    return;
  }
  const p = createPizza({ label: o.pizzaName || 'Pizza' });
  p.set(o.items, false);
  const hot = o.items.filter((i) => !i.cold);
  const cold = o.items.filter((i) => i.cold);
  const finishBtn = h('button.btn.primary.grow.finish-btn', { onclick: finish }, '✅ Fertig gebacken');
  const checkRow = (it) => {
    const row = h('button.check-row', {
      class: o.checked[it.id] ? 'checked' : '',
      'aria-pressed': String(!!o.checked[it.id]),
      onclick: () => {
        const v = toggleCheck(o.id, it.id);
        row.classList.toggle('checked', v);
        row.setAttribute('aria-pressed', String(v));
        sfx(v ? 'pop' : 'unpop');
        if (v) buzz(12);
        const allHot = hot.every((i) => o.checked[i.id]);
        finishBtn.classList.toggle('ready', allHot);
        if (v && allHot && it.cold !== true) { toast('Ab in den Ofen! 🔥', { ms: 1800 }); pulse(finishBtn, 'glow'); }
      },
    }, h('span.box', { 'aria-hidden': 'true' }), h('span.ico', { 'aria-hidden': 'true', text: it.icon || '•' }), h('span.label', { text: it.name }));
    return row;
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
        h('h3', { text: '🔥 In den Ofen' }),
        hot.length ? hot.map(checkRow) : h('p.muted', { text: 'Nur Teig – nichts zu belegen.' })),
      cold.length ? h('section.check-block.cold',
        h('h3', { text: '❄️ Nach dem Backen' }),
        h('p.small', { text: 'erst drauf, wenn die Pizza aus dem Ofen kommt' }),
        cold.map(checkRow)) : null));
  if (hot.length && hot.every((i) => o.checked[i.id])) finishBtn.classList.add('ready');
  el.current.append(card);
  el.actions.append(h('button.btn.ghost', { disabled: !hasDone, onclick: back, 'aria-label': 'Letzte Pizza zurückholen' }, '◀ Zurück'), finishBtn);
}

// Schutz vor Doppeltipp (bemehlte Finger): „Fertig“/„Zurück“ wirken höchstens alle 0,8 s
let lastTap = 0;
function tapLocked() {
  const now = Date.now();
  if (now - lastTap < 800) return true;
  lastTap = now;
  return false;
}

function finish(e) {
  const o = current();
  if (!o || tapLocked()) return;
  const svg = el.current.querySelector('.cur-pizza svg');
  const target = el.doneToggle.offsetParent ? el.doneToggle : el.progress;
  sfx('done');
  buzz(35);
  burstFrom(e.currentTarget);
  flyTo(svg, target).then(() => pulse(el.doneToggle, 'pop-in'));
  markDone(o.id);
}

function back() {
  const d = doneList();
  if (!d.length || tapLocked()) return;
  const o = d[d.length - 1];
  undoLastDone();
  toast(`↩ ${o.guest} ist wieder dran`);
}

function renderNext() {
  const q = queued();
  const n = q[1];
  el.next.replaceChildren(n
    ? h('p', h('span.muted', { text: 'Als Nächstes: ' }), h('strong', { text: n.guest }), ' – ' + (n.items.map((i) => i.name).join(', ') || 'nur Teig') + (n.note ? ' · 📝' : ''))
    : (q.length === 1 ? h('p.muted', { text: 'Das ist die letzte Pizza in der Warteschlange.' }) : ''));
}

function renderEmpty() {
  if (!el.empty) return;
  const all = S.day.orders.length;
  const cur = current();
  el.empty.replaceChildren();
  if (cur) return;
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
      h('div.q-top', h('strong.q-guest', { text: o.guest }), i === 0 ? h('span.badge.now-badge', { text: '🔥 jetzt' }) : h('span.q-num', { text: `#${o.seq}` })),
      h('small.q-items', { text: o.items.map((x) => x.name).join(', ') || 'nur Teig' }),
      o.note ? h('small.note-inline', { text: '📝 ' + o.note }) : null),
    h('button.icon-btn.q-edit', { 'aria-label': `Bestellung von ${o.guest} bearbeiten`, text: '✏️', onclick: () => editOrderSheet(o) }))));
  if (!q.length) el.queue.append(h('li.q-empty.muted', { text: 'Leer – alles gebacken.' }));
}

function renderDone() {
  const d = doneList();
  el.doneToggle.replaceChildren(h('span', { text: `✅ Erledigt (${d.length})` }), h('span.chev', { text: doneOpen ? '▴' : '▾' }));
  el.doneToggle.setAttribute('aria-expanded', String(doneOpen));
  el.done.hidden = !doneOpen;
  el.done.replaceChildren(...[...d].reverse().map((o) => h('li.done-item',
    h('div.q-main', h('strong', { text: o.guest }), h('small.q-items', { text: o.items.map((x) => x.name).join(', ') || 'nur Teig' })),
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

// ---------- Drag & Drop (Pointer Events, auch mit Touch) ----------
function enableDrag(list) {
  list.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.handle');
    if (!handle || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const item = handle.closest('.q-item');
    if (!item) return;
    e.preventDefault();
    try { handle.setPointerCapture(e.pointerId); } catch { /* egal */ }
    dragging = true;
    const scroller = list.closest('.bake-side')?.scrollHeight > list.closest('.bake-side')?.clientHeight
      && getComputedStyle(list.closest('.bake-side')).overflowY !== 'visible' ? list.closest('.bake-side') : document.scrollingElement;
    const startY = e.clientY;
    const startTop = item.offsetTop;
    const startScroll = scroller.scrollTop;
    let y = e.clientY;
    let raf = 0;
    item.classList.add('dragging');
    buzz(15);
    const place = () => {
      // Nachbarn verschieben (nicht das gezogene Element – sonst geht der Finger-Kontakt verloren)
      for (let guard = 0; guard < 50; guard++) {
        const prev = item.previousElementSibling;
        const next = item.nextElementSibling;
        if (prev?.classList.contains('q-item') && y < prev.getBoundingClientRect().top + prev.offsetHeight / 2) {
          list.insertBefore(prev, item.nextSibling);
        } else if (next?.classList.contains('q-item') && y > next.getBoundingClientRect().top + next.offsetHeight / 2) {
          list.insertBefore(next, item);
        } else break;
        sfx('tick');
      }
      item.style.transform = `translateY(${y - startY + (scroller.scrollTop - startScroll) - (item.offsetTop - startTop)}px)`;
    };
    const loop = () => {
      // am Rand automatisch scrollen
      const view = scroller === document.scrollingElement ? { top: 0, bottom: innerHeight } : scroller.getBoundingClientRect();
      if (y < view.top + 70) scroller.scrollTop -= 10;
      else if (y > view.bottom - 70) scroller.scrollTop += 10;
      place();
      raf = requestAnimationFrame(loop);
    };
    const move = (ev) => { if (ev.pointerId === e.pointerId) y = ev.clientY; };
    const up = (ev) => {
      if (ev && ev.pointerId !== e.pointerId) return;
      cancelAnimationFrame(raf);
      if (ev) { y = ev.clientY; place(); }
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      item.classList.remove('dragging');
      item.style.transform = '';
      dragging = false;
      const ids = [...list.querySelectorAll('.q-item')].map((li) => li.dataset.id);
      const before = queued().map((o) => o.id);
      if (ids.join() !== before.join()) reorderQueue(ids);
      else if (pending) update(pending);
      pending = null;
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    raf = requestAnimationFrame(loop);
  });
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
      h('p.stat-big', { text: `${s.top[0].item.icon || ''} ${s.top[0].item.name} (${s.top[0].n}×)` }),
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
          const ok = await confirmBox('Neuen Backtag starten?', {
            ok: 'Neuer Backtag', detail: 'Die Bestellungen von heute werden als vergangener Abend abgelegt. Deine Zutaten bleiben und die Beliebtheit wird aktualisiert.',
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
