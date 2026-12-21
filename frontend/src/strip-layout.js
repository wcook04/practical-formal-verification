// A program as a strip: its lines from first to last, left to right, on a
// scale that every strip of a page shares. A program longer than the scale
// goes on in a second strip below. Numbers only; tests/lists.test.mjs.

import { spread } from './programpaint.js';

/** Two bytes a line, as the server packs them: first column, then the end column and whether it is a comment. */
export function shapeBytes(base64) {
  const text = atob(base64), out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i);
  return out;
}

/**
 * The served programs, by component: { lines, files: [{ name, from, lines, shape }],
 * marks: [{ line, name, file, fileLine, dafny }] } with `line` counted through
 * all of a component's files, one after another.
 */
export function programsById(data) {
  const out = new Map();
  for (const p of data?.programs || []) {
    const from = new Map();
    let lines = 0;
    const files = p.files.map((k) => { const f = data.files[k]; from.set(k, lines); const at = lines; lines += f.lines; return { name: f.path.split('/').pop(), from: at, lines: f.lines, shape: f.shape || null }; });
    const place = (dafny) => ([k, line, name]) => ({ line: from.get(k) + line, name, file: data.files[k].path.split('/').pop(), fileLine: line, dafny });
    const marks = [...p.uses.map(place(false)), ...p.computations.filter((u) => from.has(u[0])).map(place(true))].sort((a, b) => a.line - b.line);
    out.set(p.component_id, { lines, files, marks });
  }
  return out;
}

/** One row of two bytes for each line of a program, for paintStrip. */
export function lineRows(program) {
  return program.files.flatMap((f) => {
    const s = f.shape ? shapeBytes(f.shape) : null;
    return Array.from({ length: f.lines }, (_, l) => (s && s[2 * l + 1] ? [s[2 * l], s[2 * l + 1]] : null));
  });
}

/**
 * Where everything of one program stands. `per` lines fill `width`; `size` is
 * the side of a rule's picture and `gap` the space between two. Each fold:
 * { from, to, w, marks: [{ ...mark, x, at }] }, where x is the mark's line and
 * `at` the centre of its picture, as near under the line as its neighbours
 * leave room for. A Dafny computation has no picture.
 */
export function foldStrip(program, { width, per, size, gap }) {
  const folds = [];
  for (let from = 0; from < Math.max(1, program.lines); from += per) {
    const to = Math.min(program.lines, from + per);
    const here = program.marks.filter((m) => m.line > from && m.line <= to).map((m) => ({ ...m, x: ((m.line - from - 0.5) / per) * width }));
    const with_ = here.filter((m) => !m.dafny), places = spread(with_.map((m) => m.x), size + gap, 0, width);
    with_.forEach((m, i) => { m.at = places[i]; });
    folds.push({ from, to, w: ((to - from) / per) * width, marks: here });
  }
  return folds;
}

/** The mark a point is on: its picture, or the nearest line within `reach`. */
export function markUnder(fold, x, inPictures, size, reach = 7) {
  let best = null, near = inPictures ? size / 2 + 1 : reach;
  for (const m of fold.marks) {
    if (inPictures && m.dafny) continue;
    const d = Math.abs((inPictures ? m.at : m.x) - x);
    if (d <= near) { best = m; near = d; }
  }
  return best;
}
