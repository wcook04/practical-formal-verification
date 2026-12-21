// Emphasis in write-ups: underscores mark it only round whole words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderWriteup } from '../src/markdown.js';

class TestNode {
  constructor(tag, text = '') { this.tag = tag; this.text = text; this.children = []; this.attributes = {}; }
  append(...children) { this.children.push(...children); }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener() {}
  get textContent() { return this.text + this.children.map((c) => c.textContent ?? c).join(''); }
}

test('underscores inside file and function names stay, underscores round words are emphasis', (t) => {
  const before = [globalThis.document, globalThis.Node];
  globalThis.Node = TestNode;
  globalThis.document = { createElement: (tag) => new TestNode(tag), createTextNode: (text) => new TestNode('#text', text) };
  t.after(() => { [globalThis.document, globalThis.Node] = before; });
  const all = (node) => [node, ...node.children.flatMap((c) => (c instanceof TestNode ? all(c) : []))];
  const emphasised = (text) => all(renderWriteup(text)).filter((n) => n.tag === 'em').map((n) => n.textContent);
  const shown = (text) => renderWriteup(text).textContent;

  const path = 'src/microcosm_core/organs/batch7_secondary_runtime_capsule.py';
  assert.equal(shown(`Read ${path} first.`), `Read ${path} first.`);
  assert.deepEqual(emphasised(`Read ${path} first.`), []);
  assert.ok(shown(`See [${path}](../${path}).`).includes(path));
  assert.deepEqual(emphasised('A _bounded_ run, then _two words_.'), ['bounded', 'two words']);
  assert.deepEqual(emphasised('The name a_b and a _real_ one.'), ['real']);
});
