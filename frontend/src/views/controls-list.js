// The list of controls: what the mouse, the trackpad and the keys do. On the
// map the map's own controls come first.

import { h } from '../dom.js';
import { singleKeys } from '../shortcuts.js';
import { openPanel } from './panel.js';

const MAC = /Mac|iP(hone|ad)/.test(navigator.platform || '');
const keys = (...names) => names.flatMap((k, i) => [i ? ' ' : null, h('kbd', {}, k)]);
const row = (what, does) => [h('dt', {}, what), h('dd', {}, does)];

const MAP_MOUSE = () => [
  row('Scroll', 'Zooms in or out. Beside the code it scrolls the code.'),
  row('Press a family, program or contract', 'Goes to it.'),
  row('Press empty ground beside a program', 'Goes back out one level.'),
  row('Drag the lift at the left', 'Goes from the whole map at the top to the last line of a program at the foot. Press the lift and it lights up: scrolling then moves the lift, until you press it again.'),
  row('Drag the map', 'Moves the view.'),
  row([MAC ? '⌘' : 'Ctrl', ' and press'], 'Opens the page of a program or contract in a new tab.'),
];
const MAP_KEYS = () => [
  row(keys('←', '→'), 'The program before or after. On an open contract: its inputs.'),
  row(keys('↑', '↓'), 'The contracts of that program. On an open contract: its inputs.'),
  row(keys('Enter'), 'Goes closer. On an open contract it opens its page.'),
  row(keys('Esc'), 'Goes back out one level.'),
  row(keys('+', '−'), 'Zoom in and out.'),
  row(keys('0'), 'Shows the whole map.'),
  row(keys('Home', 'End'), 'The first or last line of the program.'),
  row(keys('Page Up', 'Page Down'), 'Scroll the code.'),
];
const EVERYWHERE = () => [
  row([...keys(MAC ? '⌘ K' : 'Ctrl K'), ' or ', ...keys('/')], 'Searches the programs and contracts.'),
  row(keys('?'), 'Opens this list.'),
  row(keys('Tab', 'Enter'), 'Reaches a chart or picture, then opens what is chosen in it.'),
  row(keys('←', '→', '↑', '↓'), 'Move from mark to mark in a chart or picture.'),
];

export function openControls() {
  const map = document.documentElement.classList.contains('is-explorer');
  const group = (title, rows) => h('section', { class: 'keys__group' }, h('h3', {}, title), h('dl', {}, rows));
  const box = h('input', { type: 'checkbox', id: 'single-keys', role: 'switch' });
  box.checked = singleKeys.on;
  box.addEventListener('change', () => { singleKeys.on = box.checked; });
  openPanel('controls', {
    title: 'Mouse and keys', cls: 'panel--keys',
    content: [
      h('div', { class: 'keys' }, map ? [group('Mouse and trackpad on the map', MAP_MOUSE()), group('Keys on the map', MAP_KEYS())] : null, group('On every page', EVERYWHERE())),
      h('label', { class: 'keys__switch', for: 'single-keys' }, box, h('span', {}, 'Use the single keys ', h('kbd', {}, '/'), ' and ', h('kbd', {}, '?'))),
    ],
  });
}
