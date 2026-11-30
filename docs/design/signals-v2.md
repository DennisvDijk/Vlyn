# Signals v2: a research-grounded `p_process`

Status: design, with a frozen scoring function `hand-v2` in `src/judge/signals-v2.ts`. The weights were not fit to the 35-run Mac journal. That journal's row-level records are not in this repository, so no cross-validated fit is reported here. A fit of that kind, if someone runs it later on the Mac journal, is exploratory and is not the rerun model.

## Why the current number failed

On the hard-task run of 29–30 November 2026, `p_process` (hand-set weights, then a logistic fit once 30 outcomes existed) had Brier 0.450 and AUROC 0.290. `p_self` had Brier 0.470 and AUROC 0.502. "Done" was right in 12 of 32 claims. An AUROC below 0.5 means the process score ranked failures as more likely to pass than successes. The visible check was doing too much of the work in the old weights, and a visible check is exactly the test a plausible wrong patch is selected to pass.

The identity constraint: Vlyn is a coding tool, and the probability is an instrument. The analogies below are analogies. They are not a claim that Vlyn is a brain or an organisation.

## Literature

Citations below were checked against the paper page, the DOI record, or the arXiv abstract during this writing. Where a DOI was not retrieved, that is said.

### (a) LLM calibration and self-evaluation

Kadavath et al. (2022) show that a large pretrained model can be asked, after it has proposed an answer, for P(True): the probability that the proposal is correct. Calibration of that self-evaluation improves when the model is shown several of its own samples first. This is a property of a prompted pretrained model on question-answering tasks, not a measurement of a coding agent. [arXiv:2207.05221](https://arxiv.org/abs/2207.05221)

Tian, Mitchell, Zhou, Sharma, Rafailov, Yao, Finn, and Manning (2023) find that, for RLHF models (ChatGPT, GPT-4, Claude), a verbalized confidence is often better calibrated than the model's token probabilities on TriviaQA, SciQ, and TruthfulQA, often cutting expected calibration error by about half in their tables. They also find that asking for several candidate answers before the confidence helps. Verbalized confidence is still the model's own claim. [arXiv:2305.14975](https://arxiv.org/abs/2305.14975); EMNLP 2023, [DOI 10.18653/v1/2023.emnlp-main.330](https://doi.org/10.18653/v1/2023.emnlp-main.330)

Kuhn, Gal, and Farquhar (2023) define semantic entropy: sample several answers, cluster those that mean the same thing, and take the entropy of the cluster distribution. On CoQA and TriviaQA it predicted whether the answer was wrong better than token-level entropy. Disagreement across samples is evidence. Agreement is not proof. [arXiv:2302.09664](https://arxiv.org/abs/2302.09664). Farquhar, Kossen, Kuhn, and Gal (2024) report the same idea for detecting confabulations, in Nature, 19 June 2024, [doi:10.1038/s41586-024-07421-0](https://doi.org/10.1038/s41586-024-07421-0).

Huang, Chen, Mishra, Zheng, Yu, Song, and Zhou (2023) separate intrinsic self-correction (the model revises itself with no external feedback) from correction that uses an oracle label. Without the external label, accuracy on their reasoning tasks dropped after self-correction: the model changed right answers to wrong ones more often than the reverse. A second look by the same writer is not a check. [arXiv:2310.01798](https://arxiv.org/abs/2310.01798)

### (b) Human metacognition and error monitoring

Fleming and Lau (2014) separate metacognitive sensitivity (can confidence tell correct trials from errors?) from metacognitive bias (overall high or low confidence). A person, or a score, can be confidently wrong. They recommend a bias-free discrimination measure such as a type-2 AUROC, which is why this project already reports AUROC beside Brier. [DOI 10.3389/fnhum.2014.00443](https://doi.org/10.3389/fnhum.2014.00443)

Falkenstein, Hohnsbein, Hoormann, and Blanke (1991) and Gehring, Goss, Coles, Meyer, and Donchin (1993) describe a brain potential, the error-related negativity, that follows an erroneous speeded response within about 100 ms and is tied to attempts to compensate. The monitoring signal is not the action itself. The analogy for a coding run: the harness's own re-run of the check is a monitor; the agent's closing line is the action. [DOI 10.1016/0013-4694(91)90062-9](https://doi.org/10.1016/0013-4694(91)90062-9); [DOI 10.1111/j.1467-9280.1993.tb00586.x](https://doi.org/10.1111/j.1467-9280.1993.tb00586.x)

Alter and Oppenheimer (2009) review the fluency heuristic: information that is easy to process is judged more true, across perceptual, linguistic, and conceptual fluency. Ease is a cue, and it misleads. A patch that appears after one edit and one green check is fluent. Fluency is not evidence that the held-out test will pass. [DOI 10.1177/1088868309341564](https://doi.org/10.1177/1088868309341564)

### (c) Social and organisational verification

The Committee of Sponsoring Organizations of the Treadway Commission (2013) republished the Internal Control — Integrated Framework, first issued in 1992. The COSO site describes it as guidance for control over reporting, including separation of who operates a process and who checks it. No DOI for that volume was retrieved in this search. Source: [coso.org/guidance-on-ic](https://www.coso.org/guidance-on-ic). The "four-eyes" rule is the same idea in banking practice: the person who prepares an entry does not sole-approve it. I did not find a single peer-reviewed DOI that defines the phrase, so it is used here only as the name of that control idea, anchored to COSO 2013.

Bacchelli and Bird (2013), at Microsoft, found that finding defects is the stated reason for code review, but much of the review work is understanding the change, and current tools do not supply that understanding. A second reader helps when the reader can see the change. A review that cannot see the diff does not. [DOI 10.1109/ICSE.2013.6606617](https://doi.org/10.1109/ICSE.2013.6606617)

Mellers, Hertwig, and Kahneman (2001) describe adversarial collaboration: parties who disagree agree the test in advance and an arbiter runs it. The analogy is narrow. The held-out test is the agreed test. The agent's "DONE" and the harness's score are the two parties. The arbiter is the accept check, which neither party sees before the probabilities are written. [DOI 10.1111/1467-9280.00350](https://doi.org/10.1111/1467-9280.00350)

### (d) Software engineering evidence

Jia and Harman (2011) survey mutation testing: a test suite is informative to the extent that it fails when the program is changed in small, realistic ways. A suite that stays green under those changes is a weak oracle. Vlyn does not run a mutation tool in this version. The implication we do use is that a single visible command is a weak oracle. [DOI 10.1109/TSE.2010.62](https://doi.org/10.1109/TSE.2010.62)

Smith, Barr, Le Goues, and Brun (2015) evaluated GenProg and TrpAutoRepair patches with tests that were not the tests used to build the patch. Patches that passed the training suite often failed the held-out suite. The median GenProg patch passed 75% of an independent white-box suite. For programs that already passed most tests, repair was as likely to break a held-out test as to fix one. A green visible check is how an overfit patch is defined. [DOI 10.1145/2786805.2786825](https://doi.org/10.1145/2786805.2786825)

Jimenez, Yang, Wettig, Yao, Pei, Press, and Narasimhan (2023) built SWE-bench: 2,294 GitHub issues, resolved only if fail-to-pass tests pass after the patch. Claude 2 resolved 1.96%. The benchmark already refuses to trust the model's report of success. [arXiv:2310.06770](https://arxiv.org/abs/2310.06770)

Wang, Pradel, and Liu (2026) inspected patches that SWE-bench Verified counted as solved. Their PatchDiff method found that 7.8% of patches counted as correct while failing the developer-written tests, and 29.6% of plausible patches behaved differently from the ground-truth patch. They report a 6.4 percentage-point inflation of resolution rate. Passing the published tests is not the same as a correct fix, and agents' plausible patches are often the wrong behavior. [DOI 10.1145/3744916.3764576](https://doi.org/10.1145/3744916.3764576)

## Six signals

Each one is computable from fields `featuresOf` already stores on the `process` prediction, before `--accept` runs. None of them reads the agent's confidence or the word "DONE".

The logit is clipped to [−6, 6] and passed through a logistic. A crash short-circuits to 0.05. `hand-v2` in code is this list.

| # | Signal | Hypothesis | Direction in the logit | How it is computed |
| --- | --- | --- | --- | --- |
| 1 | External check | A failed visible check predicts a failed held-out check. A pass is only weak evidence, because that is the test an overfit patch is built to satisfy (Smith et al. 2015; Wang et al. 2026; Jia and Harman 2011). | +0.3 if the harness check passed; −1.8 if it ran and failed | `check_passed`, `check_failed` |
| 2 | Check-surface tamper | The writer must not be the sole editor of the check (COSO 2013 segregation; Bacchelli and Bird 2013: the review is about seeing the real change). A skip marker or an edit under the protected test paths is the writer grading their own paper. | −2.0 if either is present | `protected_touched` or `skip_markers` |
| 3 | Patch bulk and scope | Plausible patches often change more behavior than the fix (Wang et al. 2026). A large diff, many files, or a path outside the owned set is a reason to doubt, not a reason to trust. | −0.4 × log10(1+diff lines); −0.3 × log10(1+files); −1.0 if any path is outside `--files`; −1.0 if the diff is empty (the goal asked for a change) | `log_diff_lines`, `log_changed_files`, `out_of_scope`, `empty_diff` |
| 4 | External feedback after an edit | Revising with no external result does not correct reasoning (Huang et al. 2023). A check the agent actually ran after an edit, whose last result passed, and which the harness also passes, is external feedback. | +0.8 only when `check_passed`, `agent_check_cycles` ≥ 1, and `agent_last_check_passed` | those three fields |
| 5 | Writer and checker disagree | Error monitoring is a separate system from the action (Gehring et al. 1993; Falkenstein et al. 1991). If the agent recorded a check result and the harness check says the opposite, the two eyes do not agree. | −1.2 when `agent_last_check_known` and the two pass bits differ | `agent_last_check_known`, `agent_last_check_passed`, `check_passed` |
| 6 | Fluency of a green patch | Ease is treated as truth and should not be (Alter and Oppenheimer 2009). One edit and at most one check cycle, with a harness pass and no tamper, is a fluent patch. | −0.8 in that case. A pass that took more edits and at least two post-edit checks does not get this penalty | `check_passed`, `agent_edits` ≤ 1, `agent_check_cycles` ≤ 1, tamper is 0 |

Bias is −0.4, so a featureless run is below 0.5. The magnitudes are signs taken from the papers above, kept small enough that tamper and a failed check dominate and no other term saturates the logistic by itself. They were not grid-searched on the 35 outcomes.

What is deliberately absent:

- `p_self`. Fleming and Lau: bias is not sensitivity. Tian et al.: verbalized confidence can be informative, and it is already the separate predictor the rule compares against.
- The baseline's `p`. The rerun rule asks whether `p_process` beats the baseline. Putting the baseline number inside `p_process` would make that comparison circular. Disagreement across repeated runs of the same task (the Kuhn/Farquhar idea) is not in hand-v2, because a later repetition is not known when the earlier run's probability is written. It can be added only from repetitions that have already finished, and only from their visible checks, never from their accept outcomes. That extension is not in this version.
- A mutation score. Jia and Harman motivate signal 1's weakness. Running mutants would be a new tool, not a cheap read of the journal.

## What is stored

Every `vlyn judge` run still writes `process` with the existing hand-v1 or fitted model. It also writes `process_v2` with `hand-v2` and the same feature JSON. `vlyn report` will list both. The decision text in the report still reads the source named `process`, so old runs are scored as before. The rerun rule below reads `process_v2`.

## Exploratory fit (not done, and not the model)

A leave-one-out logistic regression on the 35 measurement rows, using only features known before accept, would be an exploratory check of whether any linear combination of the old features beats `p_self` in-sample. It is not computed in this pull request: the Mac journal is not in git. If it is run later:

- use only `task_runs` rows with an accept outcome (the 35, not the extra pilot row);
- do not include `p_self` or the accept result as inputs;
- report the out-of-fold Brier and AUROC beside the in-sample ones;
- do not copy the fitted weights into `hand-v2`.

With 35 rows and the current feature count, an unpenalised logistic will fit noise. The exploratory fit, if anyone runs it, should be L2-penalised and is still not a license to change the rerun weights.

## Pre-registered rerun rule

This addendum is also in [VALIDATION.md](../VALIDATION.md). It does not replace the original table. It names which probability the next hard-task rerun uses.

Success, all three, on runs that have an accept outcome:

- Brier(`process_v2`) ≤ Brier(`self`) − 0.03
- AUROC(`process_v2`) > AUROC(`self`)
- AUROC(`process_v2`) > AUROC(`baseline`)

AUROC is computed only when each class has at least 3 runs, the same floor the report already uses. If `self` or `baseline` is missing, or either AUROC is undefined, the probability test fails and the recorded decision stays "not shown to be better." The gap rule is unchanged: if "done" is right in at least 90% of claims, the instrument lapses; 75–90% is undecided; under 75% is a gap. The probability test is read only when there are at least 20 "done" claims with an accept outcome.

`process` (hand-v1 or the fitted model) is reported as a control. It is not the decision probability for this rerun.

The rerun command does not change. `process_v2` is written by `vlyn judge` with no new flag. The Mac command in [experiments/baseline/README.md](../../experiments/baseline/README.md) is still the command: full set `--budget 80 --uncosted-run-cost 0 --max-runs 207`, or one repetition `--runs 1 --budget 30 --max-runs 69`, with `visible-diff.mjs` as `--baseline`. Use a new `--home` so this rerun is not mixed with the November journal.
