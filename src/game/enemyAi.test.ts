import test from 'node:test';
import assert from 'node:assert/strict';
import { ASSASSIN_COMBO } from './combat';
import {
  ENEMY_COMBAT_TUNING,
  MIXED_CHALLENGES,
  MIXED_CHALLENGE_ORDER,
  SENTINEL_VARIANTS,
  TEST_ARENA_ORDER,
  TEST_ARENA_PRESETS,
  getArenaModeSpec,
  isArenaModeId,
  applyEnemyPoiseDamage,
  computeAbyssalSigilTarget,
  computeAcolytePositionGoal,
  computeFlankGoal,
  computeLocalHitDirection,
  computeNavigationSteer,
  computePredictedAimPoint,
  computeStalkerFlankGoal,
  createAntiStuckTracker,
  evaluateAbyssalSigilHit,
  evaluateEnemyMeleeHit,
  evaluateEnemyStepHit,
  getAttackSpec,
  getEnemyArchetypeForVariant,
  isRangedVariant,
  resolveElevationWaypoint,
  selectAshStalkerAction,
  selectSentinelAttack,
  selectSentinelCombatAction,
  selectVoidAcolyteAction,
  tryStalkerReactiveEvade,
  updateAntiStuck,
} from './enemyAi';
import { CHAPEL_PILLARS, groundHeightAt, hasLineOfSight, isBlockedByCollider } from './physics';

test('hasLineOfSight blocks attacks and detection through solid chapel pillars and walls', () => {
  const pillar = CHAPEL_PILLARS[2]; // (-8.6, 6.8), radius 1.15
  assert.equal(
    hasLineOfSight({ x: pillar.x - 2.4, y: 0, z: pillar.z }, { x: pillar.x + 2.4, y: 0, z: pillar.z }),
    false
  );
  assert.equal(
    hasLineOfSight({ x: 8.0, y: 0, z: 8.5 }, { x: 8.0, y: 0, z: 13.0 }),
    false
  );
  assert.equal(
    hasLineOfSight({ x: 0, y: 0, z: -2.0 }, { x: 0, y: 0, z: 6.0 }),
    true
  );
});

test('computeNavigationSteer routes cleanly around an obstructing chapel pillar and toward stairs for elevated player', () => {
  const pillar = CHAPEL_PILLARS[2];
  const steer = computeNavigationSteer(
    { x: pillar.x - 1.9, y: 0, z: pillar.z },
    { x: pillar.x + 4.5, y: 0, z: pillar.z },
    0.68,
    0,
    0,
    1
  );
  assert.ok(Math.abs(steer.z) > 0.25, `expected lateral pillar avoidance, got (${steer.x}, ${steer.z})`);

  const wp = resolveElevationWaypoint({ x: -8.0, y: 0, z: -4.0 }, { x: -4.0, y: 1.2, z: -20.0 });
  assert.ok(Math.abs(wp.x) < 1.0 && wp.z < -12.0, `expected stairs entrance waypoint, got (${wp.x}, ${wp.z})`);
});

test('updateAntiStuck triggers an open-space escape vector when movement stalls', () => {
  const tracker = createAntiStuckTracker(-6.5, 6.8);
  const early = updateAntiStuck(tracker, -6.5, 0, 6.8, 0.68, true, 0.3);
  assert.equal(early.active, false);

  const stuck = updateAntiStuck(tracker, -6.48, 0, 6.82, 0.68, true, 0.4);
  assert.equal(stuck.active, true);
  assert.equal(stuck.flipped, true);
  assert.ok(Math.hypot(stuck.dirX, stuck.dirZ) > 0.9, 'expected normalized detour vector');
});

test('M4 movesets expand Sentinel to 5 moves and Exemplar to 6 moves with fair telegraphs and punish windows', () => {
  const sentinel = SENTINEL_VARIANTS.sentinel;
  const exemplar = SENTINEL_VARIANTS.exemplar;

  assert.deepEqual(sentinel.availableAttacks, [
    'quick_slash',
    'two_hit_combo',
    'gap_closer',
    'cleave',
    'overhead_slam',
  ]);
  assert.deepEqual(exemplar.availableAttacks, [
    'quick_slash',
    'exemplar_three_hit',
    'gap_closer',
    'cleave',
    'overhead_slam',
    'sanctum_judgment',
  ]);

  // Multi-step combos have readable inter-hit dodge windows
  const twoHit = getAttackSpec('sentinel', 'two_hit_combo');
  assert.equal(twoHit.steps.length, 2);
  assert.ok(twoHit.steps[1].telegraphDuration >= 0.3, 'two-hit combo needs dodge window between hits');

  const threeHit = getAttackSpec('exemplar', 'exemplar_three_hit');
  assert.equal(threeHit.steps.length, 3);
  assert.ok(
    threeHit.steps[2].telegraphDuration > threeHit.steps[1].telegraphDuration,
    'Exemplar 3rd hit should be deliberately delayed to test dodge patience'
  );
  assert.ok(threeHit.recoveryDuration >= 1.0, 'Exemplar 3-hit finisher should leave a clear punish window');

  // Exemplar tempo & timing identity vs Standard Sentinel
  assert.ok(ENEMY_COMBAT_TUNING.alertDuration.exemplar < ENEMY_COMBAT_TUNING.alertDuration.sentinel);
  assert.ok(exemplar.pursueSpeed > sentinel.pursueSpeed);
  assert.ok(exemplar.sprintPursueSpeed > sentinel.sprintPursueSpeed);
  assert.ok(
    getAttackSpec('exemplar', 'cleave').telegraphDuration <
      getAttackSpec('sentinel', 'cleave').telegraphDuration
  );
  assert.ok(
    getAttackSpec('exemplar', 'overhead_slam').telegraphDuration >
      getAttackSpec('sentinel', 'overhead_slam').telegraphDuration
  );

  // Sanctum Judgment special is a hollow ring with a meaningful punish window
  const judgment = getAttackSpec('exemplar', 'sanctum_judgment');
  assert.ok(judgment.steps[0].innerSafeRadius >= 2.2);
  assert.ok(judgment.recoveryDuration >= 1.05);
});

test('selectSentinelCombatAction adapts to range, retreating players, behind pressure, special cooldown, and anti-repeat', () => {
  const enemyPos = { x: 0, y: 0, z: -3.0 };

  // 1. Close range (2.1m): chooses among close-range moves (quick_slash, two_hit_combo, cleave)
  const closeAtk = selectSentinelAttack('sentinel', enemyPos, { x: 0, y: 0, z: -0.9 }, null, 0, 0.15);
  assert.ok(
    closeAtk && ['quick_slash', 'two_hit_combo', 'cleave'].includes(closeAtk.kind),
    `unexpected close attack: ${closeAtk?.kind}`
  );

  // 2. Long range (7.8m): selects Gap-Closer lunge!
  const longAtk = selectSentinelAttack('sentinel', enemyPos, { x: 0, y: 0, z: 4.8 }, null, 0, 0.5);
  assert.equal(longAtk?.kind, 'gap_closer');

  // 3. Mid-long retreating player (5.4m with high retreatPressure) heavily favors Gap-Closer
  const retreatDecision = selectSentinelCombatAction({
    variant: 'sentinel',
    enemyPos,
    enemyYaw: Math.PI, // facing +Z
    playerPos: { x: 0, y: 0, z: 2.4 },
    lastAttack: null,
    consecutiveSame: 0,
    behindPressure: 0,
    repositionCooldown: 0,
    retreatPressure: 1.0,
    specialCooldown: 0,
    roll: 0.25,
  });
  assert.equal(retreatDecision.type, 'attack');
  if (retreatDecision.type === 'attack') {
    assert.equal(retreatDecision.spec.kind, 'gap_closer');
  }

  // 4. Repeated behind-attacks trigger agile Reposition instead of instant 180° hit!
  const behindReposition = selectSentinelCombatAction({
    variant: 'sentinel',
    enemyPos,
    enemyYaw: 0, // facing -Z (North)
    playerPos: { x: 0, y: 0, z: -1.0 }, // player is South (+Z = directly behind!)
    lastAttack: null,
    consecutiveSame: 0,
    behindPressure: 1.2,
    repositionCooldown: 0,
    retreatPressure: 0,
    specialCooldown: 0,
    roll: 0.5,
  });
  assert.equal(behindReposition.type, 'reposition');

  // 5. Player behind while reposition is on cooldown -> readable wide turning Cleave
  const behindCleave = selectSentinelCombatAction({
    variant: 'sentinel',
    enemyPos,
    enemyYaw: 0,
    playerPos: { x: 0, y: 0, z: -0.8 },
    lastAttack: null,
    consecutiveSame: 0,
    behindPressure: 0.4,
    repositionCooldown: 2.0,
    retreatPressure: 0,
    specialCooldown: 0,
    roll: 0.5,
  });
  assert.equal(behindCleave.type, 'attack');
  if (behindCleave.type === 'attack') {
    assert.equal(behindCleave.spec.kind, 'cleave');
  }

  // 6. Anti-repeat guard prevents repeating the same move after 2 consecutive uses
  const antiRepeat = selectSentinelAttack('sentinel', enemyPos, { x: 0, y: 0, z: -0.6 }, 'quick_slash', 2, 0.01);
  assert.ok(antiRepeat && antiRepeat.kind !== 'quick_slash');

  // 7. Exemplar specialCooldown gates sanctum_judgment cleanly
  const exemplarNoSpecial = selectSentinelCombatAction({
    variant: 'exemplar',
    enemyPos,
    enemyYaw: Math.PI,
    playerPos: { x: 0, y: 0, z: 1.5 }, // 4.5m away
    lastAttack: null,
    consecutiveSame: 0,
    behindPressure: 0,
    repositionCooldown: 0,
    retreatPressure: 0,
    specialCooldown: 5.0,
    roll: 0.99,
  });
  assert.equal(exemplarNoSpecial.type, 'attack');
  if (exemplarNoSpecial.type === 'attack') {
    assert.notEqual(exemplarNoSpecial.spec.kind, 'sanctum_judgment');
  }

  const exemplarSpecialReady = selectSentinelCombatAction({
    variant: 'exemplar',
    enemyPos,
    enemyYaw: Math.PI,
    playerPos: { x: 0, y: 0, z: 1.5 },
    lastAttack: null,
    consecutiveSame: 0,
    behindPressure: 0,
    repositionCooldown: 0,
    retreatPressure: 0,
    specialCooldown: 0,
    roll: 0.98,
  });
  assert.equal(exemplarSpecialReady.type, 'attack');
  if (exemplarSpecialReady.type === 'attack') {
    assert.equal(exemplarSpecialReady.spec.kind, 'sanctum_judgment');
  }
});

test('computePredictedAimPoint leads moving players modestly and enforces max lead cap', () => {
  const enemyPos = { x: 0, y: 0, z: 0 };
  const playerPos = { x: 0, y: 0, z: 6.0 };

  // Player sprinting laterally at +10 m/s along +X
  const lead = computePredictedAimPoint(enemyPos, playerPos, 10, 0, 'sentinel');
  assert.ok(lead.x > 0.5, 'should modestly lead moving target along velocity vector');
  assert.ok(
    lead.x <= ENEMY_COMBAT_TUNING.prediction.sentinelMaxLeadDist + 1e-6,
    'lead must be capped so attacks never feel unfairly psychic'
  );

  // Extreme dash velocity (40 m/s) still capped cleanly
  const capped = computePredictedAimPoint(enemyPos, playerPos, 40, 0, 'sentinel');
  assert.ok(
    Math.hypot(capped.x - playerPos.x, capped.z - playerPos.z) <=
      ENEMY_COMBAT_TUNING.prediction.sentinelMaxLeadDist + 1e-6
  );
});

test('evaluateEnemyStepHit enforces fair evasion for Cleave, Gap-Closer, and Sanctum Judgment hollow ring', () => {
  const enemyPos = { x: 0, y: 0, z: 0 };

  // Cleave hits in front, misses behind, blocked by chapel pillars
  const cleave = getAttackSpec('sentinel', 'cleave');
  assert.equal(evaluateEnemyMeleeHit(cleave, enemyPos, 0, 1, { x: 0, y: 0, z: 2.4 }, 0.42), true);
  assert.equal(evaluateEnemyMeleeHit(cleave, enemyPos, 0, 1, { x: 0, y: 0, z: -2.0 }, 0.42), false);

  const pillar = CHAPEL_PILLARS[2];
  assert.equal(
    evaluateEnemyMeleeHit(
      cleave,
      { x: pillar.x - 1.4, y: 0, z: pillar.z },
      1,
      0,
      { x: pillar.x + 1.5, y: 0, z: pillar.z },
      0.42
    ),
    false
  );

  // Gap-Closer narrow corridor hits straight ahead, misses lateral sidestep
  const gapStep = getAttackSpec('sentinel', 'gap_closer').steps[0];
  assert.equal(evaluateEnemyStepHit(gapStep, enemyPos, 0, 1, { x: 0, y: 0, z: 2.6 }, 0.42), true);
  assert.equal(evaluateEnemyStepHit(gapStep, enemyPos, 0, 1, { x: 2.0, y: 0, z: 1.5 }, 0.42), false);

  // Sanctum Judgment hollow-ring AoE:
  // - Outer danger ring (4.5m): HITS
  // - Safe inner eye (1.8m -> dash/Shadow Blink INWARD!): SAFE
  // - Outside outer ring (7.5m): SAFE
  // - Jumping above shockwave (y = 1.6m): SAFE
  // - Behind solid chapel pillar: SAFE
  const judgmentStep = getAttackSpec('exemplar', 'sanctum_judgment').steps[0];
  assert.equal(evaluateEnemyStepHit(judgmentStep, enemyPos, 0, 1, { x: 0, y: 0, z: 4.5 }, 0.42), true);
  assert.equal(evaluateEnemyStepHit(judgmentStep, enemyPos, 0, 1, { x: 0, y: 0, z: 1.8 }, 0.42), false);
  assert.equal(evaluateEnemyStepHit(judgmentStep, enemyPos, 0, 1, { x: 0, y: 0, z: 7.5 }, 0.42), false);
  assert.equal(evaluateEnemyStepHit(judgmentStep, enemyPos, 0, 1, { x: 0, y: 1.6, z: 4.5 }, 0.42), false);
  assert.equal(
    evaluateEnemyStepHit(
      judgmentStep,
      { x: pillar.x - 2.0, y: 0, z: pillar.z },
      1,
      0,
      { x: pillar.x + 2.2, y: 0, z: pillar.z },
      0.42
    ),
    false
  );
});

test('computeFlankGoal positions waiting Encounter 2 Sentinel on a walkable opposing flank', () => {
  const playerPos = { x: 0, y: 0, z: 0 };
  const activeAllyPos = { x: 0, y: 0, z: -2.8 }; // attacking from North
  const waitingPos = { x: 4.5, y: 0, z: -1.0 };

  const flankGoal = computeFlankGoal(waitingPos, playerPos, activeAllyPos, 1);
  const distToPlayer = Math.hypot(flankGoal.x - playerPos.x, flankGoal.z - playerPos.z);
  assert.ok(distToPlayer > 3.2 && distToPlayer < 5.0, `expected mid-close flank dist, got ${distToPlayer}`);

  // Must sit at an opposing angle (> 75 deg separation) relative to active ally
  const aLen = Math.hypot(activeAllyPos.x - playerPos.x, activeAllyPos.z - playerPos.z);
  const fLen = Math.hypot(flankGoal.x - playerPos.x, flankGoal.z - playerPos.z);
  const dot =
    ((activeAllyPos.x - playerPos.x) / aLen) * ((flankGoal.x - playerPos.x) / fLen) +
    ((activeAllyPos.z - playerPos.z) / aLen) * ((flankGoal.z - playerPos.z) / fLen);
  assert.ok(dot < 0.25, `expected opposing flank angle, got dot=${dot}`);

  // Goal must be walkable and clear of chapel colliders
  const fy = groundHeightAt(flankGoal.x, flankGoal.z, 0.25);
  assert.notEqual(fy, null);
  assert.equal(isBlockedByCollider(flankGoal.x, fy!, flankGoal.z, 0.7), false);
});

test('applyEnemyPoiseDamage triggers brief stagger then enforces stagger-lock immunity', () => {
  const poise = { poise: SENTINEL_VARIANTS.sentinel.maxPoise, staggerImmuneTimer: 0 };

  const light = applyEnemyPoiseDamage(poise, 'sentinel', 20, false);
  assert.equal(light.staggered, false);

  const heavy = applyEnemyPoiseDamage(poise, 'sentinel', 42, false);
  assert.equal(heavy.staggered, true);
  assert.ok(poise.staggerImmuneTimer > 1.5);

  const spam = applyEnemyPoiseDamage(poise, 'sentinel', 60, false);
  assert.equal(spam.staggered, false);
});

test('computeLocalHitDirection distinguishes front, back, left, and right hits accurately', () => {
  const front = computeLocalHitDirection(0, 0, 0, 0, -2);
  assert.ok(front.frontBack > 0.9);
  const back = computeLocalHitDirection(0, 0, 0, 0, 2);
  assert.ok(back.frontBack < -0.9);
  const right = computeLocalHitDirection(0, 0, 0, 2, 0);
  assert.ok(right.leftRight > 0.9);
});

test('M5 Ash Stalker profile is faster, lower HP/poise than Sentinel, and has 3 distinct flanker attacks', () => {
  const sentinel = SENTINEL_VARIANTS.sentinel;
  const stalker = SENTINEL_VARIANTS.ash_stalker;

  assert.equal(getEnemyArchetypeForVariant('ash_stalker'), 'lancer');
  assert.equal(isRangedVariant('ash_stalker'), false);
  assert.ok(stalker.maxHp < sentinel.maxHp, 'Ash Stalker should be noticeably squishier than Sentinel');
  assert.ok(stalker.maxPoise < sentinel.maxPoise, 'Ash Stalker should have lower poise than Sentinel');
  assert.ok(stalker.pursueSpeed > sentinel.pursueSpeed, 'Ash Stalker should outpace Sentinel');
  assert.ok(stalker.strafeSpeed > sentinel.strafeSpeed, 'Ash Stalker should flank faster laterally');

  assert.deepEqual(stalker.availableAttacks, [
    'stalker_quick_slash',
    'stalker_dagger_combo',
    'stalker_pounce',
  ]);

  const combo = getAttackSpec('ash_stalker', 'stalker_dagger_combo');
  assert.equal(combo.steps.length, 2);
  assert.ok(combo.steps[1].telegraphDuration >= 0.25, '2-hit dagger combo must preserve inter-hit dodge window');

  const pounce = getAttackSpec('ash_stalker', 'stalker_pounce');
  assert.ok(pounce.steps[0].hitArcCos >= 0.72, 'pounce corridor should be sidesteppable');
  assert.ok(pounce.recoveryDuration >= 0.9, 'missed pounce should leave a clear punish window');

  // Recovery window exploitation prioritizes pounce/combo cleanly
  const pounceDecision = selectAshStalkerAction({
    enemyPos: { x: 0, y: 0, z: -6.2 },
    enemyYaw: Math.PI,
    playerPos: { x: 0, y: 0, z: 0 },
    lastAttack: null,
    consecutiveSame: 0,
    playerInRecovery: true,
    orbitTimer: 0,
    repositionCooldown: 0,
    roll: 0.5,
  });
  assert.equal(pounceDecision.type, 'attack');
  if (pounceDecision.type === 'attack') {
    assert.equal(pounceDecision.spec.kind, 'stalker_pounce');
  }

  // Reactive evade is imperfect (bounded probability), obeys cooldown, and never cancels recover/stagger/attack
  assert.equal(tryStalkerReactiveEvade('strafe', 2.6, 0, true, 0.1), true);
  assert.equal(tryStalkerReactiveEvade('strafe', 2.6, 0, true, 0.9), false);
  assert.equal(tryStalkerReactiveEvade('strafe', 2.6, 1.2, true, 0.05), false);
  assert.equal(tryStalkerReactiveEvade('recover', 2.6, 0, true, 0.05), false);
  assert.equal(tryStalkerReactiveEvade('attack', 2.6, 0, true, 0.05), false);
  assert.equal(tryStalkerReactiveEvade('stagger', 2.6, 0, true, 0.05), false);

  // Flanking goal selects a walkable, collider-free side/rear position
  const flank = computeStalkerFlankGoal(
    { x: 4.0, y: 0, z: -2.0 },
    { x: 0, y: 0, z: 1.0 },
    0,
    -1,
    { x: -2.5, y: 0, z: -1.5 },
    1,
    false
  );
  const fy = groundHeightAt(flank.x, flank.z, 0.25);
  assert.notEqual(fy, null);
  assert.equal(isBlockedByCollider(flank.x, fy!, flank.z, 0.6), false);
});

test('M5 Void Acolyte enforces LOS, bounded retreat, melee-overlap fairness, and fair Abyssal Sigil counterplay', () => {
  const acolyte = SENTINEL_VARIANTS.void_acolyte;
  assert.equal(getEnemyArchetypeForVariant('void_acolyte'), 'cantor');
  assert.equal(isRangedVariant('void_acolyte'), true);
  assert.ok(acolyte.maxHp < SENTINEL_VARIANTS.sentinel.maxHp);
  assert.deepEqual(acolyte.availableAttacks, ['void_bolt', 'abyssal_sigil', 'void_pulse']);

  // 1. Strictly refuses to cast through a solid chapel pillar
  const pillar = CHAPEL_PILLARS[2];
  const blocked = selectVoidAcolyteAction({
    enemyPos: { x: pillar.x - 2.6, y: 0, z: pillar.z },
    playerPos: { x: pillar.x + 3.2, y: 0, z: pillar.z },
    lastAttack: null,
    consecutiveSame: 0,
    sigilCooldown: 0,
    pulseCooldown: 0,
    activeSigilCount: 0,
    meleeAllyThreateningPlayer: false,
    retreatTimer: 0,
    roll: 0.5,
  });
  assert.equal(blocked.type, 'none');

  // 2. Uses close-range defensive void_pulse when rushed and off cooldown
  const closePulse = selectVoidAcolyteAction({
    enemyPos: { x: 0, y: 0, z: -2.2 },
    playerPos: { x: 0, y: 0, z: 0.2 },
    lastAttack: null,
    consecutiveSame: 0,
    sigilCooldown: 0,
    pulseCooldown: 0,
    activeSigilCount: 0,
    meleeAllyThreateningPlayer: false,
    retreatTimer: 0,
    roll: 0.5,
  });
  assert.equal(closePulse.type, 'attack');
  if (closePulse.type === 'attack') {
    assert.equal(closePulse.spec.kind, 'void_pulse');
  }

  // 3. Never endlessly flees: once retreatTimer hits cap, commits emergency void_bolt even when pulse is on CD
  const forcedStand = selectVoidAcolyteAction({
    enemyPos: { x: 0, y: 0, z: -2.5 },
    playerPos: { x: 0, y: 0, z: 0.2 },
    lastAttack: null,
    consecutiveSame: 0,
    sigilCooldown: 0,
    pulseCooldown: 4.0,
    activeSigilCount: 0,
    meleeAllyThreateningPlayer: false,
    retreatTimer: ENEMY_COMBAT_TUNING.acolyte.maxConsecutiveRetreatSeconds + 0.1,
    roll: 0.5,
  });
  assert.equal(forcedStand.type, 'attack');
  if (forcedStand.type === 'attack') {
    assert.equal(forcedStand.spec.kind, 'void_bolt');
  }

  // 4. Fairness guard: defers abyssal_sigil while a melee ally is actively threatening the player
  const meleeBusy = selectVoidAcolyteAction({
    enemyPos: { x: 0, y: 0, z: -10.0 },
    playerPos: { x: 0, y: 0, z: 0.0 },
    lastAttack: 'void_bolt',
    consecutiveSame: 2,
    sigilCooldown: 0,
    pulseCooldown: 0,
    activeSigilCount: 0,
    meleeAllyThreateningPlayer: true,
    retreatTimer: 0,
    roll: 0.99,
  });
  assert.equal(meleeBusy.type, 'attack');
  if (meleeBusy.type === 'attack') {
    assert.equal(meleeBusy.spec.kind, 'void_bolt');
  }

  // 5. Positioning seeks LOS around pillars and stops retreating once retreatTimer hits cap
  const seekLos = computeAcolytePositionGoal(
    { x: pillar.x - 2.4, y: 0, z: pillar.z },
    { x: pillar.x + 4.0, y: 0, z: pillar.z },
    1,
    false,
    0
  );
  assert.equal(seekLos.mode, 'seek_los');

  const retreatCapped = computeAcolytePositionGoal(
    { x: 0, y: 0, z: -4.0 },
    { x: 0, y: 0, z: 0.0 },
    1,
    true,
    ENEMY_COMBAT_TUNING.acolyte.maxConsecutiveRetreatSeconds + 0.2
  );
  assert.notEqual(retreatCapped.mode, 'retreat');

  // 6. Abyssal Sigil target lands on walkable stone & fair hit/evasion checks work
  const sigilTarget = computeAbyssalSigilTarget({ x: 0, y: 0, z: -10 }, { x: 0, y: 0, z: 0 }, 4, 0);
  assert.notEqual(groundHeightAt(sigilTarget.x, sigilTarget.z, 0.25), null);
  assert.equal(evaluateAbyssalSigilHit(sigilTarget, 2.65, sigilTarget, 0.42), true);
  assert.equal(
    evaluateAbyssalSigilHit(sigilTarget, 2.65, { x: sigilTarget.x + 3.4, y: 0, z: sigilTarget.z }, 0.42),
    false
  );
  assert.equal(
    evaluateAbyssalSigilHit(sigilTarget, 2.65, { x: sigilTarget.x, y: 1.8, z: sigilTarget.z }, 0.42),
    false
  );
});

test('M5 Mixed Challenges A-D define exact requested rosters with valid walkable, unobstructed chapel spawns', () => {
  assert.deepEqual(MIXED_CHALLENGE_ORDER, ['challenge_a', 'challenge_b', 'challenge_c', 'challenge_d']);

  assert.deepEqual(
    MIXED_CHALLENGES.challenge_a.spawns.map((s) => s.variant),
    ['sentinel', 'ash_stalker']
  );
  assert.deepEqual(
    MIXED_CHALLENGES.challenge_b.spawns.map((s) => s.variant),
    ['sentinel', 'void_acolyte']
  );
  assert.deepEqual(
    MIXED_CHALLENGES.challenge_c.spawns.map((s) => s.variant),
    ['ash_stalker', 'void_acolyte']
  );
  assert.deepEqual(
    MIXED_CHALLENGES.challenge_d.spawns.map((s) => s.variant),
    ['sentinel', 'ash_stalker', 'void_acolyte']
  );

  for (const id of MIXED_CHALLENGE_ORDER) {
    const ch = MIXED_CHALLENGES[id];
    const py = groundHeightAt(ch.playerSpawn.x, ch.playerSpawn.z, 0.25);
    assert.notEqual(py, null, `${id} playerSpawn must be on walkable stone`);
    assert.equal(
      isBlockedByCollider(ch.playerSpawn.x, py!, ch.playerSpawn.z, 0.6),
      false,
      `${id} playerSpawn must not overlap a collider`
    );

    for (const sp of ch.spawns) {
      const sy = groundHeightAt(sp.x, sp.z, 0.25);
      assert.notEqual(sy, null, `${id} ${sp.variant} spawn must be on walkable stone`);
      assert.equal(
        isBlockedByCollider(sp.x, sy!, sp.z, SENTINEL_VARIANTS[sp.variant].radius + 0.15),
        false,
        `${id} ${sp.variant} spawn must be clear of chapel pillars/walls`
      );
      assert.equal(
        hasLineOfSight(ch.playerSpawn, { x: sp.x, y: sy!, z: sp.z }),
        true,
        `${id} ${sp.variant} should be clearly visible across the Shattered Crossing on entry`
      );
    }
  }
});

test('M7 Sanctum Exemplar survives 5 basic hits and cannot be auto-stagger-locked by a single 3-hit combo', () => {
  const exemplar = SENTINEL_VARIANTS.exemplar;
  const sentinel = SENTINEL_VARIANTS.sentinel;
  const stalker = SENTINEL_VARIANTS.ash_stalker;
  const acolyte = SENTINEL_VARIANTS.void_acolyte;

  // Clear durability hierarchy: Acolyte < Stalker < Sentinel < Exemplar
  assert.ok(acolyte.maxHp < stalker.maxHp && stalker.maxHp < sentinel.maxHp && sentinel.maxHp < exemplar.maxHp);

  // 5 basic dagger hits (Steps 1+2+3+1+2 = 16+19+30+16+19 = 100 dmg) leave Exemplar well above 60% HP
  const fiveBasicHitsDamage =
    ASSASSIN_COMBO[0].damage +
    ASSASSIN_COMBO[1].damage +
    ASSASSIN_COMBO[2].damage +
    ASSASSIN_COMBO[0].damage +
    ASSASSIN_COMBO[1].damage;
  assert.ok(
    exemplar.maxHp - fiveBasicHitsDamage > exemplar.maxHp * 0.6,
    `Exemplar (${exemplar.maxHp} HP) should survive 5 basic hits (${fiveBasicHitsDamage} dmg) comfortably`
  );

  // Single full 3-hit combo poise (14+18+32 = 64) must NOT immediately stagger Exemplar (96 maxPoise)
  const singleComboPoise =
    ASSASSIN_COMBO[0].poiseDamage +
    ASSASSIN_COMBO[1].poiseDamage +
    ASSASSIN_COMBO[2].poiseDamage;
  assert.ok(
    singleComboPoise < exemplar.maxPoise,
    `Single combo poise (${singleComboPoise}) must be below Exemplar maxPoise (${exemplar.maxPoise})`
  );
});

test('M7 Controlled Combat Test Arena presets provide isolated 1v1 and all-4 mixed encounters on valid chapel stone', () => {
  assert.deepEqual(TEST_ARENA_ORDER, [
    'arena_all',
    'arena_stalker',
    'arena_sentinel',
    'arena_acolyte',
    'arena_exemplar',
  ]);
  assert.equal(isArenaModeId('arena_all'), true);
  assert.equal(isArenaModeId('challenge_d'), true);
  assert.equal(isArenaModeId('invalid_mode'), false);

  assert.deepEqual(
    TEST_ARENA_PRESETS.arena_all.spawns.map((s) => s.variant),
    ['ash_stalker', 'sentinel', 'exemplar', 'void_acolyte']
  );
  assert.deepEqual(
    TEST_ARENA_PRESETS.arena_exemplar.spawns.map((s) => s.variant),
    ['exemplar']
  );

  for (const id of TEST_ARENA_ORDER) {
    const arena = getArenaModeSpec(id);
    const py = groundHeightAt(arena.playerSpawn.x, arena.playerSpawn.z, 0.25);
    assert.notEqual(py, null, `${id} playerSpawn must be on walkable stone`);
    assert.equal(
      isBlockedByCollider(arena.playerSpawn.x, py!, arena.playerSpawn.z, 0.6),
      false,
      `${id} playerSpawn must not overlap a collider`
    );

    for (const sp of arena.spawns) {
      const sy = groundHeightAt(sp.x, sp.z, 0.25);
      assert.notEqual(sy, null, `${id} ${sp.variant} spawn must be on walkable stone`);
      assert.equal(
        isBlockedByCollider(sp.x, sy!, sp.z, SENTINEL_VARIANTS[sp.variant].radius + 0.15),
        false,
        `${id} ${sp.variant} spawn must be clear of chapel colliders`
      );
      assert.equal(
        hasLineOfSight(arena.playerSpawn, { x: sp.x, y: sy!, z: sp.z }),
        true,
        `${id} ${sp.variant} must have clear line-of-sight from playerSpawn`
      );
    }
  }
});
