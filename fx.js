// Pizzaabend – Effekte: Töne, Vibration, Basilikum-Konfetti, Flug-Animation, Bildschirm anlassen
import { S } from './store.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
export const motionOK = () => S.settings.anim && !reduce.matches;

export function applyMotionClass() {
  document.documentElement.classList.toggle('no-anim', !motionOK());
}
reduce.addEventListener?.('change', applyMotionClass);

// ---------- Töne (selbst erzeugt, keine Audiodateien nötig) ----------
let ac = null;
function audio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
// Browser erlauben Ton erst nach einer Berührung – beim ersten Tippen freischalten
addEventListener('pointerdown', () => { if (S.settings?.sound) audio(); }, { once: true, capture: true });

function tone(freq, start, dur, { type = 'sine', gain = 0.2, to = null } = {}) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function sfx(name) {
  if (!S.settings.sound) return;
  try {
    if (name === 'bell') { // Pizzeria-Klingel „Ding-Ding“
      for (const s of [0, 0.22]) {
        tone(1568, s, 1.1, { gain: 0.25 });
        tone(3136, s, 0.6, { gain: 0.07 });
        tone(4699, s, 0.3, { gain: 0.03 });
      }
    } else if (name === 'pop') {
      tone(520, 0, 0.09, { type: 'triangle', gain: 0.12, to: 900 });
    } else if (name === 'unpop') {
      tone(700, 0, 0.08, { type: 'triangle', gain: 0.08, to: 380 });
    } else if (name === 'tick') {
      tone(1400, 0, 0.04, { type: 'square', gain: 0.03 });
    } else if (name === 'done') { // kleine Fanfare
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.35, { type: 'triangle', gain: 0.16 }));
    } else if (name === 'dice') {
      for (let i = 0; i < 6; i++) tone(300 + Math.random() * 500, i * 0.05, 0.05, { type: 'square', gain: 0.04 });
    }
  } catch { /* Ton ist nur Beiwerk */ }
}

export function buzz(pattern) {
  if (S.settings.vibrate && navigator.vibrate) try { navigator.vibrate(pattern); } catch { /* egal */ }
}

// ---------- Basilikum-Konfetti ----------
const LEAF = '<svg viewBox="-10 -10 20 20" width="22" height="22"><path d="M0 -9C7 -5 7 5 0 9C-7 5 -7 -5 0 -9Z" fill="#2E8B3A"/><path d="M0 -8V8" stroke="#1D5E26" stroke-width="1.2"/></svg>';
export function basilBurst(x, y, n = 16) {
  if (!motionOK()) return;
  const box = document.createElement('div');
  box.className = 'fx-layer';
  document.body.append(box);
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    el.className = 'fx-leaf';
    el.innerHTML = i % 5 === 0 ? '<span style="font-size:20px">🍅</span>' : LEAF;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    box.append(el);
    const a = Math.random() * Math.PI * 2;
    const d = 70 + Math.random() * 120;
    el.animate([
      { transform: 'translate(-50%,-50%) scale(.4) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d - 30}px)) scale(1) rotate(${(Math.random() - 0.5) * 540}deg)`, opacity: 1, offset: 0.7 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.1}px), calc(-50% + ${Math.sin(a) * d + 30}px)) scale(.9) rotate(${(Math.random() - 0.5) * 720}deg)`, opacity: 0 },
    ], { duration: 560 + Math.random() * 120, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
  }
  setTimeout(() => box.remove(), 800);
}

export function burstFrom(el) {
  const r = el.getBoundingClientRect();
  basilBurst(r.left + r.width / 2, r.top + r.height / 2);
}

// Element (z. B. die Pizza) fliegt zu einem Ziel (z. B. in den Ofen)
export function flyTo(src, target, { duration = 520 } = {}) {
  if (!motionOK() || !src || !target) return Promise.resolve();
  const a = src.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  if (!a.width || !b.width) return Promise.resolve();
  const ghost = src.cloneNode(true);
  ghost.classList.add('fx-ghost');
  Object.assign(ghost.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
  document.body.append(ghost);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const s = Math.max(0.12, Math.min(b.width / a.width, 0.4));
  const anim = ghost.animate([
    { transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1 },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 60}px) scale(${(1 + s) / 2}) rotate(160deg)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(320deg)`, opacity: 0.2 },
  ], { duration, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'forwards' });
  return anim.finished.catch(() => {}).then(() => ghost.remove());
}

// Kurzes Aufleuchten / Wackeln
export function pulse(el, cls = 'pulse') {
  if (!el || !motionOK()) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 650);
}

// ---------- Bildschirm bleibt an (Back-Modus) ----------
let lock = null;
let wantLock = false;
export async function keepAwake(on) {
  wantLock = on;
  if (!('wakeLock' in navigator)) return;
  try {
    if (on && !lock && document.visibilityState === 'visible') {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } else if (!on && lock) {
      await lock.release();
      lock = null;
    }
  } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => {
  if (wantLock && document.visibilityState === 'visible') keepAwake(true);
});
