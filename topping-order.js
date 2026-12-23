// Pizzaabend – Belag-Reihenfolge ändern (nur für mich, über ⚙️)
import { topList, saveTopOrder, resetTopOrder, applyTopOrder } from './store.js';
import { h, sheet, toast } from './ui.js';
import { enableDrag } from './drag.js';
import { symbol } from './drawings.js';

export function toppingOrderSheet() {
  const body = h('div.top-order');
  const render = () => {
    const block = (cold, title) => {
      const items = topList(cold);
      if (!items.length) return null;
      const list = h('ol.queue.sort-list', { 'aria-label': title }, items.map((i, n) => h('li.q-item', { dataset: { id: i.id } },
        h('span.handle', { 'aria-label': 'Ziehen zum Verschieben', title: 'Ziehen', text: '☰' }),
        h('div.sort-main', h('span.sort-num', { text: String(n + 1) }), h('span.sort-ico', { 'aria-hidden': 'true' }, symbol(i)), h('strong', { text: i.name })))));
      const before = items.map((i) => i.id).join();
      enableDrag(list, {
        onEnd: async (ids) => {
          if (ids.join() === before) return;
          await saveTopOrder(ids, cold);
          render();
        },
      });
      return h('section.check-block' + (cold ? '.cold' : ''), h('h3', { text: title }), list);
    };
    body.replaceChildren(...[block(false, '🔥 In den Ofen'), block(true, '❄️ Nach dem Backen')].filter(Boolean));
  };
  render();
  return sheet('Belag-Reihenfolge', [
    h('p.muted', { text: 'Was zuerst auf die Pizza kommt, steht oben. Am ☰ ziehen, um zu sortieren – wird sofort gespeichert.' }),
    body,
    h('div.row.end', h('button.btn.ghost', {
      onclick: async () => {
        const before = await resetTopOrder();
        render();
        toast('Reihenfolge zurückgesetzt', { action: 'Rückgängig', ms: 6000, onAction: async () => { await applyTopOrder(before); render(); } });
      },
    }, '↩ Vorschlag wiederherstellen')),
  ], { wide: true });
}
