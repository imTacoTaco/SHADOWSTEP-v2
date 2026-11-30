import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HADES_CAMERA_CONFIG,
  HADES_MOVEMENT_TUNING,
  THIRD_PERSON_CAMERA_CONFIG,
  computeIsometricCameraPose,
  computeThirdPersonCameraPose,
  computeScreenSpaceMoveVector,
  intersectRayWithFloorPlane,
  resolveHadesCursorAim,
  evaluateBackstab,
  evaluateWallSlam,
  evaluateNearMissDodge,
  createChamberClearSlowMoState,
  triggerChamberClearSlowMo,
  stepChamberClearSlowMo,
} from './hadesGameplay.ts';

test('computeIsometricCameraPose frames 3/4 isometric height with clamped cursor look-ahead', () => {
  const basePose = computeIsometricCameraPose({
    playerX: 0,
    playerY: 0,
    playerZ: 0,
    cursorWorldX: 0,
    cursorWorldZ: 0,
    hasCursorTarget: false,
    isHub: false,
  });

  assert.ok(basePose.cameraY > 12, `Expected elevated isometric cameraY, got ${basePose.cameraY}`);
  assert.equal(basePose.distance, HADES_CAMERA_CONFIG.combatDistance);
  assert.equal(basePose.fov, HADES_CAMERA_CONFIG.fov);

  const farLookPose = computeIsometricCameraPose({
    playerX: 0,
    playerY: 0,
    playerZ: 0,
    cursorWorldX: 50,
    cursorWorldZ: 0,
    hasCursorTarget: true,
    isHub: false,
  });
  assert.ok(
    Math.abs(farLookPose.targetX - HADES_CAMERA_CONFIG.lookAheadMax) < 1e-4,
    'Look-ahead must clamp to lookAheadMax',
  );

  const slowMoPose = computeIsometricCameraPose({
    playerX: 0,
    playerY: 0,
    playerZ: 0,
    cursorWorldX: 10,
    cursorWorldZ: 0,
    hasCursorTarget: true,
    isHub: false,
    slowMoFocus: 1.0,
  });
  assert.ok(slowMoPose.distance < basePose.distance - 1.5, 'Slow-mo should zoom camera closer');
  assert.ok(slowMoPose.fov < basePose.fov, 'Slow-mo should tighten FOV slightly');
});

test('computeScreenSpaceMoveVector maps WASD cleanly along isometric yaw basis', () => {
  const yaw = HADES_CAMERA_CONFIG.yaw;
  const up = computeScreenSpaceMoveVector(0, 1, yaw);
  const right = computeScreenSpaceMoveVector(1, 0, yaw);
  const diag = computeScreenSpaceMoveVector(1, 1, yaw);

  // Up and right must be unit length and orthogonal
  assert.ok(Math.abs(Math.hypot(up.x, up.z) - 1) < 1e-6);
  assert.ok(Math.abs(Math.hypot(right.x, right.z) - 1) < 1e-6);
  assert.ok(Math.abs(up.x * right.x + up.z * right.z) < 1e-6);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.z) - 1) < 1e-6);

  // Up moves into negative Z (north/screen-up)
  assert.ok(up.z < -0.9);
  assert.ok(right.x > 0.9);
});

test('intersectRayWithFloorPlane intersects angled downward rays and rejects parallel/upward rays', () => {
  const hit = intersectRayWithFloorPlane(
    { x: 0, y: 10, z: 10 },
    { x: 0, y: -0.70710678, z: -0.70710678 },
    0,
  );
  assert.ok(hit !== null);
  assert.ok(Math.abs(hit.x) < 1e-4);
  assert.ok(Math.abs(hit.z) < 1e-4);
  assert.equal(hit.y, 0);

  const upward = intersectRayWithFloorPlane({ x: 0, y: 10, z: 10 }, { x: 0, y: 0.5, z: -0.5 }, 0);
  assert.equal(upward, null);

  const parallel = intersectRayWithFloorPlane({ x: 0, y: 10, z: 10 }, { x: 1, y: 0, z: 0 }, 0);
  assert.equal(parallel, null);
});

test('resolveHadesCursorAim aims directly at floor cursor and softly snaps to nearby enemies', () => {
  const enemies = [
    { id: 'e1', x: 5.0, z: 0.4, radius: 0.5 },
    { id: 'e2', x: -8.0, z: -8.0, radius: 0.5 },
  ];

  // Cursor hovering near e1 snaps onto e1
  const snapped = resolveHadesCursorAim(0, 0, 5.6, 0.9, 0, enemies);
  assert.equal(snapped.snappedEnemyId, 'e1');
  assert.equal(snapped.aimX, 5.0);
  assert.equal(snapped.aimZ, 0.4);

  // Cursor pointing far away from any enemy aims freely at cursor
  const freeAim = resolveHadesCursorAim(0, 0, 0, -7, 0, enemies);
  assert.equal(freeAim.snappedEnemyId, null);
  assert.ok(Math.abs(freeAim.dirX) < 1e-5);
  assert.ok(Math.abs(freeAim.dirZ + 1) < 1e-5);
});

test('evaluateBackstab grants +50% damage when attacking behind an enemy', () => {
  const behind = evaluateBackstab(-0.72);
  assert.equal(behind.isBackstab, true);
  assert.equal(behind.damageMultiplier, 1.5);

  const front = evaluateBackstab(0.65);
  assert.equal(front.isBackstab, false);
  assert.equal(front.damageMultiplier, 1.0);

  const ineligible = evaluateBackstab(-0.9, { eligible: false });
  assert.equal(ineligible.isBackstab, false);
  assert.equal(ineligible.damageMultiplier, 1.0);
});

test('evaluateWallSlam triggers bonus damage + stagger on high-speed wall impact during knockback', () => {
  const slam = evaluateWallSlam({
    collided: true,
    knockbackActive: true,
    impactSpeed: 12.0,
    wallSlamCooldown: 0,
  });
  assert.equal(slam.triggered, true);
  assert.ok(slam.bonusDamage >= 24 && slam.bonusDamage <= 44);
  assert.equal(slam.bonusPoise, 38);
  assert.ok(slam.nextCooldownSec > 0.3);

  // Blocked if on cooldown or moving slowly
  const onCd = evaluateWallSlam({
    collided: true,
    knockbackActive: true,
    impactSpeed: 12.0,
    wallSlamCooldown: 0.2,
  });
  assert.equal(onCd.triggered, false);

  const slow = evaluateWallSlam({
    collided: true,
    knockbackActive: true,
    impactSpeed: 3.2,
    wallSlamCooldown: 0,
  });
  assert.equal(slow.triggered, false);
});

test('evaluateNearMissDodge triggers once per dash window with cooldown gating', () => {
  const dodged = evaluateNearMissDodge({ isDashing: true, nearMissCooldown: 0 });
  assert.equal(dodged.triggered, true);
  assert.ok(dodged.hitstopSec > 0.02);
  assert.ok(dodged.nextCooldownSec > 0.3);

  const gated = evaluateNearMissDodge({ isDashing: true, nearMissCooldown: 0.2 });
  assert.equal(gated.triggered, false);

  const notDashing = evaluateNearMissDodge({ isDashing: false, nearMissCooldown: 0 });
  assert.equal(notDashing.triggered, false);
});

test('ChamberClearSlowMo plays dramatic slow-motion beat and resolves pending trigger once', () => {
  const state = createChamberClearSlowMoState();
  assert.equal(state.active, false);

  triggerChamberClearSlowMo(state, 'chamber_clear', 0.5);
  assert.equal(state.active, true);

  const early = stepChamberClearSlowMo(state, 0.1);
  assert.equal(early.timeScale, 0.2);
  assert.equal(early.completedTrigger, null);
  assert.ok(early.focusWeight > 0);

  const late = stepChamberClearSlowMo(state, 0.32); // 0.42 / 0.50 -> easing out
  assert.ok(late.timeScale > 0.2 && late.timeScale < 0.8);
  assert.equal(late.completedTrigger, null);

  const done = stepChamberClearSlowMo(state, 0.12); // >= 0.50
  assert.equal(done.completedTrigger, 'chamber_clear');
  assert.equal(done.timeScale, 1.0);
  assert.equal(state.active, false);

  // Subsequent ticks remain normal speed with no duplicate trigger
  const after = stepChamberClearSlowMo(state, 0.1);
  assert.equal(after.completedTrigger, null);
  assert.equal(after.timeScale, 1.0);
});

test('HADES_MOVEMENT_TUNING provides snappy Hades pacing constants', () => {
  assert.ok(HADES_MOVEMENT_TUNING.baseRunSpeed >= 8.0);
  assert.ok(HADES_MOVEMENT_TUNING.dashSpeed >= 19.0);
  assert.ok(HADES_MOVEMENT_TUNING.dashBufferWindow >= 0.1);
  assert.ok(HADES_MOVEMENT_TUNING.dashStrikeCancelAfterSec < HADES_MOVEMENT_TUNING.dashDuration);
});

test('computeThirdPersonCameraPose keeps eye-level 3rd-person framing with wall clamp and slow-mo zoom', () => {
  const pose = computeThirdPersonCameraPose({
    playerX: 0,
    playerY: 0,
    playerZ: 0,
    yaw: 0,
    pitch: THIRD_PERSON_CAMERA_CONFIG.defaultPitch,
    isHub: false,
  });

  // Behind player (+Z), slightly over right shoulder (+X), looking forward (-Z), eye-level height (< 4m)
  assert.ok(pose.cameraZ > 4.5, `Expected camera behind player (+Z), got ${pose.cameraZ}`);
  assert.ok(pose.cameraX > 0.2, `Expected slight right-shoulder offset, got ${pose.cameraX}`);
  assert.ok(pose.cameraY > 1.8 && pose.cameraY < 4.0, `Expected 3rd-person height, got ${pose.cameraY}`);
  assert.ok(pose.targetZ < -5, `Expected look target forward (-Z), got ${pose.targetZ}`);
  assert.equal(pose.fov, THIRD_PERSON_CAMERA_CONFIG.fov);

  const clamped = computeThirdPersonCameraPose({
    playerX: 0,
    playerY: 0,
    playerZ: 0,
    yaw: 0,
    pitch: THIRD_PERSON_CAMERA_CONFIG.defaultPitch,
    isHub: false,
    maxUnobstructedDistance: 2.5,
  });
  assert.equal(clamped.distance, 2.5);

  const slowMo = computeThirdPersonCameraPose({
    playerX: 0,
    playerY: 0,
    playerZ: 0,
    yaw: 0,
    pitch: THIRD_PERSON_CAMERA_CONFIG.defaultPitch,
    isHub: false,
    slowMoFocus: 1.0,
  });
  assert.ok(slowMo.distance < pose.distance, 'Slow-mo should zoom 3rd-person camera in');
  assert.ok(slowMo.fov < pose.fov, 'Slow-mo should tighten 3rd-person FOV');

  const dashing = computeThirdPersonCameraPose({
    playerX: 0,
    playerY: 0,
    playerZ: 0,
    yaw: 0,
    pitch: THIRD_PERSON_CAMERA_CONFIG.defaultPitch,
    isHub: false,
    isDashing: true,
  });
  assert.ok(dashing.fov > pose.fov, 'Dash should give crisp FOV boost');
});
