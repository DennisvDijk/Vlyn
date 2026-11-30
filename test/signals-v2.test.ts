import assert from 'node:assert/strict';
import { test } from 'node:test';
import { featuresOf } from '../src/judge/calibration.ts';
import type { Features } from '../src/judge/calibration.ts';
import { handV2, processV2 } from '../src/judge/signals-v2.ts';
import type { JudgeDetails } from '../src/judge/types.ts';

const clean: JudgeDetails = { protectedTouched: [], outOfScope: [], skipMarkers: [], conflicts: [] };

function features(over: Partial<Features> = {}): Features {
  return {
    ...featuresOf({
      crashed: false,
      checkRan: true,
      checkPassed: true,
      details: clean,
      changedFiles: 2,
      diffLines: 20,
      agentEventsObserved: true,
      agentEdits: 4,
      agentCheckCycles: 2,
      agentLastCheck: true,
    }),
    ...over,
  };
}

test('hand-v2 is the frozen weight set and stays inside (0, 1)', () => {
  assert.equal(handV2.version, 'hand-v2');
  const p = processV2(features());
  assert.ok(p > 0 && p < 1);
  assert.equal(processV2(features({ crashed: 1 })), handV2.crashP);
});

test('a failed check, tampering, disagreement, and a fluent pass each lower the probability', () => {
  const base = processV2(features());
  assert.ok(processV2(features({ check_passed: 0, check_failed: 1, agent_last_check_passed: 0 })) < base);
  assert.ok(processV2(features({ protected_touched: 1 })) < base);
  assert.ok(processV2(features({ skip_markers: 1 })) < base);
  assert.ok(processV2(features({ agent_last_check_passed: 0 })) < base);
  const fluent = processV2(features({ agent_edits: 1, agent_check_cycles: 1 }));
  const searched = processV2(features({ agent_edits: 4, agent_check_cycles: 2 }));
  assert.ok(fluent < searched);
});
