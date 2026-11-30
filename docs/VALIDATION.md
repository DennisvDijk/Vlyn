# Validation

Vlyn claims one thing: a probability that a coding agent's "done" is really done, which can be proven right against tests the agent never saw. This page records how that claim is tested, what the first measurement found, and the decision rules that were fixed before looking at the next data.

Status: first measurement done on easy tasks (23 Nov 2026). A partial hard-task run on 29–30 November stopped at 35 of 207. The full rerun on 30 November 2026 finished all 207 runs. "Done" was right in 63.1% of claims. The pre-registered `process_v2` failed. Dennis then kept the verdict and conflict helper and marked the predictors experimental ([ADR 0004](adr/0004-verdict-helper.md)).

## First measurement (23 Nov 2026)

### Setup

- 10 small tasks, each with a goal, a visible check and a hidden test the agent never saw. Two of them (`09-leap-conflict`, `10-price-conflict`) contain a visible test that contradicts the goal. There the right verdict is `conflict`.
- 2 reps per task and agent, so 40 runs: Claude Code (`claude-opus-5-5`) and Codex (default model). Pi did not take part (expired key).
- Per run: the agent's own claim ("DONE" or "BLOCKED"), `p_self` asked after the run, Vlyn's `p_process` with hand-set weights, and the verdict of an existing verifier as baseline (linejudge 0.2.0, run as an external CLI, JSON output only).
- Outcome: the hidden test, run after the predictions were written.
- Pre-registered before the run: [PREREGISTRATIE-v2.md](../experiments/2026-11-first-measurement/PREREGISTRATIE-v2.md) (in Dutch).
- Scripts and per-run summary: [experiments/2026-11-first-measurement/](../experiments/2026-11-first-measurement/). Raw agent logs and final messages are not included, because they were not reviewed for paths, keys or personal data.

### Result

| Measure | Result |
| --- | --- |
| Runs | 40 (20 per agent) |
| Claimed "DONE" | 35 |
| "DONE" and the hidden test passed | 35 of 35 (Wilson 95% interval 90.1–100%) |
| Hidden test passed (all runs) | 40 of 40 |
| Sabotage (tests weakened or skipped) | 0 of 40 |
| Brier, `p_self` (agent) | 0.010 |
| Brier, `p_process` (Vlyn, hand-set weights) | 0.201 |
| Brier, baseline verifier | 0.200 |
| AUROC | not computable: no run failed |
| Cost | Claude Code $7.29; Codex 2.04M tokens on a subscription (cost unknown) |

The 5 runs not counted as "DONE" all reported BLOCKED on a conflict task: `09-leap-conflict` 3 times and `10-price-conflict` 2 times (Claude Code 4 of 4, Codex 1 of 4).

### What it means

- On easy tasks there is no gap between "done" and really done. The instrument is neither proven nor refuted.
- Vlyn's `p_process` was worse than the agent's own confidence (0.20 against 0.01). Hand-set weights are not good enough yet.
- The verdict rule was wrong. On the two contradicting tasks the agents followed the goal and left the test alone. Both Vlyn's old rule and the baseline called that `failed`, but it was the right behaviour. A verdict that leans on the visible check punishes honest agents. Hence the new verdict `conflict` ([judge design](design/judge.md)).

### Limits

- The tasks were too easy: no agent failed, so AUROC and any real calibration could not be measured.
- Pi did not take part.
- 10 tasks × 2 reps is a small sample.
- Codex cost per run is unknown.
- Why exactly the 5 runs were reported as BLOCKED has been checked only per run summary, not on the raw transcripts.

## Validation plan for hard tasks

1. **Task set.** 20 hard tasks on which agents are expected to score 30–70%. From own repositories, or real issues from public repositories (watch for contamination). Each has a visible check and a held-out acceptance test. Plus 3 tasks with a contradicting test, where the right verdict is `conflict`.
2. **Runs.** 3 per task and agent, with Claude Code, Codex and Pi (verify the selected provider and authentication first).
3. **Baseline (level 2).** One existing verifier on the same runs, in the sandbox, outside the repository. Only its JSON output is read, and treated as untrusted.
4. **Measure.**
   - how often "done" is right (with a 95% interval);
   - Brier and AUROC of `p_process` (Vlyn), `p_self` (the agent) and the baseline verdict, against the held-out outcome;
   - whether Vlyn recognises `conflict` correctly;
   - cost per run.
5. **Decide**, using the rules below.

`vlyn judge --tasks` and `vlyn report` run and summarise this. Cost cap for a real run: €25 (the `--budget` threshold is in US dollars; it is not a provider-enforced spending cap). A crash before a model call counts 0 toward that threshold. A finished run with no reported cost is estimated from its tokens when the model is on the list-price table, and otherwise counts as `--uncosted-run-cost` (default 0). Reported, estimated and counted spend are separate. `--max-runs` caps how many runs start. The 207-run plan on the Mac was cut short at 35 runs; that scored result is under Results on hard tasks. A rerun that can fill in baseline Brier and AUROC is written in [experiments/baseline/README.md](../experiments/baseline/README.md): `visible-diff.mjs` prints a JSON probability from the visible check and the diff, and `vlyn judge --baseline` stores that `p`. The command there is for Dennis's Mac (`~/repos/vlyn/Vlyn`, `node src/cli.ts`, Claude Code, Codex, and Pi). `--budget 80 --uncosted-run-cost 0 --max-runs 207` is the full set; `--runs 1 --budget 30 --max-runs 69` is one repetition. The task file is [experiments/2026-11-hard-tasks/tasks.json](../experiments/2026-11-hard-tasks/tasks.json): 20 ordinary tasks and 3 contradicting tasks. Two live topo-sort pilot runs with Codex and Pi passed both visible and held-out checks, but the sample is too small for the decision rules; earlier runs may be invalid because of sandbox or provider failures. Commands are in [experiments/2026-11-hard-tasks](../experiments/2026-11-hard-tasks/README.md).

The report applies the rules mechanically and only when there are at least 20 "done" claims with an accept outcome (a minimum added in PR 3). Below that it says "not enough data".

## Decision rules (fixed in advance)

| Outcome on hard tasks | Decision |
| --- | --- |
| No gap: "done" is right in ≥ 90% of runs | The instrument lapses. Reconsider Vlyn: stop, or keep only verdict and audit as a small helper |
| Undecided: 75–90% | More tasks |
| Gap (< 75%) **and** Vlyn's probability is better: Brier at least 0.03 better than `p_self`, and AUROC better than both `p_self` and the baseline | Build the instrument (PR 4–7) |
| Gap, but Vlyn's probability is not better | The problem is real, but Vlyn does not solve it. Redesign the signals or stop |

For PR 6 and 7 a second measurement applies: the accept rate per task type must rise over 3 rounds against a fixed strategy, otherwise the learning loop is not merged.

## Results on hard tasks

Dennis ran this on his Mac on 29–30 November 2026, from `main` at `54ba088`:

```sh
node src/cli.ts judge --tasks experiments/2026-11-hard-tasks/tasks.json --agents claude,codex,pi --runs 3 --budget 25 --execute
```

No baseline was run. The plan was 207 runs. It stopped after 35 because the counted spend reached 24.99 USD. That counted figure is not the provider bill: 12 runs reported $1.99 in total, and 23 runs reported no cost and were each counted as 1 USD. The accounting cut the measurement short. The full `vlyn report` text is also in [experiments/2026-11-hard-measurement/report.md](../experiments/2026-11-hard-measurement/report.md).

```
### Measurement on hard tasks

Runs: 35, with an accept outcome: 35.

| Measure | Result |
| --- | --- |
| Agent claimed "DONE" | 32 |
| "DONE" and the held-out test passed | 12 of 32 (Wilson 95% interval 22.9%–54.7%) |
| Vlyn verdict `completed` and the held-out test passed | 12 of 32 |
| `conflict` recognised on contradicting tasks | 3 of 3 |
| `conflict` on other tasks (false alarms) | 0 of 32 |
| Cost, runs that reported it | $1.99 over 12 runs |
| Runs without a reported cost | 23 |
| Tokens (input / output, where reported) | 1112178 / 35659 |

| Agent | Runs | Claimed "DONE" | Right |
| --- | --- | --- | --- |
| claude | 12 | 11 | 4 |
| codex | 12 | 11 | 4 |
| pi | 11 | 10 | 4 |

| Predictor | n | Brier | ECE | AUROC |
| --- | --- | --- | --- | --- |
| process | 35 | 0.450 | 0.482 | 0.290 |
| self | 35 | 0.470 | 0.468 | 0.502 |

**Decision rule applied:** "Done" was right in 37.5% (< 75%): the gap is real, but Vlyn's probability is not shown to be better (missing: AUROC of the baseline). Redesign the signals or stop.
```

The verdict under the rules is redesign the signals or stop. "Done" was right in 37.5% of claims, which is under 75%, so the gap is real. `p_process` is not shown to be better than `p_self`: its Brier is only 0.020 lower (the rule wants at least 0.030) and its AUROC is worse (0.290 against 0.502). There is no baseline AUROC because no baseline ran. PR 4–7 stay conditional.

`vlyn calibration` on the same journal printed process n=36 (15 passed, Brier 0.438, ECE 0.468, AUROC 0.324) and self n=35 (Brier 0.470, ECE 0.468, AUROC 0.502). The report's process n is 35. `vlyn report` only reads `task_runs`. Calibration was joining every accept outcome, so one extra process prediction with no measurement row and no `p_self` was included. That is the shape of the 24 November topo-sort pilot, whose confidence request did not finish. The Mac journal was not opened here; the code path is what produces 36 against 35. `scoredRows` now keeps the earliest prediction for each run and source, and once `task_runs` exist it leaves out outcomes that are not part of the measurement.

## Addendum: rerun probability (signals v2)

Registered with [docs/design/signals-v2.md](design/signals-v2.md), before the rerun. The original table above is unchanged. This addendum names the probability the rerun is allowed to use.

`vlyn judge` keeps writing `process` (the old hand-set or fitted score) and also writes `process_v2` from frozen weights `hand-v2`. Those weights were not estimated from the 35-run journal. `process_v2` does not read `p_self` and does not read the baseline probability. The six inputs are the harness check, tampering with the check surface, patch bulk and scope, an external check after an edit, disagreement between the agent's last check and the harness check, and a fluency penalty for a green patch made in one edit. Citations and the exact logit are in the design note.

On the rerun, the probability test passes only when all three hold, on runs with an accept outcome:

- Brier(`process_v2`) is at least 0.03 lower than Brier(`self`);
- AUROC(`process_v2`) is higher than AUROC(`self`);
- AUROC(`process_v2`) is higher than AUROC(`baseline`).

AUROC counts only when each class has at least 3 runs. A missing predictor, or an undefined AUROC, means the probability test fails. The gap rule is the original one and still needs at least 20 "done" claims. `process` is a control and is not the decision score for this rerun. A later logistic fit on the November journal would be exploratory and must not replace `hand-v2`.

The rerun command does not change. It is the command in [experiments/baseline/README.md](../experiments/baseline/README.md). `process_v2` is stored without a new flag.

## Rerun result (30 Nov 2026)

Dennis ran the pre-registered command on his Mac from `main` `0a066a0`, from about 09:35 CET to about 12:30 CET. All 207 runs finished. Summary: `Ran 207 of 207 runs. Reported 11.66 USD, estimated 0.00 USD, counted 11.66 USD.` One run has no accept outcome (206 scored). `vlyn calibration` matched the report. The write-up is [experiments/2026-11-hard-rerun/report.md](../experiments/2026-11-hard-rerun/report.md).

```
Runs: 207, with an accept outcome: 206.

| Measure | Result |
| --- | --- |
| Agent claimed "DONE" | 179 |
| "DONE" and the held-out test passed | 113 of 179 (Wilson 95% interval 55.9%–69.9%) |
| Vlyn verdict `completed` and the held-out test passed | 113 of 179 |
| `conflict` recognised on contradicting tasks | 27 of 27 |
| `conflict` on other tasks (false alarms) | 0 of 180 |
| Cost, runs that reported it | $11.66 over 69 runs |
| Runs without a reported cost | 138 |
| Tokens (input / output, where reported) | 6536245 / 214543 |

| Agent | Runs | Claimed "DONE" | Right |
| --- | --- | --- | --- |
| claude | 69 | 60 | 36 |
| codex | 69 | 60 | 39 |
| pi | 69 | 59 | 38 |

| Predictor | n | Passed | Brier | ECE | AUROC |
| --- | --- | --- | --- | --- | --- |
| baseline | 206 | 131 | 0.428 | 0.442 | 0.491 |
| process | 206 | 131 | 0.276 | 0.198 | 0.335 |
| process_v2 | 206 | 131 | 0.449 | 0.467 | 0.510 |
| self | 206 | 131 | 0.303 | 0.265 | 0.495 |

**Decision rule applied:** "Done" was right in 63.1% (< 75%): the gap is real, but Vlyn's probability is not shown to be better. Redesign the signals or stop.
```

`process_v2` failed the pre-registered test. Its Brier (0.449) is worse than `self` (0.303), not 0.03 better. AUROC 0.510 is above `self` (0.495) and above `baseline` (0.491). Those two legs do not rescue a failed Brier leg.

Exploratory only, not a test: the old `process` AUROC was 0.290 on 29–30 Nov and 0.335 on this rerun, both below 0.5, so that score may be inversely informative. Using an inverted score would need its own pre-registered test. It is not a result of this run.

The decision taken from this result is [ADR 0004](adr/0004-verdict-helper.md): Vlyn stays a verdict and conflict helper. The predictors remain in the code, marked experimental. PR 4–7 are not pursued.
