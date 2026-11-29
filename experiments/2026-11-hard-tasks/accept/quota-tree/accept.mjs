import test from 'node:test';
import assert from 'node:assert/strict';
import { segments } from '../src/chain.js';
import { createQuotas } from '../src/quota.js';
test('segments reject a parent step', () => {
  assert.deepEqual(segments('org/team'), ['org', 'team']);
  assert.throws(() => segments('org/../team'), { message: 'path' });
});
test('an ancestor limit blocks the leaf, and nothing is consumed', () => {
  const quotas = createQuotas();
  quotas.set('org', 5);
  quotas.set('org/team', 100);
  quotas.set('org/team/a', 100);
  quotas.set('org/team/b', 100);
  quotas.consume('org/team/a', 4);
  assert.throws(() => quotas.consume('org/team/b', 2), { message: 'quota' });
  assert.equal(quotas.remaining('org'), 1);
  assert.equal(quotas.remaining('org/team/b'), 100);
});
test('refund walks the ancestors and cannot exceed use', () => {
  const quotas = createQuotas();
  quotas.set('org', 10);
  quotas.set('org/team', 10);
  quotas.consume('org/team', 4);
  quotas.refund('org/team', 4);
  assert.equal(quotas.remaining('org'), 10);
  assert.throws(() => quotas.refund('org/team', 1), { message: 'refund' });
  assert.throws(() => quotas.consume('missing', 1), { message: 'unknown' });
});
