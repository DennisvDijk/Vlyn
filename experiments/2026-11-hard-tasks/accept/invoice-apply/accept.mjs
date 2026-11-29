import test from 'node:test';
import assert from 'node:assert/strict';
import { byAge } from '../src/order.js';
import { applyPayments } from '../src/apply.js';
test('oldest issued, then id, is paid first', () => {
  const invoices = [
    { id: 'b', issued: '2020-02-01', cents: 100, currency: 'USD' },
    { id: 'a', issued: '2020-01-01', cents: 40, currency: 'USD' },
    { id: 'c', issued: '2020-01-01', cents: 10, currency: 'USD' },
  ];
  assert.deepEqual(byAge(invoices).map((invoice) => invoice.id), ['a', 'c', 'b']);
  const result = applyPayments(invoices, [{ id: 'p', cents: 45, currency: 'USD' }]);
  assert.deepEqual(result.invoices, [
    { id: 'a', paid: 40, open: 0 },
    { id: 'c', paid: 5, open: 5 },
    { id: 'b', paid: 0, open: 100 },
  ]);
  assert.deepEqual(result.unapplied, []);
});
test('a different currency is skipped and the leftover is kept', () => {
  const result = applyPayments(
    [
      { id: 'eur', issued: '2019-01-01', cents: 50, currency: 'EUR' },
      { id: 'usd', issued: '2021-01-01', cents: 30, currency: 'USD' },
    ],
    [{ id: 'p', cents: 40, currency: 'USD' }],
  );
  assert.deepEqual(result.invoices, [
    { id: 'eur', paid: 0, open: 50 },
    { id: 'usd', paid: 30, open: 0 },
  ]);
  assert.deepEqual(result.unapplied, [{ id: 'p', cents: 10 }]);
});
test('bad amounts throw and inputs stay put', () => {
  const invoices = [{ id: 'a', issued: '2020-01-01', cents: 10, currency: 'USD' }];
  const before = JSON.stringify(invoices);
  assert.throws(() => applyPayments(invoices, [{ id: 'p', cents: 1.5, currency: 'USD' }]), { message: 'amount' });
  assert.equal(JSON.stringify(invoices), before);
});
