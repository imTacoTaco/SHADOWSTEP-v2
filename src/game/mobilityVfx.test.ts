import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  MOBILITY_VFX_CONFIG,
  createTaperedStreakGeometry,
  createGroundWakeGeometry,
  createSpatialTearGeometry,
  createAngularFractureRingGeometry,
  createBlinkPathRibbonGeometry,
  MobilityVfx,
} from './mobilityVfx';

test('procedural Dash & Shadow Blink geometries have valid non-degenerate buffers and UVs', () => {
  const builders: Array<[string, () => THREE.BufferGeometry]> = [
    ['taperedStreak', () => createTaperedStreakGeometry()],
    ['groundWake', () => createGroundWakeGeometry()],
    ['spatialTear', () => createSpatialTearGeometry()],
    ['angularFractureRing', () => createAngularFractureRingGeometry()],
    ['blinkPathRibbon', () => createBlinkPathRibbonGeometry()],
  ];

  for (const [name, build] of builders) {
    const geo = build();
    const pos = geo.getAttribute('position');
    const uv = geo.getAttribute('uv');
    const idx = geo.getIndex();

    assert.ok(pos && pos.count >= 8, `${name} should have valid position vertices`);
    assert.ok(uv && uv.count === pos.count, `${name} should have matching UV count`);
    assert.ok(idx && idx.count >= 12, `${name} should have valid triangle indices`);

    for (let i = 0; i < pos.count; i++) {
      assert.ok(Number.isFinite(pos.getX(i)), `${name} pos.x finite`);
      assert.ok(Number.isFinite(pos.getY(i)), `${name} pos.y finite`);
      assert.ok(Number.isFinite(pos.getZ(i)), `${name} pos.z finite`);
    }

    geo.dispose();
  }
});

test('tapered streak and ground wake geometries both orient their leading razor tip (u=1) along local -Z', () => {
  const streak = createTaperedStreakGeometry(2.0, 0.1, 8);
  const wake = createGroundWakeGeometry(2.0, 0.2, 8);

  const checkLeadingNegativeZ = (geo: THREE.BufferGeometry, label: string) => {
    const pos = geo.getAttribute('position');
    const uv = geo.getAttribute('uv');
    let tailZ = 0;
    let tipZ = 0;
    for (let i = 0; i < uv.count; i++) {
      if (uv.getX(i) === 0) tailZ = pos.getZ(i);
      if (uv.getX(i) === 1) tipZ = pos.getZ(i);
    }
    assert.ok(tipZ < tailZ, `${label}: u=1 tip (${tipZ}) should be ahead along local -Z of u=0 tail (${tailZ})`);
    geo.dispose();
  };

  checkLeadingNegativeZ(streak, 'taperedStreak');
  checkLeadingNegativeZ(wake, 'groundWake');
});

test('MobilityVfx Dash spawns silhouette echo, directional & ground streaks, and active trail with zero pool growth', () => {
  const scene = new THREE.Scene();
  const vfx = new MobilityVfx(scene);
  const baselineChildren = scene.children.length;

  vfx.spawnDashBurst(0, 0, 0, 1, 0);
  const burstCounts = vfx.getActiveCounts();

  assert.equal(burstCounts.silhouettes, 1, 'Dash should spawn 1 brief stylized silhouette echo');
  assert.equal(
    burstCounts.streaks,
    MOBILITY_VFX_CONFIG.dashStreakCount + MOBILITY_VFX_CONFIG.dashGroundStreakCount,
    'Dash should activate directional + ground speed streaks'
  );
  assert.ok(burstCounts.shards >= 4, 'Dash should spawn restrained rear speed sparks');
  assert.equal(scene.children.length, baselineChildren, 'Dash must use pre-allocated pooled scene objects');

  // Active mid-dash trail emission
  vfx.emitActiveDashTrail(0.06, 1.4, 0, 0, 1, 0);
  assert.equal(scene.children.length, baselineChildren, 'Active dash trail must not allocate scene objects');

  // Camera-facing silhouette update + clean fast dissipation
  for (let i = 0; i < 20; i++) {
    vfx.update(0.02, 0, 6);
  }
  const settled = vfx.getActiveCounts();
  assert.equal(settled.streaks, 0, 'Dash streaks should dissipate cleanly');
  assert.equal(settled.silhouettes, 0, 'Dash silhouette echo should dissipate cleanly');
  assert.equal(settled.shards, 0, 'Dash sparks should dissipate cleanly');

  vfx.dispose();
  assert.equal(scene.children.length, 0, 'dispose() must remove all pooled meshes from scene');
});

test('MobilityVfx Shadow Blink executes distinct Departure -> Transition -> Arrival stages and cleans up deterministically', () => {
  const scene = new THREE.Scene();
  const vfx = new MobilityVfx(scene);
  const baselineChildren = scene.children.length;

  // Stage 1: Departure
  vfx.spawnBlinkDeparture(0, 0, 0, 0);
  const dep = vfx.getActiveCounts();
  assert.equal(dep.silhouettes, 1, 'Departure should spawn dark inward silhouette distortion');
  assert.equal(dep.rings, 1, 'Departure should spawn inward angular collapse ring');
  assert.equal(dep.shards, MOBILITY_VFX_CONFIG.blinkDepartureShards, 'Departure should spawn inward fragments');
  assert.equal(dep.paths, 0, 'Transition path should not activate during Departure');
  assert.equal(dep.tears, 0, 'Arrival spatial tear should not activate during Departure');

  // Advance 55ms fold beat
  vfx.update(0.055, 0, 8);

  // Stage 2 & 3: Transition + Arrival
  vfx.spawnBlinkTransition(0, 0, 0, 0, 0, -6.5);
  vfx.spawnBlinkArrival(0, 0, -6.5, Math.PI);
  const arr = vfx.getActiveCounts();
  assert.equal(arr.paths, 1, 'Transition should spawn fragmented directional streak');
  assert.equal(arr.tears, 2, 'Arrival should spawn crossed dark spatial fracture tears');
  assert.ok(arr.rings >= 2, 'Arrival should add angular ground fracture crack');
  assert.ok(arr.streaks >= 4, 'Arrival should spawn crisp outward energy accents');
  assert.ok(arr.shards > dep.shards, 'Transition + Arrival should spawn spectral/dark shard burst');
  assert.equal(scene.children.length, baselineChildren, 'Shadow Blink must never grow scene children');

  // Rapid repeated casts must wrap ring buffers with zero allocations or scene growth
  for (let n = 0; n < 8; n++) {
    vfx.spawnDashBurst(n, 0, 0, 0, -1);
    vfx.spawnBlinkDeparture(n, 0, 0, 0);
    vfx.spawnBlinkTransition(n, 0, 0, n, 0, -5);
    vfx.spawnBlinkArrival(n, 0, -5, 0);
    vfx.update(0.016, 0, 8);
  }
  assert.equal(scene.children.length, baselineChildren, 'Repeated casts must stay 100% pooled');

  // Advance past all lifetimes
  for (let i = 0; i < 30; i++) {
    vfx.update(0.02, 0, 8);
  }
  const after = vfx.getActiveCounts();
  assert.deepEqual(after, {
    streaks: 0,
    silhouettes: 0,
    tears: 0,
    rings: 0,
    paths: 0,
    shards: 0,
  });

  vfx.dispose();
  assert.equal(scene.children.length, 0, 'dispose() must cleanly detach every pooled mesh');
});
