import assert from 'node:assert/strict';
import test from 'node:test';
import { computeLocalHitDirection } from './enemyAi';
import { evaluateBackstab } from './hadesGameplay';
import {
  CHAPEL_PILLARS,
  PLAYER_RADIUS,
  findSafeBlinkDestination,
  groundHeightAt,
  isBlockedByCollider,
} from './physics';
import {
  SHADOW_BLINK_COMBO_STAGES,
  SHADOW_BLINK_COMBO_TOTAL_DURATION,
  createShadowBlinkComboState,
  shouldApplyThrowMark,
  stepShadowBlinkCombo,
} from './shadowBlinkCombo';
import {
  HIT_VFX_SIGNATURES,
  NEUTRAL_CHOREOGRAPHY_POSE,
  evaluateChoreographyPose,
} from './weaponChoreography';

test('shouldApplyThrowMark reliably marks enemies on first hit, target switch, and center blade', () => {
  // No existing mark -> any blade marks immediately
  assert.equal(
    shouldApplyThrowMark({
      currentMarkedId: null,
      hitEnemyId: 'enemy-a',
      bladeIndex: 0,
      bladeCount: 3,
      castHitCount: 1,
    }),
    true
  );

  // Already marked enemy-a, throw hits new enemy-b first with a side blade -> switches mark cleanly!
  assert.equal(
    shouldApplyThrowMark({
      currentMarkedId: 'enemy-a',
      hitEnemyId: 'enemy-b',
      bladeIndex: 0,
      bladeCount: 3,
      castHitCount: 1,
    }),
    true
  );

  // 5-blade throw hitting a 2nd enemy with the center blade (index 2) prioritizes center target
  assert.equal(
    shouldApplyThrowMark({
      currentMarkedId: 'enemy-a',
      hitEnemyId: 'enemy-c',
      bladeIndex: 2,
      bladeCount: 5,
      castHitCount: 2,
    }),
    true
  );

  // Side blade on a secondary enemy does not steal mark away from center/primary enemy
  assert.equal(
    shouldApplyThrowMark({
      currentMarkedId: 'enemy-a',
      hitEnemyId: 'enemy-d',
      bladeIndex: 4,
      bladeCount: 5,
      castHitCount: 2,
    }),
    false
  );
});

test('findSafeBlinkDestination with targetYaw teleports directly behind enemy back for guaranteed Backstab', () => {
  const enemyPos = { x: 0, y: 0, z: 30 };
  const playerPos = { x: 0, y: 0, z: 40 };
  const orientations = [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.35];

  for (const enemyYaw of orientations) {
    const dest = findSafeBlinkDestination(playerPos, enemyPos, 0.65, PLAYER_RADIUS, enemyYaw);
    assert.notEqual(groundHeightAt(dest.x, dest.z, dest.y + 0.4), null);
    assert.equal(isBlockedByCollider(dest.x, dest.y, dest.z, PLAYER_RADIUS), false);

    const localHit = computeLocalHitDirection(enemyYaw, enemyPos.x, enemyPos.z, dest.x, dest.z);
    const backstab = evaluateBackstab(localHit.frontBack);
    assert.equal(
      backstab.isBackstab,
      true,
      `Expected guaranteed backstab behind yaw=${enemyYaw.toFixed(2)}, got frontBack=${localHit.frontBack.toFixed(2)}`
    );
    assert.ok(
      localHit.frontBack < -0.9,
      `Expected landing squarely behind enemy back (frontBack < -0.9), got ${localHit.frontBack.toFixed(2)}`
    );
  }
});

test('findSafeBlinkDestination with targetYaw avoids pillars directly behind target while staying safe', () => {
  const pillar = CHAPEL_PILLARS[2]; // (-8.6, 6.8), radius 1.15
  // Enemy standing just east of pillar, facing east (yaw = -PI/2 -> back points west directly into pillar!)
  const enemyPos = { x: pillar.x + pillar.radius + 0.72, y: 0, z: pillar.z };
  const playerPos = { x: enemyPos.x + 5.0, y: 0, z: enemyPos.z };

  const dest = findSafeBlinkDestination(playerPos, enemyPos, 0.65, PLAYER_RADIUS, -Math.PI / 2);
  assert.notEqual(groundHeightAt(dest.x, dest.z, dest.y + 0.4), null);
  assert.equal(isBlockedByCollider(dest.x, dest.y, dest.z, PLAYER_RADIUS), false);
});

test('Shadow Blink 3-hit arrival combo fires all 3 escalating strikes and detonates Mark on the finisher', () => {
  const combo = createShadowBlinkComboState('sentinel-1', 1);

  // Arrival frame (dt = 0) immediately triggers Strike 1 (Shadow Backstab, keeps Mark primed)
  const s0 = stepShadowBlinkCombo(combo, 0);
  assert.equal(s0.triggeredStages.length, 1);
  assert.equal(s0.triggeredStages[0].index, 1);
  assert.equal(s0.triggeredStages[0].consumesMark, false);
  assert.equal(s0.finished, false);

  // Advance to Strike 2 (Phantom Cyclone)
  const s1 = stepShadowBlinkCombo(combo, 0.14);
  assert.equal(s1.triggeredStages.length, 1);
  assert.equal(s1.triggeredStages[0].index, 2);
  assert.equal(s1.triggeredStages[0].consumesMark, false);
  assert.equal(s1.finished, false);

  // Advance to Strike 3 (Umbral X-Detonation -> consumes Mark!)
  const s2 = stepShadowBlinkCombo(combo, 0.14);
  assert.equal(s2.triggeredStages.length, 1);
  assert.equal(s2.triggeredStages[0].index, 3);
  assert.equal(s2.triggeredStages[0].consumesMark, true);
  assert.equal(s2.finished, false);

  // Advance past total combo duration -> cleanly finishes
  const sEnd = stepShadowBlinkCombo(combo, SHADOW_BLINK_COMBO_TOTAL_DURATION);
  assert.equal(sEnd.triggeredStages.length, 0);
  assert.equal(sEnd.finished, true);

  // Verify all 3 stages have distinct choreography poses and VFX signatures
  const shapes = new Set(SHADOW_BLINK_COMBO_STAGES.map((st) => HIT_VFX_SIGNATURES[st.choreoId].shape));
  assert.equal(shapes.size, 3);
  assert.ok(Math.abs(evaluateChoreographyPose('blink_combo_2', 0.48).rootSpinY) > 3.5);
  assert.ok(evaluateChoreographyPose('blink_combo_3', 0.36).rootHopY > 0.45);
  assert.notDeepEqual(evaluateChoreographyPose('blink_combo_1', 0.4), NEUTRAL_CHOREOGRAPHY_POSE);
});
