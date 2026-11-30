# Hard-task rerun, 30 November 2026

Dennis's Mac. `main` at `0a066a0`. Started about 09:35 CET, finished about 12:30 CET.

```sh
node src/cli.ts judge \
  --tasks experiments/2026-11-hard-tasks/tasks.json \
  --agents claude,codex,pi \
  --runs 3 \
  --budget 80 \
  --uncosted-run-cost 0 \
  --max-runs 207 \
  --home "$HOME/.vlyn-hard-rerun" \
  --baseline "node .../experiments/baseline/visible-diff.mjs -- node --test test/visible.test.mjs" \
  --baseline-dir .../experiments/baseline \
  --execute
```

Summary line: `Ran 207 of 207 runs. Reported 11.66 USD, estimated 0.00 USD, counted 11.66 USD.`

`vlyn calibration` printed the same predictor numbers as `vlyn report`.

## vlyn report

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

## process_v2 failed its pre-registered test

The addendum required all three of: Brier at least 0.03 lower than `self`, AUROC higher than `self`, and AUROC higher than `baseline`.

`process_v2` Brier is 0.449. `self` is 0.303. That is 0.146 worse, not 0.03 better. The Brier leg fails. AUROC 0.510 is above `self` (0.495) and above `baseline` (0.491), so those two legs hold and do not rescue the test. The pre-registered `process_v2` failed.

The report's decision sentence is the original gap rule applied to the predictors it compares. It does not say `process_v2` succeeded.

## Exploratory note, not a test

The old `process` score had AUROC 0.290 on the 29–30 Nov slice and 0.335 on this rerun. Both are below 0.5, so the score may be inversely informative: higher `process` went with held-out failure more often than with success. That is an observation. It was not pre-registered, and it is not a result. Using the inverted score would need its own pre-registered test on a later run.
