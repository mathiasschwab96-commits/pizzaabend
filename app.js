// Pizzaabend – Start, Kopfzeile, Navigation (inkl. Android-Zurück-Geste), Einstellungen ⚙️
import { S, on, emit, loadAll, saveSettings, saveDevice, setPhase, isOrderDevice, isBakeDevice, clearLog, opt, useDrawings, dropDrawings } from './store.js';
import * as db from './db.js';
import { h, toast, sheet, confirmBox, hasOverlay, closeTop, download, switchRow } from './ui.js';
import { applyMotionClass, pulse, sfx, buzz } from './fx.js';
import { createPizza } from './pizza.js';
import { setupView } from './setup.js';
import { orderView, ordersListSheet, sentListSheet } from './order.js';
import { bakeView, statsSheet } from './bake.js';
import { pairView, pairCard, connLabel, join, scanSheet } from './pair.js';
import { toppingOrderSheet } from './topping-order.js';
import * as sync from './sync.js';

export const VERSION = '1.2.0';

const main = document.getElementById('main');
let view = null;
let viewName = '';

// ---------- Ansichten ----------
const welcomeView = {
  mount(m) {
    m.className = 'view view-welcome';
    const p = createPizza();
    m.append(h('section.welcome',
      h('div.welcome-pizza', p.el),
      h('h1.brand-title', { text: 'Pizzaabend' }),
      h('p.lead', { text: 'Gäste stellen ihre Pizza zusammen – du backst. Wie viele Geräte nutzt du heute?' }),
      h('div.choice-grid',
        choice('📱', 'Ein Gerät', 'Zutaten wählen, Gäste bestellen, dann backen – alles auf diesem Gerät. Klappt komplett offline.', () => setMode('single')),
        choice('📱📱', 'Zwei Geräte', 'Ein Bestellgerät geht bei den Gästen herum, das Backgerät bleibt bei dir in der Küche.', () => roleStep(m)))));
    // Die Pizza belegt sich wie von selbst
    const demo = db.seedIngredients().filter((i) => /Tomatensauce|Mozzarella|Basilikum|Salami|Champignons|Oliven/.test(i.name));
    demo.forEach((it, k) => setTimeout(() => p.set(demo.slice(0, k + 1)), 300 + k * 260));
    roleShown = false;
  },
  back() {
    if (!roleShown) return false;
    main.replaceChildren();
    welcomeView.mount(main);
    return true;
  },
};
let roleShown = false;
function choice(ico, title, text, onclick) {
  return h('button.choice', { onclick }, h('span.choice-ico', { text: ico }), h('span.choice-title', { text: title }), h('span.choice-text', { text }));
}
function roleStep(m) {
  roleShown = true;
  m.replaceChildren(h('section.welcome',
    h('h1.page-title', { text: 'Welches Gerät ist das hier?' }),
    h('div.choice-grid',
      choice('👨‍🍳', 'Backgerät', 'Bleibt bei dir in der Küche: Zutaten, Warteschlange, Backen.', () => setMode('dual', 'bake')),
      choice('🧾', 'Bestellgerät', 'Wird unter den Gästen herumgereicht und zeigt nur die Bestellung.', () => setMode('dual', 'order'))),
    h('button.btn.link', { onclick: () => { m.replaceChildren(); welcomeView.mount(m); } }, '◀ Zurück')));
}
function setMode(mode, role = null) {
  const keepRoom = S.device.role === role && S.device.room;
  S.device = { ...S.device, mode, role, room: role === 'bake' ? (keepRoom || sync.newRoom()) : role === 'order' ? S.device.room : '' };
  saveDevice();
  sync.start();
  if (mode === 'single' && S.day.phase === 1 && S.day.orders.length) setPhase(2);
  emit('device');
}

const VIEWS = { welcome: welcomeView, setup: setupView, order: orderView, bake: bakeView, pair: pairView };

function defaultView() {
  const d = S.device;
  if (!d.mode) return 'welcome';
  if (d.mode === 'single') return ['setup', 'order', 'bake'][S.day.phase - 1];
  if (d.role === 'bake') return S.day.phase === 3 ? 'bake' : 'setup';
  if (d.role === 'order') return d.room && (S.remote.list.length || S.conn.state === 'on') ? 'order' : 'pair';
  return 'welcome';
}

function show(name, { force = false } = {}) {
  if (!VIEWS[name]) name = defaultView();
  if (name === viewName && !force) return;
  view?.unmount?.();
  viewName = name;
  view = VIEWS[name];
  main.replaceChildren();
  main.className = '';
  view.mount(main);
  window.scrollTo(0, 0);
  renderHeader();
  document.body.dataset.view = name;
}

on('nav', (name) => {
  if (S.device.mode === 'single') {
    const phase = { setup: 1, order: 2, bake: 3 }[name];
    if (phase && S.day.phase !== phase) setPhase(phase);
  } else if (isBakeDevice()) {
    const phase = { setup: 1, bake: 3 }[name];
    if (phase && S.day.phase !== phase) setPhase(phase);
  }
  show(name);
});
on('device', () => show(defaultView(), { force: true }));
on('day', () => show(defaultView(), { force: true }));
on('remote', () => { if (viewName === 'pair' && S.remote.list.length) { toast('Verbunden 🟢 – los geht’s!'); show('order'); } });
on('conn', () => {
  renderConn();
  if (viewName === 'pair' && S.conn.state === 'on') setTimeout(() => { if (viewName === 'pair' && S.remote.list.length) show('order'); }, 300);
});
on('phase', renderHeader);
// Bestellung vom Bestellgerät, während das Backgerät gerade nicht die Warteschlange zeigt
on('orders', (d) => {
  if (!d?.added || !d.remote || viewName === 'bake') return;
  const o = S.day.orders.find((x) => x.id === d.added);
  sfx('bell');
  buzz([90, 60, 90]);
  toast(`🔔 Neue Bestellung von ${o?.guest || 'Gast'}`, { action: 'Zum Backen', onAction: () => emit('nav', 'bake'), ms: 6000 });
});

// ---------- Kopfzeile ----------
const header = document.getElementById('top');
function renderHeader() {
  const d = S.device;
  const phase = viewName === 'setup' ? 1 : viewName === 'order' ? 2 : viewName === 'bake' ? 3 : 0;
  const phases = isOrderDevice() ? [[2, 'Bestellen']] : isBakeDevice() ? [[1, 'Zutaten'], [3, 'Backen']] : [[1, 'Zutaten'], [2, 'Bestellen'], [3, 'Backen']];
  header.replaceChildren(
    h('div.brand', { 'aria-label': 'Pizzaabend' }, h('span.brand-ico', { text: '🍕' }), h('span.brand-name', { text: 'Pizzaabend' })),
    phase && d.mode ? h('ol.phasebar', { 'aria-label': 'Ablauf' }, phases.map(([n, label], i) => h('li', { class: n === phase ? 'now' : n < phase ? 'past' : '' },
      i ? h('span.ph-arrow', { 'aria-hidden': 'true', text: '›' }) : null,
      h('span.ph-num', { text: String(n) }), h('span.ph-label', { text: label })))) : h('span'),
    h('div.top-right',
      d.mode === 'dual' ? h('button.conn', { id: 'conn', onclick: openSettings, 'aria-label': 'Verbindungsstatus' }) : null,
      h('button.icon-btn.gear', { 'aria-label': 'Einstellungen', onclick: openSettings, text: '⚙️' })));
  renderConn();
}
function renderConn() {
  const b = document.getElementById('conn');
  if (!b) return;
  const l = connLabel();
  const waiting = isOrderDevice() ? S.log.list.filter((o) => !o.acked).length : 0;
  b.replaceChildren(h('span', { text: l.dot }), waiting ? h('small', { text: ` ⏳${waiting}` }) : '');
  b.title = l.text;
  b.setAttribute('aria-label', 'Verbindung: ' + l.text);
}
on('log', renderConn);

// ---------- Android-Zurück-Geste ----------
// Wir halten immer einen eigenen Eintrag im Verlauf. „Zurück“ landet bei uns: Fenster schließen,
// einen Bestellschritt zurück – aber nie raus aus der App oder in Admin-Bereiche.
let armedWithGesture = false;
function arm() {
  history.pushState({ pizza: Date.now() }, '');
  armedWithGesture = navigator.userActivation ? navigator.userActivation.isActive : true;
}
addEventListener('popstate', () => {
  if (hasOverlay()) closeTop();
  else if (!view?.back?.()) pulse(header, 'wiggle');
  arm();
});
// Chrome überspringt Verlaufseinträge ohne Berührung – deshalb nach dem ersten Tippen neu setzen
addEventListener('pointerup', () => { if (!armedWithGesture) arm(); }, { capture: true });

// ---------- Einstellungen ⚙️ ----------
let installPrompt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });
addEventListener('appinstalled', () => { installPrompt = null; toast('Installiert! 🍕'); });

// „Einstellungen vor Gästen schützen“: kleine Rechenaufgabe gegen versehentliches Verstellen (kein echter Zugriffsschutz).
// Am Backgerät nicht nötig – dort sind keine Gäste.
function openSettings() {
  if (!opt('guestLock') || isBakeDevice()) { settings(); return; }
  const a = 6 + Math.floor(Math.random() * 4);
  const b = 3 + Math.floor(Math.random() * 6);
  const answers = [a * b, a * b + a, a * b - b, a * b + 2].sort(() => Math.random() - 0.5);
  const q = sheet('Nur für den Gastgeber', [
    h('p.lock-q', { text: `Wie viel ist ${a} × ${b}?` }),
    h('div.lock-answers', answers.map((n) => h('button.btn', {
      text: String(n),
      onclick: () => {
        q.close();
        if (n === a * b) settings(); else toast('Leider falsch 😉');
      },
    }))),
  ], { cls: 'small' });
}

function settings() {
  const d = S.device;
  const sections = [];
  const go = (name) => { s.close(); emit('nav', name); };

  if (d.mode === 'single') {
    sections.push(section('Ablauf', h('div.phase-buttons',
      h('button.btn', { onclick: () => go('setup') }, '1 · Zutaten'),
      h('button.btn', { onclick: () => go('order') }, '2 · Bestellen'),
      h('button.btn', { onclick: () => go('bake') }, '3 · Backen'))));
  }
  if (isBakeDevice()) {
    sections.push(section('Ablauf', h('div.phase-buttons',
      h('button.btn', { onclick: () => go('setup') }, '1 · Zutaten'),
      h('button.btn', { onclick: () => go('bake') }, '3 · Backen'))));
  }
  if (!isOrderDevice() && d.mode) {
    sections.push(section('Bestellungen', h('div.row.wrap',
      h('button.btn', { onclick: () => ordersListSheet() }, `🧾 Bestellungen ansehen (${S.day.orders.length})`),
      h('button.btn', { onclick: () => { s.close(); statsSheet(); } }, '🏁 Abend beenden & Statistik'))));
  }
  if (isBakeDevice()) {
    sections.push(section('Gerät koppeln', pairCard(), h('div.row.wrap',
      h('button.btn.small.ghost', { onclick: () => sync.start() }, '🔄 Neu verbinden'),
      h('button.btn.small.ghost', {
        onclick: async () => {
          if (!(await confirmBox('Neuen Code erzeugen?', { ok: 'Neuer Code', detail: 'Das Bestellgerät muss danach neu gekoppelt werden.' }))) return;
          S.device.room = sync.newRoom();
          saveDevice();
          sync.start();
          s.close();
          settings();
        },
      }, '🔑 Neuen Code erzeugen'))));
  }
  if (isOrderDevice()) {
    const l = connLabel();
    sections.push(section('Verbindung zur Küche',
      h('p', { text: `${l.dot} ${l.text}` + (d.room ? ` · Code ${d.room}` : '') }),
      S.conn.note ? h('p.muted.small', { text: S.conn.note }) : null,
      h('div.row.wrap',
        h('button.btn', { onclick: () => sentListSheet() }, `📨 Heute verschickt (${S.log.list.length})`),
        h('button.btn.small.ghost', { onclick: () => { sync.kick(); sync.start(); toast('Verbinde neu …'); } }, '🔄 Neu verbinden'),
        'BarcodeDetector' in window ? h('button.btn.small.ghost', { onclick: () => { s.close(); scanSheet(join); } }, '📷 Neu koppeln (QR)') : null,
        h('button.btn.small.ghost', { onclick: () => { s.close(); show('pair', { force: true }); } }, '⌨️ Code eingeben'),
        S.log.list.some((o) => o.acked) ? h('button.btn.small.ghost', { onclick: () => { clearLog(); toast('Liste geleert'); } }, '🧹 Angekommene aus der Liste entfernen') : null)));
  }

  const set = (k, v) => { S.settings[k] = v; saveSettings(); applySettings(); };
  // Backen & Bestellen (am Backgerät bzw. Einzelgerät; die Bestell-Schalter gehen automatisch ans Bestellgerät)
  const flip = (k) => (v) => { set(k, v); emit('settings'); };
  if (!isOrderDevice() && d.mode) {
    sections.push(section('🔥 Backen',
      switchRow('Zu zweit backen', S.settings.duo, flip('duo'), 'Zeigt die Pizza im Ofen und die nächste zum Belegen gleichzeitig'),
      switchRow('Zutaten in Belag-Reihenfolge', S.settings.topOrder, flip('topOrder'), 'Was zuerst auf die Pizza kommt, steht oben'),
      h('button.btn.small', { onclick: () => toppingOrderSheet() }, '↕️ Belag-Reihenfolge ändern'),
      switchRow('Bildschirm anlassen', S.settings.awake, flip('awake'), 'Beim Backen geht der Bildschirm nicht aus')));
    sections.push(section('🍕 Bestellen',
      switchRow('Gewählte Zutaten oben sammeln', S.settings.selTop, flip('selTop'), 'Was schon auf der Pizza ist, wandert nach oben'),
      switchRow('Schritt „Wunsch“ anzeigen', S.settings.noteStep, flip('noteStep'), 'Gäste können eine Notiz an die Küche schreiben'),
      switchRow('Einstellungen vor Gästen schützen', S.settings.guestLock, flip('guestLock'), 'Kleine Rechenaufgabe vor ⚙️')));
  } else if (isOrderDevice()) {
    sections.push(section('🍕 Bestellen', h('p.muted.small', { text: 'Die Schalter fürs Bestellen stellst du am Backgerät ein (⚙️).' })));
  }

  // Darstellung
  const themeSeg = h('div.segmented', ...[['auto', 'Automatisch'], ['light', '☀️ Hell'], ['dark', '🌙 Dunkel']].map(([v, label]) => h('button', {
    class: S.settings.theme === v ? 'on' : '', text: label,
    onclick: (e) => { set('theme', v); [...themeSeg.children].forEach((b) => b.classList.toggle('on', b === e.currentTarget)); },
  })));
  sections.push(section('Darstellung & Töne',
    switchRow('Animationen', S.settings.anim, (v) => set('anim', v), 'Belag fällt auf die Pizza, Konfetti …'),
    switchRow('Töne', S.settings.sound, (v) => set('sound', v), 'Klingel bei neuer Bestellung, Klicks'),
    switchRow('Vibration', S.settings.vibrate, (v) => set('vibrate', v)),
    h('div.field', h('span', { text: 'Design' }), themeSeg),
    isOrderDevice() || !d.mode ? null : h('div.field', h('span', { text: 'Zutaten-Symbole' }),
      h('p.muted.small', { text: 'Gezeichnete Symbole statt Emojis, für alle Zutaten mit passender Zeichnung.' }),
      h('button.btn.small', {
        onclick: async () => {
          const ids = await useDrawings();
          if (!ids.length) { toast('Alle passenden Zutaten haben schon ein gezeichnetes Symbol.'); return; }
          toast(ids.length === 1 ? '1 Zutat umgestellt' : `${ids.length} Zutaten umgestellt`, { action: 'Rückgängig', ms: 6000, onAction: () => dropDrawings(ids) });
        },
      }, '🎨 Zeichnungen übernehmen'))));

  // Sicherung
  if (!isOrderDevice()) {
    const withHist = h('input', { type: 'checkbox', checked: true });
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => importFile(file) });
    sections.push(section('Sicherung',
      h('p.muted.small', { text: 'Zutatenliste, Einstellungen (und vergangene Abende) als Datei sichern oder auf ein anderes Gerät übertragen.' }),
      h('label.check-line', withHist, h('span', { text: 'Vergangene Abende mitsichern' })),
      h('div.row.wrap',
        h('button.btn', {
          onclick: async () => {
            const data = await db.exportBackup(withHist.checked);
            download(`pizzaabend-sicherung-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2));
          },
        }, '⬇️ Sicherung speichern'),
        h('button.btn', { onclick: () => file.click() }, '⬆️ Sicherung laden'), file)));
  }

  // Gerät & App
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  sections.push(section('Gerät & App',
    h('p.muted.small', { text: `Modus: ${d.mode === 'dual' ? `Zwei Geräte · ${d.role === 'bake' ? 'Backgerät' : 'Bestellgerät'}` : d.mode === 'single' ? 'Ein Gerät' : '–'}` }),
    h('div.row.wrap',
      h('button.btn', { onclick: () => { s.close(); changeMode(); } }, '🔀 Modus / Gerät ändern'),
      standalone ? h('span.muted.small', { text: '✅ Läuft als installierte App' })
        : h('button.btn', {
          onclick: async () => {
            if (!installPrompt) { toast('In Chrome: Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.', { ms: 6000 }); return; }
            installPrompt.prompt();
            await installPrompt.userChoice.catch(() => null);
            installPrompt = null;
          },
        }, '📲 Als App installieren')),
    h('p.muted.small', { text: `Pizzaabend ${VERSION} · Datenversion ${db.SCHEMA}` })));

  const s = sheet('Einstellungen', sections, { wide: true, cls: 'settings' });
}
function section(title, ...kids) {
  return h('section.set-section', h('h3', { text: title }), ...kids);
}

async function changeMode() {
  if (S.device.role === 'order' && S.log.list.some((o) => !o.acked)) {
    if (!(await confirmBox('Es warten noch Bestellungen auf die Küche', { ok: 'Trotzdem ändern', detail: 'Sie bleiben gespeichert und werden gesendet, sobald dieses Gerät wieder als Bestellgerät verbunden ist.' }))) return;
  }
  sync.stop();
  S.device = { ...S.device, mode: null };
  saveDevice();
  show('welcome', { force: true });
}

async function importFile(input) {
  const f = input.files?.[0];
  input.value = '';
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    const r = await db.importBackup(data);
    await loadAll();
    applySettings();
    emit('ings');
    emit('settings');
    toast(`Geladen: ${r.ing} Zutaten${r.hist ? `, ${r.hist} vergangene Abende` : ''} ✓` + (r.newer ? ' (Datei stammt aus einer neueren App-Version)' : ''), { ms: 6000 });
    if (viewName === 'setup') show('setup', { force: true });
  } catch (e) {
    toast('Sicherung konnte nicht gelesen werden: ' + (e.message || e), { ms: 6000 });
  }
}

// ---------- Design ----------
const THEME_COLORS = { light: '#C8361F', dark: '#1B130E' };
function applySettings() {
  const t = S.settings.theme;
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]').content = dark ? THEME_COLORS.dark : THEME_COLORS.light;
  applyMotionClass();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applySettings);

// Kopplungs-Link aus dem QR-Code: …/#join=ABCDE
async function joinFromHash(running) {
  if (!location.hash.includes('join=')) return;
  const room = sync.roomFromText(location.hash);
  history.replaceState(history.state, '', location.pathname + location.search);
  if (!room) return;
  if (isBakeDevice() && S.day.orders.length) {
    toast('Dieses Gerät ist das Backgerät – Kopplungs-Link ignoriert. (⚙️ → Modus ändern)', { ms: 6000 });
    return;
  }
  if (isOrderDevice() && S.device.room === room) return;
  S.device = { ...S.device, mode: 'dual', role: 'order', room, pairedAt: Date.now() };
  await saveDevice();
  if (running) { sync.start(); emit('device'); }
}

// ---------- Start ----------
async function boot() {
  try {
    await loadAll();
  } catch (e) {
    main.replaceChildren(h('div.empty', h('h2', { text: 'Speicher nicht verfügbar' }), h('p', { text: 'Bitte die App nicht im Inkognito-Modus öffnen. (' + (e.message || e) + ')' })));
    return;
  }
  applySettings();
  // Browser bitten, die Daten nie bei Speicherknappheit zu löschen
  navigator.storage?.persist?.().catch(() => {});

  await joinFromHash(false);
  arm();
  sync.start();
  show(defaultView(), { force: true });
  // App war schon offen und der Link ändert nur den #-Teil
  addEventListener('hashchange', () => joinFromHash(true));

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            toast('Neue Version da – wird beim nächsten Start geladen.', { action: 'Jetzt neu laden', onAction: () => location.reload(), ms: 8000 });
          }
        });
      });
    }).catch(() => {});
  }
}
boot();
