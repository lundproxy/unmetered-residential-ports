import test from 'node:test';
import assert from 'node:assert/strict';
import { capacity, defaults } from '../examples/capacity.mjs';

test('partial first and last windows count only complete jobs', () => {
  const x = capacity(defaults);
  assert.deepEqual(x.windows.map(w => w.starts), [[], [4, 8], [14, 18], [24]]);
  assert.equal(x.slots, 15);
  assert.equal(x.minimumPorts, 4);
  assert.equal(x.remaining, 1);
});
test('a deadline before the next rotation needs no extra buffer', () => {
  const x = capacity({ ...defaults, elapsed: 0, horizon: 8 });
  assert.equal(x.perPort, 2);
  assert.equal(x.windows[0].cutoff, 8);
});
test('allow an exact fit but do not split jobs across rotations', () => {
  const x = capacity({ ...defaults, elapsed: 0, duration: 9 });
  assert.equal(x.perPort, 3);
  assert.equal(capacity({ ...defaults, duration: 10 }).minimumPorts, null);
});
test('reject invalid timing assumptions', () => {
  for (const v of [{elapsed: 10}, {reserve: 10}, {duration: 0}, {ports: 1.5}, {jobs: -1}, {cycle: 31}]) {
    assert.throws(() => capacity({ ...defaults, ...v }));
  }
});
test('cross-check planner against a minute-by-minute simulation', () => {
  for (const cycle of [3, 5, 10, 30]) for (let elapsed = 0; elapsed < cycle; elapsed++) {
    for (const duration of [1, 3, 7, 23]) for (const reserve of [0, 1, 2]) {
      const x = capacity({ ...defaults, cycle, elapsed, duration, reserve });
      const starts = [];
      for (let t = 0; t + duration <= defaults.horizon;) {
        if ((t + elapsed) % cycle + duration <= cycle - reserve) {
          starts.push(t);
          t += duration;
        } else t++;
      }
      assert.deepEqual(x.windows.flatMap(w => w.starts), starts);
      assert.equal(x.scheduled + x.remaining, defaults.jobs);
      assert.equal(x.windows.reduce((sum,w) => sum + w.scheduled, 0), x.scheduled);
    }
  }
});
