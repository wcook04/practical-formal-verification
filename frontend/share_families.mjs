// The pictures of the pages that are not one contract or one component: the
// map, the guide, the page where a function is broken, the two lists, the
// coverage page and the Dafny proofs.
//
//   node frontend/share_pictures.mjs --families <export folder> [folder to write to]
//
// Seven files of 1200 by 630 in frontend/assets/share, kept with the source.
// Every number, square and stroke is worked out here from the exported
// records with the modules the pages use. Each file holds its title as text,
// and tests/share-pictures.test.mjs fails when a number in it is no longer the
// one in the records: then draw them again.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHOSEN, changeOf } from './src/break-set.js';
import { changedBy } from './src/break-model.js';
import { countWrong } from './src/break-regions.js';
import { FAMILY_ORDER } from './src/evidence.js';
import { DAY } from './src/guide-geometry.js';
import { STOPS, WRONG, countMarks, emptyDay, rowRunner, sampleDay } from './src/guide-plane.js';
import { missedChange } from './src/guide-stage.js';
import { bandLayout, drawBand } from './src/map/cloth-plait.js';
import { reachabilityLab } from './src/proof-graphs.js';
import { parseContract, runContract } from './src/rattle-eval.js';
import { mutants } from './src/rattle-mutants.js';
import { foldStrip, lineRows } from './src/strip-layout.js';
import { COLS } from './src/programpaint.js';
import { COMPONENT as SIZE, SITE, block, line, over, pack, png, readExport, sheet, text, titled, widthOf, write } from './share_pictures.mjs';

const LEFT = 48, RIGHT = SIZE.width - 48, WIDE = RIGHT - LEFT, FOOT = 594;
const number = (n) => n.toLocaleString('en-GB');
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const say = (out, at, face, colour) => at.lines.forEach((l, i) => write(out, face, l, at.size, at.x, at.y[i], colour));

/** The words of each picture. Where a page of page_heads.py says the same, these are its words. */
export const wordsOf = (n) => ({
  map: `${n.programs} Python programs, drawn line by line`,
  guide: 'A test tries a few inputs. A proof covers every one.',
  break: 'Change one symbol. Every test passes. The answer is wrong.',
  catalogue: `${n.programs} Python programs and the proved functions they call`,
  contracts: `${n.contracts} contracts, each proved for every possible input`,
  coverage: `No Python function body is itself proved. ${number(n.calling)} of ${number(n.functions)} call a function that is.`,
  proof: `${n.computations} larger computations, proved in Dafny`,
});

// ---------------------------------------------------------------------------
// The part of a canvas that cloth-plait.js draws with, on a transparent
// layer: lines, closed shapes and three ways to lay one colour on another.

export function layer(w, h) {
  const part = new Float32Array(w * h * 4);   // red, green, blue times alpha, and alpha
  let loops = [];
  const lay = (cover, x0, y0, x1, y1, style, how) => {
    const [r, g, b, a = 1] = style.match(/[\d.]+/g).map(Number), add = how === 'lighter', cut = how === 'destination-out';
    for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) {
      const t = cover[(y - y0) * (x1 - x0) + x - x0] * a;
      if (!t) continue;
      const i = (y * w + x) * 4, keep = add ? 1 : 1 - t;
      if (cut) { for (let k = 0; k < 4; k += 1) part[i + k] *= keep; continue; }
      part[i] = Math.min(255, part[i] * keep + r * t); part[i + 1] = Math.min(255, part[i + 1] * keep + g * t); part[i + 2] = Math.min(255, part[i + 2] * keep + b * t);
      part[i + 3] = Math.min(1, part[i + 3] * keep + t);
    }
  };
  const box = (reach) => {
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (const l of loops) for (const [x, y] of l) { x0 = Math.min(x0, x - reach); x1 = Math.max(x1, x + reach); y0 = Math.min(y0, y - reach); y1 = Math.max(y1, y + reach); }
    return [Math.max(0, Math.floor(x0)), Math.max(0, Math.floor(y0)), Math.min(w, Math.ceil(x1)), Math.min(h, Math.ceil(y1))];
  };
  const g = {
    lineWidth: 1, strokeStyle: '', fillStyle: '', globalCompositeOperation: 'source-over', lineCap: 'butt', lineJoin: 'round',
    beginPath() { loops = []; }, moveTo(x, y) { loops.push([[x, y]]); }, lineTo(x, y) { loops.at(-1).push([x, y]); }, closePath() { loops.at(-1).push(loops.at(-1)[0]); },
    stroke() {
      const half = g.lineWidth / 2, [x0, y0, x1, y1] = box(half + 1), wide = x1 - x0;
      if (wide <= 0 || y1 <= y0) return;
      const cover = new Float32Array(wide * (y1 - y0));
      for (const l of loops) for (let i = 1; i < l.length; i += 1) {
        const [ax, ay] = l[i - 1], [bx, by] = l[i], dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy || 1;
        for (let y = Math.max(y0, Math.floor(Math.min(ay, by) - half - 1)); y < Math.min(y1, Math.max(ay, by) + half + 1); y += 1) for (let x = Math.max(x0, Math.floor(Math.min(ax, bx) - half - 1)); x < Math.min(x1, Math.max(ax, bx) + half + 1); x += 1) {
          const t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / long)), d = Math.hypot(x + 0.5 - ax - t * dx, y + 0.5 - ay - t * dy);
          // A line finer than a pixel covers that part of it.
          const c = Math.min(1, 2 * half, Math.max(0, half + 0.5 - d)), k = (y - y0) * wide + x - x0;
          if (c > cover[k]) cover[k] = c;
        }
      }
      lay(cover, x0, y0, x1, y1, g.strokeStyle, g.globalCompositeOperation);
    },
    fill() {
      const [x0, y0, x1, y1] = box(1), wide = x1 - x0, cover = new Float32Array(Math.max(0, wide * (y1 - y0)));
      for (let y = y0; y < y1; y += 1) for (let s = 0; s < 4; s += 1) {
        const at = y + (s + 0.5) / 4, hits = [];
        for (const l of loops) l.forEach(([ax, ay], i) => { const [bx, by] = l[(i + 1) % l.length]; if ((ay <= at) !== (by <= at)) hits.push(ax + ((at - ay) / (by - ay)) * (bx - ax)); });
        hits.sort((a, b) => a - b);
        for (let i = 0; i + 1 < hits.length; i += 2) for (let x = Math.max(x0, Math.floor(hits[i])); x < Math.min(x1, hits[i + 1]); x += 1) cover[(y - y0) * wide + x - x0] += Math.max(0, Math.min(x + 1, hits[i + 1]) - Math.max(x, hits[i])) / 4;
      }
      lay(cover, x0, y0, x1, y1, g.fillStyle, g.globalCompositeOperation);
    },
  };
  return { g, part, w, h };
}
// 24 steps for each colour part are enough for lines this fine, and keep the file small.
const STEP = 11;
const laid = (under, r, g, b, a) => {
  const one = (s, v) => Math.min(255, Math.round((((under >>> s) & 255) * (1 - a) + v) / STEP) * STEP) << s;
  return a < 0.04 ? under : (0xff000000 | one(16, b) | one(8, g) | one(0, r)) >>> 0;
};
/** The layer on the sheet, its corner at (x0, y0). */
function put({ part, w, h }, out, x0, y0) {
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const i = (y * w + x) * 4, k = (y + y0) * out.w + x + x0; out.px[k] = laid(out.px[k], part[i], part[i + 1], part[i + 2], part[i + 3]); }
}
/** The plait closed into a ring: the band's own drawing, read along a circle of radius r. */
function ring(out, cx, cy, r, { eyes = 24, wide = 56 } = {}) {
  const length = Math.round(2 * Math.PI * r), pad = 40;
  // A whole turn, with a little more at both ends so that the cables meet themselves.
  const each = length / eyes, n = eyes + 4, long = Math.ceil(each * n) + 2 * pad, band = layer(long, wide + 8);
  drawBand(band.g, bandLayout(Array.from({ length: n }, (_, k) => ({ key: k, items: [] })), { x: pad, y: 4, w: each * n, h: wide }), true);
  const read = (u, v, k) => { const x = Math.floor(u), y = Math.floor(v), a = u - x, b = v - y, at = (i, j) => band.part[((y + j) * long + x + i) * 4 + k]; return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b; };
  for (let y = Math.floor(cy - r - wide); y < cy + r + wide; y += 1) for (let x = Math.floor(cx - r - wide); x < cx + r + wide; x += 1) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy), v = d - r + wide / 2 + 3.5;
    if (v < 0 || v > wide + 6 || y < 0 || y >= out.h || x < 0 || x >= out.w) continue;
    const u = pad + 2 * each + ((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * length;
    out.px[y * out.w + x] = laid(out.px[y * out.w + x], ...[0, 1, 2, 3].map((k) => read(u, v, k)));
  }
}

// ---------------------------------------------------------------------------

export function createFamilies(cards, { folder }) {
  const data = (path) => JSON.parse(readFileSync(join(folder, 'api/v1', path), 'utf8')).data;
  const { inks, weave, kindOf, programs, titles, stripOf } = cards;
  const contracts = JSON.parse(readFileSync(join(folder, 'api/v1/rattle/texts.json'), 'utf8')).data.contracts;
  const raw = data('programs.json'), rows = data('overview.json').components;
  const inFamily = [...FAMILY_ORDER, ...new Set(rows.map((c) => c.classification.family).filter((f) => !FAMILY_ORDER.includes(f)))]
    .map((f) => rows.filter((c) => c.classification.family === f && programs.has(c.organ_id))).filter((l) => l.length);
  const total = (key) => rows.reduce((n, c) => n + (c.rattle?.[key] ?? 0), 0);
  const counts = {
    programs: programs.size, contracts: cards.contracts.length, functions: total('function_bodies'), calling: total('bodies_with_contract'),
    computations: raw.programs.reduce((n, p) => n + p.computations.length, 0) + raw.shared.computations.length,
  };
  const words = wordsOf(counts);
  const parsed = (name) => parseContract(contracts[name].text);

  /** The page with its title set and the site's name at the foot; `left` stands beside the name. */
  function page(key, sizes, { width = WIDE, left = '', top = 40, last = '' } = {}) {
    // `last` ends the title, on a line of its own in the ink of a wrong answer.
    const out = sheet(inks.ground, SIZE), said = titled(words[key].slice(0, words[key].length - last.length).trim(), sizes, width), title = block({ size: said.size, lines: last ? [...said.lines, last] : said.lines }, LEFT, top, 1.12);
    out.main = 48;
    title.lines.forEach((l, i) => write(out, 'serif', l, title.size, title.x, title.y[i], last && i === title.lines.length - 1 ? inks.dafny : inks.ink));
    if (left) say(out, line(left, 27, FOOT, { left: LEFT }), 'sans', inks.soft);
    say(out, line(SITE, 27, FOOT, { right: RIGHT }), 'sans', inks.muted);
    return { out, title };
  }
  // Small type from `top` down, or with its last line on `foot`.
  const note = (out, sentence, top, width, colour, size = 30, foot = null) => { const words = titled(sentence, [[size, 6]], width, 'sans'); let at = block(words, LEFT, top, 1.3); if (foot !== null) at = block(words, LEFT, foot - at.y.at(-1), 1.3); say(out, at, 'sans', colour); };

  const draw = {
    // Every program as tall as its code, its lit lines, the shared code as a plait, and under each program its rules.
    map() {
      const { out, title } = page('map', [[60, 1]]), most = 3700, gap = 13, between = 2;
      const list = inFamily.map((l) => l.map((c) => programs.get(c.organ_id)).sort((a, b) => b.lines - a.lines));
      const cols = list.flat().reduce((n, p) => n + Math.ceil(p.lines / most), 0);
      const w = Math.floor((WIDE - gap * (list.length - 1) + between) / cols) - between, spare = WIDE - gap * (list.length - 1) - cols * (w + between) + between;
      const deep = Math.max(...list.flat().map((p) => p.marks.filter((m) => !m.dafny).length)), cell = w, foot = FOOT - 42, band = 50;
      const top = title.foot + 18, under = foot - deep * (cell + 1), ground = under - band - 14, tall = ground - top;
      let x = LEFT;
      list.forEach((family, k) => {
        if (k) x += gap + Math.floor((spare * k) / (list.length - 1)) - Math.floor((spare * (k - 1)) / (list.length - 1));
        for (const p of family) {
          const all = lineRows(p), columns = Math.ceil(p.lines / most), from = x;
          for (let c = 0; c < columns; c += 1, x += w + between) {
            const own = all.slice(c * most, (c + 1) * most), high = Math.max(2, Math.round((own.length / most) * tall)), y0 = ground - high;
            const cover = new Float32Array(high * w);
            own.forEach((row, l) => { if (row) { const y = Math.min(high - 1, Math.floor((l / own.length) * high)), a = (row[0] / COLS) * w, b = (Math.min(COLS, row[1] & 127) / COLS) * w; for (let i = Math.floor(a); i < Math.min(w, Math.ceil(b)); i += 1) cover[y * w + i] += ((Math.min(i + 1, b) - Math.max(i, a)) * high) / own.length; } });
            for (let y = 0; y < high; y += 1) for (let i = 0; i < w; i += 1) { const at = (y0 + y) * out.w + x + i; out.px[at] = over(out.px[at], pack(inks.ink), 0.12 + Math.round(Math.min(1, cover[y * w + i] * 1.5) * 4) * 0.13); }
            for (const m of p.marks) if (!m.dafny && m.line >= c * most && m.line < (c + 1) * most) { const y = Math.min(ground - 2, y0 + Math.round(((m.line - c * most) / own.length) * high)); out.rect(x, y, x + w, y + 2, inks.kinds[kindOf(m.name)]); }
            for (const m of p.marks) if (m.dafny && m.line >= c * most && m.line < (c + 1) * most) { const y = y0 + ((m.line - c * most) / own.length) * high; out.disc(x + w / 2, y, w / 2 + 2, inks.ground); out.disc(x + w / 2, y, w / 2 + 0.5, inks.dafny, w / 2 - 1.8); }
          }
          const order = ['decisions', 'predicates', 'outcomes', 'values', 'other'], calls = p.marks.filter((m) => !m.dafny).sort((a, b) => order.indexOf(kindOf(a.name)) - order.indexOf(kindOf(b.name)) || a.line - b.line);
          calls.forEach((m, i) => out.lay(weave(m.name, cell, 2), from, under + i * (cell + 1), cell, cell));
          const last = under + calls.length * (cell + 1);
          p.marks.filter((m) => m.dafny).forEach((m, i) => out.disc(from + w / 2, last + w / 2 + 1 + i * (w + 1), w / 2, inks.dafny, w / 2 - 2));
        }
      });
      const hosts = new Map();
      for (const [file, , name] of raw.shared.uses) hosts.set(file, [...(hosts.get(file) ?? []), name]);
      const groups = [...hosts].sort((a, b) => b[1].length - a[1].length || a[0] - b[0]).map(([key, items]) => ({ key, items }));
      for (const [file] of raw.shared.computations) groups.push({ key: `d${file}`, items: [`d${file}`], round: true });
      const plait = layer(out.w, band + 4), layout = bandLayout(groups, { x: LEFT, y: 2, w: WIDE, h: band });
      drawBand(plait.g, layout, true);
      const y0 = ground + 6;
      put(plait, out, 0, y0);
      for (const it of layout.items) {
        const x0 = Math.round(it.x) + 1, wide = Math.round(it.x + it.w) - x0, high = Math.round(it.h), y = y0 + Math.round(it.y);
        if (it.round) { out.disc(it.x + it.w / 2, y + high / 2, high / 2 - 1, inks.dafny, high / 2 - 5); out.disc(it.x + it.w / 2, y + high / 2, high * 0.16, inks.dafny); } else out.lay(cards.studio.draw({ name: it.key, w: wide, h: high, unit: 2, palette: cards.palette(it.key), dots: false }), x0, y, wide, high);
      }
      return out;
    },

    // Every pair of times in a day: the examples as dots, and in red the pairs where the changed function is wrong.
    guide() {
      const side = 480, x0 = RIGHT - side, y0 = 48, { out } = page('guide', [[72, 4]], { width: x0 - LEFT - 40, top: y0 });
      const contract = parsed('affinity_clock_distance'), examples = contracts.affinity_clock_distance.cases.map((c) => ({ a: c.arguments[0], b: c.arguments[1] }));
      const { change } = missedChange(contract, examples), day = emptyDay();
      for (const _ of sampleDay(rowRunner(contract), rowRunner(changedBy(contract, change)), day));
      const { wrong, stops } = countMarks(day.marks), kind = inks.kinds.values, every = DAY / side, steps = 40;
      const ramp = (low, mid, high) => Array.from({ length: steps }, (_, i) => { const t = i / (steps - 1); return t < 0.5 ? mix(low, mid, t * 2) : mix(mid, high, t * 2 - 1); });
      const right = ramp(mix(inks.ground, kind, 0.3), mix(inks.ground, kind, 0.9), mix(kind, inks.ink, 0.86)), red = mix(inks.ground, inks.dafny, 0.92);
      const most = 720;
      for (let y = 0; y < side; y += 1) for (let x = 0; x < side; x += 1) {
        const i = (DAY - 1 - y * every) * DAY + x * every, bad = day.marks[i] === WRONG || day.marks[i] === STOPS;
        // Threads as on the pages: along one side of the square's middle line and up the other.
        const thread = (x + y < side ? y : x) % 6 === 0, c = bad ? ((x + y) % 14 < 4 ? mix(red, inks.ground, 0.5) : red) : mix(right[Math.round((Math.min(most, day.answers[i]) / most) * (steps - 1))], inks.ground, thread ? 0.22 : 0);
        out.px[(y0 + y) * out.w + x0 + x] = pack(c);
      }
      const inside = examples.filter(({ a, b }) => a < DAY && b < DAY);
      for (const { a, b } of inside) { const x = x0 + (a + 0.5) / every, y = y0 + side - (b + 0.5) / every; out.disc(x, y, 12, inks.ground); out.disc(x, y, 9, inks.ink); }
      note(out, `Change one symbol: these tests still pass, and ${number(wrong + stops)} answers are wrong.`, 0, x0 - LEFT - 56, inks.ink, 32, y0 + side);
      return out;
    },

    // The changed symbol, the tests, and the answers round the first wrong input.
    break() {
      const { out, title } = page('break', [[58, 1]], { last: 'The answer is wrong.', left: 'Each square: one pair of inputs, and the answer' }), entry = CHOSEN[0], contract = parsed(entry.name), change = changeOf(entry, mutants(contract)), changed = changedBy(contract, change);
      const cases = contracts[entry.name].cases, count = countWrong(contract, changed), answer = (c, a, b) => { return Number(runContract(c, { a, b }).result); };
      const passing = cases.filter((c) => answer(changed, ...c.arguments) === c.result).length, tall = 8, across = 9, cell = 45, x0 = RIGHT - across * cell, y0 = title.foot + 26;
      if (passing !== cases.length) throw new Error('share pictures: the change on the break page no longer passes every example');
      // The line, with the old symbol struck out above the new one.
      const code = contract.lines[change.line].trim(), before = code.slice(0, code.indexOf(entry.change[1])), after = code.slice(before.length + entry.change[1].length), size = 38, y = y0 + 84;
      const wide = x0 - LEFT - 44;
      out.rect(LEFT, y0, LEFT + wide, y + 32, mix(inks.ground, inks.ink, 0.07));
      const lead = widthOf('sans', before, size), old = widthOf('sans', entry.change[1], size * 0.9), now = widthOf('sans', entry.change[2], size), bx = LEFT + 20 + lead;
      write(out, 'sans', before, size, LEFT + 20, y, inks.ink);
      out.rect(bx - 4, y - 33, bx + now + 14, y + 11, inks.dafny);
      write(out, 'sans', entry.change[2], size, bx + 5, y, inks.ground);
      write(out, 'sans', after, size, bx + now + 14, y, inks.ink);
      write(out, 'sans', entry.change[1], size * 0.9, bx + 5 + (now - old) / 2, y - 45, inks.soft);
      out.rect(bx + (now - old) / 2 - 1, y - 57, bx + 11 + (now + old) / 2, y - 54, inks.dafny);
      // One tick for each test.
      const ty = y + 80;
      cases.forEach((_, i) => { const cx = LEFT + 18 + i * 46; out.disc(cx, ty, 18, inks.soft, 15.5); for (const [ax, ay, ex, ey] of [[-8, 0, -2, 6], [-2, 6, 8, -6]]) out.fill(stroke(cx + ax, ty + ay, cx + ex, ty + ey, 3.4), inks.ink); });
      write(out, 'sans', `${cases.length} tests, all pass`, 30, LEFT, ty + 60, inks.ink);
      write(out, 'serif', number(count), 84, LEFT - 3, ty + 158, inks.dafny);
      write(out, 'sans', 'inputs give a wrong answer', 30, LEFT + widthOf('serif', number(count), 84) + 16, ty + 158, inks.ink);
      // One square for each pair of inputs, with the changed function's answer.
      const a0 = 1440 - 4, dim = mix(inks.ground, inks.ink, 0.1);
      for (let b = 0; b < tall; b += 1) for (let i = 0; i < across; i += 1) {
        const a = a0 + i, said = answer(changed, a, b), wrong = said !== answer(contract, a, b), x = x0 + i * cell, yy = y0 + (tall - 1 - b) * cell, n = number(said);
        out.rect(x + 1, yy + 1, x + cell - 1, yy + cell - 1, wrong ? inks.dafny : dim);
        write(out, 'sans', n, wrong ? 28 : 23, x + (cell - widthOf('sans', n, wrong ? 28 : 23)) / 2, yy + cell / 2 + (wrong ? 9.8 : 8), wrong ? inks.ground : inks.muted);
      }
      return out;
    },

    // One program of each of several families, all to one scale, as on the list.
    catalogue() {
      const { out, title } = page('catalogue', [[47, 1]]), n = 3;
      const rich = (p) => new Set(p.marks.filter((m) => !m.dafny).map((m) => m.name)).size;
      const chosen = inFamily.map((l) => l.map((c) => c.organ_id).filter((id) => programs.get(id).lines < 3000).sort((a, b) => rich(programs.get(b)) - rich(programs.get(a)) || (a < b ? -1 : 1))[0]).sort((a, b) => programs.get(b).lines - programs.get(a).lines).slice(0, n);
      const from = title.foot + 24, step = Math.floor((FOOT - 28 - from) / n), per = programs.get(chosen[0]).lines, size = 46, strip = 42, tie = 14;
      chosen.forEach((id, k) => {
        const p = programs.get(id), y = from + k * step, [f] = foldStrip(p, { width: Math.round((WIDE * p.lines) / per), per: p.lines, size, gap: 4 });
        write(out, 'sans', titles.get(id), 29, LEFT, y + 21, inks.ink);
        stripOf(out, p, lineRows(p), f, { left: LEFT, top: y + 33, strip, tie, size, line: 4, ring: 14 });
      });
      return out;
    },

    // All the rules, by what they do.
    contracts() {
      const { out, title } = page('contracts', [[50, 1], [47, 1]]), order = ['decisions', 'predicates', 'outcomes', 'values', 'other'];
      const names = [...cards.contracts].sort((a, b) => order.indexOf(kindOf(a)) - order.indexOf(kindOf(b)) || (a < b ? -1 : 1));
      const from = title.foot + 22, room = FOOT - 46 - from;
      let down = 1;
      while (Math.ceil(names.length / down) * (room / down) > SIZE.width * 1.02) down += 1;
      // From edge to edge, with the same gap everywhere: a square may be a pixel wider than the next.
      const across = Math.ceil(names.length / down), at = (i, n, long) => Math.round((i * (long + 2)) / n);
      names.forEach((name, i) => {
        const c = Math.floor(i / down), j = i % down, x = at(c, across, SIZE.width), y = at(j, down, room);
        const w = at(c + 1, across, SIZE.width) - x - 2, h = at(j + 1, down, room) - y - 2;
        out.lay(cards.studio.draw({ name, w, h, unit: 2, palette: cards.palette(name), dots: false }), x, from + y, w, h);
      });
      return out;
    },

    // One stroke for each Python function, program after program; the lit ones call a proved function.
    coverage() {
      const { out, title } = page('coverage', [[48, 2], [46, 2]], { left: 'One stroke for each function. Bright: it calls a proved one' }), pitch = 5;
      const slots = inFamily.flat().flatMap((c) => [...Array.from({ length: c.rattle.function_bodies }, (_, i) => i < c.rattle.bodies_with_contract), null]).slice(0, -1);
      const across = Math.floor((WIDE + 2) / pitch), down = Math.ceil(slots.length / across), from = title.foot + 26, step = (FOOT - 52 - from) / down;
      const dim = mix(inks.ground, inks.ink, 0.24);
      slots.forEach((lit, i) => { if (lit === null) return; const x = LEFT + (i % across) * pitch, y = Math.round(from + Math.floor(i / across) * step); out.rect(x, y, x + 3, y + Math.round(step) - 6, lit ? inks.ink : dim); });
      return out;
    },

    // One of the computations, drawn with its own data, inside the plait closed into a ring.
    proof() {
      const cx = 898, cy = 286, r = 226, { out, title } = page('proof', [[62, 3]], { width: 540, top: 72 });
      ring(out, cx, cy, r);
      const { initial } = reachabilityLab, { reached } = reachabilityLab.run(initial);
      const at = [[-52, -128], [-138, -8], [-68, -8], [6, 50], [6, -62], [78, 30], [142, -26], [40, 136]].map(([x, y]) => [cx + x, cy + y]), dot = 15;
      if (at.length !== initial.n) throw new Error('share pictures: the graph on the proof page has changed');
      const bend = { '6>3': [[150, 92], [70, 118]], '0>6': [[40, -150], [126, -110]] }, dim = mix(inks.ground, inks.ink, 0.32);
      const lit = (a, b) => (a === initial.start || reached.includes(a)) && reached.includes(b);
      for (const [a, b] of [...initial.edges].sort((p, q) => lit(...p) - lit(...q))) {
        const [p, q] = [at[a], at[b]], mid = bend[`${a}>${b}`]?.map(([x, y]) => [cx + x, cy + y]) ?? [p.map((v, i) => v + (q[i] - v) / 3), p.map((v, i) => v + ((q[i] - v) * 2) / 3)];
        arrow(out, p, ...mid, q, dot + 5, lit(a, b) ? inks.dafny : dim);
      }
      at.forEach(([x, y], v) => { const start = v === initial.start, on = reached.includes(v); out.disc(x, y, dot, start ? inks.ink : on ? inks.dafny : dim, start || on ? 0 : dot - 3); });
      note(out, 'This one finds everything that depends on a file, directly or through others. It is proved for every finite graph.', title.foot + 34, 520, inks.soft, 28);
      return out;
    },
  };
  return { draw, words, counts };
}

/** A line as a closed shape, for sheet.fill. */
function stroke(ax, ay, bx, by, wide) {
  const l = Math.hypot(bx - ax, by - ay) || 1, nx = ((ay - by) / l) * (wide / 2), ny = ((bx - ax) / l) * (wide / 2);
  const p = [[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]];
  return p.flatMap((q, i) => [...q, ...p[(i + 1) % 4]]);
}
/** A curve with a head, clear of the dots at both of its ends. */
function arrow(out, a, b, c, d, clear, colour) {
  const at = (t) => [0, 1].map((i) => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i]);
  const all = Array.from({ length: 121 }, (_, i) => at(i / 120)), far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const seen = all.filter((p) => far(p, a) > clear && far(p, d) > clear), tip = seen.at(-1), line = seen.filter((p) => far(p, tip) > 9), base = line.at(-1);
  const up = [], down = [];
  line.forEach((p, i) => { const q = line[Math.min(line.length - 1, i + 1)], o = line[Math.max(0, i - 1)], l = far(q, o) || 1, nx = (o[1] - q[1]) / l, ny = (q[0] - o[0]) / l; up.push([p[0] + nx * 1.8, p[1] + ny * 1.8]); down.push([p[0] - nx * 1.8, p[1] - ny * 1.8]); });
  const closed = (list) => list.flatMap((q, i) => [...q, ...list[(i + 1) % list.length]]);
  out.fill(closed([...up, ...down.reverse()]), colour);
  const l = far(tip, base), nx = ((base[1] - tip[1]) / l) * 7, ny = ((tip[0] - base[0]) / l) * 7, back = [base[0] - (tip[0] - base[0]) * 0.4, base[1] - (tip[1] - base[1]) * 0.4];
  out.fill(closed([tip, [back[0] + nx, back[1] + ny], [back[0] - nx, back[1] - ny]]), colour);
}

export function drawFamilies(folder, to = fileURLToPath(new URL('./assets/share', import.meta.url))) {
  const { draw, words } = createFamilies(readExport(folder), { folder });
  mkdirSync(to, { recursive: true });
  let bytes = 0;
  for (const key of Object.keys(words)) { const file = png(draw[key](), { title: words[key] }); writeFileSync(join(to, `${key}.png`), file); bytes += file.length; }
  console.log(`share pictures: ${Object.keys(words).length} pages, ${Math.round(bytes / 1000)} KB`);
  return 0;
}
