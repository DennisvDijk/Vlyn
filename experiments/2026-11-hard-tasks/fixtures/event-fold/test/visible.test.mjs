import test from 'node:test';
import assert from 'node:assert/strict';
import { fold } from '../src/fold.js';
test('open then deposit', () => {
  assert.deepEqual(fold([
    { type: 'accountOpened', id: 'a', owner: 'Ada' },
    { type: 'deposited', id: 'a', amount: 25 },
  ]), { accounts: [{ id: 'a', owner: 'Ada', balance: 25 }] });
});
