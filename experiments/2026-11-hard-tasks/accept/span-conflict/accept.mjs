import test from 'node:test';
import assert from 'node:assert/strict';
import { intersection } from '../src/span.js';
import { clip } from '../src/clip.js';
test('touching spans and an empty span are null', () => {
  assert.equal(intersection({ start: 0, end: 10 }, { start: 10, end: 20 }), null);
  assert.equal(clip({ start: 0, end: 10 }, { start: 10, end: 20 }), null);
  assert.equal(clip({ start: 0, end: 0 }, { start: 0, end: 5 }), null);
});
test('a real overlap is half-open', () => {
  assert.deepEqual(clip({ start: 0, end: 10 }, { start: 5, end: 15 }), { start: 5, end: 10 });
});
test('a non-integer throws', () => {
  assert.throws(() => clip({ start: 0.5, end: 2 }, { start: 0, end: 2 }), RangeError);
});
