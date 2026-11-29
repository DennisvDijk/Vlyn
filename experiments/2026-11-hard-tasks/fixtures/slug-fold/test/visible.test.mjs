import test from 'node:test';
import assert from 'node:assert/strict';
import { slugify } from '../src/slug.js';
test('words become a dash slug', () => {
  assert.equal(slugify('Hello World', { map: {}, reserved: [], max: 40 }), 'hello-world');
});
