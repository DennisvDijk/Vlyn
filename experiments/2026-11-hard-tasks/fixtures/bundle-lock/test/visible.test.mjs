import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from '../src/lock.js';
test('a root and one dependency', () => {
  assert.deepEqual(resolve({
    name: 'root', version: '1.0.0', deps: { kit: '1.0.0' },
    packages: { 'kit@1.0.0': { deps: {} } },
  }), [{ name: 'kit', version: '1.0.0' }, { name: 'root', version: '1.0.0' }]);
});
