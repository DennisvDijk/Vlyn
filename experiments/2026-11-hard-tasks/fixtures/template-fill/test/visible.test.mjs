import test from 'node:test';
import assert from 'node:assert/strict';
import { render } from '../src/template.js';
test('one placeholder', () => {
  assert.equal(render('Hello {{name}}', { name: 'Ada' }), 'Hello Ada');
});
