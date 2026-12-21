// How it works: one contract from the Python that needs it to the proof.
import { h } from '../dom.js';

export async function mountGuide(root) {
  root.append(h('div', { class: 'page gd' }, h('h1', { class: 'page-title' }, 'How it works')));
  return () => {};
}
