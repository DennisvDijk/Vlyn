import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode } from '../src/codec.js';
test('two plain columns round-trip', () => {
  const text = encode([{ a: 'x', b: 'y' }], ['a', 'b']);
  assert.equal(text, 'a|b\nx|y');
  assert.deepEqual(decode(text, ['a', 'b']), [{ a: 'x', b: 'y' }]);
});
