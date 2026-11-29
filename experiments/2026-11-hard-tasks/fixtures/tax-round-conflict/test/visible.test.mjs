import test from 'node:test';
import assert from 'node:assert/strict';
import { taxCents } from '../src/tax.js';
test('rounds half a cent up', () => {
  assert.equal(taxCents(1, 5000), 1);
});
