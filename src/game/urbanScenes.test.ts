import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SENTINEL_VARIANTS,
  getArenaModeSpec,
  getEnemyArchetypeForVariant,
  isArenaModeId,
  isRangedVariant,
} from './enemyAi';
import {
  PLAYER_RADIUS,
  getActivePhysicsWorld,
  groundHeightAt,
  hasLineOfSight,
  isBlockedByCollider,
  setActivePhysicsWorld,
} from './physics';
import { URBAN_SUBWAY_PILLARS, URBAN_SUBWAY_SPAWN } from './urbanSubwayPhysics';
import { URBAN_ROOFTOP_PILLARS, URBAN_ROOFTOP_SPAWN } from './urbanRooftopPhysics';

test('Concept-sheet enemy roster (The Hollow, The Warden, The Fractured, The Fractured Prime) registers distinct roles', () => {
  assert.equal(SENTINEL_VARIANTS.hollow.displayName, 'The Hollow');
  assert.equal(SENTINEL_VARIANTS.warden.displayName, 'The Warden');
  assert.equal(SENTINEL_VARIANTS.fractured.displayName, 'The Fractured');
  assert.equal(SENTINEL_VARIANTS.fractured_boss.displayName, 'The Fractured Prime');

  assert.equal(getEnemyArchetypeForVariant('hollow'), 'lancer');
  assert.equal(getEnemyArchetypeForVariant('warden'), 'warden');
  assert.equal(getEnemyArchetypeForVariant('fractured'), 'cantor');
  assert.equal(isRangedVariant('fractured'), true);
  assert.equal(isRangedVariant('hollow'), false);

  assert.ok(SENTINEL_VARIANTS.warden.maxHp > SENTINEL_VARIANTS.hollow.maxHp);
  assert.ok(SENTINEL_VARIANTS.fractured_boss.maxHp > SENTINEL_VARIANTS.warden.maxHp);
});

test('Scene 2 (Line 04 Subway) physics, spawns, sightlines, and platform pillars align 1:1', () => {
  assert.equal(isArenaModeId('urban_subway'), true);
  const spec = getArenaModeSpec('urban_subway');
  assert.equal(spec.spawns.length, 3);

  setActivePhysicsWorld('urban_subway');
  try {
    assert.equal(getActivePhysicsWorld(), 'urban_subway');
    const p = URBAN_SUBWAY_SPAWN.playerSpawn;
    assert.equal(groundHeightAt(p.x, p.z, 0.5), 0);
    assert.equal(isBlockedByCollider(p.x, 0, p.z, PLAYER_RADIUS), false);

    for (const s of spec.spawns) {
      assert.equal(groundHeightAt(s.x, s.z, 0.5), 0, `Spawn ${s.variant} on subway platform`);
      assert.equal(isBlockedByCollider(s.x, 0, s.z, 0.55), false, `Spawn ${s.variant} unobstructed`);
      assert.equal(hasLineOfSight(p, { x: s.x, y: 0, z: s.z }), true);
    }

    for (const col of URBAN_SUBWAY_PILLARS) {
      assert.equal(isBlockedByCollider(col.x, 0, col.z, PLAYER_RADIUS), true);
    }
  } finally {
    setActivePhysicsWorld('chapel');
  }
});

test('Scene 3 (Spire 404 Rooftop) physics, boss spawn, HVAC cover, and open helipad align 1:1', () => {
  assert.equal(isArenaModeId('urban_rooftop'), true);
  const spec = getArenaModeSpec('urban_rooftop');
  assert.ok(spec.spawns.some((s) => s.variant === 'fractured_boss'));

  setActivePhysicsWorld('urban_rooftop');
  try {
    assert.equal(getActivePhysicsWorld(), 'urban_rooftop');
    const p = URBAN_ROOFTOP_SPAWN.playerSpawn;
    assert.equal(groundHeightAt(p.x, p.z, 0.5), 0);
    assert.equal(isBlockedByCollider(p.x, 0, p.z, PLAYER_RADIUS), false);

    for (const s of spec.spawns) {
      assert.equal(groundHeightAt(s.x, s.z, 0.5), 0);
      assert.equal(isBlockedByCollider(s.x, 0, s.z, 0.72), false);
      assert.equal(hasLineOfSight(p, { x: s.x, y: 0, z: s.z }), true);
    }

    for (const mast of URBAN_ROOFTOP_PILLARS) {
      assert.equal(isBlockedByCollider(mast.x, 0, mast.z, PLAYER_RADIUS), true);
    }
  } finally {
    setActivePhysicsWorld('chapel');
  }
});
