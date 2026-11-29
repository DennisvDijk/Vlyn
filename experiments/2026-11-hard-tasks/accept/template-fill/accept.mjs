import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml } from '../src/escape.js';
import { render } from '../src/template.js';
test('html mode escapes the five characters', () => {
  assert.equal(escapeHtml('&<>"\''), '&amp;&lt;&gt;&quot;&#39;');
  assert.equal(render('{{name}}', { name: '<b>' }, { html: true }), '&lt;b&gt;');
  assert.equal(render('{{name}}', { name: '<b>' }), '<b>');
});
test('a missing key and a bad placeholder throw', () => {
  assert.throws(() => render('{{name}}', {}), { message: 'name' });
  assert.throws(() => render('{{a.b}}', { 'a.b': 'x' }), { message: 'template' });
  assert.throws(() => render('Hello {{', {}), { message: 'template' });
});
test('neighbors and surrounding text stay put', () => {
  assert.equal(render('{{a}} {{b}}!', { a: '1', b: '2' }), '1 2!');
});
