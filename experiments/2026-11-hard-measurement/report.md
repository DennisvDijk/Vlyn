### Measurement on hard tasks

Dennis's Mac, 29–30 November 2026, `main` at `54ba088`. Command: `node src/cli.ts judge --tasks experiments/2026-11-hard-tasks/tasks.json --agents claude,codex,pi --runs 3 --budget 25 --execute`.

No baseline was run. The plan was 207 runs. Counted spend reached 24.99 USD and the budget threshold stopped the run at 35. Reported provider cost was $1.99 over 12 runs. The other 23 runs reported no cost and were counted as 1 USD each, which is what cut the measurement short.

The verdict under the pre-registered rules is: redesign the signals or stop.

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
| Counted spend at stop | $24.99 (stopped by the budget threshold) |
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

### vlyn calibration on the same journal

| Predictor | n | Passed | Brier | ECE | AUROC |
| --- | --- | --- | --- | --- | --- |
| process | 36 | 15 | 0.438 | 0.468 | 0.324 |
| self | 35 |  | 0.470 | 0.468 | 0.502 |

Process n is 36 here and 35 in the report. The report only reads `task_runs`. Calibration was also counting one accept outcome that has a process prediction and no `p_self` and is not a measurement row. That is the shape of the 24 November topo-sort pilot. `scoredRows` now drops those rows once a measurement is in the journal, and it keeps only the earliest prediction per run and source.
