// The programs behind the map: which files each component runs, how long
// every line is, and which lines use a contract. One request gives the shape
// of every line; the text of a file is asked for only when it can be read.

import { apiPath, getEnvelope } from '../api.js';
import { FAMILY_ORDER, KIND_ORDER, contractWords, familyName } from '../evidence.js';
import { MAXN } from './programs-layout.js';

const NAMES = { mcp: 'MCP', json: 'JSON', jsonl: 'JSONL', sha: 'SHA', id: 'ID', ids: 'IDs', url: 'URL', dag: 'DAG', sql: 'SQL', sqlite: 'SQLite', api: 'API', utf8: 'UTF-8', lean: 'Lean', python: 'Python' };
/** A group's name as a phrase: its commas kept, one capital. */
export function phrase(name) { const s = name.replace(/ & /g, ' and ').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }
/** A contract's name in words, with its initials as people write them. */
export function nameOf(name, comp = '') {
  const s = contractWords(name, comp).split(' ').map((w) => NAMES[w] || w).join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Two bytes a line: where it starts, where it ends, and whether it is all comment. */
export function shapeOf(base64) {
  const text = atob(base64), out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i);
  return out;
}

/** Join the served files and uses to the model's components, contracts and computations. */
export function joinPrograms(raw, model) {
  const files = raw.files.map((f, id) => ({ id, module: f.module, path: f.path, name: f.path.split('/').at(-1), sha256: f.sha256, lines: f.lines, reason: f.reason || null, shape: f.shape ? shapeOf(f.shape) : null }));
  const kinds = new Map(), hostOf = new Map();
  for (const c of model.components) for (const r of c.rattle?.rules || []) kinds.set(r.name, r.kind);
  for (const h of model.rattle?.shared || []) for (const n of h.ruleNames) hostOf.set(n, h);
  const shared = raw.shared || { files: [], uses: [], computations: [] };
  const core = new Map(model.cores.map((c) => [c.proofId, c]));
  const programs = [];

  function add({ key, id, title, family, comp = null, aside = false, list, uses, computations }) {
    const at = new Map(); let n = 0;
    const own = list.map((k) => { at.set(k, n); const f = { ...files[k], from: n }; n += f.lines; return f; });
    const p = { i: programs.length, key, id, title, family, comp, aside, files: own, n, m: Math.ceil(n / MAXN) };
    const place = ([file, line]) => ({ line: at.get(file) + line, file, fileLine: line });
    const items = [
      ...uses.filter((u) => at.has(u[0])).map((u) => {
        const h = hostOf.get(u[2]);
        return { key: `contract:${u[2]}`, name: u[2], label: nameOf(u[2], id), kind: h ? 'shared' : kinds.get(u[2]) || 'unknown', host: h || null, ...place(u), p: p.i };
      }),
      ...computations.filter((u) => at.has(u[0]) && u[1]).map((u) => {
        const c = core.get(u[2]), words = nameOf((c ? c.id : u[2].split('::').at(-1)));
        return { key: c ? `core:${c.id}` : `kernel:${u[2]}`, name: u[2], label: words, kind: 'dafny', host: null, ...place(u), p: p.i };
      }),
    ].sort((a, b) => a.line - b.line);
    const order = [...KIND_ORDER, 'unknown', 'shared', 'dafny'];
    p.items = items;
    p.stack = items.filter((r) => r.kind !== 'dafny').sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.line - b.line);
    p.stack.forEach((r, k) => { r.slot = k; });
    p.computed = items.filter((r) => r.kind === 'dafny');
    p.computed.forEach((r, k) => { r.slot = p.stack.length + k; });
    p.dafny = p.computed.length;
    programs.push(p);
    return p;
  }

  const families = [];
  const rows = new Map(raw.programs.map((q) => [q.component_id, q]));
  for (const id of [...FAMILY_ORDER, ...new Set(model.components.map((c) => c.family).filter((f) => !FAMILY_ORDER.includes(f)))]) {
    const members = model.components.filter((c) => c.family === id && rows.has(c.id));
    if (!members.length) continue;
    const long = (c) => rows.get(c.id).files.reduce((n, k) => n + files[k].lines, 0);
    const list = members.sort((a, b) => long(b) - long(a)).map((c) => {
      const q = rows.get(c.id);
      // A contract of the shared code called in a component's own file stands with that component.
      const also = shared.uses.filter((u) => q.files.includes(u[0]));
      return add({ key: `comp:${c.id}`, id: c.id, title: c.title, family: id, comp: c, list: q.files, uses: [...q.uses, ...also], computations: q.computations });
    });
    families.push({ id, key: `family:${id}`, name: phrase(familyName(id)), list });
  }
  const taken = new Set(raw.programs.flatMap((q) => q.files));
  const loose = shared.files.filter((k) => !taken.has(k)).sort((a, b) => files[b].lines - files[a].lines).map((k) => {
    const uses = shared.uses.filter((u) => u[0] === k), computations = shared.computations.filter((u) => u[0] === k);
    const h = uses.length ? hostOf.get(uses[0][2]) : null, c = computations.length ? core.get(computations[0][2]) : null;
    return add({ key: h ? `host:${h.id}` : c ? `core:${c.id}` : `file:${k}`, id: files[k].path, title: h?.label || (c ? nameOf(c.id) : files[k].name), family: 'shared', aside: true, list: [k], uses, computations });
  });
  if (loose.length) families.push({ id: 'shared', key: 'shared', name: 'Shared code', aside: true, list: loose });

  const items = new Map(programs.flatMap((p) => p.items.map((r) => [r.key, r])));
  const byKey = new Map(programs.map((p) => [p.key, p]));
  // A shared part whose contracts are in a file that another part names.
  for (const h of model.rattle?.shared || []) if (!byKey.has(`host:${h.id}`)) { const r = items.get(`contract:${h.ruleNames[0]}`); if (r) byKey.set(`host:${h.id}`, programs[r.p]); }
  const front = programs.filter((p) => !p.aside), lit = (p) => new Set(p.stack.map((r) => r.line)).size;
  /** The counts a page may state, each from the served files. */
  const facts = {
    files: files.length, lines: front.reduce((n, p) => n + p.n, 0), lit: front.reduce((n, p) => n + lit(p), 0),
    of(id) { const p = byKey.get(`comp:${id}`); return p ? { lines: p.n, lit: lit(p), contracts: p.stack.length, computations: p.dafny, files: p.files.map((f) => f.name) } : null; },
    line(name) { const r = items.get(`contract:${name}`); return r ? { file: files[r.file].name, line: r.fileLine, call: r.kind !== 'predicates' } : null; },
  };
  return { files, programs, families, items, byKey, facts };
}

export async function loadPrograms(model, { early = null, ...options } = {}) {
  // The page may have asked already, together with the overview; it is used if it is of the same revision.
  const had = early ? await early.catch(() => null) : null;
  const { data } = had && had.revision === model.revision ? had : await getEnvelope(apiPath('programs'), options);
  return joinPrograms(data, model);
}
/** The text of one file, and its functions, as recorded. */
export async function loadSource(file, options = {}) {
  const { data } = await getEnvelope(apiPath('programs', 'source', file.module), options);
  return { reason: data.reason || null, lines: data.text ? data.text.replace(/\n$/, '').split('\n') : null, text: data.text, functions: data.functions || [] };
}
/** The question every contract answers and its recorded sentence, in one request; `given` is that request if the page has made it. */
export async function loadWords(given = null, options = {}) {
  const data = (given && await given().catch(() => null)) || (await getEnvelope(apiPath('rattle'), options)).data, rows = data.rule_index || [];
  return { claims: new Map(rows.map((r) => [r.name, r.claim])), questions: new Map(rows.filter((r) => r.question).map((r) => [r.name, r.question])) };
}
/** The sentence of every contract. */
export const loadClaims = (options = {}) => loadWords(null, options).then((v) => v.claims);
/** One row for each line of a program: [first column, end], or null where nothing is known. */
export function rowsOf(p) {
  return p.files.flatMap((f) => Array.from({ length: f.lines }, (_, l) => (f.shape && f.shape[2 * l + 1] ? [f.shape[2 * l], f.shape[2 * l + 1]] : null)));
}
