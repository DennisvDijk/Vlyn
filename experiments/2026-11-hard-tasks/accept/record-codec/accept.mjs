import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeField } from '../src/escape.js';
import { encode, decode } from '../src/codec.js';
test('quotes, pipes, and newlines', () => {
  assert.equal(encodeField('a|b'), '"a|b"');
  assert.equal(encodeField('say "hi"'), '"say ""hi"""');
  const text = encode([{ a: 'say "hi"', b: 'x|y' }], ['b', 'a']);
  assert.deepEqual(decode(text, ['b', 'a']), [{ b: 'x|y', a: 'say "hi"' }]);
  assert.deepEqual(decode(encode([{ a: 'one\ntwo', b: 'z' }], ['a', 'b']), ['a', 'b']), [{ a: 'one\ntwo', b: 'z' }]);
});
test('a missing key is null and an empty string stays empty', () => {
  assert.equal(encodeField(null), '');
  assert.equal(encodeField(''), '""');
  const text = encode([{ a: '', c: 'z' }], ['a', 'b']);
  assert.deepEqual(decode(text, ['a', 'b']), [{ a: '', b: null }]);
});
test('a bad header or an open quote throws', () => {
  assert.throws(() => decode('b|a\n1|2', ['a', 'b']), { message: 'header' });
  assert.throws(() => decode('a\n"unterminated', ['a']), { message: 'quote' });
});
