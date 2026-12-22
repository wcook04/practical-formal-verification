// The Dafny text of one proof, as something to look things up in: a named
// declaration, the exact lines of a clause, the words of a line of code, and
// where a broken copy differs. No drawing here and nothing invented: a line
// comes back only when it is in the served text.

const KEYWORDS = new Set(('predicate function method lemma requires ensures invariant decreases var if then else while '
  + 'return returns forall exists datatype module import reads modifies assert assume calc match case ghost static '
  + 'opened include type class const in by old fresh label break yield new this true false set').split(' '));
const TYPES = new Set('int nat bool seq set map multiset string char real array object'.split(' '));
const TOKEN = /(\/\/.*$)|("(?:[^"\\]|\\.)*")|(\b\d+\b)|(<==>|==>|<==|::|:=|:\||&&|\|\||!=|==|<=|>=|[<>+\-*%])|([A-Za-z_][A-Za-z0-9_']*\??)|(\s+)|(.)/gm;

/** One line of Dafny as [class, text] pairs; '' for plain text, 'name' for a word. */
export function tokens(line, name = '') {
  const out = [];
  for (const m of String(line).matchAll(TOKEN)) {
    const [tok, comment, str, num, op, word] = m;
    const cls = comment ? 'tok-c' : str ? 'tok-s' : num ? 'tok-n' : op ? 'tok-o'
      : word ? (word === 'set' ? (/^\s*[<]/.test(line.slice(m.index + 3)) ? 'tok-t' : 'tok-k') : KEYWORDS.has(word) ? 'tok-k' : TYPES.has(word) ? 'tok-t' : word === name ? 'tok-d' : 'name') : '';
    out.push([cls, tok]);
  }
  return out;
}

const DECL = /^[ \t]*(?:(?:ghost|static|opaque)\s+)*(function|predicate|method|lemma|datatype|const)\s+(?:\{[^}]*\}\s*)?([A-Za-z_][A-Za-z0-9_']*)/;

/** Every declaration in a whole file: { name, kind, start, end } by line, comments above left out. */
export function outline(lines, first = 1) {
  const rows = [];
  lines.forEach((line, i) => { const m = DECL.exec(line); if (m) rows.push({ name: m[2], kind: m[1], start: first + i, end: 0 }); });
  rows.forEach((d, i) => {
    let end = (rows[i + 1]?.start ?? first + lines.length) - 1;
    const text = (n) => lines[n - first].trim();
    // Comments and blank lines before the next declaration are not part of this one.
    while (end > d.start && (text(end) === '' || text(end).startsWith('//') || (!rows[i + 1] && text(end) === '}' && !lines[end - first].startsWith(' ')))) end -= 1;
    d.end = end;
  });
  return rows;
}

/**
 * The served text of a proof. `p` holds excerpts ({ ref, name, kind,
 * lineStart, lineEnd, text }) and, where the server sends it, `files`
 * ({ ref, text }): the whole file wins over its pieces.
 */
export function sourceBook(p) {
  const files = (p.files || []).filter((f) => f.text).map((f) => {
    const lines = f.text.replace(/\n$/, '').split('\n');
    return { ref: f.ref, whole: true, blocks: [{ start: 1, lines }], decls: outline(lines).map((d) => ({ ...d, file: f.ref })) };
  });
  const have = new Set(files.map((f) => f.ref));
  for (const x of p.excerpts || []) {
    const ref = String(x.ref).split('#')[0];
    if (have.has(ref) && files.find((f) => f.ref === ref).whole) continue;
    let f = files.find((y) => y.ref === ref);
    if (!f) { f = { ref, whole: false, blocks: [], decls: [] }; files.push(f); have.add(ref); }
    f.blocks.push({ start: x.lineStart, lines: x.text.replace(/\n$/, '').split('\n') });
    f.decls.push({ name: x.name, kind: x.kind, start: x.lineStart, end: x.lineEnd, file: ref });
  }
  for (const f of files) { f.blocks.sort((a, b) => a.start - b.start); f.decls.sort((a, b) => a.start - b.start); }
  const decls = files.flatMap((f) => f.decls);
  const line = (ref, n) => {
    for (const b of files.find((f) => f.ref === ref)?.blocks || []) if (n >= b.start && n < b.start + b.lines.length) return b.lines[n - b.start];
    return null;
  };
  const read = (d) => {
    const out = [];
    for (let n = d.start; n <= d.end; n += 1) { const t = line(d.file, n); if (t === null) return null; out.push(t); }
    return out;
  };
  /** A declaration by name; "File.dfy#Name" chooses between files. */
  const find = (key) => {
    const [name, file] = String(key).split('#').reverse();
    return decls.find((d) => d.name === name && (!file || d.file.endsWith(`/${file}`))) || null;
  };
  return {
    files, decls, line, read, find,
    /** The `n` lines of declaration `decl` from the first that contains `from`, or null. */
    clause({ decl, from, n = 1 }) {
      const d = find(decl);
      const lines = d && read(d);
      const at = lines ? lines.findIndex((t) => t.includes(from)) : -1;
      return at < 0 ? null : { decl: d, ref: d.file, start: d.start + at, lines: lines.slice(at, at + n) };
    },
  };
}

/** Lines moved left by the indentation they share. */
export function flush(lines) {
  const pad = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
  return Number.isFinite(pad) ? lines.map((l) => l.slice(pad)) : lines;
}

/** Where two lines differ, cut at whole words: [same start, was, now, same end]. */
export function splitChange(a, b) {
  const x = tokens(a).map((t) => t[1]), y = tokens(b).map((t) => t[1]);
  let i = 0;
  while (i < x.length && i < y.length && x[i] === y[i]) i += 1;
  let j = 0;
  while (j < x.length - i && j < y.length - i && x[x.length - 1 - j] === y[y.length - 1 - j]) j += 1;
  return [x.slice(0, i).join(''), x.slice(i, x.length - j).join(''), y.slice(i, y.length - j).join(''), x.slice(x.length - j).join('')];
}

/** The changed lines that are the mistake: a copy that only moved an include says so elsewhere. */
export const mistakes = (changed) => {
  const real = changed.filter((l) => !/^\s*include\b/.test(l.original ?? l.mutated ?? ''));
  return real.length ? real : changed;
};
