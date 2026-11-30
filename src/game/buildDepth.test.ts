import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_ARTIFACT_IDS,
  ARTIFACT_CATALOG,
  DEFAULT_ARTIFACT_ID,
  resolveArtifactEffectsForChamber,
} from './artifacts';
import { buildSpecialChamberEventView } from './anomalyEvents';
import {
  ALL_BOON_IDS,
  BOON_CATALOG,
  BOON_RARITY_CONFIG,
  LEGENDARY_BOON_IDS,
  SYNERGY_BOON_IDS,
  annotateBoonOfferForBuild,
  areLegendaryPrerequisitesMet,
  canLevelBoon,
  computeBoonModifiers,
  evaluateSynergyProgress,
  getBoonLevelMultiplier,
  getBoonRaritySpec,
  getCatalystUpgradePreview,
  normalizeBoonRarity,
  resolveEffectiveBuildStats,
  rollCatalystOffers,
  rollExpandedBoonOffers,
} from './boonCatalog';
import {
  NEUTRAL_PERMANENT_MODIFIERS,
  resolvePermanentModifiers,
} from './permanentUpgrades';
import {
  InMemoryProfileStorageAdapter,
  PLAYER_PROFILE_SCHEMA_VERSION,
  PlayerProfileService,
  createDefaultPlayerProfile,
} from './playerProfile';
import {
  applyCatalystUpgrade,
  applyChosenBoon,
  createInitialAnomalyRunState,
} from './rogueliteRun';
import { createSeededRunPlan, generateSeededBranchingDoors } from './runGenerator';
import type { ActiveBoon, BoonId, BoonOffer, WeaponId } from './types';
import {
  ALL_WEAPON_ASPECT_IDS,
  DEFAULT_ASPECT_BY_WEAPON,
  WEAPON_ASPECT_CATALOG,
  computeAspectCombatModifiers,
  getAspectsForWeapon,
} from './weaponAspects';
import { WEAPON_IDS, createRunLoadoutSnapshot } from './weapons';

function makeActiveBoon(
  id: BoonId,
  rarity: 'common' | 'rare' | 'epic' | 'legendary' = 'rare',
  level = 1
): ActiveBoon {
  const entry = BOON_CATALOG[id];
  return {
    id,
    name: entry.name,
    aspect: entry.aspect,
    family: entry.family,
    rarity,
    shortStat: entry.shortStatFor(rarity, level),
    accentHex: entry.isLegendary ? BOON_RARITY_CONFIG.legendary.colorHex : entry.accentHex,
    level,
    maxLevel: entry.maxLevel,
    levelable: entry.levelable,
    isSynergy: entry.isSynergy,
    isLegendary: entry.isLegendary,
  };
}

function makeOffer(
  id: BoonId,
  rarity: 'common' | 'rare' | 'epic' | 'legendary' = 'rare'
): BoonOffer {
  const entry = BOON_CATALOG[id];
  return {
    id,
    name: entry.name,
    aspect: entry.aspect,
    family: entry.family,
    rarity,
    slotLabel: entry.slotLabel,
    summary: entry.summaryFor(rarity, 1),
    detail: entry.detailFor(rarity, 1),
    accentHex: entry.accentHex,
    maxLevel: entry.maxLevel,
    levelable: entry.levelable,
    isSynergy: entry.isSynergy,
    isLegendary: entry.isLegendary,
  };
}

// ============================================================================
// 1. 4-TIER BOON RARITY & LEGENDARY PINNACLE GATING
// ============================================================================

test('Boon catalog has 52 functional Boons including 6 Legendary pinnacles and 4 canonical rarities', () => {
  assert.equal(ALL_BOON_IDS.length, 52);
  assert.equal(LEGENDARY_BOON_IDS.length, 6);
  assert.equal(SYNERGY_BOON_IDS.length, 6);

  assert.equal(normalizeBoonRarity('exceptional'), 'epic');
  assert.equal(normalizeBoonRarity('common'), 'common');
  assert.equal(normalizeBoonRarity('rare'), 'rare');
  assert.equal(normalizeBoonRarity('epic'), 'epic');
  assert.equal(normalizeBoonRarity('legendary'), 'legendary');

  const c = getBoonRaritySpec('common');
  const r = getBoonRaritySpec('rare');
  const e = getBoonRaritySpec('epic');
  const l = getBoonRaritySpec('legendary');
  assert.ok(c.effectMultiplier < r.effectMultiplier && r.effectMultiplier < e.effectMultiplier);
  assert.equal(l.tierRank, 4);
});

test('Legendary Boons are strictly gated behind family prerequisites and never offered prematurely', () => {
  const emptyBoons: ActiveBoon[] = [];
  for (const legId of LEGENDARY_BOON_IDS) {
    assert.equal(areLegendaryPrerequisitesMet(legId, emptyBoons), false);
  }

  // With zero Boons, rolling 40 drafts across seeds must never surface any Legendary
  for (let s = 1; s <= 40; s++) {
    const offers = rollExpandedBoonOffers({ seed: s * 997 }, emptyBoons, 4, {
      count: 3,
      weaponId: 'spectral_daggers',
    });
    for (const o of offers) {
      assert.equal(Boolean(o.isLegendary), false, `Unexpected Legendary ${o.id} offered with no prereqs`);
    }
  }

  // Once 2 Fracture Boons are owned, leg_fracture_executioner becomes eligible
  const twoFracture: ActiveBoon[] = [
    makeActiveBoon('phase_edge', 'rare', 1),
    makeActiveBoon('execution_protocol', 'common', 1),
  ];
  assert.equal(areLegendaryPrerequisitesMet('leg_fracture_executioner', twoFracture), true);
  assert.equal(areLegendaryPrerequisitesMet('leg_bastion_unbreakable', twoFracture), false);

  // Rolling with Fracture prerequisites satisfied surfaces leg_fracture_executioner with 'legendary' rarity
  let sawFractureLegendary = false;
  for (let s = 1; s <= 80; s++) {
    const offers = rollExpandedBoonOffers({ seed: s * 1337 }, twoFracture, 4, {
      count: 3,
      weaponId: 'spectral_daggers',
      preferredFamily: 'fracture',
    });
    const found = offers.find((o) => o.id === 'leg_fracture_executioner');
    if (found) {
      sawFractureLegendary = true;
      assert.equal(found.rarity, 'legendary');
      assert.equal(found.levelable, false);
      break;
    }
  }
  assert.equal(sawFractureLegendary, true);

  // Verify all 6 Pinnacle Legendaries wire into computeBoonModifiers
  const allLegendaries = LEGENDARY_BOON_IDS.map((id) => makeActiveBoon(id, 'legendary', 1));
  const legMods = computeBoonModifiers(allLegendaries);
  assert.ok(legMods.legendaryCritExecuteThreshold > 0);
  assert.equal(legMods.legendaryThirdDashRefund, true);
  assert.ok(legMods.legendaryEntropyEruptionDamage > 0);
  assert.ok(legMods.legendaryBarrierCooldownSec > 0);
  assert.ok(legMods.legendarySpecialImplosionVulnBonus > 0);
  assert.equal(legMods.legendaryMasterworkAscendant, true);
});

// ============================================================================
// 2. ANOMALY CATALYST LEVELING (DIMINISHING RETURNS & EXCLUSIONS)
// ============================================================================

test('Anomaly Catalyst leveling uses strictly monotonic diminishing returns and respects maxLevel caps', () => {
  const m1 = getBoonLevelMultiplier(1);
  const m2 = getBoonLevelMultiplier(2);
  const m3 = getBoonLevelMultiplier(3);
  const m4 = getBoonLevelMultiplier(4);
  const m5 = getBoonLevelMultiplier(5);

  assert.equal(m1, 1.0);
  assert.ok(m2 > m1 && m3 > m2 && m4 > m3 && m5 > m4);
  // Strictly diminishing marginal increments
  assert.ok(m2 - m1 > m3 - m2);
  assert.ok(m3 - m2 > m4 - m3);
  assert.ok(m4 - m3 > m5 - m4);

  const preview = getCatalystUpgradePreview(makeActiveBoon('phase_edge', 'rare', 1));
  assert.ok(preview);
  assert.equal(preview.currentLevel, 1);
  assert.equal(preview.nextLevel, 2);
  assert.notEqual(preview.currentSummary, preview.nextSummary);
});

test('Catalyst roller strictly excludes Synergies, Legendaries, and maxed-level Boons', () => {
  const levelable = makeActiveBoon('phase_edge', 'rare', 1);
  const maxed = makeActiveBoon('execution_protocol', 'common', BOON_CATALOG.execution_protocol.maxLevel);
  const synergy = makeActiveBoon('syn_shatterstorm', 'epic', 1);
  const legendary = makeActiveBoon('leg_fracture_executioner', 'legendary', 1);

  assert.equal(canLevelBoon(levelable), true);
  assert.equal(canLevelBoon(maxed), false);
  assert.equal(canLevelBoon(synergy), false);
  assert.equal(canLevelBoon(legendary), false);

  const offers = rollCatalystOffers({ seed: 42 }, [levelable, maxed, synergy, legendary], 3);
  assert.equal(offers.length, 1);
  assert.equal(offers[0].boonId, 'phase_edge');
  assert.equal(offers[0].currentLevel, 1);
  assert.equal(offers[0].nextLevel, 2);
});

test('applyCatalystUpgrade increments level, preserves rarity, and rejects unowned targets', () => {
  const run = createInitialAnomalyRunState(90901);
  applyChosenBoon(run, makeOffer('phase_edge', 'rare'));
  applyChosenBoon(run, makeOffer('execution_protocol', 'common'));

  const before = run.activeBoons.find((b) => b.id === 'phase_edge')!;
  assert.equal(before.level, 1);

  const res = applyCatalystUpgrade(run, 'phase_edge');
  assert.ok(res.upgraded);
  assert.equal(res.upgraded.level, 2);
  assert.equal(res.upgraded.rarity, 'rare', 'Catalyst leveling must preserve original Boon rarity');

  // Invalid / unowned Boon must fail safely
  const invalid = applyCatalystUpgrade(run, 'corrosive_rift');
  assert.equal(invalid.upgraded, null);
});

test('Anomaly Cache offers Catalyst upgrade when player holds levelable Boons, and Chamber 2+ doors can offer Anomaly Catalyst', () => {
  const eventWithCatalyst = buildSpecialChamberEventView('anomaly_cache', 2, 12345, [], true);
  assert.ok(eventWithCatalyst);
  assert.ok(eventWithCatalyst.options.some((o) => o.id === 'cache_catalyst'));

  const eventWithoutCatalyst = buildSpecialChamberEventView('anomaly_cache', 2, 12345, [], false);
  assert.ok(eventWithoutCatalyst);
  assert.equal(
    eventWithoutCatalyst.options.some((o) => o.id === 'cache_catalyst'),
    false
  );

  // Verify Anomaly Catalyst doors appear across Chamber 1->2..3->4 branching door seeds
  let sawCatalystDoor = false;
  for (let seed = 100; seed < 180 && !sawCatalystDoor; seed++) {
    const plan = createSeededRunPlan(seed);
    for (const ch of [1, 2, 3]) {
      const doors = generateSeededBranchingDoors(
        plan,
        ch,
        plan.openingChamber,
        [plan.openingChamber],
        'spectral_daggers'
      );
      if (doors.some((d) => d.rewardType === 'anomaly_catalyst')) {
        sawCatalystDoor = true;
        break;
      }
    }
  }
  assert.equal(sawCatalystDoor, true);
});

// ============================================================================
// 3. SYNERGY PROGRESS & BUILD-AWARE OFFER ANNOTATIONS
// ============================================================================

test('Synergy progress tracks 0/2 -> 1/2 -> eligible -> active and offer annotations tag synergy unlocks', () => {
  const none = evaluateSynergyProgress([]);
  const shatter0 = none.find((s) => s.synergyId === 'syn_shatterstorm')!;
  assert.equal(shatter0.ownedCount, 0);
  assert.equal(shatter0.isEligible, false);
  assert.equal(shatter0.isActive, false);

  const onePrereq = [makeActiveBoon('execution_protocol', 'common', 1)];
  const progress1 = evaluateSynergyProgress(onePrereq);
  const shatter1 = progress1.find((s) => s.synergyId === 'syn_shatterstorm')!;
  assert.equal(shatter1.ownedCount, 1);
  assert.equal(shatter1.isEligible, false);

  // Offering the second prerequisite should be annotated with 'unlocks_synergy'
  const tagsForSecondPrereq = annotateBoonOfferForBuild('dash_ambush', onePrereq, 'spectral_daggers');
  assert.ok(tagsForSecondPrereq.some((t) => t.kind === 'unlocks_synergy'));

  // Holding both prerequisites makes the Synergy eligible
  const bothPrereqs = [
    makeActiveBoon('execution_protocol', 'common', 1),
    makeActiveBoon('dash_ambush', 'rare', 1),
  ];
  const progress2 = evaluateSynergyProgress(bothPrereqs);
  const shatter2 = progress2.find((s) => s.synergyId === 'syn_shatterstorm')!;
  assert.equal(shatter2.ownedCount, 2);
  assert.equal(shatter2.isEligible, true);
  assert.equal(shatter2.isActive, false);

  const tagsForSynergy = annotateBoonOfferForBuild('syn_shatterstorm', bothPrereqs, 'spectral_daggers');
  assert.ok(tagsForSynergy.some((t) => t.kind === 'synergy_active'));

  // Acquiring the Synergy marks it active
  const withSynergy = [...bothPrereqs, makeActiveBoon('syn_shatterstorm', 'epic', 1)];
  const shatterActive = evaluateSynergyProgress(withSynergy).find(
    (s) => s.synergyId === 'syn_shatterstorm'
  )!;
  assert.equal(shatterActive.isActive, true);
});

// ============================================================================
// 4. WEAPON ASPECTS & ATOMIC TRANSACTIONS
// ============================================================================

test('All 7 weapons have Base + Alternate Aspects with distinct combat modifiers and atomic unlock/equip rules', () => {
  assert.equal(ALL_WEAPON_ASPECT_IDS.length, 14);
  for (const wId of WEAPON_IDS) {
    const aspects = getAspectsForWeapon(wId);
    assert.equal(aspects.length, 2, `${wId} must have exactly 2 Aspects`);
    assert.equal(aspects.filter((a) => a.isBaseAspect).length, 1);
    assert.equal(aspects.filter((a) => !a.isBaseAspect).length, 1);
  }

  // Alternate Aspects apply tangible mechanical transformations
  const eclipseMods = computeAspectCombatModifiers('spectral_daggers', 'aspect_daggers_eclipse');
  assert.equal(eclipseMods.blinkResetsFan, true);
  assert.ok(eclipseMods.bonusFanBlades > 0);
  const phantomBladeMods = computeAspectCombatModifiers('phase_blade', 'aspect_phase_phantom');
  assert.ok(phantomBladeMods.bonusFanBlades > 0);
  const tempestBowMods = computeAspectCombatModifiers('void_bow', 'aspect_bow_tempest');
  assert.ok(tempestBowMods.bonusFanBlades > 0);
  const supernovaStaffMods = computeAspectCombatModifiers('resonance_staff', 'aspect_staff_supernova');
  assert.ok(supernovaStaffMods.bonusFractureConsumeMult > 1);
  assert.ok(supernovaStaffMods.markDetonateHorizonRefund > 0);
  const overclockMods = computeAspectCombatModifiers('void_reapers', 'aspect_reapers_overclock');
  assert.ok(overclockMods.highHeatFireRateBonus > 0);
  assert.ok(overclockMods.crossfireHeatVent > 0);

  // Atomic profile transaction tests
  const storage = new InMemoryProfileStorageAdapter();
  const profile = createDefaultPlayerProfile();
  profile.anomalyResidue = 150;
  profile.lifetimeAnomalyResidue = 150;
  storage.saveRaw(JSON.stringify(profile));
  const svc = new PlayerProfileService({ storage });

  // Cannot unlock Aspect for a locked weapon
  const lockedWeaponAttempt = svc.unlockWeaponAspect('aspect_gravebreaker_cataclysm');
  assert.equal(lockedWeaponAttempt.ok, false);
  assert.equal(lockedWeaponAttempt.errorCode, 'weapon_locked');

  // Unlock Spectral Daggers alternate Aspect
  const cost = WEAPON_ASPECT_CATALOG.aspect_daggers_eclipse.unlockCostResidue;
  const unlockRes = svc.unlockWeaponAspect('aspect_daggers_eclipse');
  assert.equal(unlockRes.ok, true);
  assert.equal(unlockRes.costPaid, cost);
  assert.equal(svc.getProfile().anomalyResidue, 150 - cost);
  assert.ok(svc.getProfile().unlockedAspects.includes('aspect_daggers_eclipse'));

  // Select Aspect
  const selRes = svc.selectWeaponAspect('spectral_daggers', 'aspect_daggers_eclipse');
  assert.equal(selRes.ok, true);
  assert.equal(svc.getProfile().selectedAspectsByWeapon.spectral_daggers, 'aspect_daggers_eclipse');

  // Cannot swap Aspect during an active official run
  svc.beginRun('anomaly_run');
  const duringRun = svc.selectWeaponAspect('spectral_daggers', 'aspect_daggers_phantom');
  assert.equal(duringRun.ok, false);
  assert.equal(duringRun.errorCode, 'active_run_in_progress');
});

// ============================================================================
// 5. ANOMALY ARTIFACTS & CHAMBER-SCOPED EFFECTS
// ============================================================================

test('All 6 Anomaly Artifacts support atomic unlock/equip, chamber-scoped expiry, and immutable loadout snapshot', () => {
  assert.equal(ALL_ARTIFACT_IDS.length, 6);
  assert.equal(ARTIFACT_CATALOG[DEFAULT_ARTIFACT_ID].isStarter, true);

  // Chamber-scoped expiry: Gilded Shard rarity boost active Chambers 1–3, expires Chamber 4+
  const gildedCh2 = resolveArtifactEffectsForChamber('artifact_gilded_shard', 2);
  const gildedCh4 = resolveArtifactEffectsForChamber('artifact_gilded_shard', 4);
  assert.ok(gildedCh2.rarityBoost > 0);
  assert.equal(gildedCh4.rarityBoost, 0);

  // Fracture Prism guarantees Fracture in Chamber 1 only
  const prismCh1 = resolveArtifactEffectsForChamber('artifact_fracture_prism', 1);
  const prismCh2 = resolveArtifactEffectsForChamber('artifact_fracture_prism', 2);
  assert.equal(prismCh1.guaranteedFamilyForChamber, 'fracture');
  assert.equal(prismCh2.guaranteedFamilyForChamber, null);

  // Basalt Aegis grants +25 Max HP & chamber first-hit shield
  const aegisCh1 = resolveArtifactEffectsForChamber('artifact_bastion_seal', 1);
  assert.equal(aegisCh1.bonusMaxHp, 25);
  assert.equal(aegisCh1.chamberFirstHitShield, true);

  // Unlock & equip flow
  const storage = new InMemoryProfileStorageAdapter();
  const seedProfile = createDefaultPlayerProfile();
  seedProfile.anomalyResidue = 200;
  storage.saveRaw(JSON.stringify(seedProfile));
  const svc = new PlayerProfileService({ storage });

  const unlock = svc.unlockArtifact('artifact_bastion_seal');
  assert.equal(unlock.ok, true);
  const equip = svc.selectArtifact('artifact_bastion_seal');
  assert.equal(equip.ok, true);
  assert.equal(svc.getProfile().selectedArtifact, 'artifact_bastion_seal');

  // Unequip works cleanly
  const unequip = svc.selectArtifact(null);
  assert.equal(unequip.ok, true);
  assert.equal(svc.getProfile().selectedArtifact, null);

  // Immutable RunLoadoutSnapshot freezes Weapon + Aspect + Artifact
  const snap = createRunLoadoutSnapshot(
    'spectral_daggers',
    'aspect_daggers_eclipse',
    'artifact_bastion_seal'
  );
  assert.equal(snap.weaponId, 'spectral_daggers');
  assert.equal(snap.aspectId, 'aspect_daggers_eclipse');
  assert.equal(snap.artifactId, 'artifact_bastion_seal');
  assert.equal(Object.isFrozen(snap), true);
});

// ============================================================================
// 6. SINGLE-SOURCE-OF-TRUTH RESOLVED BUILD STATS
// ============================================================================

test('resolveEffectiveBuildStats accurately combines Permanent Upgrades, Aspect, Artifact, Boons, and Corruptions', () => {
  const baseStats = resolveEffectiveBuildStats({
    weaponId: 'spectral_daggers',
    aspectId: DEFAULT_ASPECT_BY_WEAPON.spectral_daggers,
    artifactId: null,
    chamberNumber: 1,
    permanentMods: NEUTRAL_PERMANENT_MODIFIERS,
    boonMods: computeBoonModifiers([]),
    activeCorruptions: [],
  });

  const boostedBoons = [
    makeActiveBoon('phase_edge', 'epic', 2),
    makeActiveBoon('execution_protocol', 'rare', 1),
    makeActiveBoon('obsidian_ward', 'rare', 1),
  ];
  const boostedPerm = resolvePermanentModifiers({
    ...createDefaultPlayerProfile().permanentUpgrades,
    vitality_vessel: 2,
    keen_edge: 2,
  });

  const boostedStats = resolveEffectiveBuildStats({
    weaponId: 'spectral_daggers',
    aspectId: 'aspect_daggers_eclipse',
    artifactId: 'artifact_bastion_seal',
    chamberNumber: 1,
    permanentMods: boostedPerm,
    boonMods: computeBoonModifiers(boostedBoons),
    activeCorruptions: [],
  });

  assert.ok(boostedStats.maxHp > baseStats.maxHp);
  assert.ok(boostedStats.weaponDamageBonusPct > baseStats.weaponDamageBonusPct);
  assert.ok(boostedStats.critChancePct > baseStats.critChancePct);
  assert.ok(boostedStats.damageMitigationPct > baseStats.damageMitigationPct);
});

// ============================================================================
// 7. SAVE MIGRATION v2 -> v3 & SANITIZATION
// ============================================================================

test('PlayerProfileService migrates legacy v2 saves to v3 while preserving all progress and sanitizing v3 fields', () => {
  const legacyV2 = {
    schemaVersion: 2,
    profileId: 'legacy-player-404',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    anomalyResidue: 340,
    lifetimeAnomalyResidue: 780,
    runsStarted: 9,
    runsCompleted: 2,
    runsFailed: 7,
    runsAbandoned: 0,
    totalChambersCleared: 28,
    totalEnemiesDefeated: 165,
    totalBossesDefeated: 2,
    highestChamberReached: 5,
    bestCompletionTimeSec: 215,
    totalRunPlaytimeSec: 1840,
    unlockedWeapons: ['spectral_daggers', 'gravebreaker'],
    selectedWeapon: 'gravebreaker',
    permanentUpgrades: {
      vitality_vessel: 3,
      keen_edge: 2,
      phase_capacitor: 1,
      defiance_anchor: 1,
      residue_siphon: 0,
    },
    discoveredBoons: ['phase_edge', 'syn_shatterstorm'],
    discoveredEnemyTypes: ['hollow', 'warden'],
    activeRun: null,
  };

  const storage = new InMemoryProfileStorageAdapter();
  storage.saveRaw(JSON.stringify(legacyV2));

  const svc = new PlayerProfileService({ storage });
  const migrated = svc.getProfile();

  assert.equal(migrated.schemaVersion, PLAYER_PROFILE_SCHEMA_VERSION);
  assert.equal(migrated.profileId, 'legacy-player-404');
  assert.equal(migrated.anomalyResidue, 340);
  assert.equal(migrated.lifetimeAnomalyResidue, 780);
  assert.equal(migrated.selectedWeapon, 'gravebreaker');
  assert.equal(migrated.permanentUpgrades.vitality_vessel, 3);
  assert.ok(migrated.discoveredBoons.includes('phase_edge'));
  // v3 defaults initialized cleanly
  assert.equal(migrated.selectedAspectsByWeapon.gravebreaker, DEFAULT_ASPECT_BY_WEAPON.gravebreaker);
  assert.equal(migrated.selectedArtifact, DEFAULT_ARTIFACT_ID);
  assert.ok(migrated.unlockedArtifacts.includes(DEFAULT_ARTIFACT_ID));
  assert.ok(migrated.discoveredSynergies.includes('syn_shatterstorm'));

  // Also test corrupted v3 fields sanitize cleanly without crashing
  const corruptedV3 = {
    ...migrated,
    selectedAspectsByWeapon: {
      spectral_daggers: 'aspect_nonexistent_bad',
      gravebreaker: 'aspect_daggers_eclipse', // wrong weapon!
    },
    selectedArtifact: 'artifact_invalid',
    unlockedAspects: ['bogus_aspect'],
    unlockedArtifacts: ['bogus_artifact'],
  };
  storage.saveRaw(JSON.stringify(corruptedV3));
  const sanitized = new PlayerProfileService({ storage }).getProfile();
  for (const wId of WEAPON_IDS as readonly WeaponId[]) {
    assert.equal(sanitized.selectedAspectsByWeapon[wId], DEFAULT_ASPECT_BY_WEAPON[wId]);
  }
  assert.equal(sanitized.selectedArtifact, DEFAULT_ARTIFACT_ID);
  assert.ok(sanitized.unlockedArtifacts.includes(DEFAULT_ARTIFACT_ID));
});
