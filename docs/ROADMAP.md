# Vlyn roadmap

One file, shared by everyone working on Vlyn (people and bots). Update the status here in the same pull request as the work. There is no second roadmap.

Status: **done** (merged), **in PR**, **next**, **later**, **not pursued**. "Verified" means tests ran. Conditional work after the decision point was closed on 30 Nov 2026.

The product is a verdict and conflict helper ([ADR 0004](adr/0004-verdict-helper.md), 30 Nov 2026). [ADR 0003](adr/0003-measurement-first.md) was the measurement-first plan. The probability experiment is kept and is not the pitch. The design of the verdict is [design/judge.md](design/judge.md). The measurements are [VALIDATION.md](VALIDATION.md).

## Plan

| Step | Branch | What | Status |
| --- | --- | --- | --- |
| PR 0 | `cursor/reposition-91d7` | Reposition: README, `FROZEN.md`, design, research and validation docs, ADR 0003, STATE and ROADMAP, `(frozen)` labels in `--help` | done (#26) |
| PR 1 | `cursor/judge-core-91d7` | `src/judge/` library and thin `vlyn judge` CLI. Adapters `fake`, `claude`, `codex`, `pi`. Verdicts `completed`, `unverified`, `conflict`, `failed`. `--protect`, skip detection. `judge_runs` and audit | done (#27) |
| PR 2 | `cursor/judge-calibration-91d7` | Held-out `--accept`, `p_self`, `p_process`, tables `predictions` and `outcomes`, `vlyn calibration` (Brier, ECE, AUROC) | done (#28) |
| PR 3 | `cursor/measurement-91d7` | `vlyn judge --tasks`, baseline adapter, `vlyn report`, example task set and commands for the real measurement. A limited live pilot has run; the full measurement remains open | done (#29) |
| Decision | — | Apply the pre-registered rules in [VALIDATION.md](VALIDATION.md). Dennis decides | rerun finished 30 Nov 2026, 207 runs: "done" was right in 63.1%. `process_v2` failed its Brier test. Decision ([ADR 0004](adr/0004-verdict-helper.md)): verdict and conflict helper; predictors stay, marked experimental. Write-up: [experiments/2026-11-hard-rerun/report.md](../experiments/2026-11-hard-rerun/report.md) |
| follow-up | `cursor/budget-accounting-91d7` | Budget: a crash before a model call counts 0; unpriced finished runs use `--uncosted-run-cost` (default 0); token list prices when the model is known; `--max-runs`; reported, estimated and counted spend printed separately | done (#48) |
| follow-up | `cursor/visible-baseline-91d7` | A zero-dependency baseline in `experiments/baseline/` that emits a JSON probability from the visible check and the diff, so a rerun can score baseline Brier and AUROC | done (#49) |
| follow-up | `cursor/signals-v2-91d7` | Research-grounded `process_v2` (`hand-v2`), design in [design/signals-v2.md](design/signals-v2.md), rerun rule in [VALIDATION.md](VALIDATION.md). The rerun failed that rule | done (#50) |
| follow-up | `cursor/diff-verdict-91d7` | `vlyn verdict --diff`: judge a committed change in a worktree, no agent, for CI and pull requests | in PR |
| PR 4 | — | Sandbox of the agent process and a key with a budget cap | not pursued (30 Nov 2026, [ADR 0004](adr/0004-verdict-helper.md)) |
| PR 5 | — | ACP adapter | not pursued (30 Nov 2026, [ADR 0004](adr/0004-verdict-helper.md)) |
| PR 6 | — | Learning loop: `strategy_values`, `α⁺` and `α⁻`, `ε` exploration, lessons steered by `δ` | not pursued (30 Nov 2026, [ADR 0004](adr/0004-verdict-helper.md)) |
| PR 7 | — | Extra control (ACC rule) and the delayed merge/revert reward | not pursued (30 Nov 2026, [ADR 0004](adr/0004-verdict-helper.md)) |

## Earlier phases (frozen, not removed)

The harness phases 1–19 are merged. They are listed here only so nobody rebuilds them. Their per-module fate is in [FROZEN.md](FROZEN.md).

| Phases | What | Where |
| --- | --- | --- |
| 1–7, 11 | Contract rehearsal, coding loop, parallel worktrees, planning, providers, spec and convergence, memory recall | `scheduler.ts`, `coding-agent.ts`, `parallel.ts`, `planner.ts`, `durable.ts`, `providers.ts`, `memory.ts` |
| 8, 15 | Lessons | `lessons.ts` (reused) |
| 10, 17 | Converge, apply to branch, pre-mortem | `durable.ts` (reused), `premortem.ts` |
| 12 | Native tool calls and streaming sessions | `llm/*`, [llm-parity.md](llm-parity.md) |
| 14 | Decision journal and scripted eval | `decision.ts`, `eval.ts` |
| 16 | Actor brain snapshots | `actors.ts`, `actor-coding.ts` |
| 18 | Capability sandbox, broker, audit chain | `sandbox.ts`, `capabilities.ts`, `broker.ts` (reused) |
| 19 | Toolchain and CI | TypeScript, Biome, split CI |

Two old phases are replaced: running against a live model (old phase 9) is now the measurement in PR 3, and cross-repository reasoning (old phase 11) and GitLab CI (old phase 13) are not planned.

## Working together (people and bots)

- One step per branch and pull request, named `cursor/<name>-91d7`. Pull requests are not stacked. Do not edit another open PR's files without saying so there.
- Tick the status here when a PR merges. Do not mark a step done without passing tests and CI.
- Keep README limitations honest: say what is not verified.
- `src/model.ts` is only used by the contract rehearsal tests; leave it alone unless you are changing that.

## What's next

After [ADR 0004](adr/0004-verdict-helper.md) the product is the verdict and conflict helper. Three bounds on what comes after that.

### How the helper grows

- **CI and pull requests.** Judge a change that is already committed, without running an agent. The visible check and the tamper audit run on that diff.
- **A stronger test-gaming audit.** Protected paths and new skip markers are already gates, and deleting a protected test file is already `unverified`. Still open: weakened assertions, and a deletion that is not on a protected path.
- **More agents.** Adapters beyond Claude Code, Codex and Pi.

### What Vlyn does not claim

Vlyn does not predict whether "done" is correct. A passing visible check can still be wrong. In the 30 Nov 2026 rerun, 66 of 179 "done" claims failed the held-out test. Only those held-out tests caught that wrong-but-green work. The helper does not see them.

### The only way back to a prediction

A probability needs a new idea and a pre-registered test, and only if real use of the helper shows the need. One example, still exploratory and not a result: the old `process` signal was inversely informative (AUROC 0.290 on 29–30 Nov and 0.335 on the rerun, both below 0.5). Shipping an inverted score would be a new pre-registered test, not a reading of the runs already done.
