import test from 'node:test';
import assert from 'node:assert/strict';
import { assign } from '../src/roster.js';
test('two people may overlap', () => {
  const ada = { id: 'a', person: 'ada', start: 0, end: 60 };
  const bea = { id: 'b', person: 'bea', start: 0, end: 60 };
  assert.deepEqual(assign([ada], bea).map((shift) => shift.id), ['a', 'b']);
});
