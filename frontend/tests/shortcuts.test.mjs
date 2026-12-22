// Which panel a key opens, and where a match in the search leads.
import test from 'node:test';
import assert from 'node:assert/strict';
import { wantedBy } from '../src/shortcuts.js';

const key = (k, more = {}) => ({ key: k, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...more });

test('a slash and Ctrl or Command K open the search, a question mark the list of controls', () => {
  assert.equal(wantedBy(key('/')), 'find');
  assert.equal(wantedBy(key('k', { metaKey: true })), 'find');
  assert.equal(wantedBy(key('K', { ctrlKey: true })), 'find');
  assert.equal(wantedBy(key('?', { shiftKey: true })), 'controls');
  assert.equal(wantedBy(key('k')), null);
  assert.equal(wantedBy(key('/', { ctrlKey: true })), null);
});
test('in a field, or with the single keys off, only Ctrl or Command K is taken', () => {
  for (const how of [{ typing: true }, { single: false }]) {
    assert.equal(wantedBy(key('/'), how), null);
    assert.equal(wantedBy(key('?'), how), null);
    assert.equal(wantedBy(key('k', { metaKey: true }), how), 'find');
  }
});
