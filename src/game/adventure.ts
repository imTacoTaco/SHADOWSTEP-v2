import type {
  AdventureEncounterId,
  CheckpointId,
  DiscoveryId,
  EnemyVariant,
  RegionId,
  SealId,
  Vec3,
} from './types';
import { PLAYER_SPAWN, SANCTUARY_GATE_POS, SANCTUM_BARRIER_Z } from './physics';

export interface RegionSpec {
  id: RegionId;
  name: string;
  subtitle: string;
  minZ: number;
  maxZ: number;
  /** Regional atmospheric tint used for subtle fog/mood progression */
  fogHex: number;
  fogDensity: number;
  accentHex: number;
  /** Recommended spawn when jumping directly to this region for testing/exploration */
  debugSpawn: Vec3;
}

export const ADVENTURE_REGIONS: Record<RegionId, RegionSpec> = {
  entrance: {
    id: 'entrance',
    name: 'The Forsaken Entrance',
    subtitle: 'Ruined portico above the abyss — follow the cold light inward',
    minZ: 10.5,
    maxZ: 60.0,
    fogHex: 0x121520,
    fogDensity: 0.0155,
    accentHex: 0x52d9e2,
    debugSpawn: { x: 0, y: 0, z: 48.0 },
  },
  cloister: {
    id: 'cloister',
    name: 'The Shattered Cloister',
    subtitle: 'Broken galleries and twin flanks guarding the northern stair',
    minZ: -21.0,
    maxZ: 10.5,
    fogHex: 0x10131e,
    fogDensity: 0.0175,
    accentHex: 0x52d9e2,
    debugSpawn: { x: 0, y: 0, z: 12.2 },
  },
  sanctum: {
    id: 'sanctum',
    name: 'The Hollow Sanctum',
    subtitle: 'Attune or strike the three ancient seals to shatter the barrier',
    minZ: -61.5,
    maxZ: -21.0,
    fogHex: 0x151122,
    fogDensity: 0.019,
    accentHex: 0xa06ae0,
    debugSpawn: { x: 0, y: 1.2, z: -27.5 },
  },
  abyssal_gate: {
    id: 'abyssal_gate',
    name: 'The Abyssal Gate',
    subtitle: 'The Sanctum Exemplar awaits before the final threshold',
    minZ: -120.0,
    maxZ: -61.5,
    fogHex: 0x0f121d,
    fogDensity: 0.016,
    accentHex: 0x52d9e2,
    debugSpawn: { x: 0, y: 1.2, z: -63.0 },
  },
};

export const REGION_ORDER: readonly RegionId[] = [
  'entrance',
  'cloister',
  'sanctum',
  'abyssal_gate',
];

export function getRegionAtZ(z: number): RegionId {
  if (z >= ADVENTURE_REGIONS.entrance.minZ) return 'entrance';
  if (z >= ADVENTURE_REGIONS.cloister.minZ) return 'cloister';
  if (z >= ADVENTURE_REGIONS.sanctum.minZ) return 'sanctum';
  return 'abyssal_gate';
}

export interface AncientSealSpec {
  id: SealId;
  label: string;
  position: Vec3;
  /** Interact/strike proximity radius */
  interactRadius: number;
  /** Hitbox radius for melee/projectile strikes */
  strikeRadius: number;
}

export const ANCIENT_SEALS: readonly AncientSealSpec[] = [
  {
    id: 'seal_west',
    label: 'West Choir Seal',
    position: { x: -14.2, y: 1.2, z: -38.5 },
    interactRadius: 3.3,
    strikeRadius: 1.55,
  },
  {
    id: 'seal_east',
    label: 'East Transept Seal',
    position: { x: 14.2, y: 1.2, z: -47.0 },
    interactRadius: 3.3,
    strikeRadius: 1.55,
  },
  {
    id: 'seal_north',
    label: 'North Apse Seal',
    position: { x: 0.0, y: 1.2, z: -55.2 },
    interactRadius: 3.3,
    strikeRadius: 1.55,
  },
];

export interface DiscoverySpec {
  id: DiscoveryId;
  region: RegionId;
  title: string;
  loreText: string;
  position: Vec3;
  interactRadius: number;
  healAmount: number;
}

export const ADVENTURE_DISCOVERIES: readonly DiscoverySpec[] = [
  {
    id: 'disc_ossuary',
    region: 'entrance',
    title: 'Vow of the Vigil',
    loreText:
      'Before the Choir peered into the abyss, they swore to guard the nave from what answered back. Their blades shattered first; their oaths soon followed.',
    position: { x: -13.6, y: 0.0, z: 38.0 },
    interactRadius: 3.2,
    healAmount: 30,
  },
  {
    id: 'disc_reliquary',
    region: 'cloister',
    title: "Bell-Keeper's Testament",
    loreText:
      'When the cloister cracked above the void, the stone wardens refused to yield their watch. Even carved limestone remembers duty long after grace departs.',
    position: { x: 22.8, y: 1.6, z: -5.0 },
    interactRadius: 3.3,
    healAmount: 30,
  },
  {
    id: 'disc_scriptorium',
    region: 'sanctum',
    title: 'Canticle of Three Seals',
    loreText:
      'Three wardstones bind the northern threshold against the Exemplar beyond the rift. Strike or attune each seal to break the Choir’s final ward.',
    position: { x: -22.2, y: 1.2, z: -49.0 },
    interactRadius: 3.2,
    healAmount: 30,
  },
];

export interface CheckpointSpec {
  id: CheckpointId;
  name: string;
  region: RegionId;
  spawnPos: Vec3;
  spawnYaw: number;
}

export const ADVENTURE_CHECKPOINTS: Record<CheckpointId, CheckpointSpec> = {
  cp_entrance: {
    id: 'cp_entrance',
    name: 'Forsaken Portico',
    region: 'entrance',
    spawnPos: { ...PLAYER_SPAWN },
    spawnYaw: 0,
  },
  cp_cloister: {
    id: 'cp_cloister',
    name: 'Sanctum Threshold',
    region: 'sanctum',
    spawnPos: { x: 0, y: 1.2, z: -20.5 },
    spawnYaw: 0,
  },
  cp_sanctum_gate: {
    id: 'cp_sanctum_gate',
    name: 'Abyssal Causeway',
    region: 'abyssal_gate',
    spawnPos: { x: 0, y: 1.2, z: -63.2 },
    spawnYaw: 0,
  },
};

export interface AdventureEncounterSpawn {
  variant: EnemyVariant;
  x: number;
  z: number;
  yaw: number;
  strafeDir: number;
  initialCooldown: number;
  patrolling: boolean;
  patrolPoints: Array<{ x: number; z: number }>;
}

export interface AdventureEncounterSpec {
  id: AdventureEncounterId;
  region: RegionId;
  bannerTitle: string;
  bannerSubtitle: string;
  /** Player crossing north of triggerZ awakens/spawns this encounter */
  triggerZ: number;
  /** Optional checkpoint granted upon clearing this encounter */
  rewardCheckpoint?: CheckpointId;
  /** If true, enemies spawn already patrolling when region is loaded/entered */
  preSpawnPatrol: boolean;
  spawns: AdventureEncounterSpawn[];
}

export const ADVENTURE_ENCOUNTERS: Record<AdventureEncounterId, AdventureEncounterSpec> = {
  enc_entrance: {
    id: 'enc_entrance',
    region: 'entrance',
    bannerTitle: 'SHADOW IN THE NARTHEX',
    bannerSubtitle: 'An Ash Stalker prowls the ruined columns ahead',
    triggerZ: 34.0,
    preSpawnPatrol: true,
    spawns: [
      {
        variant: 'ash_stalker',
        x: 3.2,
        z: 24.5,
        yaw: -Math.PI * 0.6,
        strafeDir: -1,
        initialCooldown: 0.55,
        patrolling: true,
        patrolPoints: [
          { x: 3.4, z: 24.5 },
          { x: -3.4, z: 23.2 },
          { x: 0.0, z: 27.2 },
        ],
      },
    ],
  },
  enc_cloister: {
    id: 'enc_cloister',
    region: 'cloister',
    bannerTitle: 'THE SHATTERED CLOISTER',
    bannerSubtitle: 'Break the Sentinel and Ash Stalker guarding the crossing',
    triggerZ: 11.2,
    rewardCheckpoint: 'cp_cloister',
    preSpawnPatrol: false,
    spawns: [
      {
        variant: 'sentinel',
        x: -3.8,
        z: -3.2,
        yaw: Math.PI * 0.85,
        strafeDir: 1,
        initialCooldown: 0.48,
        patrolling: false,
        patrolPoints: [],
      },
      {
        variant: 'ash_stalker',
        x: 5.2,
        z: -5.4,
        yaw: -Math.PI * 0.82,
        strafeDir: -1,
        initialCooldown: 0.78,
        patrolling: false,
        patrolPoints: [],
      },
    ],
  },
  enc_sanctum: {
    id: 'enc_sanctum',
    region: 'sanctum',
    bannerTitle: 'THE HOLLOW SANCTUM',
    bannerSubtitle: 'Use the stone piers against Void Acolytes and attune the three seals',
    triggerZ: -31.0,
    preSpawnPatrol: false,
    spawns: [
      {
        variant: 'void_acolyte',
        x: -6.2,
        z: -41.5,
        yaw: Math.PI * 0.88,
        strafeDir: 1,
        initialCooldown: 0.85,
        patrolling: false,
        patrolPoints: [],
      },
      {
        variant: 'void_acolyte',
        x: 6.4,
        z: -50.2,
        yaw: -Math.PI * 0.9,
        strafeDir: -1,
        initialCooldown: 1.25,
        patrolling: false,
        patrolPoints: [],
      },
    ],
  },
  enc_exemplar: {
    id: 'enc_exemplar',
    region: 'abyssal_gate',
    bannerTitle: 'THE SANCTUM EXEMPLAR',
    bannerSubtitle: 'Defeat the Oathbound Guardian to unseal the Abyssal Gate',
    triggerZ: -77.5,
    preSpawnPatrol: false,
    spawns: [
      {
        variant: 'exemplar',
        x: 0.0,
        z: -95.0,
        yaw: Math.PI,
        strafeDir: 1,
        initialCooldown: 0.55,
        patrolling: false,
        patrolPoints: [],
      },
    ],
  },
};

export const ADVENTURE_ENCOUNTER_ORDER: readonly AdventureEncounterId[] = [
  'enc_entrance',
  'enc_cloister',
  'enc_sanctum',
  'enc_exemplar',
];

export interface AdventureState {
  currentRegion: RegionId;
  visitedRegions: Record<RegionId, boolean>;
  checkpoint: CheckpointId;
  triggeredEncounters: Record<AdventureEncounterId, boolean>;
  clearedEncounters: Record<AdventureEncounterId, boolean>;
  activatedSeals: Record<SealId, boolean>;
  barrierUnlocked: boolean;
  discoveries: Record<DiscoveryId, boolean>;
  finalGateOpen: boolean;
  adventureCompleted: boolean;
}

export function createInitialAdventureState(): AdventureState {
  return {
    currentRegion: 'entrance',
    visitedRegions: {
      entrance: true,
      cloister: false,
      sanctum: false,
      abyssal_gate: false,
    },
    checkpoint: 'cp_entrance',
    triggeredEncounters: {
      enc_entrance: false,
      enc_cloister: false,
      enc_sanctum: false,
      enc_exemplar: false,
    },
    clearedEncounters: {
      enc_entrance: false,
      enc_cloister: false,
      enc_sanctum: false,
      enc_exemplar: false,
    },
    activatedSeals: {
      seal_west: false,
      seal_east: false,
      seal_north: false,
    },
    barrierUnlocked: false,
    discoveries: {
      disc_ossuary: false,
      disc_reliquary: false,
      disc_scriptorium: false,
    },
    finalGateOpen: false,
    adventureCompleted: false,
  };
}

export function countActivatedSeals(state: AdventureState): number {
  return ANCIENT_SEALS.reduce((acc, s) => acc + (state.activatedSeals[s.id] ? 1 : 0), 0);
}

export function countDiscoveries(state: AdventureState): number {
  return ADVENTURE_DISCOVERIES.reduce((acc, d) => acc + (state.discoveries[d.id] ? 1 : 0), 0);
}

/**
 * Activates an ancient seal in the Hollow Sanctum.
 * When all 3 seals are active, unlocks the Sanctum Barrier and grants Checkpoint 2.
 */
export function activateAncientSeal(
  state: AdventureState,
  sealId: SealId
): { newlyActivated: boolean; barrierJustUnlocked: boolean; activatedCount: number } {
  if (state.activatedSeals[sealId]) {
    return {
      newlyActivated: false,
      barrierJustUnlocked: false,
      activatedCount: countActivatedSeals(state),
    };
  }
  state.activatedSeals[sealId] = true;
  const activatedCount = countActivatedSeals(state);
  let barrierJustUnlocked = false;
  if (activatedCount >= ANCIENT_SEALS.length && !state.barrierUnlocked) {
    state.barrierUnlocked = true;
    barrierJustUnlocked = true;
    state.checkpoint = 'cp_sanctum_gate';
  }
  return { newlyActivated: true, barrierJustUnlocked, activatedCount };
}

/**
 * Records an optional environmental lore discovery (returns heal bonus only on first discovery).
 */
export function collectDiscovery(
  state: AdventureState,
  discoveryId: DiscoveryId
): { newlyFound: boolean; spec: DiscoverySpec } {
  const spec = ADVENTURE_DISCOVERIES.find((d) => d.id === discoveryId)!;
  if (state.discoveries[discoveryId]) {
    return { newlyFound: false, spec };
  }
  state.discoveries[discoveryId] = true;
  return { newlyFound: true, spec };
}

/**
 * Marks an encounter cleared and advances checkpoint / opens the final Abyssal Gate when appropriate.
 */
export function markEncounterCleared(
  state: AdventureState,
  encId: AdventureEncounterId
): {
  newlyCleared: boolean;
  checkpointGranted: CheckpointId | null;
  finalGateJustOpened: boolean;
} {
  if (state.clearedEncounters[encId]) {
    return { newlyCleared: false, checkpointGranted: null, finalGateJustOpened: false };
  }
  state.clearedEncounters[encId] = true;

  let checkpointGranted: CheckpointId | null = null;
  const spec = ADVENTURE_ENCOUNTERS[encId];
  if (spec.rewardCheckpoint) {
    const order: CheckpointId[] = ['cp_entrance', 'cp_cloister', 'cp_sanctum_gate'];
    if (order.indexOf(spec.rewardCheckpoint) > order.indexOf(state.checkpoint)) {
      state.checkpoint = spec.rewardCheckpoint;
      checkpointGranted = spec.rewardCheckpoint;
    }
  }

  let finalGateJustOpened = false;
  if (encId === 'enc_exemplar' && !state.finalGateOpen) {
    state.finalGateOpen = true;
    finalGateJustOpened = true;
  }

  return { newlyCleared: true, checkpointGranted, finalGateJustOpened };
}

/**
 * Resets active (un-cleared) encounter triggers on checkpoint respawn while preserving
 * all cleared encounters, activated seals, unlocked barrier, and collected discoveries!
 */
export function prepareCheckpointRespawn(state: AdventureState): CheckpointSpec {
  for (const id of ADVENTURE_ENCOUNTER_ORDER) {
    if (!state.clearedEncounters[id]) {
      state.triggeredEncounters[id] = false;
    }
  }
  const cp = ADVENTURE_CHECKPOINTS[state.checkpoint];
  state.currentRegion = cp.region;
  return cp;
}

/**
 * Checks whether an encounter should trigger now based on player Z position.
 * Never triggers cleared or already-triggered encounters (zero duplicate triggers!).
 */
export function checkEncounterTrigger(
  state: AdventureState,
  playerZ: number
): AdventureEncounterId | null {
  for (const id of ADVENTURE_ENCOUNTER_ORDER) {
    if (state.clearedEncounters[id] || state.triggeredEncounters[id]) continue;
    const spec = ADVENTURE_ENCOUNTERS[id];
    // Final Exemplar encounter requires the Sanctum Barrier to be unlocked
    if (id === 'enc_exemplar' && !state.barrierUnlocked) continue;
    if (playerZ <= spec.triggerZ) {
      return id;
    }
  }
  return null;
}

/**
 * Computes the concise, clean objective text for the HUD based on current adventure state.
 */
export function getAdventureObjectiveText(
  state: AdventureState,
  aliveEnemies: number
): string {
  if (state.finalGateOpen) {
    return 'Step Through the Abyssal Gate';
  }
  if (state.triggeredEncounters.enc_exemplar && !state.clearedEncounters.enc_exemplar) {
    return 'Defeat the Sanctum Exemplar';
  }
  if (state.barrierUnlocked) {
    return 'Cross the Abyssal Causeway';
  }
  if (state.currentRegion === 'sanctum' || state.visitedRegions.sanctum) {
    const seals = countActivatedSeals(state);
    if (aliveEnemies > 0) {
      return `Sanctum Seals ${seals} / ${ANCIENT_SEALS.length} · ${aliveEnemies} Foe${aliveEnemies === 1 ? '' : 's'}`;
    }
    return `Attune Ancient Seals (${seals} / ${ANCIENT_SEALS.length})`;
  }
  if (aliveEnemies > 0 && state.triggeredEncounters.enc_cloister && !state.clearedEncounters.enc_cloister) {
    return `Cloister Watch · ${aliveEnemies} Foe${aliveEnemies === 1 ? '' : 's'}`;
  }
  if (state.clearedEncounters.enc_cloister) {
    return 'Ascend to the Hollow Sanctum';
  }
  if (state.triggeredEncounters.enc_entrance && !state.clearedEncounters.enc_entrance && aliveEnemies > 0) {
    return 'Ash Stalker in the Narthex';
  }
  return 'Explore the Broken Chapel';
}

/**
 * Creates a clean adventure state positioned at a specific region (for ?region= inspection/testing).
 */
export function createRegionStartState(region: RegionId): {
  state: AdventureState;
  spawn: Vec3;
} {
  const state = createInitialAdventureState();
  state.currentRegion = region;
  if (region === 'cloister') {
    state.visitedRegions.cloister = true;
    state.clearedEncounters.enc_entrance = true;
    state.triggeredEncounters.enc_entrance = true;
  } else if (region === 'sanctum') {
    state.visitedRegions.cloister = true;
    state.visitedRegions.sanctum = true;
    state.clearedEncounters.enc_entrance = true;
    state.triggeredEncounters.enc_entrance = true;
    state.clearedEncounters.enc_cloister = true;
    state.triggeredEncounters.enc_cloister = true;
    state.checkpoint = 'cp_cloister';
  } else if (region === 'abyssal_gate') {
    state.visitedRegions.cloister = true;
    state.visitedRegions.sanctum = true;
    state.visitedRegions.abyssal_gate = true;
    state.clearedEncounters.enc_entrance = true;
    state.triggeredEncounters.enc_entrance = true;
    state.clearedEncounters.enc_cloister = true;
    state.triggeredEncounters.enc_cloister = true;
    state.clearedEncounters.enc_sanctum = true;
    state.triggeredEncounters.enc_sanctum = true;
    state.activatedSeals.seal_west = true;
    state.activatedSeals.seal_east = true;
    state.activatedSeals.seal_north = true;
    state.barrierUnlocked = true;
    state.checkpoint = 'cp_sanctum_gate';
  }
  return { state, spawn: { ...ADVENTURE_REGIONS[region].debugSpawn } };
}

export { SANCTUARY_GATE_POS, SANCTUM_BARRIER_Z };
