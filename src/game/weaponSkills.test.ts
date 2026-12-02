import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPON_CATALOG, WEAPON_IDS } from './weapons';
import {
  ARCANE_SANCTUM_CONFIG,
  ASTRAL_BARRAGE_CONFIG,
  BULLET_STORM_CONFIG,
  CHRONO_IAIDO_CONFIG,
  COLOSSUS_FORM_CONFIG,
  GUNKATA_OVERCLOCK_CONFIG,
  JUDGEMENT_FLASH_CONFIG,
  PHANTOM_WALTZ_CONFIG,
  REAPERS_MARK_CONFIG,
  SOUL_REAP_CONFIG,
  STARFALL_RAIN_CONFIG,
  TITAN_LEAP_CONFIG,
  WEAPON_SKILL_KITS,
  computeSharedTetherDamage,
  computeSoulReapHeal,
  createArcaneSanctumState,
  createAstralBarrageState,
  createBulletStormState,
  createChronoIaidoState,
  createColossusFormState,
  createGunKataOverclockState,
  createJudgementFlashState,
  createPhantomWaltzState,
  createReapersMarkState,
  createSoulReapState,
  createStarfallRainState,
  createTitanLeapState,
  findGunKataRicochetTarget,
  getWeaponSkillKit,
  recordChronoIaidoCut,
  stepArcaneSanctum,
  stepAstralBarrage,
  stepBulletStorm,
  stepChronoIaido,
  stepColossusForm,
  stepGunKataOverclock,
  stepJudgementFlash,
  stepPhantomWaltz,
  stepReapersMark,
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

test('every weapon has a completely unique stance, E-skill, RMB special, and non-duplicate F-ultimate style', () => {
  assert.equal(WEAPON_IDS.length, 7);
  const eSkillIds = new Set<string>();
  const eSkillNames = new Set<string>();
  const rmbNames = new Set<string>();
  const ultIds = new Set<string>();
  const ultNames = new Set<string>();
  const ultStyles = new Set<string>();
  const stances = new Set<string>();

  for (const weaponId of WEAPON_IDS) {
    const kit = getWeaponSkillKit(weaponId);
    assert.equal(kit.weaponId, weaponId);
    assert.ok(kit.eSkill.cooldownSec >= 4.0, `${weaponId} E-skill cooldown should be >= 4s`);
    assert.ok(
      kit.ultimate.greaterDurationSec > kit.ultimate.durationSec,
      `${weaponId} Greater Ultimate must last longer than partial Ultimate`
    );

    assert.equal(eSkillIds.has(kit.eSkill.id), false, `Duplicate E-skill ID: ${kit.eSkill.id}`);
    assert.equal(eSkillNames.has(kit.eSkill.name), false, `Duplicate E-skill name: ${kit.eSkill.name}`);
    assert.equal(rmbNames.has(kit.rmb.name), false, `Duplicate RMB name: ${kit.rmb.name}`);
    assert.equal(ultIds.has(kit.ultimate.id), false, `Duplicate Ultimate ID: ${kit.ultimate.id}`);
    assert.equal(ultNames.has(kit.ultimate.name), false, `Duplicate Ultimate name: ${kit.ultimate.name}`);
    assert.equal(ultStyles.has(kit.ultimate.style), false, `Duplicate Ultimate mechanic style: ${kit.ultimate.style}`);
    assert.equal(stances.has(kit.stanceLabel), false, `Duplicate stance label: ${kit.stanceLabel}`);

    eSkillIds.add(kit.eSkill.id);
    eSkillNames.add(kit.eSkill.name);
    rmbNames.add(kit.rmb.name);
    ultIds.add(kit.ultimate.id);
    ultNames.add(kit.ultimate.name);
    ultStyles.add(kit.ultimate.style);
    stances.add(kit.stanceLabel);
  }

  assert.equal(eSkillIds.size, 7);
  assert.equal(rmbNames.size, 7);
  assert.equal(ultIds.size, 7);
  assert.equal(ultStyles.size, 7);
  assert.equal(stances.size, 7);
  assert.equal(WEAPON_SKILL_KITS.spectral_daggers.eSkill.id, 'shadow_blink');
  assert.equal(WEAPON_SKILL_KITS.spectral_daggers.eSkill.requiresMark, true);
  assert.equal(WEAPON_SKILL_KITS.phase_blade.rmb.piercingWaves, true);
});

test('Resonance Staff is a pure ranged magic spellcaster (never melee staff bonking)', () => {
  const staff = WEAPON_CATALOG.resonance_staff;
  assert.ok(staff.mechanics.ranged, 'Resonance Staff must have mechanics.ranged spellcasting config');
  assert.equal(staff.mechanics.usesFractureMarks, true);
  for (const step of staff.comboSequence) {
    assert.equal(step.hitboxShape, 'projectile', `Staff combo step ${step.step} must cast projectiles`);
  }
  assert.equal(staff.dashStrike.hitboxShape, 'projectile');
  assert.equal(staff.comboSequence[0].name, 'Arcane Bolt');
  assert.equal(staff.comboSequence[1].name, 'Twin Star-Shards');
  assert.equal(staff.comboSequence[2].name, 'Void Comet');
  assert.equal(staff.dashStrike.name, 'Blink Cast');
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

test('F-Ult 1 (Spectral Daggers) Phantom Waltz executes 4 partial / 7 greater omnislash strikes with boosted finisher', () => {
  const partial = createPhantomWaltzState(1, false);
  const hits: Array<{ index: number; isFinal: boolean; damage: number }> = [];
  hits.push(...stepPhantomWaltz(partial, 0).triggeredStrikes);
  for (let i = 0; i < 40; i++) {
    hits.push(...stepPhantomWaltz(partial, 0.03).triggeredStrikes);
  }
  assert.equal(hits.length, PHANTOM_WALTZ_CONFIG.partialStrikes);
  assert.equal(hits[hits.length - 1].isFinal, true);
  assert.ok(hits[hits.length - 1].damage > hits[0].damage);
  assert.equal(partial.finished, true);

  const greater = createPhantomWaltzState(2, true);
  assert.equal(greater.maxStrikes, PHANTOM_WALTZ_CONFIG.greaterStrikes);
});

test('F-Ult 2 (Phase Blade) Chrono Iaido slows time to 22%, stacks cuts, and detonates all cuts on expiry', () => {
  const ci = createChronoIaidoState(1, false);
  assert.equal(ci.timeScale, CHRONO_IAIDO_CONFIG.enemyTimeScale);
  assert.equal(recordChronoIaidoCut(ci, 'enemy_a', 1), 1);
  assert.equal(recordChronoIaidoCut(ci, 'enemy_a', 2), 3);
  assert.equal(recordChronoIaidoCut(ci, 'enemy_b', 1), 1);

  const mid = stepChronoIaido(ci, 2.0);
  assert.equal(mid.finished, false);
  assert.equal(mid.detonations.length, 0);

  const end = stepChronoIaido(ci, 2.5);
  assert.equal(end.finished, true);
  assert.equal(end.detonations.length, 2);
  const detA = end.detonations.find((d) => d.enemyId === 'enemy_a');
  assert.equal(detA?.stacks, 3);
  assert.equal(detA?.damage, 3 * CHRONO_IAIDO_CONFIG.damagePerCutStack);
});

test('F-Ult 3 (Void Bow) Astral Barrage configures 28m rail-snipe and triple-homing overdraw duration', () => {
  const ab = createAstralBarrageState(1, false);
  assert.equal(ASTRAL_BARRAGE_CONFIG.splitSpreadAnglesRad.length, 3);
  assert.ok(ASTRAL_BARRAGE_CONFIG.railRange >= 25);
  assert.equal(stepAstralBarrage(ab, 2.0).finished, false);
  assert.equal(stepAstralBarrage(ab, 3.0).finished, true);
});

test('F-Ult 4 (Resonance Staff) Arcane Sanctum summons 2/3 orbiting familiars that fire & heal continuously', () => {
  const as = createArcaneSanctumState(1, true);
  assert.equal(as.familiarCount, ARCANE_SANCTUM_CONFIG.greaterFamiliarCount);
  let totalFired = 0;
  let totalHealed = 0;
  for (let i = 0; i < 40; i++) {
    const res = stepArcaneSanctum(as, 0.1);
    assert.equal(res.familiarOffsets.length, 3);
    totalFired += res.firedFamiliarIndices.length;
    totalHealed += res.healAmount;
  }
  assert.ok(totalFired >= 8, `Expected familiars to fire >= 8 times in 4s, got ${totalFired}`);
  assert.ok(totalHealed >= 14, `Expected Sanctum to heal >= 14 HP in 4s, got ${totalHealed}`);
});

test('F-Ult 5 (Gravebreaker) Colossus Form scales +18%, grants 60% DR & +45% swing speed', () => {
  const cf = createColossusFormState(1, false);
  assert.equal(cf.visualScale, COLOSSUS_FORM_CONFIG.visualScale);
  assert.equal(cf.damageReduction, 0.6);
  assert.equal(cf.swingSpeedMultiplier, 1.45);
  assert.equal(stepColossusForm(cf, 3.0).finished, false);
  assert.equal(stepColossusForm(cf, 3.5).finished, true);
});

test('F-Ult 6 (Void Reapers) Gun-Kata Overclock boosts RoF +85% and picks nearest ricochet target', () => {
  const gk = createGunKataOverclockState(1, false);
  assert.equal(GUNKATA_OVERCLOCK_CONFIG.fireRateMultiplier, 1.85);
  const ric = findGunKataRicochetTarget('e1', 0, 0, [
    { id: 'e1', x: 0, z: 0, alive: true },
    { id: 'e2', x: 6, z: 0, alive: true },
    { id: 'e3', x: 3, z: 0, alive: true },
    { id: 'e4', x: 1, z: 0, alive: false },
  ]);
  assert.equal(ric?.id, 'e3');
  assert.equal(stepGunKataOverclock(gk, 6.0).finished, true);
});

test('F-Ult 7 (Rift Scythe) Reapers Mark drains HP and propagates 45% shared damage across tethered foes', () => {
  const rm = createReapersMarkState(1, false, ['e1', 'e2', 'e3']);
  const shared = computeSharedTetherDamage(rm, 'e1', 100);
  assert.deepEqual(shared.targetIds, ['e2', 'e3']);
  assert.equal(shared.sharedDamage, Math.round(100 * REAPERS_MARK_CONFIG.sharedDamageRatio));

  const unlinked = computeSharedTetherDamage(rm, 'e_other', 100);
  assert.equal(unlinked.targetIds.length, 0);

  const tick = stepReapersMark(rm, REAPERS_MARK_CONFIG.drainTickSec + 0.01);
  assert.equal(tick.shouldDrainTick, true);
  assert.ok(tick.drainDamage > 0);
});

test('all 6 new E-skill choreographies and Resonance Staff spellcasts have bold non-neutral poses', () => {
  const ids: ChoreographyId[] = [
    'pb_judgement_flash',
    'vb_starfall',
    'st_aegis_nova',
    'gb_titan_leap',
    'vr_bullet_storm',
    'rs_soul_reap',
    'st_hit1',
    'st_hit2',
    'st_hit3',
    'st_dash',
  ];

  for (const id of ids) {
    const sig = HIT_VFX_SIGNATURES[id];
    assert.ok(sig, `Missing HIT_VFX_SIGNATURES entry for ${id}`);
    assert.equal(sig.id, id);

    const mid = evaluateChoreographyPose(id, 0.45);
    assert.notDeepEqual(mid, NEUTRAL_CHOREOGRAPHY_POSE, `Pose ${id} should be dynamic at t=0.45`);
  }
});
