import test from 'node:test';
import assert from 'node:assert/strict';
import { windowStart } from '../src/bucket.js';
import { tumble } from '../src/tumble.js';
test('the boundary belongs to the next window', () => {
  assert.equal(windowStart(10, 10), 10);
  assert.deepEqual(tumble([{ t: 0, value: 1 }, { t: 10, value: 4 }, { t: 30, value: 1 }], { size: 10, grace: 0 }), [
    { start: 0, sum: 1, count: 1 },
    { start: 10, sum: 4, count: 1 },
  ]);
});
test('grace keeps a late event, and a later one is dropped', () => {
  const kept = tumble([{ t: 12, value: 5 }, { t: 1, value: 2 }, { t: 20, value: 1 }], { size: 10, grace: 5 });
  assert.deepEqual(kept, [{ start: 0, sum: 2, count: 1 }]);
  const dropped = tumble([{ t: 0, value: 1 }, { t: 20, value: 3 }, { t: 4, value: 8 }], { size: 10, grace: 0 });
  assert.deepEqual(dropped, [{ start: 0, sum: 1, count: 1 }]);
});
test('a gap emits nothing and bad settings throw', () => {
  assert.deepEqual(tumble([{ t: 50, value: 1 }], { size: 10, grace: 0 }), []);
  assert.throws(() => tumble([], { size: 0, grace: 0 }), RangeError);
  assert.throws(() => windowStart(-1, 10), RangeError);
});
