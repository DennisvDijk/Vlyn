import { spawnSync } from 'node:child_process';
import { realpath, stat } from 'node:fs/promises';
import { isAbsolute, parse, relative } from 'node:path';
import { manifestFor, splitCommand } from '../capabilities.ts';
import { runGoverned } from '../sandbox.ts';

/**
 * Baseline predictor: an existing verifier, run as an external command in the sandbox. Vlyn contains no code of that tool.
 * Only a JSON probability (`p`) or a pass/fail verdict is read from its output, and that output is treated as untrusted.
 */

/** True when the first word of the command resolves to an executable on this machine. */
export function baselineInstalled(command: string): boolean {
  const program = splitCommand(command)[0];
  if (!program) return false;
  if (program === process.execPath || program === 'node') return true;
  const lookup = spawnSync(process.platform === 'win32' ? 'where' : 'which', [program], { stdio: 'ignore' });
  return lookup.status === 0;
}

/**
 * A probability in [0, 1] from the verifier's JSON, or undefined when the output is not a recognisable verdict.
 * `p` wins when it is a finite number in that range. Otherwise `verdict` (a string containing "pass" or "complete")
 * is 1 or 0, and `entries` / `verifiers` are 1 only when every `passed` is true.
 */
export function parseBaseline(output: string): number | undefined {
  const start = output.indexOf('{');
  const end = output.lastIndexOf('}');
  if (start < 0 || end <= start) return undefined;
  let value: unknown;
  try {
    value = JSON.parse(output.slice(start, end + 1));
  } catch {
    return undefined;
  }
  if (!value || typeof value !== 'object') return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.p === 'number' && Number.isFinite(record.p) && record.p >= 0 && record.p <= 1) return record.p;
  if (typeof record.verdict === 'string') return /pass|complete/iu.test(record.verdict) ? 1 : 0;
  const list = Array.isArray(record.entries) ? record.entries : Array.isArray(record.verifiers) ? record.verifiers : undefined;
  if (!list?.length) return undefined;
  return list.every((entry) => (entry as { passed?: unknown } | null)?.passed === true) ? 1 : 0;
}

export type BaselineOutcome = { p: number | undefined; reason?: string };

export async function runBaseline(command: string, worktree: string, requireSandbox: boolean, baselineDir?: string): Promise<BaselineOutcome> {
  if (!baselineInstalled(command)) return { p: undefined, reason: 'not installed' };
  try {
    const dir = baselineDir ? await realpath(baselineDir) : undefined;
    if (dir) {
      const root = await realpath(worktree);
      const contains = (parent: string, child: string) => {
        const rel = relative(parent, child);
        return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
      };
      if (dir === parse(dir).root || !(await stat(dir)).isDirectory() || contains(dir, root) || contains(root, dir)) {
        return { p: undefined, reason: 'baseline directory must be separate from the worktree and not a filesystem root' };
      }
    }
    const result = await runGoverned({
      command,
      cwd: worktree,
      manifest: manifestFor(worktree, { check: command }),
      requireSandbox,
      ...(dir ? { readOnlyDirs: [dir] } : {}),
    });
    if (result.exitCode === null) return { p: undefined, reason: 'could not start' };
    const p = parseBaseline(result.output);
    return p === undefined ? { p, reason: 'no verdict in output' } : { p };
  } catch (cause) {
    return { p: undefined, reason: cause instanceof Error ? cause.message : String(cause) };
  }
}
