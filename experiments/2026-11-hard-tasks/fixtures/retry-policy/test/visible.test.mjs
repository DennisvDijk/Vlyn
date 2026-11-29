import test from 'node:test';
import assert from 'node:assert/strict';
import { retry } from '../src/retry.js';
test('a retryable failure then succeeds', async () => {
  let calls = 0;
  const value = await retry(async () => {
    calls += 1;
    if (calls < 2) { const error = new Error('t'); error.retryable = true; throw error; }
    return 'ok';
  }, { attempts: 3, budgetMs: 1000, now: () => 0, wait: async () => {}, seed: 1 });
  assert.equal(value, 'ok');
});
