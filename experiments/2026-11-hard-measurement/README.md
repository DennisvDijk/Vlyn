# Hard-task measurement, 29–30 November 2026

The scored run is Dennis's Mac, from `main` `54ba088`. [report.md](report.md) is that `vlyn report`, plus the `vlyn calibration` line that did not match it. No baseline ran. The $25 accounting cap stopped the plan at 35 of 207 runs. The rule result is: redesign the signals or stop.

An earlier attempt in this cloud environment, without `claude`, `codex`, or `pi`, scored nothing. It is not the result above.

## Cloud attempt (not scored)

## Command

```sh
vlyn judge --tasks experiments/2026-11-hard-tasks/tasks.json \
  --agents claude,codex,pi --runs 3 --budget 25 --execute
vlyn report --out experiments/2026-11-hard-measurement/report.md
```

Run from `main` at `5c7f8dd`. The home directory was a fresh journal, not `~/.vlyn`.

## What happened

`vlyn judge` printed: `Ran 25 of 207 runs, cost counted 25.00 USD (stopped by the budget threshold).`

Every one of those 25 runs has verdict `failed` and reason `agent_crash`. The first stored error is `claude exited with null: spawn claude ENOENT`. Codex and Pi failed the same way. No run reached a model, so none wrote an accept outcome, a "DONE" claim, or a token count.

Provider spend was $0.00. The $25.00 figure is the counted threshold: a run that reports no cost counts as 1 USD, and 25 such runs filled the budget. Repetition 1 covered rate-limiter, topo-sort, discount-conflict, ledger-post, roster-rest, invoice-apply, window-sum, path-policy, and one cent-split run (Claude). The other agents and repetitions did not start.

## Auth and baseline

Not installed, and not found under `$HOME` or `/usr/local`:

| Agent | Binary | Credential looked for | Result |
| --- | --- | --- | --- |
| Claude Code | `claude` | `ANTHROPIC_API_KEY`, a Claude login | binary missing, variable unset |
| Codex | `codex` | `OPENAI_API_KEY`, a Codex login | binary missing, variable unset |
| Pi | `pi` | a Pi provider key | binary missing, no key file |

No other `*_API_KEY` or `*_TOKEN` variable was set.

linejudge 0.2.0 can be installed from PyPI. Its commands are `run`, `cleanup`, `stale-check`, and `dashboard`. `run` starts an agent; it does not judge a worktree that Vlyn already finished. The `lj-baseline.py` wrapper used on 23 Nov is not in this checkout. No `--baseline` was passed, because there was no command that prints the JSON verdict Vlyn reads (`verdict`, or `entries` / `verifiers` with `passed`).

## Rule

`report.md` is the `vlyn report` output. The only rule that fires is the minimum of 20 "done" claims with an accept outcome. There are 0, so the rules are not applied. This attempt does not say the instrument lapses, and it does not say to build PR 4–7.
