import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPayments } from '../src/apply.js';
test('one payment closes one invoice', () => {
  const result = applyPayments(
    [{ id: 'a', issued: '2020-01-01', cents: 100, currency: 'USD' }],
    [{ id: 'p', cents: 100, currency: 'USD' }],
  );
  assert.deepEqual(result, { invoices: [{ id: 'a', paid: 100, open: 0 }], unapplied: [] });
});
