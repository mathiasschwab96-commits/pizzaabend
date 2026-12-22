// Pizzaabend – Sortieren per Ziehen am ☰ (Pointer Events, auch mit Touch)
// Genutzt von der Warteschlange (bake.js) und der Belag-Reihenfolge (topping-order.js) – nie in Gäste-Ansichten.
import { sfx, buzz } from './fx.js';

// Nächster Bereich, der wirklich scrollt (sonst die ganze Seite)
export function scrollParent(el) {
  for (let n = el?.parentElement; n && n !== document.body; n = n.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight) return n;
  }
  return document.scrollingElement;
}

// list enthält .q-item[data-id] mit einem .handle; onEnd(ids) kommt nach jedem Loslassen
export function enableDrag(list, { onStart, onEnd }) {
  list.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('.handle');
    if (!handle || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const item = handle.closest('.q-item');
    if (!item) return;
    e.preventDefault();
    try { handle.setPointerCapture(e.pointerId); } catch { /* egal */ }
    onStart?.();
    const scroller = scrollParent(list);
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
      onEnd([...list.querySelectorAll('.q-item')].map((li) => li.dataset.id));
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    raf = requestAnimationFrame(loop);
  });
}
