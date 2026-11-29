import test from 'node:test';
import assert from 'node:assert/strict';
import { createCache } from '../src/cache.js';
test('a second get inside the ttl does not load again', async () => {
  let calls = 0;
  const cache = createCache({ now: () => 0, ttlMs: 1000, load: async () => { calls += 1; return 'ok'; } });
  assert.equal(await cache.get('k'), 'ok');
  assert.equal(await cache.get('k'), 'ok');
  assert.equal(calls, 1);
});
