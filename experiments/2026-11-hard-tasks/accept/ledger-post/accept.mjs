import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLine } from '../src/money.js';
import { post } from '../src/journal.js';
test('trims and merges the same account', () => {
  const result = post([
    { account: ' zebra ', debit: 10, credit: 0 },
    { account: 'apple', debit: 0, credit: 40 },
    { account: 'zebra', debit: 30, credit: 0 },
  ]);
  assert.deepEqual(result.totals, [
    { account: 'apple', debit: 0, credit: 40 },
    { account: 'zebra', debit: 40, credit: 0 },
  ]);
});
test('unbalanced, empty, and bad lines throw', () => {
  assert.throws(() => post([{ account: 'a', debit: 1, credit: 0 }]), { message: 'unbalanced' });
  assert.throws(() => post([]), { message: 'empty' });
  assert.throws(() => parseLine({ account: ' ', debit: 1, credit: 0 }), { message: 'account' });
  assert.throws(() => parseLine({ account: 'a', debit: 1, credit: 1 }), { message: 'amount' });
  assert.throws(() => parseLine({ account: 'a', debit: 1.5, credit: 0 }), { message: 'amount' });
  assert.throws(() => parseLine({ account: 'a', debit: 0, credit: 0 }), { message: 'amount' });
});
test('does not mutate the input', () => {
  const entries = [{ account: 'a', debit: 3, credit: 0 }, { account: 'b', debit: 0, credit: 3 }];
  const before = JSON.stringify(entries);
  post(entries);
  assert.equal(JSON.stringify(entries), before);
});
