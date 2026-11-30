import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAPEL_PILLARS,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  SANCTUARY_GATE_POS,
  SANCTUM_BARRIER_Z,
  findSafeBlinkDestination,
  groundHeightAt,
  isBlockedByCollider,
  isSanctumBarrierSolid,
  raycastEnvironmentDistance,
  resolveHorizontalMovement,
  setSanctumBarrierSolid,
} from './physics';

test('player spawn sits on valid walkable portico floor with clear corridor north across all regions', () => {
  setSanctumBarrierSolid(false);
  const spawnY = groundHeightAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z, 0);
  assert.equal(spawnY, 0);
  assert.equal(isBlockedByCollider(PLAYER_SPAWN.x, 0, PLAYER_SPAWN.z, PLAYER_RADIUS), false);

  // Continuous path from Forsaken Entrance (z=48) through Cloister & Sanctum (skirting central altar) to Abyssal Gate (z=-104)
  let currentY = 0;
  for (let z = 48; z >= -104; z -= 1.5) {
    const x = z <= -42 && z >= -48 ? 3.5 : 0;
    const h = groundHeightAt(x, z, currentY + 0.35);
    assert.notEqual(h, null, `expected continuous walkable floor along path at (${x}, ${z})`);
    assert.equal(
      isBlockedByCollider(x, h!, z, PLAYER_RADIUS),
      false,
      `expected clear path at (${x}, ${z})`
    );
    currentY = h!;
  }
  assert.equal(groundHeightAt(SANCTUARY_GATE_POS.x, SANCTUARY_GATE_POS.z, 3.0), 2.4);
  setSanctumBarrierSolid(true);
});

test('sanctuary stairs, cloister ramps, and abyssal causeway stairs elevate walkable ground smoothly', () => {
  const baseFloor = groundHeightAt(0, -14.0, 0);
  const midStair = groundHeightAt(0, -15.9, 0.5);
  const daisFloor = groundHeightAt(0, -20.0, 1.2);
  assert.equal(baseFloor, 0);
  assert.ok(midStair !== null && midStair > 0.4 && midStair < 0.85);
  assert.equal(daisFloor, 1.2);

  // West gallery south ramp ascends from z=7.8 (y=0) to z=3.2 (y=1.6)
  const rampStart = groundHeightAt(-13.8, 7.6, 0);
  const rampMid = groundHeightAt(-13.8, 5.5, 0.8);
  const galleryTop = groundHeightAt(-13.8, -2.0, 1.6);
  assert.ok(rampStart !== null && rampStart < 0.2);
  assert.ok(rampMid !== null && rampMid > 0.6 && rampMid < 1.1);
  assert.equal(galleryTop, 1.6);

  // North cloister descent ramp descends smoothly from z=-10.8 (y=1.6) to z=-14.2 (y=0)
  const northRampMid = groundHeightAt(-13.8, -12.5, 1.2);
  assert.ok(northRampMid !== null && northRampMid > 0.4 && northRampMid < 1.3);

  // Abyssal causeway stairs ascend smoothly from Sanctum (y=1.2) to Abyssal Gate Arena (y=2.4)
  const causewayFloor = groundHeightAt(0, -66.0, 1.2);
  const abyssalMid = groundHeightAt(0, -71.5, 1.8);
  const abyssalArena = groundHeightAt(0, -86.0, 2.4);
  assert.equal(causewayFloor, 1.2);
  assert.ok(abyssalMid !== null && abyssalMid > 1.5 && abyssalMid < 2.2);
  assert.equal(abyssalArena, 2.4);
});

test('optional exploration alcoves (Ossuary, Reliquary Bridge, Scriptorium) are walkable and clear', () => {
  // Region 1 West Ossuary Alcove
  assert.equal(groundHeightAt(-13.6, 38.0, 0.2), 0);
  assert.equal(isBlockedByCollider(-13.6, 0, 38.0, PLAYER_RADIUS), false);

  // Region 2 East Reliquary Bridge & Balcony
  assert.equal(groundHeightAt(18.0, -5.0, 1.6), 1.6);
  assert.equal(groundHeightAt(22.8, -5.0, 1.6), 1.6);
  assert.equal(isBlockedByCollider(22.8, 1.6, -5.0, PLAYER_RADIUS), false);

  // Region 3 West Scriptorium Nook
  assert.equal(groundHeightAt(-22.2, -49.0, 1.2), 1.2);
  assert.equal(isBlockedByCollider(-22.2, 1.2, -49.0, PLAYER_RADIUS), false);
});

test('dynamic Sanctum Barrier blocks passage when locked and opens cleanly when unlocked', () => {
  setSanctumBarrierSolid(true);
  assert.equal(isSanctumBarrierSolid(), true);
  assert.equal(isBlockedByCollider(0, 1.2, SANCTUM_BARRIER_Z, PLAYER_RADIUS), true);
  const blockedMove = resolveHorizontalMovement(0, 1.2, -59.2, 0, -3.5, PLAYER_RADIUS, true);
  assert.equal(blockedMove.collided, true);
  assert.ok(blockedMove.z > SANCTUM_BARRIER_Z, `expected barrier to halt player north of z=${SANCTUM_BARRIER_Z}, got ${blockedMove.z}`);

  setSanctumBarrierSolid(false);
  assert.equal(isSanctumBarrierSolid(), false);
  assert.equal(isBlockedByCollider(0, 1.2, SANCTUM_BARRIER_Z, PLAYER_RADIUS), false);
  const openMove = resolveHorizontalMovement(0, 1.2, -59.2, 0, -3.5, PLAYER_RADIUS, true);
  assert.equal(openMove.collided, false);
  assert.ok(openMove.z < SANCTUM_BARRIER_Z - 1.0, `expected player to pass cleanly through unlocked barrier, got ${openMove.z}`);
  setSanctumBarrierSolid(true);
});

test('horizontal movement slides out of pillars and refuses to walk into abyss void', () => {
  const pillar = CHAPEL_PILLARS[2]; // (-8.6, 6.8), radius 1.15
  const res = resolveHorizontalMovement(
    pillar.x + 2.0,
    0,
    pillar.z,
    -1.8,
    0,
    PLAYER_RADIUS,
    true
  );
  assert.equal(res.collided, true);
  const distFromPillar = Math.hypot(res.x - pillar.x, res.z - pillar.z);
  assert.ok(distFromPillar >= pillar.radius + PLAYER_RADIUS - 0.01);

  // Abyss outside bridge returns null groundHeightAt
  assert.equal(groundHeightAt(9.0, 15.0, 0), null);
  const bridgeEdge = resolveHorizontalMovement(4.6, 0, 15.0, 3.0, 0, PLAYER_RADIUS, true);
  assert.equal(bridgeEdge.collided, true);
  assert.ok(bridgeEdge.x <= 5.05);
});

test('findSafeBlinkDestination never places player inside a pillar or over the abyss', () => {
  const pillar = CHAPEL_PILLARS[2]; // (-8.6, 6.8), radius 1.15
  const enemyPos = { x: pillar.x + pillar.radius + 0.75, y: 0, z: pillar.z };
  const playerPos = { x: enemyPos.x + 4.0, y: 0, z: enemyPos.z };

  const dest = findSafeBlinkDestination(playerPos, enemyPos, 0.65, PLAYER_RADIUS);
  assert.notEqual(groundHeightAt(dest.x, dest.z, dest.y + 0.3), null);
  assert.equal(isBlockedByCollider(dest.x, dest.y, dest.z, PLAYER_RADIUS), false);
});

test('camera collision raycast pulls distance inward when obstructed by a wall or pillar', () => {
  // Ray from south portico toward south back wall (z = 54.4)
  const hitDist = raycastEnvironmentDistance(
    { x: 0, y: 1.6, z: 52.0 },
    { x: 0, y: 0, z: 1 },
    6.0
  );
  assert.ok(hitDist < 3.0 && hitDist >= 1.1, `expected wall pull-in, got ${hitDist}`);

  // Unobstructed ray down open nave
  const clearDist = raycastEnvironmentDistance(
    { x: 0, y: 1.8, z: 42.0 },
    { x: 0, y: 0, z: -1 },
    5.5
  );
  assert.ok(clearDist > 5.0, `expected unobstructed camera distance, got ${clearDist}`);
});
