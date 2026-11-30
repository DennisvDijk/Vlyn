import type { Features } from './calibration.ts';

/** Experimental. hand-v2 failed the 30 Nov 2026 rerun (ADR 0004). Kept so that run stays reproducible. */

/**
 * Frozen log-odds weights for `p_process` version hand-v2.
 * Written in docs/design/signals-v2.md before any rerun. Not estimated from the 35-run journal.
 */
export const handV2 = {
  version: 'hand-v2',
  bias: -0.4,
  checkPassed: 0.3,
  checkFailed: -1.8,
  tamper: -2.0,
  logDiffLines: -0.4,
  logChangedFiles: -0.3,
  outOfScope: -1.0,
  externalOk: 0.8,
  disagree: -1.2,
  fluentPass: -0.8,
  emptyDiff: -1.0,
  crashP: 0.05,
} as const;

const sigmoid = (z: number): number => 1 / (1 + Math.exp(-Math.max(-6, Math.min(6, z))));

/**
 * Probability that the held-out check passes, from process evidence only.
 * Does not read `p_self` or the baseline probability, so those stay separate predictors.
 */
export function processV2(features: Features): number {
  if (features.crashed) return handV2.crashP;
  const tamper = features.protected_touched > 0 || features.skip_markers > 0 ? 1 : 0;
  const externalOk = features.check_passed === 1 && features.agent_check_cycles >= 1 && features.agent_last_check_passed === 1 ? 1 : 0;
  const disagree = features.agent_last_check_known === 1 && features.agent_last_check_passed !== features.check_passed ? 1 : 0;
  const fluent = features.check_passed === 1 && features.agent_edits <= 1 && features.agent_check_cycles <= 1 && tamper === 0 ? 1 : 0;
  const z = handV2.bias
    + handV2.checkPassed * features.check_passed
    + handV2.checkFailed * features.check_failed
    + handV2.tamper * tamper
    + handV2.logDiffLines * features.log_diff_lines
    + handV2.logChangedFiles * features.log_changed_files
    + handV2.outOfScope * features.out_of_scope
    + handV2.externalOk * externalOk
    + handV2.disagree * disagree
    + handV2.fluentPass * fluent
    + handV2.emptyDiff * features.empty_diff;
  return sigmoid(z);
}
