/**
 * SHADOWSTEP — M9.1 + M9.2 + M9.4 Deterministic Seeded Run Generator & Encounter Director.
 *
 * Pure, deterministic Mulberry32 PRNG architecture:
 * - Generates a complete 5-chamber branching Anomaly Run from an integer run seed
 * - Uses authored modular chamber templates (9 urban arenas) without consecutive repeats
 * - Configurable Encounter Director budgets across Standard, Mixed, Elite, Reinforcement, & Boss encounters
 * - Supports all 3 final bosses (Fractured Prime, The Architect, The Devourer)
 * - Embeds meaningful branching exits with explicit chamber category, risk level, & rewards
 * - Pure run-graph validator used across 1,000+ deterministic seeds in unit tests
 */

import {
  ALL_URBAN_CHAMBER_IDS,
  BOSS_ELIGIBLE_CHAMBER_IDS,
  CHAMBER_CATALOG,
  getChamberCatalogEntry,
} from './chamberCatalog';
import {
  ENEMY_ECOSYSTEM_SPECS,
  FINAL_BOSS_CATALOG,
  isWaveCompositionFair,
  type FinalBossVariant,
} from './enemyEcosystem';
import type {
  ChamberDoorOption,
  ChamberRewardType,
  EnemyVariant,
  RiskLevel,
  SpecialChamberCategory,
  UrbanSceneId,
  WeaponId,
} from './types';

export const SEEDED_RUN_TOTAL_CHAMBERS = 5;

export interface GeneratedWaveSpawn {
  variant: EnemyVariant;
  x: number;
  z: number;
  yaw: number;
  strafeDir: number;
  initialCooldown: number;
}

export interface GeneratedEncounterBlueprint {
  chamberNumber: number;
  sceneId: UrbanSceneId;
  sceneName: string;
  sectorTag: string;
  subtitle: string;
  category: SpecialChamberCategory;
  riskLevel: RiskLevel;
  isBossChamber: boolean;
  bossVariant: FinalBossVariant | null;
  encounterBudget: number;
  waves: GeneratedWaveSpawn[][];
}

export interface EncounterBudgetConfig {
  readonly baseBudgetByChamber: readonly [number, number, number, number, number];
  readonly eliteHuntBudgetBonus: number;
  readonly fractureTrialBudgetBonus: number;
  readonly maxWavesByChamber: readonly [number, number, number, number, number];
}

export const ENCOUNTER_DIRECTOR_CONFIG: EncounterBudgetConfig = Object.freeze({
  baseBudgetByChamber: [6, 9, 12, 15, 26] as const,
  eliteHuntBudgetBonus: 4,
  fractureTrialBudgetBonus: 5,
  maxWavesByChamber: [1, 2, 2, 2, 1] as const,
});

/** Deterministic 32-bit Mulberry32 PRNG */
export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalizeRunSeed(seed?: number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    const clean = Math.abs(Math.floor(seed)) % 999999;
    return clean === 0 ? 404101 : clean;
  }
  return Math.floor(100000 + Math.random() * 899999);
}

export function selectBossForSeed(seed: number): FinalBossVariant {
  const rng = createSeededRng(seed ^ 0x51a7b3);
  const idx = Math.floor(rng() * FINAL_BOSS_CATALOG.length);
  return FINAL_BOSS_CATALOG[idx].variant;
}

export interface SeededRunPlan {
  readonly seed: number;
  readonly totalChambers: number;
  readonly openingChamber: UrbanSceneId;
  readonly finalBossVariant: FinalBossVariant;
  readonly finalBossScene: UrbanSceneId;
  readonly chamberCategorySchedule: Readonly<Record<number, readonly [SpecialChamberCategory, SpecialChamberCategory]>>;
}

/**
 * Deterministically plans a complete seeded run's opening chamber, boss assignment,
 * and branching route category slots so every path is distinct and completable.
 */
export function createSeededRunPlan(seedInput?: number): SeededRunPlan {
  const seed = normalizeRunSeed(seedInput);
  const rng = createSeededRng(seed);

  // Opening chamber drawn from tier-1 eligible urban arenas
  const openingPool = ALL_URBAN_CHAMBER_IDS.filter(
    (id) => CHAMBER_CATALOG[id].minDifficultyTier === 1 && !CHAMBER_CATALOG[id].bossEligible
  );
  const openingChamber = openingPool[Math.floor(rng() * openingPool.length)] ?? 'urban_garage';

  const finalBossVariant = selectBossForSeed(seed);
  const bossMeta =
    FINAL_BOSS_CATALOG.find((b) => b.variant === finalBossVariant) ?? FINAL_BOSS_CATALOG[0];
  const bossScenePool =
    bossMeta.preferredChambers.length > 0 ? bossMeta.preferredChambers : BOSS_ELIGIBLE_CHAMBER_IDS;
  const finalBossScene =
    bossScenePool[Math.floor(rng() * bossScenePool.length)] ?? 'urban_rooftop';

  // Ensure every run offers genuine route diversity (special chambers + combat + elites)
  const midSpecials: SpecialChamberCategory[] = [
    'anomaly_cache',
    'corrupted_shrine',
    'fracture_trial',
    'elite_hunt',
  ];
  const pickSpecial = (exclude?: SpecialChamberCategory): SpecialChamberCategory => {
    const filtered = midSpecials.filter((c) => c !== exclude);
    return filtered[Math.floor(rng() * filtered.length)] ?? 'elite_hunt';
  };

  const c2Alt = pickSpecial();
  const c3Alt = pickSpecial(c2Alt);
  const c4Left: SpecialChamberCategory = rng() < 0.55 ? 'sanctuary' : 'anomaly_cache';
  const c4Right: SpecialChamberCategory = rng() < 0.5 ? 'elite_hunt' : 'corrupted_shrine';

  return {
    seed,
    totalChambers: SEEDED_RUN_TOTAL_CHAMBERS,
    openingChamber,
    finalBossVariant,
    finalBossScene,
    chamberCategorySchedule: {
      2: ['combat', c2Alt],
      3: ['elite_hunt', c3Alt === 'elite_hunt' ? 'corrupted_shrine' : c3Alt],
      4: [c4Left, c4Right],
      5: ['boss', 'boss'],
    },
  };
}

const STANDARD_POOL_BY_CHAMBER: Record<number, readonly EnemyVariant[]> = {
  1: ['hollow', 'revenant', 'whisper'],
  2: ['hollow', 'revenant', 'whisper', 'bulwark', 'conduit', 'fractured'],
  3: ['revenant', 'whisper', 'bulwark', 'conduit', 'warden', 'fractured', 'hollow'],
  4: ['revenant', 'whisper', 'bulwark', 'conduit', 'warden', 'fractured'],
};

function buildBudgetedWave(
  chamberNumber: number,
  budget: number,
  rng: () => number,
  requireElite: boolean,
  spawnPoints: ReadonlyArray<Readonly<{ x: number; z: number }>>
): GeneratedWaveSpawn[] {
  const pool = STANDARD_POOL_BY_CHAMBER[Math.min(4, Math.max(1, chamberNumber))] ?? STANDARD_POOL_BY_CHAMBER[1];
  const chosen: EnemyVariant[] = [];
  let remaining = Math.max(4, budget);

  if (requireElite) {
    const elites = pool.filter((v) => ENEMY_ECOSYSTEM_SPECS[v].isElite);
    const elitePick = elites[Math.floor(rng() * elites.length)] ?? 'warden';
    chosen.push(elitePick);
    remaining -= ENEMY_ECOSYSTEM_SPECS[elitePick].budgetCost;
  }

  let guard = 0;
  while (remaining >= 2 && chosen.length < Math.min(5, spawnPoints.length) && guard < 24) {
    guard += 1;
    const candidates = pool.filter((v) => {
      const spec = ENEMY_ECOSYSTEM_SPECS[v];
      if (spec.budgetCost > remaining) return false;
      const count = chosen.filter((c) => c === v).length;
      if (count >= spec.maxPerWave) return false;
      // Never pick Conduit as first unit with tiny budget left
      if (v === 'conduit' && chosen.length === 0 && remaining - spec.budgetCost < 2) return false;
      return true;
    });
    if (candidates.length === 0) break;
    const pick = candidates[Math.floor(rng() * candidates.length)];
    chosen.push(pick);
    remaining -= ENEMY_ECOSYSTEM_SPECS[pick].budgetCost;
  }

  if (!isWaveCompositionFair(chosen)) {
    chosen.length = 0;
    chosen.push('hollow', 'revenant');
  }

  return chosen.map((variant, idx) => {
    const sp = spawnPoints[idx % spawnPoints.length];
    return {
      variant,
      x: sp.x,
      z: sp.z,
      yaw: Math.PI,
      strafeDir: idx % 2 === 0 ? 1 : -1,
      initialCooldown: 0.35 + idx * 0.28,
    };
  });
}

/**
 * Generates a deterministic combat or special chamber encounter blueprint for a given
 * seed, chamber number, scene, and category.
 */
export function generateSeededChamberBlueprint(
  seed: number,
  chamberNumber: number,
  sceneId: UrbanSceneId,
  category: SpecialChamberCategory = chamberNumber >= SEEDED_RUN_TOTAL_CHAMBERS ? 'boss' : 'combat',
  forcedBoss?: FinalBossVariant
): GeneratedEncounterBlueprint {
  const entry = getChamberCatalogEntry(sceneId);
  const clampedChamber = Math.max(1, Math.min(SEEDED_RUN_TOTAL_CHAMBERS, chamberNumber));
  const rng = createSeededRng(seed ^ (clampedChamber * 2654435761) ^ sceneId.length * 97);

  // Boss chamber (Chamber 5)
  if (category === 'boss' || clampedChamber >= SEEDED_RUN_TOTAL_CHAMBERS) {
    const bossVariant = forcedBoss ?? selectBossForSeed(seed);
    const bossSpec = ENEMY_ECOSYSTEM_SPECS[bossVariant];
    const bossSpawn = entry.enemySpawnPoints[0] ?? { x: 0, z: -6.0 };
    return {
      chamberNumber: SEEDED_RUN_TOTAL_CHAMBERS,
      sceneId,
      sceneName: entry.name,
      sectorTag: `${entry.sectorCode} · APEX BREACH`,
      subtitle: `${bossSpec.displayName} — Final Anomaly Confrontation`,
      category: 'boss',
      riskLevel: 'extreme',
      isBossChamber: true,
      bossVariant,
      encounterBudget: ENCOUNTER_DIRECTOR_CONFIG.baseBudgetByChamber[4],
      waves: [
        [
          {
            variant: bossVariant,
            x: bossSpawn.x,
            z: bossSpawn.z,
            yaw: Math.PI,
            strafeDir: 1,
            initialCooldown: 0.75,
          },
        ],
      ],
    };
  }

  // Non-combat special chambers (Sanctuary, Anomaly Cache, Corrupted Shrine) start peaceful
  if (
    category === 'sanctuary' ||
    category === 'anomaly_cache' ||
    category === 'corrupted_shrine'
  ) {
    const labelMap = {
      sanctuary: 'CONTAINMENT SANCTUARY',
      anomaly_cache: 'ANOMALY CACHE',
      corrupted_shrine: 'CORRUPTED SHRINE',
    } as const;
    return {
      chamberNumber: clampedChamber,
      sceneId,
      sceneName: entry.name,
      sectorTag: `${entry.sectorCode} · ${labelMap[category]}`,
      subtitle: entry.subtitle,
      category,
      riskLevel: category === 'corrupted_shrine' ? 'high' : 'low',
      isBossChamber: false,
      bossVariant: null,
      encounterBudget: 0,
      waves: [],
    };
  }

  // Combat, Elite Hunt, and Fracture Trial (wave-based encounters with Encounter Director budgets)
  const baseBudget = ENCOUNTER_DIRECTOR_CONFIG.baseBudgetByChamber[clampedChamber - 1] ?? 8;
  const budget =
    category === 'fracture_trial'
      ? baseBudget + ENCOUNTER_DIRECTOR_CONFIG.fractureTrialBudgetBonus
      : category === 'elite_hunt'
      ? baseBudget + ENCOUNTER_DIRECTOR_CONFIG.eliteHuntBudgetBonus
      : baseBudget;

  const waveCount =
    category === 'fracture_trial'
      ? 2
      : ENCOUNTER_DIRECTOR_CONFIG.maxWavesByChamber[clampedChamber - 1] ?? 1;

  const waves: GeneratedWaveSpawn[][] = [];
  for (let w = 0; w < waveCount; w++) {
    const waveBudget =
      waveCount === 1
        ? budget
        : w === 0
        ? Math.ceil(budget * 0.56)
        : Math.ceil(budget * 0.58);
    const requireElite =
      category === 'elite_hunt' ||
      category === 'fracture_trial' ||
      (clampedChamber >= 3 && w === waveCount - 1);
    waves.push(
      buildBudgetedWave(clampedChamber, waveBudget, rng, requireElite, entry.enemySpawnPoints)
    );
  }

  const riskLevel: RiskLevel =
    category === 'fracture_trial'
      ? 'extreme'
      : category === 'elite_hunt' || clampedChamber >= 4
      ? 'high'
      : 'standard';

  const tagSuffix =
    category === 'fracture_trial'
      ? 'FRACTURE TRIAL'
      : category === 'elite_hunt'
      ? 'ELITE HUNT'
      : `CHAMBER ${clampedChamber}/${SEEDED_RUN_TOTAL_CHAMBERS}`;

  return {
    chamberNumber: clampedChamber,
    sceneId,
    sceneName: entry.name,
    sectorTag: `${entry.sectorCode} · ${tagSuffix}`,
    subtitle: entry.subtitle,
    category,
    riskLevel,
    isBossChamber: false,
    bossVariant: null,
    encounterBudget: budget,
    waves,
  };
}

function describeDoorForCategory(
  category: SpecialChamberCategory,
  rewardType: ChamberRewardType,
  weaponId: WeaponId,
  bossVariant: FinalBossVariant
): {
  rewardLabel: string;
  rewardSubtext: string;
  riskLevel: RiskLevel;
  riskLabel: string;
  riskModifiers: string[];
  accentHex: string;
} {
  if (category === 'boss') {
    const bossName = ENEMY_ECOSYSTEM_SPECS[bossVariant].displayName;
    return {
      rewardLabel: `Boss · ${bossName}`,
      rewardSubtext: 'Final fight · +50 currency',
      riskLevel: 'extreme',
      riskLabel: 'Boss',
      riskModifiers: ['Final Boss', '+50 Currency'],
      accentHex: '#f43f5e',
    };
  }
  if (category === 'sanctuary') {
    return {
      rewardLabel: 'Heal Room',
      rewardSubtext: 'Restore HP or raise Max HP',
      riskLevel: 'low',
      riskLabel: 'Safe',
      riskModifiers: ['No Enemies', 'Heal'],
      accentHex: '#38e8f2',
    };
  }
  if (category === 'anomaly_cache') {
    return {
      rewardLabel: 'Bonus Chest',
      rewardSubtext: 'Pick currency, a power, or healing',
      riskLevel: 'low',
      riskLabel: 'Safe',
      riskModifiers: ['Free Reward'],
      accentHex: '#7cecf4',
    };
  }
  if (category === 'corrupted_shrine') {
    return {
      rewardLabel: 'Risk & Reward',
      rewardSubtext: 'Optional trade: big boost with a downside',
      riskLevel: 'high',
      riskLabel: 'Trade',
      riskModifiers: ['Optional Trade'],
      accentHex: '#b784f7',
    };
  }
  if (category === 'fracture_trial') {
    return {
      rewardLabel: 'Hard Fight',
      rewardSubtext: '2 waves · +25 currency & rare power',
      riskLevel: 'extreme',
      riskLabel: 'Hard',
      riskModifiers: ['2 Waves', '+25 Currency'],
      accentHex: '#f43f5e',
    };
  }
  if (category === 'elite_hunt') {
    return {
      rewardLabel: 'Elite Fight',
      rewardSubtext: 'Tough foes · +15 currency & rare power',
      riskLevel: 'high',
      riskLabel: 'Hard',
      riskModifiers: ['Elites', '+15 Currency'],
      accentHex: '#f59e0b',
    };
  }

  // Standard combat door
  if (rewardType === 'anomaly_catalyst') {
    return {
      rewardLabel: 'Upgrade a Power',
      rewardSubtext: 'Level up one of your current powers',
      riskLevel: 'standard',
      riskLabel: 'Combat',
      riskModifiers: ['Level Up Power'],
      accentHex: '#38bdf8',
    };
  }
  if (rewardType === 'boon_spectral') {
    const sub =
      weaponId === 'phase_blade'
        ? 'Katana, Iaido Wave & Crit powers'
        : weaponId === 'void_bow'
        ? 'Bow, Void Volley & Piercing powers'
        : weaponId === 'resonance_staff'
        ? 'Staff, Resonance Pulse & Mark powers'
        : weaponId === 'gravebreaker'
        ? 'Cleave, Slam & Weapon powers'
        : weaponId === 'void_reapers'
        ? 'Pistols, Beam & Heat powers'
        : weaponId === 'rift_scythe'
        ? 'Scythe, Pull & Mark powers'
        : 'Daggers, Throw & Crit powers';
    return {
      rewardLabel: 'Weapon & Crit Power',
      rewardSubtext: sub,
      riskLevel: 'standard',
      riskLabel: 'Combat',
      riskModifiers: ['New Power'],
      accentHex: '#38e8f2',
    };
  }
  if (rewardType === 'boon_overdrive') {
    return {
      rewardLabel: 'Dash & Crit Power',
      rewardSubtext: 'Speed, critical hits & dash attacks',
      riskLevel: 'standard',
      riskLabel: 'Combat',
      riskModifiers: ['New Power'],
      accentHex: '#f43f5e',
    };
  }
  return {
    rewardLabel: 'Defense & Burn Power',
    rewardSubtext: 'Armor, shields, burn & crowd control',
    riskLevel: 'standard',
    riskLabel: 'Combat',
    riskModifiers: ['New Power'],
    accentHex: '#b784f7',
  };
}

/**
 * Generates 2 distinct, non-identical branching exits for the current cleared chamber
 * (or 1 unified Boss Gate entering Chamber 5). Guarantees no repeat of currentScene
 * and communicates explicit category, risk level, and reward.
 */
export function generateSeededBranchingDoors(
  plan: SeededRunPlan,
  currentChamber: number,
  currentScene: UrbanSceneId,
  visitedScenes: readonly UrbanSceneId[],
  weaponId: WeaponId
): ChamberDoorOption[] {
  const nextChamber = currentChamber + 1;
  if (nextChamber > plan.totalChambers) return [];

  const curEntry = getChamberCatalogEntry(currentScene);
  const leftPos = curEntry.doorPositions.left;
  const rightPos = curEntry.doorPositions.right;

  // Final Boss Gate (Chamber 4 -> Chamber 5)
  if (nextChamber === plan.totalChambers) {
    const bossEntry = getChamberCatalogEntry(plan.finalBossScene);
    const leftDesc = describeDoorForCategory('boss', 'boss', weaponId, plan.finalBossVariant);
    return [
      {
        id: 'left',
        targetScene: plan.finalBossScene,
        targetChamber: plan.totalChambers,
        sceneName: bossEntry.name,
        rewardType: 'boss',
        rewardLabel: leftDesc.rewardLabel,
        rewardSubtext: leftDesc.rewardSubtext,
        accentHex: leftDesc.accentHex,
        chamberCategory: 'boss',
        riskLevel: leftDesc.riskLevel,
        riskLabel: leftDesc.riskLabel,
        riskModifiers: leftDesc.riskModifiers,
        x: leftPos.x,
        y: leftPos.y,
        z: leftPos.z,
      },
      {
        id: 'right',
        targetScene: plan.finalBossScene,
        targetChamber: plan.totalChambers,
        sceneName: bossEntry.name,
        rewardType: 'vitality',
        rewardLabel: `Emergency Med-Link · ${ENEMY_ECOSYSTEM_SPECS[plan.finalBossVariant].displayName}`,
        rewardSubtext: 'Restore +45 Vitality Before Entering Boss Chamber',
        accentHex: '#38e8f2',
        chamberCategory: 'boss',
        riskLevel: 'extreme',
        riskLabel: 'Extreme Risk · Boss + Heal',
        riskModifiers: ['+45 Pre-Boss Heal', 'Final Boss Encounter'],
        x: rightPos.x,
        y: rightPos.y,
        z: rightPos.z,
      },
    ];
  }

  const rng = createSeededRng(plan.seed ^ (nextChamber * 7919) ^ 0x22c3);
  const pair = plan.chamberCategorySchedule[nextChamber] ?? ['combat', 'elite_hunt'];
  const visitedSet = new Set(visitedScenes);

  const pickSceneFor = (category: SpecialChamberCategory, exclude: UrbanSceneId[]): UrbanSceneId => {
    const eligible = ALL_URBAN_CHAMBER_IDS.filter(
      (id) =>
        id !== currentScene &&
        !exclude.includes(id) &&
        CHAMBER_CATALOG[id].eligibleCategories.includes(category)
    );
    const unvisited = eligible.filter((id) => !visitedSet.has(id));
    const pool = unvisited.length > 0 ? unvisited : eligible.length > 0 ? eligible : ALL_URBAN_CHAMBER_IDS.filter((id) => id !== currentScene);
    return pool[Math.floor(rng() * pool.length)] ?? 'urban_subway';
  };

  const leftCat = pair[0];
  let rightCat = pair[1];
  if (rightCat === leftCat) {
    rightCat = leftCat === 'combat' ? 'elite_hunt' : 'combat';
  }

  const leftScene = pickSceneFor(leftCat, []);
  const rightScene = pickSceneFor(rightCat, [leftScene]);

  const combatRewardTypes: ChamberRewardType[] =
    nextChamber >= 2
      ? ['boon_spectral', 'boon_overdrive', 'boon_void', 'anomaly_catalyst']
      : ['boon_spectral', 'boon_overdrive', 'boon_void'];
  const leftReward: ChamberRewardType =
    leftCat === 'combat'
      ? combatRewardTypes[Math.floor(rng() * combatRewardTypes.length)]
      : (leftCat as ChamberRewardType);
  const rightReward: ChamberRewardType =
    rightCat === 'combat'
      ? combatRewardTypes.filter((r) => r !== leftReward)[
          Math.floor(rng() * (combatRewardTypes.length - 1))
        ] ?? 'boon_void'
      : (rightCat as ChamberRewardType);

  const leftDesc = describeDoorForCategory(leftCat, leftReward, weaponId, plan.finalBossVariant);
  const rightDesc = describeDoorForCategory(rightCat, rightReward, weaponId, plan.finalBossVariant);

  return [
    {
      id: 'left',
      targetScene: leftScene,
      targetChamber: nextChamber,
      sceneName: getChamberCatalogEntry(leftScene).name,
      rewardType: leftReward,
      rewardLabel: leftDesc.rewardLabel,
      rewardSubtext: leftDesc.rewardSubtext,
      accentHex: leftDesc.accentHex,
      chamberCategory: leftCat,
      riskLevel: leftDesc.riskLevel,
      riskLabel: leftDesc.riskLabel,
      riskModifiers: leftDesc.riskModifiers,
      x: leftPos.x,
      y: leftPos.y,
      z: leftPos.z,
    },
    {
      id: 'right',
      targetScene: rightScene,
      targetChamber: nextChamber,
      sceneName: getChamberCatalogEntry(rightScene).name,
      rewardType: rightReward,
      rewardLabel: rightDesc.rewardLabel,
      rewardSubtext: rightDesc.rewardSubtext,
      accentHex: rightDesc.accentHex,
      chamberCategory: rightCat,
      riskLevel: rightDesc.riskLevel,
      riskLabel: rightDesc.riskLabel,
      riskModifiers: rightDesc.riskModifiers,
      x: rightPos.x,
      y: rightPos.y,
      z: rightPos.z,
    },
  ];
}

export interface RunValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Pure validator verifying a seeded run end-to-end across all branching paths:
 * - Valid chamber sequences (no back-to-back duplicate scene)
 * - Reachable exits inside arena bounds
 * - Valid enemy spawn positions inside arena bounds
 * - Non-empty fair encounters for combat/elite/trial/boss chambers
 * - Valid final boss placement in Chamber 5
 */
export function validateSeededRun(seed: number, weaponId: WeaponId = 'spectral_daggers'): RunValidationResult {
  const errors: string[] = [];
  const plan = createSeededRunPlan(seed);

  if (!CHAMBER_CATALOG[plan.openingChamber]) {
    errors.push(`Invalid opening chamber: ${plan.openingChamber}`);
  }
  if (!CHAMBER_CATALOG[plan.finalBossScene]?.bossEligible) {
    errors.push(`Final boss chamber not bossEligible: ${plan.finalBossScene}`);
  }

  // Validate both left-branch and right-branch playthroughs completely to Chamber 5
  for (const branchBias of ['left', 'right'] as const) {
    let currentScene = plan.openingChamber;
    let currentCategory: SpecialChamberCategory = 'combat';
    const visited: UrbanSceneId[] = [currentScene];

    for (let ch = 1; ch <= plan.totalChambers; ch++) {
      const bp = generateSeededChamberBlueprint(
        plan.seed,
        ch,
        currentScene,
        currentCategory,
        ch === plan.totalChambers ? plan.finalBossVariant : undefined
      );
      const entry = CHAMBER_CATALOG[currentScene];

      if (ch === plan.totalChambers) {
        if (!bp.isBossChamber || !bp.bossVariant) {
          errors.push(`Seed ${seed}: Chamber 5 missing boss`);
        }
      }

      if (
        currentCategory === 'combat' ||
        currentCategory === 'elite_hunt' ||
        currentCategory === 'fracture_trial' ||
        currentCategory === 'boss'
      ) {
        if (bp.waves.length === 0) {
          errors.push(`Seed ${seed} Ch${ch}: combat category ${currentCategory} has 0 waves`);
        }
        for (const wave of bp.waves) {
          if (!isWaveCompositionFair(wave.map((s) => s.variant))) {
            errors.push(`Seed ${seed} Ch${ch}: unfair wave composition`);
          }
          for (const sp of wave) {
            if (
              sp.x < entry.bounds.minX + 0.5 ||
              sp.x > entry.bounds.maxX - 0.5 ||
              sp.z < entry.bounds.minZ + 0.5 ||
              sp.z > entry.bounds.maxZ - 0.5
            ) {
              errors.push(`Seed ${seed} Ch${ch}: enemy spawn (${sp.x},${sp.z}) out of bounds`);
            }
          }
        }
      }

      if (ch < plan.totalChambers) {
        const doors = generateSeededBranchingDoors(plan, ch, currentScene, visited, weaponId);
        if (doors.length !== 2) {
          errors.push(`Seed ${seed} Ch${ch}: expected 2 doors, got ${doors.length}`);
          break;
        }
        if (ch < plan.totalChambers - 1 && doors[0].targetScene === doors[1].targetScene && doors[0].chamberCategory === doors[1].chamberCategory) {
          errors.push(`Seed ${seed} Ch${ch}: identical branching doors`);
        }
        for (const d of doors) {
          if (
            d.x < entry.bounds.minX ||
            d.x > entry.bounds.maxX ||
            d.z < entry.bounds.minZ ||
            d.z > entry.bounds.maxZ
          ) {
            errors.push(`Seed ${seed} Ch${ch}: unreachable door (${d.x},${d.z})`);
          }
          if (ch < plan.totalChambers - 1 && d.targetScene === currentScene) {
            errors.push(`Seed ${seed} Ch${ch}: consecutive repeated scene ${currentScene}`);
          }
        }
        const chosen = doors[branchBias === 'left' ? 0 : 1];
        currentScene = chosen.targetScene;
        currentCategory = chosen.chamberCategory;
        visited.push(currentScene);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
