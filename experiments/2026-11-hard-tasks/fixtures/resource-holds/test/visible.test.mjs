import test from 'node:test';
import assert from 'node:assert/strict';
import { createBook } from '../src/holds.js';
test('two separated holds on one resource', () => {
  const book = createBook();
  book.hold({ id: 'a', resource: 'room', start: 0, end: 10 });
  book.hold({ id: 'b', resource: 'room', start: 20, end: 30 });
  assert.deepEqual(book.list().map((item) => item.id), ['a', 'b']);
});
