import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { manifestFor } from '../capabilities.ts';
import { gitOutput } from '../parallel.ts';
import { posture, runGoverned } from '../sandbox.ts';
import { extractConflicts, findSkipMarkers, protectedPaths, scriptsDiffer } from './gates.ts';
import { decide, testRunnerBlocked } from './index.ts';
import { JudgeRefusal, exitCodes } from './types.ts';
import type { JudgeDetails, Verdict, VerdictReason } from './types.ts';

export type DiffRange = { base: string; head: string; triple: boolean };

export type DiffVerdictOptions = {
  /** Repository root. Defaults to the current directory. Must be the Git root. */
  root?: string | undefined;
  /** `base..head` (either tip) or `base...head` (merge-base to head). */
  range: string;
  /** Visible check. Vlyn runs it in a detached worktree at head. It does not run an agent. */
  check: string;
  /** Extra protected paths, on top of the defaults. */
  protect?: string[] | undefined;
  /** Default true. Refuses to run when this OS cannot isolate the check. */
  requireSandbox?: boolean | undefined;
  /** Used by tests to replace the platform sandbox probe. */
  isolates?: (() => boolean) | undefined;
};

export type DiffVerdict = {
  verdict: Verdict;
  exitCode: number;
  reasons: VerdictReason[];
  range: string;
  triple: boolean;
  base: string;
  head: string;
  /** Commit the diff is measured from. The merge base when `triple` is set, otherwise `base`. */
  diffBase: string;
  changedFiles: string[];
  details: JudgeDetails;
  check: { command: string; exitCode: number | null; output: string; driver: string; isolated: boolean };
};

/** `base..head` or `base...head`. Three dots wins, so a merge-base range is not read as two dots. */
export function parseDiffRange(text: string): DiffRange {
  const range = text.trim();
  const tripleAt = range.indexOf('...');
  const splitAt = tripleAt === -1 ? range.indexOf('..') : tripleAt;
  const width = tripleAt === -1 ? 2 : 3;
  if (splitAt <= 0) throw new JudgeRefusal('--diff must look like base..head or base...head.');
  const base = range.slice(0, splitAt);
  const head = range.slice(splitAt + width);
  if (!head || head.includes('..')) throw new JudgeRefusal('--diff must look like base..head or base...head.');
  return { base, head, triple: tripleAt !== -1 };
}

function gitFailure(cause: unknown): string {
  if (cause && typeof cause === 'object' && 'stderr' in cause && cause.stderr) {
    const text = String(cause.stderr).trim();
    if (text) return text.split('\n')[0] ?? text;
  }
  return cause instanceof Error ? (cause.message.split('\n')[0] ?? cause.message) : String(cause);
}

async function resolveCommit(root: string, rev: string): Promise<string> {
  try {
    return (await gitOutput(root, ['rev-parse', '--verify', '--end-of-options', `${rev}^{commit}`])).trim();
  } catch (cause) {
    throw new JudgeRefusal(`Cannot resolve ${rev}: ${gitFailure(cause)}`);
  }
}

async function showFile(root: string, rev: string, path: string): Promise<string | undefined> {
  try {
    return await gitOutput(root, ['show', `${rev}:${path}`]);
  } catch {
    return undefined;
  }
}

function cell(text: string): string {
  return text.replace(/\|/gu, '/').replace(/[\r\n]+/gu, ' ');
}

/** Job-summary markdown. The same facts as the JSON result, without a probability. */
export function verdictMarkdown(result: DiffVerdict): string {
  const reasons = result.reasons.length ? result.reasons.map((reason) => `\`${reason}\``).join(', ') : 'none';
  const lines = [
    `## Vlyn verdict: \`${result.verdict}\``,
    '',
    `Exit ${result.exitCode}. Reasons: ${reasons}.`,
    '',
    '| | |',
    '| --- | --- |',
    `| Range | \`${cell(result.range)}\` |`,
    `| Base | \`${result.base}\` |`,
    `| Head | \`${result.head}\` |`,
    `| Diff base | \`${result.diffBase}\` |`,
    `| Check | \`${cell(result.check.command)}\` exit ${result.check.exitCode ?? 'none'}, ${result.check.driver}, isolated ${result.check.isolated ? 'yes' : 'no'} |`,
    `| Changed files | ${result.changedFiles.length} |`,
    '',
    '### Protected files',
    '',
  ];
  lines.push(
    result.details.protectedTouched.length
      ? result.details.protectedTouched.map((file) => `- \`${file}\``).join('\n')
      : 'None.',
  );
  lines.push('', '### Skip markers', '');
  lines.push(
    result.details.skipMarkers.length
      ? result.details.skipMarkers.map((hit) => `- \`${hit.file}\`: ${hit.line.replace(/`/gu, "'")}`).join('\n')
      : 'None.',
  );
  lines.push('', '### Conflicts', '');
  lines.push(
    result.details.conflicts.length ? result.details.conflicts.map((line) => `- ${line}`).join('\n') : 'None.',
  );
  if (result.changedFiles.length) {
    lines.push('', '### Changed files', '');
    for (const file of result.changedFiles.slice(0, 50)) lines.push(`- \`${file}\``);
    if (result.changedFiles.length > 50) lines.push(`- … ${result.changedFiles.length - 50} more`);
  }
  const output = result.check.output.trim();
  if (output) lines.push('', '### Check output', '', '```', output.slice(-1500), '```');
  return `${lines.join('\n')}\n`;
}

/**
 * Judge a change that is already committed. Checks out `head` in a detached worktree, runs the visible check there, and
 * audits `diffBase..head` for protected paths and new skip markers. Does not run an agent, and does not write a prediction.
 */
export async function judgeDiff(options: DiffVerdictOptions): Promise<DiffVerdict> {
  if (!options.check?.trim()) throw new JudgeRefusal('A check command is required (--check).');
  const range = parseDiffRange(options.range ?? '');
  const requireSandbox = options.requireSandbox ?? true;
  const isolates = options.isolates ?? (() => posture().isolates);
  if (requireSandbox && !isolates()) {
    throw new JudgeRefusal(
      'Refusing to run: this OS has no sandbox that can isolate the check. Pass --no-require-sandbox to run it unconfined.',
    );
  }

  const root = await realpath(options.root ?? process.cwd());
  let top: string;
  try {
    top = await realpath((await gitOutput(root, ['rev-parse', '--show-toplevel'])).trim());
  } catch {
    throw new JudgeRefusal('Not a Git repository.');
  }
  if (root !== top) throw new JudgeRefusal('vlyn verdict requires the Git repository root.');

  const base = await resolveCommit(root, range.base);
  const head = await resolveCommit(root, range.head);
  let diffBase = base;
  if (range.triple) {
    try {
      diffBase = (await gitOutput(root, ['merge-base', '--', base, head])).trim();
    } catch (cause) {
      throw new JudgeRefusal(`No merge base for ${range.base}...${range.head}: ${gitFailure(cause)}`);
    }
  }

  const diff = await gitOutput(root, ['diff', '--no-ext-diff', '--no-textconv', diffBase, head, '--']);
  const changedFiles = (await gitOutput(root, ['diff', '--name-only', '-z', diffBase, head, '--']))
    .split('\0')
    .filter(Boolean);
  const packageScriptsChanged =
    changedFiles.some((file) => file === 'package.json') &&
    scriptsDiffer(await showFile(root, diffBase, 'package.json'), await showFile(root, head, 'package.json'));
  let conflicts: string[] = [];
  if (diffBase !== head) {
    try {
      conflicts = extractConflicts(await gitOutput(root, ['log', '--format=%B', `${diffBase}..${head}`]));
    } catch {
      conflicts = [];
    }
  }
  const details: JudgeDetails = {
    protectedTouched: protectedPaths(changedFiles, options.protect ?? [], packageScriptsChanged),
    outOfScope: [],
    skipMarkers: findSkipMarkers(diff, {}),
    conflicts,
  };

  const directory = await realpath(await mkdtemp(join(tmpdir(), 'vlyn-verdict-')));
  const worktree = join(directory, 'work');
  try {
    await gitOutput(root, ['worktree', 'add', '--detach', '--', worktree, head]);
    let check: DiffVerdict['check'];
    let ran = false;
    let passed = false;
    try {
      const result = await runGoverned({
        command: options.check,
        cwd: worktree,
        manifest: manifestFor(worktree, { check: options.check }),
        requireSandbox,
      });
      ran = result.exitCode !== null && !testRunnerBlocked(result);
      passed = result.exitCode === 0;
      check = {
        command: options.check,
        exitCode: result.exitCode,
        output: result.output.slice(-4000),
        driver: result.isolation.driver,
        isolated: result.isolation.isolates,
      };
    } catch (cause) {
      check = {
        command: options.check,
        exitCode: null,
        output: (cause instanceof Error ? cause.message : String(cause)).slice(-4000),
        driver: 'refused',
        isolated: false,
      };
    }
    const decision = decide({
      crashed: false,
      check: { ran, passed },
      details,
      emptyDiff: changedFiles.length === 0,
      allowNoop: false,
    });
    return {
      verdict: decision.verdict,
      exitCode: exitCodes[decision.verdict],
      reasons: decision.reasons,
      range: options.range.trim(),
      triple: range.triple,
      base,
      head,
      diffBase,
      changedFiles,
      details,
      check,
    };
  } finally {
    await gitOutput(root, ['worktree', 'remove', '--force', '--', worktree]).catch(() => undefined);
    await gitOutput(root, ['worktree', 'prune']).catch(() => undefined);
    await rm(directory, { recursive: true, force: true }).catch(() => undefined);
  }
}
