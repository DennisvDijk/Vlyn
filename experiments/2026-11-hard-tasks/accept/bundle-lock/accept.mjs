import test from 'node:test';
import assert from 'node:assert/strict';
import { walk } from '../src/graph.js';
import { resolve } from '../src/lock.js';
test('a diamond of one version is listed once and sorted', () => {
  const manifest = {
    name: 'root', version: '1', deps: { left: '1', right: '1' },
    packages: {
      'left@1': { deps: { base: '2' } },
      'right@1': { deps: { base: '2' } },
      'base@2': { deps: {} },
    },
  };
  assert.deepEqual(resolve(manifest), [
    { name: 'base', version: '2' },
    { name: 'left', version: '1' },
    { name: 'right', version: '1' },
    { name: 'root', version: '1' },
  ]);
  assert.equal(walk(manifest).filter((item) => item.name === 'base').length, 1);
});
test('two versions of one name conflict, and a hole is missing', () => {
  assert.throws(() => resolve({
    name: 'root', version: '1', deps: { a: '1', b: '1' },
    packages: { 'a@1': { deps: { c: '1' } }, 'b@1': { deps: { c: '2' } }, 'c@1': { deps: {} }, 'c@2': { deps: {} } },
  }), { message: 'conflict: c' });
  assert.throws(() => resolve({
    name: 'root', version: '1', deps: { z: '9' }, packages: {},
  }), { message: 'missing: z@9' });
});
