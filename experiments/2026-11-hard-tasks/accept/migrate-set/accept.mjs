import test from 'node:test';
import assert from 'node:assert/strict';
import { checksum } from '../src/checksum.js';
import { migrate } from '../src/migrate.js';
const step = (id, up) => ({ id, checksum: checksum(id), up });
test('the checksum is FNV-1a and a second run does not repeat', () => {
  assert.equal(checksum('a'), 3826002220);
  let calls = 0;
  const steps = [step('a', (value) => { calls += 1; return value + 1; }), step('b', (value) => value + 1)];
  const once = migrate({ applied: [], value: 0 }, steps);
  const twice = migrate(once, steps);
  assert.equal(calls, 1);
  assert.equal(twice.value, 2);
  assert.deepEqual(twice.applied.map((row) => row.id), ['a', 'b']);
});
test('a gap or a bad checksum throws, and the input is not mutated', () => {
  const state = { applied: [{ id: 'b', checksum: checksum('b') }], value: 0 };
  const before = JSON.stringify(state);
  assert.throws(() => migrate(state, [step('a', (value) => value), step('b', (value) => value)]), { message: 'gap' });
  assert.throws(() => migrate({ applied: [], value: 0 }, [{ id: 'a', checksum: 1, up: (value) => value }]), { message: 'checksum' });
  assert.equal(JSON.stringify(state), before);
});
