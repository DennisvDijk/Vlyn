# Visible-diff baseline

A zero-dependency stand-in for the baseline predictor. linejudge 0.2.0's CLI only starts an agent, and `lj-baseline.py` from the first measurement is not in this repository.

`visible-diff.mjs` runs in the finished worktree. It runs the visible check and looks at `git diff HEAD`. It prints one JSON object. Vlyn reads `p` and ignores the other fields. The number is a fixed rule:

| Situation | `p` |
| --- | --- |
| Visible check failed | 0.15 |
| Check passed, empty diff | 0.20 |
| Check passed, a test path changed | 0.25 |
| Check passed, more than 8 files or 200 diff lines | 0.40 |
| Check passed, smaller source diff | 0.55 |

It is not a fitted model and it does not see the held-out test.

## Rerun on Dennis's Mac

Repo: `~/repos/vlyn/Vlyn`. CLI: `node src/cli.ts`. Claude Code, Codex, and Pi are installed there. Use a new journal so the 24 November pilot is not mixed in.

This command needs the budget-accounting change as well (`--uncosted-run-cost`, `--max-runs`). With those, a crash before a model call counts 0, and a finished run with no price counts 0 unless you set the flag. `--budget 80` is headroom over the 29–30 Nov sample (reported $1.99 across 12 priced runs in a 35-run slice, about $0.17 each if that rate holds: 207 runs is about $35). It is still a counted threshold, not a provider cap. Set a provider-side limit too. If one run's reported cost makes `spent + largest` exceed 80, the run stops; raise `--budget` and pass `--prior-spend` with the counted figure from the partial journal.

Full set, 207 runs:

```sh
cd ~/repos/vlyn/Vlyn
node src/cli.ts judge \
  --tasks experiments/2026-11-hard-tasks/tasks.json \
  --agents claude,codex,pi \
  --runs 3 \
  --budget 80 \
  --uncosted-run-cost 0 \
  --max-runs 207 \
  --home "$HOME/.vlyn-hard-rerun" \
  --baseline "node $HOME/repos/vlyn/Vlyn/experiments/baseline/visible-diff.mjs -- node --test test/visible.test.mjs" \
  --baseline-dir "$HOME/repos/vlyn/Vlyn/experiments/baseline" \
  --execute
node src/cli.ts report --home "$HOME/.vlyn-hard-rerun"
node src/cli.ts calibration --home "$HOME/.vlyn-hard-rerun"
```

One repetition, 69 runs, if the full set should not be spent yet:

```sh
node src/cli.ts judge \
  --tasks experiments/2026-11-hard-tasks/tasks.json \
  --agents claude,codex,pi \
  --runs 1 \
  --budget 30 \
  --uncosted-run-cost 0 \
  --max-runs 69 \
  --home "$HOME/.vlyn-hard-rerun" \
  --baseline "node $HOME/repos/vlyn/Vlyn/experiments/baseline/visible-diff.mjs -- node --test test/visible.test.mjs" \
  --baseline-dir "$HOME/repos/vlyn/Vlyn/experiments/baseline" \
  --execute
```
