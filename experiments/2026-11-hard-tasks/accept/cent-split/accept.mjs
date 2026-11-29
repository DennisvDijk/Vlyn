import test from 'node:test';
import assert from 'node:assert/strict';
import { assignRemainder } from '../src/remainder.js';
import { splitCents } from '../src/split.js';
test('the leftover cent goes to the earliest equal remainder', () => {
  assert.deepEqual(assignRemainder(100, [1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(splitCents(100, [{ name: 'b', weight: 1 }, { name: 'a', weight: 1 }, { name: 'c', weight: 1 }]), [
    { name: 'b', cents: 34 },
    { name: 'a', cents: 33 },
    { name: 'c', cents: 33 },
  ]);
});
test('two leftover cents go to the two earliest shares, and the sum is exact', () => {
  const result = splitCents(20, [{ name: 'a', weight: 1 }, { name: 'b', weight: 1 }, { name: 'c', weight: 1 }]);
  assert.deepEqual(result, [{ name: 'a', cents: 7 }, { name: 'b', cents: 7 }, { name: 'c', cents: 6 }]);
  assert.equal(result.reduce((sum, share) => sum + share.cents, 0), 20);
});
test('zero is all zeroes and bad input throws', () => {
  assert.deepEqual(splitCents(0, [{ name: 'a', weight: 2 }, { name: 'b', weight: 1 }]), [
    { name: 'a', cents: 0 },
    { name: 'b', cents: 0 },
  ]);
  assert.throws(() => splitCents(-1, [{ name: 'a', weight: 1 }]), RangeError);
  assert.throws(() => assignRemainder(1, []), { message: 'shares' });
});
