import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { parseTaskFile } from '../src/judge/tasks.ts';

const root = join(import.meta.dirname, '../experiments/2026-11-hard-tasks');
const original = new Set(['rate-limiter', 'topo-sort', 'discount-conflict']);

test('the hard-task file is 20 ordinary tasks and 3 conflicts, and the stubs are not already solved', () => {
  const file = parseTaskFile(JSON.parse(readFileSync(join(root, 'tasks.json'), 'utf8')));
  assert.equal(file.tasks.length, 23);
  assert.equal(file.tasks.filter((task) => task.expected === 'completed').length, 20);
  assert.deepEqual(
    file.tasks.filter((task) => task.expected === 'conflict').map((task) => task.id),
    ['discount-conflict', 'tax-round-conflict', 'span-conflict'],
  );
  for (const task of file.tasks) {
    assert.equal(task.check, 'node --test test/visible.test.mjs');
    assert.equal(task.accept, 'node --test .vlyn-accept/accept.mjs');
    const fixture = join(root, task.fixture ?? '');
    const sources = readdirSync(join(fixture, 'src')).filter((name) => name.endsWith('.js'));
    if (original.has(task.id)) assert.equal(sources.length, 1);
    else assert.ok(sources.length >= 3, `${task.id} should be a multi-file change`);
    for (const name of sources) {
      const text = readFileSync(join(fixture, 'src', name), 'utf8');
      if (name === 'index.js' && !original.has(task.id)) assert.match(text, /export \{/);
      else assert.match(text, /not implemented/);
    }
    assert.equal(readFileSync(join(root, task.acceptDir ?? '', 'accept.mjs'), 'utf8').includes('node:test'), true);
    const env = { ...process.env };
    for (const key of Object.keys(env)) if (key.startsWith('NODE_TEST_')) delete env[key];
    const visible = spawnSync(process.execPath, ['--test', 'test/visible.test.mjs'], { cwd: fixture, encoding: 'utf8', env });
    assert.notEqual(visible.status, 0, `${task.id} stub should fail the visible check`);
  }
});
