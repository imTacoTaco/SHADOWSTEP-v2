import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  SPECTRAL_DAGGER_SPEC,
  alignSpectralDaggerGlb,
  buildSpectralDaggerVisual,
  createSpectralBladeCoreGeometry,
  createSpectralBladeEdgeGeometry,
} from './spectralDagger';
import {
  COMBO_SLASH_CONFIGS,
  SpectralComboVfx,
  createTaperedSlashGeometry,
  evaluateSlashEnvelope,
} from './spectralComboVfx';

test('SPECTRAL_DAGGER_SPEC preserves exact hand palm offsets and builds valid angular blade geometries', () => {
  assert.deepEqual(SPECTRAL_DAGGER_SPEC.palmOffsetRight, [-0.022, 0.074, 0.014]);
  assert.deepEqual(SPECTRAL_DAGGER_SPEC.palmOffsetLeft, [0.022, 0.074, 0.014]);
  assert.ok(SPECTRAL_DAGGER_SPEC.bladeLength > 0.45 && SPECTRAL_DAGGER_SPEC.bladeLength < 0.7);
  assert.ok(SPECTRAL_DAGGER_SPEC.particlesPerDagger >= 4 && SPECTRAL_DAGGER_SPEC.particlesPerDagger <= 10);

  const coreGeo = createSpectralBladeCoreGeometry();
  const edgeGeo = createSpectralBladeEdgeGeometry();

  assert.ok(coreGeo.attributes.position.count >= 24);
  assert.ok(edgeGeo.attributes.position.count >= 30);
  assert.ok(coreGeo.index && coreGeo.index.count > 0);
  assert.ok(edgeGeo.index && edgeGeo.index.count > 0);

  coreGeo.computeBoundingBox();
  edgeGeo.computeBoundingBox();
  assert.ok(edgeGeo.boundingBox!.max.z > coreGeo.boundingBox!.max.z, 'Cutting edge tip should extend cleanly past core');
  assert.ok(edgeGeo.boundingBox!.max.y > coreGeo.boundingBox!.max.y, 'Cutting edge should frame outer blade flanks');

  coreGeo.dispose();
  edgeGeo.dispose();
});

test('buildSpectralDaggerVisual builds left & right composite daggers and updates/disposes cleanly', () => {
  const right = buildSpectralDaggerVisual('right', true);
  const left = buildSpectralDaggerVisual('left', true);

  assert.equal(right.group.position.x, -0.022);
  assert.equal(left.group.position.x, 0.022);
  assert.equal(right.group.position.y, 0.074);
  assert.equal(left.group.position.y, 0.074);

  // Should contain multiple physical + supernatural sub-meshes (not a single primitive)
  let meshCount = 0;
  right.group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) meshCount++;
  });
  assert.ok(meshCount >= 10, `Expected composite multi-part dagger, got ${meshCount} meshes`);

  // Updating in-place should succeed across idle and attack states
  right.update(0.016, 0.5, 0);
  right.update(0.016, 0.6, 1);
  left.update(0.016, 0.5, 0.65);

  right.dispose();
  left.dispose();
});

test('alignSpectralDaggerGlb centers grip at origin, aims tip along +Z, and pommel along -Z', () => {
  const theta = (45.23 * Math.PI) / 180;
  const mockScene = new THREE.Group();
  const gripRaw = new THREE.Vector3(
    0.1673 + 0.22 * Math.cos(theta),
    0.6338 + 0.22 * Math.sin(theta),
    -0.0025
  );
  const tipRaw = new THREE.Vector3(
    0.1673 - 0.92 * Math.cos(theta),
    0.6338 - 0.92 * Math.sin(theta),
    0
  );
  const pommelRaw = new THREE.Vector3(
    0.1673 + 0.44 * Math.cos(theta),
    0.6338 + 0.44 * Math.sin(theta),
    0
  );

  const gripMarker = new THREE.Object3D();
  gripMarker.position.copy(gripRaw);
  const tipMarker = new THREE.Object3D();
  tipMarker.position.copy(tipRaw);
  const pommelMarker = new THREE.Object3D();
  pommelMarker.position.copy(pommelRaw);
  mockScene.add(gripMarker, tipMarker, pommelMarker);

  const { pivot } = alignSpectralDaggerGlb(mockScene, false);
  pivot.updateMatrixWorld(true);

  const gripWorld = new THREE.Vector3();
  const tipWorld = new THREE.Vector3();
  const pommelWorld = new THREE.Vector3();
  gripMarker.getWorldPosition(gripWorld);
  tipMarker.getWorldPosition(tipWorld);
  pommelMarker.getWorldPosition(pommelWorld);

  assert.ok(gripWorld.length() < 1e-4, `Grip must sit at origin, got ${gripWorld.toArray()}`);
  assert.ok(tipWorld.z > 0.62 && Math.abs(tipWorld.y) < 0.01, `Tip must point along +Z (~0.66m), got ${tipWorld.toArray()}`);
  assert.ok(pommelWorld.z < -0.10 && Math.abs(pommelWorld.y) < 0.01, `Pommel must extend along -Z (~-0.13m), got ${pommelWorld.toArray()}`);
});

test('createTaperedSlashGeometry produces sharp tapered crescent endpoints and valid UVs', () => {
  assert.equal(evaluateSlashEnvelope(0), 0);
  assert.equal(evaluateSlashEnvelope(1), 0);
  assert.ok(evaluateSlashEnvelope(0.65) > 0.85, 'Slash belly should peak cleanly toward leading half');

  const geo = createTaperedSlashGeometry({
    arcRadians: Math.PI * 0.8,
    outerRadius: 2.5,
    peakWidth: 0.9,
    segments: 20,
  });

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  assert.equal(pos.count, 42);
  assert.equal(uv.count, 42);
  assert.equal(geo.index!.count, 20 * 6);

  // Tail (u=0) and tip (u=1) inner/outer vertices should pinch tightly together
  const tailDist = Math.hypot(
    pos.getX(1) - pos.getX(0),
    pos.getY(1) - pos.getY(0),
    pos.getZ(1) - pos.getZ(0)
  );
  const midIdx = 12 * 2;
  const midDist = Math.hypot(
    pos.getX(midIdx + 1) - pos.getX(midIdx),
    pos.getY(midIdx + 1) - pos.getY(midIdx),
    pos.getZ(midIdx + 1) - pos.getZ(midIdx)
  );
  assert.ok(tailDist < 0.05, `Tail should taper sharply, got ${tailDist}`);
  assert.ok(midDist > 0.6, `Mid-belly should have bold graphic width, got ${midDist}`);

  geo.dispose();
});

test('COMBO_SLASH_CONFIGS escalates cleanly across Hit 1 -> Hit 2 -> Hit 3 and SpectralComboVfx pools cleanly', () => {
  const c1 = COMBO_SLASH_CONFIGS[1];
  const c2 = COMBO_SLASH_CONFIGS[2];
  const c3 = COMBO_SLASH_CONFIGS[3];

  assert.ok(c1.arcRadians < c2.arcRadians && c2.arcRadians < c3.arcRadians);
  assert.ok(c1.outerRadius < c2.outerRadius && c2.outerRadius < c3.outerRadius);
  assert.ok(c1.peakWidth < c2.peakWidth && c2.peakWidth < c3.peakWidth);
  assert.ok(c3.darkInteriorStrength > 0.75 && c3.darkInteriorStrength > c1.darkInteriorStrength);
  assert.ok(c3.shardCount >= 14 && c3.shardCount > c2.shardCount && c2.shardCount > c1.shardCount);

  const scene = new THREE.Scene();
  const vfx = new SpectralComboVfx(scene);
  const initialChildren = scene.children.length;

  // Trigger rapid overlapping 3-hit combos — scene child count must NEVER grow (100% pooled)
  vfx.spawnComboSlash(0, 0, 0, 0, 1);
  assert.equal(vfx.getActiveCounts().graphicSlashes, 1);

  vfx.spawnComboSlash(0, 0, 0, 0.2, 2);
  assert.ok(vfx.getActiveCounts().additiveStreaks >= 2);

  vfx.spawnComboSlash(0, 0, 0, 0.4, 3);
  assert.ok(vfx.getActiveCounts().shards >= 18);
  assert.equal(scene.children.length, initialChildren, 'Pooled VFX must not allocate new scene meshes per swing');

  // Advance past max lifetime — all effects must deactivate cleanly
  for (let i = 0; i < 40; i++) {
    vfx.update(0.02, 0.2, 0, -0.5);
  }
  const after = vfx.getActiveCounts();
  assert.equal(after.graphicSlashes, 0);
  assert.equal(after.additiveStreaks, 0);
  assert.equal(after.shards, 0);

  vfx.dispose();
  assert.equal(scene.children.length, 0, 'dispose() must remove all pooled VFX meshes from scene');
});
