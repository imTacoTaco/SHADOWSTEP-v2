import test from 'node:test';
import assert from 'node:assert/strict';
import { COMBAT_CONSTANTS } from './combat';
import {
  DEFIANCE_ECHO_COSTS,
  MIN_SAFE_DASH_RECHARGE_SEC,
  NEUTRAL_PERMANENT_MODIFIERS,
  PERMANENT_UPGRADE_CATALOG,
  PERMANENT_UPGRADE_IDS,
  PERMANENT_UPGRADE_LIST,
  PHASE_DEFIANCE_BASE_RESTORE_RATIO,
  STANDARD_FIVE_RANK_COSTS,
  computeEffectiveDashCooldown,
  computeEffectiveMaxHp,
  computeEffectiveWeaponBaseDamage,
  computeMitigatedIncomingDamage,
  computePhaseDefianceRestoreRatio,
  getNextUpgradeCost,
  getUpgradeRank,
  isValidPermanentUpgradeId,
  resolvePermanentModifiers,
  sanitizePermanentUpgradeRanks,
} from './permanentUpgrades';
import {
  InMemoryProfileStorageAdapter,
  PlayerProfileService,
  createDefaultPlayerProfile,
  isOfficialProgressionMode,
  migrateAndValidateProfile,
  type ProfileStorageAdapter,
} from './playerProfile';
import {
  applyChamberClearToLedger,
  applyEnemyDefeatToLedger,
  createRunRewardLedger,
  settleRunRewardLedger,
} from './residueEconomy';
import {
  BOON_CATALOG,
  computeBoonModifiers,
  createInitialAnomalyRunState,
  tryTriggerPhaseDefiance,
} from './rogueliteRun';
import type { ActiveBoon, BoonId, BoonRarity, EncounterMode } from './types';

function makeActiveBoon(id: BoonId, rarity: BoonRarity, level = 1): ActiveBoon {
  const entry = BOON_CATALOG[id];
  return {
    id,
    name: entry.name,
    aspect: entry.aspect,
    family: entry.family,
    rarity,
    level,
    accentHex: entry.accentHex,
    shortStat: entry.shortStatFor(rarity),
  };
}

function createSeededService(residue: number, permanentUpgrades: Record<string, number> = {}) {
  const base = createDefaultPlayerProfile('2026-11-25T10:00:00.000Z');
  base.anomalyResidue = residue;
  base.lifetimeAnomalyResidue = residue;
  base.permanentUpgrades = { ...permanentUpgrades };
  const storage = new InMemoryProfileStorageAdapter(JSON.stringify(base));
  let tick = 0;
  const service = new PlayerProfileService({
    storage,
    now: () => `2026-11-25T10:01:${String(++tick).padStart(2, '0')}.000Z`,
  });
  return { service, storage };
}

class ToggleFailStorageAdapter implements ProfileStorageAdapter {
  private raw: string | null;
  public failSaves = false;
  public saveAttempts = 0;

  constructor(initialRaw: string | null) {
    this.raw = initialRaw;
  }

  loadRaw(): string | null {
    return this.raw;
  }

  saveRaw(serialized: string): boolean {
    this.saveAttempts += 1;
    if (this.failSaves) {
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

class ReentrantStorageAdapter implements ProfileStorageAdapter {
  private raw: string | null;
  public onSave: (() => void) | null = null;

  constructor(initialRaw: string | null) {
    this.raw = initialRaw;
  }

  loadRaw(): string | null {
    return this.raw;
  }

  saveRaw(serialized: string): boolean {
    this.raw = serialized;
    if (this.onSave) {
      const cb = this.onSave;
      this.onSave = null;
      cb();
    }
    return true;
  }

  clear(): boolean {
    this.raw = null;
    return true;
  }
}

test('1. Catalog validation: all six upgrades, ranks, costs, metadata, and formatters', () => {
  assert.equal(PERMANENT_UPGRADE_IDS.length, 6);
  assert.equal(PERMANENT_UPGRADE_LIST.length, 6);
  assert.deepEqual([...STANDARD_FIVE_RANK_COSTS], [40, 80, 150, 250, 400]);
  assert.deepEqual([...DEFIANCE_ECHO_COSTS], [80, 180, 350]);

  for (const def of PERMANENT_UPGRADE_LIST) {
    assert.equal(isValidPermanentUpgradeId(def.id), true);
    assert.equal(PERMANENT_UPGRADE_CATALOG[def.id], def);
    assert.ok(def.name.length > 0);
    assert.ok(def.description.length > 0);
    assert.ok(def.iconId.length > 0);
    assert.equal(def.rankCosts.length, def.maxRank);

    if (def.id === 'defiance_echo') {
      assert.equal(def.maxRank, 3);
      assert.deepEqual([...def.rankCosts], [80, 180, 350]);
    } else {
      assert.equal(def.maxRank, 5);
      assert.deepEqual([...def.rankCosts], [40, 80, 150, 250, 400]);
    }

    for (let r = 0; r < def.maxRank; r++) {
      assert.equal(getNextUpgradeCost(def.id, r), def.rankCosts[r]);
      assert.ok(def.formatCurrentEffect(r).length > 0);
      assert.ok(def.formatNextEffect(r).length > 0);
    }
    assert.equal(getNextUpgradeCost(def.id, def.maxRank), null);
    assert.equal(def.formatNextEffect(def.maxRank), 'Maximum Rank');
  }

  assert.equal(isValidPermanentUpgradeId('unknown_upgrade'), false);
  assert.equal(PERMANENT_UPGRADE_CATALOG.defiance_echo.formatCurrentEffect(0), '45% HP Restored');
  assert.equal(PERMANENT_UPGRADE_CATALOG.defiance_echo.formatNextEffect(0), '50% HP Restored');
  assert.equal(PERMANENT_UPGRADE_CATALOG.defiance_echo.formatCurrentEffect(3), '60% HP Restored');
});

test('2. Successful upgrade purchases deduct spendable balance, preserve lifetime Residue, and progress to max rank', () => {
  const totalStandardCost = 40 + 80 + 150 + 250 + 400; // 920
  const { service, storage } = createSeededService(1000);
  const initialSaves = storage.saveCount;

  const expectedCosts = [40, 80, 150, 250, 400];
  let expectedBalance = 1000;

  for (let rank = 0; rank < 5; rank++) {
    const res = service.purchasePermanentUpgrade('vital_anchor', rank);
    assert.equal(res.ok, true);
    assert.equal(res.upgradeId, 'vital_anchor');
    assert.equal(res.previousRank, rank);
    assert.equal(res.newRank, rank + 1);
    assert.equal(res.costPaid, expectedCosts[rank]);
    assert.equal(res.previousBalance, expectedBalance);
    expectedBalance -= expectedCosts[rank];
    assert.equal(res.newBalance, expectedBalance);
    assert.equal(res.profile.anomalyResidue, expectedBalance);
    assert.equal(res.profile.lifetimeAnomalyResidue, 1000);
    assert.equal(getUpgradeRank(res.profile.permanentUpgrades, 'vital_anchor'), rank + 1);
  }

  assert.equal(service.getProfile().anomalyResidue, 1000 - totalStandardCost);
  assert.equal(service.getProfile().lifetimeAnomalyResidue, 1000);
  assert.equal(storage.saveCount - initialSaves, 5);
});

test('3. Insufficient funds purchase is rejected without mutating balance, rank, or storage', () => {
  const { service, storage } = createSeededService(39);
  const savesBefore = storage.saveCount;

  const res = service.purchasePermanentUpgrade('vital_anchor', 0);
  assert.equal(res.ok, false);
  assert.equal(res.errorCode, 'insufficient_residue');
  assert.equal(res.costPaid, 0);
  assert.equal(res.newRank, 0);
  assert.equal(res.newBalance, 39);
  assert.equal(service.getProfile().anomalyResidue, 39);
  assert.equal(getUpgradeRank(service.getProfile().permanentUpgrades, 'vital_anchor'), 0);
  assert.equal(storage.saveCount, savesBefore);

  // Defiance Echo Rank 1 requires 80
  const { service: s2 } = createSeededService(79);
  const res2 = s2.purchasePermanentUpgrade('defiance_echo', 0);
  assert.equal(res2.ok, false);
  assert.equal(res2.errorCode, 'insufficient_residue');
  assert.equal(s2.getProfile().anomalyResidue, 79);
});

test('4. Maximum-rank purchase is rejected cleanly for both 5-rank and 3-rank upgrades', () => {
  const { service, storage } = createSeededService(5000, {
    lethal_resonance: 5,
    defiance_echo: 3,
  });
  const savesBefore = storage.saveCount;

  const r1 = service.purchasePermanentUpgrade('lethal_resonance', 5);
  assert.equal(r1.ok, false);
  assert.equal(r1.errorCode, 'already_max_rank');
  assert.equal(r1.previousRank, 5);
  assert.equal(r1.newRank, 5);

  const r2 = service.purchasePermanentUpgrade('defiance_echo', 3);
  assert.equal(r2.ok, false);
  assert.equal(r2.errorCode, 'already_max_rank');
  assert.equal(r2.previousRank, 3);
  assert.equal(r2.newRank, 3);

  assert.equal(service.getProfile().anomalyResidue, 5000);
  assert.equal(storage.saveCount, savesBefore);
});

test('5. Invalid upgrade ID is rejected without side effects', () => {
  const { service, storage } = createSeededService(500);
  const savesBefore = storage.saveCount;

  const res = service.purchasePermanentUpgrade('nonexistent_upgrade', 0);
  assert.equal(res.ok, false);
  assert.equal(res.errorCode, 'invalid_upgrade_id');
  assert.equal(service.getProfile().anomalyResidue, 500);
  assert.equal(storage.saveCount, savesBefore);
});

test('6. Duplicate rapid-click / stale expectedCurrentRank & concurrent re-entrancy are blocked', () => {
  const { service } = createSeededService(500);

  // First click succeeds at rank 0 -> 1
  const first = service.purchasePermanentUpgrade('phase_recovery', 0);
  assert.equal(first.ok, true);
  assert.equal(first.newRank, 1);
  assert.equal(first.newBalance, 460);

  // Rapid duplicate click still passing stale expectedCurrentRank = 0 must fail
  const stale = service.purchasePermanentUpgrade('phase_recovery', 0);
  assert.equal(stale.ok, false);
  assert.equal(stale.errorCode, 'stale_rank');
  assert.equal(stale.previousRank, 1);
  assert.equal(stale.newRank, 1);
  assert.equal(stale.newBalance, 460);
  assert.equal(service.getProfile().anomalyResidue, 460);

  // Re-entrant concurrent request during persistence must be rejected
  const base = createDefaultPlayerProfile('2026-11-25T10:00:00.000Z');
  base.anomalyResidue = 500;
  base.lifetimeAnomalyResidue = 500;
  const reentrantStorage = new ReentrantStorageAdapter(JSON.stringify(base));
  const reentrantService = new PlayerProfileService({ storage: reentrantStorage });
  let nestedResultCode: string | undefined;
  reentrantStorage.onSave = () => {
    const nested = reentrantService.purchasePermanentUpgrade('vital_anchor', 0);
    assert.equal(nested.ok, false);
    nestedResultCode = nested.errorCode;
  };
  const outer = reentrantService.purchasePermanentUpgrade('vital_anchor', 0);
  assert.equal(outer.ok, true);
  assert.equal(nestedResultCode, 'transaction_in_progress');
  assert.equal(reentrantService.getProfile().anomalyResidue, 460);
  assert.equal(getUpgradeRank(reentrantService.getProfile().permanentUpgrades, 'vital_anchor'), 1);
});

test('7. Persistence failure atomically rolls back in-memory balance and upgrade rank', () => {
  const base = createDefaultPlayerProfile('2026-11-25T10:00:00.000Z');
  base.anomalyResidue = 200;
  base.lifetimeAnomalyResidue = 200;
  const failingStorage = new ToggleFailStorageAdapter(JSON.stringify(base));
  const service = new PlayerProfileService({ storage: failingStorage });

  failingStorage.failSaves = true;
  const res = service.purchasePermanentUpgrade('hollow_resistance', 0);
  assert.equal(res.ok, false);
  assert.equal(res.errorCode, 'persistence_failed');
  assert.equal(res.newRank, 0);
  assert.equal(res.newBalance, 200);
  assert.equal(service.getProfile().anomalyResidue, 200);
  assert.equal(getUpgradeRank(service.getProfile().permanentUpgrades, 'hollow_resistance'), 0);

  // Once storage recovers, the purchase succeeds cleanly
  failingStorage.failSaves = false;
  const retry = service.purchasePermanentUpgrade('hollow_resistance', 0);
  assert.equal(retry.ok, true);
  assert.equal(retry.newRank, 1);
  assert.equal(retry.newBalance, 160);
});

test('8. Purchases are prohibited during an active official Anomaly Run and allowed again after finalization', () => {
  const { service } = createSeededService(300);
  const runId = service.beginRun('anomaly_run', 0, 'run_active_block_test');
  assert.equal(runId, 'run_active_block_test');

  const blocked = service.purchasePermanentUpgrade('vital_anchor', 0);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.errorCode, 'active_run_in_progress');
  assert.equal(service.getProfile().anomalyResidue, 300);

  service.finalizeRun(runId, 'failed', 42);

  const allowed = service.purchasePermanentUpgrade('vital_anchor', 0);
  assert.equal(allowed.ok, true);
  assert.equal(allowed.newRank, 1);
  assert.equal(allowed.newBalance, 260);
});

test('9. Profile migration, rank clamping, and persistence across reloads', () => {
  // M8.1 legacy v1 save without permanentUpgrades or M8.2 settlement fields
  const v1Raw = {
    profileId: 'prof_v1_legacy',
    schemaVersion: 1,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-02T00:00:00.000Z',
    anomalyResidue: 120,
    lifetimeAnomalyResidue: 120,
    unlockedWeapons: ['spectral_daggers'],
    selectedWeapon: 'spectral_daggers',
    runsStarted: 2,
    runsCompleted: 1,
    runsFailed: 1,
    runsAbandoned: 0,
  };
  const migratedV1 = migrateAndValidateProfile(v1Raw, '2026-11-25T10:00:00.000Z');
  assert.equal(migratedV1.recovered, false);
  assert.equal(migratedV1.migrated, true);
  assert.deepEqual(migratedV1.profile.permanentUpgrades, {});
  assert.equal(migratedV1.profile.anomalyResidue, 120);

  // Corrupted / out-of-bounds ranks clamp safely to catalog limits
  const sanitized = sanitizePermanentUpgradeRanks({
    vital_anchor: 99,
    defiance_echo: 7,
    lethal_resonance: 2.8,
    phase_recovery: -4,
    hollow_resistance: Number.NaN,
    residue_affinity: 0,
    future_upgrade_v9: 3,
  });
  assert.deepEqual(sanitized, {
    vital_anchor: 5,
    defiance_echo: 3,
    lethal_resonance: 2,
    future_upgrade_v9: 3,
  });

  // Reload persistence across fresh PlayerProfileService instances
  const { service, storage } = createSeededService(300);
  assert.equal(service.purchasePermanentUpgrade('vital_anchor', 0).ok, true);
  assert.equal(service.purchasePermanentUpgrade('defiance_echo', 0).ok, true);
  assert.equal(service.purchasePermanentUpgrade('residue_affinity', 0).ok, true);

  const reloaded = new PlayerProfileService({ storage });
  assert.equal(reloaded.lastLoadStatus, 'loaded');
  assert.equal(reloaded.getProfile().anomalyResidue, 300 - 40 - 80 - 40);
  assert.equal(reloaded.getProfile().lifetimeAnomalyResidue, 300);
  assert.equal(getUpgradeRank(reloaded.getProfile().permanentUpgrades, 'vital_anchor'), 1);
  assert.equal(getUpgradeRank(reloaded.getProfile().permanentUpgrades, 'defiance_echo'), 1);
  assert.equal(getUpgradeRank(reloaded.getProfile().permanentUpgrades, 'residue_affinity'), 1);
});

test('10. Permanent modifier calculations and safe bounds across zero, mid, and max ranks', () => {
  assert.equal(resolvePermanentModifiers({}), NEUTRAL_PERMANENT_MODIFIERS);
  assert.equal(resolvePermanentModifiers(null), NEUTRAL_PERMANENT_MODIFIERS);

  const mid = resolvePermanentModifiers({
    vital_anchor: 2,
    lethal_resonance: 3,
    phase_recovery: 2,
    hollow_resistance: 4,
    residue_affinity: 3,
    defiance_echo: 2,
  });
  assert.equal(mid.maxHpMultiplier, 1.1);
  assert.equal(mid.weaponDamageMultiplier, 1.12);
  assert.equal(mid.dashCooldownMultiplier, 0.94);
  assert.equal(mid.incomingDamageReduction, 0.08);
  assert.equal(mid.residueAffinityBonusRate, 0.15);
  assert.equal(mid.phaseDefianceBonusRestoreRatio, 0.1);

  const maxed = resolvePermanentModifiers({
    vital_anchor: 5,
    lethal_resonance: 5,
    phase_recovery: 5,
    hollow_resistance: 5,
    residue_affinity: 5,
    defiance_echo: 3,
  });
  assert.equal(maxed.maxHpMultiplier, 1.25);
  assert.equal(maxed.weaponDamageMultiplier, 1.2);
  assert.equal(maxed.dashCooldownMultiplier, 0.85);
  assert.equal(maxed.incomingDamageReduction, 0.1);
  assert.equal(maxed.residueAffinityBonusRate, 0.25);
  assert.equal(maxed.phaseDefianceBonusRestoreRatio, 0.15);
  assert.equal(computePhaseDefianceRestoreRatio(maxed), 0.6);

  // Over-rank input still clamps safely to catalog bounds
  const clamped = resolvePermanentModifiers({
    vital_anchor: 99,
    lethal_resonance: 99,
    phase_recovery: 99,
    hollow_resistance: 99,
    residue_affinity: 99,
    defiance_echo: 99,
  });
  assert.deepEqual(clamped, maxed);
});

test('11. Permanent + temporary Boon stacking rules, weapon-only scope, and safe mitigation floors', () => {
  const maxed = resolvePermanentModifiers({
    vital_anchor: 5, // +25% base HP
    lethal_resonance: 5, // +20% weapon base damage
    phase_recovery: 5, // -15% dash cooldown
    hollow_resistance: 5, // 10% damage reduction
  });

  // Vital Anchor + Kinetic Plating (aegis_pulse: additive Boon HP on top of permanent base)
  const kineticBoon = computeBoonModifiers([makeActiveBoon('aegis_pulse', 'rare', 1)]);
  assert.equal(kineticBoon.maxHpBonus, Math.round(25 * 1.35)); // 34
  assert.equal(
    computeEffectiveMaxHp(COMBAT_CONSTANTS.playerMaxHp, maxed, kineticBoon.maxHpBonus),
    125 + 34
  );

  // Lethal Resonance + Phase Edge (multiplicative for weapon hits)
  const phaseEdgeBoon = computeBoonModifiers([makeActiveBoon('phase_edge', 'epic', 1)]);
  const baseDaggerHit = 20;
  const weaponBaseWithPerm = computeEffectiveWeaponBaseDamage(baseDaggerHit, maxed);
  assert.equal(weaponBaseWithPerm, 24);
  assert.equal(
    Math.round(weaponBaseWithPerm * phaseEdgeBoon.comboDamageMult),
    Math.round(24 * (1 + 0.24 * 1.75))
  );
  // Unrelated AoE / proc damage does NOT pass through Lethal Resonance
  const dashBurstBoon = computeBoonModifiers([makeActiveBoon('rift_dash', 'rare', 1)]);
  assert.equal(dashBurstBoon.dashBurstDamage, Math.round(18 * 1.35)); // Unmodified by weaponDamageMultiplier

  // Phase Recovery + Phantom Reflex (multiplicative with 0.22s safe floor)
  const phantomBoon = computeBoonModifiers([makeActiveBoon('phantom_reflex', 'epic', 1)]);
  const stackedDashCd = computeEffectiveDashCooldown(
    COMBAT_CONSTANTS.dashCooldown,
    maxed,
    phantomBoon.dashCooldownMult
  );
  const expectedRaw =
    Math.round(COMBAT_CONSTANTS.dashCooldown * 0.85 * phantomBoon.dashCooldownMult * 1000) / 1000;
  assert.equal(stackedDashCd, expectedRaw);
  assert.ok(stackedDashCd >= MIN_SAFE_DASH_RECHARGE_SEC);
  // Extreme boon cooldown mult still respects safe lower floor
  assert.equal(computeEffectiveDashCooldown(0.4, maxed, 0.2), MIN_SAFE_DASH_RECHARGE_SEC);

  // Hollow Resistance incoming damage mitigation & >= 1 floor
  assert.equal(computeMitigatedIncomingDamage(20, maxed), 18);
  assert.equal(computeMitigatedIncomingDamage(1, maxed), 1); // Never reduces positive hit to 0
  assert.equal(computeMitigatedIncomingDamage(0, maxed), 0);
  assert.equal(computeMitigatedIncomingDamage(20, NEUTRAL_PERMANENT_MODIFIERS), 20);
});

test('12. Chamber transitions and repeated Boon recomputations never double-apply permanent modifiers', () => {
  const mods = resolvePermanentModifiers({
    vital_anchor: 3, // +15% -> 115 base
    phase_recovery: 4, // -12%
  });

  const chamber1MaxHp = computeEffectiveMaxHp(COMBAT_CONSTANTS.playerMaxHp, mods, 0);
  assert.equal(chamber1MaxHp, 115);

  // Simulate acquiring Kinetic Plating in Chamber 1, then transitioning through Chambers 2..5
  let runningMaxHp = chamber1MaxHp;
  const boons: ActiveBoon[] = [makeActiveBoon('aegis_pulse', 'common', 1)];
  for (let chamber = 2; chamber <= 5; chamber++) {
    const boonMods = computeBoonModifiers(boons);
    runningMaxHp = computeEffectiveMaxHp(COMBAT_CONSTANTS.playerMaxHp, mods, boonMods.maxHpBonus);
  }
  assert.equal(runningMaxHp, 115 + 25); // Never compounds 115 * 1.15 across chambers
});

test('13. Direct urban arenas, Combat Test Arenas, Mixed Trials, and Classic Broken Chapel are excluded from permanent upgrades', () => {
  const nonOfficialModes: EncounterMode[] = [
    'main',
    'urban_garage',
    'urban_subway',
    'urban_rooftop',
    'arena_sentinel',
    'arena_exemplar',
    'arena_stalker',
    'arena_acolyte',
    'challenge_a',
    'challenge_b',
    'challenge_c',
  ];

  assert.equal(isOfficialProgressionMode('anomaly_run'), true);
  for (const mode of nonOfficialModes) {
    assert.equal(isOfficialProgressionMode(mode), false);
    const modeMods = isOfficialProgressionMode(mode)
      ? resolvePermanentModifiers({ vital_anchor: 5, lethal_resonance: 5 })
      : NEUTRAL_PERMANENT_MODIFIERS;
    assert.equal(modeMods, NEUTRAL_PERMANENT_MODIFIERS);
    assert.equal(computeEffectiveMaxHp(COMBAT_CONSTANTS.playerMaxHp, modeMods, 0), 100);
  }
});

test('14. Phase Defiance restoration scales with Defiance Echo ranks 0..3 without granting extra charges', () => {
  const expectedRatios = [
    PHASE_DEFIANCE_BASE_RESTORE_RATIO,
    0.5,
    0.55,
    0.6,
  ];

  for (let rank = 0; rank <= 3; rank++) {
    const mods = resolvePermanentModifiers({
      vital_anchor: 4, // 120 Max HP
      defiance_echo: rank,
    });
    const maxHp = computeEffectiveMaxHp(COMBAT_CONSTANTS.playerMaxHp, mods, 0);
    assert.equal(maxHp, 120);

    const run = createInitialAnomalyRunState(4041 + rank);
    assert.equal(run.phaseDefiances, 1);
    assert.equal(run.maxPhaseDefiances, 1);

    const trigger = tryTriggerPhaseDefiance(run, maxHp, mods.phaseDefianceBonusRestoreRatio);
    assert.equal(trigger.triggered, true);
    assert.equal(trigger.restoredHp, Math.round(maxHp * expectedRatios[rank]));
    assert.equal(run.phaseDefiances, 0);
    assert.equal(run.maxPhaseDefiances, 1);

    // No second charge granted by Defiance Echo
    const secondTrigger = tryTriggerPhaseDefiance(run, maxHp, mods.phaseDefianceBonusRestoreRatio);
    assert.equal(secondTrigger.triggered, false);
    assert.equal(secondTrigger.restoredHp, 0);
  }
});

test('15. Residue Affinity applies cleanly after outcome retention across completed, failed, and abandoned runs', () => {
  // Rank 2 (+10%) on completed run
  const completedLedger = createRunRewardLedger('run_aff_complete', {
    residueAffinityRank: 2,
    residueAffinityBonusRate: 0.1,
  });
  applyEnemyDefeatToLedger(completedLedger, 'e1', 'hollow', 10); // +1
  applyEnemyDefeatToLedger(completedLedger, 'e2', 'warden', 20); // +5 (elite)
  applyChamberClearToLedger(completedLedger, 1, 30); // +10
  applyEnemyDefeatToLedger(completedLedger, 'b1', 'fractured_boss', 100); // +30 (boss)
  // Earned before completion = 46; completion bonus = +50 -> totalEarned = 96
  const completedRes = settleRunRewardLedger(
    completedLedger,
    'completed',
    '2026-11-25T10:10:00.000Z',
    120
  );
  assert.equal(completedRes.settledNow, true);
  assert.equal(completedLedger.totalEarnedResidue, 96);
  assert.equal(completedLedger.baseRetainedResidue, 96);
  assert.equal(completedLedger.affinityBonusResidue, Math.floor(96 * 0.1)); // 9
  assert.equal(completedLedger.settledResidue, 105);

  // Rank 3 (+15%) on failed run (100% retention, no completion bonus)
  const failedLedger = createRunRewardLedger('run_aff_fail', {
    residueAffinityRank: 3,
    residueAffinityBonusRate: 0.15,
  });
  for (let i = 0; i < 5; i++) {
    applyEnemyDefeatToLedger(failedLedger, `s${i}`, 'hollow', 5 + i); // +5
  }
  applyChamberClearToLedger(failedLedger, 1, 20); // +10 -> totalEarned = 15
  settleRunRewardLedger(failedLedger, 'failed', '2026-11-25T10:12:00.000Z', 45);
  assert.equal(failedLedger.totalEarnedResidue, 15);
  assert.equal(failedLedger.baseRetainedResidue, 15);
  assert.equal(failedLedger.affinityBonusResidue, Math.floor(15 * 0.15)); // 2
  assert.equal(failedLedger.settledResidue, 17);

  // Rank 5 (+25%) on abandoned run (50% retention rounded down FIRST, then +25% rounded down)
  const abandonedLedger = createRunRewardLedger('run_aff_abandon', {
    residueAffinityRank: 5,
    residueAffinityBonusRate: 0.25,
  });
  applyChamberClearToLedger(abandonedLedger, 1, 20); // +10
  applyChamberClearToLedger(abandonedLedger, 2, 40); // +10
  applyEnemyDefeatToLedger(abandonedLedger, 'e1', 'hollow', 50); // +1 -> totalEarned = 21
  settleRunRewardLedger(abandonedLedger, 'abandoned', '2026-11-25T10:15:00.000Z', 60);
  // Base retained = floor(21 * 0.5) = 10; affinity bonus = floor(10 * 0.25) = 2; total = 12
  assert.equal(abandonedLedger.baseRetainedResidue, 10);
  assert.equal(abandonedLedger.affinityBonusResidue, 2);
  assert.equal(abandonedLedger.settledResidue, 12);
});

test('16. Interrupted-run reload recovery preserves run-start Residue Affinity with zero duplicate payouts', () => {
  const { service, storage } = createSeededService(200, { residue_affinity: 4 }); // +20%
  const mods = service.getResolvedPermanentModifiers();
  assert.equal(mods.residueAffinityBonusRate, 0.2);

  const runId = service.beginRun('anomaly_run', 0, 'run_interrupt_affinity', mods);
  assert.equal(runId, 'run_interrupt_affinity');
  service.recordChamberCleared(runId, 1, 20); // +10
  service.recordChamberCleared(runId, 2, 40); // +10
  service.recordEnemyDefeated(runId, 'e_elite', 'warden', false, 45); // +5 -> totalEarned = 25

  // Simulate abrupt browser reload without finalizeRun()
  const recoveredService = new PlayerProfileService({ storage });
  const recovery = recoveredService.getLastRecoveredSettlement();
  assert.ok(recovery);
  assert.equal(recovery.runId, 'run_interrupt_affinity');
  assert.equal(recovery.outcome, 'abandoned');
  assert.equal(recovery.ledger.residueAffinityRank, 4);
  assert.equal(recovery.ledger.residueAffinityBonusRate, 0.2);
  // baseRetained = floor(25 * 0.5) = 12; affinityBonus = floor(12 * 0.2) = 2; final = 14
  assert.equal(recovery.ledger.baseRetainedResidue, 12);
  assert.equal(recovery.ledger.affinityBonusResidue, 2);
  assert.equal(recovery.ledger.settledResidue, 14);
  assert.equal(recoveredService.getProfile().anomalyResidue, 214);
  assert.equal(recoveredService.getProfile().lifetimeAnomalyResidue, 214);

  // Subsequent reload must NOT double-pay
  const secondReload = new PlayerProfileService({ storage });
  assert.equal(secondReload.getLastRecoveredSettlement(), null);
  assert.equal(secondReload.getProfile().anomalyResidue, 214);
});

test('17. Profile reset clears permanentUpgrades, Residue, and resolves neutral modifiers', () => {
  const { service } = createSeededService(400, {
    vital_anchor: 3,
    lethal_resonance: 2,
    defiance_echo: 1,
  });
  assert.equal(service.getResolvedPermanentModifiers().maxHpMultiplier, 1.15);

  const resetProfile = service.resetProfile();
  assert.deepEqual(resetProfile.permanentUpgrades, {});
  assert.equal(resetProfile.anomalyResidue, 0);
  assert.equal(resetProfile.lifetimeAnomalyResidue, 0);
  assert.equal(service.getResolvedPermanentModifiers(), NEUTRAL_PERMANENT_MODIFIERS);
});
