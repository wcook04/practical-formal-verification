// A panel over the page: a dialog with a name and a close button. A press
// outside it, Escape or the button closes it, and the keyboard goes back to
// where it was.

import { h } from '../dom.js';

export function openPanel(name, { title, cls = '', content, onClose = () => {} }) {
  const from = document.activeElement;
  const el = h('dialog', { class: `panel ${cls}`, 'aria-labelledby': `panel-${name}` },
    h('div', { class: 'panel__in' }, h('div', { class: 'panel__head' }, h('h2', { id: `panel-${name}` }, title), h('button', { type: 'button', class: 'panel__close', 'aria-label': 'Close', title: 'Close (Esc)', onclick: () => el.close() }, '×')), content));
  let down = null;
  el.addEventListener('pointerdown', (e) => { down = e.target; });
  el.addEventListener('click', (e) => { if (e.target === el && down === el) el.close(); });
  // The map behind takes Escape too; here it closes the panel and nothing else.
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); el.close(); } });
  el.addEventListener('close', () => { el.remove(); onClose(); if (from?.isConnected) from.focus({ preventScroll: true }); });
  document.body.append(el);
  el.showModal();
  return el;
}
