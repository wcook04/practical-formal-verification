// Every clause shown on a Dafny proof page is in the Dafny source, whole; and
// every broken copy in formal/ has its sentence.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { basename } from 'node:path';
import test from 'node:test';
import { mistakes, outline, sourceBook, splitChange, tokens } from '../src/proof-source.js';
import { PROOFS } from '../src/proof-words.js';

const FORMAL = new URL('../../formal/', import.meta.url);
const folder = (id) => (existsSync(new URL(`components/${id}/`, FORMAL)) ? `components/${id}` : id === 'replay_admission' ? 'replay' : id);
export function bookOf(id) {
  const dir = folder(id);
  const names = readdirSync(new URL(`${dir}/`, FORMAL)).filter((f) => f.endsWith('.dfy') && !/^Verdict/.test(f));
  return sourceBook({ files: names.map((n) => ({ ref: `formal/${dir}/${n}`, text: readFileSync(new URL(`${dir}/${n}`, FORMAL), 'utf8') })) });
}

test('there are 16 proofs, each with rules, a reach and a named computation', () => {
  assert.equal(Object.keys(PROOFS).length, 16);
  for (const [id, p] of Object.entries(PROOFS)) {
    assert.ok(p.rules.length >= 2 && p.reach && bookOf(id).find(p.compute), id);
    assert.equal(new Set(p.rules.map((r) => r.key)).size, p.rules.length, id);
  }
});

test('every clause is found in the source and is a whole statement', () => {
  for (const [id, p] of Object.entries(PROOFS)) {
    const book = bookOf(id);
    for (const r of p.rules) {
      for (const c of [r.at, r.means].filter(Boolean)) {
        const got = book.clause(c);
        assert.ok(got && got.lines.length === c.n, `${id} ${r.key}: ${c.from}`);
      }
      const text = book.clause(r.at).lines.join('\n');
      const open = (text.match(/[([{]/g) || []).length, shut = (text.match(/[)\]}]/g) || []).length;
      if (text.trimStart().startsWith('ensures')) assert.equal(open, shut, `${id} ${r.key} is cut short:\n${text}`);
    }
  }
});

test('every broken copy has a sentence, and every sentence a copy', () => {
  for (const [id, p] of Object.entries(PROOFS)) {
    const here = readdirSync(new URL(`${folder(id)}/negative/`, FORMAL)).filter((f) => f.endsWith('.dfy') && !/^Verdict/.test(f)).map((f) => basename(f, '.dfy')).sort();
    assert.deepEqual(Object.keys(p.broken).sort(), here, id);
  }
});

test('no sentence uses a phrase the site has given up', () => {
  const text = JSON.stringify(PROOFS);
  assert.doesNotMatch(text, /—|leaves? out|rests? on|not just|receipt|organ\b/);
});

test('excerpts and whole files give the same lines', () => {
  const text = readFileSync(new URL('components/budget_packing/BudgetPacking.dfy', FORMAL), 'utf8');
  const ref = 'formal/components/budget_packing/BudgetPacking.dfy';
  const lines = text.split('\n');
  const some = sourceBook({ excerpts: [{ ref: `${ref}#Pack`, name: 'Pack', kind: 'method', lineStart: 23, lineEnd: 67, text: lines.slice(22, 67).join('\n') }] });
  const whole = sourceBook({ files: [{ ref, text }] });
  const c = PROOFS.budget_packing.rules[1].at;
  assert.deepEqual(some.clause(c).lines, whole.clause(c).lines);
  assert.equal(some.clause(c).start, 25);
  assert.equal(some.clause(PROOFS.budget_packing.rules[0].means), null);
  const pack = whole.find('Pack');
  assert.deepEqual([pack.start, pack.end], [23, 67]);
});

test('declarations end before the comments of the next one', () => {
  const d = outline(['  lemma A()', '  { }', '', '  // about B', '  method B()', '  { }', '}']);
  assert.deepEqual(d.map((x) => [x.name, x.start, x.end]), [['A', 1, 2], ['B', 5, 6]]);
});

test('a line comes back from its tokens unchanged, and a change is cut at words', () => {
  const line = '      var fits := total + sizes[i] <= budget; // so far';
  assert.equal(tokens(line).map((t) => t[1]).join(''), line);
  assert.deepEqual(splitChange('      verdict := 0;', '      verdict := 1;'), ['      verdict := ', '0', '1', ';']);
  assert.equal(mistakes([{ line: 4, original: 'include "a"', mutated: 'include "b"' }, { line: 9, original: 'x', mutated: 'y' }]).length, 1);
});

test('every proof has a title of one or two short lines, in plain words', () => {
  const titles = Object.values(PROOFS).map((p) => p.title);
  assert.equal(new Set(titles).size, 16);
  for (const t of titles) {
    assert.ok(t.length <= 110 && t.endsWith('.'), t);
    assert.doesNotMatch(t, /taint|\bcore\b|normali[sz]ed|specified|finite|promotion|—|·/i);
  }
});
