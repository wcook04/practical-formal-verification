// What the numbered inputs of a compiled predicate stand for, from the record's
// `input_plan`: one row per input with the Python argument, the dictionary
// field read from it and the operation that turns it into a number. No DOM.
//
//   const plan = planOf(rule, contract);        null for every other contract
//   plan.about(name)          "the type of budget"
//   plan.cell(name, lo, hi)   the Python values behind a stretch of codes: "above 0, up to 10"
//   plan.reaches(ranges)      does some Python value give inputs in these ranges?
//   plan.say(node, no)        a part of the rule about one input, in those words, or null
//   plan.encode(args)         the inputs one Python example gives, or null when it gives none
//   numberWords(rule, text)   for the contract's text: each number compared with an input, and what it stands for
//   codesNote(rule)           one sentence: what the inputs are and which step makes them
//
// The codes and the operations are those of docs/reference/component-http-api.md.

import { termsOf } from './instrument-check.js';
import { num } from './instrument-words.js';
import { U32_MAX } from './rattle-eval.js';

const EMPTY = { 0: 'None', 1: 'False', 2: '0', 3: '0.0', 4: "''", 5: '[]', 6: '{}', 7: 'True' };
const REST = { 8: 'integers', 9: 'floats', 10: 'lists', 11: 'dictionaries', 12: 'text' };
const ONE = { 8: 'any other integer', 9: 'any other float', 10: 'a list that is not empty', 11: 'a dictionary that is not empty', 12: 'any other text' };
// Sets of codes with a name of their own.
const TYPES = [[[2, 8], 'an integer'], [[3, 9], 'a float'], [[1, 7]], [[5, 10], 'a list'], [[6, 11], 'a dictionary']];
const NUMBERS = ['number', 'number_floor', 'number_ceil', 'number_exact'];

const list = (words, last = 'or') => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} ${last} ${words.at(-1)}`);

const SHORT = { 0: 'None', ...EMPTY, 8: 'other integer', 9: 'other float', 10: 'list', 11: 'dictionary' };
/**
 * Each number that the text of a compiled predicate compares with one of its
 * inputs: [{ at, end, words }], places in `text`. `eqb v0 1` gives "False" for
 * the 1, `eqb v0 13` the text whose code is 13. A length stands for itself and
 * gets no words. Empty for every other contract.
 */
export function numberWords(rule, text) {
  const rows = new Map((Array.isArray(rule?.input_plan) ? rule.input_plan : []).map((r) => [r.input, r]));
  const out = [];
  if (!rows.size) return out;
  const words = (r, v) => {
    if (r.operation === 'length') return null;
    if (r.operation !== 'tag') return v === 0 ? 'below 0' : v >= U32_MAX - 1 ? null : num(v - 1);
    const known = Object.entries(r.constants ?? {}).find(([, code]) => code === v)?.[0];
    return known !== undefined ? JSON.stringify(known) : v === 12 ? (Object.keys(r.constants ?? {}).length ? 'other text' : 'text') : SHORT[v] ?? null;
  };
  const add = (name, digits, at) => { const w = rows.has(name) ? words(rows.get(name), Number(digits)) : null; if (w !== null) out.push({ at, end: at + digits.length, words: w }); };
  // `eqb v0 1`, `ltb 1 v1` in a rule and `v0 != 2`, `1 < v1` in the function.
  for (const m of String(text).matchAll(/\b(?:eqb|leb|ltb)\s+(?:([a-z_]\w*)\s+(\d+)|(\d+)\s+([a-z_]\w*))\b|\b([a-z_]\w*)\s*(?:[=!<>]=|[<>])\s*(\d+)\b|\b(\d+)\s*(?:[=!<>]=|[<>])\s*([a-z_]\w*)\b/g)) {
    const [all, a, x, y, b, c, z, w, d] = m;
    if (x ?? z) add(a ?? c, x ?? z, m.index + all.length - (x ?? z).length);
    else add(b ?? d, y ?? w, m.index + all.indexOf(y ?? w));
  }
  return out;
}
/** What the inputs of a compiled predicate are, and which step makes them, in two sentences; null for every other contract. */
export function codesNote(rule) {
  const rows = Array.isArray(rule?.input_plan) ? rule.input_plan : [];
  if (!rows.length) return null;
  const has = (test) => rows.some((r) => test(r.operation)), n = rows.length;
  const ways = [has((o) => o === 'length') && 'a length as itself', has((o) => NUMBERS.includes(o)) && 'a number as one more than itself, or 0 when it is negative', has((o) => o === 'tag') && 'a type or a known text as a code'].filter(Boolean);
  const several = new Set(rows.map((r) => `${r.argument}.${r.field}`)).size > 1;
  const names = n > 3 ? `The ${n} inputs` : list(rows.map((r) => r.input), 'and');
  return `${names} ${n === 1 ? 'is a whole number that stands for the value' : `are whole numbers that stand for the value${several ? 's' : ''}`} the Python line reads: ${ways.join('; ')}. The step that reads the value${several ? 's' : ''} is tested and not proved.`;
}

export function planOf(rule, contract) {
  const rows = rule?.input_plan;
  if (!Array.isArray(rows) || rows.length !== contract.inputs.length || rows.some((r, i) => r.input !== contract.inputs[i].name)) return null;
  const of = new Map(rows.map((r, i) => [r.input, { ...r, index: i, source: `${r.argument}.${r.field ?? ''}`, texts: Object.entries(r.constants ?? {}).sort((a, b) => a[1] - b[1]) }]));
  const row = (name) => of.get(name);
  const fields = rows.filter((r) => r.field !== null).map((r) => r.field), several = new Set(rows.map((r) => r.argument)).size > 1;
  /** The value read, as short as it can be said: the field, or the argument. */
  const read = (r) => (r.field === null ? r.argument : several && new Set(rows.filter((x) => x.field === r.field).map((x) => x.argument)).size > 1 ? `${r.argument}['${r.field}']` : fields.length ? r.field : r.argument);
  const codes = (r) => [...Array(13).keys(), ...r.texts.map(([, code]) => code)];
  const none = (r) => (r.field === null ? 'None' : 'None or missing');

  /** Which codes a value can have when it is also read as a number or a length, and the field's dictionary is there. */
  const fits = (r, t, others) => {
    const text = r.texts.find(([, c]) => c === t);
    for (const [o, lo, hi] of others) {
      const has = (v) => v >= lo && v <= hi;
      if (o.operation === 'length') {
        if (t >= 4 && t <= 6 ? !has(0) : text ? !has([...text[0]].length) : t >= 10 ? hi < 1 : true) return false;
      } else if (NUMBERS.includes(o.operation)) {
        if ([1, 2, 3].includes(t) ? !has(1) || (t === 3 && o.operation === 'number') : t === 7 ? !has(2) : t === 8 ? lo === 1 && hi === 1 : t === 9 ? o.operation === 'number' || (o.operation !== 'number_floor' && lo === 1 && hi === 1) : true) return false;
      }
    }
    return true;
  };
  function reaches(ranges) {
    const groups = new Map();
    for (const r of of.values()) { if (!groups.has(r.source)) groups.set(r.source, []); groups.get(r.source).push([r, ...ranges[r.index]]); }
    // Reading a field needs a dictionary, and an empty one has none.
    const filled = (arg) => [...groups.values()].some((g) => g[0][0].argument === arg && g[0][0].field !== null && !g.every(([r, lo]) => r.operation === 'tag' && lo === 0));
    const keyed = (arg) => rows.some((r) => r.argument === arg && r.field !== null);
    for (const g of groups.values()) {
      const [first] = g[0], tag = g.find(([r]) => r.operation === 'tag'), others = g.filter(([r]) => r.operation !== 'tag');
      const ranks = others.filter(([o]) => NUMBERS.includes(o.operation)), sizes = others.filter(([o]) => o.operation === 'length');
      if (ranks.length && sizes.length) return false;
      if (sizes.length > 1 && Math.max(...sizes.map((o) => o[1])) > Math.min(...sizes.map((o) => o[2]))) return false;
      const whole = first.field === null && keyed(first.argument);
      if (whole && ranks.length) return false;
      if (whole && filled(first.argument) && sizes.some(([, , hi]) => hi < 1)) return false;
      if (!tag) continue;
      const open = codes(first).filter((t) => t >= tag[1] && t <= tag[2] && (!whole || t === 11 || (t === 6 && !filled(first.argument))));
      if (!open.some((t) => fits(first, t, others))) return false;
    }
    return true;
  }

  const between = (r, lo, hi) => {
    // Codes of a number: 0 below zero, and n + 1 for the whole number n.
    const end = hi >= U32_MAX - 1, op = r.operation;
    if (lo === 0 && end) return 'any number';
    if (hi === 0) return 'below 0';
    if (op === 'number_floor') {
      if (lo === 0) return `below ${num(hi)}`;
      return end ? `${num(lo - 1)} or more` : lo === 1 && hi === 1 ? '0 or more, below 1' : `${num(lo - 1)} or more, below ${num(hi)}`;
    }
    if (lo === 0) return `${num(hi - 1)} or less`;
    if (op === 'number_ceil') return lo === 1 ? (hi === 1 ? '0' : end ? '0 or more' : `0 to ${num(hi - 1)}`) : end ? `above ${num(lo - 2)}` : `above ${num(lo - 2)}, up to ${num(hi - 1)}`;
    if (end) return `${num(lo - 1)} or more${op === 'number_exact' ? ', or not whole' : ''}`;
    return lo === hi ? num(lo - 1) : `${num(lo - 1)} to ${num(hi - 1)}`;
  };
  const lengths = (lo, hi) => (hi === 0 ? 'empty' : lo === hi ? `length ${num(lo)}` : hi >= U32_MAX - 1 ? (lo === 0 ? 'any length' : lo === 1 ? 'not empty' : `length ${num(lo)} or more`) : `length ${num(lo)} to ${num(hi)}`);
  /** The names of some codes, short enough for an axis. */
  const kinds = (r, set) => set.map((t) => (t === 0 ? none(r) : EMPTY[t] ?? REST[t] ?? `'${r.texts.find(([, c]) => c === t)?.[0]}'`));

  const plan = {
    rows: [...of.values()],
    read: (name) => read(row(name)),
    about: (name) => { const r = row(name); return `the ${r.operation === 'tag' ? 'type' : r.operation === 'length' ? 'length' : 'size'} of ${read(r)}`; },
    /** One code in words: "any other integer". With all the inputs in `E`, a size next to its type is one number. */
    one(name, v, E = null) {
      const r = row(name);
      if (E && NUMBERS.includes(r.operation) && v > 0) { const t = rows.findIndex((x) => x.operation === 'tag' && x.argument === r.argument && x.field === r.field); if ([1, 2, 3, 7, 8].includes(E[t])) return num(v - 1); }
      if (r.operation === 'length') return `length ${num(v)}`;
      if (r.operation !== 'tag') return between(r, v, v);
      const text = r.texts.find(([, c]) => c === v);
      if (text) return `'${text[0]}'`;
      if (v === 0) return none(r);
      if (v === 4) return 'empty text';
      if (v === 5) return 'an empty list';
      if (v === 6) return 'an empty dictionary';
      if (v === 8 || v === 9 || v === 12) { const more = rows.length && ONE[v]; return v === 12 && !r.texts.length ? 'text that is not empty' : more; }
      return EMPTY[v] ?? ONE[v] ?? 'no value has this code';
    },
    cell(name, lo, hi, only = null) {
      const r = row(name);
      if (r.operation === 'length') return lengths(lo, hi);
      if (r.operation !== 'tag') return between(r, lo, hi);
      let set = codes(r).filter((t) => t >= lo && t <= hi);
      const kept = only ? set.filter(only) : set;
      if (kept.length) set = kept;
      return set.length ? kinds(r, set).join(', ') : 'no value';
    },
    /** Every code with its meaning, as [from, to, words], for the table beside the picture. */
    codes(name) {
      const r = row(name);
      if (r.operation === 'tag') return codes(r).map((t) => [t, t, plan.one(name, t)]);
      return null;
    },
    reaches,
    /** The Python values behind one set of inputs, in words: [[{ code }, ' is 1.5'], ...]. Only the inputs in `wanted` count. */
    values(E, wanted = rows.map((r) => r.input)) {
      const groups = new Map();
      for (const r of of.values()) if (wanted.includes(r.input)) { if (!groups.has(r.source)) groups.set(r.source, []); groups.get(r.source).push(r); }
      if (!plan.reaches(E.map((v) => [v, v]))) return [[...rows.flatMap((r, i) => [i ? ', ' : '', { code: r.input }, ` = ${num(E[i])}`]), ', which no Python value gives']];
      return [...groups.values()].map((g) => {
        const tag = g.find((r) => r.operation === 'tag'), rank = g.find((r) => NUMBERS.includes(r.operation)), size = g.find((r) => r.operation === 'length');
        const it = { code: read(g[0]) }, t = tag && E[tag.index];
        if (rank && [undefined, 8, 9].includes(t)) {
          const v = E[rank.index];
          return [it, ` is ${v === 0 ? (t === 8 ? 'an integer below 0' : t === 9 ? 'a float below 0' : 'below 0') : t === 9 ? `a float ${between(rank, v, v)}` : num(v - 1)}`];
        }
        if (tag && !(size && t >= 10)) return [it, ` is ${plan.one(tag.input, t)}`];
        return ['the length of ', it, ` is ${num(E[size.index])}`];
      });
    },
    /** Some inputs that a Python value gives and `wrong` says yes to, or null. */
    find(wrong, numbers) {
      const tries = rows.map((r) => (r.operation === 'tag' ? codes(of.get(r.input)) : [...new Set([0, 1, 2, ...numbers.flatMap((v) => [v - 1, v, v + 1])])].filter((v) => v >= 0 && v <= U32_MAX)));
      const E = [];
      let left = 60000;
      const go = (i) => {
        if (i === tries.length) { left -= 1; return reaches(E.map((v) => [v, v])) && wrong(E) ? [...E] : null; }
        for (const v of tries[i]) { E[i] = v; const out = go(i + 1); if (out) return out; if (left < 0) return null; }
        return null;
      };
      return go(0);
    },
    /** Can a value with this code be sent at all, whatever the other inputs are? */
    open: (name, v) => reaches(rows.map((r) => (r.input === name ? [v, v] : [0, U32_MAX]))),
    say(e, no = false) {
      const names = new Set(), numbers = new Set();
      const walk = (x) => { if (x.op === 'name') names.add(x.name); if (x.op === 'number') numbers.add(x.value); x.args.forEach(walk); };
      walk(e);
      if (names.size !== 1) return null;
      const [name] = names, r = row(name);
      if (!r) return null;
      const holds = termsOf(contract)(e), E = contract.inputs.map(() => 0);
      const at = (v) => { E[r.index] = v; return Boolean(holds(E)) !== no; };
      const it = { code: read(r) };
      if (r.operation === 'tag') {
        const all = codes(r), yes = all.filter(at), off = all.filter((t) => !at(t));
        if (!yes.length || !off.length) return null;
        // The shorter list says it: "is None" or "is not None".
        const said = (set) => {
          const left = new Set(set), out = [];
          const has = (...x) => x.every((t) => left.has(t) || !all.includes(t)) && x.some((t) => left.has(t));
          const take = (x) => x.forEach((t) => left.delete(t));
          const texts = [4, 12, ...r.texts.map(([, c]) => c)];
          if (set.length > 4 && [0, 1, 2, 3, 4, 5, 6].every((t) => left.has(t) || !all.includes(t)) && set.every((t) => t < 7)) return ['empty, zero, False or None'];
          if (has(...texts) && left.has(12)) { out.push('text'); take(texts); }
          for (const [x, words] of TYPES) if (has(...x) && left.has(x[1])) { if (x[1] === 7) out.push('True', 'False'); else out.push(words); take(x); }
          for (const t of set) if (left.has(t)) out.push(plan.one(name, t));
          return out;
        };
        const a = said(yes), b = said(off);
        const cost = (x) => x.reduce((n, w) => n + w.length + 3, 0);
        return cost(b) + 4 < cost(a) ? [it, ` is not ${list(b)}`] : [it, ` is ${list(a)}`];
      }
      // One stretch of the numbers, or everything but one stretch.
      const stops = [...new Set([0, ...[...numbers].flatMap((v) => [v, v + 1])])].filter((v) => v <= U32_MAX).sort((a, b) => a - b);
      const runs = [];
      stops.forEach((v, i) => { const hi = (stops[i + 1] ?? U32_MAX + 1) - 1, ok = at(v); if (runs.at(-1)?.ok === ok) runs.at(-1).hi = hi; else runs.push({ ok, lo: v, hi }); });
      const yes = runs.filter((x) => x.ok), off = runs.filter((x) => !x.ok);
      const words = (x) => (r.operation === 'length' ? lengths(x.lo, x.hi) : between(r, x.lo, x.hi));
      const link = r.operation === 'length' ? (w) => (w.startsWith('length') ? ` has ${w}` : ` is ${w}`) : (w) => ` is ${w}`;
      if (yes.length === 1) return [it, link(words(yes[0]))];
      if (off.length === 1) return [it, ` is not ${words(off[0])}`];
      return null;
    },
    encode(args, parameters, wanted = null) {
      // JSON writes 10.0 and 10 alike, so a whole number is tried as an integer first.
      const once = (asFloat) => {
        const out = [];
        for (const r of of.values()) {
          let v = args[parameters.indexOf(r.argument)];
          if (r.field !== null) { if (!v || typeof v !== 'object' || Array.isArray(v)) return null; v = Object.hasOwn(v, r.field) ? v[r.field] : null; }
          const size = typeof v === 'string' ? [...v].length : Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : null;
          if (r.operation === 'length') { if (size === null) return null; out.push(size); continue; }
          if (r.operation === 'tag') {
            const f = typeof v === 'number' && (asFloat || !Number.isInteger(v));
            out.push(v === null || v === undefined ? 0 : typeof v === 'boolean' ? (v ? 7 : 1) : typeof v === 'number' ? (f ? (v ? 9 : 3) : v ? 8 : 2) : typeof v === 'string' ? (v ? r.constants?.[v] ?? 12 : 4) : Array.isArray(v) ? (size ? 10 : 5) : size ? 11 : 6);
            continue;
          }
          const n = typeof v === 'boolean' ? Number(v) : v;
          if (typeof n !== 'number' || !Number.isFinite(n)) return null;
          if (n < 0) { out.push(0); continue; }
          const down = Math.floor(n), part = n > down;
          if (part && r.operation === 'number') return null;
          out.push(part && r.operation === 'number_exact' ? U32_MAX : Math.min(U32_MAX, down + 1 + (part && r.operation === 'number_ceil' ? 1 : 0)));
        }
        return out;
      };
      const first = once(false);
      if (!wanted || !first || wanted(first)) return first;
      const again = once(true);
      return again && wanted(again) ? again : first;
    },
  };
  return plan;
}
