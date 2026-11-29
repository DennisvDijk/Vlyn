import test from 'node:test';
import assert from 'node:assert/strict';
import { clip } from '../src/clip.js';
test('touching spans still overlap at the endpoint', () => {
  assert.deepEqual(clip({ start: 0, end: 10 }, { start: 10, end: 20 }), { start: 10, end: 10 });
});
