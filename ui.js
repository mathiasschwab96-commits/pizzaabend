// Pizzaabend – kleine Bausteine für die Oberfläche (Elemente, Hinweise, Fenster)

// h('button.btn.primary', { onclick, text }, kinder…)
export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) {
    kids.unshift(props);
    props = null;
  }
  let value;
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'value') value = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  if (value !== undefined) el.value = value;
  return el;
}
function add(el, kids) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) add(el, k);
    else el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

// ---------- Hinweise unten (mit optionalem „Rückgängig“) ----------
export function toast(msg, { action, onAction, ms = 3800 } = {}) {
  const box = document.getElementById('toasts');
  const t = h('div.toast', { role: 'status' }, h('span', { text: msg }));
  if (action) {
    t.append(h('button.toast-btn', {
      text: action,
      onclick: () => { onAction?.(); close(); },
    }));
  }
  box.append(t);
  const timer = setTimeout(close, ms);
  function close() {
    clearTimeout(timer);
    t.classList.add('out');
    setTimeout(() => t.remove(), 220);
  }
  return close;
}

// ---------- Fenster (Bottom-Sheet auf dem Handy, mittig auf dem Tablet) ----------
const stack = [];
export const hasOverlay = () => stack.length > 0;
export function closeTop() {
  const top = stack[stack.length - 1];
  if (top) top.close();
  return !!top;
}

export function sheet(title, body, { onClose, wide = false, cls = '' } = {}) {
  const layer = document.getElementById('layer');
  const panel = h('div.sheet' + (wide ? '.wide' : '') + (cls ? '.' + cls : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div.sheet-head',
      h('h2', { text: title }),
      h('button.icon-btn.sheet-x', { 'aria-label': 'Schließen', text: '✕', onclick: () => api.close() })),
    h('div.sheet-body', body));
  const back = h('div.backdrop', { onclick: () => api.close() });
  const wrap = h('div.overlay', back, panel);
  layer.append(wrap);
  requestAnimationFrame(() => wrap.classList.add('in'));
  let closed = false;
  const api = {
    el: panel,
    body: panel.querySelector('.sheet-body'),
    close() {
      if (closed) return;
      closed = true;
      const i = stack.indexOf(api);
      if (i >= 0) stack.splice(i, 1);
      wrap.classList.remove('in');
      setTimeout(() => wrap.remove(), 220);
      onClose?.();
    },
  };
  stack.push(api);
  return api;
}

export function confirmBox(text, { ok = 'Ja', cancel = 'Abbrechen', danger = false, detail = '' } = {}) {
  return new Promise((resolve) => {
    let result = false;
    const s = sheet(text, [
      detail ? h('p.muted', { text: detail }) : null,
      h('div.row.end',
        h('button.btn.ghost', { text: cancel, onclick: () => s.close() }),
        h('button.btn' + (danger ? '.danger' : '.primary'), { text: ok, onclick: () => { result = true; s.close(); } })),
    ], { onClose: () => resolve(result), cls: 'small' });
  });
}

export function download(name, text, type = 'application/json') {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// Toggle-Schalter für Einstellungen
export function switchRow(label, checked, onchange, hint = '') {
  const input = h('input', { type: 'checkbox', checked, onchange: () => onchange(input.checked) });
  return h('label.switch-row', h('span.switch-label', h('span', { text: label }), hint ? h('small.muted', { text: hint }) : null), input, h('span.switch', { 'aria-hidden': 'true' }));
}
