// The site's own controls. No page shows a browser's default select, tick
// box, radio button or slider. Ported from Weekly Markets
// (web/src/app/controls: Choice, Stepper), as plain DOM factories; styles in
// assets/controls.css.
//
// Each factory returns its root element with two extras: `.value` (read) and
// `.set(next)`, which redraws without calling onChange.

import { h, put, svg } from './dom.js';

const icon = (d, size = 12) => svg('svg', { viewBox: '0 0 12 12', width: size, height: size, 'aria-hidden': 'true', focusable: 'false' },
  svg('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));

let serial = 0;
const withValue = (root, get, set) => { Object.defineProperty(root, 'value', { get, configurable: true }); root.set = set; return root; };

/**
 * One choice among a few, side by side: a radio group whose arrow keys move
 * the choice. Options are { value, label, mark?, count? }.
 */
export function segmented({ value, options, label, onChange, className = '' }) {
  let now = value;
  const root = h('div', { class: `seg ${className}`.trim(), role: 'radiogroup', 'aria-label': label });
  const buttons = options.map((o) => h('button', { type: 'button', role: 'radio', class: 'seg__option', onclick: () => pick(o.value) },
    o.mark || null, h('span', {}, o.label), o.count != null ? h('span', { class: 'seg__count' }, String(o.count)) : null));
  const draw = () => {
    // With nothing chosen the first option takes the Tab stop.
    const stop = Math.max(0, options.findIndex((o) => o.value === now));
    options.forEach((o, i) => {
      buttons[i].setAttribute('aria-checked', String(o.value === now));
      buttons[i].tabIndex = i === stop ? 0 : -1;
    });
  };
  function pick(next) { if (next === now) return; now = next; draw(); onChange?.(next); }
  root.addEventListener('keydown', (e) => {
    const i = Math.max(0, options.findIndex((o) => o.value === now));
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const next = by ? (i + by + options.length) % options.length : e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    e.stopPropagation();
    pick(options[next].value);
    buttons[next].focus();
  });
  root.append(...buttons);
  draw();
  return withValue(root, () => now, (next) => { now = next; draw(); });
}

/** true or false, as two words side by side: the reader sees both answers. */
export function truthSwitch({ value, label, onChange, words = ['false', 'true'] }) {
  return segmented({ value, label, onChange, className: 'seg--truth', options: [{ value: false, label: words[0] }, { value: true, label: words[1] }] });
}

/** On or off: a switch with its label beside it. */
export function onOff({ value, label, onChange }) {
  let now = Boolean(value);
  const root = h('button', { type: 'button', class: 'onoff', role: 'switch', onclick: () => { now = !now; draw(); onChange?.(now); } },
    h('span', { class: 'onoff__track', 'aria-hidden': 'true' }, h('span', { class: 'onoff__knob' })), h('span', { class: 'onoff__label' }, label));
  const draw = () => root.setAttribute('aria-checked', String(now));
  draw();
  return withValue(root, () => now, (next) => { now = Boolean(next); draw(); });
}

/** The next option whose label starts with what was typed; one letter repeated steps on. */
export function typeAhead(labels, typed, from) {
  const wanted = typed.toLowerCase();
  if (!wanted || !labels.length) return -1;
  const repeated = [...wanted].every((c) => c === wanted[0]);
  const prefix = repeated ? wanted[0] : wanted;
  const start = repeated ? from + 1 : Math.max(from, 0);
  for (let k = 0; k < labels.length; k += 1) {
    const i = (start + k + labels.length) % labels.length;
    if (labels[i].toLowerCase().startsWith(prefix)) return i;
  }
  return -1;
}

/**
 * One choice among many: a quiet button showing the current choice, which
 * opens a drawn list. Arrow keys, Home, End, Page Up and Down, type-ahead,
 * Enter or Space to choose, Escape to close; focus returns to the button. On
 * a phone the list is a sheet from the bottom of the window.
 * `prefix` is shown before the current label ("Family:").
 */
export function listbox({ value, options, label, onChange, prefix = '', className = '' }) {
  let now = value, active = 0, open = false, typed = { text: '', at: 0 };
  const id = `lb-${serial += 1}`;
  const nowText = h('span', { class: 'choice__now' });
  const button = h('button', { type: 'button', class: 'choice__button', 'aria-haspopup': 'listbox', 'aria-expanded': 'false' },
    prefix ? h('span', { class: 'choice__prefix' }, prefix) : null, nowText, h('span', { class: 'choice__chevron' }, icon('M2.5 4.5 6 8l3.5-3.5', 11)));
  const root = h('div', { class: `choice ${className}`.trim() }, button);
  let list = null, scrim = null, items = [];
  const at = () => Math.max(0, options.findIndex((o) => o.value === now));
  const draw = () => {
    const o = options[at()];
    put(nowText, o?.mark ? o.mark() : null, o?.label ?? '');
    button.setAttribute('aria-label', `${label}: ${o?.label ?? ''}`);
  };
  const light = (i) => {
    active = i;
    items.forEach((el, k) => el.toggleAttribute('data-active', k === i));
    list.setAttribute('aria-activedescendant', `${id}-${i}`);
    items[i]?.scrollIntoView({ block: 'nearest' });
  };
  const outside = (e) => { if (!root.contains(e.target)) close(false); };
  function close(refocus = true) {
    if (!open) return;
    open = false;
    list.remove(); scrim?.remove(); list = scrim = null; items = [];
    root.removeAttribute('data-open');
    button.setAttribute('aria-expanded', 'false');
    button.removeAttribute('aria-controls');
    document.removeEventListener('pointerdown', outside);
    if (refocus) button.focus({ preventScroll: true });
  }
  function choose(i) {
    const o = options[i];
    close();
    if (o && o.value !== now) { now = o.value; draw(); onChange?.(now); }
  }
  function show(first = at()) {
    if (open) return;
    open = true;
    const sheet = matchMedia('(max-width: 40em)').matches;
    items = options.map((o, i) => h('li', { id: `${id}-${i}`, role: 'option', class: 'choice__option', 'aria-selected': String(i === at()), onclick: () => choose(i), onpointermove: () => { if (i !== active) light(i); } },
      o.mark ? o.mark() : null, h('span', {}, o.label), o.count != null ? h('span', { class: 'choice__count' }, String(o.count)) : null));
    list = h('ul', { id, class: `choice__list${sheet ? ' choice__list--sheet' : ''}`, role: 'listbox', tabindex: '-1', 'aria-label': label, onkeydown: onKey }, sheet ? h('li', { class: 'choice__sheethead', role: 'presentation' }, label) : null, items);
    if (sheet) { scrim = h('div', { class: 'choice__scrim', 'aria-hidden': 'true', onpointerdown: () => close(false) }); root.append(scrim); }
    root.append(list);
    root.dataset.open = '';
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-controls', id);
    // Open to the left where the list would run past the window's right edge.
    list.classList.toggle('choice__list--end', !sheet && list.getBoundingClientRect().right > document.documentElement.clientWidth - 8);
    list.focus({ preventScroll: true });
    light(first);
    document.addEventListener('pointerdown', outside);
  }
  function onKey(e) {
    const last = options.length - 1, page = Math.max(1, Math.floor(list.clientHeight / 36));
    const to = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: last, PageDown: active + page, PageUp: active - page }[e.key];
    if (to !== undefined) light(Math.max(0, Math.min(last, to)));
    else if (e.key === 'Enter' || (e.key === ' ' && Date.now() - typed.at > 700)) choose(active);
    else if (e.key === 'Escape') { e.stopPropagation(); close(); }
    else if (e.key === 'Tab') { close(false); return; }
    else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const t = Date.now();
      typed = { text: t - typed.at > 700 ? e.key : typed.text + e.key, at: t };
      const i = typeAhead(options.map((o) => o.label), typed.text, active);
      if (i >= 0) light(i);
    } else return;
    e.preventDefault();
  }
  button.addEventListener('click', () => (open ? close() : show()));
  button.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); show(); } });
  draw();
  return withValue(root, () => now, (next) => { now = next; draw(); });
}

const FIRST_REPEAT = 420, REPEAT = 70;

/**
 * A whole number to type, or to step with minus and plus; holding a button
 * repeats, and the arrow keys step (Page Up and Down by ten). Text that is
 * not a whole number in range is put back when the field is left.
 */
export function numberField({ value, min = 0, max = 4294967295, label, onChange, className = '', by: unit = 1 }) {
  let now = value, timer = 0, held = 0, typing = null;
  const clamp = (n) => Math.max(min, Math.min(max, n));
  const field = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', spellcheck: 'false', class: 'numfield__input', role: 'spinbutton', 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max });
  const why = h('span', { class: 'numfield__why', role: 'status', hidden: true });
  const change = (next) => { const n = clamp(next); if (n === now) return false; now = n; if (root.hasAttribute('data-bad')) judge(true); draw(); onChange?.(n); return true; };
  const stop = () => { clearTimeout(timer); timer = 0; };
  const hold = (by) => (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    change(now + by);
    held = 0;
    // The longer it is held, the larger the steps.
    const again = (wait) => { timer = setTimeout(() => { held += 1; if (change(now + by * 10 ** Math.min(6, Math.floor(held / 14)))) again(REPEAT); }, wait); };
    again(FIRST_REPEAT);
  };
  const stepper = (by, d, word) => h('button', { type: 'button', class: 'numfield__step', tabindex: '-1', 'aria-label': `${word} ${label}`, onpointerdown: hold(by), onpointerup: stop, onpointercancel: stop, onlostpointercapture: stop, onclick: (e) => { if (e.detail === 0) change(now + by); } }, icon(d));
  const less = stepper(-unit, 'M2.5 6h7', unit === 1 ? 'One less:' : `${unit} fewer:`), more = stepper(unit, 'M2.5 6h7M6 2.5v7', unit === 1 ? 'One more:' : `${unit} more:`);
  const root = h('span', { class: `numfield ${className}`.trim(), role: 'group', 'aria-label': label }, less, field, more, why);
  function draw() {
    field.value = String(now);
    field.setAttribute('aria-valuenow', String(now));
    less.toggleAttribute('data-end', now <= min);
    more.toggleAttribute('data-end', now >= max);
  }
  const read = () => {
    const text = field.value.replace(/[\s,]/g, '');
    if (/^\d+$/.test(text)) { const n = Number(text); if (n >= min && n <= max) { change(n); return true; } }
    return false;
  };
  // What cannot be a value stays as it was typed, with the reason under it, and
  // the value goes back to the one before the typing, never to a part of it.
  function judge(ok) {
    root.toggleAttribute('data-bad', !ok);
    field.setAttribute('aria-invalid', String(!ok));
    why.hidden = ok;
    why.textContent = ok ? '' : `Type a whole number from ${min.toLocaleString('en-GB')} to ${max.toLocaleString('en-GB')}. Still using ${now.toLocaleString('en-GB')}.`;
  }
  field.addEventListener('focus', () => { typing = now; });
  field.addEventListener('input', () => {
    const text = field.value, ok = read();
    if (!ok && text.trim() && typing !== null) change(typing);
    field.value = text;
    judge(ok || !text.trim());
  });
  field.addEventListener('blur', () => { typing = null; if (!root.hasAttribute('data-bad')) draw(); });
  field.addEventListener('keydown', (e) => {
    const bad = root.hasAttribute('data-bad'), by = { ArrowUp: e.shiftKey ? 10 : 1, ArrowDown: e.shiftKey ? -10 : -1, PageUp: 10, PageDown: -10 }[e.key];
    if (by === undefined && e.key !== 'Enter' && !(e.key === 'Escape' && bad)) return;
    e.preventDefault();
    if (e.key === 'Enter' && bad) return;
    if (by) change(now + by * unit);
    judge(true); draw(); typing = now;
  });
  draw();
  return withValue(root, () => now, (next) => { now = clamp(next); judge(true); draw(); });
}

/** Play or pause, with one step back and one step on: the buttons for motion.js makePlayer. */
export function playerBar(player, { label = 'the run', stepWord = 'step' } = {}) {
  const PLAY = 'M3.5 2.2v7.6L9.8 6z', PAUSE = 'M4 2.5v7M8 2.5v7';
  const play = h('button', { type: 'button', class: 'playbar__play', onclick: () => player.toggle() });
  const back = h('button', { type: 'button', class: 'playbar__step', 'aria-label': `Back one ${stepWord}`, onclick: () => player.back() }, icon('M8 2.5 4 6l4 3.5'));
  const next = h('button', { type: 'button', class: 'playbar__step', 'aria-label': `On one ${stepWord}`, onclick: () => player.next() }, icon('M4 2.5 8 6 4 9.5'));
  const count = h('span', { class: 'playbar__count' });
  const root = h('div', { class: 'playbar', role: 'group', 'aria-label': `Play ${label}` }, play, back, next, count);
  let drawn = null;
  root.sync = ({ at, count: n, playing }) => {
    if (drawn !== playing) {
      drawn = playing;
      put(play, icon(playing ? PAUSE : PLAY, 13), h('span', {}, playing ? 'Pause' : 'Play'));
      play.setAttribute('aria-label', playing ? `Pause ${label}` : `Play ${label}`);
    }
    back.toggleAttribute('data-end', at <= 0);
    next.toggleAttribute('data-end', at >= n - 1);
    count.textContent = `${stepWord[0].toUpperCase()}${stepWord.slice(1)} ${at + 1} of ${n}`;
  };
  root.sync(player.state);
  return root;
}
