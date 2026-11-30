import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADVENTURE_CHECKPOINTS,
  ADVENTURE_DISCOVERIES,
  ADVENTURE_ENCOUNTERS,
  ADVENTURE_ENCOUNTER_ORDER,
  ANCIENT_SEALS,
  activateAncientSeal,
  checkEncounterTrigger,
  collectDiscovery,
  countActivatedSeals,
  countDiscoveries,
  createInitialAdventureState,
  createRegionStartState,
  getAdventureObjectiveText,
  getRegionAtZ,
  markEncounterCleared,
  prepareCheckpointRespawn,
} from './adventure';
import { MIXED_CHALLENGES, MIXED_CHALLENGE_ORDER } from './enemyAi';
import { PLAYER_RADIUS, groundHeightAt, isBlockedByCollider, setSanctumBarrierSolid } from './physics';

test('getRegionAtZ maps coordinates accurately across all four continuous Broken Chapel regions', () => {
  assert.equal(getRegionAtZ(48.0), 'entrance');
  assert.equal(getRegionAtZ(14.0), 'entrance');
  assert.equal(getRegionAtZ(5.0), 'cloister');
  assert.equal(getRegionAtZ(-15.0), 'cloister');
  assert.equal(getRegionAtZ(-35.0), 'sanctum');
  assert.equal(getRegionAtZ(-59.0), 'sanctum');
  assert.equal(getRegionAtZ(-64.0), 'abyssal_gate');
  assert.equal(getRegionAtZ(-104.0), 'abyssal_gate');
});

test('all adventure encounter spawns, checkpoints, ancient seals, and discoveries sit on valid walkable floor', () => {
  setSanctumBarrierSolid(false);

  for (const encId of ADVENTURE_ENCOUNTER_ORDER) {
    const spec = ADVENTURE_ENCOUNTERS[encId];
    for (const member of spec.spawns) {
      const h = groundHeightAt(member.x, member.z, 4.0);
      assert.notEqual(h, null, `expected walkable floor for ${encId} spawn (${member.x}, ${member.z})`);
      assert.equal(
        isBlockedByCollider(member.x, h!, member.z, 0.72),
        false,
        `expected unobstructed collider clearance for ${encId} spawn (${member.x}, ${member.z})`
      );
    }
  }

  for (const cp of Object.values(ADVENTURE_CHECKPOINTS)) {
    const h = groundHeightAt(cp.spawnPos.x, cp.spawnPos.z, 4.0);
    assert.notEqual(h, null, `expected walkable floor for checkpoint ${cp.id}`);
    assert.ok(Math.abs(h! - cp.spawnPos.y) < 0.05, `checkpoint ${cp.id} y mismatch`);
    assert.equal(isBlockedByCollider(cp.spawnPos.x, cp.spawnPos.y, cp.spawnPos.z, PLAYER_RADIUS), false);
  }

  for (const seal of ANCIENT_SEALS) {
    const h = groundHeightAt(seal.position.x, seal.position.z, 4.0);
    assert.notEqual(h, null, `expected walkable floor under seal ${seal.id}`);
    assert.equal(isBlockedByCollider(seal.position.x, seal.position.y, seal.position.z, 0.5), false);
  }

  for (const disc of ADVENTURE_DISCOVERIES) {
    const h = groundHeightAt(disc.position.x, disc.position.z, 4.0);
    assert.notEqual(h, null, `expected walkable floor under discovery ${disc.id}`);
    assert.equal(isBlockedByCollider(disc.position.x, disc.position.y, disc.position.z, PLAYER_RADIUS), false);
  }

  setSanctumBarrierSolid(true);
});

test('three Ancient Seals unlock Sanctum Barrier and grant Checkpoint 2 without duplicate triggers', () => {
  const state = createInitialAdventureState();
  assert.equal(state.barrierUnlocked, false);
  assert.equal(countActivatedSeals(state), 0);

  // Exemplar cannot trigger before Sanctum Barrier is unlocked
  assert.equal(checkEncounterTrigger(state, -80.0), 'enc_entrance');
  state.clearedEncounters.enc_entrance = true;
  state.clearedEncounters.enc_cloister = true;
  state.clearedEncounters.enc_sanctum = true;
  assert.equal(checkEncounterTrigger(state, -80.0), null);

  const r1 = activateAncientSeal(state, 'seal_west');
  assert.equal(r1.newlyActivated, true);
  assert.equal(r1.barrierJustUnlocked, false);
  assert.equal(r1.activatedCount, 1);

  // Re-activating same seal is a safe no-op
  const r1Dup = activateAncientSeal(state, 'seal_west');
  assert.equal(r1Dup.newlyActivated, false);
  assert.equal(r1Dup.activatedCount, 1);

  const r2 = activateAncientSeal(state, 'seal_east');
  assert.equal(r2.newlyActivated, true);
  assert.equal(r2.barrierJustUnlocked, false);
  assert.equal(state.barrierUnlocked, false);

  const r3 = activateAncientSeal(state, 'seal_north');
  assert.equal(r3.newlyActivated, true);
  assert.equal(r3.barrierJustUnlocked, true);
  assert.equal(r3.activatedCount, 3);
  assert.equal(state.barrierUnlocked, true);
  assert.equal(state.checkpoint, 'cp_sanctum_gate');

  // Now Exemplar encounter triggers when crossing north of triggerZ
  assert.equal(checkEncounterTrigger(state, -80.0), 'enc_exemplar');
});

test('checkpoint respawn preserves cleared encounters, seals, barrier, and discoveries while resetting uncleared fights', () => {
  const state = createInitialAdventureState();

  // Clear entrance and cloister -> unlocks Checkpoint 1
  state.triggeredEncounters.enc_entrance = true;
  markEncounterCleared(state, 'enc_entrance');
  state.triggeredEncounters.enc_cloister = true;
  const cloisterRes = markEncounterCleared(state, 'enc_cloister');
  assert.equal(cloisterRes.checkpointGranted, 'cp_cloister');

  // Discover optional relic & activate 2 seals before dying in Sanctum fight
  const discRes = collectDiscovery(state, 'disc_ossuary');
  assert.equal(discRes.newlyFound, true);
  assert.equal(countDiscoveries(state), 1);

  state.triggeredEncounters.enc_sanctum = true;
  activateAncientSeal(state, 'seal_west');
  activateAncientSeal(state, 'seal_east');

  // Respawn from checkpoint
  const cp = prepareCheckpointRespawn(state);
  assert.equal(cp.id, 'cp_cloister');
  assert.equal(state.clearedEncounters.enc_entrance, true);
  assert.equal(state.clearedEncounters.enc_cloister, true);
  assert.equal(state.triggeredEncounters.enc_sanctum, false, 'uncleared encounter resets cleanly for retry');
  assert.equal(countActivatedSeals(state), 2, 'activated seals persist across checkpoint respawn');
  assert.equal(countDiscoveries(state), 1, 'discoveries persist across checkpoint respawn');

  // Defeating Exemplar opens final Abyssal Gate
  activateAncientSeal(state, 'seal_north');
  state.triggeredEncounters.enc_exemplar = true;
  const bossRes = markEncounterCleared(state, 'enc_exemplar');
  assert.equal(bossRes.finalGateJustOpened, true);
  assert.equal(state.finalGateOpen, true);
  assert.match(getAdventureObjectiveText(state, 0), /Abyssal Gate/i);
});

test('region start presets and Mixed Trials A-D remain valid and independent of adventure state', () => {
  const sanctumStart = createRegionStartState('sanctum');
  assert.equal(sanctumStart.state.currentRegion, 'sanctum');
  assert.equal(sanctumStart.state.barrierUnlocked, false);
  assert.equal(sanctumStart.state.checkpoint, 'cp_cloister');

  const gateStart = createRegionStartState('abyssal_gate');
  assert.equal(gateStart.state.barrierUnlocked, true);
  assert.equal(countActivatedSeals(gateStart.state), 3);

  // Mixed Trials A-D spawn coordinates remain 100% walkable & unobstructed in Shattered Cloister
  setSanctumBarrierSolid(false);
  for (const id of MIXED_CHALLENGE_ORDER) {
    const spec = MIXED_CHALLENGES[id];
    assert.notEqual(groundHeightAt(spec.playerSpawn.x, spec.playerSpawn.z, 0.5), null);
    for (const s of spec.spawns) {
      assert.notEqual(groundHeightAt(s.x, s.z, 2.0), null, `Mixed Trial ${id} spawn walkable`);
      assert.equal(isBlockedByCollider(s.x, 0, s.z, 0.72), false, `Mixed Trial ${id} spawn clear`);
    }
  }
  setSanctumBarrierSolid(true);
});
