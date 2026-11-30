import assert from 'node:assert/strict';
import test from 'node:test';
import {
  InMemoryProfileStorageAdapter,
  PLAYER_PROFILE_SCHEMA_VERSION,
  PlayerProfileService,
  isOfficialProgressionMode,
  migrateAndValidateProfile,
  type ProfileStorageAdapter,
} from './playerProfile';
import {
  applyChosenBoon,
  computeBoonModifiers,
  createInitialAnomalyRunState,
  rollBoonOffers,
  tryTriggerPhaseDefiance,
} from './rogueliteRun';

class FailingStorageAdapter implements ProfileStorageAdapter {
  public loadRaw(): string | null {
    return null;
  }
  public saveRaw(): boolean {
    return false;
  }
  public clear(): boolean {
    return false;
  }
}

test('First-launch profile creation initializes clean v1 defaults and persists immediately', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const service = new PlayerProfileService({
    storage,
    now: () => '2026-11-25T10:00:00.000Z',
  });

  const p = service.getProfile();
  assert.equal(service.lastLoadStatus, 'created');
  assert.equal(p.schemaVersion, PLAYER_PROFILE_SCHEMA_VERSION);
  assert.ok(p.profileId.startsWith('prof_'));
  assert.equal(p.createdAt, '2026-11-25T10:00:00.000Z');
  assert.equal(p.updatedAt, '2026-11-25T10:00:00.000Z');
  assert.equal(p.anomalyResidue, 0);
  assert.equal(p.lifetimeAnomalyResidue, 0);
  assert.deepEqual(p.unlockedWeapons, ['spectral_daggers']);
  assert.equal(p.selectedWeapon, 'spectral_daggers');
  assert.deepEqual(p.permanentUpgrades, {});
  assert.equal(p.runsStarted, 0);
  assert.equal(p.runsCompleted, 0);
  assert.equal(p.runsFailed, 0);
  assert.equal(p.runsAbandoned, 0);
  assert.equal(p.totalEnemiesDefeated, 0);
  assert.equal(p.totalBossesDefeated, 0);
  assert.equal(p.totalChambersCleared, 0);
  assert.equal(p.highestChamberReached, 0);
  assert.deepEqual(p.discoveredEnemyTypes, []);
  assert.deepEqual(p.discoveredBoons, []);
  assert.equal(p.totalRunPlaytimeSec, 0);
  assert.equal(p.bestCompletionTimeSec, null);
  assert.equal(storage.saveCount, 1);
});

test('Save and reload consistency preserves all profile fields across fresh service instances', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const svc1 = new PlayerProfileService({
    storage,
    now: () => '2026-11-25T10:05:00.000Z',
  });

  const runId = svc1.beginRun('anomaly_run');
  assert.ok(runId);
  svc1.recordEnemyDefeated(runId, 'c1_w1_hollow_0', 'hollow', false);
  svc1.recordEnemyDefeated(runId, 'c1_w2_warden_0', 'warden', false);
  svc1.recordChamberCleared(runId, 1);
  svc1.recordBoonSelected(runId, 'phase_edge');
  svc1.recordChamberEntered(runId, 5);
  svc1.recordEnemyDefeated(runId, 'c5_w1_fractured_boss_0', 'fractured_boss', true);
  svc1.recordChamberCleared(runId, 5);
  svc1.finalizeRun(runId, 'completed', 214.5);

  const beforeReload = svc1.getProfile();

  // Simulate full browser reload by creating a brand-new service instance on the same storage
  const svc2 = new PlayerProfileService({
    storage,
    now: () => '2026-11-25T10:20:00.000Z',
  });
  const afterReload = svc2.getProfile();

  assert.equal(svc2.lastLoadStatus, 'loaded');
  assert.deepEqual(afterReload, beforeReload);
  assert.equal(afterReload.runsStarted, 1);
  assert.equal(afterReload.runsCompleted, 1);
  assert.equal(afterReload.totalEnemiesDefeated, 3);
  assert.equal(afterReload.totalBossesDefeated, 1);
  assert.equal(afterReload.totalChambersCleared, 2);
  assert.equal(afterReload.highestChamberReached, 5);
  assert.deepEqual(afterReload.discoveredEnemyTypes, ['hollow', 'warden', 'fractured_boss']);
  assert.deepEqual(afterReload.discoveredBoons, ['phase_edge']);
  assert.equal(afterReload.totalRunPlaytimeSec, 214.5);
  assert.equal(afterReload.bestCompletionTimeSec, 214.5);
});

test('Corrupted save recovery handles malformed JSON, null, arrays, and primitives safely', () => {
  for (const corruptedPayload of ['{not valid json', 'null', '[]', '"corrupt"', '42']) {
    const storage = new InMemoryProfileStorageAdapter(corruptedPayload);
    const service = new PlayerProfileService({
      storage,
      now: () => '2026-11-25T10:10:00.000Z',
    });

    assert.equal(service.lastLoadStatus, 'recovered');
    const p = service.getProfile();
    assert.equal(p.schemaVersion, PLAYER_PROFILE_SCHEMA_VERSION);
    assert.deepEqual(p.unlockedWeapons, ['spectral_daggers']);
    assert.equal(p.selectedWeapon, 'spectral_daggers');
    assert.equal(p.runsStarted, 0);
    // Recovered profile must overwrite the corrupted payload cleanly
    assert.equal(storage.saveCount, 1);
  }
});

test('Missing-field migration repairs legacy/partial saves and invalid entries while preserving valid data', () => {
  // Simulate an older v0/partial save missing several fields and containing corrupted entries
  const legacyPayload = JSON.stringify({
    profileId: 'prof_legacy_404',
    schemaVersion: 0,
    residue: 120,
    unlockedWeapons: ['invalid_axe'],
    selectedWeapon: 'invalid_axe',
    runsCompleted: 2,
    runsFailed: 1,
    runsStarted: 1, // deliberately inconsistent (< completed + failed)
    totalEnemiesDefeated: 19,
    discoveredEnemyTypes: ['hollow', 'not_a_real_enemy', 'hollow', 'warden'],
    discoveredBoons: ['phase_edge', 'fake_boon', 'phase_edge'],
    totalRunPlaytimeSec: -50,
    bestCompletionTimeSec: -10,
  });

  const storage = new InMemoryProfileStorageAdapter(legacyPayload);
  const service = new PlayerProfileService({
    storage,
    now: () => '2026-11-25T10:15:00.000Z',
  });

  assert.equal(service.lastLoadStatus, 'migrated');
  const p = service.getProfile();
  assert.equal(p.profileId, 'prof_legacy_404');
  assert.equal(p.schemaVersion, PLAYER_PROFILE_SCHEMA_VERSION);
  assert.equal(p.anomalyResidue, 120);
  assert.equal(p.lifetimeAnomalyResidue, 120);
  assert.deepEqual(p.unlockedWeapons, ['spectral_daggers']);
  assert.equal(p.selectedWeapon, 'spectral_daggers');
  assert.equal(p.runsStarted, 3); // reconciled to >= completed + failed + abandoned
  assert.equal(p.runsCompleted, 2);
  assert.equal(p.runsFailed, 1);
  assert.equal(p.runsAbandoned, 0);
  assert.equal(p.totalEnemiesDefeated, 19);
  assert.deepEqual(p.discoveredEnemyTypes, ['hollow', 'warden']);
  assert.deepEqual(p.discoveredBoons, ['phase_edge']);
  assert.equal(p.totalRunPlaytimeSec, 0);
  assert.equal(p.bestCompletionTimeSec, null);
  assert.equal(storage.saveCount, 1);

  // Direct validator also gracefully handles unavailable storage without throwing
  const noStorageSvc = new PlayerProfileService({ storage: new FailingStorageAdapter() });
  const runId = noStorageSvc.beginRun('anomaly_run');
  assert.ok(runId);
  assert.equal(noStorageSvc.getProfile().runsStarted, 1);

  const directRes = migrateAndValidateProfile({ runsStarted: 4 });
  assert.equal(directRes.migrated, true);
  assert.equal(directRes.profile.runsStarted, 4);
  assert.deepEqual(directRes.profile.unlockedWeapons, ['spectral_daggers']);
});

test('Run statistics tracking records completed, failed, and abandoned runs and best completion time', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const service = new PlayerProfileService({ storage });

  // Run 1: Completed in 300s
  const r1 = service.beginRun('anomaly_run');
  service.recordEnemyDefeated(r1, 'r1_e1', 'hollow', false);
  service.recordEnemyDefeated(r1, 'r1_boss', 'fractured_boss', true);
  service.recordChamberCleared(r1, 1);
  service.recordChamberCleared(r1, 5);
  service.finalizeRun(r1, 'completed', 300);

  // Run 2: Failed in 95.25s
  const r2 = service.beginRun('anomaly_run');
  service.recordEnemyDefeated(r2, 'r2_e1', 'warden', false);
  service.recordChamberEntered(r2, 2);
  service.finalizeRun(r2, 'failed', 95.25);

  // Run 3: Faster completion in 182.4s -> updates bestCompletionTimeSec
  const r3 = service.beginRun('anomaly_run');
  service.recordBoonSelected(r3, 'chain_blink');
  service.finalizeRun(r3, 'completed', 182.4);

  // Run 4: Abandoned via starting a new run or explicit abandon
  const r4 = service.beginRun('anomaly_run');
  assert.ok(r4);
  assert.equal(service.abandonActiveRun(42.1), true);

  const p = service.getProfile();
  assert.equal(p.runsStarted, 4);
  assert.equal(p.runsCompleted, 2);
  assert.equal(p.runsFailed, 1);
  assert.equal(p.runsAbandoned, 1);
  assert.equal(p.totalEnemiesDefeated, 3);
  assert.equal(p.totalBossesDefeated, 1);
  assert.equal(p.totalChambersCleared, 2);
  assert.equal(p.highestChamberReached, 5);
  assert.equal(p.totalRunPlaytimeSec, 619.75);
  assert.equal(p.bestCompletionTimeSec, 182.4);
  assert.deepEqual(p.discoveredBoons, ['chain_blink']);
});

test('Duplicate event prevention blocks duplicate enemy kills, boss kills, chamber clears, and boon discoveries', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const service = new PlayerProfileService({ storage });
  const runId = service.beginRun('anomaly_run');
  assert.ok(runId);

  const savesAfterStart = storage.saveCount;
  assert.equal(service.recordEnemyDefeated(runId, 'c1_w1_hollow_0', 'hollow', false), true);
  assert.equal(service.recordEnemyDefeated(runId, 'c1_w1_hollow_0', 'hollow', false), false);

  assert.equal(service.recordEnemyDefeated(runId, 'c5_boss_0', 'fractured_boss', true), true);
  assert.equal(service.recordEnemyDefeated(runId, 'c5_boss_0', 'fractured_boss', true), false);

  assert.equal(service.recordChamberCleared(runId, 1), true);
  assert.equal(service.recordChamberCleared(runId, 1), false);

  assert.equal(service.recordBoonSelected(runId, 'phase_edge'), true);
  const savesAfterFirstBoon = storage.saveCount;
  assert.equal(service.recordBoonSelected(runId, 'phase_edge'), false);
  // Duplicate boon selection must not trigger unnecessary storage writes
  assert.equal(storage.saveCount, savesAfterFirstBoon);

  const p = service.getProfile();
  assert.equal(p.totalEnemiesDefeated, 2);
  assert.equal(p.totalBossesDefeated, 1);
  assert.equal(p.totalChambersCleared, 1);
  assert.deepEqual(p.discoveredEnemyTypes, ['hollow', 'fractured_boss']);
  assert.deepEqual(p.discoveredBoons, ['phase_edge']);
  assert.ok(storage.saveCount > savesAfterStart);
});

test('Idempotent run finalization prevents double counting across repeated victory, death, or abandon events', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const service = new PlayerProfileService({ storage });

  const runId = service.beginRun('anomaly_run', 0, 'run_idempotent_test');
  assert.equal(runId, 'run_idempotent_test');

  assert.equal(service.finalizeRun(runId, 'failed', 88.5), true);
  const savesAfterFinalize = storage.saveCount;

  // Repeated finalizations with same runId must be pure no-ops
  assert.equal(service.finalizeRun(runId, 'failed', 88.5), false);
  assert.equal(service.finalizeRun(runId, 'completed', 50), false);
  assert.equal(service.finalizeRun(runId, 'abandoned', 120), false);
  assert.equal(service.abandonActiveRun(120), false);
  // Events after finalization must also be ignored
  assert.equal(service.recordEnemyDefeated(runId, 'late_enemy', 'hollow', false), false);
  assert.equal(service.recordChamberCleared(runId, 2), false);

  assert.equal(storage.saveCount, savesAfterFinalize);
  const p = service.getProfile();
  assert.equal(p.runsStarted, 1);
  assert.equal(p.runsFailed, 1);
  assert.equal(p.runsCompleted, 0);
  assert.equal(p.runsAbandoned, 0);
  assert.equal(p.totalRunPlaytimeSec, 88.5);
  assert.equal(p.totalEnemiesDefeated, 0);
});

test('Temporary run state resets completely between runs while permanent profile persists intact', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const service = new PlayerProfileService({ storage });

  // Run 1: Acquire temporary boons, boost max HP & dash charges, consume Phase Defiance, reach Chamber 3
  const run1Id = service.beginRun('anomaly_run');
  const tempRun1 = createInitialAnomalyRunState(9001);
  const offers = rollBoonOffers(tempRun1, 'void', 3);
  applyChosenBoon(tempRun1, offers[0]);
  service.recordBoonSelected(run1Id, offers[0].id);
  tempRun1.chamberNumber = 3;
  service.recordChamberCleared(run1Id, 1);
  service.recordChamberEntered(run1Id, 3);
  const defiance = tryTriggerPhaseDefiance(tempRun1, 100);
  assert.equal(defiance.triggered, true);
  assert.equal(tempRun1.phaseDefiances, 0);
  service.finalizeRun(run1Id, 'failed', 140);

  // Run 2: Reset temporary run state cleanly
  const run2Id = service.beginRun('anomaly_run');
  const tempRun2 = createInitialAnomalyRunState(9002);
  const mods2 = computeBoonModifiers(tempRun2.activeBoons);

  // Temporary state is completely fresh
  assert.equal(tempRun2.chamberNumber, 1);
  assert.equal(tempRun2.activeBoons.length, 0);
  assert.equal(tempRun2.phaseDefiances, 1);
  assert.equal(mods2.maxHpBonus, 0);
  assert.equal(mods2.extraDashCharges, 0);
  assert.equal(mods2.comboDamageMult, 1);

  // Permanent profile survived the reset
  const p = service.getProfile();
  assert.ok(run2Id);
  assert.equal(p.runsStarted, 2);
  assert.equal(p.runsFailed, 1);
  assert.equal(p.totalChambersCleared, 1);
  assert.equal(p.highestChamberReached, 3);
  assert.equal(p.discoveredBoons.includes(offers[0].id), true);
});

test('Direct arena tests and Classic Broken Chapel are excluded from official progression statistics', () => {
  const storage = new InMemoryProfileStorageAdapter();
  const service = new PlayerProfileService({ storage });

  const nonOfficialModes = [
    'main',
    'urban_garage',
    'urban_subway',
    'urban_rooftop',
    'arena_all',
    'arena_stalker',
    'arena_sentinel',
    'arena_acolyte',
    'arena_exemplar',
    'challenge_a',
    'challenge_b',
    'challenge_c',
    'challenge_d',
  ] as const;

  for (const mode of nonOfficialModes) {
    assert.equal(isOfficialProgressionMode(mode), false);
    const runId = service.beginRun(mode);
    assert.equal(runId, null);
    assert.equal(service.recordEnemyDefeated(runId, `${mode}_e0`, 'hollow', false), false);
    assert.equal(service.recordEnemyDefeated(runId, `${mode}_b0`, 'fractured_boss', true), false);
    assert.equal(service.recordChamberCleared(runId, 1), false);
    assert.equal(service.recordBoonSelected(runId, 'phase_edge'), false);
    assert.equal(service.finalizeRun(runId, 'completed', 99), false);
  }

  assert.equal(isOfficialProgressionMode('anomaly_run'), true);

  const p = service.getProfile();
  assert.equal(p.runsStarted, 0);
  assert.equal(p.runsCompleted, 0);
  assert.equal(p.runsFailed, 0);
  assert.equal(p.runsAbandoned, 0);
  assert.equal(p.totalEnemiesDefeated, 0);
  assert.equal(p.totalBossesDefeated, 0);
  assert.equal(p.totalChambersCleared, 0);
  assert.equal(p.highestChamberReached, 0);
  assert.deepEqual(p.discoveredEnemyTypes, []);
  assert.deepEqual(p.discoveredBoons, []);
  assert.equal(p.totalRunPlaytimeSec, 0);
});

test('Profile reset wipes persisted progression cleanly and creates a fresh default profile', () => {
  const storage = new InMemoryProfileStorageAdapter();
  let tick = 0;
  const service = new PlayerProfileService({
    storage,
    now: () => `2026-11-25T10:00:0${tick++}.000Z`,
  });

  const originalId = service.getProfile().profileId;
  const runId = service.beginRun('anomaly_run');
  service.recordEnemyDefeated(runId, 'e1', 'hollow', false);
  service.recordChamberCleared(runId, 1);
  service.recordBoonSelected(runId, 'phase_edge');
  service.finalizeRun(runId, 'completed', 120);

  assert.equal(service.getProfile().runsCompleted, 1);
  assert.equal(service.getProfile().totalEnemiesDefeated, 1);

  const reset = service.resetProfile();
  assert.notEqual(reset.profileId, originalId);
  assert.equal(reset.runsStarted, 0);
  assert.equal(reset.runsCompleted, 0);
  assert.equal(reset.totalEnemiesDefeated, 0);
  assert.equal(reset.totalChambersCleared, 0);
  assert.equal(reset.highestChamberReached, 0);
  assert.deepEqual(reset.discoveredBoons, []);
  assert.deepEqual(reset.discoveredEnemyTypes, []);
  assert.deepEqual(reset.unlockedWeapons, ['spectral_daggers']);

  // Reloading after reset confirms the wiped state was persisted to storage
  const reloaded = new PlayerProfileService({ storage });
  assert.equal(reloaded.getProfile().profileId, reset.profileId);
  assert.equal(reloaded.getProfile().runsStarted, 0);
  assert.equal(reloaded.getProfile().totalEnemiesDefeated, 0);
});
