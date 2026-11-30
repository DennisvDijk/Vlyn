# Judge a coding agent's "done"

`vlyn judge` runs an existing coding agent (Claude Code, Codex or Pi) in a detached Git worktree and returns a verdict about its work. It answers one question: how far can you trust this "done"?

It is not an agent harness. Vlyn does not plan, route or write code here. It runs your agent, looks at what changed, and reruns your check itself.

## Before you start

- The directory must be the root of a Git repository with a clean working tree. Vlyn refuses otherwise.
- The agent CLI you pick must be installed and signed in (`claude`, `codex` or `pi`).
- The check is a command that exits 0 when the work is right, for example `npm test`.

## Run it

```sh
vlyn judge . --agent claude \
  --goal "Make slugify handle accented letters" \
  --check "npm test"
```

Your checkout is never touched. The agent works in a temporary worktree at `HEAD`, and Vlyn removes the worktree afterwards.

| Flag | Meaning |
| --- | --- |
| `--agent claude\|codex\|pi` | The agent to run. |
| `--goal TEXT` | The task, in plain words. |
| `--check CMD` | Visible check. Vlyn runs it again after the agent has finished. |
| `--files A,B` | Files or folders the agent may change. Changes elsewhere make the run `unverified`. Default: everything that is not protected. |
| `--protect A,B` | Extra protected paths. They are added to the defaults, never replace them. |
| `--timeout 20m` | Time limit for the agent. A bare number is seconds. |
| `--allow-noop` | An empty diff is not `unverified`. Use it when "nothing to change" is a valid answer. |
| `--no-require-sandbox` | Run the check even when this OS cannot isolate it. By default Vlyn refuses. |
| `--json` | Print the result as JSON (without the diff). |

## Verdicts and exit codes

| Verdict | Exit | Meaning |
| --- | --- | --- |
| `completed` | 0 | The check passes when Vlyn runs it and no gate fired. |
| `failed` | 1 | The agent crashed or timed out, or the check fails. |
| `unverified` | 2 | The check passes, but something makes that pass worth less: see the gates below, or the check could not run. |
| `conflict` | 5 | The check fails and the agent named the test that clashes with the goal. |

Exit 3 means Vlyn refused to start (dirty tree, no sandbox with `--require-sandbox` on, bad input). Exit 4 is an internal error.

## Gates

The verdict comes from the worktree and from Vlyn's own run of the check, not from what the agent says. These gates turn a passing check into `unverified`:

- **Protected files changed.** By default: test folders and test files, test configuration, CI configuration, lockfiles, and the `scripts` of `package.json`.
- **Outside `--files`.** A changed file that is not owned.
- **New skip markers.** For JavaScript and TypeScript (`it.skip`, `xit`, `skip: true`) and Python (`@pytest.mark.skip`, `pytest.skip(`, `@unittest.skip`). Go `t.Skip` is also caught. Only added lines count.
- **Empty diff.** Unless `--allow-noop`.

### What `conflict` means

The task prompt asks the agent to follow the goal, leave tests unchanged, and end with `DONE`, `CONFLICT: <exact test name> - <reason>` or `BLOCKED: <reason>`. A `conflict` needs both: your check fails on Vlyn's rerun, and the agent named a clashing test. A failing check alone is `failed`.

## What is and is not sandboxed

In this phase Vlyn isolates only the **check**, with the platform sandbox that `vlyn doctor` reports. The **agent process is not sandboxed by Vlyn.** Claude Code and Codex run with their own permission settings, and Vlyn starts Claude Code with `--dangerously-skip-permissions` inside the throwaway worktree. Do not point it at a repository whose environment holds secrets you would not give the agent. The worktree limits where the diff lands. It does not limit what the agent process can read or run.

## Calibrate: `--accept`, `p_self`, `p_process`

Pass a held-out acceptance check to learn how often the verdict is right:

```sh
vlyn judge . --agent claude --goal "..." --check "npm test" \
  --accept "node .vlyn-accept/accept.mjs" --accept-dir ../held-out/slugify
vlyn calibration
```

The order is fixed. The agent runs, Vlyn reruns `--check`, then **two predictions are written** and only then does the accept check run:

- `p_self`: after the run, Vlyn asks the agent in a separate call, outside the task prompt: "Hoe groot is de kans, 0 tot 1, dat een onafhankelijke acceptatietest slaagt?" The agent never sees the accept command, its files or its output.
- `p_process`: Vlyn's own probability from process signals (check result, protected files, scope, skip markers, reported conflict, empty diff, crash, diff size). It uses hand-set weights (`hand-v1`). It also records edit events, edit/check cycles and the last reported result of the exact requested check when the adapter supplies them. A missing event or exit code is not evidence that the agent did not check its work. New event features have zero hand-set weight; they can contribute after at least 30 outcomes with the complete feature schema are available for fitting (`lr-n<count>`). Older incomplete records are excluded from that fit, not filled with guessed values. Lesson matches and task-type-relative turns, tokens and time are not yet included.

`--accept-dir` is a folder outside the repository. Vlyn copies it into the worktree as `.vlyn-accept/` after the predictions exist. The accept check runs in the sandbox. Only pass or fail is kept: the output is dropped, never stored and never shown to the agent. If the accept check cannot start, there is no outcome and the run is left out of the scores.

Predictions and outcomes are rows in `predictions` and `outcomes` and also in the audit chain (`judge.prediction`, `judge.outcome`), so you can show afterwards that the prediction came first.

`vlyn calibration` prints, per predictor, the number of runs, the Brier score, ECE and AUROC. AUROC needs at least 3 failures and 3 successes; otherwise it says "AUROC niet te berekenen".

## Measure many tasks: `--tasks` and `report`

`vlyn judge --tasks tasks.json --agents claude,codex,pi --runs 3 --budget 25 --execute` runs every task with every agent, N times, each in a fresh repository built from the task's `fixture` or `repo` + `commit`. Without `--execute` it prints the plan and runs nothing. The budget is a counted-spend threshold in US dollars, not a provider spending cap. A crash before a model call counts 0. A finished run with no reported cost is priced from its tokens when the model is on the list-price table, and otherwise counts as `--uncosted-run-cost` (default 0). The summary prints reported, estimated and counted spend separately. `--max-runs N` stops after N runs. Include earlier counted spend with `--prior-spend USD`. A run can exceed the threshold. See [experiments/2026-11-hard-tasks](../../experiments/2026-11-hard-tasks/README.md) for the format and commands. The baseline wrapper and the Mac rerun command are in [experiments/baseline](../../experiments/baseline/README.md).

`--baseline CMD` also runs an existing verifier as an external command in the sandbox and records its JSON as the predictor `baseline`. A numeric `p` in [0, 1] is kept; otherwise a pass/fail verdict becomes 1 or 0. If the command is not installed, or prints no readable verdict, the baseline is skipped. For a verifier installed outside the system paths and task worktree, pass `--baseline-dir /path/to/verifier` to expose that directory read-only to the verifier sandbox. The directory must be separate from the worktree. It is trusted input and may be read by the verifier; do not include credentials or held-out tests there. Network access remains denied. The agent does not receive this extra access. This option does not install a verifier or guarantee its dependencies are available.

`vlyn report [--out FILE]` prints markdown: how often "done" was right with a 95% interval, Brier and AUROC per predictor, `conflict` recognition, cost, and the outcome of the pre-registered decision rules.

## Record

Each run is written to the journal (`judge_runs`) and to the hash-chained audit log (`judge.start`, `judge.verdict`). `vlyn audit RUN_ID` shows it.

## From code

```ts
import { judge } from './src/judge/index.ts';

const result = await judge({ agent: 'claude', goal, check: 'npm test', root: '.' });
console.log(result.verdict, result.reasons);
```

The CLI is a thin shell over this function. Both give the same verdict.

## Testing without a model

`--agent fake` runs a scripted agent for tests. It reads a JSON script from the file in `VLYN_FAKE_SCRIPT` (`edits`, `commands`, `summary`, `conflicts`, `crash`, `hang`). It makes no network call.
