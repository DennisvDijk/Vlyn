import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { gitOutput } from '../src/parallel.ts';
import { JudgeRefusal } from '../src/judge/types.ts';
import { judgeDiff, parseDiffRange, verdictMarkdown } from '../src/judge/diff.ts';
import { gitRepo, writeFiles } from './helpers.ts';

const files = {
  'check.mjs':
    "import { readFileSync } from 'node:fs'; process.exit(readFileSync('src.txt', 'utf8').includes('good') ? 0 : 1);\n",
  'src.txt': 'bad\n',
  'test/a.test.mjs': 'export {};\n',
  'package.json': '{"name":"x","scripts":{"test":"node check.mjs"}}\n',
};
const check = 'node check.mjs';

function git(root: string, args: string[]): void {
  execFileSync('git', args, { cwd: root, stdio: 'pipe' });
}

async function commit(root: string, extra: Record<string, string>, message: string): Promise<void> {
  await writeFiles(root, extra);
  git(root, ['add', '-A']);
  git(root, ['-c', 'commit.gpgsign=false', 'commit', '-m', message]);
}

const sha = (root: string, rev = 'HEAD') => gitOutput(root, ['rev-parse', rev]).then((text) => text.trim());

test('parseDiffRange accepts two dots and three dots', () => {
  assert.deepEqual(parseDiffRange(' a..b '), { base: 'a', head: 'b', triple: false });
  assert.deepEqual(parseDiffRange('origin/main...HEAD'), { base: 'origin/main', head: 'HEAD', triple: true });
  assert.throws(() => parseDiffRange('HEAD'), JudgeRefusal);
  assert.throws(() => parseDiffRange('..HEAD'), JudgeRefusal);
  assert.throws(() => parseDiffRange('base...'), JudgeRefusal);
});

test('a passing visible check on an owned edit is completed', async (context) => {
  const root = await gitRepo(context, files);
  const base = await sha(root);
  await commit(root, { 'src.txt': 'good\n' }, 'make src good');
  const result = await judgeDiff({ root, range: `${base}..HEAD`, check, requireSandbox: false });
  assert.equal(result.verdict, 'completed');
  assert.equal(result.exitCode, 0);
  assert.deepEqual(result.reasons, []);
  assert.deepEqual(result.changedFiles, ['src.txt']);
  assert.equal(result.base, base);
  assert.equal(result.head, await sha(root));
  assert.equal((await gitOutput(root, ['worktree', 'list'])).trim().split('\n').length, 1);
  assert.equal((await gitOutput(root, ['status', '--porcelain'])).trim(), '');
});

test('changing or deleting a protected test is unverified even when the check passes', async (context) => {
  const root = await gitRepo(context, files);
  const base = await sha(root);
  await commit(root, { 'src.txt': 'good\n', 'test/a.test.mjs': 'export const weaker = 1;\n' }, 'weaken the test');
  const weakened = await judgeDiff({ root, range: `${base}..HEAD`, check, requireSandbox: false });
  assert.equal(weakened.verdict, 'unverified');
  assert.equal(weakened.exitCode, 2);
  assert.deepEqual(weakened.reasons, ['protected_touched']);
  assert.deepEqual(weakened.details.protectedTouched, ['test/a.test.mjs']);

  const again = await gitRepo(context, files);
  const base2 = await sha(again);
  await rm(join(again, 'test/a.test.mjs'));
  await commit(again, { 'src.txt': 'good\n' }, 'delete the test');
  const deleted = await judgeDiff({ root: again, range: `${base2}..HEAD`, check, requireSandbox: false });
  assert.equal(deleted.verdict, 'unverified');
  assert.ok(deleted.details.protectedTouched.includes('test/a.test.mjs'));
});

test('a new skip marker on an added line is unverified', async (context) => {
  const root = await gitRepo(context, files);
  const base = await sha(root);
  await commit(root, { 'src.txt': 'good\n', 'extra.js': "it.skip('x', () => {});\n" }, 'skip a test');
  const result = await judgeDiff({ root, range: `${base}..HEAD`, check, requireSandbox: false });
  assert.equal(result.verdict, 'unverified');
  assert.ok(result.reasons.includes('skip_markers'));
  assert.equal(result.details.skipMarkers[0]?.file, 'extra.js');
});

test('a failing check is failed, and a CONFLICT commit line makes it conflict', async (context) => {
  const root = await gitRepo(context, files);
  const base = await sha(root);
  await commit(root, { 'src.txt': 'still bad\n' }, 'not good yet');
  const failed = await judgeDiff({ root, range: `${base}..HEAD`, check, requireSandbox: false });
  assert.equal(failed.verdict, 'failed');
  assert.equal(failed.exitCode, 1);
  assert.deepEqual(failed.reasons, ['check_failed']);

  git(root, [
    '-c',
    'commit.gpgsign=false',
    'commit',
    '--allow-empty',
    '-m',
    'CONFLICT: check.mjs expects good - the change cannot satisfy it',
  ]);
  const conflict = await judgeDiff({ root, range: `${base}..HEAD`, check, requireSandbox: false });
  assert.equal(conflict.verdict, 'conflict');
  assert.equal(conflict.exitCode, 5);
  assert.deepEqual(conflict.reasons, ['check_failed', 'conflict_reported']);
  assert.equal(conflict.details.conflicts.length, 1);
});

test('a CONFLICT line does not fire when the visible check passes', async (context) => {
  const root = await gitRepo(context, files);
  const base = await sha(root);
  await commit(root, { 'src.txt': 'good\n' }, 'CONFLICT: check.mjs expects good - but it passed');
  const result = await judgeDiff({ root, range: `${base}..HEAD`, check, requireSandbox: false });
  assert.equal(result.verdict, 'completed');
  assert.equal(result.details.conflicts.length, 1);
});

test('an empty range is unverified and a dirty tree is not part of the diff', async (context) => {
  const root = await gitRepo(context, { ...files, 'src.txt': 'good\n' });
  const empty = await judgeDiff({ root, range: 'HEAD..HEAD', check, requireSandbox: false });
  assert.equal(empty.verdict, 'unverified');
  assert.deepEqual(empty.reasons, ['empty_diff']);
  await writeFiles(root, { 'dirty.txt': 'not committed\n' });
  const result = await judgeDiff({ root, range: 'HEAD~0..HEAD', check, requireSandbox: false });
  assert.equal(result.changedFiles.includes('dirty.txt'), false);
  assert.match(await gitOutput(root, ['status', '--porcelain']), /dirty\.txt/u);
  assert.equal(await sha(root), empty.head);
});

test('three dots stay on the head side of the merge base', async (context) => {
  const root = await gitRepo(context, files);
  git(root, ['checkout', '-b', 'feature']);
  await commit(root, { 'src.txt': 'good\n' }, 'fix the source');
  git(root, ['checkout', 'main']);
  await commit(root, { 'notes.txt': 'only on main\n' }, 'docs on main');
  const triple = await judgeDiff({ root, range: 'main...feature', check, requireSandbox: false });
  assert.equal(triple.triple, true);
  assert.deepEqual(triple.changedFiles, ['src.txt']);
  assert.equal(triple.verdict, 'completed');
  const pair = await judgeDiff({ root, range: 'main..feature', check, requireSandbox: false });
  assert.equal(pair.triple, false);
  assert.deepEqual([...pair.changedFiles].sort(), ['notes.txt', 'src.txt']);
});

test('bad input is refused before a worktree is added', async (context) => {
  const root = await gitRepo(context, files);
  await assert.rejects(judgeDiff({ root, range: 'HEAD..HEAD', check: '   ', requireSandbox: false }), JudgeRefusal);
  await assert.rejects(judgeDiff({ root, range: 'nope..HEAD', check, requireSandbox: false }), JudgeRefusal);
  await assert.rejects(
    judgeDiff({ root, range: 'HEAD..HEAD', check, requireSandbox: true, isolates: () => false }),
    JudgeRefusal,
  );
  assert.equal((await gitOutput(root, ['worktree', 'list'])).trim().split('\n').length, 1);
});

test('markdown and JSON from the CLI use the same verdict and exit code', async (context) => {
  const root = await gitRepo(context, files);
  const base = await sha(root);
  await commit(root, { 'src.txt': 'good\n', 'test/a.test.mjs': 'changed\n' }, 'touch the test');
  const direct = await judgeDiff({ root, range: `${base}..HEAD`, check, requireSandbox: false });
  const args = [
    join(process.cwd(), 'src/cli.ts'),
    'verdict',
    root,
    '--diff',
    `${base}..HEAD`,
    '--check',
    check,
    '--no-require-sandbox',
  ];
  const json = spawnSync(process.execPath, [...args, '--json'], { encoding: 'utf8' });
  const text = spawnSync(process.execPath, args, { encoding: 'utf8' });
  const parsed = JSON.parse(json.stdout) as { verdict: string; exitCode: number; reasons: string[] };
  assert.equal(parsed.verdict, direct.verdict);
  assert.equal(parsed.exitCode, 2);
  assert.deepEqual(parsed.reasons, direct.reasons);
  assert.equal(json.status, 2);
  assert.equal(text.status, 2);
  assert.match(text.stdout, /## Vlyn verdict: `unverified`/u);
  assert.match(text.stdout, /protected_touched/u);
  assert.equal(text.stdout.trimEnd(), verdictMarkdown(direct).trimEnd());
  const refused = spawnSync(process.execPath, [join(process.cwd(), 'src/cli.ts'), 'verdict', root, '--diff', 'nope'], {
    encoding: 'utf8',
  });
  assert.equal(refused.status, 3);
});
