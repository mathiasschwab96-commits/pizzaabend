// Pizzaabend – die gezeichnete Pizza Napoletana (SVG), die sich live belegt, und lustige Pizzanamen
import { drawKind, shapeOf, baseOf, isDrizzle, COUNT } from './drawings.js';

const NS = 'http://www.w3.org/2000/svg';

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
const f1 = (x) => x.toFixed(1);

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
    <radialGradient id="pz-crust" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="97"><stop offset="74%" stop-color="#D9A154"/><stop offset="80%" stop-color="#F1CB8B"/><stop offset="88%" stop-color="#FBE6B8"/><stop offset="95%" stop-color="#EBBD76"/><stop offset="100%" stop-color="#C5803A"/></radialGradient>
    <radialGradient id="pz-sauce" cx="45%" cy="40%" r="65%"><stop offset="0%" stop-color="#E5492B"/><stop offset="75%" stop-color="#CB3119"/><stop offset="100%" stop-color="#AE2511"/></radialGradient>
    <radialGradient id="pz-cream" cx="45%" cy="40%" r="65%"><stop offset="0%" stop-color="#FFF9EC"/><stop offset="100%" stop-color="#EFDFBC"/></radialGradient>
    <radialGradient id="pz-dough" cx="45%" cy="40%" r="65%"><stop offset="0%" stop-color="#FBE8BC"/><stop offset="100%" stop-color="#EFCB8C"/></radialGradient>
  </defs>`;
  document.body.prepend(svg);
}

// Von Hand geformt: geschlossene, leicht unregelmäßige Rundung
function blob(rad, amp, seed, n = 18) {
  const r = rng(seed);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const q = rad + (r() - 0.5) * 2 * amp;
    pts.push([Math.cos(a) * q, Math.sin(a) * q]);
  }
  const mid = (p, q) => `${f1((p[0] + q[0]) / 2)} ${f1((p[1] + q[1]) / 2)}`;
  let d = `M${mid(pts[0], pts[1])}`;
  for (let i = 1; i <= n; i++) d += ` Q${f1(pts[i % n][0])} ${f1(pts[i % n][1])} ${mid(pts[i % n], pts[(i + 1) % n])}`;
  return d + 'Z';
}

// Teig mit luftigem Cornicione, Blasen und „Leopardenflecken“ aus dem Holzofen
let doughCache = '';
function dough() {
  if (doughCache) return doughCache;
  const r = rng(23);
  let out = `<ellipse cy="5" rx="95" ry="94" fill="#000" opacity=".14"/><path d="${blob(94, 3, 11, 22)}" fill="url(#pz-crust)" stroke="#B87432" stroke-width="1.2"/>`;
  // Luftblasen im Rand
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * 360 + r() * 16;
    const rx = 7 + r() * 6;
    const ry = 4.5 + r() * 2.8;
    const y = -(84.5 + r() * 2.5);
    out += `<g transform="rotate(${f1(a)})"><ellipse cy="${f1(y + 1.6)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="#C98A42" opacity=".45"/><ellipse cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="#FCEBC4" opacity=".9"/></g>`;
  }
  // Leopardenflecken: verkohlte Kerne mit braunem Hof, unregelmäßig verteilt
  for (let i = 0; i < 34; i++) {
    const a = r() * 360;
    const y = -(79.5 + r() * 13);
    const s = 0.7 + r() * r() * 3.4;
    const w = 1.1 + r() * 0.7;
    out += `<g transform="rotate(${f1(a)})"><ellipse cy="${f1(y)}" rx="${f1(s * w * 1.8)}" ry="${f1(s * 1.6)}" fill="#8A4A1C" opacity=".34"/><ellipse cy="${f1(y)}" rx="${f1(s * w)}" ry="${f1(s * 0.9)}" fill="#32170A" opacity="${(0.6 + r() * 0.3).toFixed(2)}"/></g>`;
  }
  out += `<path d="${blob(77, 2, 5)}" fill="url(#pz-dough)" stroke="#C78B43" stroke-width="1.6" stroke-opacity=".55"/>`;
  doughCache = out;
  return out;
}

// Sauce bis kurz vor den Rand, bei Tomate mit Ölrand, Glanz und groben Stückchen (San Marzano von Hand zerdrückt)
function sauce(fill) {
  const red = fill === 'pz-sauce';
  let out = `<path d="${blob(74, 3, 7)}" fill="url(#${fill})" stroke="${red ? '#F0913F' : '#E3CF9F'}" stroke-width="1.6" stroke-opacity=".7"/>`;
  const r = rng(77);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.39996;
    const q = 66 * Math.sqrt((i + 0.5) / 16);
    out += `<ellipse transform="translate(${f1(Math.cos(a) * q)} ${f1(Math.sin(a) * q)}) rotate(${Math.floor(r() * 180)})" rx="${f1(4 + r() * 7)}" ry="${f1(1.6 + r() * 2.4)}" fill="${red ? (i % 3 ? '#F2694A' : '#9F1E0C') : '#fff'}" opacity="${red ? '.38' : '.5'}"/>`;
  }
  return out;
}

// Pizza erzeugen: const p = createPizza(); el.append(p.el); p.set(items, animate)
export function createPizza({ label = 'Deine Pizza' } = {}) {
  ensureDefs();
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-100 -100 200 200');
  svg.setAttribute('class', 'pizza');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  svg.innerHTML = `${dough()}
    <g class="pz-l0"></g><g class="pz-l1"></g><g class="pz-l2"></g><g class="pz-l3"></g>`;
  const layers = [0, 1, 2, 3].map((i) => svg.querySelector('.pz-l' + i));
  const groups = new Map(); // id → g
  let reduce = false;

  function build(item, idx, delayBase) {
    const kind = drawKind(item);
    const g = document.createElementNS(NS, 'g');
    g.dataset.id = item.id;
    let layer = 2;
    let html = '';
    if (baseOf(kind)) {
      layer = 0;
      html = `<g class="pz-piece pz-spread" style="--d:${delayBase}ms">${sauce(baseOf(kind))}</g>`;
    } else if (kind === 'burrata' || kind === 'egg' || isDrizzle(kind)) {
      layer = 3;
      html = `<g transform="rotate(${hash(item.id) % 360})"><g class="pz-piece" style="--d:${delayBase}ms">${shapeOf(kind, item, 0)}</g></g>`;
    } else {
      const melted = kind === 'cheese' || kind === 'scamorza';
      if (melted || kind === 'gorgo') layer = 1;
      if (item.cold) layer = 3;
      const n = COUNT[kind] || 6;
      const rand = rng(hash(item.id + item.name));
      const off = rand() * Math.PI * 2;
      const R = melted ? 58 : 65;
      for (let k = 0; k < n; k++) {
        const rad = R * Math.sqrt((k + 0.5) / n) + (rand() - 0.5) * 8;
        const a = k * 2.39996 + off + (rand() - 0.5) * 0.4;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        html += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.floor(rand() * 360)}) scale(${melted ? (1 + rand() * 0.35).toFixed(2) : 1})"><g class="pz-piece" style="--d:${delayBase + k * 28}ms">${shapeOf(kind, item, k)}</g></g>`;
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
  const kinds = items.map(drawKind);
  const has = (...k) => k.some((x) => kinds.includes(x));
  const cheeses = kinds.filter((k) => ['cheese', 'gorgo', 'parm', 'burrata', 'scamorza', 'feta', 'ricotta'].includes(k)).length;
  const toppings = items.length;
  let pool = 'other';
  if (!toppings) pool = 'nuda';
  else if (has('chili', 'nduja', 'salamihot', 'jalapeno', 'chilioil')) pool = 'hot';
  else if (has('pine')) pool = 'pine';
  else if (has('tuna', 'anchovy', 'salmon', 'shrimp', 'mussel', 'squid')) pool = 'sea';
  else if (toppings >= 8) pool = 'huge';
  else if (cheeses >= 3) pool = 'cheese';
  else if (has('ham', 'crudo') && has('mush', 'porcini')) pool = 'bosco';
  else if (items.every((i) => i.cat !== 'meat') && toppings >= 6) pool = 'green';
  else if (items.some((i) => i.cold)) pool = 'fresh';
  else if (toppings <= 4 && has('sauce')) pool = 'classic';
  return pool;
}
