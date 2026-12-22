// One contract, close: its woven picture with an axis for every input, a
// cursor that runs the contract's own function on the inputs under it, and
// the function itself with the lines that ran marked. The scene gives the
// box; the picture grows out of the cell that was pressed.
//
//   draw(name, box, t, from)      t from 0 (the cell at `from`) to 1 (open)
//   input(event, box, phase, spot)   true when the cursor used the event
//   height(name, box)             how tall the view is, for a page that scrolls
//   point(spot, box, look)        move the cursor to a place on the picture; true when it is on it
//   give(name, inputs)            stand the cursor at these inputs, now or once it is open
//   close()                       takes its words away

import { getEnvelope, apiPath } from '../api.js';
import { h, put } from '../dom.js';
import { INPUT_NAMES } from '../input-names.js';
import { contractHref, predicateSources, sourceCode } from '../rattle.js';
import { ensuresOf, ruleText } from '../rule-line.js';
import { parseContract, runContract } from '../rattle-eval.js';
import { describeThumb, thumbModel, whenReady } from '../thumbs.js';
import { codeBlock } from '../views/contractparts.js';
import { pictureLayout, step } from './cloth-axes.js';

const num = (n) => Number(n).toLocaleString('en-GB');
const say = (v) => (v === true ? 'yes' : v === false ? 'no' : num(v));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => 1 - (1 - t) ** 3;
const GAP = 40;

/** What this contract's inputs stand for, by input. */
const namesOf = (contract) => INPUT_NAMES[contract] || {};

export function createContractView(host, cloth) {
  const { ctx } = host;
  const records = new Map();
  let open = null;                       // { name, model, contract, given, run, record, el, ... }
  const root = h('section', { class: 'cloth-view', hidden: true, 'aria-label': 'The contract' });
  // On a phone the rule comes first, over the picture, straight after the question.
  const over = h('div', { class: 'cloth-view__rule' });
  over.style.visibility = 'hidden';
  host.overlay.append(root, over);
  // The words over the canvas are the page's own: a press there is not one on the map.
  for (const type of ['pointerdown', 'pointermove']) root.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
  const stop = whenReady(() => { if (open && !open.model) host.request(); });

  const measured = new Map();
  function measure(text, mono) {
    const key = `${mono ? 'm' : 's'}${text}`;
    if (!measured.has(key)) { ctx.save(); ctx.font = mono ? font(12.5, true) : font(12); measured.set(key, ctx.measureText(text).width); ctx.restore(); }
    return measured.get(key);
  }
  const font = (size, mono = false, weight = 400) => `${weight} ${size}px ${mono ? host.fonts.mono : host.fonts.sans}`;

  async function load(name) {
    if (records.has(name)) return;
    records.set(name, null);
    try {
      const { data } = await getEnvelope(apiPath('rattle', 'rules', name), { signal: host.signal });
      records.set(name, data);
      if (open?.name === name) { words(); host.request(); }
    } catch { records.delete(name); }
  }

  function start(name) {
    const model = thumbModel(name);
    if (!model || !cloth.settled()) { open = { name }; return false; }   // its worked examples come with the texts
    // Begin on a worked example that is accepted, or on one with a number.
    const given = { ...beginAt(name, model), ...told(name, model) };
    open = { name, model, given };
    load(name);
    run();
    words();
    return true;
  }
  let asked = null;
  /** The inputs asked for by name, where the contract has them. */
  const told = (name, model) => (asked?.name === name ? Object.fromEntries(model.inputs.filter((x) => x.name in asked.inputs).map((x) => [x.name, asked.inputs[x.name]])) : {});
  function give(name, inputs) {
    asked = inputs ? { name, inputs } : null;
    if (asked && open?.name === name && open.model) move({ ...open.given, ...told(name, open.model) });
  }
  function beginAt(name, model) {
    const sets = cloth.examplesOf(name).filter((x) => model.place(x).inside);
    return sets.find((x) => model.run(x).result !== false && model.run(x).result !== 0) ?? sets[0] ?? model.at(0.75, 0.75);
  }
  function run() {
    const { model, given } = open;
    open.at = model.place(given);
    open.answer = model.run(given).result;
    readout();
  }
  function move(given) {
    if (!open?.model) return;
    if (open.model.inputs.every((x) => given[x.name] === open.given[x.name])) return;
    open.given = given;
    run();
    host.request();
  }

  /* ---- The words ------------------------------------------------------------------- */
  function words() {
    const { name, model } = open, record = records.get(name), text = record?.contract_text?.text ?? cloth.textOf(name);
    open.contract = parseContract(text, cloth.helpersOf(name));
    // The first line only names the file.
    const lines = text.replace(/\n$/, '').split('\n'), skip = /^\/\//.test(lines[0]) ? 1 : 0;
    const code = codeBlock(lines.slice(skip).join('\n'), { start: (record?.contract_text?.line_start ?? 1) + skip, label: 'The rule and the function, as written' });
    open.lines = [...code.querySelectorAll('.dafny__line')]; open.first = skip;
    for (const el of code.querySelectorAll('.dafny__text')) {
      el.style.setProperty('--in', `${el.textContent.search(/\S|$/)}ch`);
      breaks(el);
    }
    const rules = host.narrow ? ensuresOf(text) : [], few = rules.length > 2 ? rules.slice(0, 1) : rules;
    put(over, few.map((r) => { const el = codeBlock(ruleText(r), { label: 'The rule' }).querySelector('.dafny__text'); breaks(el); return h('p', {}, h('code', {}, ...el.childNodes)); }),
      few.length < rules.length ? h('p', { class: 'cloth-view__note' }, `and ${rules.length - few.length} more rules, with the function below`) : null);
    open.top = null;
    const sources = record?.kind === 'predicates' ? predicateSources(record) : null;
    open.values = new Map(model.inputs.map((x) => [x.name, h('b', {})]));
    open.result = h('b', { class: 'cloth-view__result' });
    put(root,
      // On a phone the page's own head has the question.
      record?.question && !host.narrow ? h('h2', { class: 'cloth-view__question' }, record.question) : null,
      h('p', { class: 'cloth-view__claim' }, record?.claim ?? ''),
      h('div', { class: 'cloth-view__run' },
        h('dl', { class: `cloth-view__inputs${model.inputs.length > 5 ? ' is-many' : ''}` }, model.inputs.map((x) => {
          const from = sources?.find((s) => s.input === x.name);
          return h('div', {}, h('dt', {}, h('code', {}, x.name), from ? h('small', {}, 'from ', h('code', {}, sourceCode(from))) : namesOf(name)[x.name] ? h('small', {}, namesOf(name)[x.name]) : null), h('dd', {}, open.values.get(x.name)));
        })),
        h('div', { class: 'cloth-view__answer' }, h('span', {}, 'Answer'), open.result, h('a', { href: contractHref(name), 'data-route': '' }, 'Open the contract')),
        h('p', { class: 'cloth-view__note' }, host.narrow ? 'Worked out on this page for the inputs at the box. Touch the picture to move the box.' : 'Worked out on this page for the inputs at the box. Move over the picture and press to keep a place, or use the arrow keys.')),
      h('div', { class: 'cloth-view__code' }, code, h('p', { class: 'cloth-view__note' }, 'The marked lines ran for these inputs.')),
      examples(name, model));
    open.fit = null;
    readout();
  }
  /** The rings on the picture as a list, for a window with room under the function. A press stands the box at one. */
  function examples(name, model) {
    open.rows = [];
    const sets = cloth.examplesOf(name).filter((x) => model.place(x).inside);
    if (host.narrow || !sets.length || model.inputs.length > 5) return null;
    const cells = (list, last) => [...list.map((t) => h('span', {}, t)), h('b', {}, last)];
    return h('div', { class: 'cloth-view__examples', style: `--n: ${model.inputs.length + 1}`, hidden: true },
      h('p', { class: 'cloth-view__note' }, 'The worked examples, each a ring on the picture. Press one to move the box there.'),
      h('div', { class: 'cloth-view__names', 'aria-hidden': 'true' }, cells(model.inputs.map((x) => x.name), 'answer')),
      sets.map((x) => {
        const answer = say(model.run(x).result);
        const row = h('button', { type: 'button', 'aria-label': `${model.inputs.map((i) => `${i.name} ${say(x[i.name])}`).join(', ')}: answer ${answer}`, onclick: () => move({ ...x }) }, cells(model.inputs.map((i) => say(x[i.name])), answer));
        open.rows.push([x, row]);
        return row;
      }));
  }
  /** A long signature may go on in a new line after its bracket, so that no name is broken. */
  function breaks(el) {
    for (const node of [...el.childNodes]) {
      if (node.nodeType !== 3) { breaks(node); continue; }
      const parts = node.textContent.split(/(?<=\()(?=\S)/);
      if (node.textContent.endsWith('(')) parts.push('');    // the bracket is a word of its own
      if (parts.length > 1) node.replaceWith(...parts.flatMap((t, i) => (i ? [document.createElement('wbr'), t] : [t])));
    }
  }
  function readout() {
    if (!open?.values) return;
    const { given, contract } = open, ran = runContract(contract, given), lines = new Set(ran.steps.map((s) => s.line));
    for (const [name, el] of open.values) el.textContent = say(given[name]);
    open.result.textContent = say(ran.result);
    open.result.classList.toggle('is-yes', ran.result === true);
    for (const [x, el] of open.rows) el.toggleAttribute('data-here', open.model.inputs.every((i) => x[i.name] === given[i.name]));
    open.lines.forEach((el, i) => el.classList.toggle('is-ran', lines.has(open.first + i)));
  }

  /* ---- The picture ------------------------------------------------------------------ */
  /** What the rule over the picture takes of a phone's box, and the box that is left. */
  function under(box) {
    if (!host.narrow || !open?.values) return box;
    const id = `${box.w},${document.fonts?.status}`;
    if (open.top?.id !== id) { over.style.width = `${box.w}px`; open.top = { id, high: over.offsetHeight + 10 }; }
    return { ...box, y: box.y + open.top.high };
  }
  function layoutOf(box) {
    const narrow = host.narrow, id = `${open.name},${box.x},${box.w},${box.h},${narrow}`;
    if (open.layoutId !== id) {
      const room = narrow ? box : { ...box, w: Math.min(box.w * 0.55, box.w - 440) };
      open.layoutId = id;
      open.L = pictureLayout(open.model, { x: 0, y: 0, w: room.w, h: narrow ? 0 : room.h - 26 }, { narrow, measure, most: narrow ? 330 : 1100 });
      open.sum = null;
    }
    return open.L;
  }

  function draw(name, room, t, from = null) {
    if (open?.name !== name || !open.model) { if (!start(name) && t <= 0) return; }
    if (!open.model) { root.hidden = true; over.style.visibility = 'hidden'; if (from) cloth.cell(name, from.x, from.y, from.w, from.h); return; }
    const box = under(room), L = layoutOf(box), k = ease(clamp(t, 0, 1)), a = from ?? { x: box.x + L.pic.x, y: box.y + L.pic.y, w: L.pic.w, h: L.pic.h };
    const at = (u, v) => u + (v - u) * k, pic = { x: at(a.x, box.x + L.pic.x), y: at(a.y, box.y + L.pic.y), w: at(a.w, L.pic.w), h: at(a.h, L.pic.h) };
    cloth.cell(name, pic.x, pic.y, pic.w, pic.h, { exact: t >= 1 });
    const words = clamp((t - 0.55) / 0.45, 0, 1);
    root.hidden = words <= 0;
    Object.assign(over.style, { visibility: host.narrow && words > 0 ? 'visible' : 'hidden', opacity: String(words), left: `${room.x}px`, top: `${room.y}px` });
    // Where the picture stands on the canvas, for the walk, which draws over it.
    root.dataset.picture = [pic.x, pic.y, pic.w].map(Math.round).join(' ');
    if (words <= 0) return;
    const left = host.narrow ? box.x : box.x + L.right + GAP;
    Object.assign(root.style, {
      opacity: String(words), left: `${left}px`, top: `${host.narrow ? box.y + L.bottom + 14 + said(L, box).length * 16 + 12 : box.y - 4}px`,
      width: `${host.narrow ? box.w : box.x + box.w - left}px`, maxHeight: host.narrow ? 'none' : `${box.h + 4}px`, // On a phone a drag that begins on the words scrolls, as one on the picture's axes does.
      pointerEvents: t >= 1 && !host.narrow ? 'auto' : 'none',
    });
    if (!host.narrow) fill(box, L);
    ctx.save();
    ctx.globalAlpha *= words;
    ctx.translate(box.x, box.y);
    axes(L);
    key(L);
    coverage(L, box);
    cursor(L);
    ctx.restore();
  }

  /** The words are as large as the height beside the picture lets them be, then stand further apart. */
  function fill(box, L) {
    const id = `${box.w},${box.h}`;
    if (open.fit === id) return;
    open.fit = id;
    const list = root.querySelector('.cloth-view__examples'), set = (k, v) => root.style.setProperty(k, v), rows = () => root.querySelectorAll('.cloth-view__inputs > div').length + (list && !list.hidden ? list.children.length - 1 : 0);
    set('--cv-row', '0px'); set('--cv-line', '0px');
    const most = Math.min(box.h, L.bottom + 34), tall = () => root.scrollHeight;
    root.style.height = 'auto';
    const fits = (sizes) => sizes.some((k) => { set('--cv', k); return tall() <= most; });
    if (list) list.hidden = false;
    if (!list || !fits([1.6, 1.5, 1.4, 1.3])) { if (list) list.hidden = true; fits([1.6, 1.5, 1.4, 1.3, 1.2, 1.1, 1]); }
    const spare = most - tall();
    if (spare <= 0) return;
    set('--cv-row', `${Math.min(9, (spare * 0.4) / rows() / 2).toFixed(2)}px`);
    // Long lines wrap, so the room for each is found by trying.
    for (let k = 9; k > 0; k -= 1) { set('--cv-line', `${k}px`); if (tall() <= most) return; }
    set('--cv-line', '0px');
  }

  function axes(L) {
    const { inks } = host, { pic } = L, { x: cx, y: cy } = open.at, dark = inks.ink;
    ctx.textBaseline = 'alphabetic';
    const chip = (x, y, w, hh, on) => { ctx.fillStyle = on ? dark : inks.plate; ctx.beginPath(); ctx.roundRect(x, y, w, hh, Math.min(3, w / 3)); ctx.fill(); };
    const words = (list, x, y, room, on) => { const s = list.find((q) => measure(q, false) <= room); if (!s) return; ctx.font = font(12); ctx.fillStyle = on ? inks.page : inks.soft; ctx.textAlign = 'center'; ctx.fillText(s, x, y); };
    for (const l of L.below) {
      ctx.font = font(12.5, true); ctx.fillStyle = inks.ink; ctx.textAlign = l.label.align;
      const said1 = l.kind === 'scale' && namesOf(open.name)[l.name];
      if (!said1) ctx.fillText(l.name, l.label.x, l.label.y); else if (host.narrow) named(l.name, said1, l.label.x, l.label.y, 'left'); else for (const c of l.cells) if (measure(`${l.name}: ${said1}`, true) < (c.b - c.a) * pic.w * 0.8) named(l.name, said1, pic.x + ((c.a + c.b) / 2) * pic.w, l.y + 17, 'center');
      // "no" without its "yes" beside it would mislead: all of a row's words, or none.
      const said = l.kind !== 'bool' || l.cells.every((c) => measure(c.words[0], false) + 6 <= (c.b - c.a) * pic.w);
      for (const c of l.cells) {
        const x0 = pic.x + c.a * pic.w, w = (c.b - c.a) * pic.w, on = cx >= c.a && cx < c.b;
        if (c.ends) { scaleX(l, c, x0, w); continue; }
        chip(x0 + (c.a ? 0.75 : 0), l.y, Math.max(1, w - 0.75 - (c.a ? 0.75 : 0)), l.h, on);
        if (said) words(c.words, x0 + w / 2, l.y + 13.5, w - 6, on);
      }
    }
    for (const l of L.beside) {
      ctx.save(); ctx.translate(l.label.x, pic.y + pic.h / 2); ctx.rotate(-Math.PI / 2);
      ctx.font = l.kind === 'answer' ? font(12.5) : font(12.5, true); ctx.fillStyle = inks.ink; ctx.textAlign = 'center';
      const said1 = l.kind === 'scale' && namesOf(open.name)[l.name];
      if (said1) named(l.name, said1, 0, 0, 'center'); else ctx.fillText(l.name, 0, 0);
      ctx.restore();
      for (const c of l.cells) {
        const y1 = pic.y + (1 - c.a) * pic.h, hh = (c.b - c.a) * pic.h, y0 = y1 - hh, on = cy >= c.a && cy < c.b;
        if (c.ends) { scaleY(l, c, y0, y1); continue; }
        chip(l.x, y0 + 0.75, l.w, Math.max(1, hh - 1.5), on);
        if (hh > 14) words(c.words, l.x + l.w / 2, y0 + hh / 2 + 4, l.w - 4, on);
      }
    }
  }
  /** An input's own name, then what it stands for. */
  function named(name, words, x, y, align) {
    const first = `${name} `, w1 = measure(first, true);
    ctx.font = font(12.5); const w = w1 + ctx.measureText(words).width, x0 = align === 'center' ? x - w / 2 : x;
    ctx.textAlign = 'left'; ctx.fillStyle = host.inks.ink; ctx.fillText(words, x0 + w1, y);
    ctx.font = font(12.5, true); ctx.fillText(first, x0, y);
  }
  function scaleX(l, c, x, w) {
    const { inks } = host;
    ctx.strokeStyle = inks.muted; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 0.5, l.y + 4.5); ctx.lineTo(x + 0.5, l.y + 0.5); ctx.lineTo(x + w - 0.5, l.y + 0.5); ctx.lineTo(x + w - 0.5, l.y + 4.5); ctx.stroke();
    ctx.font = font(12); ctx.fillStyle = inks.soft;
    if (measure(c.ends[0]) + measure(c.ends[1]) + 10 > w) return;
    ctx.textAlign = 'left'; ctx.fillText(c.ends[0], x + (c.a ? 5 : 0), l.y + 17); ctx.textAlign = 'right'; ctx.fillText(c.ends[1], x + w - (c.b < 1 ? 5 : 0), l.y + 17);
    if (c.broken) { ctx.textAlign = 'center'; ctx.fillText('…', x + w / 2, l.y + 15); }
  }
  function scaleY(l, c, y0, y1) {
    const { inks } = host, x = l.x + l.w;
    ctx.strokeStyle = inks.muted; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - 4.5, y0 + 0.5); ctx.lineTo(x - 0.5, y0 + 0.5); ctx.lineTo(x - 0.5, y1 - 0.5); ctx.lineTo(x - 4.5, y1 - 0.5); ctx.stroke();
    ctx.font = font(12); ctx.fillStyle = inks.soft; ctx.textAlign = 'right';
    ctx.fillText(c.ends[1], x - 8, y0 + 10); if (y1 - y0 > 26) ctx.fillText(c.ends[0], x - 8, y1 - 1);
  }
  /** How to read the threads, over the picture. */
  function key(L) {
    const { inks } = host, { x, y } = L.key, swatch = cloth.swatches(open.name);
    let at = x;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.font = font(12.5);
    const word = (s, gap = 16) => { ctx.fillStyle = inks.soft; ctx.fillText(s, at, y + 14); at += ctx.measureText(s).width + gap; };
    if (open.model.type === 'bool' || open.model.plane?.kind === 'line') {
      const [no, yes] = open.model.type === 'bool' ? ['answer no', 'answer yes'] : ['', 'light up to the answer'];
      if (no) { ctx.fillStyle = swatch[0]; ctx.fillRect(at, y + 3, 13, 13); at += 19; word(no); }
      ctx.fillStyle = swatch[5]; ctx.fillRect(at, y + 3, 13, 13); ctx.strokeStyle = inks.line; ctx.strokeRect(at + 0.5, y + 3.5, 12, 12); at += 19; word(yes);
    } else {
      const { codes, top } = open.model;
      word(num(codes.length ? codes[0] : 0), 6);
      swatch.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(at + i * 13, y + 3, 13, 13); }); at += 6 * 13 + 6;
      word(num(codes.length ? codes.at(-1) : top));
    }
    if (at + 120 > L.right) return;
    ctx.fillStyle = inks.page; ctx.strokeStyle = inks.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(at + 5, y + 9.5, 4, 0, 7); ctx.fill(); ctx.stroke(); at += 15;
    word('worked example');
  }
  /** What the picture covers, in the sentence the lists use too, in lines that fit under it. */
  function said(L, box) {
    if (open.sum) return open.sum;
    const room = Math.max(200, host.narrow ? box.w : L.right), out = [''];
    ctx.save(); ctx.font = font(12.5);
    for (const w of [describeThumb(open.name), counted(L)].filter(Boolean).join(' ').split(' ')) { const s = `${out.at(-1)} ${w}`.trim(); if (ctx.measureText(s).width > room) out.push(w); else out[out.length - 1] = s; }
    ctx.restore();
    return (open.sum = out);
  }
  /** How many of the worked examples the picture has room for, and how many dots they make where some fall together. */
  function counted(L) {
    const { model } = open, all = cloth.examplesOf(open.name), spots = all.map((x) => model.place(x)).filter((p) => p.inside);
    if (!model.plane || !all.length) return '';
    const dots = spots.filter((p, i) => !spots.some((q, k) => k < i && Math.hypot(p.x - q.x, p.y - q.y) * L.pic.w < 6)).length;
    if (spots.length === all.length && dots === spots.length) return '';
    return `${spots.length === all.length ? `Its ${num(all.length)}` : `${num(spots.length)} of its ${num(all.length)}`} worked examples are in this window${dots < spots.length ? `, some so close together that they make ${num(dots)} dots` : ''}.`;
  }
  function coverage(L, box) {
    ctx.font = font(12.5); ctx.fillStyle = host.inks.muted; ctx.textAlign = host.narrow ? 'left' : 'right';
    said(L, box).forEach((s, i) => ctx.fillText(s, host.narrow ? 0 : L.right, L.bottom + 14 + i * 16));
  }
  function cursor(L) {
    const { inks } = host, { pic } = L, { at, model } = open;
    let x0 = at.box.x0 * pic.w, x1 = at.box.x1 * pic.w, y0 = (1 - at.box.y1) * pic.h, y1 = (1 - at.box.y0) * pic.h;
    const x = at.x * pic.w, y = (1 - at.y) * pic.h, r = 7;
    if (model.plane) { x0 = x - r; x1 = x + r; y0 = y - r; y1 = y + r; }
    // Never smaller than can be seen, and always whole inside the picture.
    const grow = (a, b, most) => { const w = Math.max(b - a, 11), s = clamp((a + b - w) / 2, 0, most - w); return [s, s + w]; };
    [x0, x1] = grow(x0, x1, pic.w); [y0, y1] = grow(y0, y1, pic.h);
    const box = (pad, colour, width) => { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.strokeRect(pic.x + x0 + pad, pic.y + y0 + pad, x1 - x0 - 2 * pad, y1 - y0 - 2 * pad); };
    ctx.lineJoin = 'round';
    box(0, inks.page, 6); box(0, inks.ink, 2.5);
  }

  /* ---- Using it --------------------------------------------------------------------- */
  // A press on the picture keeps the inputs there, so the reader can move away to the answer; a press on the same spot lets them follow the pointer again.
  let held = false, kept = false, from = null;
  function input(event, box, phase = event.type, spot = null) {
    if (!open?.model || !open.L) return false;
    if (event.type === 'keydown') {
      const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
      if (!by || event.altKey || event.metaKey || event.ctrlKey) return false;
      kept = true;
      move(step(open.model, open.given, ...by));
      return true;
    }
    if (!event.type.startsWith('pointer')) return false;
    if (/up|cancel/.test(event.type)) { const was = held; held = false; return was; }
    const at = spot ?? (({ left, top }) => [event.clientX - left, event.clientY - top])(host.canvas.getBoundingClientRect());
    const inside = point(at, box, true);
    if (event.type === 'pointerdown' && inside) { held = true; kept = !(kept && from && Math.hypot(at[0] - from[0], at[1] - from[1]) < 5); from = at; }
    if (!inside && !held) return false;
    if (kept && !held) return true;
    point(at, box);
    return true;
  }
  /** Is this place on the picture? The cursor goes there, or to the nearest edge, unless one only looks. */
  function point([x, y], room, look = false) {
    if (!open?.model || !open.L) return false;
    const box = under(room), { pic } = open.L, u = (x - box.x - pic.x) / pic.w, v = 1 - (y - box.y - pic.y) / pic.h;
    if (!look) move(open.model.at(clamp(u, 0, 0.999), clamp(v, 0, 0.999)));
    return u >= 0 && u < 1 && v >= 0 && v < 1;
  }
  const height = (name, box) => { if (open?.name !== name || !open.model) return box.h; const L = layoutOf(under(box)); return under(box).y - box.y + L.bottom + 26 + said(L, box).length * 16 + root.offsetHeight; };
  function close() { if (asked?.name === open?.name) asked = null; open = null; held = false; kept = false; from = null; root.hidden = true; over.style.visibility = 'hidden'; }
  return { draw, input, point, height, give, close, get given() { return open?.given ?? null; }, destroy() { stop(); root.remove(); over.remove(); } };
}
