import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPON_IDS } from './weapons';
import {
  BULLET_STORM_CONFIG,
  JUDGEMENT_FLASH_CONFIG,
  SOUL_REAP_CONFIG,
  STARFALL_RAIN_CONFIG,
  TITAN_LEAP_CONFIG,
  WEAPON_SKILL_KITS,
  computeSoulReapHeal,
  createBulletStormState,
  createJudgementFlashState,
  createSoulReapState,
  createStarfallRainState,
  createTitanLeapState,
  getWeaponSkillKit,
  stepBulletStorm,
  stepJudgementFlash,
  stepSoulReap,
  stepStarfallRain,
  stepTitanLeap,
} from './weaponSkills';
import {
  HIT_VFX_SIGNATURES,
  NEUTRAL_CHOREOGRAPHY_POSE,
  evaluateChoreographyPose,
  type ChoreographyId,
} from './weaponChoreography';

test('every weapon has a completely unique E-skill, RMB special, and F-ultimate', () => {
  assert.equal(WEAPON_IDS.length, 7);
  const eSkillIds = new Set<string>();
  const eSkillNames = new Set<string>();
  const rmbNames = new Set<string>();
  const ultIds = new Set<string>();
  const ultNames = new Set<string>();

  for (const weaponId of WEAPON_IDS) {
    const kit = getWeaponSkillKit(weaponId);
    assert.equal(kit.weaponId, weaponId);
    assert.ok(kit.eSkill.cooldownSec >= 4.0, `${weaponId} E-skill cooldown should be >= 4s`);
    assert.ok(kit.ultimate.greaterBurstDamage > kit.ultimate.burstDamage, `${weaponId} greater ult must hit harder`);

    assert.equal(eSkillIds.has(kit.eSkill.id), false, `Duplicate E-skill ID: ${kit.eSkill.id}`);
    assert.equal(eSkillNames.has(kit.eSkill.name), false, `Duplicate E-skill name: ${kit.eSkill.name}`);
    assert.equal(rmbNames.has(kit.rmb.name), false, `Duplicate RMB name: ${kit.rmb.name}`);
    assert.equal(ultIds.has(kit.ultimate.id), false, `Duplicate Ultimate ID: ${kit.ultimate.id}`);
    assert.equal(ultNames.has(kit.ultimate.name), false, `Duplicate Ultimate name: ${kit.ultimate.name}`);

    eSkillIds.add(kit.eSkill.id);
    eSkillNames.add(kit.eSkill.name);
    rmbNames.add(kit.rmb.name);
    ultIds.add(kit.ultimate.id);
    ultNames.add(kit.ultimate.name);
  }

  assert.equal(eSkillIds.size, 7);
  assert.equal(rmbNames.size, 7);
  assert.equal(ultIds.size, 7);
  assert.equal(WEAPON_SKILL_KITS.spectral_daggers.eSkill.id, 'shadow_blink');
  assert.equal(WEAPON_SKILL_KITS.spectral_daggers.eSkill.requiresMark, true);
  assert.equal(WEAPON_SKILL_KITS.phase_blade.rmb.piercingWaves, true);
});

test('Judgement Flash triggers all 3 delayed anime cuts in order and completes cleanly', () => {
  const state = createJudgementFlashState(1, ['e1', 'e2'], 0, -4);
  const triggered: number[] = [];

  for (let i = 0; i < 40; i++) {
    const res = stepJudgementFlash(state, 0.02);
    triggered.push(...res.triggeredWaves);
  }

  assert.deepEqual(triggered, [0, 1, 2]);
  assert.equal(state.finished, true);
  assert.equal(JUDGEMENT_FLASH_CONFIG.waveDamages[2] > JUDGEMENT_FLASH_CONFIG.waveDamages[0], true);
});

test('Starfall Rain triggers all 4 orbital arrow waves and completes cleanly', () => {
  const state = createStarfallRainState(2, 3, 0, -6);
  const triggered: number[] = [];

  const initial = stepStarfallRain(state, 0);
  triggered.push(...initial.triggeredWaves);

  for (let i = 0; i < 60; i++) {
    const res = stepStarfallRain(state, 0.02);
    triggered.push(...res.triggeredWaves);
  }

  assert.deepEqual(triggered, [0, 1, 2, 3]);
  assert.equal(state.finished, true);
  assert.equal(STARFALL_RAIN_CONFIG.waveDamages.length, 4);
});

test('Titan Leap follows a smooth parabolic arc and lands exactly at destination', () => {
  const leap = createTitanLeapState(3, 0, 0, 0, 0, 0, -7);
  const mid = stepTitanLeap(leap, TITAN_LEAP_CONFIG.durationSec * 0.5);
  assert.ok(mid.y > 2.0, `Expected mid-air arc > 2m, got ${mid.y}`);
  assert.equal(mid.justLanded, false);

  const end = stepTitanLeap(leap, TITAN_LEAP_CONFIG.durationSec * 0.6);
  assert.equal(end.justLanded, true);
  assert.equal(end.x, 0);
  assert.equal(end.y, 0);
  assert.equal(end.z, -7);
  assert.equal(leap.landed, true);
});

test('Bullet Storm fires 12 shots across 720 degrees and completes cleanly', () => {
  const state = createBulletStormState(4, 0);
  const shots: Array<{ index: number; yaw: number }> = [];

  const initial = stepBulletStorm(state, 0);
  shots.push(...initial.firedShots);

  for (let i = 0; i < 40; i++) {
    const res = stepBulletStorm(state, 0.02);
    shots.push(...res.firedShots);
  }

  assert.equal(shots.length, BULLET_STORM_CONFIG.totalShots);
  assert.equal(state.finished, true);
  assert.ok(shots[shots.length - 1].yaw > Math.PI * 3.5, 'Should sweep nearly 720 degrees');
});

test('Soul Tether & Reap triggers delayed harvest cleave and caps HP heal cleanly', () => {
  const state = createSoulReapState(5);
  const early = stepSoulReap(state, SOUL_REAP_CONFIG.harvestDelaySec * 0.5);
  assert.equal(early.triggerHarvest, false);
  assert.equal(early.finished, false);

  const ready = stepSoulReap(state, SOUL_REAP_CONFIG.harvestDelaySec * 0.6);
  assert.equal(ready.triggerHarvest, true);
  assert.equal(ready.finished, true);

  assert.equal(computeSoulReapHeal(0), 0);
  assert.equal(computeSoulReapHeal(2), 10);
  assert.equal(computeSoulReapHeal(10), SOUL_REAP_CONFIG.maxHealPerCast);
});

test('all 6 new E-skill choreographies have bold non-neutral poses and valid VFX signatures', () => {
  const ids: ChoreographyId[] = [
    'pb_judgement_flash',
    'vb_starfall',
    'st_aegis_nova',
    'gb_titan_leap',
    'vr_bullet_storm',
    'rs_soul_reap',
  ];

  for (const id of ids) {
    const sig = HIT_VFX_SIGNATURES[id];
    assert.ok(sig, `Missing HIT_VFX_SIGNATURES entry for ${id}`);
    assert.equal(sig.id, id);

    const mid = evaluateChoreographyPose(id, 0.45);
    assert.notDeepEqual(mid, NEUTRAL_CHOREOGRAPHY_POSE, `Pose ${id} should be dynamic at t=0.45`);
  }
});
