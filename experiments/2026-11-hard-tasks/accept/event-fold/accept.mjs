import test from 'node:test';
import assert from 'node:assert/strict';
import { applyEvent } from '../src/account.js';
import { fold } from '../src/fold.js';
test('accounts come out sorted and an overdraft changes nothing', () => {
  const map = new Map([['b', { id: 'b', owner: 'Bea', balance: 5 }]]);
  assert.throws(() => applyEvent(map, { type: 'withdrawn', id: 'b', amount: 6 }), { message: 'overdraft' });
  assert.equal(map.get('b').balance, 5);
  assert.deepEqual(fold([
    { type: 'accountOpened', id: 'b', owner: 'Bea' },
    { type: 'accountOpened', id: 'a', owner: 'Ada' },
    { type: 'deposited', id: 'a', amount: 2 },
  ]).accounts.map((account) => account.id), ['a', 'b']);
});
test('duplicate, unknown, and a bad type throw, without mutating events', () => {
  const events = [{ type: 'accountOpened', id: 'a', owner: 'Ada' }, { type: 'accountOpened', id: 'a', owner: 'Ann' }];
  const before = JSON.stringify(events);
  assert.throws(() => fold(events), { message: 'duplicate' });
  assert.throws(() => fold([{ type: 'deposited', id: 'missing', amount: 1 }]), { message: 'unknown' });
  assert.throws(() => fold([{ type: 'closed', id: 'a' }]), { message: 'type' });
  assert.equal(JSON.stringify(events), before);
});
