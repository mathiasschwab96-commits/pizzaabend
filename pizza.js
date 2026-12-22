// Pizzaabend – die gezeichnete Pizza (SVG), die sich live belegt, und lustige Pizzanamen
const NS = 'http://www.w3.org/2000/svg';

// ---------- Welche Zeichnung passt zu welcher Zutat? (nach Namen) ----------
const KINDS = [
  [/tomatensauce|sugo|passata|pomodoro|tomatensoße|pizzasauce/, 'sauce'],
  [/creme|crème|schmand|sauerrahm|bianca|ricotta|frischkäse/, 'cream'],
  [/burrata|stracciatella/, 'burrata'],
  [/parmesan|grana|pecorino|splitter/, 'parm'],
  [/gorgonzola|blauschimmel/, 'gorgo'],
  [/mozzarella|fior di latte|scamorza|käse|kaese|provola|taleggio|cheddar|gouda/, 'cheese'],
  [/nduja/, 'nduja'],
  [/salami|pepperoni|spianata|chorizo|wurst/, 'salami'],
  [/prosciutto|crudo|parma|serrano|bresaola/, 'crudo'],
  [/schinken|cotto|speck|bacon|pancetta|kochschinken/, 'ham'],
  [/thunfisch|tonno|lachs|garnel|meeresfr|fisch/, 'tuna'],
  [/sardell|anchovi|acciug/, 'anchovy'],
  [/pilz|champignon|funghi|steinpilz|pfifferling/, 'mush'],
  [/olive/, 'olive'],
  [/paprika|peperon(?!cin)/, 'pepper'],
  [/peperoncin|chili|jalape|pfefferon/, 'chili'],
  [/zwiebel|cipoll|schalott/, 'onion'],
  [/rucola|rauke/, 'rocket'],
  [/spinat|mangold|grünkohl/, 'spinach'],
  [/basilik|oregano|kräuter|petersil|thymian|rosmarin/, 'basil'],
  [/mais|corn/, 'corn'],
  [/kirschtomat|cherry|datterini|tomate/, 'tomato'],
  [/ananas/, 'pine'],
  [/knoblauch|aglio/, 'garlic'],
  [/kapern/, 'caper'],
  [/\bei\b|eier/, 'egg'],
  [/artischock/, 'artichoke'],
  [/zucchini|aubergine|melanzan/, 'zucchini'],
  [/honig|öl|oel|pesto|balsam/, 'drizzle'],
];
export function kindOf(name) {
  const n = (name || '').toLowerCase();
  for (const [re, k] of KINDS) if (re.test(n)) return k;
  return 'emoji';
}

// Anzahl Stücke je Zeichnung
const COUNT = { salami: 9, ham: 7, crudo: 5, tuna: 7, anchovy: 6, mush: 8, olive: 10, pepper: 9, chili: 9, onion: 9, rocket: 14, spinach: 8, basil: 6, corn: 20, tomato: 7, pine: 9, garlic: 9, caper: 16, artichoke: 5, zucchini: 7, parm: 12, gorgo: 7, cheese: 9, nduja: 6, emoji: 6, egg: 1, burrata: 1, drizzle: 1 };

// ---------- Zufall, aber für jede Zutat immer gleich ----------
function hash(s) {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
  return x >>> 0;
}
function rng(seed) {
  let a = seed || 1;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- Formen der Beläge (Mittelpunkt 0,0) ----------
const SHAPE = {
  salami: () => '<circle r="9.5" fill="#B12A30" stroke="#7E1A20" stroke-width="1.2"/><circle cx="-3" cy="-2" r="1.5" fill="#F3C1B0"/><circle cx="3" cy="2.5" r="1.3" fill="#F3C1B0"/><circle cx="2" cy="-4" r="1" fill="#F3C1B0"/><circle cx="-2" cy="4" r="1" fill="#F3C1B0"/>',
  nduja: () => '<path d="M-7 -3C-4 -8 5 -7 7 -2S3 7 -2 6-9 1-7-3Z" fill="#C2311F" opacity=".92"/>',
  ham: () => '<path d="M-10 -5Q-4 -8 2 -5T10 -4L9 5Q3 8-3 5T-10 5Z" fill="#F2A3A7" stroke="#D97C84" stroke-width="1"/><path d="M-7 1Q0 -2 7 1" stroke="#FBD3D2" stroke-width="1.5" fill="none"/>',
  crudo: () => '<path d="M-13 -2C-7 -10 0 4 6 -4S14 -1 13 3C8 10 1-3-5 5S-14 3-13-2Z" fill="#E0727C" stroke="#C25560" stroke-width=".8"/><path d="M-11 -1C-6 -7 0 3 6 -3" stroke="#FBE3E0" stroke-width="1.6" fill="none"/>',
  tuna: () => '<path d="M-7 -3C-3 -7 4 -6 7 -2 5 3 1 6-4 5-8 3-9 0-7-3Z" fill="#CFA58A" stroke="#A98066" stroke-width=".8"/><path d="M-4 -1L3 -2M-3 2L4 1" stroke="#A98066" stroke-width=".7"/>',
  anchovy: () => '<path d="M-11 0C-6 -3 5 -3 9 0 5 3-6 3-11 0ZM9 0L12 -3 12 3Z" fill="#7B6A5E" stroke="#4E4038" stroke-width=".6"/>',
  mush: () => '<path d="M-8 1A8 7.5 0 0 1 8 1Z" fill="#E6D3B8" stroke="#A88B66" stroke-width="1"/><path d="M-3 1H3V6Q0 8-3 6Z" fill="#F1E6D4" stroke="#A88B66" stroke-width="1"/><path d="M-5 1Q0 -2 5 1" stroke="#C8AE8A" stroke-width=".7" fill="none"/>',
  olive: (n) => `<circle r="4.2" fill="none" stroke="${/grün|gruen/.test(n) ? '#7D8B2C' : '#2B2622'}" stroke-width="2.8"/>`,
  pepper: (n) => `<path d="M-8 2Q0 -8 8 2" fill="none" stroke="${/rot/.test(n) ? '#D4362B' : /gelb/.test(n) ? '#F0C228' : '#3E9B3A'}" stroke-width="3.4" stroke-linecap="round"/>`,
  chili: () => '<circle r="3.6" fill="#F2613E" stroke="#C81F17" stroke-width="1.5"/><circle r="1" fill="#FCE2A0"/>',
  onion: () => '<path d="M-7 2A7 7 0 0 1 7 2" fill="none" stroke="#9B4F8E" stroke-width="2"/><path d="M-4.5 2A4.5 4.5 0 0 1 4.5 2" fill="none" stroke="#C98BBE" stroke-width="1.2"/>',
  rocket: () => '<path d="M0 -9L2 -6 4 -6 2 -3 5 -2 2 0 4 3 1 3 0 9-1 3-4 3-2 0-5-2-2-3-4-6-2-6Z" fill="#4C9A2E" stroke="#2F6B1A" stroke-width=".5"/>',
  spinach: () => '<path d="M0 -10C8 -6 8 5 0 10C-8 5-8-6 0-10Z" fill="#2F6E2C"/><path d="M0 -9V9" stroke="#1E4D1C" stroke-width="1"/>',
  basil: () => '<path d="M0 -9C7 -5 7 5 0 9C-7 5-7-5 0-9Z" fill="#2E8B3A"/><path d="M0 -8V8M0 -2L3 -4M0 2L-3 0" stroke="#1D5E26" stroke-width="1"/>',
  corn: () => '<circle r="2.8" fill="#F6C61B" stroke="#D59F0A" stroke-width=".8"/>',
  tomato: () => '<circle r="7" fill="#DD3B2B"/><circle r="4.6" fill="#F26A4F"/><circle cx="-1.6" cy="-1" r=".8" fill="#FBE29C"/><circle cx="1.8" cy=".5" r=".8" fill="#FBE29C"/><circle cx="0" cy="2" r=".8" fill="#FBE29C"/>',
  pine: () => '<path d="M-5 -4H5L3 5H-3Z" fill="#F7D65A" stroke="#E0B32E" stroke-width="1" stroke-linejoin="round"/>',
  garlic: () => '<ellipse rx="3.6" ry="2.6" fill="#FBF3DF" stroke="#D9C9A3" stroke-width=".8"/>',
  caper: () => '<circle r="2.2" fill="#6D7F2E" stroke="#4A5A1A" stroke-width=".6"/>',
  artichoke: () => '<path d="M0 -8C5 -5 6 2 0 8-6 2-5-5 0-8Z" fill="#8FA557" stroke="#5E7535" stroke-width="1"/><path d="M0 -5C2 -2 2 2 0 5M0-5C-2-2-2 2 0 5" stroke="#C8D59A" stroke-width=".8" fill="none"/>',
  zucchini: () => '<circle r="6.5" fill="#E9E3B4" stroke="#3E7A2C" stroke-width="2"/><circle r="1.6" fill="#D6CD8C"/>',
  cheese: () => '<path d="M-12 -2C-11 -10 4 -12 10 -5S9 9 0 10-13 6-12-2Z" fill="#FFF8E6" stroke="#EEDDB0" stroke-width="1.2"/>',
  gorgo: () => '<path d="M-9 -2C-8 -8 3 -9 8 -4S7 7 0 8-10 5-9-2Z" fill="#F4EEDC" stroke="#DCD2B4" stroke-width="1"/><path d="M-5 -1Q-1 2 3 -2M-2 4Q1 2 4 4" stroke="#6F8AA0" stroke-width="1.2" fill="none"/>',
  parm: () => '<path d="M-6 -2L5 -4 6 0-5 3Z" fill="#F5E7C1" stroke="#D3B97F" stroke-width=".7"/>',
  egg: () => '<path d="M-22 -4C-20 -20 8 -22 18 -10S18 16 2 18-24 12-22-4Z" fill="#FFFDF5" stroke="#EDE4CE" stroke-width="1.5"/><circle cx="-1" cy="-1" r="8.5" fill="#F7B21B" stroke="#E2900A" stroke-width="1"/><circle cx="-3.5" cy="-3.5" r="2.5" fill="#FDD877"/>',
  burrata: () => '<circle r="19" fill="#FFFEF8" stroke="#E8DFC6" stroke-width="2"/><path d="M-10 -6Q0 -14 10 -6" stroke="#F1EBDA" stroke-width="3" fill="none"/><circle cx="-6" cy="-7" r="4" fill="#fff"/>',
  drizzle: () => '<path d="M-55 -20C-30 -40 -10 10 15 -15S50 -10 60 10M-50 30C-20 10 0 50 30 25" stroke="#E0A42A" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".75"/>',
};

function emojiShape(icon) {
  const t = (icon || '🍽️').replace(/[<>&"]/g, '');
  return `<text font-size="13" text-anchor="middle" dominant-baseline="central">${t}</text>`;
}

let defsReady = false;
function ensureDefs() {
  if (defsReady) return;
  defsReady = true;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  svg.innerHTML = `<defs>
    <radialGradient id="pz-crust" cx="50%" cy="45%" r="55%"><stop offset="78%" stop-color="#F0C27A"/><stop offset="92%" stop-color="#D9973F"/><stop offset="100%" stop-color="#A9652A"/></radialGradient>
    <radialGradient id="pz-sauce" cx="45%" cy="40%" r="65%"><stop offset="0%" stop-color="#D8462A"/><stop offset="100%" stop-color="#B22A18"/></radialGradient>
    <radialGradient id="pz-cream" cx="45%" cy="40%" r="65%"><stop offset="0%" stop-color="#FFF9EC"/><stop offset="100%" stop-color="#F1E3C4"/></radialGradient>
    <radialGradient id="pz-dough" cx="45%" cy="40%" r="65%"><stop offset="0%" stop-color="#F8DFA9"/><stop offset="100%" stop-color="#EBC57F"/></radialGradient>
  </defs>`;
  document.body.prepend(svg);
}

function sauceBlob(fill) {
  // leicht unregelmäßiger Rand
  const pts = [];
  const r = rng(7);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const rad = 79 + r() * 4;
    pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[(i + 1) % pts.length];
    const q = pts[(i + 2) % pts.length];
    d += ` Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`;
  }
  return `<path d="${d}Z" fill="url(#${fill})"/>`;
}

// Pizza erzeugen: const p = createPizza(); el.append(p.el); p.set(items, animate)
export function createPizza({ label = 'Deine Pizza' } = {}) {
  ensureDefs();
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-100 -100 200 200');
  svg.setAttribute('class', 'pizza');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  // Rand mit „Leopardenflecken“ wie aus dem Holzofen
  const spots = [];
  const r = rng(42);
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2;
    const rad = 86 + r() * 8;
    spots.push(`<ellipse cx="${(Math.cos(a) * rad).toFixed(1)}" cy="${(Math.sin(a) * rad).toFixed(1)}" rx="${(2 + r() * 3).toFixed(1)}" ry="${(1.5 + r() * 2).toFixed(1)}" fill="#5A2F14" opacity="${(0.35 + r() * 0.4).toFixed(2)}"/>`);
  }
  svg.innerHTML = `<circle r="97" cy="4" fill="#000" opacity=".12"/><circle r="96" fill="url(#pz-crust)"/>${spots.join('')}
    <circle r="82" fill="url(#pz-dough)"/>
    <g class="pz-l0"></g><g class="pz-l1"></g><g class="pz-l2"></g><g class="pz-l3"></g>`;
  const layers = [0, 1, 2, 3].map((i) => svg.querySelector('.pz-l' + i));
  const groups = new Map(); // id → g
  let reduce = false;

  function build(item, idx, delayBase) {
    const kind = kindOf(item.name);
    const g = document.createElementNS(NS, 'g');
    g.dataset.id = item.id;
    let layer = 2;
    let html = '';
    if (kind === 'sauce' || kind === 'cream') {
      layer = 0;
      html = `<g class="pz-piece pz-spread" style="--d:${delayBase}ms">${sauceBlob(kind === 'sauce' ? 'pz-sauce' : 'pz-cream')}</g>`;
    } else if (kind === 'burrata' || kind === 'egg' || kind === 'drizzle') {
      layer = 3;
      html = `<g transform="rotate(${hash(item.id) % 360})"><g class="pz-piece" style="--d:${delayBase}ms">${SHAPE[kind]()}</g></g>`;
    } else {
      if (kind === 'cheese' || kind === 'gorgo') layer = 1;
      if (item.cold) layer = 3;
      const n = COUNT[kind] || 6;
      const rand = rng(hash(item.id + item.name));
      const off = rand() * Math.PI * 2;
      const R = kind === 'cheese' ? 60 : 68;
      const shape = kind === 'emoji' ? emojiShape(item.icon) : SHAPE[kind](item.name.toLowerCase());
      const scale = kind === 'cheese' ? 1.05 : 1;
      for (let k = 0; k < n; k++) {
        const rad = R * Math.sqrt((k + 0.5) / n) + (rand() - 0.5) * 8;
        const a = k * 2.39996 + off + (rand() - 0.5) * 0.4;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        html += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.floor(rand() * 360)}) scale(${scale})"><g class="pz-piece" style="--d:${delayBase + k * 28}ms">${shape}</g></g>`;
      }
    }
    g.innerHTML = html;
    if (!reduce) g.classList.add('pz-new');
    layers[layer].append(g);
    return g;
  }

  return {
    el: svg,
    set(items, animate = true) {
      reduce = !animate;
      const want = new Set(items.map((i) => i.id));
      for (const [id, g] of groups) {
        if (want.has(id)) continue;
        groups.delete(id);
        if (animate) { g.classList.add('pz-out'); setTimeout(() => g.remove(), 220); } else g.remove();
      }
      let added = 0;
      items.forEach((it, idx) => {
        if (groups.has(it.id)) return;
        groups.set(it.id, build(it, idx, animate ? added++ * 60 : 0));
      });
    },
  };
}

// ---------- Lustige Pizzanamen ----------
const POOLS = {
  nuda: ['Pizza Zen von {n}', 'La Minimalista di {n}', '{n}s Nackte'],
  hot: ['La Piccante di {n}', 'Diavola {n}', '{n}s Inferno', 'Vulcano {n}', 'La Fuoco di {n}'],
  pine: ['La Controversa di {n}', 'Aloha {n}!', '{n}s Hawaii-Skandal', 'La Tropicale di {n}'],
  sea: ['Pescatore {n}', 'La Marinara di {n}', '{n}s Fang des Tages', 'Mare e {n}'],
  huge: ['La Capricciosa di {n}', 'Mamma Mia, {n}!', 'Tutto Bene {n}', 'La Esagerata di {n}', '{n}s Grande Festa'],
  cheese: ['Quattro Formaggi {n}', 'La Formaggiosa di {n}', '{n}s Käsetraum'],
  bosco: ['La Boscaiola di {n}', 'Prosciutto e Funghi {n}', '{n}s Waldspaziergang'],
  green: ['L’Ortolana di {n}', 'La Verde di {n}', 'Primavera {n}', '{n}s Gemüsegarten'],
  fresh: ['La Fresca di {n}', 'Bella Fresca {n}', '{n}s Sommerbrise'],
  classic: ['Margherita {n}', 'La Classica di {n}', 'Regina {n}', 'La Semplice di {n}'],
  other: ['La Speciale di {n}', 'Bella {n}', 'Stella di {n}', 'La Fantastica di {n}', '{n}s Meisterwerk', 'Rustica {n}'],
};

export function pizzaName(items, guest, rand = Math.random) {
  const n = (guest || '').trim() || 'Ospite';
  const list = POOLS[namePool(items)];
  const tpl = list[Math.floor(rand() * list.length)];
  const gen = /[sßxz]$/i.test(n) ? n + '’' : n + 's';
  return tpl.replace('{n}s', gen).replace('{n}', n);
}

// Welche Art Pizza ist das? (Name wird nur neu gewürfelt, wenn sich die Art ändert)
export function namePool(items) {
  const kinds = items.map((i) => kindOf(i.name));
  const has = (...k) => k.some((x) => kinds.includes(x));
  const cheeses = kinds.filter((k) => ['cheese', 'gorgo', 'parm', 'burrata'].includes(k)).length;
  const toppings = items.length;
  let pool = 'other';
  if (!toppings) pool = 'nuda';
  else if (has('chili', 'nduja')) pool = 'hot';
  else if (has('pine')) pool = 'pine';
  else if (has('tuna', 'anchovy')) pool = 'sea';
  else if (toppings >= 8) pool = 'huge';
  else if (cheeses >= 3) pool = 'cheese';
  else if (has('ham', 'crudo') && has('mush')) pool = 'bosco';
  else if (items.every((i) => i.cat !== 'meat') && toppings >= 6) pool = 'green';
  else if (items.some((i) => i.cold)) pool = 'fresh';
  else if (toppings <= 4 && has('sauce')) pool = 'classic';
  return pool;
}
