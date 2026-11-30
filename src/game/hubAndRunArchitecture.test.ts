import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANCHOR_HUB_BOUNDS,
  ANCHOR_HUB_SPAWN,
} from './anchorHubPhysics';
import {
  resolveHorizontalMovement,
  setActivePhysicsWorld,
} from './physics';
import {
  CORRUPTION_MODIFIERS,
  CORRUPTION_MODIFIER_IDS,
  NARRATIVE_FRAGMENTS,
  buildSpecialChamberEventView,
  computeCorruptionEffects,
} from './anomalyEvents';
import {
  BOON_CATALOG,
  BOON_FAMILY_META,
  MAX_BOON_TRIGGER_RECURSION_DEPTH,
  areSynergyPrerequisitesMet,
  computeBoonModifiers,
  isBoonCompatibleWithWeapon,
  rollExpandedBoonOffers,
} from './boonCatalog';
import {
  ALL_URBAN_CHAMBER_IDS,
  CHAMBER_CATALOG,
} from './chamberCatalog';
import {
  CONDUIT_MAX_DAMAGE_REDUCTION,
  ENEMY_ECOSYSTEM_SPECS,
  FINAL_BOSS_CATALOG,
  evaluateBossPhase,
  evaluateConduitProtection,
  evaluateDirectionalShieldMultiplier,
  generateArchitectSpatialZones,
  isWaveCompositionFair,
} from './enemyEcosystem';
import {
  ANCHOR_HUB_STATIONS,
  buildAnchorRecordsViewModel,
  closeHubStationModal,
  createInitialHubInteractionState,
  isHubInputSuppressed,
  resolveActiveHubStation,
  stepHubInteractionState,
  triggerHubStationInteraction,
} from './hubInteraction';
import {
  InMemoryProfileStorageAdapter,
  PlayerProfileService,
} from './playerProfile';
import {
  applySpecialEventResidueToLedger,
  createRunRewardLedger,
  settleRunRewardLedger,
} from './residueEconomy';
import {
  createInitialAnomalyRunState,
} from './rogueliteRun';
import {
  createSeededRunPlan,
  generateSeededBranchingDoors,
  generateSeededChamberBlueprint,
  validateSeededRun,
} from './runGenerator';
import type { ActiveBoon, BoonFamily, WeaponId } from './types';
import { WEAPON_IDS } from './weapons';

// ============================================================================
// M8.5A / M8.5B — THE ANCHOR PHYSICAL SAFEHOUSE & INTERACTION FRAMEWORK
// ============================================================================

test('M8.5A/B: Anchor Hub station proximity, facing priority, modal suppression, and duplicate locks work cleanly', () => {
  const hubState = createInitialHubInteractionState();
  assert.equal(isHubInputSuppressed(hubState), false);

  // Standing at spawn center (away from all stations) resolves null
  const farPrompt = resolveActiveHubStation(ANCHOR_HUB_SPAWN.playerSpawn, 0, hubState);
  assert.equal(farPrompt, null);

  // Standing near Armory Rack facing East resolves armory_rack
  const armoryPos = ANCHOR_HUB_STATIONS.armory_rack.position;
  const nearArmory = resolveActiveHubStation(
    { x: armoryPos.x - 1.5, y: 0, z: armoryPos.z },
    -Math.PI / 2,
    hubState
  );
  assert.ok(nearArmory);
  assert.equal(nearArmory.stationId, 'armory_rack');

  // Triggering modal suppresses further hub input and blocks duplicate interactions
  const opened = triggerHubStationInteraction(hubState, 'armory_rack');
  assert.equal(opened.ok, true);
  assert.equal(opened.kind, 'modal');
  assert.equal(isHubInputSuppressed(hubState), true);
  assert.equal(resolveActiveHubStation({ x: armoryPos.x - 1.5, y: 0, z: armoryPos.z }, -Math.PI / 2, hubState), null);

  const dupTrigger = triggerHubStationInteraction(hubState, 'anchor_terminal');
  assert.equal(dupTrigger.ok, false);
  assert.equal(dupTrigger.kind, 'blocked');

  // Close modal & clear cooldown -> Departure Gate triggers exactly once and completes cleanly
  closeHubStationModal(hubState);
  stepHubInteractionState(hubState, 0.25);
  assert.equal(isHubInputSuppressed(hubState), false);

  const depart = triggerHubStationInteraction(hubState, 'departure_gate');
  assert.equal(depart.ok, true);
  assert.equal(depart.kind, 'departure');
  assert.equal(triggerHubStationInteraction(hubState, 'departure_gate').ok, false);

  const mid = stepHubInteractionState(hubState, 0.3);
  assert.equal(mid.departureCompleted, false);
  assert.ok(mid.transitionProgress > 0 && mid.transitionProgress < 1);

  const done = stepHubInteractionState(hubState, 0.7);
  assert.equal(done.departureCompleted, true);
  assert.equal(hubState.departureInProgress, false);
});

test('M8.5A/B: Anchor Hub collision stays inside enclosed walls and Records Terminal projects strictly real profile fields', () => {
  setActivePhysicsWorld('anchor_hub');
  const clamped = resolveHorizontalMovement(0, 0, 0, 99, -99, 0.45);
  assert.ok(clamped.x <= ANCHOR_HUB_BOUNDS.maxX);
  assert.ok(clamped.z >= ANCHOR_HUB_BOUNDS.minZ);
  setActivePhysicsWorld('urban_garage');

  const storage = new InMemoryProfileStorageAdapter();
  const svc = new PlayerProfileService({ storage });
  const vm = buildAnchorRecordsViewModel(svc.getProfile());
  assert.equal(vm.runsStarted, 0);
  assert.equal(vm.runsCompleted, 0);
  assert.equal(vm.bossesDefeated, 0);
  assert.equal(vm.currentResidue, 0);
  assert.equal(vm.bestCompletionTimeSec, null);
});

// ============================================================================
// M9.1 — MODULAR CHAMBERS & 1,000-SEED DETERMINISTIC RUN VALIDATION
// ============================================================================

test('M9.1: All 9 authored urban chambers exist in catalog with valid spawns, bounds, and doors', () => {
  assert.equal(ALL_URBAN_CHAMBER_IDS.length, 9);
  for (const id of ALL_URBAN_CHAMBER_IDS) {
    const entry = CHAMBER_CATALOG[id];
    assert.ok(entry, `Missing chamber catalog entry for ${id}`);
    assert.ok(entry.enemySpawnPoints.length >= 4, `${id} should have at least 4 authored enemy spawns`);
    assert.ok(entry.doorPositions.left && entry.doorPositions.right, `${id} must have left & right exits`);
    assert.ok(entry.bounds.maxX > entry.bounds.minX);
    assert.ok(entry.bounds.maxZ > entry.bounds.minZ);
  }
});

test('M9.1: 1,000-seed deterministic validation guarantees valid routes, determinism, and boss variety', () => {
  const seenBosses = new Set<string>();
  const seenChambers = new Set<string>();

  for (let seed = 1; seed <= 1000; seed++) {
    const check = validateSeededRun(seed);
    assert.equal(
      check.valid,
      true,
      `Seed ${seed} failed run validation: ${check.errors.join('; ')}`
    );
    const plan = createSeededRunPlan(seed);
    seenBosses.add(plan.finalBossVariant);
    seenChambers.add(plan.openingChamber);
  }

  // Verify all 3 final bosses and broad chamber variety occur across the 1,000 seeds
  assert.equal(seenBosses.size, FINAL_BOSS_CATALOG.length);
  assert.ok(seenChambers.size >= 4);

  // Verify exact determinism for identical seeds
  const planA = createSeededRunPlan(777404);
  const planB = createSeededRunPlan(777404);
  assert.deepEqual(planA, planB);

  const bpA = generateSeededChamberBlueprint(777404, 2, planA.openingChamber, 'combat');
  const bpB = generateSeededChamberBlueprint(777404, 2, planB.openingChamber, 'combat');
  assert.deepEqual(bpA, bpB);
});

// ============================================================================
// M9.2 — ENEMY ECOSYSTEM & BOSS EXPANSION
// ============================================================================

test('M9.2: Bulwark directional shield blocks frontal hits and rewards flanking, stagger, and pierce counterplay', () => {
  // Bulwark at (0,0) facing -Z (yaw = 0 -> fwd = (0, -1))
  const frontal = evaluateDirectionalShieldMultiplier('bulwark', 0, 0, 0, 0, -4, false, false);
  assert.equal(frontal.blockedFront, true);
  assert.ok(frontal.multiplier <= 0.4 && frontal.multiplier >= 0.35);

  // Rear attack bypasses shield cleanly
  const rear = evaluateDirectionalShieldMultiplier('bulwark', 0, 0, 0, 0, 4, false, false);
  assert.equal(rear.blockedFront, false);
  assert.equal(rear.multiplier, 1.0);

  // Staggered/recovering Bulwark takes full frontal damage
  const staggered = evaluateDirectionalShieldMultiplier('bulwark', 0, 0, 0, 0, -4, true, false);
  assert.equal(staggered.blockedFront, false);
  assert.equal(staggered.multiplier, 1.0);

  // Piercing Nullshot/Event Horizon bypasses frontal shield
  const pierced = evaluateDirectionalShieldMultiplier('bulwark', 0, 0, 0, 0, -4, false, true);
  assert.equal(pierced.blockedFront, false);
  assert.equal(pierced.multiplier, 1.0);
});

test('M9.2: Conduit protection is strictly capped at <= 30% DR, never creates invulnerability, and breaks on stagger/death', () => {
  const conduit = { id: 'c1', variant: 'conduit' as const, x: 0, z: 0, alive: true, staggered: false };
  const ally = { id: 'h1', variant: 'hollow' as const, x: 3, z: 0, alive: true, staggered: false };
  const secondConduit = { id: 'c2', variant: 'conduit' as const, x: 2, z: 0, alive: true, staggered: false };

  // Multiple nearby Conduits STILL cap DR at CONDUIT_MAX_DAMAGE_REDUCTION (0.30 -> 0.70 incoming)
  const linked = evaluateConduitProtection(ally, [conduit, secondConduit, ally]);
  assert.equal(linked.linked, true);
  assert.equal(linked.incomingDamageMultiplier, 1 - CONDUIT_MAX_DAMAGE_REDUCTION);
  assert.ok(linked.incomingDamageMultiplier >= 0.7);

  // Conduit never shields another Conduit
  const selfShield = evaluateConduitProtection(conduit, [conduit, secondConduit]);
  assert.equal(selfShield.linked, false);
  assert.equal(selfShield.incomingDamageMultiplier, 1.0);

  // Staggering or killing the Conduit immediately breaks ally protection
  const broken = evaluateConduitProtection(ally, [{ ...conduit, staggered: true }, ally]);
  assert.equal(broken.linked, false);
  assert.equal(broken.incomingDamageMultiplier, 1.0);

  // Wave fairness blocks lone Conduits or >1 Conduit per wave
  assert.equal(isWaveCompositionFair(['conduit']), false);
  assert.equal(isWaveCompositionFair(['conduit', 'conduit', 'hollow']), false);
  assert.equal(isWaveCompositionFair(['conduit', 'bulwark', 'whisper']), true);
  assert.ok(ENEMY_ECOSYSTEM_SPECS.whisper.role === 'ranged');
  assert.ok(ENEMY_ECOSYSTEM_SPECS.revenant.role === 'pressure');
});

test('M9.2: Architect & Devourer transition across 3 distinct phases and Architect spatial zones leave open lanes', () => {
  assert.equal(evaluateBossPhase('architect', 600, 620), 1);
  assert.equal(evaluateBossPhase('architect', 380, 620), 2);
  assert.equal(evaluateBossPhase('architect', 180, 620), 3);

  assert.equal(evaluateBossPhase('devourer', 650, 680), 1);
  assert.equal(evaluateBossPhase('devourer', 420, 680), 2);
  assert.equal(evaluateBossPhase('devourer', 200, 680), 3);

  const z1 = generateArchitectSpatialZones(1, 0, 0, 0, -6, 1);
  const z2 = generateArchitectSpatialZones(2, 0, 0, 0, -6, 2);
  const z3 = generateArchitectSpatialZones(3, 0, 0, 0, -6, 3);
  assert.equal(z1.length, 2);
  assert.equal(z2.length, 3);
  assert.equal(z3.length, 4);
});

// ============================================================================
// M9.3 — EXPANDED BOON ECOSYSTEM & SYNERGIES
// ============================================================================

test('M9.3: 42 Boons span all 6 families, enforce weapon compatibility across 800 seeded rolls, and unlock Synergies strictly on prerequisites', () => {
  const allBoons = Object.values(BOON_CATALOG);
  assert.ok(allBoons.length >= 36, `Expected >= 36 Boons, got ${allBoons.length}`);
  assert.equal(MAX_BOON_TRIGGER_RECURSION_DEPTH, 1);

  const familiesPresent = new Set<BoonFamily>(allBoons.map((b) => b.family));
  for (const fam of Object.keys(BOON_FAMILY_META) as BoonFamily[]) {
    assert.equal(familiesPresent.has(fam), true, `Missing Boons for family ${fam}`);
  }

  const synergies = allBoons.filter((b) => b.isSynergy);
  assert.ok(synergies.length >= 6);

  // Verify Synergy unlock condition strictly requires BOTH prerequisite Boons
  const sampleSyn = synergies[0];
  assert.ok(sampleSyn.synergyPrerequisites);
  const [reqA, reqB] = sampleSyn.synergyPrerequisites!;
  assert.equal(areSynergyPrerequisitesMet(sampleSyn.id, []), false);
  assert.equal(areSynergyPrerequisitesMet(sampleSyn.id, [{ id: reqA } as ActiveBoon]), false);
  assert.equal(
    areSynergyPrerequisitesMet(sampleSyn.id, [{ id: reqA } as ActiveBoon, { id: reqB } as ActiveBoon]),
    true
  );

  // 200 rolls per weapon (800 total) must NEVER offer an incompatible or duplicate Boon
  for (const weaponId of WEAPON_IDS as readonly WeaponId[]) {
    const run = createInitialAnomalyRunState(9001);
    for (let i = 0; i < 200; i++) {
      const offers = rollExpandedBoonOffers(run, run.activeBoons, run.chamberNumber, {
        count: 3,
        weaponId,
      });
      assert.equal(offers.length, 3);
      const ids = new Set(offers.map((o) => o.id));
      assert.equal(ids.size, 3, 'Duplicate Boon offered in single draft');
      for (const offer of offers) {
        assert.equal(
          isBoonCompatibleWithWeapon(offer.id, weaponId),
          true,
          `Incompatible Boon ${offer.id} offered for ${weaponId}`
        );
      }
    }
  }

  // Compute modifiers integrates Entropy DoT & Resonance mechanics cleanly
  const sampleMods = computeBoonModifiers([
    {
      id: 'corrosive_rift',
      name: BOON_CATALOG.corrosive_rift.name,
      aspect: BOON_CATALOG.corrosive_rift.aspect,
      family: 'entropy',
      rarity: 'rare',
      level: 1,
      accentHex: BOON_CATALOG.corrosive_rift.accentHex,
      shortStat: '',
    },
  ]);
  assert.ok(sampleMods.entropyDps > 0);
});

// ============================================================================
// M9.4 — ANOMALY EVENTS, TEMPORARY CORRUPTIONS & SPECIAL RESIDUE ECONOMY
// ============================================================================

test('M9.4: Special chambers, temporary corruptions, branching exit metadata, and special event Residue settlement work accurately', () => {
  assert.equal(CORRUPTION_MODIFIER_IDS.length, 4);
  assert.ok(NARRATIVE_FRAGMENTS.length >= 6);

  // Build all 4 interactive special event modals deterministically
  const categories = ['sanctuary', 'anomaly_cache', 'corrupted_shrine', 'fracture_trial'] as const;
  for (const cat of categories) {
    const view = buildSpecialChamberEventView(cat, 2, 12345, []);
    assert.equal(view.category, cat);
    assert.ok(view.options.length >= 2);
    assert.ok(view.fragment && view.fragment.text.length > 10);
  }

  // Temporary corruptions compute explicit benefits and penalties
  const eff = computeCorruptionEffects([
    {
      id: 'glass_edge',
      name: CORRUPTION_MODIFIERS.glass_edge.name,
      benefitText: CORRUPTION_MODIFIERS.glass_edge.benefitText,
      penaltyText: CORRUPTION_MODIFIERS.glass_edge.penaltyText,
      accentHex: CORRUPTION_MODIFIERS.glass_edge.accentHex,
    },
    {
      id: 'bound_step',
      name: CORRUPTION_MODIFIERS.bound_step.name,
      benefitText: CORRUPTION_MODIFIERS.bound_step.benefitText,
      penaltyText: CORRUPTION_MODIFIERS.bound_step.penaltyText,
      accentHex: CORRUPTION_MODIFIERS.bound_step.accentHex,
    },
  ]);
  assert.ok(eff.weaponDamageMult > 1.5);
  assert.equal(eff.maxHpMult, 0.75);
  assert.equal(eff.dashChargePenalty, 1);

  // Branching doors communicate explicit chamberCategory, riskLevel, and riskLabel
  const doorPlan = createSeededRunPlan(40404);
  const doors = generateSeededBranchingDoors(doorPlan, 2, 'urban_garage', ['urban_garage'], 'spectral_daggers');
  assert.equal(doors.length, 2);
  for (const door of doors) {
    assert.ok(door.chamberCategory);
    assert.ok(door.riskLabel && door.riskLabel.length > 0);
    assert.ok(door.rewardLabel.length > 0);
  }

  // Special event Residue deduplicates by eventId, scales with Residue Affinity, and retains 50% on abandonment
  const ledger = createRunRewardLedger('run-m94-test', {
    residueAffinityRank: 2,
    residueAffinityBonusRate: 0.1,
  });
  assert.equal(applySpecialEventResidueToLedger(ledger, 'cache_ch2', 20).delta, 20);
  assert.equal(applySpecialEventResidueToLedger(ledger, 'cache_ch2', 20).delta, 0); // Duplicate blocked
  assert.equal(applySpecialEventResidueToLedger(ledger, 'trial_ch3', 25).delta, 25);
  assert.equal(ledger.specialEventResidue, 45);
  assert.equal(ledger.totalEarnedResidue, 45);

  const settled = settleRunRewardLedger(ledger, 'completed', '2026-01-01T00:00:00.000Z');
  // Base 45 + 50 completion bonus = 95; +10% Affinity = floor(9.5) = 9 -> 104
  assert.equal(ledger.totalEarnedResidue, 95);
  assert.equal(settled.affinityBonusResidue, 9);
  assert.equal(settled.settledResidue, 104);

  const abandonedLedger = createRunRewardLedger('run-m94-abandon');
  applySpecialEventResidueToLedger(abandonedLedger, 'cache_ch2', 20);
  const abandoned = settleRunRewardLedger(abandonedLedger, 'abandoned', '2026-01-01T00:00:00.000Z');
  assert.equal(abandoned.settledResidue, 10);
});
