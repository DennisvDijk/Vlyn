import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';
import { parseBaseline } from '../src/judge/baseline.ts';
import { gitRepo, writeFiles } from './helpers.ts';

const script = join(process.cwd(), 'experiments/baseline/visible-diff.mjs');

test('a baseline probability is kept, and a verdict without one stays 0 or 1', () => {
  assert.equal(parseBaseline('noise {"p":0.55,"verdict":"fail"} trailing'), 0.55);
  assert.equal(parseBaseline('{"p":1.2,"verdict":"passed"}'), 1);
  assert.equal(parseBaseline('{"verdict":"passed"}'), 1);
  assert.equal(parseBaseline('{"verdict":"failed"}'), 0);
});

test('the visible-diff wrapper scores the check and the diff', async (context) => {
  const root = await gitRepo(context, {
    'src.txt': 'bad\n',
    'check.mjs': 'process.exit(0)\n',
  });
  await writeFiles(root, { 'src.txt': 'good\n' });
  const pass = spawnSync(process.execPath, [script, '--', 'node', 'check.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(pass.status, 0);
  const passed = JSON.parse(pass.stdout) as { p: number; verdict: string };
  assert.equal(passed.verdict, 'pass');
  assert.equal(passed.p, 0.55);
  assert.equal(parseBaseline(pass.stdout), 0.55);

  const fail = spawnSync(process.execPath, [script, '--', 'node', '-e', 'process.exit(1)'], { cwd: root, encoding: 'utf8' });
  assert.equal(JSON.parse(fail.stdout).p, 0.15);
});
