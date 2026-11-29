import test from 'node:test';
import assert from 'node:assert/strict';
import { createBook } from '../src/book.js';
test('a buy crosses a resting sell', () => {
  const book = createBook();
  book.submit({ id: 'a', side: 'sell', price: 10, qty: 1, owner: 'x', ts: 1 });
  assert.deepEqual(book.submit({ id: 'b', side: 'buy', price: 10, qty: 1, owner: 'y', ts: 2 }), [
    { price: 10, qty: 1, buyId: 'b', sellId: 'a' },
  ]);
});
