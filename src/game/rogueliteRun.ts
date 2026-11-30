/**
 * Pure Third-Person Urban Roguelite Run Director, Boon Drafting Integration,
 * Seeded Chamber Progression, Special Chambers, and Branching Exit Doors.
 * Decoupled from Three.js so every roguelite rule is deterministically unit-tested.
 */

import {
  ALL_BOON_IDS,
  ASPECT_HEX,
  BOON_CATALOG,
  BOON_FAMILY_META,
  BOON_RARITY_CONFIG,
  LEGENDARY_BOON_IDS,
  MAX_BOON_TRIGGER_RECURSION_DEPTH,
  SYNERGY_BOON_IDS,
  areLegendaryPrerequisitesMet,
  areSynergyPrerequisitesMet,
  canLevelBoon,
  computeBoonModifiers,
  evaluateSynergyProgress,
  formatBoonRarityLabel,
  getBoonRaritySpec,
  getCompatibleBoonIds,
  isBoonCompatibleWithWeapon,
  normalizeBoonRarity,
  resolveEffectiveBuildStats,
  rollCatalystOffers,
  rollExpandedBoonOffers,
  type BoonCatalogEntry,
  type BoonModifiers,
  type BoonWeaponCompatibility,
} from './boonCatalog';
import { ALL_URBAN_CHAMBER_IDS, CHAMBER_CATALOG } from './chamberCatalog';
import {
  createSeededRunPlan,
  generateSeededBranchingDoors,
  generateSeededChamberBlueprint,
  normalizeRunSeed,
  type SeededRunPlan,
} from './runGenerator';
import type {
  ActiveBoon,
  ActiveChamberEventView,
  ActiveCorruptionModifier,
  ArtifactId,
  BoonAspect,
  BoonId,
  BoonOffer,
  CatalystOffer,
  ChamberDoorOption,
  ChamberRewardType,
  EnemyVariant,
  SpecialChamberCategory,
  UrbanSceneId,
  WeaponId,
} from './types';
import { DEFAULT_WEAPON_ID } from './weapons';

export {
  ALL_BOON_IDS,
  ASPECT_HEX,
  BOON_CATALOG,
  BOON_FAMILY_META,
  BOON_RARITY_CONFIG,
  LEGENDARY_BOON_IDS,
  MAX_BOON_TRIGGER_RECURSION_DEPTH,
  SYNERGY_BOON_IDS,
  areLegendaryPrerequisitesMet,
  areSynergyPrerequisitesMet,
  canLevelBoon,
  computeBoonModifiers,
  evaluateSynergyProgress,
  formatBoonRarityLabel,
  getBoonRaritySpec,
  getCompatibleBoonIds,
  isBoonCompatibleWithWeapon,
  normalizeBoonRarity,
  resolveEffectiveBuildStats,
  rollCatalystOffers,
  type BoonCatalogEntry,
  type BoonModifiers,
  type BoonWeaponCompatibility,
};

export const ANOMALY_RUN_TOTAL_CHAMBERS = 5;

export interface ChamberWaveSpawn {
  variant: EnemyVariant;
  x: number;
  z: number;
  yaw: number;
  strafeDir: number;
  initialCooldown: number;
}

export interface ChamberBlueprint {
  chamberNumber: number;
  sceneId: UrbanSceneId;
  sceneName: string;
  sectorTag: string;
  subtitle: string;
  category: SpecialChamberCategory;
  isBossChamber: boolean;
  waves: ChamberWaveSpawn[][];
}

export interface UrbanSceneMeta {
  id: UrbanSceneId;
  name: string;
  sectorCode: string;
  subtitle: string;
  doorPositions: {
    left: { x: number; y: number; z: number };
    right: { x: number; y: number; z: number };
  };
}

export const URBAN_SCENE_META: Record<UrbanSceneId, UrbanSceneMeta> = Object.fromEntries(
  ALL_URBAN_CHAMBER_IDS.map((id) => {
    const entry = CHAMBER_CATALOG[id];
    return [
      id,
      {
        id,
        name: entry.name,
        sectorCode: entry.sectorCode,
        subtitle: entry.subtitle,
        doorPositions: {
          left: { ...entry.doorPositions.left },
          right: { ...entry.doorPositions.right },
        },
      },
    ];
  })
) as Record<UrbanSceneId, UrbanSceneMeta>;

export interface AnomalyRunState {
  active: boolean;
  chamberNumber: number;
  chamberTotal: number;
  currentScene: UrbanSceneId;
  currentCategory: SpecialChamberCategory;
  subWaveIndex: number;
  subWaveTotal: number;
  chamberCleared: boolean;
  boonDraftCompleted: boolean;
  pendingRewardType: ChamberRewardType;
  shards: number;
  phaseDefiances: number;
  maxPhaseDefiances: number;
  activeBoons: ActiveBoon[];
  boonOffers: BoonOffer[];
  catalystOffers: CatalystOffer[];
  doorOptions: ChamberDoorOption[];
  seed: number;
  /** Original normalized run seed displayed on HUD & Run Results */
  runSeed: number;
  runPlan: SeededRunPlan;
  visitedScenes: UrbanSceneId[];
  /** M9.4 Temporary run-only corruption modifiers (wiped on run end / hub return) */
  activeCorruptions: ActiveCorruptionModifier[];
  activeEvent: ActiveChamberEventView | null;
  resolvedEventChambers: number[];
  trialActive: boolean;
}

export function createInitialAnomalyRunState(seedInput?: number): AnomalyRunState {
  const runSeed = normalizeRunSeed(seedInput ?? 4041);
  const runPlan = createSeededRunPlan(runSeed);
  return {
    active: true,
    chamberNumber: 1,
    chamberTotal: ANOMALY_RUN_TOTAL_CHAMBERS,
    currentScene: runPlan.openingChamber,
    currentCategory: 'combat',
    subWaveIndex: 1,
    subWaveTotal: 1,
    chamberCleared: false,
    boonDraftCompleted: false,
    pendingRewardType: 'boon_spectral',
    shards: 0,
    phaseDefiances: 1,
    maxPhaseDefiances: 1,
    activeBoons: [],
    boonOffers: [],
    catalystOffers: [],
    doorOptions: [],
    seed: runSeed,
    runSeed,
    runPlan,
    visitedScenes: [runPlan.openingChamber],
    activeCorruptions: [],
    activeEvent: null,
    resolvedEventChambers: [],
    trialActive: false,
  };
}

export function rollBoonOffers(
  run: AnomalyRunState,
  preferredAspect?: BoonAspect,
  count = 3,
  weaponId: WeaponId = DEFAULT_WEAPON_ID,
  guaranteedMinRarity?: 'rare' | 'epic' | 'exceptional',
  rarityBoost = 0,
  artifactId?: ArtifactId | null
): BoonOffer[] {
  return rollExpandedBoonOffers(run, run.activeBoons, run.chamberNumber, {
    preferredAspect,
    count,
    weaponId,
    artifactId,
    guaranteedMinRarity,
    rarityBoost,
  });
}

export function rollAnomalyCatalystOffers(
  run: AnomalyRunState,
  count = 3
): CatalystOffer[] {
  return rollCatalystOffers(run, run.activeBoons, count);
}

export function applyChosenBoon(
  run: AnomalyRunState,
  offer: BoonOffer,
  weaponId: WeaponId = DEFAULT_WEAPON_ID
): {
  added: ActiveBoon;
  maxHpDelta: number;
  instantHeal: number;
  newlyEligibleSynergies: BoonId[];
} {
  const entry = BOON_CATALOG[offer.id];
  const prevEligible = new Set(
    evaluateSynergyProgress(run.activeBoons, weaponId)
      .filter((s) => s.isEligible)
      .map((s) => s.synergyId)
  );
  const existing = run.activeBoons.find((b) => b.id === offer.id);
  const prevMods = computeBoonModifiers(run.activeBoons);
  let activeEntry: ActiveBoon;
  if (existing) {
    existing.level = Math.min(entry.maxLevel, existing.level + 1);
    existing.rarity = offer.rarity;
    existing.maxLevel = entry.maxLevel;
    existing.levelable = entry.levelable;
    existing.shortStat = entry.shortStatFor(offer.rarity, existing.level);
    activeEntry = existing;
  } else {
    activeEntry = {
      id: offer.id,
      name: offer.name,
      aspect: offer.aspect,
      family: entry.family,
      rarity: offer.rarity,
      level: 1,
      maxLevel: entry.maxLevel,
      levelable: entry.levelable,
      accentHex: offer.accentHex,
      shortStat: entry.shortStatFor(offer.rarity, 1),
      isSynergy: entry.isSynergy,
      isLegendary: entry.isLegendary,
    };
    run.activeBoons.push(activeEntry);
  }
  const nextMods = computeBoonModifiers(run.activeBoons);
  const maxHpDelta = Math.max(0, nextMods.maxHpBonus - prevMods.maxHpBonus);
  const instantHeal = offer.id === 'aegis_pulse' ? maxHpDelta : 0;

  const newlyEligibleSynergies = evaluateSynergyProgress(run.activeBoons, weaponId)
    .filter((s) => s.isEligible && !prevEligible.has(s.synergyId))
    .map((s) => s.synergyId);

  run.boonOffers = [];
  run.catalystOffers = [];
  run.boonDraftCompleted = true;
  return { added: activeEntry, maxHpDelta, instantHeal, newlyEligibleSynergies };
}

/**
 * Applies an Anomaly Catalyst upgrade to an eligible acquired Boon.
 * Enforces levelable & maxLevel bounds and recalculates Max HP deltas cleanly.
 */
export function applyCatalystUpgrade(
  run: AnomalyRunState,
  boonId: BoonId
): {
  upgraded: ActiveBoon | null;
  prevLevel: number;
  nextLevel: number;
  maxHpDelta: number;
  instantHeal: number;
} {
  const existing = run.activeBoons.find((b) => b.id === boonId);
  if (!existing || !canLevelBoon(existing)) {
    return { upgraded: null, prevLevel: 0, nextLevel: 0, maxHpDelta: 0, instantHeal: 0 };
  }
  const entry = BOON_CATALOG[boonId];
  const prevMods = computeBoonModifiers(run.activeBoons);
  const prevLevel = existing.level;
  existing.level = Math.min(entry.maxLevel, existing.level + 1);
  existing.maxLevel = entry.maxLevel;
  existing.levelable = entry.levelable;
  existing.shortStat = entry.shortStatFor(existing.rarity, existing.level);

  const nextMods = computeBoonModifiers(run.activeBoons);
  const maxHpDelta = Math.max(0, nextMods.maxHpBonus - prevMods.maxHpBonus);
  const instantHeal = boonId === 'aegis_pulse' ? maxHpDelta : 0;

  run.catalystOffers = [];
  run.boonOffers = [];
  run.boonDraftCompleted = true;

  return {
    upgraded: existing,
    prevLevel,
    nextLevel: existing.level,
    maxHpDelta,
    instantHeal,
  };
}

export function getSceneForChamber(chamberNumber: number): UrbanSceneId {
  if (chamberNumber <= 2) return 'urban_garage';
  if (chamberNumber <= 4) return 'urban_subway';
  return 'urban_rooftop';
}

export function getChamberBlueprint(
  chamberNumber: number,
  sceneOverride?: UrbanSceneId,
  options?: {
    seed?: number;
    category?: SpecialChamberCategory;
    runPlan?: SeededRunPlan;
  }
): ChamberBlueprint {
  if (!options && !sceneOverride) {
    if (chamberNumber <= 2) {
      return {
        chamberNumber,
        sceneId: 'urban_garage',
        sceneName: URBAN_SCENE_META.urban_garage.name,
        sectorTag: URBAN_SCENE_META.urban_garage.sectorCode,
        subtitle: URBAN_SCENE_META.urban_garage.subtitle,
        isBossChamber: false,
        category: 'combat',
        waves: [
          [
            { variant: 'hollow', x: -3.2, z: -2.0, yaw: 0, strafeDir: 1, initialCooldown: 0.7 },
            { variant: 'hollow', x: 3.2, z: -2.0, yaw: 0, strafeDir: -1, initialCooldown: 1.0 },
          ],
          [
            { variant: 'warden', x: 0, z: -5.2, yaw: 0, strafeDir: 1, initialCooldown: 1.1 },
            { variant: 'hollow', x: -4.4, z: -3.8, yaw: 0, strafeDir: -1, initialCooldown: 0.8 },
          ],
        ],
      };
    }
    if (chamberNumber <= 4) {
      return {
        chamberNumber,
        sceneId: 'urban_subway',
        sceneName: URBAN_SCENE_META.urban_subway.name,
        sectorTag: URBAN_SCENE_META.urban_subway.sectorCode,
        subtitle: URBAN_SCENE_META.urban_subway.subtitle,
        isBossChamber: false,
        category: 'combat',
        waves: [
          [
            { variant: 'hollow', x: -4.2, z: -2.5, yaw: 0, strafeDir: 1, initialCooldown: 0.7 },
            { variant: 'fractured', x: 4.0, z: -4.2, yaw: 0, strafeDir: -1, initialCooldown: 1.0 },
          ],
          [
            { variant: 'warden', x: -2.0, z: -5.0, yaw: 0, strafeDir: 1, initialCooldown: 1.0 },
            { variant: 'fractured', x: 2.8, z: -5.4, yaw: 0, strafeDir: -1, initialCooldown: 1.2 },
          ],
        ],
      };
    }
    return {
      chamberNumber: ANOMALY_RUN_TOTAL_CHAMBERS,
      sceneId: 'urban_rooftop',
      sceneName: URBAN_SCENE_META.urban_rooftop.name,
      sectorTag: URBAN_SCENE_META.urban_rooftop.sectorCode,
      subtitle: URBAN_SCENE_META.urban_rooftop.subtitle,
      isBossChamber: true,
      category: 'boss',
      waves: [
        [{ variant: 'fractured_boss', x: 0, z: -6.0, yaw: 0, strafeDir: 1, initialCooldown: 1.2 }],
      ],
    };
  }

  const sceneId =
    sceneOverride ??
    (options?.runPlan && chamberNumber === ANOMALY_RUN_TOTAL_CHAMBERS
      ? options.runPlan.finalBossScene
      : getSceneForChamber(chamberNumber));
  const category =
    options?.category ?? (chamberNumber >= ANOMALY_RUN_TOTAL_CHAMBERS ? 'boss' : 'combat');
  const seed = options?.seed ?? options?.runPlan?.seed ?? 4041;

  const generated = generateSeededChamberBlueprint(
    seed,
    chamberNumber,
    sceneId,
    category,
    chamberNumber >= ANOMALY_RUN_TOTAL_CHAMBERS ? options?.runPlan?.finalBossVariant : undefined
  );

  return {
    chamberNumber: generated.chamberNumber,
    sceneId: generated.sceneId,
    sceneName: generated.sceneName,
    sectorTag: generated.sectorTag,
    subtitle: generated.subtitle,
    category: generated.category,
    isBossChamber: generated.isBossChamber,
    waves: generated.waves,
  };
}

export function generateChamberDoors(
  run: AnomalyRunState,
  weaponId: WeaponId = DEFAULT_WEAPON_ID
): ChamberDoorOption[] {
  if (run.chamberNumber >= run.chamberTotal) {
    return [];
  }
  return generateSeededBranchingDoors(
    run.runPlan,
    run.chamberNumber,
    run.currentScene,
    run.visitedScenes,
    weaponId
  );
}

export function aspectForRewardType(reward: ChamberRewardType): BoonAspect | undefined {
  if (reward === 'boon_spectral') return 'spectral';
  if (reward === 'boon_overdrive' || reward === 'boss' || reward === 'fracture_trial' || reward === 'elite_hunt') {
    return 'overdrive';
  }
  if (reward === 'boon_void' || reward === 'corrupted_shrine') return 'void';
  return undefined;
}

export function tryTriggerPhaseDefiance(
  run: AnomalyRunState,
  maxHp: number,
  bonusRestoreRatio = 0
): { triggered: boolean; restoredHp: number; restoreRatio: number } {
  if (!run.active || run.phaseDefiances <= 0) {
    return { triggered: false, restoredHp: 0, restoreRatio: 0 };
  }
  run.phaseDefiances -= 1;
  const safeBonus =
    typeof bonusRestoreRatio === 'number' && Number.isFinite(bonusRestoreRatio)
      ? Math.min(0.15, Math.max(0, bonusRestoreRatio))
      : 0;
  const restoreRatio = Math.round((0.45 + safeBonus) * 10000) / 10000;
  return {
    triggered: true,
    restoredHp: Math.min(maxHp, Math.max(25, Math.round(maxHp * restoreRatio))),
    restoreRatio,
  };
}
