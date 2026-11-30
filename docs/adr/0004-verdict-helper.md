# ADR 0004: A verdict and conflict helper, not a probability

Status: accepted (30 Nov 2026)

## Context

[ADR 0003](0003-measurement-first.md) repositioned Vlyn as a measurement instrument: a probability that a coding agent's "done" is really done, scored against a held-out test. The rules were fixed before the hard-task runs ([VALIDATION.md](../VALIDATION.md)).

Two measurements failed that claim.

- 29–30 Nov 2026, partial run from `main` `54ba088`, 35 of 207 runs, no baseline. "Done" was right in 12 of 32 claims (37.5%). `p_process` Brier 0.450, AUROC 0.290. `p_self` Brier 0.470, AUROC 0.502. The rule result was redesign the signals or stop.
- 30 Nov 2026, full rerun from `main` `0a066a0`, 09:35–12:30 CET, 207 of 207 runs, reported and counted cost $11.66. Accept outcomes 206. "Done" was right in 113 of 179 claims (63.1%, Wilson 55.9%–69.9%). Predictors on those 206 runs (131 passed), Brier / ECE / AUROC: baseline 0.428 / 0.442 / 0.491; `process` 0.276 / 0.198 / 0.335; `process_v2` 0.449 / 0.467 / 0.510; `self` 0.303 / 0.265 / 0.495.

`process_v2` was the pre-registered score. Its Brier is worse than `self`, not 0.03 better. The probability claim failed twice, across every predictor that was supposed to beat the agent.

What did hold: `conflict` was recognised on 27 of 27 contradicting tasks, with 0 false alarms on the other 180 runs. Vlyn's `completed` verdict and the agent's "DONE" matched on the held-out outcome: 113 of 179 in both columns.

## Decision

Shrink Vlyn to a verdict and conflict helper.

- Its job is to run an existing agent in an isolated worktree, return a verdict (`completed`, `failed`, `conflict`, and the unverified case when the check surface was tampered with), and audit the agent for test-gaming.
- The product is not a probability that "done" is really done.
- `vlyn calibration` and the predictors `p_process`, `process_v2`, and `p_self` stay in the code so the experiment remains reproducible. They are experimental. They are not the pitch.
- Experiment data stays. Nothing in `experiments/` is deleted.
- Conditional PR 4–7 (agent sandbox, ACP, learning loop, extra control) are not pursued.

## Alternatives considered

| Alternative | Why it fell away |
| --- | --- |
| Fit another probability and run again | The pre-registered `process_v2` already failed, and the older `process` score was below chance on AUROC in both hard-task runs. Another unregistered fit would be moving the goalposts |
| Delete the predictors | The journal and the code are the record of the experiment. Removing them would make the result impossible to rerun |
| Build PR 4–7 anyway | The rule that would have started them was not met |

## Consequences

- README, roadmap, and state describe the helper. They do not claim a calibrated probability.
- `vlyn judge` remains the command. Exit codes are unchanged.
- A later probability would need a new pre-registration. This ADR does not forbid that. It forbids selling the current scores as the product.
