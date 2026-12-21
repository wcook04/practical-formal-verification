import test from 'node:test';
import assert from 'node:assert/strict';
import { callerOf, quotedLines } from '../src/instrument-source.js';

const short = ['import x', '', '@verified', 'def f(row):', '    """Say what', '    it does."""', '    return row["a"] is True', '', 'def g():', '    pass', ''].join('\n');

test('a triple-quoted string is found from its first line to its last, and a # inside a string is not a comment', () => {
  assert.deepEqual(quotedLines(short.split('\n')).map(Number), [0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0]);
  assert.deepEqual(quotedLines(['a = "#" + """one', 'two""" + b', 'c = 1  # """ no']), [true, true, false]);
});

test('a short function is given whole, with its decorator, and its own def line is not marked as a call', () => {
  const c = callerOf(short, [[4, 7, 'f', true], [9, 10, 'g', true]], 4);
  assert.equal(c.name, 'f');
  assert.deepEqual([c.from, c.to], [3, 7]);
  assert.deepEqual(c.rows.map((r) => r.no), [3, 4, 5, 6, 7]);
  assert.ok(c.rows.every((r) => !r.call));
});

test('a long function opens at its first lines and round the whole call, and folds hold every other line', () => {
  const body = Array.from({ length: 200 }, (_, i) => `    x${i} = ${i}`);
  body.splice(120, 1, '    if decide(', '        "rule",', '        x1,', '    ):');
  const text = ['def long(', '    a,', '):', ...body].join('\n');
  const c = callerOf(text, [[1, body.length + 3, 'long', true], [2, 2, 'inner', false]], 124, { target: 20 });
  assert.equal(c.name, 'long');
  assert.deepEqual(c.rows.filter((r) => r.call).map((r) => r.no), [124, 125, 126, 127]);
  assert.deepEqual(c.rows.slice(0, 3).map((r) => r.no), [1, 2, 3]);
  const all = c.rows.flatMap((r) => (r.fold ? r.fold.map((f) => f.no) : [r.no]));
  assert.deepEqual(all, Array.from({ length: body.length + 3 }, (_, i) => i + 1));
  assert.ok(c.rows.length < 30);
});
