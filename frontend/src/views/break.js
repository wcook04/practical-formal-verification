// Change one symbol of a proved function: the worked examples run on the
// changed function, and the page looks for an input whose answer the contract
// rules out.

import { h } from '../dom.js';

export async function mountBreak(root) {
  root.append(h('div', { class: 'page' }, h('h1', { class: 'page-title' }, 'Change one symbol of a proved function')));
  return () => {};
}
