import test from 'node:test';
import assert from 'node:assert/strict';
import { foldText } from '../src/fold.js';
import { slugify } from '../src/slug.js';
test('only the given map folds a character', () => {
  assert.equal(foldText('aäé', { ä: 'ae' }), 'aae');
  assert.equal(slugify('Ä!', { map: { ä: 'ae' }, reserved: [], max: 20 }), 'ae');
});
test('reserved names take the next free suffix', () => {
  assert.equal(slugify('Admin', { map: {}, reserved: ['admin', 'admin-2'], max: 40 }), 'admin-3');
});
test('max cuts on a dash, and an empty fold throws', () => {
  assert.equal(slugify('hello-world-wide', { map: {}, reserved: [], max: 10 }), 'hello');
  assert.throws(() => slugify('---', { map: {}, reserved: [], max: 10 }), { message: 'empty' });
});
