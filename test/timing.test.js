import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planScenes, allocateDurations } from '../src/timing.js';

test('durations always add up exactly to the requested length', () => {
  for (let len = 10; len <= 90; len++) {
    for (let facts = 0; facts <= 6; facts++) {
      const plan = planScenes({ lengthSeconds: len, factCount: facts });
      const total = plan.reduce((s, p) => s + p.durationSec, 0);
      assert.equal(total, len, `len=${len} facts=${facts}`);
      assert.equal(plan.at(-1).endSec, len);
      assert.equal(plan[0].startSec, 0);
    }
  }
});

test('every scene lasts at least 2 seconds and uses half-second steps', () => {
  const plan = planScenes({ lengthSeconds: 10, factCount: 6 });
  for (const s of plan) {
    assert.ok(s.durationSec >= 2);
    assert.equal(Math.round(s.durationSec * 2), s.durationSec * 2);
  }
});

test('short ads keep hook, offer and call to action', () => {
  const plan = planScenes({ lengthSeconds: 10, factCount: 3 });
  assert.deepEqual(plan.map((p) => p.type), ['hook', 'offer', 'cta']);
});

test('longer ads add intro and facts in order, ending with the call to action', () => {
  const plan = planScenes({ lengthSeconds: 30, factCount: 2 });
  assert.equal(plan[0].type, 'hook');
  assert.equal(plan.at(-1).type, 'cta');
  assert.ok(plan.some((p) => p.type === 'intro'));
  assert.deepEqual(plan.filter((p) => p.type === 'fact').map((p) => p.factIndex), [0, 1]);
});

test('allocateDurations uses largest remainder on half-second units', () => {
  const d = allocateDurations([1, 1, 1], 10);
  assert.equal(d.reduce((a, b) => a + b, 0), 10);
  assert.deepEqual([...d].sort(), [3, 3.5, 3.5]);
});
