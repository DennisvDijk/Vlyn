import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuotas } from '../src/quota.js';
test('a user under the leaf limit', () => {
  const quotas = createQuotas();
  quotas.set('org', 100);
  quotas.set('org/team', 50);
  quotas.set('org/team/user', 10);
  quotas.consume('org/team/user', 4);
  assert.equal(quotas.remaining('org/team/user'), 6);
});
