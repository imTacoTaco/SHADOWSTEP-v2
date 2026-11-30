/**
 * SHADOWSTEP — M8.2 Anomaly Residue Economy Configuration & Run Reward Ledger.
 *
 * Pure, decoupled economy rules and per-run reward ledger.
 * Centralizes all Anomaly Residue reward values and settlement policies so balancing
 * changes require editing a single configuration object.
 */

import type {
  ActiveBoon,
  ActiveCorruptionModifier,
  ArtifactId,
  BoonId,
  DeathLogSummary,
  EnemyVariant,
  WeaponAspectId,
  WeaponId,
} from './types';

export type EnemyRewardTier = 'standard' | 'elite' | 'boss';

export type SettlementOutcome = 'completed' | 'failed' | 'abandoned';

export type LedgerSettlementStatus = 'pending' | 'settled';

export interface ResidueEconomyConfig {
  readonly enemyRewards: Readonly<Record<EnemyRewardTier, number>>;
  readonly chamberCleared: number;
  readonly runCompletionBonus: number;
  readonly settlementRetentionRates: Readonly<Record<SettlementOutcome, number>>;
}

/**
 * Centralized Anomaly Residue economy tuning.
 * All gameplay reward calculations MUST reference this configuration.
 */
export const RESIDUE_ECONOMY_CONFIG: ResidueEconomyConfig = Object.freeze({
  enemyRewards: Object.freeze({
    standard: 1,
    elite: 5,
    boss: 30,
  }),
  chamberCleared: 10,
  runCompletionBonus: 50,
  settlementRetentionRates: Object.freeze({
    completed: 1.0,
    failed: 1.0,
    abandoned: 0.5,
  }),
});

/**
 * Mutually exclusive enemy reward tier classification.
 * Bosses and elites never also receive standard enemy rewards.
 */
export function classifyEnemyRewardTier(variant: EnemyVariant): EnemyRewardTier {
  if (
    variant === 'fractured_boss' ||
    variant === 'exemplar' ||
    variant === 'architect' ||
    variant === 'devourer'
  ) {
    return 'boss';
  }
  if (variant === 'warden' || variant === 'fractured' || variant === 'bulwark') {
    return 'elite';
  }
  return 'standard';
}

export interface RunRewardLedger {
  runId: string;
  standardEnemiesDefeated: number;
  standardEnemyResidue: number;
  eliteEnemiesDefeated: number;
  eliteEnemyResidue: number;
  bossesDefeated: number;
  bossResidue: number;
  chambersCleared: number;
  chamberClearResidue: number;
  /** M9.4: Bonus Residue earned from Fracture Trials, Anomaly Caches, and Elite Hunts */
  specialEventResidue: number;
  highestChamberReached: number;
  completionBonus: number;
  totalEarnedResidue: number;
  /** M8.3: Run-start Residue Affinity snapshot persisted for interrupted-run recovery */
  residueAffinityRank: number;
  residueAffinityBonusRate: number;
  /** Retained Residue after outcome policy (100% or 50% floored), before Affinity bonus */
  baseRetainedResidue: number;
  /** floor(baseRetainedResidue * residueAffinityBonusRate) */
  affinityBonusResidue: number;
  settledResidue: number;
  settlementStatus: LedgerSettlementStatus;
  settlementOutcome: SettlementOutcome | null;
  settledAt: string | null;
  /** Deduplication guards persisted at discrete milestones for reload recovery safety */
  defeatedEnemyIds: string[];
  clearedChamberNumbers: number[];
  recordedEventIds: string[];
  elapsedSecondsSnapshot: number;
}

export interface ResidueGainFeedback {
  seq: number;
  amount: number;
  label: string;
  tier: 'standard' | 'elite' | 'chamber' | 'boss' | 'completion' | 'event';
  /** Remaining display opacity/progress [0..1] */
  opacity: number;
}

export interface RunPersonalRecord {
  id: 'first_clear' | 'highest_chamber' | 'best_clear_time' | 'highest_residue';
  label: string;
  detail: string;
}

export interface OfficialRunResults {
  runId: string;
  runSeed?: number;
  outcome: 'completed' | 'failed';
  weaponId: WeaponId;
  weaponName: string;
  aspectId?: WeaponAspectId;
  aspectName?: string;
  artifactId?: ArtifactId | null;
  artifactName?: string;
  chambersReached: number;
  chambersTotal: number;
  chambersCleared: number;
  standardEnemiesDefeated: number;
  elitesDefeated: number;
  bossesDefeated: number;
  totalEnemiesDefeated: number;
  durationSeconds: number;
  damageDealt?: number;
  maxCombo?: number;
  acquiredBoons: ActiveBoon[];
  activatedSynergies?: BoonId[];
  activeCorruptions?: ActiveCorruptionModifier[];
  ledger: RunRewardLedger;
  previousPermanentResidue: number;
  updatedPermanentResidue: number;
  personalRecords: RunPersonalRecord[];
  deathLog: DeathLogSummary | null;
}

export interface CreateRunRewardLedgerOptions {
  residueAffinityRank?: number;
  residueAffinityBonusRate?: number;
}

export function createRunRewardLedger(
  runId: string,
  options: CreateRunRewardLedgerOptions = {}
): RunRewardLedger {
  const cleanRank =
    typeof options.residueAffinityRank === 'number' &&
    Number.isFinite(options.residueAffinityRank) &&
    options.residueAffinityRank > 0
      ? Math.min(5, Math.floor(options.residueAffinityRank))
      : 0;
  const cleanRate =
    typeof options.residueAffinityBonusRate === 'number' &&
    Number.isFinite(options.residueAffinityBonusRate) &&
    options.residueAffinityBonusRate > 0
      ? Math.min(0.25, Math.round(options.residueAffinityBonusRate * 10000) / 10000)
      : 0;

  return {
    runId,
    standardEnemiesDefeated: 0,
    standardEnemyResidue: 0,
    eliteEnemiesDefeated: 0,
    eliteEnemyResidue: 0,
    bossesDefeated: 0,
    bossResidue: 0,
    chambersCleared: 0,
    chamberClearResidue: 0,
    specialEventResidue: 0,
    highestChamberReached: 1,
    completionBonus: 0,
    totalEarnedResidue: 0,
    residueAffinityRank: cleanRank,
    residueAffinityBonusRate: cleanRate,
    baseRetainedResidue: 0,
    affinityBonusResidue: 0,
    settledResidue: 0,
    settlementStatus: 'pending',
    settlementOutcome: null,
    settledAt: null,
    defeatedEnemyIds: [],
    clearedChamberNumbers: [],
    recordedEventIds: [],
    elapsedSecondsSnapshot: 0,
  };
}

export function cloneRunRewardLedger(ledger: RunRewardLedger): RunRewardLedger {
  return {
    ...ledger,
    defeatedEnemyIds: [...ledger.defeatedEnemyIds],
    clearedChamberNumbers: [...ledger.clearedChamberNumbers],
    recordedEventIds: [...(ledger.recordedEventIds ?? [])],
  };
}

function recomputeEarnedSubtotal(ledger: RunRewardLedger): number {
  return (
    ledger.standardEnemyResidue +
    ledger.eliteEnemyResidue +
    ledger.bossResidue +
    ledger.chamberClearResidue +
    (ledger.specialEventResidue ?? 0) +
    ledger.completionBonus
  );
}

/**
 * Records a mutually exclusive enemy defeat reward into the run ledger.
 * Deduplicated by enemyInstanceId. No-op once the ledger is settled.
 */
export function applyEnemyDefeatToLedger(
  ledger: RunRewardLedger,
  enemyInstanceId: string,
  variant: EnemyVariant,
  elapsedSeconds = 0,
  config: ResidueEconomyConfig = RESIDUE_ECONOMY_CONFIG
): { applied: boolean; tier: EnemyRewardTier; delta: number } {
  const tier = classifyEnemyRewardTier(variant);
  if (
    ledger.settlementStatus === 'settled' ||
    !enemyInstanceId ||
    ledger.defeatedEnemyIds.includes(enemyInstanceId)
  ) {
    return { applied: false, tier, delta: 0 };
  }

  const delta = config.enemyRewards[tier];
  ledger.defeatedEnemyIds.push(enemyInstanceId);

  if (tier === 'boss') {
    ledger.bossesDefeated += 1;
    ledger.bossResidue += delta;
  } else if (tier === 'elite') {
    ledger.eliteEnemiesDefeated += 1;
    ledger.eliteEnemyResidue += delta;
  } else {
    ledger.standardEnemiesDefeated += 1;
    ledger.standardEnemyResidue += delta;
  }

  if (Number.isFinite(elapsedSeconds) && elapsedSeconds > ledger.elapsedSecondsSnapshot) {
    ledger.elapsedSecondsSnapshot = Math.round(elapsedSeconds * 100) / 100;
  }
  ledger.totalEarnedResidue = recomputeEarnedSubtotal(ledger);
  return { applied: true, tier, delta };
}

/**
 * Records a chamber clear reward into the run ledger.
 * Deduplicated by chamberNumber. No-op once settled.
 */
export function applyChamberClearToLedger(
  ledger: RunRewardLedger,
  chamberNumber: number,
  elapsedSeconds = 0,
  config: ResidueEconomyConfig = RESIDUE_ECONOMY_CONFIG
): { applied: boolean; delta: number } {
  const cleanChamber = Number.isFinite(chamberNumber) ? Math.floor(chamberNumber) : 0;
  if (
    ledger.settlementStatus === 'settled' ||
    cleanChamber <= 0 ||
    ledger.clearedChamberNumbers.includes(cleanChamber)
  ) {
    return { applied: false, delta: 0 };
  }

  const delta = config.chamberCleared;
  ledger.clearedChamberNumbers.push(cleanChamber);
  ledger.chambersCleared += 1;
  ledger.chamberClearResidue += delta;
  if (cleanChamber > ledger.highestChamberReached) {
    ledger.highestChamberReached = cleanChamber;
  }
  if (Number.isFinite(elapsedSeconds) && elapsedSeconds > ledger.elapsedSecondsSnapshot) {
    ledger.elapsedSecondsSnapshot = Math.round(elapsedSeconds * 100) / 100;
  }
  ledger.totalEarnedResidue = recomputeEarnedSubtotal(ledger);
  return { applied: true, delta };
}

/**
 * M9.4: Records a deduplicated special-chamber Residue reward (Anomaly Cache, Fracture Trial, Elite Hunt).
 * Respects settlement lock and prevents double payouts via `eventKey`.
 */
export function applySpecialEventResidueToLedger(
  ledger: RunRewardLedger,
  eventKey: string,
  amount: number,
  elapsedSeconds = 0
): { applied: boolean; delta: number } {
  const cleanAmount = Number.isFinite(amount) && amount > 0 ? Math.floor(amount) : 0;
  if (!ledger.recordedEventIds) {
    ledger.recordedEventIds = [];
  }
  if (
    ledger.settlementStatus === 'settled' ||
    !eventKey ||
    cleanAmount <= 0 ||
    ledger.recordedEventIds.includes(eventKey)
  ) {
    return { applied: false, delta: 0 };
  }

  ledger.recordedEventIds.push(eventKey);
  ledger.specialEventResidue = (ledger.specialEventResidue ?? 0) + cleanAmount;
  if (Number.isFinite(elapsedSeconds) && elapsedSeconds > ledger.elapsedSecondsSnapshot) {
    ledger.elapsedSecondsSnapshot = Math.round(elapsedSeconds * 100) / 100;
  }
  ledger.totalEarnedResidue = recomputeEarnedSubtotal(ledger);
  return { applied: true, delta: cleanAmount };
}

/**
 * Applies official M8.2 / M8.3 settlement rules to a pending run ledger:
 * 1. Compute base earned + completion bonus (completed: +50; failed/abandoned: +0).
 * 2. Apply outcome retention policy first:
 *    - completed: 100%
 *    - failed: 100%
 *    - abandoned: 50% rounded down
 * 3. Apply permanent Residue Affinity bonus captured at run start:
 *    - affinityBonus = floor(baseRetainedResidue * residueAffinityBonusRate)
 *    - finalAwarded = baseRetainedResidue + affinityBonus
 *
 * Idempotent: returns already-settled ledger unchanged if already settled.
 */
export function settleRunRewardLedger(
  ledger: RunRewardLedger,
  outcome: SettlementOutcome,
  settledAtIso: string,
  elapsedSeconds?: number,
  config: ResidueEconomyConfig = RESIDUE_ECONOMY_CONFIG
): {
  settledNow: boolean;
  baseRetainedResidue: number;
  affinityBonusResidue: number;
  settledResidue: number;
  completionBonus: number;
} {
  if (ledger.settlementStatus === 'settled') {
    return {
      settledNow: false,
      baseRetainedResidue: ledger.baseRetainedResidue,
      affinityBonusResidue: ledger.affinityBonusResidue,
      settledResidue: ledger.settledResidue,
      completionBonus: ledger.completionBonus,
    };
  }

  if (
    typeof elapsedSeconds === 'number' &&
    Number.isFinite(elapsedSeconds) &&
    elapsedSeconds > ledger.elapsedSecondsSnapshot
  ) {
    ledger.elapsedSecondsSnapshot = Math.round(elapsedSeconds * 100) / 100;
  }

  const bonus = outcome === 'completed' ? config.runCompletionBonus : 0;
  ledger.completionBonus = bonus;

  const baseEarned =
    ledger.standardEnemyResidue +
    ledger.eliteEnemyResidue +
    ledger.bossResidue +
    ledger.chamberClearResidue +
    (ledger.specialEventResidue ?? 0);
  const totalEarned = baseEarned + bonus;
  ledger.totalEarnedResidue = totalEarned;

  const rate = config.settlementRetentionRates[outcome];
  const baseRetained = Math.max(0, Math.floor(totalEarned * rate));
  const affinityRate =
    Number.isFinite(ledger.residueAffinityBonusRate) && ledger.residueAffinityBonusRate > 0
      ? Math.min(0.25, ledger.residueAffinityBonusRate)
      : 0;
  const affinityBonus = Math.max(0, Math.floor(baseRetained * affinityRate));
  const awarded = baseRetained + affinityBonus;

  ledger.baseRetainedResidue = baseRetained;
  ledger.affinityBonusResidue = affinityBonus;
  ledger.settledResidue = awarded;
  ledger.settlementStatus = 'settled';
  ledger.settlementOutcome = outcome;
  ledger.settledAt = settledAtIso;

  return {
    settledNow: true,
    baseRetainedResidue: baseRetained,
    affinityBonusResidue: affinityBonus,
    settledResidue: awarded,
    completionBonus: bonus,
  };
}

function cleanNonNegInt(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return 0;
  return Math.floor(val);
}

function cleanNonNegFloat(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return 0;
  return Math.round(val * 100) / 100;
}

/**
 * Safely validates and repairs a persisted recovery RunRewardLedger.
 * Returns null if the raw payload is missing, non-object, or lacks a valid runId.
 */
export function sanitizeRunRewardLedger(
  raw: unknown,
  config: ResidueEconomyConfig = RESIDUE_ECONOMY_CONFIG
): RunRewardLedger | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const rec = raw as Record<string, unknown>;
  if (typeof rec.runId !== 'string' || rec.runId.trim().length === 0) {
    return null;
  }

  const standardEnemiesDefeated = cleanNonNegInt(rec.standardEnemiesDefeated);
  const eliteEnemiesDefeated = cleanNonNegInt(rec.eliteEnemiesDefeated);
  const bossesDefeated = cleanNonNegInt(rec.bossesDefeated);
  const chambersCleared = cleanNonNegInt(rec.chambersCleared);

  const standardEnemyResidue =
    typeof rec.standardEnemyResidue === 'number' &&
    Number.isFinite(rec.standardEnemyResidue) &&
    rec.standardEnemyResidue >= 0
      ? Math.floor(rec.standardEnemyResidue)
      : standardEnemiesDefeated * config.enemyRewards.standard;

  const eliteEnemyResidue =
    typeof rec.eliteEnemyResidue === 'number' &&
    Number.isFinite(rec.eliteEnemyResidue) &&
    rec.eliteEnemyResidue >= 0
      ? Math.floor(rec.eliteEnemyResidue)
      : eliteEnemiesDefeated * config.enemyRewards.elite;

  const bossResidue =
    typeof rec.bossResidue === 'number' &&
    Number.isFinite(rec.bossResidue) &&
    rec.bossResidue >= 0
      ? Math.floor(rec.bossResidue)
      : bossesDefeated * config.enemyRewards.boss;

  const chamberClearResidue =
    typeof rec.chamberClearResidue === 'number' &&
    Number.isFinite(rec.chamberClearResidue) &&
    rec.chamberClearResidue >= 0
      ? Math.floor(rec.chamberClearResidue)
      : chambersCleared * config.chamberCleared;

  const specialEventResidue = cleanNonNegInt(rec.specialEventResidue);
  const completionBonus = cleanNonNegInt(rec.completionBonus);
  const totalEarnedResidue =
    standardEnemyResidue +
    eliteEnemyResidue +
    bossResidue +
    chamberClearResidue +
    specialEventResidue +
    completionBonus;

  const settlementStatus: LedgerSettlementStatus =
    rec.settlementStatus === 'settled' ? 'settled' : 'pending';
  const settlementOutcome: SettlementOutcome | null =
    rec.settlementOutcome === 'completed' ||
    rec.settlementOutcome === 'failed' ||
    rec.settlementOutcome === 'abandoned'
      ? rec.settlementOutcome
      : null;

  const residueAffinityRank = Math.min(5, cleanNonNegInt(rec.residueAffinityRank));
  const rawAffinityRate =
    typeof rec.residueAffinityBonusRate === 'number' &&
    Number.isFinite(rec.residueAffinityBonusRate) &&
    rec.residueAffinityBonusRate >= 0
      ? Math.min(0.25, Math.round(rec.residueAffinityBonusRate * 10000) / 10000)
      : Math.round(residueAffinityRank * 0.05 * 10000) / 10000;

  const settledResidue =
    settlementStatus === 'settled' ? cleanNonNegInt(rec.settledResidue) : 0;
  const baseRetainedResidue =
    settlementStatus === 'settled'
      ? typeof rec.baseRetainedResidue === 'number' &&
        Number.isFinite(rec.baseRetainedResidue) &&
        rec.baseRetainedResidue >= 0
        ? Math.floor(rec.baseRetainedResidue)
        : settledResidue
      : 0;
  const affinityBonusResidue =
    settlementStatus === 'settled' ? cleanNonNegInt(rec.affinityBonusResidue) : 0;

  const defeatedEnemyIds: string[] = [];
  if (Array.isArray(rec.defeatedEnemyIds)) {
    const seen = new Set<string>();
    for (const id of rec.defeatedEnemyIds) {
      if (typeof id === 'string' && id.trim().length > 0 && !seen.has(id)) {
        seen.add(id);
        defeatedEnemyIds.push(id);
      }
    }
  }

  const clearedChamberNumbers: number[] = [];
  if (Array.isArray(rec.clearedChamberNumbers)) {
    const seen = new Set<number>();
    for (const ch of rec.clearedChamberNumbers) {
      if (typeof ch === 'number' && Number.isInteger(ch) && ch > 0 && !seen.has(ch)) {
        seen.add(ch);
        clearedChamberNumbers.push(ch);
      }
    }
  }

  const recordedEventIds: string[] = [];
  if (Array.isArray(rec.recordedEventIds)) {
    const seen = new Set<string>();
    for (const id of rec.recordedEventIds) {
      if (typeof id === 'string' && id.trim().length > 0 && !seen.has(id)) {
        seen.add(id);
        recordedEventIds.push(id);
      }
    }
  }

  return {
    runId: rec.runId.trim(),
    standardEnemiesDefeated,
    standardEnemyResidue,
    eliteEnemiesDefeated,
    eliteEnemyResidue,
    bossesDefeated,
    bossResidue,
    chambersCleared,
    chamberClearResidue,
    specialEventResidue,
    highestChamberReached: Math.max(1, cleanNonNegInt(rec.highestChamberReached)),
    completionBonus,
    totalEarnedResidue,
    residueAffinityRank,
    residueAffinityBonusRate: rawAffinityRate,
    baseRetainedResidue,
    affinityBonusResidue,
    settledResidue,
    settlementStatus,
    settlementOutcome,
    settledAt: typeof rec.settledAt === 'string' ? rec.settledAt : null,
    defeatedEnemyIds,
    clearedChamberNumbers,
    recordedEventIds,
    elapsedSecondsSnapshot: cleanNonNegFloat(rec.elapsedSecondsSnapshot),
  };
}
