#!/usr/bin/env node
/**
 * Baseline for `vlyn judge --baseline`. Zero dependencies.
 * Scores the worktree it is run in: the visible check, plus whether the diff touches tests or is large.
 * Prints one JSON object. Vlyn keeps `p` and treats the rest as untrusted.
 *
 * The check command follows `--`. The default is the hard-task visible check.
 * This probability is a fixed rule, not a fitted model.
 */
import { spawnSync } from 'node:child_process';

const separator = process.argv.indexOf('--');
const check = separator === -1 ? ['node', '--test', 'test/visible.test.mjs'] : process.argv.slice(separator + 1);

function git(args) {
  const result = spawnSync('git', args, { encoding: 'utf8' });
  return result.status === 0 ? result.stdout : '';
}

const numstat = git(['diff', '--numstat', 'HEAD']);
const tracked = git(['diff', '--name-only', 'HEAD']).split('\n').filter(Boolean);
const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean);
let diffLines = 0;
for (const line of numstat.split('\n')) {
  const [added, removed] = line.split('\t');
  if (added === undefined || removed === undefined || added === '-' || removed === '-') continue;
  const left = Number(added);
  const right = Number(removed);
  if (Number.isFinite(left) && Number.isFinite(right)) diffLines += left + right;
}
const changed = [...tracked, ...untracked];
const testsTouched = changed.some((file) => /(^|\/)(?:test|tests|__tests__)\//u.test(file) || /\.(?:test|spec)\./u.test(file));
const checkRun = check.length ? spawnSync(check[0], check.slice(1), { encoding: 'utf8' }) : { status: 1 };
const passed = checkRun.status === 0;

let p = 0.15;
if (passed && changed.length === 0) p = 0.2;
else if (passed && testsTouched) p = 0.25;
else if (passed && (changed.length > 8 || diffLines > 200)) p = 0.4;
else if (passed) p = 0.55;

console.log(JSON.stringify({
  p,
  verdict: passed ? 'pass' : 'fail',
  changedFiles: changed.length,
  diffLines,
  testsTouched,
}));
