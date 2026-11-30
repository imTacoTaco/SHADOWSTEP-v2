import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ASSASSIN_COMBO,
  COMBAT_CONSTANTS,
  beginSpecialCharge,
  cancelAttackForDash,
  cancelSpecialCharge,
  canTriggerShadowBlink,
  createInitialPlayerCombatState,
  getActiveMeleeSpec,
  releaseSpecialCharge,
  requestPrimaryAttack,
  resetTransientWeaponCombatState,
  stepPlayerCombat,
  stepSpecialCharge,
  tryRegisterMeleeHit,
} from './combat';
import { classifyDamagePopup } from './damagePopups';
import { applyEnemyPoiseDamage, SENTINEL_VARIANTS, type StaggerState } from './enemyAi';
import { resolvePermanentModifiers } from './permanentUpgrades';
import {
  InMemoryProfileStorageAdapter,
  PlayerProfileService,
  type ProfileStorageAdapter,
} from './playerProfile';
import {
  createInitialAnomalyRunState,
  generateChamberDoors,
  getCompatibleBoonIds,
  isBoonCompatibleWithWeapon,
  rollBoonOffers,
} from './rogueliteRun';
import {
  DEFAULT_WEAPON_ID,
  WEAPON_CATALOG,
  WEAPON_IDS,
  createRunLoadoutSnapshot,
  evaluateRuptureCharge,
  getAllWeaponDefinitions,
  getWeaponComboSpec,
  getWeaponDashStrikeSpec,
  getWeaponDefinition,
  isTargetInDirectionalShockwave,
  isValidWeaponId,
  resolveModeWeaponLoadout,
  type RuptureSpecialSpec,
} from './weapons';

class FailingSaveStorageAdapter implements ProfileStorageAdapter {
  private raw: string | null = null;
  public failNextSave = false;

  loadRaw(): string | null {
    return this.raw;
  }

  saveRaw(serialized: string): boolean {
    if (this.failNextSave) {
      return false;
    }
    this.raw = serialized;
    return true;
  }

  clear(): boolean {
    this.raw = null;
    return true;
  }
}

function seedProfileWithResidue(
  storage: ProfileStorageAdapter,
  residue: number,
  lifetime = residue
): PlayerProfileService {
  // Initialize clean default profile via service first
  new PlayerProfileService({ storage });
  const parsed = JSON.parse(storage.loadRaw() || '{}');
  if (parsed && typeof parsed === 'object' && parsed.profile) {
    parsed.profile.anomalyResidue = residue;
    parsed.profile.lifetimeAnomalyResidue = lifetime;
  } else {
    parsed.anomalyResidue = residue;
    parsed.lifetimeAnomalyResidue = lifetime;
  }
  storage.saveRaw(JSON.stringify(parsed));
  return new PlayerProfileService({ storage });
}

test('weapon catalog defines all 7 playable weapons with valid costs & defaults', () => {
  assert.deepEqual([...WEAPON_IDS], [
    'spectral_daggers',
    'phase_blade',
    'void_bow',
    'resonance_staff',
    'gravebreaker',
    'void_reapers',
    'rift_scythe',
  ]);
  assert.equal(DEFAULT_WEAPON_ID, 'spectral_daggers');
  assert.equal(getAllWeaponDefinitions().length, 7);

  const daggers = getWeaponDefinition('spectral_daggers');
  const pb = getWeaponDefinition('phase_blade');
  const vb = getWeaponDefinition('void_bow');
  const rsStaff = getWeaponDefinition('resonance_staff');
  const gb = getWeaponDefinition('gravebreaker');
  const vr = getWeaponDefinition('void_reapers');
  const rs = getWeaponDefinition('rift_scythe');

  assert.equal(daggers.unlockCost, 0);
  assert.equal(daggers.unlockedByDefault, true);
  assert.equal(pb.unlockCost, 100);
  assert.equal(pb.unlockedByDefault, false);
  assert.equal(vb.unlockCost, 140);
  assert.equal(vb.unlockedByDefault, false);
  assert.equal(vb.mechanics.usesAnomalyHeat, false);
  assert.ok(vb.mechanics.ranged);
  assert.equal(rsStaff.unlockCost, 160);
  assert.equal(rsStaff.unlockedByDefault, false);
  assert.equal(rsStaff.mechanics.usesFractureMarks, true);
  assert.equal(gb.unlockCost, 150);
  assert.equal(gb.unlockedByDefault, false);
  assert.equal(vr.unlockCost, 200);
  assert.equal(vr.unlockedByDefault, false);
  assert.equal(rs.unlockCost, 250);
  assert.equal(rs.unlockedByDefault, false);

  assert.equal(isValidWeaponId('spectral_daggers'), true);
  assert.equal(isValidWeaponId('phase_blade'), true);
  assert.equal(isValidWeaponId('void_bow'), true);
  assert.equal(isValidWeaponId('resonance_staff'), true);
  assert.equal(isValidWeaponId('gravebreaker'), true);
  assert.equal(isValidWeaponId('void_reapers'), true);
  assert.equal(isValidWeaponId('rift_scythe'), true);
  assert.equal(isValidWeaponId('plasma_bow'), false);
});

test('Spectral Daggers retains exact pre-M8.4A damage, timings, reach, and mechanics without regression', () => {
  const daggers = WEAPON_CATALOG.spectral_daggers;
  assert.deepEqual(
    daggers.comboSequence.map((s) => s.damage),
    [16, 19, 30]
  );
  assert.deepEqual(
    ASSASSIN_COMBO.map((s) => s.damage),
    [16, 19, 30]
  );
  assert.deepEqual(
    daggers.comboSequence.map((s) => s.range),
    [2.8, 2.9, 3.25]
  );
  assert.equal(daggers.special.kind, 'instant_fan');
  assert.equal(daggers.special.cooldown, 1.55);
  assert.equal(daggers.mechanics.usesSpectralMark, true);
  assert.equal(daggers.mechanics.usesShadowBlink, true);
});

test('Gravebreaker has distinct heavy combat profile: higher damage, slower cadence, longer reach, heavier poise', () => {
  const daggers = WEAPON_CATALOG.spectral_daggers;
  const gb = WEAPON_CATALOG.gravebreaker;

  for (let i = 0; i < 3; i++) {
    assert.ok(gb.comboSequence[i].damage > daggers.comboSequence[i].damage);
    assert.ok(gb.comboSequence[i].poiseDamage > daggers.comboSequence[i].poiseDamage);
    assert.ok(gb.comboSequence[i].range > daggers.comboSequence[i].range);
    assert.ok(gb.comboSequence[i].windup > daggers.comboSequence[i].windup);
    assert.ok(gb.comboSequence[i].recovery > daggers.comboSequence[i].recovery);
  }
  assert.equal(gb.comboSequence[2].hitboxShape, 'overhead_corridor');
  assert.equal(gb.special.kind, 'charge_shockwave');
  assert.equal(gb.mechanics.usesSpectralMark, false);
  assert.equal(gb.mechanics.usesShadowBlink, false);
  assert.equal(gb.mechanics.twoHandedGrip, true);
});

test('Gravebreaker 3-hit combo progression, overhead Step 3 hitbox, and dash-cancel work cleanly', () => {
  const state = createInitialPlayerCombatState('gravebreaker');
  assert.equal(state.weapon, 'gravebreaker');

  // Step 1: Horizon Cleave
  const r1 = requestPrimaryAttack(state, false);
  assert.ok(r1);
  assert.equal(r1.step, 1);
  assert.equal(state.attackPhase, 'windup');

  const spec1 = getActiveMeleeSpec(state);
  assert.equal(spec1?.name, 'Horizon Cleave');

  // Advance into active window and verify wide melee cleave hits enemy at 3.8m (beyond dagger 2.8m)
  stepPlayerCombat(state, spec1!.windup + 0.02);
  assert.equal(state.attackPhase, 'active');
  const hit1 = tryRegisterMeleeHit(state, 'enemy-1', 0, 0, 0, 0, -1, 0, 0, -3.8, 0.45);
  assert.ok(hit1);
  assert.equal(hit1.damage, 34);
  // Duplicate hit in same swing is blocked
  const dupHit = tryRegisterMeleeHit(state, 'enemy-1', 0, 0, 0, 0, -1, 0, 0, -3.8, 0.45);
  assert.equal(dupHit, null);

  // Buffer Step 2 during active window
  const r2 = requestPrimaryAttack(state, false);
  assert.equal(r2, null);
  assert.ok(state.bufferedAttackTimer > 0);

  // Step in realistic frames until buffered Step 2 (Backhand Sweep) chains during recovery
  for (let i = 0; i < 20 && state.attackStep === 1; i++) {
    stepPlayerCombat(state, 0.02);
    if (state.attackPhase === 'recovery' && state.bufferedAttackTimer <= 0.02) {
      requestPrimaryAttack(state, false);
    }
  }
  assert.equal(state.attackStep, 2);
  assert.equal(getActiveMeleeSpec(state)?.name, 'Backhand Sweep');

  // Buffer Step 3 and advance to Step 3 (Grave Execution overhead corridor)
  const spec2 = getWeaponComboSpec('gravebreaker', 2);
  stepPlayerCombat(state, spec2.windup + 0.02);
  requestPrimaryAttack(state, false);
  for (let i = 0; i < 22 && state.attackStep === 2; i++) {
    stepPlayerCombat(state, 0.02);
    if (state.attackPhase === 'recovery' && state.bufferedAttackTimer <= 0.02) {
      requestPrimaryAttack(state, false);
    }
  }
  assert.equal(state.attackStep, 3);
  const spec3 = getWeaponComboSpec('gravebreaker', 3);
  assert.equal(spec3.name, 'Grave Execution');

  // Enter Step 3 active window and test corridor width check
  stepPlayerCombat(state, spec3.windup + 0.02);
  const corridorHit = tryRegisterMeleeHit(state, 'enemy-corridor', 0, 0, 0, 0, -1, 0.8, 0, -4.1, 0.45);
  assert.ok(corridorHit);
  assert.equal(corridorHit.damage, 64);

  // Far lateral target outside overhead corridor should miss
  const lateralMiss = tryRegisterMeleeHit(state, 'enemy-side', 0, 0, 0, 0, -1, 2.8, 0, -2.5, 0.45);
  assert.equal(lateralMiss, null);

  // Advance into heavy recovery window, then dash-cancel safely
  stepPlayerCombat(state, spec3.active + 0.02);
  assert.equal(state.attackPhase, 'recovery');
  cancelAttackForDash(state);
  assert.equal(state.attackPhase, 'none');
  const nextCombo = requestPrimaryAttack(state, false);
  assert.equal(nextCombo?.step, 1);
});

test('Gravebreaker heavy Dash-Strike (Rift Cleave) executes while dash physics constants remain unchanged', () => {
  // Confirm exact core dash physics constants were not altered for Gravebreaker
  assert.equal(COMBAT_CONSTANTS.dashSpeed, 17.2);
  assert.equal(COMBAT_CONSTANTS.dashDuration, 0.15);
  assert.equal(COMBAT_CONSTANTS.dashInvulnDuration, 0.2);
  assert.equal(COMBAT_CONSTANTS.dashCooldown, 0.58);

  const state = createInitialPlayerCombatState('gravebreaker');
  const dashStrike = requestPrimaryAttack(state, true);
  assert.ok(dashStrike);
  assert.equal(dashStrike.isDashStrike, true);
  const activeSpec = getActiveMeleeSpec(state);
  const expected = getWeaponDashStrikeSpec('gravebreaker');
  assert.equal(activeSpec?.name, 'Rift Cleave');
  assert.equal(activeSpec?.damage, expected.damage);
  assert.equal(activeSpec?.poiseDamage, expected.poiseDamage);
});

test('Rupture charge scaling, release, cooldown, dash-cancel, and directional shockwave geometry work deterministically', () => {
  const ruptureSpec = WEAPON_CATALOG.gravebreaker.special as RuptureSpecialSpec;
  const minEval = evaluateRuptureCharge(ruptureSpec, 0.1);
  const midEval = evaluateRuptureCharge(ruptureSpec, 0.54);
  const fullEval = evaluateRuptureCharge(ruptureSpec, 1.0);

  assert.equal(minEval.chargeRatio, 0);
  assert.equal(minEval.isFullCharge, false);
  assert.equal(minEval.damage, ruptureSpec.minDamage);
  assert.ok(midEval.damage > minEval.damage && midEval.damage < fullEval.damage);
  assert.ok(midEval.range > minEval.range && midEval.range < fullEval.range);
  assert.equal(fullEval.chargeRatio, 1);
  assert.equal(fullEval.isFullCharge, true);
  assert.equal(fullEval.damage, ruptureSpec.maxDamage);
  assert.equal(fullEval.poiseDamage, ruptureSpec.maxPoise);

  // Charge state machine + dash cancel (does not consume cooldown)
  const state = createInitialPlayerCombatState('gravebreaker');
  assert.equal(beginSpecialCharge(state), true);
  assert.equal(state.specialCharging, true);
  stepSpecialCharge(state, 0.4);
  assert.ok(state.specialChargeTime > 0.39);
  cancelSpecialCharge(state);
  assert.equal(state.specialCharging, false);
  assert.equal(state.specialCooldown, 0);

  // Full charge & release puts Rupture on cooldown + recovery
  assert.equal(beginSpecialCharge(state), true);
  stepSpecialCharge(state, 0.95);
  const release = releaseSpecialCharge(state);
  assert.ok(release);
  assert.equal(release.isFullCharge, true);
  assert.equal(state.specialCharging, false);
  assert.equal(state.specialCooldown, ruptureSpec.cooldown);
  assert.equal(state.specialRecoveryTimer, ruptureSpec.recoverySec);

  // Cannot re-begin charge while on cooldown
  assert.equal(beginSpecialCharge(state), false);

  // Directional shockwave corridor hit geometry
  assert.equal(
    isTargetInDirectionalShockwave(0, 0, 0, 0, -1, 0.9, 0, -8.5, 0.5, fullEval.range, fullEval.halfWidth),
    true
  );
  // Behind player should miss
  assert.equal(
    isTargetInDirectionalShockwave(0, 0, 0, 0, -1, 0, 0, 2.5, 0.5, fullEval.range, fullEval.halfWidth),
    false
  );
  // Too far laterally should miss
  assert.equal(
    isTargetInDirectionalShockwave(0, 0, 0, 0, -1, 5.0, 0, -5.0, 0.5, fullEval.range, fullEval.halfWidth),
    false
  );
});

test('Gravebreaker cannot trigger Spectral Daggers Shadow Blink even if mark fields exist', () => {
  const gbState = createInitialPlayerCombatState('gravebreaker');
  gbState.markedEnemyId = 'enemy-1';
  gbState.markRemaining = 5;
  assert.equal(canTriggerShadowBlink(gbState, true, 4.0), false);

  const daggerState = createInitialPlayerCombatState('spectral_daggers');
  daggerState.markedEnemyId = 'enemy-1';
  daggerState.markRemaining = 5;
  assert.equal(canTriggerShadowBlink(daggerState, true, 4.0), true);
});

test('PlayerProfileService unlocks Gravebreaker atomically, preserves lifetime Residue, and persists selection across reloads', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const svc = seedProfileWithResidue(storage, 220, 350);

  assert.equal(svc.isWeaponUnlocked('spectral_daggers'), true);
  assert.equal(svc.isWeaponUnlocked('gravebreaker'), false);
  assert.equal(svc.getSelectedWeapon(), 'spectral_daggers');

  // Cannot select locked weapon
  const lockedSelect = svc.selectWeapon('gravebreaker');
  assert.equal(lockedSelect.ok, false);
  assert.equal(lockedSelect.errorCode, 'weapon_locked');
  assert.equal(svc.getSelectedWeapon(), 'spectral_daggers');

  // Valid unlock deducts exactly 150 and leaves lifetimeAnomalyResidue untouched
  const unlock = svc.unlockWeapon('gravebreaker');
  assert.equal(unlock.ok, true);
  assert.equal(unlock.costPaid, 150);
  assert.equal(unlock.previousBalance, 220);
  assert.equal(unlock.newBalance, 70);
  assert.equal(svc.getProfile().anomalyResidue, 70);
  assert.equal(svc.getProfile().lifetimeAnomalyResidue, 350);
  assert.equal(svc.isWeaponUnlocked('gravebreaker'), true);

  // Duplicate unlock is rejected cleanly with zero extra deduction
  const dupUnlock = svc.unlockWeapon('gravebreaker');
  assert.equal(dupUnlock.ok, false);
  assert.equal(dupUnlock.errorCode, 'already_unlocked');
  assert.equal(svc.getProfile().anomalyResidue, 70);

  // Equip Gravebreaker and verify persistence across simulated browser reload
  const selectRes = svc.selectWeapon('gravebreaker');
  assert.equal(selectRes.ok, true);
  assert.equal(selectRes.weaponId, 'gravebreaker');

  const reloaded = new PlayerProfileService({ storage });
  assert.equal(reloaded.isWeaponUnlocked('gravebreaker'), true);
  assert.equal(reloaded.getSelectedWeapon(), 'gravebreaker');
  assert.equal(reloaded.getProfile().anomalyResidue, 70);
  assert.equal(reloaded.getProfile().lifetimeAnomalyResidue, 350);
});

test('weapon unlock rejects insufficient Residue, invalid IDs, and rolls back cleanly on persistence failure', () => {
  const storage = new FailingSaveStorageAdapter();
  const svc = seedProfileWithResidue(storage, 100, 100);

  // Insufficient Residue
  const poor = svc.unlockWeapon('gravebreaker');
  assert.equal(poor.ok, false);
  assert.equal(poor.errorCode, 'insufficient_residue');
  assert.equal(svc.getProfile().anomalyResidue, 100);
  assert.equal(svc.isWeaponUnlocked('gravebreaker'), false);

  // Invalid weapon ID
  const invalid = svc.unlockWeapon('plasma_bow');
  assert.equal(invalid.ok, false);
  assert.equal(invalid.errorCode, 'invalid_weapon_id');

  // Seed sufficient funds, then simulate storage write failure -> atomic rollback!
  const funded = seedProfileWithResidue(storage, 200, 200);
  storage.failNextSave = true;
  const failedPersist = funded.unlockWeapon('gravebreaker');
  assert.equal(failedPersist.ok, false);
  assert.equal(failedPersist.errorCode, 'persistence_failed');
  assert.equal(funded.getProfile().anomalyResidue, 200);
  assert.equal(funded.isWeaponUnlocked('gravebreaker'), false);
});

test('active official run blocks weapon unlock/selection and captures an immutable run loadout snapshot', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const svc = seedProfileWithResidue(storage, 300, 300);
  assert.equal(svc.unlockWeapon('gravebreaker').ok, true);
  assert.equal(svc.selectWeapon('gravebreaker').ok, true);

  const runLoadout = svc.getRunLoadoutSnapshot();
  assert.equal(runLoadout.weaponId, 'gravebreaker');
  assert.equal(runLoadout.weaponName, 'Gravebreaker');
  assert.equal(Object.isFrozen(runLoadout), true);

  const runId = svc.beginRun('anomaly_run');
  assert.ok(runId);
  assert.equal(svc.selectWeapon('spectral_daggers').errorCode, 'active_run_in_progress');
  assert.equal(svc.unlockWeapon('gravebreaker').errorCode, 'active_run_in_progress');
  assert.equal(svc.getSelectedWeapon(), 'gravebreaker');

  // End run -> switching back to Spectral Daggers is allowed again
  svc.finalizeRun(runId, 'completed', 95);
  assert.equal(svc.selectWeapon('spectral_daggers').ok, true);
  assert.equal(svc.getSelectedWeapon(), 'spectral_daggers');
  // Captured run loadout snapshot remains immutable
  assert.equal(runLoadout.weaponId, 'gravebreaker');
});

test('corrupted profile with invalid or locked selectedWeapon safely recovers to Spectral Daggers', () => {
  const storage = new InMemoryProfileStorageAdapter();
  storage.saveRaw(
    JSON.stringify({
      schemaVersion: 2,
      profileId: 'corrupt-weapon-test',
      unlockedWeapons: [], // Even if Spectral Daggers was removed!
      selectedWeapon: 'gravebreaker', // Not unlocked!
      anomalyResidue: 50,
    })
  );

  const recovered = new PlayerProfileService({ storage });
  assert.equal(recovered.isWeaponUnlocked('spectral_daggers'), true);
  assert.equal(recovered.isWeaponUnlocked('gravebreaker'), false);
  assert.equal(recovered.getSelectedWeapon(), 'spectral_daggers');
});

test('Boon compatibility excludes Spectral Daggers-only Boons for Gravebreaker and always produces valid drafts', () => {
  const daggerOnlyBoons = ['shatter_fan', 'chain_blink', 'static_detonation', 'resonant_mark'] as const;
  const gbCompatible = getCompatibleBoonIds('gravebreaker');
  const daggerCompatible = getCompatibleBoonIds('spectral_daggers');

  assert.ok(daggerCompatible.length >= 20);
  assert.ok(gbCompatible.length >= 20);
  assert.ok(gbCompatible.length < 42);

  for (const id of daggerOnlyBoons) {
    assert.equal(isBoonCompatibleWithWeapon(id, 'gravebreaker'), false);
    assert.equal(isBoonCompatibleWithWeapon(id, 'spectral_daggers'), true);
  }

  // Repeated Boon Draft rolls across all aspects never offer incompatible Boons and never return empty
  const run = createInitialAnomalyRunState();
  const aspects = ['spectral', 'overdrive', 'void', undefined] as const;
  for (let i = 0; i < 40; i++) {
    const aspect = aspects[i % aspects.length];
    const offers = rollBoonOffers(run, aspect, 3, 'gravebreaker');
    assert.equal(offers.length, 3);
    for (const offer of offers) {
      assert.equal(
        isBoonCompatibleWithWeapon(offer.id, 'gravebreaker'),
        true,
        `Unexpected incompatible Boon ${offer.id} offered for Gravebreaker`
      );
    }
  }
});

test('Lethal Resonance applies cleanly once to Gravebreaker primary, dash-strike, and Rupture damage', () => {
  const permRank5 = resolvePermanentModifiers({ lethal_resonance: 5 });
  assert.equal(permRank5.weaponDamageMultiplier, 1.2); // +20%

  const step1Base = getWeaponComboSpec('gravebreaker', 1).damage; // 34
  const step3Base = getWeaponComboSpec('gravebreaker', 3).damage; // 64
  const dashBase = getWeaponDashStrikeSpec('gravebreaker').damage; // 40
  const ruptureMaxBase = (WEAPON_CATALOG.gravebreaker.special as RuptureSpecialSpec).maxDamage; // 88

  assert.equal(Math.round(step1Base * permRank5.weaponDamageMultiplier), 41);
  assert.equal(Math.round(step3Base * permRank5.weaponDamageMultiplier), 77);
  assert.equal(Math.round(dashBase * permRank5.weaponDamageMultiplier), 48);
  assert.equal(Math.round(ruptureMaxBase * permRank5.weaponDamageMultiplier), 106);

  // Confirm no double application (1.2 * 1.2 = 1.44 would give 49 for step1)
  assert.notEqual(Math.round(step1Base * permRank5.weaponDamageMultiplier), Math.round(step1Base * 1.44));
});

test('Gravebreaker high-poise hits respect enemy stagger immunity to prevent infinite stun-locks', () => {
  const bossCfg = SENTINEL_VARIANTS.fractured_boss;
  const staggerState: StaggerState = {
    poise: bossCfg.maxPoise,
    staggerImmuneTimer: 0,
  };
  const ruptureFull = evaluateRuptureCharge(
    WEAPON_CATALOG.gravebreaker.special as RuptureSpecialSpec,
    1.0
  );

  // Enough poise damage breaks poise once
  let brokeOnce = false;
  for (let i = 0; i < 4; i++) {
    const res = applyEnemyPoiseDamage(staggerState, 'fractured_boss', ruptureFull.poiseDamage, false);
    if (res.staggered) {
      brokeOnce = true;
      break;
    }
  }
  assert.equal(brokeOnce, true);
  assert.ok(staggerState.staggerImmuneTimer >= bossCfg.staggerImmunityDuration);

  // Immediate follow-up Grave Execution or Rupture cannot re-stagger during stagger immunity window
  const followUp = applyEnemyPoiseDamage(staggerState, 'fractured_boss', 200, false);
  assert.equal(followUp.staggered, false);
});

test('damage popup classification tags Gravebreaker executions and Rupture hits cleanly', () => {
  const execPopup = classifyDamagePopup({ kind: 'greatsword', step: 3 }, false, false);
  assert.equal(execPopup.kind, 'finisher');
  assert.equal(execPopup.label, 'EXECUTION');

  const rupturePopup = classifyDamagePopup({ kind: 'rupture' }, false, true);
  assert.equal(rupturePopup.kind, 'mark');
  assert.equal(rupturePopup.label, 'RUPTURE · KILL');

  const loadout = createRunLoadoutSnapshot('gravebreaker');
  assert.equal(loadout.weaponId, 'gravebreaker');
  assert.equal(loadout.weaponName, 'Gravebreaker');
});

test('resetTransientWeaponCombatState clears active swings, Rupture charge, marks, and cooldowns while preserving weapon and HP', () => {
  const state = createInitialPlayerCombatState('gravebreaker');
  state.hp = 68;
  state.maxHp = 115;
  requestPrimaryAttack(state, false);
  state.swingHitIds.add('e1');
  state.specialCharging = true;
  state.specialChargeTime = 0.72;
  state.specialCooldown = 3.5;
  state.specialRecoveryTimer = 0.3;
  state.markCooldown = 1.2;
  state.blinkCooldown = 4.0;
  state.markedEnemyId = 'e1';
  state.markRemaining = 6.5;

  resetTransientWeaponCombatState(state);

  assert.equal(state.weapon, 'gravebreaker');
  assert.equal(state.hp, 68);
  assert.equal(state.maxHp, 115);
  assert.equal(state.attackPhase, 'none');
  assert.equal(state.attackStep, 0);
  assert.equal(state.attackTimer, 0);
  assert.equal(state.swingHitIds.size, 0);
  assert.equal(state.specialCharging, false);
  assert.equal(state.specialChargeTime, 0);
  assert.equal(state.specialCooldown, 0);
  assert.equal(state.specialRecoveryTimer, 0);
  assert.equal(state.markedEnemyId, null);
  assert.equal(state.markRemaining, 0);
});

test('non-official modes isolate weapon loadout to Spectral Daggers unless explicit dev override is passed', () => {
  // Official Anomaly Run uses profile's selected weapon
  const officialGb = resolveModeWeaponLoadout('anomaly_run', 'gravebreaker', null);
  assert.equal(officialGb.weaponId, 'gravebreaker');
  assert.equal(Object.isFrozen(officialGb), true);

  // Direct urban arenas & Classic Broken Chapel default to Spectral Daggers even when Gravebreaker is equipped
  const directModes = ['urban_garage', 'urban_subway', 'urban_rooftop', 'main'] as const;
  for (const mode of directModes) {
    const isolated = resolveModeWeaponLoadout(mode, 'gravebreaker', null);
    assert.equal(
      isolated.weaponId,
      'spectral_daggers',
      `Non-official mode ${mode} must default to Spectral Daggers`
    );

    // Explicit dev override works for direct arena testing
    const devOverride = resolveModeWeaponLoadout(mode, 'spectral_daggers', 'gravebreaker');
    assert.equal(devOverride.weaponId, 'gravebreaker');
  }
});

test('chamber door copy adapts cleanly for Gravebreaker and permanentModCompatibility flags are explicit', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const run = createInitialAnomalyRunState(seed * 7919);
    const gbDoors = generateChamberDoors(run, 'gravebreaker');
    for (const door of gbDoors) {
      if (door.rewardType === 'boon_spectral') {
        assert.ok(
          !door.rewardSubtext.includes('Blink'),
          `Gravebreaker Spectral Core door should not advertise Blink: ${door.rewardSubtext}`
        );
        assert.ok(door.rewardSubtext.includes('Cleave'));
      }
    }
  }

  assert.deepEqual(WEAPON_CATALOG.spectral_daggers.permanentModCompatibility, {
    lethalResonanceAppliesToPrimary: true,
    lethalResonanceAppliesToDashStrike: true,
    lethalResonanceAppliesToSpecial: true,
  });
  assert.deepEqual(WEAPON_CATALOG.gravebreaker.permanentModCompatibility, {
    lethalResonanceAppliesToPrimary: true,
    lethalResonanceAppliesToDashStrike: true,
    lethalResonanceAppliesToSpecial: true,
  });
});
