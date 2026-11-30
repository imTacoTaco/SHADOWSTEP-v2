import assert from 'node:assert/strict';
import test from 'node:test';
import {
  InMemoryProfileStorageAdapter,
  PLAYER_PROFILE_SCHEMA_VERSION,
  PlayerProfileService,
  migrateAndValidateProfile,
} from './playerProfile';
import {
  RESIDUE_ECONOMY_CONFIG,
  applyChamberClearToLedger,
  applyEnemyDefeatToLedger,
  classifyEnemyRewardTier,
  createRunRewardLedger,
  sanitizeRunRewardLedger,
  settleRunRewardLedger,
} from './residueEconomy';
import { createInitialAnomalyRunState, tryTriggerPhaseDefiance } from './rogueliteRun';

test('Economy configuration defines exact initial values and mutually exclusive enemy reward tiers', () => {
  assert.equal(RESIDUE_ECONOMY_CONFIG.enemyRewards.standard, 1);
  assert.equal(RESIDUE_ECONOMY_CONFIG.enemyRewards.elite, 5);
  assert.equal(RESIDUE_ECONOMY_CONFIG.chamberCleared, 10);
  assert.equal(RESIDUE_ECONOMY_CONFIG.enemyRewards.boss, 30);
  assert.equal(RESIDUE_ECONOMY_CONFIG.runCompletionBonus, 50);
  assert.equal(RESIDUE_ECONOMY_CONFIG.settlementRetentionRates.completed, 1.0);
  assert.equal(RESIDUE_ECONOMY_CONFIG.settlementRetentionRates.failed, 1.0);
  assert.equal(RESIDUE_ECONOMY_CONFIG.settlementRetentionRates.abandoned, 0.5);

  // Mutually exclusive classifications
  assert.equal(classifyEnemyRewardTier('hollow'), 'standard');
  assert.equal(classifyEnemyRewardTier('ash_stalker'), 'standard');
  assert.equal(classifyEnemyRewardTier('sentinel'), 'standard');
  assert.equal(classifyEnemyRewardTier('void_acolyte'), 'standard');
  assert.equal(classifyEnemyRewardTier('warden'), 'elite');
  assert.equal(classifyEnemyRewardTier('fractured'), 'elite');
  assert.equal(classifyEnemyRewardTier('fractured_boss'), 'boss');
  assert.equal(classifyEnemyRewardTier('exemplar'), 'boss');

  // Verify elite & boss never also grant standard enemy rewards
  const ledger = createRunRewardLedger('run_tiers');
  const r1 = applyEnemyDefeatToLedger(ledger, 'e_std', 'hollow');
  const r2 = applyEnemyDefeatToLedger(ledger, 'e_elite', 'warden');
  const r3 = applyEnemyDefeatToLedger(ledger, 'e_boss', 'fractured_boss');
  assert.equal(r1.delta, 1);
  assert.equal(r2.delta, 5);
  assert.equal(r3.delta, 30);
  assert.equal(ledger.standardEnemiesDefeated, 1);
  assert.equal(ledger.standardEnemyResidue, 1);
  assert.equal(ledger.eliteEnemiesDefeated, 1);
  assert.equal(ledger.eliteEnemyResidue, 5);
  assert.equal(ledger.bossesDefeated, 1);
  assert.equal(ledger.bossResidue, 30);
  assert.equal(ledger.totalEarnedResidue, 36);
});

test('Successful completion settles 100% of earned Residue plus 50 bonus and keeps permanent balance separate until settlement', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const service = new PlayerProfileService({
    storage,
    now: () => '2026-11-25T11:20:00.000Z',
  });

  const runId = service.beginRun('anomaly_run');
  assert.ok(runId);

  // 2 standard (2) + 1 elite (5) + 1 chamber clear (10) + 1 boss (30) + final chamber clear (10) = 57 before bonus
  service.recordEnemyDefeated(runId, 'c1_h1', 'hollow', false, 12);
  service.recordEnemyDefeated(runId, 'c1_h2', 'hollow', false, 18);
  service.recordEnemyDefeated(runId, 'c1_w1', 'warden', false, 31);
  service.recordChamberCleared(runId, 1, 35);
  service.recordChamberEntered(runId, 5, 110);
  service.recordEnemyDefeated(runId, 'c5_boss', 'fractured_boss', true, 175);
  service.recordChamberCleared(runId, 5, 176);

  // Permanent spendable balance MUST stay 0 until settlement!
  assert.equal(service.getProfile().anomalyResidue, 0);
  assert.equal(service.getProfile().lifetimeAnomalyResidue, 0);
  assert.equal(service.getActiveRunLedger()?.totalEarnedResidue, 57);
  assert.equal(service.getActiveRunLedger()?.settlementStatus, 'pending');

  // Settle completion -> 57 + 50 completion bonus = 107
  assert.equal(service.finalizeRun(runId, 'completed', 180.5), true);

  const profile = service.getProfile();
  assert.equal(profile.anomalyResidue, 107);
  assert.equal(profile.lifetimeAnomalyResidue, 107);
  assert.equal(profile.pendingRunLedger, null);
  assert.ok(profile.settledRunIds.includes(runId));

  const receipt = service.getLastSettlementReceipt();
  assert.ok(receipt);
  assert.equal(receipt.outcome, 'completed');
  assert.equal(receipt.ledger.completionBonus, 50);
  assert.equal(receipt.ledger.totalEarnedResidue, 107);
  assert.equal(receipt.ledger.settledResidue, 107);
  assert.equal(receipt.ledger.settlementStatus, 'settled');
  assert.equal(receipt.previousPermanentResidue, 0);
  assert.equal(receipt.updatedPermanentResidue, 107);
  assert.ok(receipt.personalRecords.some((r) => r.id === 'first_clear'));
});

test('Death settlement retains 100% of earned Residue without completion bonus, and Phase Defiance prevents premature settlement', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const service = new PlayerProfileService({ storage });

  const runId = service.beginRun('anomaly_run');
  const tempRun = createInitialAnomalyRunState(4041);

  // 3 standard (3) + 1 elite (5) + 1 chamber clear (10) = 18 Residue
  service.recordEnemyDefeated(runId, 'c1_h1', 'hollow', false, 10);
  service.recordEnemyDefeated(runId, 'c1_h2', 'hollow', false, 15);
  service.recordEnemyDefeated(runId, 'c1_h3', 'hollow', false, 20);
  service.recordEnemyDefeated(runId, 'c1_w1', 'warden', false, 30);
  service.recordChamberCleared(runId, 1, 32);

  // First lethal hit triggers Phase Defiance -> run MUST NOT settle prematurely
  const firstLethal = tryTriggerPhaseDefiance(tempRun, 100);
  assert.equal(firstLethal.triggered, true);
  assert.equal(service.getActiveRunId(), runId);
  assert.equal(service.getProfile().anomalyResidue, 0);
  assert.equal(service.getProfile().runsFailed, 0);

  // Player defeats one more elite after surviving via Phase Defiance (+5 -> 23)
  service.recordEnemyDefeated(runId, 'c2_f1', 'fractured', false, 52);
  assert.equal(service.getActiveRunLedger()?.totalEarnedResidue, 23);

  // Second lethal hit finds Phase Defiance exhausted -> settle as failed
  const secondLethal = tryTriggerPhaseDefiance(tempRun, 100);
  assert.equal(secondLethal.triggered, false);
  assert.equal(service.finalizeRun(runId, 'failed', 64.2), true);

  const profile = service.getProfile();
  assert.equal(profile.runsFailed, 1);
  assert.equal(profile.anomalyResidue, 23);
  assert.equal(profile.lifetimeAnomalyResidue, 23);

  const receipt = service.getLastSettlementReceipt();
  assert.ok(receipt);
  assert.equal(receipt.outcome, 'failed');
  assert.equal(receipt.ledger.completionBonus, 0);
  assert.equal(receipt.ledger.totalEarnedResidue, 23);
  assert.equal(receipt.ledger.settledResidue, 23);
});

test('Voluntary abandonment retains 50% of earned Residue rounded down with no completion bonus', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const service = new PlayerProfileService({ storage });

  const runId = service.beginRun('anomaly_run');
  // 2 standard (2) + 1 elite (5) + 1 chamber clear (10) = 17 (odd number -> floor(17 * 0.5) = 8)
  service.recordEnemyDefeated(runId, 'c1_h1', 'hollow', false, 8);
  service.recordEnemyDefeated(runId, 'c1_h2', 'hollow', false, 12);
  service.recordEnemyDefeated(runId, 'c1_w1', 'warden', false, 20);
  service.recordChamberCleared(runId, 1, 22);

  assert.equal(service.getActiveRunLedger()?.totalEarnedResidue, 17);
  assert.equal(service.abandonActiveRun(28.5), true);

  const profile = service.getProfile();
  assert.equal(profile.runsAbandoned, 1);
  assert.equal(profile.anomalyResidue, 8);
  assert.equal(profile.lifetimeAnomalyResidue, 8);

  const receipt = service.getLastSettlementReceipt();
  assert.ok(receipt);
  assert.equal(receipt.outcome, 'abandoned');
  assert.equal(receipt.ledger.completionBonus, 0);
  assert.equal(receipt.ledger.totalEarnedResidue, 17);
  assert.equal(receipt.ledger.settledResidue, 8);
});

test('Unexpected browser reload recovers pendingRunLedger at 50% abandonment policy without duplicate payout on subsequent reloads', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const svc1 = new PlayerProfileService({ storage, now: () => '2026-11-25T11:30:00.000Z' });

  const runId = svc1.beginRun('anomaly_run', 0, 'run_crash_404');
  // 1 standard (1) + 1 elite (5) + 1 chamber clear (10) + 1 elite (5) = 21 -> floor(21 * 0.5) = 10
  svc1.recordEnemyDefeated(runId, 'c1_h1', 'hollow', false, 11);
  svc1.recordEnemyDefeated(runId, 'c1_w1', 'warden', false, 24);
  svc1.recordChamberCleared(runId, 1, 26);
  svc1.recordEnemyDefeated(runId, 'c2_f1', 'fractured', false, 45);

  // Simulate abrupt tab crash / kill where finalizeRun / pagehide NEVER ran!
  assert.equal(svc1.getProfile().anomalyResidue, 0);
  assert.ok(svc1.getProfile().pendingRunLedger);
  assert.equal(svc1.getProfile().pendingRunLedger?.totalEarnedResidue, 21);

  // Reload #1: fresh service instance recovers pendingRunLedger automatically
  const svc2 = new PlayerProfileService({ storage, now: () => '2026-11-25T11:32:00.000Z' });
  const recoveredProfile = svc2.getProfile();
  assert.equal(recoveredProfile.anomalyResidue, 10);
  assert.equal(recoveredProfile.lifetimeAnomalyResidue, 10);
  assert.equal(recoveredProfile.runsAbandoned, 1);
  assert.equal(recoveredProfile.pendingRunLedger, null);
  assert.ok(recoveredProfile.settledRunIds.includes('run_crash_404'));
  assert.equal(recoveredProfile.totalRunPlaytimeSec, 45);
  assert.equal(svc2.getLastRecoveredSettlement()?.recoveredFromInterruption, true);
  assert.equal(svc2.getLastRecoveredSettlement()?.ledger.settledResidue, 10);

  // Reload #2: must NOT re-settle or duplicate payout!
  const svc3 = new PlayerProfileService({ storage, now: () => '2026-11-25T11:35:00.000Z' });
  assert.equal(svc3.getProfile().anomalyResidue, 10);
  assert.equal(svc3.getProfile().runsAbandoned, 1);
  assert.equal(svc3.getLastRecoveredSettlement(), null);
  // Attempting to reuse the already-settled runId in a new session is blocked!
  assert.equal(svc3.beginRun('anomaly_run', 0, 'run_crash_404'), null);
});

test('Duplicate enemy defeats, duplicate chamber clears, and repeated finalizations never inflate Residue', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const service = new PlayerProfileService({ storage });
  const runId = service.beginRun('anomaly_run', 0, 'run_dedupe_test');

  assert.equal(service.recordEnemyDefeated(runId, 'c1_w1', 'warden', false, 10), true);
  assert.equal(service.recordEnemyDefeated(runId, 'c1_w1', 'warden', false, 10), false);
  assert.equal(service.recordEnemyDefeated(runId, 'c5_b1', 'fractured_boss', true, 40), true);
  assert.equal(service.recordEnemyDefeated(runId, 'c5_b1', 'fractured_boss', true, 40), false);

  assert.equal(service.recordChamberCleared(runId, 1, 15), true);
  assert.equal(service.recordChamberCleared(runId, 1, 15), false);

  // Total should be 5 + 30 + 10 = 45 (never doubled)
  assert.equal(service.getActiveRunLedger()?.totalEarnedResidue, 45);

  assert.equal(service.finalizeRun(runId, 'failed', 50), true);
  assert.equal(service.finalizeRun(runId, 'failed', 50), false);
  assert.equal(service.finalizeRun(runId, 'completed', 50), false);
  assert.equal(service.abandonActiveRun(50), false);

  assert.equal(service.getProfile().anomalyResidue, 45);
  assert.equal(service.getProfile().lifetimeAnomalyResidue, 45);

  // Direct ledger settlement is also strictly idempotent
  const standalone = createRunRewardLedger('run_standalone');
  applyEnemyDefeatToLedger(standalone, 'e1', 'hollow');
  applyChamberClearToLedger(standalone, 1);
  const first = settleRunRewardLedger(standalone, 'completed', '2026-11-25T12:00:00.000Z');
  const second = settleRunRewardLedger(standalone, 'abandoned', '2026-11-25T12:01:00.000Z');
  assert.equal(first.settledNow, true);
  assert.equal(first.settledResidue, 61);
  assert.equal(second.settledNow, false);
  assert.equal(second.settledResidue, 61);
});

test('Direct arenas and Classic Broken Chapel generate zero permanent Residue while consecutive official runs accumulate cleanly', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const service = new PlayerProfileService({ storage });

  // Non-official modes must yield zero Residue
  for (const mode of ['urban_garage', 'urban_subway', 'urban_rooftop', 'arena_all', 'challenge_a', 'main'] as const) {
    const id = service.beginRun(mode);
    assert.equal(id, null);
    assert.equal(service.getActiveRunLedger(), null);
    assert.equal(service.recordEnemyDefeated(id, `${mode}_boss`, 'fractured_boss', true), false);
    assert.equal(service.recordChamberCleared(id, 1), false);
    assert.equal(service.finalizeRun(id, 'completed', 60), false);
  }
  assert.equal(service.getProfile().anomalyResidue, 0);

  // Official Run 1: Failed with 16 Residue (1 hollow + 1 warden + 1 chamber)
  const r1 = service.beginRun('anomaly_run');
  service.recordEnemyDefeated(r1, 'r1_h', 'hollow', false, 10);
  service.recordEnemyDefeated(r1, 'r1_w', 'warden', false, 20);
  service.recordChamberCleared(r1, 1, 22);
  service.finalizeRun(r1, 'failed', 35);
  assert.equal(service.getProfile().anomalyResidue, 16);

  // Official Run 2 starts with a fresh 0-Residue temporary ledger while permanent balance stays 16
  const r2 = service.beginRun('anomaly_run');
  assert.equal(service.getActiveRunLedger()?.totalEarnedResidue, 0);
  assert.equal(service.getProfile().anomalyResidue, 16);

  // Run 2 completes with boss (30) + chamber (10) + completion bonus (50) = 90 -> permanent becomes 106
  service.recordEnemyDefeated(r2, 'r2_boss', 'fractured_boss', true, 120);
  service.recordChamberCleared(r2, 5, 121);
  service.finalizeRun(r2, 'completed', 125);

  const p = service.getProfile();
  assert.equal(p.anomalyResidue, 106);
  assert.equal(p.lifetimeAnomalyResidue, 106);
  assert.equal(p.runsStarted, 2);
  assert.equal(p.runsFailed, 1);
  assert.equal(p.runsCompleted, 1);
});

test('M8.1 v1 profile migration, corrupted pendingRunLedger recovery, and profile reset work seamlessly', () => {
  // M8.1 v1 save payload (no settledRunIds or pendingRunLedger)
  const v1Save = JSON.stringify({
    profileId: 'prof_m81_existing',
    schemaVersion: 1,
    createdAt: '2026-11-25T10:00:00.000Z',
    updatedAt: '2026-11-25T10:30:00.000Z',
    anomalyResidue: 0,
    lifetimeAnomalyResidue: 0,
    unlockedWeapons: ['spectral_daggers'],
    selectedWeapon: 'spectral_daggers',
    permanentUpgrades: {},
    runsStarted: 3,
    runsCompleted: 1,
    runsFailed: 2,
    runsAbandoned: 0,
    totalEnemiesDefeated: 24,
    totalBossesDefeated: 1,
    totalChambersCleared: 7,
    highestChamberReached: 5,
    discoveredEnemyTypes: ['hollow', 'warden', 'fractured', 'fractured_boss'],
    discoveredBoons: ['phase_edge', 'chain_blink'],
    totalRunPlaytimeSec: 512.4,
    bestCompletionTimeSec: 205.5,
  });

  const storage = new InMemoryProfileStorageAdapter(v1Save);
  const service = new PlayerProfileService({ storage });
  assert.equal(service.lastLoadStatus, 'migrated');
  const migrated = service.getProfile();
  assert.equal(migrated.schemaVersion, PLAYER_PROFILE_SCHEMA_VERSION);
  assert.equal(migrated.profileId, 'prof_m81_existing');
  assert.equal(migrated.runsCompleted, 1);
  assert.equal(migrated.totalEnemiesDefeated, 24);
  assert.deepEqual(migrated.settledRunIds, []);
  assert.equal(migrated.pendingRunLedger, null);

  // Corrupted pendingRunLedger inside an otherwise valid v2 profile drops safely without losing profile
  const corruptLedgerCheck = migrateAndValidateProfile({
    ...migrated,
    anomalyResidue: 80,
    lifetimeAnomalyResidue: 80,
    pendingRunLedger: { broken: true, runId: '' },
  });
  assert.equal(corruptLedgerCheck.recovered, false);
  assert.equal(corruptLedgerCheck.migrated, true);
  assert.equal(corruptLedgerCheck.profile.anomalyResidue, 80);
  assert.equal(corruptLedgerCheck.profile.pendingRunLedger, null);
  assert.equal(sanitizeRunRewardLedger('corrupt'), null);

  // Reset wipes permanent Residue and settled run history cleanly
  const r1 = service.beginRun('anomaly_run');
  service.recordChamberCleared(r1, 1, 20);
  service.finalizeRun(r1, 'failed', 25);
  assert.equal(service.getProfile().anomalyResidue, 10);

  const reset = service.resetProfile();
  assert.equal(reset.anomalyResidue, 0);
  assert.equal(reset.lifetimeAnomalyResidue, 0);
  assert.deepEqual(reset.settledRunIds, []);
  assert.equal(reset.pendingRunLedger, null);
});
