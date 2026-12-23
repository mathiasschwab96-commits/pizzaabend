// Pizzaabend – Phase 1: Zutaten für heute vorbereiten (nur ich)
import { S, on, emit, sortIngs, upsertIng, deleteIng, patchIng, setAllAvail, setPhase, isBakeDevice } from './store.js';
import { h, toast, sheet } from './ui.js';
import { sfx, pulse } from './fx.js';
import { pairCard } from './pair.js';
import { DRAWINGS, drawingSVG, symbol, kindOf } from './drawings.js';

let root = null;

export const setupView = {
  mount(main) {
    root = main;
    draw();
  },
  unmount() { root = null; },
};
on('ings', () => { if (root) drawGrid(); });
on('conn', () => {});

let gridBox = null;
let countEl = null;

function draw() {
  root.replaceChildren();
  root.className = 'view view-setup';
  gridBox = h('div.setup-grid-box');
  countEl = h('span.avail-count');
  const startLabel = isBakeDevice() ? '🔥 Los geht’s – zum Backen' : '🍕 Bestellungen starten';
  root.append(...[
    h('div.setup-head',
      h('div',
        h('h1.page-title', { text: 'Was gibt’s heute?' }),
        h('p.muted', { text: 'Tippe an, welche Zutaten heute da sind. ⭐ = Standard (bei jeder Pizza vorausgewählt, abwählbar).' })),
      h('div.row.wrap',
        h('button.btn.small.ghost', { onclick: () => allOrNone(true) }, 'Alle'),
        h('button.btn.small.ghost', { onclick: () => allOrNone(false) }, 'Keine'),
        h('button.btn.small', { onclick: () => editSheet(null) }, '＋ Neue Zutat'))),
    isBakeDevice() ? pairCard({ compact: true }) : null,
    gridBox,
    h('div.sticky-bar',
      countEl,
      h('button.btn.primary.grow', {
        onclick: () => {
          if (!S.ings.some((i) => i.avail)) { toast('Bitte mindestens eine Zutat antippen.'); return; }
          if (isBakeDevice()) { setPhase(3); emit('nav', 'bake'); } else { setPhase(2); emit('nav', 'order'); }
        },
      }, startLabel))].filter(Boolean));
  drawGrid();
}

// „Alle“/„Keine“ mit Rückgängig – ein Fehltipp soll die Auswahl von heute nicht kosten
async function allOrNone(on) {
  const before = S.ings.filter((i) => i.avail).map((i) => i.id);
  await setAllAvail(on);
  toast(on ? 'Alle Zutaten ausgewählt' : 'Alle Zutaten abgewählt', {
    action: 'Rückgängig', ms: 6000,
    onAction: async () => { for (const i of S.ings) if (i.avail !== before.includes(i.id)) await patchIng(i.id, { avail: !i.avail }); },
  });
}

function drawGrid() {
  if (!gridBox) return;
  const list = sortIngs(S.ings);
  const n = list.filter((i) => i.avail).length;
  countEl.textContent = `${n} von ${list.length} da`;
  const group = (cat, title) => {
    const items = list.filter((i) => i.cat === cat);
    return h('section.tile-group.' + cat,
      h('h3.group-title', { text: title }),
      h('div.tiles.setup-tiles',
        items.map(setupTile),
        h('button.tile.add-tile', { onclick: () => editSheet({ cat }) }, h('span.tile-ico', { text: '＋' }), h('span.tile-name', { text: 'Neue Zutat' }))));
  };
  gridBox.replaceChildren(h('div.tile-groups', group('veg', 'Vegetarisch 🌱'), group('meat', 'Fleisch & Fisch 🥩')));
}

function setupTile(i) {
  const tile = h('div.tile.setup-tile', { class: (i.avail ? 'on ' : '') + (i.cold ? 'cold' : '') },
    h('button.tile-main', {
      'aria-pressed': String(i.avail),
      'aria-label': `${i.name} ${i.avail ? 'ist da' : 'nicht da'}`,
      onclick: () => {
        patchIng(i.id, { avail: !i.avail });
        sfx(!i.avail ? 'pop' : 'unpop');
      },
    },
    h('span.tile-check', { 'aria-hidden': 'true', text: '✓' }),
    h('span.tile-ico', { 'aria-hidden': 'true' }, symbol(i, '🍽️')),
    h('span.tile-name', { text: i.name }),
    i.cold ? h('span.tile-cold', { text: '❄️ kalt' }) : null),
    h('div.tile-tools',
      h('button.mini-btn.star', {
        class: i.std ? 'is-std' : '',
        'aria-pressed': String(i.std),
        'aria-label': i.std ? 'Standardzutat – antippen zum Entfernen' : 'Als Standardzutat markieren',
        text: i.std ? '⭐' : '☆',
        onclick: (e) => { patchIng(i.id, { std: !i.std, avail: !i.std ? true : i.avail }); pulse(e.currentTarget, 'pop-in'); },
      }),
      h('button.mini-btn', { 'aria-label': `${i.name} bearbeiten`, text: '✏️', onclick: () => editSheet(i) })));
  return tile;
}

const EMOJIS = ['🍅', '🧀', '🌿', '🍄', '🫒', '🫑', '🧅', '🧄', '🌽', '🌶️', '🍍', '🥬', '🥦', '🍆', '🥒', '🥕', '🥔', '🥚', '🍖', '🥓', '🍗', '🐟', '🦐', '🦑', '🍕', '🤍', '🥜', '🍯', '🍋', '🫚', '🌰', '🍐', '🍑', '🥭', '🫛', '✨'];

function editSheet(ing) {
  const isNew = !ing || !ing.id;
  const d = { name: '', cat: 'veg', cold: false, std: false, icon: '', draw: '', avail: true, ...(ing || {}) };
  const name = h('input.big-input', { type: 'text', value: d.name, maxlength: 40, placeholder: 'z. B. Zucchini', 'aria-label': 'Name', oninput: () => suggest() });
  const redraw = [];
  const touched = new Set(); // selbst angetippt → Vorschlag nach Namen ändert das nicht mehr
  const start = { cat: d.cat, cold: d.cold };
  const seg = (opts, key) => {
    const wrap = h('div.segmented', { role: 'radiogroup' });
    const draw = () => wrap.replaceChildren(...opts.map(([v, label]) => h('button', {
      role: 'radio', 'aria-checked': String(d[key] === v), class: d[key] === v ? 'on' : '', text: label,
      onclick: () => { d[key] = v; touched.add(key); draw(); },
    })));
    draw();
    redraw.push(draw);
    return wrap;
  };
  // ---- Symbol: eigene Zeichnungen, darunter (zugeklappt) Emojis ----
  let picked = !isNew; // selbst gewählt → Vorschlag nach Namen greift nicht mehr ein
  let autoName = '';
  const preview = h('span.sym-preview', { 'aria-hidden': 'true' });
  const symText = h('span.muted.small');
  const buttons = [];
  const mark = () => {
    preview.replaceChildren(symbol(d, '🍽️'));
    symText.textContent = d.draw ? (picked ? 'So sieht die Zutat überall aus.' : 'Vorschlag nach dem Namen, du kannst alles ändern.') : d.icon ? 'Emoji. Unten gibt es auch gezeichnete Symbole.' : 'Noch kein Symbol gewählt.';
    for (const [b, k, e] of buttons) {
      const on = k ? d.draw === k : !d.draw && d.icon === e;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    }
  };
  function suggest() {
    if (picked) return;
    const k = kindOf(name.value);
    d.draw = k === 'emoji' ? '' : k;
    const group = DRAWINGS.find(([, , list]) => list.some(([x]) => x === k));
    const veggie = /vegan|vegetar|veggie|pflanzlich/i.test(name.value);
    if (!touched.has('cat')) d.cat = veggie ? 'veg' : group ? group[1] : start.cat;
    if (!touched.has('cold')) d.cold = group ? group[2].find(([x]) => x === k)[2] === 'c' : start.cold;
    redraw.forEach((f) => f());
    mark();
    // Vorgeschlagenes Symbol in der Auswahl sichtbar machen
    const b = buttons.find((x) => x[1] && x[1] === d.draw);
    if (b && box.isConnected) box.scrollTop += b[0].getBoundingClientRect().top - box.getBoundingClientRect().top - 90;
  }
  const pickDrawing = (k, label, cat, cold) => {
    picked = true;
    d.draw = d.draw === k ? '' : k;
    // Neue Zutat ohne eigenen Namen: Name, Kategorie und kalt/warm gleich mit übernehmen
    if (isNew && d.draw && (!name.value.trim() || name.value === autoName)) {
      autoName = label;
      name.value = label;
      if (!touched.has('cat')) d.cat = cat;
      if (!touched.has('cold')) d.cold = cold;
      redraw.forEach((f) => f());
    }
    mark();
  };
  const drawGroups = DRAWINGS.map(([title, cat, list]) => h('section',
    h('h4.sym-title', { text: title }),
    h('div.sym-grid', list.map(([k, label, c]) => {
      const b = h('button.sym-btn', { onclick: () => pickDrawing(k, label, cat, c === 'c') }, drawingSVG(k, label), h('span', { text: label }));
      buttons.push([b, k, '']);
      return b;
    }))));
  const box = h('div.sym-box', { tabindex: '0', 'aria-label': 'Gezeichnete Symbole' }, drawGroups);
  const emojiGrid = h('div.emoji-grid', [...new Set([...(d.icon ? [d.icon] : []), ...EMOJIS])].map((e) => {
    const b = h('button.emoji-btn', { text: e, 'aria-label': 'Symbol ' + e, onclick: () => { picked = true; d.icon = !d.draw && d.icon === e ? '' : e; d.draw = ''; mark(); } });
    buttons.push([b, '', e]);
    return b;
  }));
  mark();
  const s = sheet(isNew ? 'Neue Zutat' : 'Zutat bearbeiten', [
    h('label.field', h('span', { text: 'Name' }), name),
    h('div.field', h('span', { text: 'Kategorie' }), seg([['veg', '🌱 Vegetarisch'], ['meat', '🥩 Fleisch & Fisch']], 'cat')),
    h('div.field', h('span', { text: 'Wann kommt sie drauf?' }), seg([[false, '🔥 Vor dem Backen'], [true, '❄️ Nach dem Backen (kalt)']], 'cold')),
    h('div.field', h('span', { text: 'Standardzutat?' }), seg([[false, 'Nein'], [true, '⭐ Ja, immer vorausgewählt']], 'std')),
    h('div.field', h('span', { text: 'Symbol' }),
      h('div.sym-now', preview, symText),
      box,
      h('details.sym-emoji', h('summary', { text: 'Lieber ein Emoji' }), emojiGrid)),
    h('div.row.end',
      isNew ? null : h('button.btn.danger.ghost', {
        onclick: async () => {
          s.close();
          const removed = await deleteIng(d.id);
          if (removed) toast(`„${removed.name}“ gelöscht`, { action: 'Rückgängig', onAction: () => upsertIng(removed), ms: 6000 });
        },
      }, '🗑️ Löschen'),
      h('button.btn.primary', {
        onclick: async () => {
          const n = name.value.trim();
          if (!n) { toast('Bitte einen Namen eingeben.'); name.focus(); return; }
          const dup = S.ings.find((x) => x.name.toLowerCase() === n.toLowerCase() && x.id !== d.id);
          if (dup) { toast(`„${dup.name}“ gibt es schon.`); return; }
          await upsertIng({ ...d, name: n, ...(isNew ? { created: Date.now() } : {}) });
          s.close();
          toast(isNew ? `„${n}“ hinzugefügt ✓` : 'Gespeichert ✓');
        },
      }, isNew ? 'Hinzufügen' : 'Speichern')),
  ], { wide: true });
  if (isNew) setTimeout(() => name.focus(), 50);
  else setTimeout(() => {
    const b = buttons.find((x) => x[1] && x[1] === d.draw);
    if (b) box.scrollTop += b[0].getBoundingClientRect().top - box.getBoundingClientRect().top - 90;
  }, 50);
}
