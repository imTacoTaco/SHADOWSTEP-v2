/**
 * SHADOWSTEP — M8.1 / M8.2 Persistent Player Profile, Anomaly Residue Economy
 * Settlement, and Storage-Agnostic Save System.
 *
 * Maintains permanent cross-session player progression strictly separated from
 * temporary run state (AnomalyRunState, BoonModifiers, PlayerCombatState, RunStats).
 * Storage is abstracted behind ProfileStorageAdapter so a future backend adapter
 * can replace localStorage without rewriting gameplay systems.
 */

import {
  ALL_ARTIFACT_IDS,
  ARTIFACT_CATALOG,
  DEFAULT_ARTIFACT_ID,
  isValidArtifactId,
} from './artifacts';
import {
  PERMANENT_UPGRADE_CATALOG,
  getNextUpgradeCost,
  getUpgradeRank,
  isValidPermanentUpgradeId,
  resolvePermanentModifiers,
  sanitizePermanentUpgradeRanks,
  type PermanentModifiers,
} from './permanentUpgrades';
import {
  RESIDUE_ECONOMY_CONFIG,
  applyChamberClearToLedger,
  applyEnemyDefeatToLedger,
  applySpecialEventResidueToLedger,
  classifyEnemyRewardTier,
  cloneRunRewardLedger,
  createRunRewardLedger,
  sanitizeRunRewardLedger,
  settleRunRewardLedger,
  type EnemyRewardTier,
  type ResidueEconomyConfig,
  type RunPersonalRecord,
  type RunRewardLedger,
} from './residueEconomy';
import { ALL_BOON_IDS, SYNERGY_BOON_IDS } from './rogueliteRun';
import type {
  ArtifactId,
  BoonId,
  EncounterMode,
  EnemyVariant,
  PlayerProfile,
  WeaponAspectId,
  WeaponId,
} from './types';
import {
  ALL_WEAPON_ASPECT_IDS,
  BASE_WEAPON_ASPECT_IDS,
  DEFAULT_ASPECT_BY_WEAPON,
  WEAPON_ASPECT_CATALOG,
  getDefaultAspectForWeapon,
  isValidAspectForWeapon,
  isValidWeaponAspectId,
} from './weaponAspects';
import {
  DEFAULT_WEAPON_ID,
  WEAPON_CATALOG,
  WEAPON_IDS,
  createRunLoadoutSnapshot,
  isValidWeaponId,
  type RunLoadoutSnapshot,
} from './weapons';
import { VALID_LORE_IDS } from './lore';
import { VALID_STORY_EPISODE_IDS } from './story';

export const PLAYER_PROFILE_SCHEMA_VERSION = 3;
export const PLAYER_PROFILE_STORAGE_KEY = 'shadowstep.playerProfile.v1';
const MAX_PERSISTED_SETTLED_RUN_IDS = 200;

const VALID_WEAPONS: ReadonlySet<WeaponId> = new Set<WeaponId>(WEAPON_IDS);
const VALID_ASPECTS: ReadonlySet<WeaponAspectId> = new Set<WeaponAspectId>(ALL_WEAPON_ASPECT_IDS);
const VALID_ARTIFACTS: ReadonlySet<ArtifactId> = new Set<ArtifactId>(ALL_ARTIFACT_IDS);
const VALID_SYNERGY_IDS: ReadonlySet<BoonId> = new Set<BoonId>(SYNERGY_BOON_IDS);

const VALID_ENEMY_VARIANTS: ReadonlySet<EnemyVariant> = new Set<EnemyVariant>([
  'sentinel',
  'exemplar',
  'ash_stalker',
  'void_acolyte',
  'hollow',
  'warden',
  'fractured',
  'fractured_boss',
  'whisper',
  'revenant',
  'bulwark',
  'conduit',
  'architect',
  'devourer',
]);

const VALID_BOON_IDS: ReadonlySet<BoonId> = new Set<BoonId>(ALL_BOON_IDS);

export type RunFinalizationOutcome = 'completed' | 'failed' | 'abandoned';

export interface RunSettlementReceipt {
  runId: string;
  outcome: RunFinalizationOutcome;
  durationSeconds: number;
  ledger: RunRewardLedger;
  previousPermanentResidue: number;
  updatedPermanentResidue: number;
  personalRecords: RunPersonalRecord[];
  recoveredFromInterruption: boolean;
}

export interface RewardEventSnapshot {
  kind: EnemyRewardTier | 'chamber' | 'event';
  delta: number;
  totalEarnedResidue: number;
}

export type UpgradePurchaseErrorCode =
  | 'active_run_in_progress'
  | 'invalid_upgrade_id'
  | 'already_max_rank'
  | 'stale_rank'
  | 'insufficient_residue'
  | 'transaction_in_progress'
  | 'persistence_failed';

export interface UpgradePurchaseResult {
  ok: boolean;
  errorCode?: UpgradePurchaseErrorCode;
  errorMessage?: string;
  upgradeId: string;
  previousRank: number;
  newRank: number;
  costPaid: number;
  previousBalance: number;
  newBalance: number;
  profile: PlayerProfile;
}

export type WeaponUnlockErrorCode =
  | 'active_run_in_progress'
  | 'invalid_weapon_id'
  | 'already_unlocked'
  | 'insufficient_residue'
  | 'transaction_in_progress'
  | 'persistence_failed';

export interface WeaponUnlockResult {
  ok: boolean;
  errorCode?: WeaponUnlockErrorCode;
  errorMessage?: string;
  weaponId: string;
  costPaid: number;
  previousBalance: number;
  newBalance: number;
  profile: PlayerProfile;
}

export type WeaponSelectErrorCode =
  | 'active_run_in_progress'
  | 'invalid_weapon_id'
  | 'weapon_locked'
  | 'transaction_in_progress'
  | 'persistence_failed';

export interface WeaponSelectResult {
  ok: boolean;
  errorCode?: WeaponSelectErrorCode;
  errorMessage?: string;
  weaponId: WeaponId;
  previousWeaponId: WeaponId;
  profile: PlayerProfile;
}

export type AspectUnlockErrorCode =
  | 'active_run_in_progress'
  | 'invalid_aspect_id'
  | 'weapon_locked'
  | 'already_unlocked'
  | 'insufficient_residue'
  | 'transaction_in_progress'
  | 'persistence_failed';

export interface AspectUnlockResult {
  ok: boolean;
  errorCode?: AspectUnlockErrorCode;
  errorMessage?: string;
  aspectId: string;
  costPaid: number;
  previousBalance: number;
  newBalance: number;
  profile: PlayerProfile;
}

export type AspectSelectErrorCode =
  | 'active_run_in_progress'
  | 'invalid_aspect_id'
  | 'aspect_locked'
  | 'weapon_mismatch'
  | 'transaction_in_progress'
  | 'persistence_failed';

export interface AspectSelectResult {
  ok: boolean;
  errorCode?: AspectSelectErrorCode;
  errorMessage?: string;
  weaponId: WeaponId;
  aspectId: WeaponAspectId;
  profile: PlayerProfile;
}

export type ArtifactUnlockErrorCode =
  | 'active_run_in_progress'
  | 'invalid_artifact_id'
  | 'already_unlocked'
  | 'insufficient_residue'
  | 'transaction_in_progress'
  | 'persistence_failed';

export interface ArtifactUnlockResult {
  ok: boolean;
  errorCode?: ArtifactUnlockErrorCode;
  errorMessage?: string;
  artifactId: string;
  costPaid: number;
  previousBalance: number;
  newBalance: number;
  profile: PlayerProfile;
}

export type ArtifactSelectErrorCode =
  | 'active_run_in_progress'
  | 'invalid_artifact_id'
  | 'artifact_locked'
  | 'transaction_in_progress'
  | 'persistence_failed';

export interface ArtifactSelectResult {
  ok: boolean;
  errorCode?: ArtifactSelectErrorCode;
  errorMessage?: string;
  artifactId: ArtifactId | null;
  profile: PlayerProfile;
}

/**
 * Storage-agnostic persistence interface.
 * Implement this interface with an HTTP/cloud backend later without changing gameplay callers.
 */
export interface ProfileStorageAdapter {
  loadRaw(): string | null;
  saveRaw(serialized: string): boolean;
  clear(): boolean;
}

/**
 * Browser localStorage persistence adapter with graceful failure handling
 * for SSR, private browsing, SecurityError, or QuotaExceededError.
 */
export class BrowserLocalStorageAdapter implements ProfileStorageAdapter {
  private readonly key: string;

  constructor(key = PLAYER_PROFILE_STORAGE_KEY) {
    this.key = key;
  }

  private getStorage(): Storage | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      return window.localStorage;
    } catch {
      return null;
    }
  }

  public loadRaw(): string | null {
    const storage = this.getStorage();
    if (!storage) return null;
    try {
      return storage.getItem(this.key);
    } catch {
      return null;
    }
  }

  public saveRaw(serialized: string): boolean {
    const storage = this.getStorage();
    if (!storage) return false;
    try {
      storage.setItem(this.key, serialized);
      return true;
    } catch {
      return false;
    }
  }

  public clear(): boolean {
    const storage = this.getStorage();
    if (!storage) return false;
    try {
      storage.removeItem(this.key);
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * In-memory persistence adapter for deterministic unit tests and headless fallback.
 */
export class InMemoryProfileStorageAdapter implements ProfileStorageAdapter {
  private data: string | null = null;
  public saveCount = 0;

  constructor(initialRaw: string | null = null) {
    this.data = initialRaw;
  }

  public loadRaw(): string | null {
    return this.data;
  }

  public saveRaw(serialized: string): boolean {
    this.data = serialized;
    this.saveCount += 1;
    return true;
  }

  public clear(): boolean {
    this.data = null;
    return true;
  }
}

let fallbackIdSeq = 0;

export function generateProfileId(): string {
  try {
    if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
      return `prof_${globalThis.crypto.randomUUID()}`;
    }
  } catch {
    // Fallback below
  }
  fallbackIdSeq += 1;
  const rand = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  return `prof_${Date.now().toString(36)}_${fallbackIdSeq}_${rand}`;
}

export function generateRunId(): string {
  fallbackIdSeq += 1;
  const rand = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, '0');
  return `run_${Date.now().toString(36)}_${fallbackIdSeq}_${rand}`;
}

/**
 * Only official 5-chamber Anomaly Runs count toward persistent player progression
 * and permanent Anomaly Residue rewards.
 * Direct arena tests (urban_garage, urban_subway, urban_rooftop, arena_*, challenge_*)
 * and Classic Broken Chapel ('main') are strictly excluded.
 */
export function isOfficialProgressionMode(mode: EncounterMode): boolean {
  return mode === 'anomaly_run';
}

export function createDefaultPlayerProfile(nowIso = new Date().toISOString()): PlayerProfile {
  return {
    profileId: generateProfileId(),
    schemaVersion: PLAYER_PROFILE_SCHEMA_VERSION,
    createdAt: nowIso,
    updatedAt: nowIso,
    anomalyResidue: 0,
    lifetimeAnomalyResidue: 0,
    unlockedWeapons: ['spectral_daggers'],
    selectedWeapon: 'spectral_daggers',
    unlockedAspects: [...BASE_WEAPON_ASPECT_IDS],
    selectedAspectsByWeapon: { ...DEFAULT_ASPECT_BY_WEAPON },
    unlockedArtifacts: [DEFAULT_ARTIFACT_ID],
    selectedArtifact: DEFAULT_ARTIFACT_ID,
    permanentUpgrades: {},
    runsStarted: 0,
    runsCompleted: 0,
    runsFailed: 0,
    runsAbandoned: 0,
    totalEnemiesDefeated: 0,
    totalBossesDefeated: 0,
    totalChambersCleared: 0,
    highestChamberReached: 0,
    discoveredEnemyTypes: [],
    discoveredBoons: [],
    discoveredSynergies: [],
    discoveredLoreIds: [],
    readLoreIds: [],
    watchedCutsceneIds: [],
    totalRunPlaytimeSec: 0,
    bestCompletionTimeSec: null,
    settledRunIds: [],
    pendingRunLedger: null,
  };
}

export function clonePlayerProfile(profile: PlayerProfile): PlayerProfile {
  return {
    ...profile,
    unlockedWeapons: [...profile.unlockedWeapons],
    unlockedAspects: [...profile.unlockedAspects],
    selectedAspectsByWeapon: { ...profile.selectedAspectsByWeapon },
    unlockedArtifacts: [...profile.unlockedArtifacts],
    permanentUpgrades: { ...profile.permanentUpgrades },
    discoveredEnemyTypes: [...profile.discoveredEnemyTypes],
    discoveredBoons: [...profile.discoveredBoons],
    discoveredSynergies: [...profile.discoveredSynergies],
    discoveredLoreIds: [...(profile.discoveredLoreIds ?? [])],
    readLoreIds: [...(profile.readLoreIds ?? [])],
    watchedCutsceneIds: [...(profile.watchedCutsceneIds ?? [])],
    settledRunIds: [...profile.settledRunIds],
    pendingRunLedger: profile.pendingRunLedger
      ? cloneRunRewardLedger(profile.pendingRunLedger)
      : null,
  };
}

function sanitizeNonNegInt(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return Math.floor(value);
}

function sanitizeNonNegFloat(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return Math.round(value * 100) / 100;
}

function sanitizeIsoTimestamp(value: unknown, fallback: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) return fallback;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? value : fallback;
}

function sanitizeUniqueEnumArray<T extends string>(
  raw: unknown,
  validSet: ReadonlySet<T>,
  requiredDefaults: readonly T[] = []
): T[] {
  const out: T[] = [];
  const seen = new Set<T>();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && validSet.has(item as T) && !seen.has(item as T)) {
        seen.add(item as T);
        out.push(item as T);
      }
    }
  }
  for (const def of requiredDefaults) {
    if (!seen.has(def)) {
      seen.add(def);
      out.unshift(def);
    }
  }
  return out;
}

function sanitizeStringIdRing(raw: unknown, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string' && item.trim().length > 0) {
      const id = item.trim();
      if (!seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  return out.length > maxLen ? out.slice(out.length - maxLen) : out;
}

function sanitizeUpgradeRanks(raw: unknown): Record<string, number> {
  return sanitizePermanentUpgradeRanks(raw);
}

type SchemaMigrator = (record: Record<string, unknown>) => Record<string, unknown>;

/**
 * Versioned schema migration registry.
 * Future milestones (M8.3+) add sequential version steps without breaking older saves.
 */
const SCHEMA_MIGRATIONS: Record<number, SchemaMigrator> = {
  // v0 (unversioned legacy/partial object) -> v1
  0: (rec) => ({
    ...rec,
    schemaVersion: 1,
    anomalyResidue: rec.anomalyResidue ?? rec.residue ?? 0,
    lifetimeAnomalyResidue: rec.lifetimeAnomalyResidue ?? rec.anomalyResidue ?? rec.residue ?? 0,
  }),
  // v1 (M8.1 profile) -> v2 (M8.2 durable settlement IDs + pending ledger recovery)
  1: (rec) => ({
    ...rec,
    schemaVersion: 2,
    settledRunIds: Array.isArray(rec.settledRunIds) ? rec.settledRunIds : [],
    pendingRunLedger: rec.pendingRunLedger ?? null,
  }),
  // v2 -> v3 (Weapon Aspects, Anomaly Artifacts, Synergy discovery archive)
  2: (rec) => ({
    ...rec,
    schemaVersion: 3,
    unlockedAspects: Array.isArray(rec.unlockedAspects)
      ? rec.unlockedAspects
      : [...BASE_WEAPON_ASPECT_IDS],
    selectedAspectsByWeapon:
      rec.selectedAspectsByWeapon && typeof rec.selectedAspectsByWeapon === 'object'
        ? rec.selectedAspectsByWeapon
        : { ...DEFAULT_ASPECT_BY_WEAPON },
    unlockedArtifacts: Array.isArray(rec.unlockedArtifacts)
      ? rec.unlockedArtifacts
      : [DEFAULT_ARTIFACT_ID],
    selectedArtifact:
      rec.selectedArtifact !== undefined ? rec.selectedArtifact : DEFAULT_ARTIFACT_ID,
    discoveredSynergies: Array.isArray(rec.discoveredSynergies)
      ? rec.discoveredSynergies
      : Array.isArray(rec.discoveredBoons)
      ? (rec.discoveredBoons as string[]).filter((id) => VALID_SYNERGY_IDS.has(id as BoonId))
      : [],
  }),
};

export interface ProfileValidationResult {
  profile: PlayerProfile;
  recovered: boolean;
  migrated: boolean;
}

/**
 * Validates, migrates, and repairs any parsed save payload into a safe current-schema PlayerProfile.
 */
export function migrateAndValidateProfile(
  raw: unknown,
  nowIso = new Date().toISOString()
): ProfileValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      profile: createDefaultPlayerProfile(nowIso),
      recovered: true,
      migrated: false,
    };
  }

  let record: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  let migrated = false;

  let version =
    typeof record.schemaVersion === 'number' && Number.isInteger(record.schemaVersion)
      ? record.schemaVersion
      : 0;

  if (version < 0) {
    version = 0;
    migrated = true;
  }

  while (version < PLAYER_PROFILE_SCHEMA_VERSION) {
    const migrator = SCHEMA_MIGRATIONS[version];
    if (migrator) {
      record = migrator(record);
    }
    version += 1;
    record.schemaVersion = version;
    migrated = true;
  }

  if (version > PLAYER_PROFILE_SCHEMA_VERSION) {
    migrated = true;
  }

  const defaults = createDefaultPlayerProfile(nowIso);
  const profileId =
    typeof record.profileId === 'string' && record.profileId.trim().length > 0
      ? record.profileId.trim()
      : ((migrated = true), defaults.profileId);

  const createdAt = sanitizeIsoTimestamp(record.createdAt, nowIso);
  const updatedAt = sanitizeIsoTimestamp(record.updatedAt, createdAt);

  const anomalyResidue = sanitizeNonNegInt(record.anomalyResidue, 0);
  const lifetimeAnomalyResidue = Math.max(
    anomalyResidue,
    sanitizeNonNegInt(record.lifetimeAnomalyResidue, anomalyResidue)
  );

  const unlockedWeapons = sanitizeUniqueEnumArray<WeaponId>(
    record.unlockedWeapons,
    VALID_WEAPONS,
    [DEFAULT_WEAPON_ID]
  );

  const rawSelectedWeapon = record.selectedWeapon;
  const hasValidSelectedWeapon =
    typeof rawSelectedWeapon === 'string' &&
    VALID_WEAPONS.has(rawSelectedWeapon as WeaponId) &&
    unlockedWeapons.includes(rawSelectedWeapon as WeaponId);
  const selectedWeapon: WeaponId = hasValidSelectedWeapon
    ? (rawSelectedWeapon as WeaponId)
    : DEFAULT_WEAPON_ID;
  if (!hasValidSelectedWeapon) {
    migrated = true;
  }

  const unlockedAspects = sanitizeUniqueEnumArray<WeaponAspectId>(
    record.unlockedAspects,
    VALID_ASPECTS,
    BASE_WEAPON_ASPECT_IDS
  );

  const selectedAspectsByWeapon: Record<WeaponId, WeaponAspectId> = {
    ...DEFAULT_ASPECT_BY_WEAPON,
  };
  if (
    record.selectedAspectsByWeapon &&
    typeof record.selectedAspectsByWeapon === 'object' &&
    !Array.isArray(record.selectedAspectsByWeapon)
  ) {
    const rawMap = record.selectedAspectsByWeapon as Record<string, unknown>;
    for (const wId of WEAPON_IDS) {
      const candidate = rawMap[wId];
      if (isValidAspectForWeapon(wId, candidate) && unlockedAspects.includes(candidate)) {
        selectedAspectsByWeapon[wId] = candidate;
      }
    }
  }

  const unlockedArtifacts = sanitizeUniqueEnumArray<ArtifactId>(
    record.unlockedArtifacts,
    VALID_ARTIFACTS,
    [DEFAULT_ARTIFACT_ID]
  );

  let selectedArtifact: ArtifactId | null = DEFAULT_ARTIFACT_ID;
  if (record.selectedArtifact === null) {
    selectedArtifact = null;
  } else if (
    typeof record.selectedArtifact === 'string' &&
    isValidArtifactId(record.selectedArtifact) &&
    unlockedArtifacts.includes(record.selectedArtifact)
  ) {
    selectedArtifact = record.selectedArtifact;
  }

  const permanentUpgrades = sanitizeUpgradeRanks(record.permanentUpgrades);

  const runsCompleted = sanitizeNonNegInt(record.runsCompleted, 0);
  const runsFailed = sanitizeNonNegInt(record.runsFailed, 0);
  const runsAbandoned = sanitizeNonNegInt(record.runsAbandoned, 0);
  const runsStarted = Math.max(
    sanitizeNonNegInt(record.runsStarted, 0),
    runsCompleted + runsFailed + runsAbandoned
  );

  const totalBossesDefeated = sanitizeNonNegInt(record.totalBossesDefeated, 0);
  const totalEnemiesDefeated = Math.max(
    sanitizeNonNegInt(record.totalEnemiesDefeated, 0),
    totalBossesDefeated
  );
  const totalChambersCleared = sanitizeNonNegInt(record.totalChambersCleared, 0);
  const highestChamberReached = sanitizeNonNegInt(record.highestChamberReached, 0);

  const discoveredEnemyTypes = sanitizeUniqueEnumArray<EnemyVariant>(
    record.discoveredEnemyTypes,
    VALID_ENEMY_VARIANTS
  );
  const discoveredBoons = sanitizeUniqueEnumArray<BoonId>(
    record.discoveredBoons,
    VALID_BOON_IDS
  );
  const discoveredSynergies = sanitizeUniqueEnumArray<BoonId>(
    record.discoveredSynergies,
    VALID_SYNERGY_IDS,
    discoveredBoons.filter((id) => VALID_SYNERGY_IDS.has(id))
  );
  const discoveredLoreIds = sanitizeUniqueEnumArray<string>(
    record.discoveredLoreIds,
    VALID_LORE_IDS
  );
  const readLoreIds = sanitizeUniqueEnumArray<string>(
    record.readLoreIds,
    VALID_LORE_IDS
  );
  const watchedCutsceneIds = sanitizeUniqueEnumArray<string>(
    record.watchedCutsceneIds,
    VALID_STORY_EPISODE_IDS
  );

  const totalRunPlaytimeSec = sanitizeNonNegFloat(record.totalRunPlaytimeSec, 0);
  const bestCompletionTimeSec =
    typeof record.bestCompletionTimeSec === 'number' &&
    Number.isFinite(record.bestCompletionTimeSec) &&
    record.bestCompletionTimeSec > 0
      ? Math.round(record.bestCompletionTimeSec * 100) / 100
      : null;

  const settledRunIds = sanitizeStringIdRing(record.settledRunIds, MAX_PERSISTED_SETTLED_RUN_IDS);
  const rawPendingLedger = record.pendingRunLedger;
  const pendingRunLedger = sanitizeRunRewardLedger(rawPendingLedger);
  if (rawPendingLedger !== null && rawPendingLedger !== undefined && pendingRunLedger === null) {
    // Corrupted pending ledger dropped safely without damaging the rest of the profile
    migrated = true;
  }

  const requiredKeys: Array<keyof PlayerProfile> = [
    'profileId',
    'schemaVersion',
    'createdAt',
    'updatedAt',
    'anomalyResidue',
    'lifetimeAnomalyResidue',
    'unlockedWeapons',
    'selectedWeapon',
    'unlockedAspects',
    'selectedAspectsByWeapon',
    'unlockedArtifacts',
    'selectedArtifact',
    'permanentUpgrades',
    'runsStarted',
    'runsCompleted',
    'runsFailed',
    'runsAbandoned',
    'totalEnemiesDefeated',
    'totalBossesDefeated',
    'totalChambersCleared',
    'highestChamberReached',
    'discoveredEnemyTypes',
    'discoveredBoons',
    'discoveredSynergies',
    'totalRunPlaytimeSec',
    'bestCompletionTimeSec',
    'settledRunIds',
    'pendingRunLedger',
  ];
  for (const key of requiredKeys) {
    if (!(key in record)) {
      migrated = true;
      break;
    }
  }

  return {
    profile: {
      profileId,
      schemaVersion: PLAYER_PROFILE_SCHEMA_VERSION,
      createdAt,
      updatedAt,
      anomalyResidue,
      lifetimeAnomalyResidue,
      unlockedWeapons,
      selectedWeapon,
      unlockedAspects,
      selectedAspectsByWeapon,
      unlockedArtifacts,
      selectedArtifact,
      permanentUpgrades,
      runsStarted,
      runsCompleted,
      runsFailed,
      runsAbandoned,
      totalEnemiesDefeated,
      totalBossesDefeated,
      totalChambersCleared,
      highestChamberReached,
      discoveredEnemyTypes,
      discoveredBoons,
      discoveredSynergies,
      discoveredLoreIds,
      readLoreIds,
      watchedCutsceneIds,
      totalRunPlaytimeSec,
      bestCompletionTimeSec,
      settledRunIds,
      pendingRunLedger,
    },
    recovered: false,
    migrated,
  };
}

interface ActiveRunSession {
  runId: string;
  ledger: RunRewardLedger;
  defeatedEnemyIds: Set<string>;
  clearedChambers: Set<number>;
  finalized: boolean;
  /** Baseline personal records captured at run start for accurate post-run record detection */
  baselineHighestChamber: number;
  baselineBestCompletionTimeSec: number | null;
  baselineRunsCompleted: number;
}

export interface PlayerProfileServiceOptions {
  storage?: ProfileStorageAdapter;
  now?: () => string;
  economyConfig?: ResidueEconomyConfig;
}

/**
 * Centralized persistent profile & Anomaly Residue settlement service.
 * Handles auto-load/create, safe persistence on discrete events only,
 * duplicate event suppression, durable cross-session settlement idempotency,
 * and automatic interrupted-run recovery on launch.
 */
export class PlayerProfileService {
  private readonly storage: ProfileStorageAdapter;
  private readonly now: () => string;
  private readonly economyConfig: ResidueEconomyConfig;
  private profile: PlayerProfile;
  private cachedSnapshot: PlayerProfile;
  private activeRun: ActiveRunSession | null = null;
  private readonly finalizedRunIds = new Set<string>();
  private purchaseTxInFlight = false;
  private lastRewardEvent: RewardEventSnapshot | null = null;
  private lastSettlementReceipt: RunSettlementReceipt | null = null;
  private lastRecoveredSettlement: RunSettlementReceipt | null = null;
  public readonly lastLoadStatus: 'created' | 'loaded' | 'migrated' | 'recovered';

  constructor(options: PlayerProfileServiceOptions = {}) {
    this.storage = options.storage ?? new BrowserLocalStorageAdapter();
    this.now = options.now ?? (() => new Date().toISOString());
    this.economyConfig = options.economyConfig ?? RESIDUE_ECONOMY_CONFIG;

    const raw = this.storage.loadRaw();
    let shouldPersistAfterLoad = false;

    if (raw === null) {
      this.profile = createDefaultPlayerProfile(this.now());
      this.lastLoadStatus = 'created';
      shouldPersistAfterLoad = true;
    } else {
      let parsed: unknown = null;
      let parseFailed = false;
      try {
        parsed = JSON.parse(raw);
      } catch {
        parseFailed = true;
      }

      if (parseFailed) {
        this.profile = createDefaultPlayerProfile(this.now());
        this.lastLoadStatus = 'recovered';
        shouldPersistAfterLoad = true;
      } else {
        const result = migrateAndValidateProfile(parsed, this.now());
        this.profile = result.profile;
        if (result.recovered) {
          this.lastLoadStatus = 'recovered';
          shouldPersistAfterLoad = true;
        } else if (result.migrated) {
          this.lastLoadStatus = 'migrated';
          shouldPersistAfterLoad = true;
        } else {
          this.lastLoadStatus = 'loaded';
        }
      }
    }

    // Hydrate in-memory settled ID set from durable persisted settledRunIds
    for (const id of this.profile.settledRunIds) {
      this.finalizedRunIds.add(id);
    }

    // Recover any interrupted run left pending from an unexpected reload/crash
    if (this.recoverPendingRunLedgerOnLaunch()) {
      shouldPersistAfterLoad = true;
    }

    this.cachedSnapshot = clonePlayerProfile(this.profile);
    if (shouldPersistAfterLoad) {
      this.persist();
    }
  }

  /**
   * Settles a persisted pendingRunLedger left behind by an unexpected reload or browser crash
   * using the 50% abandonment settlement policy, guarded by durable settledRunIds.
   */
  private recoverPendingRunLedgerOnLaunch(): boolean {
    const pending = this.profile.pendingRunLedger;
    if (!pending) return false;

    const runId = pending.runId;
    if (this.finalizedRunIds.has(runId) || pending.settlementStatus === 'settled') {
      // Already settled in a prior session — clear stale pointer without double-crediting
      this.profile.pendingRunLedger = null;
      return true;
    }

    const previousPermanentResidue = this.profile.anomalyResidue;
    const settlement = settleRunRewardLedger(
      pending,
      'abandoned',
      this.now(),
      pending.elapsedSecondsSnapshot,
      this.economyConfig
    );

    if (settlement.settledNow) {
      this.recordDurableSettledRunId(runId);
      this.profile.runsAbandoned += 1;
      this.profile.runsStarted = Math.max(
        this.profile.runsStarted,
        this.profile.runsCompleted + this.profile.runsFailed + this.profile.runsAbandoned
      );
      this.profile.anomalyResidue += settlement.settledResidue;
      this.profile.lifetimeAnomalyResidue += settlement.settledResidue;
      this.profile.totalRunPlaytimeSec = sanitizeNonNegFloat(
        this.profile.totalRunPlaytimeSec + pending.elapsedSecondsSnapshot,
        0
      );
      this.profile.pendingRunLedger = null;

      this.lastRecoveredSettlement = {
        runId,
        outcome: 'abandoned',
        durationSeconds: pending.elapsedSecondsSnapshot,
        ledger: cloneRunRewardLedger(pending),
        previousPermanentResidue,
        updatedPermanentResidue: this.profile.anomalyResidue,
        personalRecords: [],
        recoveredFromInterruption: true,
      };
      this.lastSettlementReceipt = this.lastRecoveredSettlement;
      return true;
    }

    this.profile.pendingRunLedger = null;
    return true;
  }

  private recordDurableSettledRunId(runId: string): void {
    this.finalizedRunIds.add(runId);
    if (!this.profile.settledRunIds.includes(runId)) {
      this.profile.settledRunIds.push(runId);
      if (this.profile.settledRunIds.length > MAX_PERSISTED_SETTLED_RUN_IDS) {
        this.profile.settledRunIds = this.profile.settledRunIds.slice(
          this.profile.settledRunIds.length - MAX_PERSISTED_SETTLED_RUN_IDS
        );
      }
    }
  }

  /**
   * Returns a safe cloned snapshot (cached until next discrete mutation for zero frame-loop overhead).
   */
  public getProfile(): PlayerProfile {
    return this.cachedSnapshot;
  }

  public getActiveRunId(): string | null {
    return this.activeRun && !this.activeRun.finalized ? this.activeRun.runId : null;
  }

  public getActiveRunLedger(): RunRewardLedger | null {
    if (!this.activeRun || this.activeRun.finalized) return null;
    return cloneRunRewardLedger(this.activeRun.ledger);
  }

  public getLastRewardEvent(): RewardEventSnapshot | null {
    return this.lastRewardEvent ? { ...this.lastRewardEvent } : null;
  }

  public getLastSettlementReceipt(): RunSettlementReceipt | null {
    if (!this.lastSettlementReceipt) return null;
    return {
      ...this.lastSettlementReceipt,
      ledger: cloneRunRewardLedger(this.lastSettlementReceipt.ledger),
      personalRecords: [...this.lastSettlementReceipt.personalRecords],
    };
  }

  public getLastRecoveredSettlement(): RunSettlementReceipt | null {
    if (!this.lastRecoveredSettlement) return null;
    return {
      ...this.lastRecoveredSettlement,
      ledger: cloneRunRewardLedger(this.lastRecoveredSettlement.ledger),
      personalRecords: [...this.lastRecoveredSettlement.personalRecords],
    };
  }

  private persist(): boolean {
    this.profile.updatedAt = this.now();
    this.cachedSnapshot = clonePlayerProfile(this.profile);
    try {
      const serialized = JSON.stringify(this.profile);
      return this.storage.saveRaw(serialized);
    } catch {
      return false;
    }
  }

  /**
   * Resolves the current profile's permanent upgrades into an immutable run-start modifier snapshot.
   */
  public getResolvedPermanentModifiers(): PermanentModifiers {
    return resolvePermanentModifiers(this.profile.permanentUpgrades);
  }

  public isWeaponUnlocked(weaponId: WeaponId): boolean {
    if (!isValidWeaponId(weaponId)) return false;
    if (weaponId === DEFAULT_WEAPON_ID) return true;
    return this.profile.unlockedWeapons.includes(weaponId);
  }

  public getSelectedWeapon(): WeaponId {
    const selected = this.profile.selectedWeapon;
    if (isValidWeaponId(selected) && this.isWeaponUnlocked(selected)) {
      return selected;
    }
    return DEFAULT_WEAPON_ID;
  }

  public isAspectUnlocked(aspectId: WeaponAspectId): boolean {
    if (!isValidWeaponAspectId(aspectId)) return false;
    if (WEAPON_ASPECT_CATALOG[aspectId].isBaseAspect) return true;
    return this.profile.unlockedAspects.includes(aspectId);
  }

  public getSelectedAspectForWeapon(weaponId: WeaponId): WeaponAspectId {
    const candidate = this.profile.selectedAspectsByWeapon?.[weaponId];
    if (candidate && isValidAspectForWeapon(weaponId, candidate) && this.isAspectUnlocked(candidate)) {
      return candidate;
    }
    return getDefaultAspectForWeapon(weaponId);
  }

  public isArtifactUnlocked(artifactId: ArtifactId): boolean {
    if (!isValidArtifactId(artifactId)) return false;
    if (ARTIFACT_CATALOG[artifactId].isStarter) return true;
    return this.profile.unlockedArtifacts.includes(artifactId);
  }

  public getSelectedArtifact(): ArtifactId | null {
    const selected = this.profile.selectedArtifact;
    if (selected === null) return null;
    if (isValidArtifactId(selected) && this.isArtifactUnlocked(selected)) {
      return selected;
    }
    return DEFAULT_ARTIFACT_ID;
  }

  /**
   * Captures an immutable weapon + aspect + artifact loadout snapshot for starting an official Anomaly Run.
   */
  public getRunLoadoutSnapshot(): RunLoadoutSnapshot {
    const weaponId = this.getSelectedWeapon();
    return createRunLoadoutSnapshot(
      weaponId,
      this.getSelectedAspectForWeapon(weaponId),
      this.getSelectedArtifact()
    );
  }

  /**
   * Unlocks a weapon in a single atomic transaction:
   * validates active-run prohibition, weapon ID, ownership, spendable Anomaly Residue,
   * deducts cost without touching lifetimeAnomalyResidue, and rolls back cleanly if persistence fails.
   */
  public unlockWeapon(weaponId: string): WeaponUnlockResult {
    const buildFailure = (
      errorCode: WeaponUnlockErrorCode,
      errorMessage: string
    ): WeaponUnlockResult => ({
      ok: false,
      errorCode,
      errorMessage,
      weaponId,
      costPaid: 0,
      previousBalance: this.profile.anomalyResidue,
      newBalance: this.profile.anomalyResidue,
      profile: this.cachedSnapshot,
    });

    if (this.purchaseTxInFlight) {
      return buildFailure(
        'transaction_in_progress',
        'Another Armory or Anchor transaction is currently in progress.'
      );
    }

    this.purchaseTxInFlight = true;
    try {
      if (this.activeRun && !this.activeRun.finalized) {
        return buildFailure(
          'active_run_in_progress',
          'Weapons cannot be unlocked during an active official Anomaly Run.'
        );
      }

      if (typeof weaponId !== 'string' || !isValidWeaponId(weaponId)) {
        return buildFailure('invalid_weapon_id', 'Unknown weapon identifier.');
      }

      if (this.isWeaponUnlocked(weaponId)) {
        return buildFailure(
          'already_unlocked',
          `${WEAPON_CATALOG[weaponId].name} is already unlocked.`
        );
      }

      const def = WEAPON_CATALOG[weaponId];
      const cost = Math.max(0, Math.floor(def.unlockCost));
      const previousBalance = this.profile.anomalyResidue;
      if (previousBalance < cost) {
        return buildFailure(
          'insufficient_residue',
          `Insufficient Anomaly Residue: requires ${cost}, have ${previousBalance}.`
        );
      }

      const newBalance = previousBalance - cost;
      if (newBalance < 0) {
        return buildFailure(
          'insufficient_residue',
          'Unlock rejected to prevent a negative Anomaly Residue balance.'
        );
      }

      const rollbackSnapshot = clonePlayerProfile(this.profile);
      this.profile.anomalyResidue = newBalance;
      this.profile.unlockedWeapons = [...this.profile.unlockedWeapons, weaponId];

      const persisted = this.persist();
      if (!persisted) {
        this.profile = rollbackSnapshot;
        this.cachedSnapshot = clonePlayerProfile(this.profile);
        return {
          ok: false,
          errorCode: 'persistence_failed',
          errorMessage:
            'Could not save weapon unlock to browser storage. Your Anomaly Residue was not spent.',
          weaponId,
          costPaid: 0,
          previousBalance,
          newBalance: previousBalance,
          profile: this.cachedSnapshot,
        };
      }

      return {
        ok: true,
        weaponId,
        costPaid: cost,
        previousBalance,
        newBalance,
        profile: this.cachedSnapshot,
      };
    } finally {
      this.purchaseTxInFlight = false;
    }
  }

  /**
   * Equips an unlocked weapon as the player's persistent loadout selection.
   * Prohibited while an official Anomaly Run is active.
   */
  public selectWeapon(weaponId: string): WeaponSelectResult {
    const previousWeaponId = this.getSelectedWeapon();
    const buildFailure = (
      errorCode: WeaponSelectErrorCode,
      errorMessage: string
    ): WeaponSelectResult => ({
      ok: false,
      errorCode,
      errorMessage,
      weaponId: previousWeaponId,
      previousWeaponId,
      profile: this.cachedSnapshot,
    });

    if (this.purchaseTxInFlight) {
      return buildFailure(
        'transaction_in_progress',
        'Another transaction is currently in progress.'
      );
    }

    this.purchaseTxInFlight = true;
    try {
      if (this.activeRun && !this.activeRun.finalized) {
        return buildFailure(
          'active_run_in_progress',
          'Weapon loadout cannot be changed during an active official Anomaly Run.'
        );
      }

      if (typeof weaponId !== 'string' || !isValidWeaponId(weaponId)) {
        return buildFailure('invalid_weapon_id', 'Unknown weapon identifier.');
      }

      if (!this.isWeaponUnlocked(weaponId)) {
        return buildFailure(
          'weapon_locked',
          `${WEAPON_CATALOG[weaponId].name} must be unlocked in The Armory before equipping.`
        );
      }

      if (this.profile.selectedWeapon === weaponId) {
        return {
          ok: true,
          weaponId,
          previousWeaponId,
          profile: this.cachedSnapshot,
        };
      }

      const rollbackSnapshot = clonePlayerProfile(this.profile);
      this.profile.selectedWeapon = weaponId;

      const persisted = this.persist();
      if (!persisted) {
        this.profile = rollbackSnapshot;
        this.cachedSnapshot = clonePlayerProfile(this.profile);
        return buildFailure(
          'persistence_failed',
          'Could not save weapon selection to browser storage.'
        );
      }

      return {
        ok: true,
        weaponId,
        previousWeaponId,
        profile: this.cachedSnapshot,
      };
    } finally {
      this.purchaseTxInFlight = false;
    }
  }

  /**
   * Permanently unlocks an alternate Weapon Aspect in a single atomic transaction.
   * Requires the parent weapon to be unlocked first and sufficient Anomaly Residue.
   */
  public unlockWeaponAspect(aspectId: string): AspectUnlockResult {
    const buildFailure = (
      errorCode: AspectUnlockErrorCode,
      errorMessage: string
    ): AspectUnlockResult => ({
      ok: false,
      errorCode,
      errorMessage,
      aspectId,
      costPaid: 0,
      previousBalance: this.profile.anomalyResidue,
      newBalance: this.profile.anomalyResidue,
      profile: this.cachedSnapshot,
    });

    if (this.purchaseTxInFlight) {
      return buildFailure('transaction_in_progress', 'Another transaction is currently in progress.');
    }

    this.purchaseTxInFlight = true;
    try {
      if (this.activeRun && !this.activeRun.finalized) {
        return buildFailure(
          'active_run_in_progress',
          'Weapon Aspects cannot be unlocked during an active official Anomaly Run.'
        );
      }

      if (typeof aspectId !== 'string' || !isValidWeaponAspectId(aspectId)) {
        return buildFailure('invalid_aspect_id', 'Unknown Weapon Aspect identifier.');
      }

      const def = WEAPON_ASPECT_CATALOG[aspectId];
      if (!this.isWeaponUnlocked(def.weaponId)) {
        return buildFailure(
          'weapon_locked',
          `Unlock ${WEAPON_CATALOG[def.weaponId].name} before unlocking ${def.name}.`
        );
      }

      if (this.isAspectUnlocked(aspectId)) {
        return buildFailure('already_unlocked', `${def.name} is already unlocked.`);
      }

      const cost = def.unlockCostResidue;
      const previousBalance = this.profile.anomalyResidue;
      if (previousBalance < cost) {
        return buildFailure(
          'insufficient_residue',
          `Insufficient Anomaly Residue: requires ${cost}, have ${previousBalance}.`
        );
      }

      const rollback = clonePlayerProfile(this.profile);
      const newBalance = previousBalance - cost;
      this.profile.anomalyResidue = newBalance;
      this.profile.unlockedAspects.push(aspectId);
      // Automatically equip the newly unlocked Aspect for convenience
      this.profile.selectedAspectsByWeapon[def.weaponId] = aspectId;

      if (!this.persist()) {
        this.profile = rollback;
        this.cachedSnapshot = clonePlayerProfile(this.profile);
        return buildFailure(
          'persistence_failed',
          'Could not save Aspect unlock to storage. Your Anomaly Residue was not spent.'
        );
      }

      return {
        ok: true,
        aspectId,
        costPaid: cost,
        previousBalance,
        newBalance,
        profile: this.cachedSnapshot,
      };
    } finally {
      this.purchaseTxInFlight = false;
    }
  }

  /**
   * Equips an unlocked Weapon Aspect for a specific weapon.
   */
  public selectWeaponAspect(weaponId: WeaponId, aspectId: string): AspectSelectResult {
    const currentAspect = this.getSelectedAspectForWeapon(weaponId);
    const buildFailure = (
      errorCode: AspectSelectErrorCode,
      errorMessage: string
    ): AspectSelectResult => ({
      ok: false,
      errorCode,
      errorMessage,
      weaponId,
      aspectId: currentAspect,
      profile: this.cachedSnapshot,
    });

    if (this.purchaseTxInFlight) {
      return buildFailure('transaction_in_progress', 'Another transaction is currently in progress.');
    }

    this.purchaseTxInFlight = true;
    try {
      if (this.activeRun && !this.activeRun.finalized) {
        return buildFailure(
          'active_run_in_progress',
          'Weapon Aspects cannot be swapped during an active official Anomaly Run.'
        );
      }

      if (typeof aspectId !== 'string' || !isValidWeaponAspectId(aspectId)) {
        return buildFailure('invalid_aspect_id', 'Unknown Weapon Aspect identifier.');
      }

      if (!isValidAspectForWeapon(weaponId, aspectId)) {
        return buildFailure('weapon_mismatch', 'Selected Aspect does not belong to this weapon.');
      }

      if (!this.isAspectUnlocked(aspectId)) {
        return buildFailure('aspect_locked', `${WEAPON_ASPECT_CATALOG[aspectId].name} is locked.`);
      }

      if (this.profile.selectedAspectsByWeapon[weaponId] === aspectId) {
        return { ok: true, weaponId, aspectId, profile: this.cachedSnapshot };
      }

      const rollback = clonePlayerProfile(this.profile);
      this.profile.selectedAspectsByWeapon[weaponId] = aspectId;

      if (!this.persist()) {
        this.profile = rollback;
        this.cachedSnapshot = clonePlayerProfile(this.profile);
        return buildFailure('persistence_failed', 'Could not save Aspect selection.');
      }

      return { ok: true, weaponId, aspectId, profile: this.cachedSnapshot };
    } finally {
      this.purchaseTxInFlight = false;
    }
  }

  /**
   * Permanently unlocks an Anomaly Artifact using spendable Anomaly Residue.
   */
  public unlockArtifact(artifactId: string): ArtifactUnlockResult {
    const buildFailure = (
      errorCode: ArtifactUnlockErrorCode,
      errorMessage: string
    ): ArtifactUnlockResult => ({
      ok: false,
      errorCode,
      errorMessage,
      artifactId,
      costPaid: 0,
      previousBalance: this.profile.anomalyResidue,
      newBalance: this.profile.anomalyResidue,
      profile: this.cachedSnapshot,
    });

    if (this.purchaseTxInFlight) {
      return buildFailure('transaction_in_progress', 'Another transaction is currently in progress.');
    }

    this.purchaseTxInFlight = true;
    try {
      if (this.activeRun && !this.activeRun.finalized) {
        return buildFailure(
          'active_run_in_progress',
          'Artifacts cannot be unlocked during an active official Anomaly Run.'
        );
      }

      if (typeof artifactId !== 'string' || !isValidArtifactId(artifactId)) {
        return buildFailure('invalid_artifact_id', 'Unknown Artifact identifier.');
      }

      const def = ARTIFACT_CATALOG[artifactId];
      if (this.isArtifactUnlocked(artifactId)) {
        return buildFailure('already_unlocked', `${def.name} is already unlocked.`);
      }

      const cost = def.unlockCostResidue;
      const previousBalance = this.profile.anomalyResidue;
      if (previousBalance < cost) {
        return buildFailure(
          'insufficient_residue',
          `Insufficient Anomaly Residue: requires ${cost}, have ${previousBalance}.`
        );
      }

      const rollback = clonePlayerProfile(this.profile);
      const newBalance = previousBalance - cost;
      this.profile.anomalyResidue = newBalance;
      this.profile.unlockedArtifacts.push(artifactId);
      this.profile.selectedArtifact = artifactId;

      if (!this.persist()) {
        this.profile = rollback;
        this.cachedSnapshot = clonePlayerProfile(this.profile);
        return buildFailure(
          'persistence_failed',
          'Could not save Artifact unlock to storage. Your Anomaly Residue was not spent.'
        );
      }

      return {
        ok: true,
        artifactId,
        costPaid: cost,
        previousBalance,
        newBalance,
        profile: this.cachedSnapshot,
      };
    } finally {
      this.purchaseTxInFlight = false;
    }
  }

  /**
   * Equips an unlocked Anomaly Artifact (or null to unequip) for the next official Anomaly Run.
   */
  public selectArtifact(artifactId: string | null): ArtifactSelectResult {
    const current = this.getSelectedArtifact();
    const buildFailure = (
      errorCode: ArtifactSelectErrorCode,
      errorMessage: string
    ): ArtifactSelectResult => ({
      ok: false,
      errorCode,
      errorMessage,
      artifactId: current,
      profile: this.cachedSnapshot,
    });

    if (this.purchaseTxInFlight) {
      return buildFailure('transaction_in_progress', 'Another transaction is currently in progress.');
    }

    this.purchaseTxInFlight = true;
    try {
      if (this.activeRun && !this.activeRun.finalized) {
        return buildFailure(
          'active_run_in_progress',
          'Artifacts cannot be swapped during an active official Anomaly Run.'
        );
      }

      if (artifactId !== null) {
        if (typeof artifactId !== 'string' || !isValidArtifactId(artifactId)) {
          return buildFailure('invalid_artifact_id', 'Unknown Artifact identifier.');
        }
        if (!this.isArtifactUnlocked(artifactId)) {
          return buildFailure('artifact_locked', `${ARTIFACT_CATALOG[artifactId].name} is locked.`);
        }
      }

      if (this.profile.selectedArtifact === artifactId) {
        return { ok: true, artifactId, profile: this.cachedSnapshot };
      }

      const rollback = clonePlayerProfile(this.profile);
      this.profile.selectedArtifact = artifactId;

      if (!this.persist()) {
        this.profile = rollback;
        this.cachedSnapshot = clonePlayerProfile(this.profile);
        return buildFailure('persistence_failed', 'Could not save Artifact selection.');
      }

      return { ok: true, artifactId, profile: this.cachedSnapshot };
    } finally {
      this.purchaseTxInFlight = false;
    }
  }

  /**
   * Purchases the next rank of a permanent upgrade in a single logical transaction.
   * Validates active-run prohibition, upgrade ID, rank bounds, expectedCurrentRank guard,
   * spendable Anomaly Residue, and durable persistence with atomic rollback on storage failure.
   * Never reduces lifetimeAnomalyResidue or permits negative balances.
   */
  public purchasePermanentUpgrade(
    upgradeId: string,
    expectedCurrentRank?: number
  ): UpgradePurchaseResult {
    const buildFailure = (
      errorCode: UpgradePurchaseErrorCode,
      errorMessage: string,
      currentRank = 0
    ): UpgradePurchaseResult => ({
      ok: false,
      errorCode,
      errorMessage,
      upgradeId,
      previousRank: currentRank,
      newRank: currentRank,
      costPaid: 0,
      previousBalance: this.profile.anomalyResidue,
      newBalance: this.profile.anomalyResidue,
      profile: this.cachedSnapshot,
    });

    if (this.purchaseTxInFlight) {
      return buildFailure(
        'transaction_in_progress',
        'Another upgrade transaction is currently in progress.'
      );
    }

    this.purchaseTxInFlight = true;
    try {
      if (this.activeRun && !this.activeRun.finalized) {
        return buildFailure(
          'active_run_in_progress',
          'Permanent upgrades cannot be purchased during an active official Anomaly Run.'
        );
      }

      if (typeof upgradeId !== 'string' || !isValidPermanentUpgradeId(upgradeId)) {
        return buildFailure('invalid_upgrade_id', 'Unknown permanent upgrade identifier.');
      }

      const def = PERMANENT_UPGRADE_CATALOG[upgradeId];
      const currentRank = getUpgradeRank(this.profile.permanentUpgrades, upgradeId);

      if (currentRank >= def.maxRank) {
        return buildFailure(
          'already_max_rank',
          `${def.name} has already reached maximum rank (${def.maxRank}).`,
          currentRank
        );
      }

      if (
        expectedCurrentRank !== undefined &&
        (!Number.isInteger(expectedCurrentRank) || expectedCurrentRank !== currentRank)
      ) {
        return buildFailure(
          'stale_rank',
          `${def.name} rank changed before this request completed.`,
          currentRank
        );
      }

      const cost = getNextUpgradeCost(upgradeId, currentRank);
      if (cost === null || cost <= 0) {
        return buildFailure(
          'already_max_rank',
          `${def.name} has no further ranks available.`,
          currentRank
        );
      }

      const previousBalance = this.profile.anomalyResidue;
      if (previousBalance < cost) {
        return buildFailure(
          'insufficient_residue',
          `Insufficient Anomaly Residue: requires ${cost}, have ${previousBalance}.`,
          currentRank
        );
      }

      const newBalance = previousBalance - cost;
      if (newBalance < 0) {
        return buildFailure(
          'insufficient_residue',
          'Purchase rejected to prevent a negative Anomaly Residue balance.',
          currentRank
        );
      }

      const nextRank = currentRank + 1;
      const rollbackSnapshot = clonePlayerProfile(this.profile);

      this.profile.anomalyResidue = newBalance;
      this.profile.permanentUpgrades[upgradeId] = nextRank;

      const persisted = this.persist();
      if (!persisted) {
        // Explicit atomic rollback when durable storage fails
        this.profile = rollbackSnapshot;
        this.cachedSnapshot = clonePlayerProfile(this.profile);
        return {
          ok: false,
          errorCode: 'persistence_failed',
          errorMessage:
            'Could not save permanent upgrade to browser storage. Your Anomaly Residue was not spent.',
          upgradeId,
          previousRank: currentRank,
          newRank: currentRank,
          costPaid: 0,
          previousBalance,
          newBalance: previousBalance,
          profile: this.cachedSnapshot,
        };
      }

      return {
        ok: true,
        upgradeId,
        previousRank: currentRank,
        newRank: nextRank,
        costPaid: cost,
        previousBalance,
        newBalance,
        profile: this.cachedSnapshot,
      };
    } finally {
      this.purchaseTxInFlight = false;
    }
  }

  /**
   * Begins tracking an official Anomaly Run and creates a fresh temporary RunRewardLedger
   * capturing the run-start Residue Affinity snapshot for settlement & reload recovery.
   * Returns null and records nothing for direct arena tests or Classic Broken Chapel.
   */
  public beginRun(
    mode: EncounterMode,
    priorElapsedSec = 0,
    explicitRunId?: string,
    permanentModifiersSnapshot?: PermanentModifiers
  ): string | null {
    // If an official run was still open without finalizing, close it cleanly as abandoned first
    if (this.activeRun && !this.activeRun.finalized) {
      this.finalizeRun(this.activeRun.runId, 'abandoned', priorElapsedSec);
    }

    if (!isOfficialProgressionMode(mode)) {
      return null;
    }

    const runId = explicitRunId ?? generateRunId();
    // Guard against reusing an already-settled runId (including across reloads!)
    if (this.finalizedRunIds.has(runId) || this.profile.settledRunIds.includes(runId)) {
      return null;
    }

    const baselineHighestChamber = this.profile.highestChamberReached;
    const baselineBestCompletionTimeSec = this.profile.bestCompletionTimeSec;
    const baselineRunsCompleted = this.profile.runsCompleted;

    const resolvedMods =
      permanentModifiersSnapshot ?? resolvePermanentModifiers(this.profile.permanentUpgrades);
    const ledger = createRunRewardLedger(runId, {
      residueAffinityRank: resolvedMods.ranks.residue_affinity,
      residueAffinityBonusRate: resolvedMods.residueAffinityBonusRate,
    });

    this.activeRun = {
      runId,
      ledger,
      defeatedEnemyIds: new Set<string>(),
      clearedChambers: new Set<number>(),
      finalized: false,
      baselineHighestChamber,
      baselineBestCompletionTimeSec,
      baselineRunsCompleted,
    };
    this.lastRewardEvent = null;

    this.profile.runsStarted += 1;
    if (this.profile.highestChamberReached < 1) {
      this.profile.highestChamberReached = 1;
    }
    this.profile.pendingRunLedger = cloneRunRewardLedger(ledger);
    this.persist();
    return runId;
  }

  /**
   * Updates highestChamberReached when entering a deeper chamber during an official run.
   * Persists recovery snapshot at this discrete chamber transition milestone.
   */
  public recordChamberEntered(
    runId: string | null,
    chamberNumber: number,
    elapsedSeconds = 0
  ): boolean {
    if (!runId || !this.activeRun || this.activeRun.finalized || this.activeRun.runId !== runId) {
      return false;
    }
    const cleanChamber = sanitizeNonNegInt(chamberNumber, 0);
    let ledgerChanged = false;
    if (cleanChamber > this.activeRun.ledger.highestChamberReached) {
      this.activeRun.ledger.highestChamberReached = cleanChamber;
      ledgerChanged = true;
    }
    if (Number.isFinite(elapsedSeconds) && elapsedSeconds > this.activeRun.ledger.elapsedSecondsSnapshot) {
      this.activeRun.ledger.elapsedSecondsSnapshot = Math.round(elapsedSeconds * 100) / 100;
      ledgerChanged = true;
    }

    let profileHighestChanged = false;
    if (cleanChamber > this.profile.highestChamberReached) {
      this.profile.highestChamberReached = cleanChamber;
      profileHighestChanged = true;
    }

    if (ledgerChanged || profileHighestChanged) {
      this.profile.pendingRunLedger = cloneRunRewardLedger(this.activeRun.ledger);
      this.persist();
    }
    return profileHighestChanged;
  }

  /**
   * Records a single enemy (or boss) defeat in the active official run and credits
   * mutually exclusive Anomaly Residue to the active RunRewardLedger (separate from permanent balance).
   * Deduplicated by enemyInstanceId so repeated hit ticks/events can never inflate counts or rewards.
   */
  public recordEnemyDefeated(
    runId: string | null,
    enemyInstanceId: string,
    variant: EnemyVariant,
    isBoss: boolean,
    elapsedSeconds = 0
  ): boolean {
    if (!runId || !this.activeRun || this.activeRun.finalized || this.activeRun.runId !== runId) {
      return false;
    }
    if (!enemyInstanceId || this.activeRun.defeatedEnemyIds.has(enemyInstanceId)) {
      return false;
    }

    const effectiveVariant: EnemyVariant =
      isBoss && classifyEnemyRewardTier(variant) !== 'boss' ? 'fractured_boss' : variant;
    const ledgerRes = applyEnemyDefeatToLedger(
      this.activeRun.ledger,
      enemyInstanceId,
      effectiveVariant,
      elapsedSeconds,
      this.economyConfig
    );
    if (!ledgerRes.applied) {
      return false;
    }

    this.activeRun.defeatedEnemyIds.add(enemyInstanceId);
    this.profile.totalEnemiesDefeated += 1;
    if (ledgerRes.tier === 'boss') {
      this.profile.totalBossesDefeated += 1;
    }
    if (
      VALID_ENEMY_VARIANTS.has(variant) &&
      !this.profile.discoveredEnemyTypes.includes(variant)
    ) {
      this.profile.discoveredEnemyTypes.push(variant);
    }

    this.lastRewardEvent = {
      kind: ledgerRes.tier,
      delta: ledgerRes.delta,
      totalEarnedResidue: this.activeRun.ledger.totalEarnedResidue,
    };

    // Persist updated recovery ledger at this discrete combat milestone
    this.profile.pendingRunLedger = cloneRunRewardLedger(this.activeRun.ledger);
    this.persist();
    return true;
  }

  /**
   * Records clearing a chamber during an official run and credits chamber-clear Residue
   * to the active RunRewardLedger. Deduplicated by chamberNumber within the run.
   */
  public recordChamberCleared(
    runId: string | null,
    chamberNumber: number,
    elapsedSeconds = 0
  ): boolean {
    if (!runId || !this.activeRun || this.activeRun.finalized || this.activeRun.runId !== runId) {
      return false;
    }
    const cleanChamber = sanitizeNonNegInt(chamberNumber, 0);
    if (cleanChamber <= 0 || this.activeRun.clearedChambers.has(cleanChamber)) {
      return false;
    }

    const ledgerRes = applyChamberClearToLedger(
      this.activeRun.ledger,
      cleanChamber,
      elapsedSeconds,
      this.economyConfig
    );
    if (!ledgerRes.applied) {
      return false;
    }

    this.activeRun.clearedChambers.add(cleanChamber);
    this.profile.totalChambersCleared += 1;
    if (cleanChamber > this.profile.highestChamberReached) {
      this.profile.highestChamberReached = cleanChamber;
    }

    this.lastRewardEvent = {
      kind: 'chamber',
      delta: ledgerRes.delta,
      totalEarnedResidue: this.activeRun.ledger.totalEarnedResidue,
    };

    // Persist updated recovery ledger at this discrete chamber-clear milestone
    this.profile.pendingRunLedger = cloneRunRewardLedger(this.activeRun.ledger);
    this.persist();
    return true;
  }

  /**
   * M9.4: Records a deduplicated special-chamber Residue reward (Anomaly Cache, Fracture Trial, Elite Hunt)
   * tied strictly to the active official runId.
   */
  public recordSpecialEventResidue(
    runId: string | null,
    eventKey: string,
    amount: number,
    elapsedSeconds = 0
  ): boolean {
    if (!runId || !this.activeRun || this.activeRun.finalized || this.activeRun.runId !== runId) {
      return false;
    }
    const ledgerRes = applySpecialEventResidueToLedger(
      this.activeRun.ledger,
      eventKey,
      amount,
      elapsedSeconds
    );
    if (!ledgerRes.applied) {
      return false;
    }
    this.lastRewardEvent = {
      kind: 'event',
      delta: ledgerRes.delta,
      totalEarnedResidue: this.activeRun.ledger.totalEarnedResidue,
    };
    this.profile.pendingRunLedger = cloneRunRewardLedger(this.activeRun.ledger);
    this.persist();
    return true;
  }

  /**
   * Records selecting a Boon during an official run and adds it to discoveredBoons if new.
   * Only writes to storage if a new Boon was discovered.
   */
  public recordBoonSelected(runId: string | null, boonId: BoonId): boolean {
    if (!runId || !this.activeRun || this.activeRun.finalized || this.activeRun.runId !== runId) {
      return false;
    }
    if (!VALID_BOON_IDS.has(boonId)) {
      return false;
    }
    let changed = false;
    if (!this.profile.discoveredBoons.includes(boonId)) {
      this.profile.discoveredBoons.push(boonId);
      changed = true;
    }
    if (VALID_SYNERGY_IDS.has(boonId) && !this.profile.discoveredSynergies.includes(boonId)) {
      this.profile.discoveredSynergies.push(boonId);
      changed = true;
    }
    if (!changed) {
      return false;
    }

    this.persist();
    return true;
  }

  /**
   * Records discovering a lore entry (e.g. Chamber Event fragment, sector visit, or Chapel relic).
   * Persists only if the lore entry ID is valid and newly discovered.
   */
  public recordLoreDiscovery(loreId: string): boolean {
    if (!VALID_LORE_IDS.has(loreId)) {
      return false;
    }
    if (!Array.isArray(this.profile.discoveredLoreIds)) {
      this.profile.discoveredLoreIds = [];
    }
    if (this.profile.discoveredLoreIds.includes(loreId)) {
      return false;
    }
    this.profile.discoveredLoreIds.push(loreId);
    this.persist();
    return true;
  }

  /**
   * Marks an unlocked lore entry as read so unread indicators stay accurate across reloads.
   */
  public markLoreRead(loreId: string): boolean {
    if (!VALID_LORE_IDS.has(loreId)) {
      return false;
    }
    if (!Array.isArray(this.profile.readLoreIds)) {
      this.profile.readLoreIds = [];
    }
    if (this.profile.readLoreIds.includes(loreId)) {
      return false;
    }
    this.profile.readLoreIds.push(loreId);
    this.persist();
    return true;
  }

  /**
   * Marks a story cutscene episode as watched so auto-play prologues/boss intros
   * do not interrupt returning runs and theater progress persists across reloads.
   */
  public recordCutsceneWatched(episodeId: string): boolean {
    if (!VALID_STORY_EPISODE_IDS.has(episodeId)) {
      return false;
    }
    if (!Array.isArray(this.profile.watchedCutsceneIds)) {
      this.profile.watchedCutsceneIds = [];
    }
    if (this.profile.watchedCutsceneIds.includes(episodeId)) {
      return false;
    }
    this.profile.watchedCutsceneIds.push(episodeId);
    this.persist();
    return true;
  }

  /**
   * Idempotently finalizes an official run as 'completed', 'failed', or 'abandoned',
   * settles the RunRewardLedger into permanent anomalyResidue & lifetimeAnomalyResidue,
   * and persists the settled runId so duplicate payouts cannot occur across sessions.
   */
  public finalizeRun(
    runId: string | null,
    outcome: RunFinalizationOutcome,
    elapsedSeconds: number
  ): boolean {
    if (!runId || this.finalizedRunIds.has(runId) || this.profile.settledRunIds.includes(runId)) {
      return false;
    }
    if (!this.activeRun || this.activeRun.runId !== runId || this.activeRun.finalized) {
      return false;
    }

    const session = this.activeRun;
    session.finalized = true;
    this.activeRun = null;

    const cleanElapsed = sanitizeNonNegFloat(elapsedSeconds, 0);
    const previousPermanentResidue = this.profile.anomalyResidue;
    const settledAt = this.now();

    const settlement = settleRunRewardLedger(
      session.ledger,
      outcome,
      settledAt,
      cleanElapsed,
      this.economyConfig
    );

    this.recordDurableSettledRunId(runId);

    if (outcome === 'completed') {
      this.profile.runsCompleted += 1;
    } else if (outcome === 'failed') {
      this.profile.runsFailed += 1;
    } else {
      this.profile.runsAbandoned += 1;
    }

    this.profile.anomalyResidue += settlement.settledResidue;
    this.profile.lifetimeAnomalyResidue += settlement.settledResidue;
    this.profile.pendingRunLedger = null;

    this.profile.totalRunPlaytimeSec = sanitizeNonNegFloat(
      this.profile.totalRunPlaytimeSec + cleanElapsed,
      0
    );

    const personalRecords: RunPersonalRecord[] = [];
    if (outcome === 'completed') {
      if (session.baselineRunsCompleted === 0) {
        personalRecords.push({
          id: 'first_clear',
          label: 'First Anomaly Clear',
          detail: 'Shattered The Fractured Prime',
        });
      }
      if (cleanElapsed > 0) {
        const prevBest = session.baselineBestCompletionTimeSec;
        if (prevBest === null || cleanElapsed < prevBest) {
          this.profile.bestCompletionTimeSec = cleanElapsed;
          if (prevBest !== null) {
            personalRecords.push({
              id: 'best_clear_time',
              label: 'New Best Clear Time',
              detail: `${Math.floor(cleanElapsed / 60)}:${Math.floor(cleanElapsed % 60)
                .toString()
                .padStart(2, '0')}`,
            });
          }
        }
      }
    }

    if (
      session.baselineHighestChamber > 0 &&
      session.ledger.highestChamberReached > session.baselineHighestChamber
    ) {
      personalRecords.push({
        id: 'highest_chamber',
        label: 'New Deepest Sector',
        detail: `Reached Chamber ${session.ledger.highestChamberReached}`,
      });
    }

    this.lastSettlementReceipt = {
      runId,
      outcome,
      durationSeconds: cleanElapsed,
      ledger: cloneRunRewardLedger(session.ledger),
      previousPermanentResidue,
      updatedPermanentResidue: this.profile.anomalyResidue,
      personalRecords,
      recoveredFromInterruption: false,
    };

    this.persist();
    return true;
  }

  /**
   * Abandons the currently active official run, if any. Safe to call repeatedly.
   */
  public abandonActiveRun(elapsedSeconds: number): boolean {
    if (!this.activeRun || this.activeRun.finalized) {
      return false;
    }
    return this.finalizeRun(this.activeRun.runId, 'abandoned', elapsedSeconds);
  }

  /**
   * Development-only reset: wipes persisted profile, settled IDs, pending ledger,
   * and permanent Residue back to clean defaults.
   */
  public resetProfile(): PlayerProfile {
    this.activeRun = null;
    this.finalizedRunIds.clear();
    this.lastRewardEvent = null;
    this.lastSettlementReceipt = null;
    this.lastRecoveredSettlement = null;
    this.storage.clear();
    this.profile = createDefaultPlayerProfile(this.now());
    this.persist();
    return this.cachedSnapshot;
  }
}
