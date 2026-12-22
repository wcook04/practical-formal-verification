import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { functionEnd, lineFacts, spread, tiePath, tokenRuns } from '../src/programpaint.js';

const index = JSON.parse(readFileSync(new URL('../../receipts/code_lens/code_lens_join_index_v0.json', import.meta.url)));
const source = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

test('a line becomes runs of column, length and class', () => {
  assert.deepEqual(tokenRuns('def f(x):  # why'), [[[0, 3, 4], [4, 1, 5], [5, 4, 1], [11, 5, 2]]]);
  assert.deepEqual(tokenRuns("    return 'a b' + 12"), [[[4, 6, 4], [11, 5, 3], [17, 1, 1], [19, 2, 6]]]);
});

test('a triple-quoted string keeps its class on every line it covers', () => {
  const text = 'x = """one\n  two\n\nthree"""\ny = 1';
  const f = lineFacts(text);
  assert.deepEqual(f.runs.map((r) => r.map((k) => k[2])), [[1, 3], [3], [], [3], [1, 6]]);
  assert.deepEqual([...f.held], [0, 1, 1, 1, 0]);
  assert.deepEqual(tokenRuns('def f():\n    """Says\n    why."""\n    pass').map((r) => r.map((k) => k[2])), [[4, 5, 1], [2], [2], [4]]);
});

test('every run stands on characters of its own line, for every component file', () => {
  for (const [id, c] of Object.entries(index.rattle.components)) {
    const text = source(c.rules[0].source), lines = text.replace(/\n$/, '').split('\n');
    const f = lineFacts(text);
    assert.equal(f.runs.length, lines.length, id);
    lines.forEach((line, i) => {
      assert.equal(f.runs[i].length === 0, line.trim() === '' || line.trim() === '\\', `${id} line ${i + 1}: ${line}`);
      let last = 0;
      for (const [a, n] of f.runs[i]) { assert.ok(a >= last && n > 0 && a + n <= line.length, `${id} line ${i + 1}`); last = a + n; }
    });
  }
});

test('a function ends where its indented block ends', () => {
  const text = 'def a(\n    x,\n):\n    """D\nleft\n    """\n    if x:\n        return 1\n\n    # last\n\n# about b\ndef b(): pass\nc = 1';
  assert.equal(functionEnd(lineFacts(text), 1), 10);
  assert.equal(functionEnd(lineFacts(text), 13), 13);
});

test('spread keeps the order, never overlaps and stays inside', () => {
  const want = [10, 11, 12, 300, 298], h = [40, 60, 40, 20, 80];
  const at = spread(want, h, 0, 400);
  for (let k = 1; k < at.length; k += 1) assert.ok(at[k] - at[k - 1] >= (h[k] + h[k - 1]) / 2 - 1e-9);
  assert.ok(at[0] >= 20 && at.at(-1) <= 360 + 1e-9);
  assert.deepEqual(spread([50, 200], 20, 0, 400), [50, 200]);
  assert.deepEqual(spread([], 20, 0, 400), []);
});

test('a tie leaves its line level and arrives level', () => {
  const t = tiePath(0, 10, 100, 60);
  assert.deepEqual([t.a[1], t.b[1], t.c[1], t.d[1]], [10, 10, 60, 60]);
});
