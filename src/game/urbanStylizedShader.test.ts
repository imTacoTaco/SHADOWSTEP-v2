import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  URBAN_COLOR_GRADE_GLSL,
  URBAN_FLUORESCENT_POOLS,
  URBAN_RENDER_PALETTE,
  applyUrbanStylizedShader,
  applyWetFloorReflectionShader,
  buildUrbanPoolAndAoGlsl,
} from './urbanStylizedShader';
import { URBAN_GARAGE_BOUNDS } from './urbanGaragePhysics';

test('URBAN_FLUORESCENT_POOLS stay strictly inside Sector B2 garage bounds', () => {
  assert.ok(URBAN_FLUORESCENT_POOLS.length >= 6);
  for (const pool of URBAN_FLUORESCENT_POOLS) {
    assert.ok(pool.x > URBAN_GARAGE_BOUNDS.minX && pool.x < URBAN_GARAGE_BOUNDS.maxX);
    assert.ok(pool.z > URBAN_GARAGE_BOUNDS.minZ && pool.z < URBAN_GARAGE_BOUNDS.maxZ);
    assert.ok(pool.intensity > 0 && pool.radius > 3);
  }
});

test('buildUrbanPoolAndAoGlsl includes light pool, crimson/cyan washes, and arch AO when enabled', () => {
  const full = buildUrbanPoolAndAoGlsl(true, true, 1.0);
  assert.match(full, /poolAccum/);
  assert.match(full, /fluorColor/);
  assert.match(full, /redWash/);
  assert.match(full, /cyanWash/);
  assert.match(full, /archAO/);

  const aoOnly = buildUrbanPoolAndAoGlsl(false, true, 1.0);
  assert.doesNotMatch(aoOnly, /poolAccum/);
  assert.match(aoOnly, /archAO/);

  const none = buildUrbanPoolAndAoGlsl(false, false, 1.0);
  assert.equal(none.trim(), '');
});

test('applyUrbanStylizedShader and applyWetFloorReflectionShader attach deterministic cache keys', () => {
  const matA = new THREE.MeshStandardMaterial({ color: 0x333333 });
  const matB = new THREE.MeshStandardMaterial({ color: 0x333333 });
  applyUrbanStylizedShader(
    matA,
    { celBlend: 0.42, rimStrength: 0.14, rimColor: [0.6, 0.7, 0.85], enableLightPools: true, enableArchAO: true },
    'concrete'
  );
  applyUrbanStylizedShader(
    matB,
    { celBlend: 0.42, rimStrength: 0.14, rimColor: [0.6, 0.7, 0.85], enableLightPools: false, enableArchAO: true },
    'concrete'
  );
  assert.notEqual(matA.customProgramCacheKey(), matB.customProgramCacheKey());

  const wetMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff });
  applyWetFloorReflectionShader(wetMat, { value: 1.0 });
  assert.equal(wetMat.customProgramCacheKey(), 'shadowstep_m75c_wet_floor_v1');

  assert.match(URBAN_COLOR_GRADE_GLSL, /gl_FragColor\.rgb/);
  assert.ok(URBAN_RENDER_PALETTE.exposure >= 1.0 && URBAN_RENDER_PALETTE.exposure <= 1.3);

  matA.dispose();
  matB.dispose();
  wetMat.dispose();
});
