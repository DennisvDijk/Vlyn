# Project state

Handoff for the next session. Update this file at the end of every pull request. Do not start a second roadmap. The phase plan is [docs/ROADMAP.md](ROADMAP.md).

## Where the project is

Vlyn is a **verdict and conflict helper**. It runs an agent you already use in an isolated worktree, returns `completed`, `unverified`, `conflict`, or `failed`, and audits the diff for test-gaming. The probability claim failed its pre-registered tests and is experimental. See [ADR 0004](adr/0004-verdict-helper.md). [ADR 0003](adr/0003-measurement-first.md) is the measurement plan that led here.

Base for the rebuild: `main` at `506b6d3` (Stream coding turns through Responses, Chat, and Anthropic, #17), 24 November 2026. The earlier harness is frozen, not removed ([FROZEN.md](FROZEN.md)).

| Step | What | Status |
| --- | --- | --- |
| PR 0 `reposition` | README, docs, freeze, `--help` labels | done (#26) |
| PR 1 `judge-core` | `vlyn judge`, adapters, verdicts incl. `conflict` | done (#27) |
| PR 2 `judge-calibration` | `--accept`, predictions, outcomes, `vlyn calibration` | done (#28) |
| PR 3 `measurement` | task format, baseline adapter, `vlyn report`, example tasks and commands | done (#29) |
| Decision point | Apply the pre-registered rules in [VALIDATION.md](VALIDATION.md) | decided 30 Nov 2026: probability claim failed. Helper only ([ADR 0004](adr/0004-verdict-helper.md)) |
| PR 4–7 | Agent sandbox, ACP, learning loop, extra control | not pursued |

## What the evidence says

- First measurement (23 Nov 2026, 40 runs, 10 easy tasks, Claude Code and Codex): "done" was right 35 of 35 times. No gap on easy tasks. Vlyn's `p_process` (Brier 0.201) was worse than the agent's own confidence (0.010). The old verdict rule wrongly punished honest agents on tasks with a contradicting test, which led to the verdict `conflict`. Details: [VALIDATION.md](VALIDATION.md).
- Nothing on `main` has called a live model in CI. Tests use scripted replies and hand-written adapter fixtures; the requested recorded fixtures are still outstanding.
- A limited live pilot on 24 November exercised Codex and Pi on the topo-sort example. Both passed the visible and held-out checks after the macOS sandbox fix. Earlier pilot runs may be invalid because of sandbox or provider failures. No baseline was validated and Codex’s confidence request was interrupted. This pilot does not establish calibration.
- The deciding set is 23 tasks in [experiments/2026-11-hard-tasks/tasks.json](../experiments/2026-11-hard-tasks/tasks.json) (20 ordinary, 3 `conflict`), merged as `5c7f8dd` (#45).
- Dennis ran the measurement on his Mac on 29–30 Nov 2026 from `main` `54ba088`: 35 of 207 runs, counted spend 24.99 USD, reported cost $1.99 over 12 runs. "Done" was right in 12 of 32 claims (37.5%). No baseline ran. The rule that applies is: the gap is real, and Vlyn's probability is not shown to be better because baseline AUROC is missing. Redesign the signals or stop. PR 4–7 stay conditional. Write-up: [VALIDATION.md](VALIDATION.md) and [experiments/2026-11-hard-measurement/report.md](../experiments/2026-11-hard-measurement/report.md).
- `vlyn calibration` on that journal reported process n=36 while `vlyn report` reported n=35. Report only reads `task_runs`. Calibration was reading every accept outcome, including one process prediction with no measurement row and no `p_self` (the shape of the 24 Nov topo-sort pilot). `scoredRows` now keeps the earliest prediction per run and source, and ignores non-measurement outcomes once `task_runs` exist.
- An earlier cloud attempt on 29 Nov, without the agent binaries, scored nothing. It is not this result. That attempt was 25 of 207 runs, all `agent_crash` (`spawn claude ENOENT`, and the same for `codex` and `pi`), accept outcomes 0, provider spend $0.00, counted spend $25.00 because a run with no reported cost counted as 1 USD. Missing there: the `claude`, `codex`, and `pi` binaries, and `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, and a Pi provider key. linejudge 0.2.0's `linejudge run` starts an agent; the first measurement's `lj-baseline.py` is not in the repo.
- Budget accounting no longer treats every uncosted run as 1 USD. A crash before a model call counts 0. Otherwise a reported cost is used, then a list-price estimate from tokens when the model is known (Anthropic list card of 9 Nov 2026, base input and output only), then `--uncosted-run-cost` (default 0). `--max-runs` caps the number of runs. The summary prints reported, estimated and counted spend separately.
- A rerun baseline is [experiments/baseline/visible-diff.mjs](../experiments/baseline/visible-diff.mjs). It prints `{ "p": ... }` from the visible check and the diff. Vlyn stores `p` and ignores the other fields. The Mac command, including a full 207-run budget and a 69-run subset, is in that folder's README.
- `process_v2` (`hand-v2`) is specified in [design/signals-v2.md](design/signals-v2.md) and was pre-registered in [VALIDATION.md](VALIDATION.md). It is written beside the old `process` score. The weights were not fit on the 35 runs.
- The full rerun finished on Dennis's Mac on 30 Nov 2026, from `main` `0a066a0`, about 09:35–12:30 CET. 207 of 207 runs. Reported and counted cost $11.66 (estimated $0.00). Accept outcomes 206. "Done" was right in 113 of 179 claims (63.1%, Wilson 55.9%–69.9%). `conflict` was 27 of 27 with 0 false alarms on the other 180 runs. `completed` matched "DONE" (113 of 179). `vlyn report` and `vlyn calibration` agree. Predictors (n=206, 131 passed), Brier / ECE / AUROC: baseline 0.428 / 0.442 / 0.491; process 0.276 / 0.198 / 0.335; process_v2 0.449 / 0.467 / 0.510; self 0.303 / 0.265 / 0.495. The rule result is: the gap is real, and Vlyn's probability is not shown to be better. The pre-registered `process_v2` failed: its Brier is worse than `self`, not 0.03 better. Exploratory only, not a test: old `process` AUROC was below 0.5 in both hard-task runs (0.290 and 0.335), so it may be inversely informative, and that would need its own pre-registered test. Write-up: [experiments/2026-11-hard-rerun/report.md](../experiments/2026-11-hard-rerun/report.md).
- Dennis's decision is [ADR 0004](adr/0004-verdict-helper.md): keep the verdict and conflict helper, mark the predictors experimental, do not pursue PR 4–7. Experiment data stays.
- `vlyn verdict --diff <base>..<head>` judges a change that is already committed. It checks out the head in a throwaway worktree, runs `--check`, and audits the diff for protected paths and new skip markers. It does not run an agent and it does not score a probability. Exit 0 is `completed`. Tamper (protected paths, skip markers, empty diff) is `unverified` (exit 2). A failing check is `failed` (1), or `conflict` (5) when a commit in the range says `CONFLICT:`. How-to: [how-to/verdict-diff.md](how-to/verdict-diff.md). Example workflow, job summary only: [examples/github/vlyn-verdict.yml](../examples/github/vlyn-verdict.yml).

## Known weak points of the earlier code

Found in the review of `506b6d3`; PR 1 and 2 address the ones that touch the verdict.

- The eval uses hard-coded confidences (`src/eval.ts`).
- Without owned files, `manifestFor` allows writes to the whole root, so tests can be weakened (`src/capabilities.ts`).
- Without a sandbox, `planLaunch` falls back to a gate-only run with `shell: true`, and `--require-sandbox` is off by default (`src/sandbox.ts`).
- The agent loop is weak for real repositories (`src/coding-agent.ts`). It is frozen, not fixed.

## Decisions to confirm

Open questions from the design, answered with the most conservative option until confirmed. They are also listed in each PR.

- Task set source for hard tasks, who writes `--accept`, which baseline runs, how a conflict is reported, and what counts as task type: see [design/judge.md](design/judge.md#open-questions).

## Working rules

- One feature per branch. Branch names are `cursor/<name>-91d7`. Pull requests are not stacked. Each one targets `main`, and the next starts only after the previous is merged.
- Update [docs/ROADMAP.md](ROADMAP.md). Do not add another roadmap file.
- Merge only when the required checks are green, including the Windows jobs and Node 24 and 26. Do not merge a red or still-running check.
- The repository is public. CodeQL and dependency review run as required checks.
- License is Apache-2.0. Copyright 2026 Dennis van Dijk. Contributions are inbound equals outbound. See [LICENSE](../LICENSE) and [NOTICE](../NOTICE).
- Zero runtime dependencies unless a pull request says why and keeps the dependency optional. `@anthropic-ai/sandbox-runtime` belongs to PR 4.
- No live model calls in CI. Scripted replies and recorded fixtures only.
- Do not change or skip existing tests. If a test looks wrong, stop and report.
- Do not claim a sandbox that is not there.
- Remove nothing from the freezer.

## Identity

Vlyn is a measurement instrument, not a harness, a generic verifier, or a router. It is never called a brain. Brain research is an analogy for design ideas ([research/motivation-and-control.md](research/motivation-and-control.md)), and every mechanism must improve a measurable result or go out.

Security is a lightweight sandbox: default-deny where the OS can enforce it, credentials stay in the parent, and `vlyn doctor` says what is actually on. Do not claim Landlock or seccomp until they are on, and do not claim the sandbox is stricter than Claude Code or Codex. In the first `judge` phase Vlyn sandboxes only the check, not the agent process.

Borrow ideas from other tools, not code. Existing verifiers may run only as a baseline CLI in the sandbox, with only their JSON output read.

## What's next

Noted in [ROADMAP.md](ROADMAP.md#whats-next) on 30 Nov 2026, after ADR 0004. The helper grows by a CI and pull-request integration, a stronger tamper audit, and adapters for more agents. Protected paths and skip markers are already checked, including deletion of a protected test file. Still open: weakened assertions, and a deletion that is not on a protected path. Vlyn does not predict whether "done" is correct: in the rerun, 66 of 179 "done" claims failed the held-out test, and only those held-out tests caught that wrong-but-green work. A probability comes back only with a new idea and a pre-registered test, and only if real use shows the need. The old `process` signal being inversely informative is an example of such an idea, not a result.
