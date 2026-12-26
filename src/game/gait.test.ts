import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_LEG, cyclePerMetre, footPhase, hipDrop, legPose, type LegPose } from './gait';

test('a planted foot stays where it was put, from a stroll to a sprint', () => {
  const s = DEFAULT_LEG;
  for (const v of [0.8, 1.25, 1.8, 2.6, 3.2, 4.5, 6.6]) {
    const dt = 1 / 240;
    let wc = 0;
    let x = 0;
    let anchor: number | null = null;
    let worst = 0;
    let lowest = 0;
    let planted = 0;
    const out: LegPose = { hip: 0, knee: 0, foot: 0 };
    for (let i = 0; i < 960; i++) {
      wc += v * dt * cyclePerMetre(v);
      x += v * dt;
      const drop = hipDrop(wc, v);
      legPose(s, footPhase(wc, true), v, drop, out);
      const hipY = s.thigh + s.shin + s.ankle + drop;
      const a = -out.hip;
      const b = -(out.hip + out.knee);
      const f = out.foot;
      const ankleZ = s.thigh * Math.sin(a) + s.shin * Math.sin(b);
      const ankleY = hipY - s.thigh * Math.cos(a) - s.shin * Math.cos(b);
      const toeZ = x + ankleZ + s.ball * Math.cos(f) - s.ankle * Math.sin(f);
      const toeY = ankleY - s.ball * Math.sin(f) - s.ankle * Math.cos(f);
      lowest = Math.min(lowest, toeY);
      if (Math.abs(toeY) < 0.012 && f >= 0) {
        planted++;
        if (anchor === null) anchor = toeZ;
        worst = Math.max(worst, Math.abs(toeZ - anchor));
      } else if (toeY > 0.03) anchor = null;
      assert.ok(out.knee > -0.02 && out.knee < 2.4, `knee ${out.knee} at ${v} m/s`);
    }
    assert.ok(planted > 100, `foot barely touches down at ${v} m/s`);
    assert.ok(worst < (v > 5 ? 0.1 : 0.07), `foot slid ${worst.toFixed(3)} m at ${v} m/s`);
    assert.ok(lowest > -0.045, `foot sank ${lowest.toFixed(3)} m at ${v} m/s`);
  }
});
