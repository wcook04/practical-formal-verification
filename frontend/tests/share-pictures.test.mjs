// The pictures of shared links hold what the pages draw: the same threads,
// colours and dots, each rule under its own line, every word inside the frame,
// and the same bytes each time.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { inflateSync } from 'node:zlib';
import { COMPONENT, CONTRACT, componentLayout, contractLayout, createCards, darkInks, humanise, middleOf, png, widthOf } from '../share_pictures.mjs';
import { layer, wordsOf } from '../share_families.mjs';
import { PROOFS } from '../src/proof-words.js';
import { foldStrip } from '../src/strip-layout.js';
import { createStudio, normalText } from '../src/thumb-studio.js';
import { weaveInks } from '../src/thumb-weave.js';

const root = new URL('../../', import.meta.url);
const section = JSON.parse(readFileSync(new URL('receipts/code_lens/code_lens_join_index_v0.json', root), 'utf8')).rattle;
const helpers = Object.fromEntries(Object.entries(section.helpers).map(([name, x]) => [name, x.text]));
const rules = [...Object.values(section.components), ...section.shared].flatMap((o) => o.rules)
  .map((row) => { const d = { ...row, ...section.rule_details[row.name] }; return { ...d, helpers: d.helper_refs }; });
const texts = { helpers, contracts: Object.fromEntries(rules.map((r) => [r.name, r])) };
const inks = darkInks(readFileSync(new URL('frontend/assets/tokens.css', root), 'utf8'));
const studio = createStudio();
studio.add(rules.map((r) => normalText(r.name, r, helpers)));

/** PNG bytes back to rows of [r, g, b]. */
function read(file) {
  assert.deepEqual([...file.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = {};
  for (let at = 8; at < file.length;) { const n = file.readUInt32BE(at); parts[file.toString('latin1', at + 4, at + 8)] = file.subarray(at + 8, at + 8 + n); at += n + 12; }
  const w = parts.IHDR.readUInt32BE(0), h = parts.IHDR.readUInt32BE(4), raw = inflateSync(parts.IDAT), index = Buffer.alloc(w * h);
  for (let y = 0; y < h; y += 1) {
    const from = y * (w + 1);
    if (raw[from] === 2) index.copy(index, y * w, (y - 1) * w, y * w); else raw.copy(index, y * w, from + 1, from + 1 + w);
  }
  return { w, h, colours: parts.PLTE.length / 3, at: (x, y) => { const k = index[y * w + x] * 3; return [parts.PLTE[k], parts.PLTE[k + 1], parts.PLTE[k + 2]]; } };
}
/** The share of points that are equal, and the largest difference of one colour part: a shade kept for its neighbours is less than 12 of 255 away. */
function compare(picture, bytes, x0, y0, size) {
  let equal = 0, most = 0;
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const k = (y * size + x) * 4, c = picture.at(x0 + x, y0 + y), d = Math.max(Math.abs(c[0] - bytes[k]), Math.abs(c[1] - bytes[k + 1]), Math.abs(c[2] - bytes[k + 2]));
    if (!d) equal += 1;
    most = Math.max(most, d);
  }
  return { equal: equal / size ** 2, most };
}
const kindOf = (name) => (['decisions', 'predicates', 'outcomes', 'values'].includes(studio.text(name).kind) ? studio.text(name).kind : 'other');
const page = (name, size, unit, dots) => studio.draw({ name, w: size, h: size, unit, dots, palette: { ground: inks.ground, ink: inks.ink, kind: inks.kinds[kindOf(name)] } });
const shapeOf = (n) => Buffer.from(Array.from({ length: n }, (_, l) => (l % 5 === 4 ? [0, 0] : [(l % 3) * 4, 30 + (l % 40)])).flat()).toString('base64');
const some = ['decisions', 'predicates', 'outcomes', 'values', 'other'].map((k) => studio.names().filter((n) => kindOf(n) === k));
const program = (lines, names, computation = null) => {
  const files = [{ name: 'a.py', from: 0, lines, shape: null }];
  return { lines, files, marks: names.map((name, i) => ({ line: Math.round(((i + 1) * lines) / (names.length + 1)), name, dafny: false })).concat(computation ? [{ line: computation, name: 'c', dafny: true }] : []).sort((a, b) => a.line - b.line) };
};
const programs = new Map([['few', program(900, some.map((l) => l[0]), 700)], ['many', program(11760, some.flatMap((l) => l.slice(1, 5)))], ['none', program(40, [])]]);
programs.get('few').files[0].shape = shapeOf(900);
const titles = new Map([['few', 'Check a small program'], ['many', 'Synthetic market primitives: stock momentum and order books'], ['none', 'Lean Proof Search Lab']]);
const LONGEST = ['Does this planted record claim Mathlib outright, or call it available with no passed test?',
  'Do the lesson records pass, with nothing private in them and all planted mistakes caught?', 'Would the answer change if “MMMMMM” were written “WWWWWW”, at 100% of 1.25, and not less?'];
const plain = JSON.parse(readFileSync(new URL('core/plain_words.json', root), 'utf8'));
const DOES = 'Rejects example test records whose written verdict disagrees with the locked grading rules and the evidence.';
const words = { contracts: Object.fromEntries(some.flatMap((l) => [l[0], l[l.length >> 1], l.at(-1)]).map((n, i) => [n, LONGEST[i % 3]])), components: { few: DOES, many: DOES } };
const cards = createCards({ texts, programs, titles, words, inks });

test("a contract's picture is the page's own drawing of its rule, dots included", () => {
  for (const list of some) for (const name of [list[0], list[list.length >> 1], list.at(-1)]) {
    const picture = read(png(cards.contract(name))), at = contractLayout(name, words.contracts[name]);
    assert.deepEqual([picture.w, picture.h], [CONTRACT.width, CONTRACT.height]);
    const { equal, most } = compare(picture, page(name, at.size, at.unit, true), at.x, at.y, at.size);
    assert.ok(equal > 0.7 && most <= 11, `${name}: ${(equal * 100).toFixed(1)}% equal, ${most} apart at most`);
  }
});

const inside = (block, face, { width }) => block.lines.forEach((line) => assert.ok(block.x >= 40 - 1e-6 && block.x + widthOf(face, line, block.size) <= width - 40 + 1e-6, line));

test('the words stand inside the frame and the rule whole inside the middle square, for every contract', () => {
  const [from, to] = middleOf(CONTRACT);
  for (const [name, asked] of [...studio.names().map((n) => [n, plain.contracts[n]]), ...LONGEST.map((q) => [studio.names()[0], q]), [studio.names()[1], undefined]]) {
    const at = contractLayout(name, asked);
    assert.equal(at.question.lines.join(' '), asked ?? humanise(name));
    assert.equal(at.name.lines[0], name);
    inside(at.question, 'serif', CONTRACT);
    for (const line of [at.proved, at.name, at.site]) inside(line, 'sans', CONTRACT);
    assert.ok(at.proved.x + widthOf('sans', at.proved.lines[0], at.proved.size) + 40 < at.site.x);
    assert.ok(at.x > from && at.x + at.size < to && at.question.foot + 8 < at.y && at.y + at.size + 8 < at.proved.y[0] - at.proved.size * 0.7);
    // Half as large in a chat, a question is still 19 pixels high and a rule 120 wide.
    assert.ok((!asked || (at.question.size >= 39 && at.question.lines.length <= 2)) && at.size >= 240, `${name}: ${at.question.size}, ${at.size}`);
  }
  assert.equal(humanise('mcp_authority-row'), 'MCP authority row');
  assert.throws(() => widthOf('serif', '\u4e2d', 10), /no letter/);
});

test('every contract has a question and every component a sentence that fits', () => {
  const missing = studio.names().filter((name) => !plain.contracts[name]);
  assert.deepEqual(missing, []);
  for (const [id, sentence] of Object.entries(plain.components)) inside(componentLayout(programs.get('few'), titles.get('many'), sentence).does, 'sans', COMPONENT), assert.ok(id);
});

test('letters are filled where they should be and nowhere else', () => {
  const name = some[0][0], picture = read(png(cards.contract(name))), at = contractLayout(name, words.contracts[name]);
  const boxes = [[at.proved, 'sans'], [at.name, 'sans'], [at.site, 'sans']].map(([b, face]) => [b.x - 2, b.x + widthOf(face, b.lines[0], b.size) + 2, b.y[0] - b.size * 0.8, b.y[0] + b.size * 0.3, 0]);
  for (let y = at.y + at.size + 1; y < CONTRACT.height; y += 1) for (let x = 0; x < CONTRACT.width; x += 1) {
    if (picture.at(x, y).every((c, i) => c === inks.ground[i])) continue;
    const box = boxes.find(([l, r, t, b]) => x >= l && x <= r && y >= t && y <= b);
    assert.ok(box, `ink at ${x}, ${y}`);
    box[4] += 1;
  }
  for (const [l, r, t, b, n] of boxes) { const part = n / ((r - l) * (b - t)); assert.ok(part > 0.15 && part < 0.45, String(part)); }
});

test("a component's picture has every rule it calls, as the page draws it, under its line", () => {
  for (const [id, p] of programs) {
    const picture = read(png(cards.component(id))), at = componentLayout(p, titles.get(id), words.components[id]), seen = [];
    inside(at.title, 'serif', COMPONENT); inside(at.does, 'sans', COMPONENT); inside(at.proved, 'sans', COMPONENT); inside(at.site, 'sans', COMPONENT);
    assert.equal(at.does.lines.join(' '), words.components[id] ?? '');
    at.folds.forEach((f, k) => {
      const y0 = at.top + k * at.step, foot = y0 + at.strip, drawn = f.marks.filter((m) => !m.dafny);
      assert.ok(y0 > at.does.foot + 8 && foot + at.tie + at.size < at.proved.y[0] - at.proved.size * 0.7);
      let last = -Infinity;
      for (const m of drawn) {
        const x = Math.round(at.left + m.at - at.size / 2), kind = inks.kinds[kindOf(m.name)];
        assert.ok(x >= at.left - 1 && x + at.size <= COMPONENT.width - at.left + 1 && x - last >= at.size);
        last = x; seen.push(m.name);
        assert.ok(picture.at(Math.floor(at.left + m.x), y0 + 3).every((c, i) => Math.abs(c - kind[i]) < 12), `${m.name}: its line has its colour`);
        const { most } = compare(picture, page(m.name, at.size, 2, false), x, Math.round(foot + at.tie), at.size);
        assert.ok(most <= 11, `${m.name}: ${most} apart at most`);
      }
      for (const m of f.marks) if (m.dafny) assert.ok(picture.at(Math.floor(at.left + m.x) + 14, Math.floor(y0 + at.strip / 2)).every((c, i) => Math.abs(c - inks.dafny[i]) < 12));
      assert.deepEqual(f.marks.map((m) => m.line), foldStrip(p, { width: COMPONENT.width - 2 * at.left, per: Math.ceil(p.lines / at.folds.length), size: at.size, gap: 10 })[k].marks.map((m) => m.line));
    });
    assert.deepEqual(seen, p.marks.filter((m) => !m.dafny).map((m) => m.name));
  }
});

test('the colours are the approved ones, and a file holds at most 256', () => {
  for (const kind of ['decisions', 'predicates', 'outcomes', 'values', 'other']) {
    const name = some[['decisions', 'predicates', 'outcomes', 'values', 'other'].indexOf(kind)][0], picture = read(png(cards.contract(name)));
    const has = new Set(), at = contractLayout(name, words.contracts[name]);
    for (let y = at.y; y < at.y + at.size; y += 1) for (let x = at.x; x < at.x + at.size; x += 1) has.add(picture.at(x, y).join());
    const wanted = weaveInks({ ground: inks.ground, ink: inks.ink, kind: inks.kinds[kind] });
    assert.ok(has.has(wanted.under.join()), `${kind}: the ground under the threads`);
    assert.ok([...wanted.no, ...wanted.yes].some((c) => has.has(c.join())), `${kind}: its threads`);
    assert.ok(picture.colours <= 256);
  }
});

test('the same export gives the same bytes, and a small file', () => {
  const again = createCards({ texts, programs, titles, words, inks });
  for (const name of [some[3][2], some[1][0]]) {
    const a = png(cards.contract(name)), b = png(again.contract(name));
    assert.ok(a.equals(b));
    assert.ok(a.length < 60000);
  }
  assert.ok(png(cards.component('few')).equals(png(again.component('few'))));
});

test('the pictures of the other pages are there, at their size, with the numbers of the records', () => {
  const t = section.totals, heads = readFileSync(new URL('frontend/page_heads.py', root), 'utf8');
  const words = wordsOf({ programs: t.components, contracts: t.contracts, functions: t.function_bodies, calling: t.bodies_with_contract, computations: Object.keys(PROOFS).length });
  assert.deepEqual(Object.keys(words).sort(), ['break', 'catalogue', 'contracts', 'coverage', 'guide', 'map', 'proof']);
  for (const [key, title] of Object.entries(words)) {
    const file = readFileSync(new URL(`frontend/assets/share/${key}.png`, root)), picture = read(file);
    assert.deepEqual([picture.w, picture.h], [1200, 630], key);
    assert.ok(file.length < 150_000, `${key}: ${file.length} bytes`);
    assert.ok(file.includes(Buffer.from(`tEXtTitle\0${title}`, 'latin1')), `${key}: draw it again with share_pictures.mjs --families; its title is now "${title}"`);
  }
  // A page and its picture that say the same thing say it in the same words.
  for (const key of ['map', 'guide', 'catalogue', 'contracts']) assert.ok(heads.includes(`"${words[key]}"`), key);
});

test('the layer the plait is drawn on: a line, a shape and a cut', () => {
  const { g, part } = layer(20, 10), at = (x, y) => [...part.subarray((y * 20 + x) * 4, (y * 20 + x) * 4 + 4)].map(Math.round);
  Object.assign(g, { strokeStyle: 'rgba(200,100,50,1)', lineWidth: 4 });
  g.beginPath(); g.moveTo(0, 5); g.lineTo(20, 5); g.stroke();
  assert.deepEqual([at(10, 4), at(10, 1)], [[200, 100, 50, 1], [0, 0, 0, 0]]);
  Object.assign(g, { globalCompositeOperation: 'destination-out', fillStyle: 'rgba(0,0,0,1)' });
  g.beginPath(); g.moveTo(8, 0); g.lineTo(12, 0); g.lineTo(12, 10); g.lineTo(8, 10); g.closePath(); g.fill();
  assert.deepEqual([at(10, 4), at(5, 4)], [[0, 0, 0, 0], [200, 100, 50, 1]]);
});
