import test from 'node:test';
import assert from 'node:assert/strict';
import { roundHalfEven } from '../src/round.js';
import { taxCents } from '../src/tax.js';
test('half goes to even and an exact tax is unchanged', () => {
  assert.equal(roundHalfEven(0, 5000, 10000), 0);
  assert.equal(roundHalfEven(1, 5000, 10000), 2);
  assert.equal(roundHalfEven(2, 5000, 10000), 2);
  assert.equal(taxCents(1, 5000), 0);
  assert.equal(taxCents(3, 5000), 2);
  assert.equal(taxCents(5, 5000), 2);
  assert.equal(taxCents(100, 1000), 10);
});
test('out of range throws', () => {
  assert.throws(() => taxCents(1, -1), RangeError);
  assert.throws(() => taxCents(1, 10001), RangeError);
  assert.throws(() => taxCents(-1, 0), RangeError);
});
