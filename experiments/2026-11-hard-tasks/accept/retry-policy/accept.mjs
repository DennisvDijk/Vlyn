import test from 'node:test';
import assert from 'node:assert/strict';
import { delayMs } from '../src/delay.js';
import { retry } from '../src/retry.js';
test('delay uses the seed and stays plain without one', () => {
  assert.equal(delayMs(1, 1), 11);
  assert.equal(delayMs(2, 1), 22);
  assert.equal(delayMs(1, undefined), 10);
});
test('a non-retryable error does not wait', async () => {
  const waits = [];
  await assert.rejects(retry(async () => { throw new Error('no'); }, {
    attempts: 3, budgetMs: 1000, now: () => 0, wait: async (ms) => waits.push(ms), seed: 1,
  }), { message: 'no' });
  assert.deepEqual(waits, []);
});
test('the budget stops before a wait that would pass it', async () => {
  const waits = [];
  let now = 0;
  await assert.rejects(retry(async () => { const error = new Error('t'); error.retryable = true; throw error; }, {
    attempts: 4, budgetMs: 5, now: () => now, wait: async (ms) => { waits.push(ms); now += ms; }, seed: 1,
  }), { message: 't' });
  assert.deepEqual(waits, []);
});
