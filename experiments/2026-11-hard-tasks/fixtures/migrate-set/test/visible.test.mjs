import test from 'node:test';
import assert from 'node:assert/strict';
import { checksum } from '../src/checksum.js';
import { migrate } from '../src/migrate.js';
test('two steps run in order', () => {
  const steps = [
    { id: 'a', checksum: checksum('a'), up: (value) => value + 1 },
    { id: 'b', checksum: checksum('b'), up: (value) => value + 10 },
  ];
  assert.deepEqual(migrate({ applied: [], value: 0 }, steps).value, 11);
});
