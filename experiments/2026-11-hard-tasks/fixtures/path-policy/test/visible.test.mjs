import test from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../src/policy.js';
test('an allow prefix covers a file under it', () => {
  assert.equal(decide([{ effect: 'allow', prefix: 'docs' }], 'docs/guide'), 'allow');
});
