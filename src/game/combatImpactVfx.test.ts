import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  COMBAT_IMPACT_VFX_CONFIG,
  createSpectralFanBladeGeometry,
  createSpectralFanTrailGeometry,
  createImpactCrossGeometry,
  createDetonationStarGeometry,
  CombatImpactVfx,
} from './combatImpactVfx';
import {
  createFragmentedMarkDiamondGeometry,
  createMarkBracketGeometry,
  buildSpectralMarkVisual,
} from './spectralMarkVisual';

test('M7.5D.3 procedural geometries for Spectral Fan, Impacts, Detonation, and Spectral Mark are valid and non-degenerate', () => {
  const builders: Array<[string, () => THREE.BufferGeometry]> = [
    ['spectralFanBlade', () => createSpectralFanBladeGeometry()],
    ['spectralFanTrail', () => createSpectralFanTrailGeometry()],
    ['impactCross', () => createImpactCrossGeometry()],
    ['detonationStar', () => createDetonationStarGeometry()],
    ['fragmentedMarkDiamond', () => createFragmentedMarkDiamondGeometry()],
    ['markBracket', () => createMarkBracketGeometry()],
  ];

  for (const [name, build] of builders) {
    const geo = build();
    const pos = geo.getAttribute('position');
    const uv = geo.getAttribute('uv');
    const idx = geo.getIndex();

    assert.ok(pos && pos.count >= 10, `${name} should have valid position vertices`);
    assert.ok(uv && uv.count === pos.count, `${name} should have matching UV attributes`);
    assert.ok(idx && idx.count >= 12, `${name} should have valid triangle indices`);

    for (let i = 0; i < pos.count; i++) {
      assert.ok(Number.isFinite(pos.getX(i)), `${name} pos.x finite`);
      assert.ok(Number.isFinite(pos.getY(i)), `${name} pos.y finite`);
      assert.ok(Number.isFinite(pos.getZ(i)), `${name} pos.z finite`);
    }
    geo.dispose();
  }
});

test('Spectral Fan blade points along local +Y and tapered trail extends cleanly behind along local -Y', () => {
  const blade = createSpectralFanBladeGeometry();
  const trail = createSpectralFanTrailGeometry(1.2, 0.09, 8);

  blade.computeBoundingBox();
  trail.computeBoundingBox();

  assert.ok(blade.boundingBox && blade.boundingBox.max.y > 0.4, 'blade tip should point along +Y');
  assert.ok(trail.boundingBox && trail.boundingBox.max.y <= 0 && trail.boundingBox.min.y < -1.0, 'trail should extend along -Y behind blade');

  blade.dispose();
  trail.dispose();
});

test('SpectralMarkVisual toggles visibility, animates fractures cleanly, and disposes deterministically', () => {
  const mark = buildSpectralMarkVisual(1.0);
  assert.equal(mark.group.visible, false, 'Spectral Mark starts hidden');
  assert.ok(mark.group.children.length >= 3, 'Spectral Mark includes crest, torso brackets, and floor chevrons');

  mark.update(0.5, true);
  assert.equal(mark.group.visible, true);

  mark.update(1.2, false);
  assert.equal(mark.group.visible, false);

  mark.dispose();
});

test('CombatImpactVfx pools Spectral Fan blades, normal vs finisher melee hits, Mark Detonation, and Blink Reset with zero scene growth', () => {
  const scene = new THREE.Scene();
  const vfx = new CombatImpactVfx(scene);
  const baselineChildren = scene.children.length;

  // 1. Spectral Fan acquire / release + hand release + impact
  const b1 = vfx.acquireSpectralFanBlade();
  const b2 = vfx.acquireSpectralFanBlade();
  const b3 = vfx.acquireSpectralFanBlade();
  assert.equal(vfx.getActiveCounts().fanBladesInUse, 3);
  assert.equal(scene.children.length, baselineChildren, 'Acquiring pooled blades must not add scene children');

  vfx.spawnSpectralFanRelease(0, 0, 0, 0, -1);
  vfx.spawnSpectralFanImpact(0, 1.2, -5, 0, -1);
  assert.equal(vfx.releaseSpectralFanBlade(b1), true);
  assert.equal(vfx.releaseSpectralFanBlade(b2), true);
  assert.equal(vfx.releaseSpectralFanBlade(b3), true);
  assert.equal(vfx.getActiveCounts().fanBladesInUse, 0);

  // Advance to clear fan VFX
  for (let i = 0; i < 20; i++) vfx.update(0.02, 0, 0, 0);

  // 2. Normal hit vs Combo Finisher escalation
  vfx.spawnMeleeImpact(0, 1.2, -3, 0, -1, false);
  const normalCounts = vfx.getActiveCounts();
  assert.equal(normalCounts.flashes, 1, 'Normal hit spawns 1 sharp cross flash');
  assert.equal(normalCounts.sparkStreaks, 3, 'Normal hit spawns 3 directional sparks');
  assert.equal(normalCounts.shards, COMBAT_IMPACT_VFX_CONFIG.normalSparkCount);

  for (let i = 0; i < 20; i++) vfx.update(0.02, 0, 0, 0);

  vfx.spawnMeleeImpact(0, 1.2, -3, 0, -1, true);
  const finisherCounts = vfx.getActiveCounts();
  assert.ok(finisherCounts.flashes > normalCounts.flashes, 'Finisher spawns layered graphic flashes');
  assert.ok(finisherCounts.sparkStreaks > normalCounts.sparkStreaks, 'Finisher spawns more directional streaks');
  assert.equal(finisherCounts.shards, COMBAT_IMPACT_VFX_CONFIG.finisherSparkCount);

  for (let i = 0; i < 20; i++) vfx.update(0.02, 0, 0, 0);

  // 3. Mark Detonation + Lethal Blink Reset confirmation
  vfx.spawnMarkDetonation(0, 0, -4);
  const detCounts = vfx.getActiveCounts();
  assert.equal(detCounts.flashes, 1, 'Detonation spawns jagged star fracture burst');
  assert.equal(detCounts.shockwaves, 2, 'Detonation spawns inward collapse + graphic outward shockwave');
  assert.ok(detCounts.shards >= COMBAT_IMPACT_VFX_CONFIG.detonationShardCount + 6);

  vfx.spawnBlinkResetConfirm(0, 0, 0);
  assert.equal(vfx.getActiveCounts().shockwaves, 3, 'Blink reset adds protagonist confirmation pulse');
  assert.equal(scene.children.length, baselineChildren, 'All combat impacts and detonations stay 100% pooled');

  // Rapid repeated triggers must never allocate new scene children
  for (let n = 0; n < 8; n++) {
    vfx.spawnMeleeImpact(0, 1.2, -3, 0, -1, n % 2 === 0);
    vfx.spawnMarkDetonation(0, 0, -4);
    vfx.spawnBlinkResetConfirm(0, 0, 0);
    vfx.update(0.016, 0, 0, 0);
  }
  assert.equal(scene.children.length, baselineChildren);

  // Advance past all lifetimes
  for (let i = 0; i < 30; i++) vfx.update(0.02, 0, 0, 0);
  assert.deepEqual(vfx.getActiveCounts(), {
    fanBladesInUse: 0,
    flashes: 0,
    sparkStreaks: 0,
    shockwaves: 0,
    shards: 0,
  });

  vfx.dispose();
  assert.equal(scene.children.length, 0, 'dispose() must detach every pooled mesh cleanly');
});
