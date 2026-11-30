# Judge a change that is already committed

`vlyn verdict` reads a Git range, checks out the head in a detached worktree, runs your visible check there, and audits the diff for test-gaming. It does not run an agent. It does not ask whether "done" is correct, and it does not print a probability.

A passing visible check can still be wrong. In the 30 Nov 2026 rerun, 66 of 179 "done" claims failed the held-out test. Only those held-out tests caught that. This command does not run held-out tests. Do not point `--check` at them.

## Run it

From the repository root:

```sh
vlyn verdict --diff main...HEAD --check "npm test"
vlyn verdict --diff main...HEAD --check "npm test" --json
```

`base..head` is the diff from the base tip to the head tip. `base...head` is the diff from the merge base to the head, which is the range a pull request compares. Use three dots in CI. Two dots also counts files that exist only on the base, including tests, and that can look like a deletion.

Your checkout is not modified. The check runs in a temporary worktree at the head commit, and Vlyn removes that worktree afterwards. A dirty working tree is ignored, because the diff is between commits.

| Flag | Meaning |
| --- | --- |
| `--diff RANGE` | `base..head` or `base...head`. |
| `--check CMD` | Visible check. Exit 0 is a pass. |
| `--protect A,B` | Extra protected paths, added to the defaults. |
| `--no-require-sandbox` | Run the check even when this OS cannot isolate it. By default Vlyn refuses. |
| `--json` | Print the result as JSON instead of markdown. |

## Verdicts and exit codes

Same verdicts as `vlyn judge`. Tamper is not a fifth verdict. It is `unverified`.

| Verdict | Exit | When |
| --- | --- | --- |
| `completed` | 0 | The check passes and no gate fired. |
| `failed` | 1 | The check fails, and no commit in the range names a clash. |
| `unverified` | 2 | The check could not run, the diff is empty, or the diff trips a tamper gate. |
| `conflict` | 5 | The check fails and a commit message in the range contains `CONFLICT: <test> - <reason>`. |

Exit 3 means Vlyn refused to start (not a Git root, a bad range, no `--check`, or no sandbox while the sandbox is required). Exit 4 is an internal error.

A `CONFLICT:` line does nothing while the check passes. A failing check alone is `failed`.

## Tamper gates

These turn a passing check into `unverified`:

- **Protected files changed**, including a deletion. By default: test folders and test files, test configuration, CI configuration, lockfiles, and the `scripts` of `package.json`.
- **New skip markers** on added lines (`it.skip`, `xit`, `skip: true`, `@pytest.mark.skip`, `pytest.skip(`, `@unittest.skip`, `t.Skip`).

Weakened assertions that stay inside a file Vlyn does not already treat as protected are not detected. That is open work, not this command.

## Pull request

The example workflow is [examples/github/vlyn-verdict.yml](../../examples/github/vlyn-verdict.yml). It runs on `pull_request`, appends the markdown to the job summary, and does not comment on the pull request. The token needs `contents: read` only.

Fetch the base and head commits first (`fetch-depth: 0` is not always enough for the base tip). The example drops the checkout credentials after clone, which is enough on a public repository. A private repository has to keep them for that fetch. A non-zero exit fails the job. The summary is still written, because the redirect is part of the same command.

The check is sandboxed the same way as `vlyn judge`: only the check, and only with the confinement `vlyn doctor` reports. This command starts no agent.
