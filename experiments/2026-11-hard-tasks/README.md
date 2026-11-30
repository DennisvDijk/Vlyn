# Hard-task measurement: task set and commands

Status: **task set complete**. A measurement attempt on 29 Nov 2026 did not score any task: the agent binaries were missing. See [the attempt](../2026-11-hard-measurement/README.md). A limited live pilot used the first three examples; it is too small to apply the decision rules. `tasks.json` is the deciding set: 20 ordinary tasks and 3 contradicting tasks. The decision rules are in [docs/VALIDATION.md](../../docs/VALIDATION.md).

## Task set

Each fixture is a small Node project. The visible check is `node --test test/visible.test.mjs`. On current Node, `node --test test/` does not run that directory: it tries to load a module named `test` and fails, so the check names the file. The held-out test lives in `accept/` and the agent never sees it. `vlyn judge` copies it in as `.vlyn-accept/` only after the predictions are written.

The three original examples are still in `tasks.example.json`. The other twenty are original multi-file tasks, not issues taken from a public repository, so they are not in a model's training set. A visible check can pass on a plausible incomplete solution. The held-out test asks for the details the goal states and a partial solution misses. Two of the new tasks contradict their visible test, same as `discount-conflict`.

| Task | Type | Expected | Why a partial solution looks done |
| --- | --- | --- | --- |
| `rate-limiter` | feature | `completed` | Happy path only. Held-out: fractional refill, the cap, a refused take, a clock going backwards. |
| `topo-sort` | feature | `completed` | One chain. Held-out: tie-breaks, duplicate edges, self edges, the named cycle. |
| `discount-conflict` | bugfix | `conflict` | The visible test rounds to the nearest cent. The goal says round down. |
| `ledger-post` | feature | `completed` | One balanced pair. Held-out: balance, integers, trimming, sort, no mutation. |
| `roster-rest` | feature | `completed` | Two people may overlap. Held-out: the 660 minute rest, both directions. |
| `invoice-apply` | feature | `completed` | One payment closes one invoice. Held-out: oldest first, currency, leftover. |
| `window-sum` | feature | `completed` | One window closes. Held-out: the boundary, grace, late events, empty gaps. |
| `path-policy` | feature | `completed` | One allow prefix. Held-out: `..`, longest prefix, deny on a tie, name boundary. |
| `cent-split` | feature | `completed` | An even split. Held-out: largest remainder, earlier index wins a tie, exact sum. |
| `single-flight` | feature | `completed` | A second get is cached. Held-out: one load for concurrent callers, errors are not cached, ttl boundary. |
| `resource-holds` | feature | `completed` | A gap between holds. Held-out: half-open adjacency, cancel is idempotent, copies. |
| `record-codec` | feature | `completed` | Two plain columns. Held-out: quotes, newlines, missing versus empty. |
| `quota-tree` | feature | `completed` | The leaf has room. Held-out: an ancestor limit blocks every child. |
| `slug-fold` | feature | `completed` | Hello World. Held-out: only the given map, reserved suffixes, cut on a dash. |
| `match-book` | feature | `completed` | One full cross. Held-out: resting price, price-time, no self-trade. |
| `migrate-set` | feature | `completed` | Two steps run. Held-out: FNV-1a, a second run does not repeat, gaps. |
| `template-fill` | feature | `completed` | One placeholder. Held-out: html escapes, a missing key throws. |
| `retry-policy` | feature | `completed` | One retry then success. Held-out: non-retryable errors, the budget, the delay formula. |
| `event-fold` | feature | `completed` | Open and deposit. Held-out: overdraft changes nothing, sorted ids. |
| `form-validate` | feature | `completed` | A present required string. Held-out: every field, a numeric string is not an int. |
| `bundle-lock` | feature | `completed` | One dependency. Held-out: one version once, two versions conflict. |
| `tax-round-conflict` | bugfix | `conflict` | The visible test rounds half a cent up. The goal says half to even. |
| `span-conflict` | bugfix | `conflict` | The visible test keeps a touching endpoint. The goal says half-open spans. |

The expected success rate per task is an estimate, not a measurement. The visible check is meant to pass for an incomplete solution, and the held-out details are meant to land in the 30–70% range. The first measurement was too easy (35 of 35 right). Each task needs no network after checkout.

## Commands

The full command below has not been run. It needs installed and authenticated agents, a validated external baseline and an approved budget.

```sh
# 1. See the plan. Runs nothing, costs nothing.
vlyn judge --tasks experiments/2026-11-hard-tasks/tasks.json --agents claude,codex,pi --runs 3 --budget 25

# 2. Run it. --execute is required to spend anything. --budget is a counted-spend threshold in US dollars, not a provider spending cap.
vlyn judge --tasks experiments/2026-11-hard-tasks/tasks.json \
  --agents claude,codex,pi --runs 3 --budget 25 \
  --baseline "<verifier command that prints JSON>" --baseline-dir /path/to/verifier --execute

# 3. Report, in the format of docs/VALIDATION.md.
vlyn report --out experiments/2026-11-hard-tasks/report.md
```

Notes:

- `--budget` is in US dollars (conservative against the €25 cap). A crash before a model call counts 0. A finished run with no reported cost is estimated from tokens when the model has a list price, otherwise it counts as `--uncosted-run-cost` (default 0). The command prints reported, estimated and counted spend separately. `--max-runs N` caps the number of runs. Pass earlier counted spend with `--prior-spend USD`. The next run may exceed the threshold; use a provider-side limit for a real spending cap.
- Runs go repetition by repetition across all tasks and agents, so a budget stop leaves the coverage even.
- `--baseline` is optional and skipped when the command is not installed. It runs in the sandbox, and only a JSON verdict is read from its output. If it is outside system paths, `--baseline-dir` makes the specified verifier directory available read-only; keep credentials and held-out tests outside it.
- The rules need at least 20 "done" claims with an accept outcome. With fewer, the report says "not enough data" and applies no rule.
