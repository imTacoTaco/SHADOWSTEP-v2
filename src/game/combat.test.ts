import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSASSIN_COMBO,
  AttackTokenPool,
  COMBAT_CONSTANTS,
  applyPlayerDamage,
  applySpectralMark,
  canTriggerShadowBlink,
  cancelAttackForDash,
  consumeShadowBlink,
  consumeSpectralMark,
  createInitialPlayerCombatState,
  decideEnemyBehavior,
  onEnemyEliminated,
  registerSpecialCastHit,
  requestAssassinAttack,
  resolveSoftTarget,
  stepPlayerCombat,
  tryRegisterMeleeHit,
  trySwitchForm,
} from './combat';

test('Assassin 3-hit combo chains with input buffering and respects one-hit-per-enemy-per-swing', () => {
  const state = createInitialPlayerCombatState();

  const s1 = requestAssassinAttack(state);
  assert.equal(s1?.step, 1);
  assert.equal(state.attackPhase, 'windup');

  // Advance into active window of strike 1
  const t1 = stepPlayerCombat(state, 0.08);
  assert.equal(t1.enteredActive?.step, 1);
  assert.equal(state.attackPhase, 'active');

  // Enemy hit registers once, second check during same swing is rejected
  const hitA = tryRegisterMeleeHit(state, 'enemy-1', 0, 0, 0, 0, -1, 0, 0, -2.0, 0.7);
  const hitDup = tryRegisterMeleeHit(state, 'enemy-1', 0, 0, 0, 0, -1, 0, 0, -2.0, 0.7);
  assert.equal(hitA?.step, 1);
  assert.equal(hitDup, null);

  // Buffer strike 2 during active window
  const earlyPress = requestAssassinAttack(state);
  assert.equal(earlyPress, null);
  assert.ok(state.bufferedAttackTimer > 0);

  // Step through end of active -> recovery -> buffered strike 2 triggers automatically
  stepPlayerCombat(state, 0.12); // enters recovery
  const t2 = stepPlayerCombat(state, 0.04); // consumes buffer into step 2
  assert.equal(t2.startedCombo?.step, 2);
  assert.equal(state.attackStep, 2);
  // Swing hit deduplication reset for new attack
  stepPlayerCombat(state, 0.07); // enters active of step 2
  const hit2 = tryRegisterMeleeHit(state, 'enemy-1', 0, 0, 0, 0, -1, 0, 0, -2.0, 0.7);
  assert.equal(hit2?.step, 2);

  // Chain into step 3 finisher
  stepPlayerCombat(state, 0.12); // recovery of step 2
  stepPlayerCombat(state, 0.04);
  const s3 = requestAssassinAttack(state);
  assert.equal(s3?.step, 3);
});

test('Spectral Mark enables Shadow Blink and killing marked enemy refreshes Blink cooldown', () => {
  const state = createInitialPlayerCombatState();
  assert.equal(canTriggerShadowBlink(state, true, 10), false);

  applySpectralMark(state, 'sentinel-1');
  assert.equal(canTriggerShadowBlink(state, true, 12), true);
  assert.equal(canTriggerShadowBlink(state, true, 40), false); // out of max range

  consumeShadowBlink(state);
  assert.equal(state.blinkCooldown, COMBAT_CONSTANTS.blinkCooldown);
  assert.equal(canTriggerShadowBlink(state, true, 10), false);

  // Killing the marked enemy refreshes Shadow Blink cooldown immediately
  const reward = onEnemyEliminated(state, 'sentinel-1');
  assert.equal(reward.blinkRefreshed, true);
  assert.equal(state.blinkCooldown, 0);
  assert.equal(state.markedEnemyId, null);
});

test('Form switching supports Assassin and Mage while keeping Ranger and Warden locked', () => {
  const state = createInitialPlayerCombatState();
  assert.equal(state.form, 'assassin');
  assert.equal(trySwitchForm(state, 'mage'), true);
  assert.equal(state.form, 'mage');
  assert.equal(trySwitchForm(state, 'ranger'), false);
  assert.equal(trySwitchForm(state, 'warden'), false);
  assert.equal(state.form, 'mage');
});

test('Mage Phase Veil mitigates incoming damage and player defeat is reachable', () => {
  const state = createInitialPlayerCombatState();
  state.veilActiveTimer = 2.0;
  const reduced = applyPlayerDamage(state, 20);
  assert.equal(reduced, 8); // 60% reduction

  // Clear invuln and veil -> full damage can defeat player
  state.veilActiveTimer = 0;
  for (let i = 0; i < 6; i++) {
    state.invulnTimer = 0;
    applyPlayerDamage(state, 25);
  }
  assert.equal(state.hp, 0);
});

test('AttackTokenPool caps simultaneous attackers and archetypes follow distinct policies', () => {
  const pool = new AttackTokenPool(2);
  assert.equal(pool.acquire('e1'), true);
  assert.equal(pool.acquire('e2'), true);
  assert.equal(pool.acquire('e3'), false);
  pool.release('e1');
  assert.equal(pool.acquire('e3'), true);

  // At 5.0m with token available: Warden pursues, Lancer telegraphs charge, Cantor retreats
  assert.equal(decideEnemyBehavior('warden', 'idle', 5.0, 0, true), 'pursue');
  assert.equal(decideEnemyBehavior('lancer', 'idle', 5.0, 0, true), 'telegraph');
  assert.equal(decideEnemyBehavior('cantor', 'idle', 5.0, 0, true), 'telegraph');
  assert.equal(decideEnemyBehavior('cantor', 'idle', 3.0, 0, true), 'retreat');
});

test('M7 Step 3 Finisher enforces recovery commitment (no 30ms infinite loop) while Dash cancels windup/recovery', () => {
  const state = createInitialPlayerCombatState();

  // Drive cleanly to Step 3 Finisher
  requestAssassinAttack(state); // Step 1
  stepPlayerCombat(state, 0.08); // active
  stepPlayerCombat(state, 0.11); // recovery
  stepPlayerCombat(state, 0.04); // past chainCancelAt
  requestAssassinAttack(state); // Step 2
  stepPlayerCombat(state, 0.07); // active
  stepPlayerCombat(state, 0.11); // recovery
  stepPlayerCombat(state, 0.04); // past chainCancelAt
  const s3 = requestAssassinAttack(state); // Step 3
  assert.equal(s3?.step, 3);
  assert.equal(ASSASSIN_COMBO[2].chainCancelAt, null);

  // Advance Step 3 into recovery
  stepPlayerCombat(state, 0.12); // active
  stepPlayerCombat(state, 0.14); // recovery (timer ~0.02)
  assert.equal(state.attackPhase, 'recovery');

  // Clicking at 0.05s of Step 3 recovery MUST NOT immediately cancel into Step 1!
  stepPlayerCombat(state, 0.04);
  const earlyCancel = requestAssassinAttack(state);
  assert.equal(earlyCancel, null);
  assert.equal(state.attackStep, 3);
  assert.equal(state.attackPhase, 'recovery');

  // Dash cancel cleanly exits Step 3 recovery (and windup) immediately
  cancelAttackForDash(state);
  assert.equal(state.attackPhase, 'none');

  // Start Step 1 windup and verify Dash cancels windup too
  requestAssassinAttack(state);
  assert.equal(state.attackPhase, 'windup');
  cancelAttackForDash(state);
  assert.equal(state.attackPhase, 'none');
});

test('M7 Spectral Fan deduplicates hits per enemy per cast and Mark consumption grants bonus damage + Blink refresh on kill', () => {
  // 3 blades hitting the same close-range target only register ONCE
  const castHits = new Set<string>();
  assert.equal(registerSpecialCastHit(castHits, 'exemplar_0'), true);
  assert.equal(registerSpecialCastHit(castHits, 'exemplar_0'), false);
  assert.equal(registerSpecialCastHit(castHits, 'exemplar_0'), false);
  // A distinct second enemy hit by a side blade registers cleanly
  assert.equal(registerSpecialCastHit(castHits, 'stalker_0'), true);

  // Spectral Mark consumption deals bonus damage/poise, clears mark, and lethal detonation still refreshes Blink
  const state = createInitialPlayerCombatState();
  applySpectralMark(state, 'exemplar_0');
  consumeShadowBlink(state);
  assert.ok(state.blinkCooldown > 0);

  const consumed = consumeSpectralMark(state, 'exemplar_0');
  assert.equal(consumed.consumed, true);
  assert.equal(consumed.bonusDamage, COMBAT_CONSTANTS.markConsumeBonusDamage);
  assert.equal(consumed.bonusPoise, COMBAT_CONSTANTS.markConsumeBonusPoise);
  assert.equal(state.markedEnemyId, null);

  // Second consumption attempt on same enemy yields zero bonus
  const second = consumeSpectralMark(state, 'exemplar_0');
  assert.equal(second.consumed, false);
  assert.equal(second.bonusDamage, 0);

  // Killing blow that consumed the Mark still refreshes Blink cooldown
  const reward = onEnemyEliminated(state, 'exemplar_0', true);
  assert.equal(reward.blinkRefreshed, true);
  assert.equal(state.blinkCooldown, 0);
});

test('M7 resolveSoftTarget prioritizes movement intent + camera aim without hard lock-on', () => {
  const playerPos = { x: 0, y: 0, z: 0 };
  const candidates = [
    { id: 'north', x: 0, y: 0, z: -3.4, radius: 0.65 },
    { id: 'east', x: 3.1, y: 0, z: -0.4, radius: 0.65 },
    { id: 'far', x: 0, y: 0, z: -18.0, radius: 0.65 },
  ];

  // Camera looking North (0, -1), no movement input -> selects 'north'
  const camAim = resolveSoftTarget(playerPos, 0, -1, 0, 0, candidates, 6.0, 0.1);
  assert.equal(camAim?.id, 'north');

  // Camera still looking North, player pressing East (+1, 0) -> smoothly selects 'east'
  const moveAim = resolveSoftTarget(playerPos, 0, -1, 1, 0, candidates, 6.0, 0.1);
  assert.equal(moveAim?.id, 'east');

  // Target beyond maxDist is never selected
  const outOfRange = resolveSoftTarget(playerPos, 0, -1, 0, 0, [candidates[2]], 6.0, 0.1);
  assert.equal(outOfRange, null);
});
