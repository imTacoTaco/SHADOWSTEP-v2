import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TUTORIAL_DUMMY_RESPAWN_SEC,
  TUTORIAL_DUMMY_SPAWNS,
  TUTORIAL_PLAYER_SPAWN,
  TUTORIAL_STEPS,
  TUTORIAL_WEAPON_HOTKEYS,
  TUTORIAL_WEAPON_ORDER,
  createInitialTutorialLobbyState,
  recordTutorialEvent,
  snapshotTutorialLobbyState,
  stepTutorialDummyRespawns,
} from './tutorialLobby';
import { ANCHOR_HUB_PILLARS } from './anchorHubPhysics';

test('Tutorial Lobby defines 6 guided steps, 3 unobstructed training dummies, and all 7 weapon hotkeys', () => {
  assert.equal(TUTORIAL_STEPS.length, 6);
  assert.equal(TUTORIAL_DUMMY_SPAWNS.length, 3);
  assert.equal(TUTORIAL_WEAPON_ORDER.length, 7);
  assert.equal(Object.keys(TUTORIAL_WEAPON_HOTKEYS).length, 7);

  // Verify no dummy or player spawn overlaps any Anchor Hub pillar
  for (const dummy of TUTORIAL_DUMMY_SPAWNS) {
    for (const pillar of ANCHOR_HUB_PILLARS) {
      const dist = Math.hypot(dummy.position.x - pillar.x, dummy.position.z - pillar.z);
      assert.ok(
        dist > pillar.radius + 1.1,
        `Dummy ${dummy.id} overlaps pillar ${pillar.id} (dist=${dist.toFixed(2)})`
      );
    }
    const playerDist = Math.hypot(
      dummy.position.x - TUTORIAL_PLAYER_SPAWN.x,
      dummy.position.z - TUTORIAL_PLAYER_SPAWN.z
    );
    assert.ok(playerDist >= 5.5 && playerDist <= 10.5, `Dummy ${dummy.id} should sit cleanly in front of player`);
  }
});

test('Tutorial Lobby records all 6 training steps accurately and completes cleanly', () => {
  const state = createInitialTutorialLobbyState('spectral_daggers');
  let snap = snapshotTutorialLobbyState(state)!;
  assert.equal(snap.completedCount, 0);
  assert.equal(snap.allCompleted, false);
  assert.equal(snap.activeStepId, 'move_dash');

  // Step 1: Dash
  assert.equal(recordTutorialEvent(state, { type: 'dash' }).newlyCompletedStep, 'move_dash');
  // Step 2: 3 primary hits
  assert.equal(recordTutorialEvent(state, { type: 'primary_hit', damage: 22 }).newlyCompletedStep, null);
  assert.equal(recordTutorialEvent(state, { type: 'primary_hit', damage: 26 }).newlyCompletedStep, null);
  assert.equal(recordTutorialEvent(state, { type: 'primary_hit', damage: 34 }).newlyCompletedStep, 'primary_combo');
  // Step 3: RMB Special
  assert.equal(recordTutorialEvent(state, { type: 'special_rmb' }).newlyCompletedStep, 'special_rmb');
  // Step 4: E Signature Skill
  assert.equal(recordTutorialEvent(state, { type: 'signature_e' }).newlyCompletedStep, 'signature_e');
  // Step 5: F Weapon Ultimate
  assert.equal(recordTutorialEvent(state, { type: 'ultimate_f' }).newlyCompletedStep, 'ultimate_f');
  // Step 6: Switching to same weapon does not complete; switching to another weapon completes
  assert.equal(
    recordTutorialEvent(state, { type: 'switch_weapon', weaponId: 'spectral_daggers' }).newlyCompletedStep,
    null
  );
  assert.equal(
    recordTutorialEvent(state, { type: 'switch_weapon', weaponId: 'resonance_staff' }).newlyCompletedStep,
    'switch_weapon'
  );

  snap = snapshotTutorialLobbyState(state)!;
  assert.equal(snap.completedCount, 6);
  assert.equal(snap.allCompleted, true);
  assert.equal(snap.activeStepId, null);
  assert.equal(snap.totalDamageDealt, 82);
  assert.deepEqual(snap.triedWeapons, ['spectral_daggers', 'resonance_staff']);
});

test('Tutorial Lobby auto-respawns defeated training dummies after configured respawn delay', () => {
  const state = createInitialTutorialLobbyState('phase_blade');
  recordTutorialEvent(state, { type: 'dummy_defeated', dummyId: 'tutorial_dummy_center' });
  assert.equal(state.dummiesDefeated, 1);

  assert.deepEqual(stepTutorialDummyRespawns(state, TUTORIAL_DUMMY_RESPAWN_SEC * 0.5), []);
  assert.deepEqual(stepTutorialDummyRespawns(state, TUTORIAL_DUMMY_RESPAWN_SEC * 0.6), [
    'tutorial_dummy_center',
  ]);
  assert.deepEqual(stepTutorialDummyRespawns(state, 1.0), []);
});
