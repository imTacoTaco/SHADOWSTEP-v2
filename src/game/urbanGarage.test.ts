import assert from 'node:assert/strict';
import test from 'node:test';
import { URBAN_PROTOTYPE_PRESET, getArenaModeSpec, isArenaModeId } from './enemyAi';
import {
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  findSafeBlinkDestination,
  getActivePhysicsWorld,
  groundHeightAt,
  hasLineOfSight,
  isBlockedByCollider,
  resolveHorizontalMovement,
  setActivePhysicsWorld,
} from './physics';
import {
  URBAN_GARAGE_CARS,
  URBAN_GARAGE_PILLARS,
  URBAN_GARAGE_SPAWN,
} from './urbanGaragePhysics';

test('M7.5A Urban Test preset registers cleanly with 1 temporary Ash Stalker', () => {
  assert.equal(isArenaModeId('urban_garage'), true);
  const spec = getArenaModeSpec('urban_garage');
  assert.equal(spec.id, 'urban_garage');
  assert.equal(spec.spawns.length, 1);
  assert.equal(spec.spawns[0].variant, 'ash_stalker');
  assert.deepEqual(spec.playerSpawn, URBAN_PROTOTYPE_PRESET.playerSpawn);
});

test('M7.5A Underground Garage spawns, clear combat space, ramp, and colliders align 1:1', () => {
  setActivePhysicsWorld('urban_garage');
  try {
    assert.equal(getActivePhysicsWorld(), 'urban_garage');

    const pSpawn = URBAN_GARAGE_SPAWN.playerSpawn;
    const sSpawn = URBAN_GARAGE_SPAWN.stalkerSpawn;

    // Both spawns sit flush on flat concrete deck with zero overlap and clear sightline
    assert.equal(groundHeightAt(pSpawn.x, pSpawn.z, 0.5), 0);
    assert.equal(groundHeightAt(sSpawn.x, sSpawn.z, 0.5), 0);
    assert.equal(isBlockedByCollider(pSpawn.x, 0, pSpawn.z, PLAYER_RADIUS), false);
    assert.equal(isBlockedByCollider(sSpawn.x, 0, sSpawn.z, 0.52), false);
    assert.equal(
      hasLineOfSight(pSpawn, { x: sSpawn.x, y: 0, z: sSpawn.z }),
      true
    );

    // Every structural concrete column blocks actors solidly
    for (const col of URBAN_GARAGE_PILLARS) {
      assert.equal(
        isBlockedByCollider(col.x, 0, col.z, PLAYER_RADIUS),
        true,
        `Column ${col.id} must be solid`
      );
    }

    // Every parked perimeter car blocks actors solidly
    for (const car of URBAN_GARAGE_CARS) {
      assert.equal(
        isBlockedByCollider(car.x, 0, car.z, PLAYER_RADIUS),
        true,
        `Parked car ${car.id} must be solid`
      );
    }

    // Outer perimeter wall stops movement cleanly
    const pushedSouth = resolveHorizontalMovement(0, 0, 15.8, 0, 3.0, PLAYER_RADIUS, true);
    assert.equal(pushedSouth.collided, true);
    assert.ok(pushedSouth.z <= 16.05, `Expected actor clamped inside south wall, got z=${pushedSouth.z}`);

    // Concrete ramp apron elevates smoothly moving north toward the exit shutter
    const rampMidY = groundHeightAt(-2.4, -17.5, 1.0);
    assert.ok(rampMidY !== null && rampMidY > 0.15 && rampMidY < 0.62, `Expected sloped ramp height, got ${rampMidY}`);

    // Shadow Blink around the Ash Stalker resolves onto valid open garage concrete
    const blinkDest = findSafeBlinkDestination(
      pSpawn,
      { x: sSpawn.x, y: 0, z: sSpawn.z },
      0.52,
      PLAYER_RADIUS
    );
    assert.notEqual(groundHeightAt(blinkDest.x, blinkDest.z, 0.5), null);
    assert.equal(isBlockedByCollider(blinkDest.x, blinkDest.y, blinkDest.z, PLAYER_RADIUS), false);
  } finally {
    setActivePhysicsWorld('chapel');
  }

  // Restoring Broken Chapel leaves original portico floor intact
  assert.equal(getActivePhysicsWorld(), 'chapel');
  assert.equal(groundHeightAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z, 0.5), 0);
});
