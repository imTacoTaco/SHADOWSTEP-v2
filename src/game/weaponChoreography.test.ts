import assert from 'node:assert/strict';
import test from 'node:test';
import type { WeaponId } from './types';
import {
  HIT_VFX_SIGNATURES,
  NEUTRAL_CHOREOGRAPHY_POSE,
  evaluateChoreographyPose,
  resolveWeaponChoreographyId,
  type ChoreographyId,
  type ChoreographyPose,
} from './weaponChoreography';

function poseDistance(a: ChoreographyPose, b: ChoreographyPose): number {
  const vecDiff = (u: readonly [number, number, number], v: readonly [number, number, number]) =>
    Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]);
  return (
    Math.abs(a.rootSpinY - b.rootSpinY) +
    Math.abs(a.rootHopY - b.rootHopY) * 3.0 +
    Math.abs(a.rootLeanX - b.rootLeanX) +
    Math.abs(a.rootLeanZ - b.rootLeanZ) +
    vecDiff(a.torsoDelta, b.torsoDelta) +
    vecDiff(a.rightArmDelta, b.rightArmDelta) +
    vecDiff(a.leftArmDelta, b.leftArmDelta)
  );
}

test('every weapon has 4 genuinely distinct hit animations (Hit 1, Hit 2, Hit 3, Dash-Strike)', () => {
  const weapons: WeaponId[] = ['spectral_daggers', 'gravebreaker', 'void_reapers', 'rift_scythe'];

  for (const weapon of weapons) {
    const ids: ChoreographyId[] = [
      resolveWeaponChoreographyId(weapon, 1, false),
      resolveWeaponChoreographyId(weapon, 2, false),
      resolveWeaponChoreographyId(weapon, 3, false),
      resolveWeaponChoreographyId(weapon, 1, true),
    ];

    // All 4 IDs must be unique
    assert.equal(new Set(ids).size, 4, `${weapon} must map Hit 1/2/3/Dash to 4 unique choreography IDs`);

    // Evaluate mid-strike pose (t = 0.45) and verify every pair differs substantially
    const poses = ids.map((id) => evaluateChoreographyPose(id, 0.45));
    for (let i = 0; i < poses.length; i++) {
      assert.ok(
        poseDistance(poses[i], NEUTRAL_CHOREOGRAPHY_POSE) > 0.85,
        `${ids[i]} must produce a bold non-neutral skeletal silhouette`
      );
      for (let j = i + 1; j < poses.length; j++) {
        const dist = poseDistance(poses[i], poses[j]);
        assert.ok(
          dist > 1.0,
          `${ids[i]} and ${ids[j]} must have clearly distinct animations (distance=${dist.toFixed(2)})`
        );
      }
    }

    // Verify every hit also has a distinct VFX shape & color/style signature
    const sigs = ids.map((id) => HIT_VFX_SIGNATURES[id]);
    const shapes = new Set(sigs.map((s) => s.shape));
    assert.equal(shapes.size, 4, `${weapon} must have 4 distinct VFX shapes across Hit 1/2/3/Dash`);
  }
});

test('choreography curves return cleanly to neutral at t=0 and t=1 and feature acrobatic spins/leaps', () => {
  assert.deepEqual(evaluateChoreographyPose('sd_hit1', 0), NEUTRAL_CHOREOGRAPHY_POSE);
  assert.deepEqual(evaluateChoreographyPose('sd_hit1', 1), NEUTRAL_CHOREOGRAPHY_POSE);

  // Hit 2 spins 360°, Hit 3 leaps airborne, Dash-Strike lunges low forward
  const sd2Spin = evaluateChoreographyPose('sd_hit2', 0.5).rootSpinY;
  const sd3Hop = evaluateChoreographyPose('sd_hit3', 0.38).rootHopY;
  const sdDashLean = evaluateChoreographyPose('sd_dash', 0.34).rootLeanX;
  assert.ok(Math.abs(sd2Spin) > 3.5, `sd_hit2 should perform a dramatic body spin (got ${sd2Spin})`);
  assert.ok(sd3Hop > 0.45, `sd_hit3 should perform an airborne execution hop (got ${sd3Hop})`);
  assert.ok(sdDashLean > 0.35, `sd_dash should lunge sharply forward (got ${sdDashLean})`);

  // Gravebreaker Hit 3 leaps high overhead, Rift Scythe Hit 2 spins 360°
  assert.ok(evaluateChoreographyPose('gb_hit3', 0.34).rootHopY > 0.6);
  assert.ok(Math.abs(evaluateChoreographyPose('rs_hit2', 0.48).rootSpinY) > 3.5);

  // Greater Call levitates higher than Partial Call
  const partialHop = evaluateChoreographyPose('hades_call_partial', 0.44).rootHopY;
  const greaterHop = evaluateChoreographyPose('hades_call_greater', 0.42).rootHopY;
  assert.ok(greaterHop > partialHop && greaterHop > 0.55);
});
