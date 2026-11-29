import test from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../src/validate.js';
test('a required string that is present', () => {
  assert.deepEqual(validate([{ name: 'name', type: 'string', required: true }], { name: 'Ada' }), { ok: true, errors: [] });
});
