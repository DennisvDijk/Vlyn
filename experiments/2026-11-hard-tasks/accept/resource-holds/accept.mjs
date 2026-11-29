import test from 'node:test';
import assert from 'node:assert/strict';
import { overlaps } from '../src/interval.js';
import { createBook } from '../src/holds.js';
test('adjacent half-open spans do not overlap', () => {
  assert.equal(overlaps({ start: 0, end: 10 }, { start: 10, end: 20 }), false);
  assert.equal(overlaps({ start: 0, end: 10 }, { start: 9, end: 12 }), true);
  const book = createBook();
  book.hold({ id: 'a', resource: 'room', start: 0, end: 10 });
  book.hold({ id: 'b', resource: 'room', start: 10, end: 20 });
  assert.throws(() => book.hold({ id: 'c', resource: 'room', start: 19, end: 21 }), { message: 'overlap' });
});
test('another resource, cancel, and a bad span', () => {
  const book = createBook();
  book.hold({ id: 'a', resource: 'room', start: 0, end: 10 });
  book.hold({ id: 'b', resource: 'desk', start: 0, end: 10 });
  book.cancel('a');
  book.cancel('a');
  book.hold({ id: 'a', resource: 'room', start: 0, end: 10 });
  assert.throws(() => book.hold({ id: 'z', resource: 'room', start: 3, end: 3 }), RangeError);
  const listed = book.list();
  listed.find((item) => item.id === 'a').id = 'changed';
  assert.equal(book.list().find((item) => item.id === 'a').id, 'a');
});
