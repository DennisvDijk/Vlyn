import test from 'node:test';
import assert from 'node:assert/strict';
import { isEmail } from '../src/email.js';
import { validate } from '../src/validate.js';
const schema = [
  { name: 'name', type: 'string', required: true, min: 2 },
  { name: 'age', type: 'int', required: true, min: 0 },
  { name: 'mail', type: 'email', required: true },
];
test('email is the strict pattern', () => {
  assert.equal(isEmail('a@b.c'), true);
  assert.equal(isEmail('a@b'), false);
  assert.equal(isEmail('a@@b.c'), false);
  assert.equal(isEmail('a@b.c d'), false);
});
test('every field is reported, sorted, and a numeric string is not an int', () => {
  assert.deepEqual(validate(schema, { name: 'A', age: '3', mail: 'nope', extra: 1 }), {
    ok: false,
    errors: [
      { field: 'age', code: 'type' },
      { field: 'mail', code: 'format' },
      { field: 'name', code: 'min' },
    ],
  });
});
test('an optional blank is fine and bounds are inclusive', () => {
  assert.deepEqual(validate([{ name: 'nick', type: 'string', required: false, max: 2 }], {}), { ok: true, errors: [] });
  assert.deepEqual(validate([{ name: 'age', type: 'int', required: true, min: 1, max: 1 }], { age: 1 }), { ok: true, errors: [] });
});
