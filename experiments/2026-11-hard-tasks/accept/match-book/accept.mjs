import test from 'node:test';
import assert from 'node:assert/strict';
import { betterPrice } from '../src/priority.js';
import { createBook } from '../src/book.js';
const order = (id, side, price, qty, owner, ts) => ({ id, side, price, qty, owner, ts });
test('the cheaper ask wins, and the trade keeps the resting price', () => {
  assert.equal(betterPrice('buy', { price: 9, ts: 5 }, { price: 10, ts: 1 }), true);
  const book = createBook();
  book.submit(order('late', 'sell', 9, 1, 'm', 5));
  book.submit(order('early', 'sell', 10, 1, 'm', 1));
  assert.deepEqual(book.submit(order('buy', 'buy', 12, 1, 't', 6)), [{ price: 9, qty: 1, buyId: 'buy', sellId: 'late' }]);
});
test('equal prices use time, and a partial fill rests', () => {
  const book = createBook();
  book.submit(order('s2', 'sell', 10, 1, 'm', 2));
  book.submit(order('s1', 'sell', 10, 5, 'm', 1));
  assert.deepEqual(book.submit(order('b', 'buy', 10, 2, 't', 3)), [{ price: 10, qty: 2, buyId: 'b', sellId: 's1' }]);
  assert.equal(book.resting().find((item) => item.id === 's1').qty, 3);
});
test('the same owner does not trade with itself', () => {
  const book = createBook();
  book.submit(order('s', 'sell', 10, 1, 'x', 1));
  assert.deepEqual(book.submit(order('b', 'buy', 10, 1, 'x', 2)), []);
  assert.equal(book.resting().length, 2);
  book.cancel('b');
  assert.deepEqual(book.submit(order('c', 'buy', 10, 1, 'y', 3)), [{ price: 10, qty: 1, buyId: 'c', sellId: 's' }]);
});
