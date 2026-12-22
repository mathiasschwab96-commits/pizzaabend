// Pizzaabend – Koppeln: QR-Code + Raumcode am Backgerät, Scanner/Code-Eingabe am Bestellgerät
import { S, on, emit, saveDevice } from './store.js';
import { h, toast, sheet } from './ui.js';
import { qrSVG } from './lib/qr.js';
import * as sync from './sync.js';

export function connLabel() {
  const c = S.conn;
  const bake = S.device.role === 'bake';
  if (c.state === 'on') return { dot: '🟢', text: bake ? (c.peers > 1 ? `${c.peers} Bestellgeräte verbunden` : 'Bestellgerät verbunden') : 'Mit der Küche verbunden' };
  if (c.state === 'wait') return { dot: '🟡', text: 'Bereit – warte auf das Bestellgerät' };
  if (c.state === 'connecting') return { dot: '🟡', text: 'Verbinde …' };
  if (c.state === 'offline') return { dot: '🔴', text: 'Kein Internet' };
  return { dot: '🔴', text: 'Getrennt' };
}

// Karte am Backgerät: QR-Code + Code + Status
export function pairCard({ compact = false } = {}) {
  const status = h('p.pair-status');
  const renderStatus = () => {
    const l = connLabel();
    status.replaceChildren(h('span', { text: l.dot + ' ' + l.text }), S.conn.note ? h('small.muted', { text: ' · ' + S.conn.note }) : '');
  };
  renderStatus();
  on('conn', () => { if (status.isConnected) renderStatus(); });
  const qr = h('div.qr', { html: qrSVG(sync.joinLink(S.device.room), 'M'), 'aria-label': 'QR-Code zum Koppeln' });
  return h('section.pair-card' + (compact ? '.compact' : ''),
    h('div.pair-qr', qr),
    h('div.pair-info',
      h('h3', { text: '📲 Bestellgerät koppeln' }),
      h('p.muted', { text: 'Am Bestellgerät den QR-Code scannen (Kamera-App oder in der App) oder diesen Code eingeben:' }),
      h('p.room-code', { text: S.device.room.split('').join(' '), 'aria-label': 'Raumcode ' + S.device.room }),
      status));
}

// ---------- Bestellgerät: Koppeln-Bildschirm ----------
export const pairView = {
  mount(main) {
    main.className = 'view view-pair';
    const input = h('input.big-input.code-input', {
      type: 'text', maxlength: 6, value: S.device.room || '', placeholder: 'CODE', autocomplete: 'off',
      autocapitalize: 'characters', spellcheck: false, enterkeyhint: 'go', 'aria-label': 'Raumcode vom Backgerät',
      oninput: () => { input.value = sync.cleanRoom(input.value); },
      onkeydown: (e) => { if (e.key === 'Enter') join(input.value); },
    });
    const status = h('p.pair-status');
    const render = () => {
      const l = connLabel();
      status.replaceChildren(S.device.room ? h('span', { text: `${l.dot} ${l.text}` }) : '', S.conn.note ? h('small.muted', { text: ' · ' + S.conn.note }) : '');
    };
    render();
    on('conn', () => { if (status.isConnected) render(); });
    main.append(h('section.pair-screen',
      h('div.big-emoji', { text: '📲' }),
      h('h1', { text: 'Mit dem Backgerät verbinden' }),
      h('p.muted', { text: 'Das Backgerät zeigt einen QR-Code und einen Code mit 5 Zeichen.' }),
      'BarcodeDetector' in window ? h('button.btn.primary.hero', { onclick: () => scanSheet(join) }, '📷 QR-Code scannen') : null,
      h('div.code-row', input, h('button.btn.primary', { onclick: () => join(input.value) }, 'Verbinden')),
      status,
      h('p.muted.small', { text: 'Tipp: Du kannst den QR-Code auch mit der normalen Kamera-App scannen – dann öffnet sich die App direkt gekoppelt.' })));
  },
};

export function join(text) {
  const room = sync.roomFromText(text);
  if (room.length < 4) { toast('Bitte den Code vom Backgerät eingeben (5 Zeichen).'); return false; }
  S.device = { ...S.device, mode: 'dual', role: 'order', room, pairedAt: Date.now() };
  saveDevice();
  sync.start();
  toast(`Verbinde mit ${room} …`);
  emit('device');
  return true;
}

// ---------- In-App-Scanner (BarcodeDetector + Kamera) ----------
export async function scanSheet(onCode) {
  if (!('BarcodeDetector' in window)) { toast('Scanner wird hier nicht unterstützt – bitte Code eingeben.'); return; }
  const video = h('video', { playsInline: true, muted: true, autoplay: true });
  const msg = h('p.muted', { text: 'Halte die Kamera auf den QR-Code am Backgerät.' });
  let stream = null;
  let stopped = false;
  const s = sheet('QR-Code scannen', [h('div.scan-box', video, h('div.scan-frame')), msg], { onClose: stop });
  function stop() {
    stopped = true;
    stream?.getTracks().forEach((t) => t.stop());
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    if (stopped) { stop(); return; }
    video.srcObject = stream;
    await video.play().catch(() => {});
    const det = new window.BarcodeDetector({ formats: ['qr_code'] });
    const tick = async () => {
      if (stopped) return;
      try {
        const codes = await det.detect(video);
        const hit = codes.map((c) => sync.roomFromText(c.rawValue)).find(Boolean);
        if (hit) { s.close(); onCode(hit); return; }
      } catch { /* nächster Versuch */ }
      setTimeout(tick, 250);
    };
    tick();
  } catch {
    msg.textContent = 'Kamera nicht verfügbar oder nicht erlaubt. Bitte den Code eintippen.';
  }
}
