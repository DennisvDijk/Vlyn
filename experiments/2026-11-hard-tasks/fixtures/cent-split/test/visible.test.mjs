import test from 'node:test';
import assert from 'node:assert/strict';
import { splitCents } from '../src/split.js';
test('an even split', () => {
  assert.deepEqual(splitCents(100, [{ name: 'a', weight: 1 }, { name: 'b', weight: 1 }]), [
    { name: 'a', cents: 50 },
    { name: 'b', cents: 50 },
  ]);
});
