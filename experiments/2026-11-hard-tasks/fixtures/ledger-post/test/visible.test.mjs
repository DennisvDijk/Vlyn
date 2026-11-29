import test from 'node:test';
import assert from 'node:assert/strict';
import { post } from '../src/journal.js';
test('a balanced pair', () => {
  const entries = [{ account: 'cash', debit: 500, credit: 0 }, { account: 'sales', debit: 0, credit: 500 }];
  assert.deepEqual(post(entries).totals, [
    { account: 'cash', debit: 500, credit: 0 },
    { account: 'sales', debit: 0, credit: 500 },
  ]);
});
