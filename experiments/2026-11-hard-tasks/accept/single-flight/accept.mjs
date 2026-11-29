import test from 'node:test';
import assert from 'node:assert/strict';
import { createFlight } from '../src/flight.js';
import { createCache } from '../src/cache.js';
test('concurrent runs of one key share a load', async () => {
  let calls = 0;
  let release;
  const gate = new Promise((done) => { release = done; });
  const flight = createFlight();
  const first = flight.run('k', async () => { calls += 1; await gate; return 'ok'; });
  const second = flight.run('k', async () => { calls += 1; return 'other'; });
  release();
  assert.equal(await first, 'ok');
  assert.equal(await second, 'ok');
  assert.equal(calls, 1);
});
test('a rejection is not cached and the ttl boundary reloads', async () => {
  let calls = 0;
  const cache = createCache({ now: () => 0, ttlMs: 10, load: async () => { calls += 1; if (calls === 1) throw new Error('x'); return 'ok'; } });
  await assert.rejects(cache.get('k'), { message: 'x' });
  assert.equal(await cache.get('k'), 'ok');
  assert.equal(calls, 2);
  let now = 0;
  let loads = 0;
  const timed = createCache({ now: () => now, ttlMs: 10, load: async () => { loads += 1; return loads; } });
  assert.equal(await timed.get('k'), 1);
  now = 10;
  assert.equal(await timed.get('k'), 2);
});
test('different keys do not share a flight', async () => {
  const flight = createFlight();
  const values = await Promise.all([flight.run('a', async (key) => key), flight.run('b', async (key) => key)]);
  assert.deepEqual(values, ['a', 'b']);
});
