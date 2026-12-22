import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { HEADLINED, headline } from '../src/proofclauses.js';

const formal = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'formal');
const flat = (text) => text.replace(/\s+/g, ' ');
const sources = readdirSync(formal, { recursive: true }).map(String).filter((f) => f.endsWith('.dfy') && !/mutant/i.test(f)).map((f) => flat(readFileSync(join(formal, f), 'utf8')));

test('every clause that states a result is in the Dafny source, in the declaration named', () => {
  assert.equal(HEADLINED.length, 16);
  for (const id of HEADLINED) {
    for (const { decl, clause } of headline(`proof::dafny::${id}`)) {
      const found = sources.some((text) => {
        const at = text.search(new RegExp(`(lemma|method|function|predicate)( \\{:[^}]*\\})? ${decl}\\(`));
        if (at < 0) return false;
        const clauseAt = text.indexOf(`ensures ${flat(clause)}`, at);
        const next = text.slice(at + 10).search(/ (lemma|method|function|predicate)( \{:[^}]*\})? [A-Z]/);
        return clauseAt > 0 && (next < 0 || clauseAt < at + 10 + next);
      });
      assert.ok(found, `${id}: ${decl} does not say ${clause}`);
    }
  }
  assert.deepEqual(headline('proof::dafny::none'), []);
});
