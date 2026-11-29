import test from 'node:test';
import assert from 'node:assert/strict';
import { tumble } from '../src/tumble.js';
test('a later event closes the first window', () => {
  assert.deepEqual(tumble([{ t: 0, value: 1 }, { t: 5, value: 2 }, { t: 25, value: 9 }], { size: 10, grace: 0 }), [
    { start: 0, sum: 3, count: 2 },
  ]);
});
