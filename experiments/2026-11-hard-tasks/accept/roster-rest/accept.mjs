import test from 'node:test';
import assert from 'node:assert/strict';
import { gapMinutes } from '../src/gap.js';
import { assign } from '../src/roster.js';
const shift = (id, person, start, end) => ({ id, person, start, end });
test('gap is negative on overlap and exact at the boundary', () => {
  assert.equal(gapMinutes(shift('a', 'ada', 0, 100), shift('b', 'ada', 100, 200)), 0);
  assert.equal(gapMinutes(shift('a', 'ada', 0, 100), shift('b', 'ada', 90, 110)), -1);
});
test('660 minutes of rest is allowed and 659 is not', () => {
  const first = shift('a', 'ada', 0, 100);
  assert.deepEqual(assign([first], shift('b', 'ada', 760, 800)).map((item) => item.id), ['a', 'b']);
  assert.throws(() => assign([first], shift('c', 'ada', 759, 800)), { message: 'rest' });
});
test('overlap, a bad span, and a duplicate id throw', () => {
  assert.throws(() => assign([shift('a', 'ada', 0, 100)], shift('b', 'ada', 50, 80)), { message: 'overlap' });
  assert.throws(() => assign([], shift('a', 'ada', 5, 5)), RangeError);
  assert.throws(() => assign([shift('a', 'ada', 0, 10)], shift('a', 'bea', 800, 900)), { message: 'duplicate' });
});
test('a shift placed before an existing one still needs rest, and the input is not mutated', () => {
  const later = shift('a', 'ada', 700, 800);
  assert.throws(() => assign([later], shift('b', 'ada', 0, 100)), { message: 'rest' });
  const before = JSON.stringify([later]);
  assign([later], shift('b', 'bea', 0, 10));
  assert.equal(JSON.stringify([later]), before);
});
