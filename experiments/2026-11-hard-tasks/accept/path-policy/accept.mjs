import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize } from '../src/normalize.js';
import { decide } from '../src/policy.js';
test('dot segments are resolved before the match', () => {
  assert.equal(normalize('docs/../secret'), 'secret');
  assert.throws(() => normalize('../secret'), { message: 'path' });
  assert.equal(decide([{ effect: 'allow', prefix: 'docs' }, { effect: 'deny', prefix: 'secret' }], 'docs/../secret'), 'deny');
});
test('the longer prefix wins, and deny breaks a tie', () => {
  assert.equal(decide([{ effect: 'allow', prefix: 'a' }, { effect: 'deny', prefix: 'a/b' }], 'a/b/c'), 'deny');
  assert.equal(decide([{ effect: 'allow', prefix: 'a/b' }, { effect: 'deny', prefix: 'a/b' }], 'a/b'), 'deny');
});
test('a prefix does not match a longer name, and nothing matches means deny', () => {
  assert.equal(decide([{ effect: 'allow', prefix: 'docs' }], 'docs2'), 'deny');
  assert.equal(decide([{ effect: 'allow', prefix: 'docs' }], 'other'), 'deny');
});
