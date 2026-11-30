/**
 * SHADOWSTEP — M8.3 Permanent Upgrade Catalog & Run-Start Modifier Resolver.
 *
 * Pure, strongly typed permanent progression configuration and stat resolution.
 * Strictly separated from temporary BoonModifiers and PlayerCombatState so
 * permanent upgrades are resolved once at official Anomaly Run start, applied
 * predictably, and never leak into direct arenas or Classic Broken Chapel.
 */

export type PermanentUpgradeId =
  | 'vital_anchor'
  | 'lethal_resonance'
  | 'phase_recovery'
  | 'hollow_resistance'
  | 'residue_affinity'
  | 'defiance_echo';

export type PermanentUpgradeIconId =
  | 'vital_anchor'
  | 'lethal_resonance'
  | 'phase_recovery'
  | 'hollow_resistance'
  | 'residue_affinity'
  | 'defiance_echo';

export type PermanentUpgradeEffectStat =
  | 'base_max_hp'
  | 'base_weapon_damage'
  | 'dash_recharge_duration'
  | 'incoming_damage_reduction'
  | 'retained_residue_rewards'
  | 'phase_defiance_restore_pp';

export interface PermanentUpgradeEffectConfig {
  readonly stat: PermanentUpgradeEffectStat;
  /** Fractional magnitude per rank (e.g. 0.05 = +5% or +5 percentage points) */
  readonly perRankValue: number;
  readonly unit: 'percent' | 'percentage_points';
  readonly direction: 'increase' | 'decrease';
}

export interface PermanentUpgradeDefinition {
  readonly id: PermanentUpgradeId;
  readonly name: string;
  readonly description: string;
  readonly maxRank: number;
  readonly rankCosts: readonly number[];
  readonly effect: PermanentUpgradeEffectConfig;
  readonly iconId: PermanentUpgradeIconId;
  readonly formatCurrentEffect: (rank: number) => string;
  readonly formatNextEffect: (rank: number) => string;
}

/** Centralized costs for all five-rank standard upgrades (never hardcoded in UI). */
export const STANDARD_FIVE_RANK_COSTS: readonly number[] = Object.freeze([
  40, 80, 150, 250, 400,
]);

/** Centralized costs for Defiance Echo (3 ranks). */
export const DEFIANCE_ECHO_COSTS: readonly number[] = Object.freeze([
  80, 180, 350,
]);

export const PHASE_DEFIANCE_BASE_RESTORE_RATIO = 0.45;

export const PERMANENT_UPGRADE_CATALOG: Readonly<
  Record<PermanentUpgradeId, PermanentUpgradeDefinition>
> = Object.freeze({
  vital_anchor: Object.freeze({
    id: 'vital_anchor',
    name: 'Max Health',
    description: 'Start every run with more Max HP.',
    maxRank: 5,
    rankCosts: STANDARD_FIVE_RANK_COSTS,
    effect: Object.freeze({
      stat: 'base_max_hp',
      perRankValue: 0.05,
      unit: 'percent',
      direction: 'increase',
    }),
    iconId: 'vital_anchor',
    formatCurrentEffect: (rank: number) =>
      rank <= 0 ? '+0% Max HP' : `+${rank * 5}% Max HP`,
    formatNextEffect: (rank: number) =>
      rank >= 5 ? 'Maximum Rank' : `+${(rank + 1) * 5}% Max HP`,
  }),
  lethal_resonance: Object.freeze({
    id: 'lethal_resonance',
    name: 'Attack Damage',
    description: 'Deal more damage with all weapon attacks and specials.',
    maxRank: 5,
    rankCosts: STANDARD_FIVE_RANK_COSTS,
    effect: Object.freeze({
      stat: 'base_weapon_damage',
      perRankValue: 0.04,
      unit: 'percent',
      direction: 'increase',
    }),
    iconId: 'lethal_resonance',
    formatCurrentEffect: (rank: number) =>
      rank <= 0 ? '+0% Damage' : `+${rank * 4}% Damage`,
    formatNextEffect: (rank: number) =>
      rank >= 5 ? 'Maximum Rank' : `+${(rank + 1) * 4}% Damage`,
  }),
  phase_recovery: Object.freeze({
    id: 'phase_recovery',
    name: 'Faster Dash',
    description: 'Dash charges come back faster.',
    maxRank: 5,
    rankCosts: STANDARD_FIVE_RANK_COSTS,
    effect: Object.freeze({
      stat: 'dash_recharge_duration',
      perRankValue: 0.03,
      unit: 'percent',
      direction: 'decrease',
    }),
    iconId: 'phase_recovery',
    formatCurrentEffect: (rank: number) =>
      rank <= 0 ? '0% Faster' : `-${rank * 3}% Dash Cooldown`,
    formatNextEffect: (rank: number) =>
      rank >= 5 ? 'Maximum Rank' : `-${(rank + 1) * 3}% Dash Cooldown`,
  }),
  hollow_resistance: Object.freeze({
    id: 'hollow_resistance',
    name: 'Armor',
    description: 'Take less damage from all enemy hits.',
    maxRank: 5,
    rankCosts: STANDARD_FIVE_RANK_COSTS,
    effect: Object.freeze({
      stat: 'incoming_damage_reduction',
      perRankValue: 0.02,
      unit: 'percent',
      direction: 'decrease',
    }),
    iconId: 'hollow_resistance',
    formatCurrentEffect: (rank: number) =>
      rank <= 0 ? '0% Armor' : `-${rank * 2}% Damage Taken`,
    formatNextEffect: (rank: number) =>
      rank >= 5 ? 'Maximum Rank' : `-${(rank + 1) * 2}% Damage Taken`,
  }),
  residue_affinity: Object.freeze({
    id: 'residue_affinity',
    name: 'Bonus Currency',
    description: 'Keep more currency at the end of every run.',
    maxRank: 5,
    rankCosts: STANDARD_FIVE_RANK_COSTS,
    effect: Object.freeze({
      stat: 'retained_residue_rewards',
      perRankValue: 0.05,
      unit: 'percent',
      direction: 'increase',
    }),
    iconId: 'residue_affinity',
    formatCurrentEffect: (rank: number) =>
      rank <= 0 ? '+0% Currency' : `+${rank * 5}% Currency`,
    formatNextEffect: (rank: number) =>
      rank >= 5 ? 'Maximum Rank' : `+${(rank + 1) * 5}% Currency`,
  }),
  defiance_echo: Object.freeze({
    id: 'defiance_echo',
    name: 'Extra Life Heal',
    description: 'Recover more HP when your Extra Life saves you from death.',
    maxRank: 3,
    rankCosts: DEFIANCE_ECHO_COSTS,
    effect: Object.freeze({
      stat: 'phase_defiance_restore_pp',
      perRankValue: 0.05,
      unit: 'percentage_points',
      direction: 'increase',
    }),
    iconId: 'defiance_echo',
    formatCurrentEffect: (rank: number) =>
      `${Math.round((PHASE_DEFIANCE_BASE_RESTORE_RATIO + rank * 0.05) * 100)}% HP Restored`,
    formatNextEffect: (rank: number) =>
      rank >= 3
        ? 'Maximum Rank'
        : `${Math.round((PHASE_DEFIANCE_BASE_RESTORE_RATIO + (rank + 1) * 0.05) * 100)}% HP Restored`,
  }),
});

export const PERMANENT_UPGRADE_IDS: readonly PermanentUpgradeId[] = Object.freeze([
  'vital_anchor',
  'lethal_resonance',
  'phase_recovery',
  'hollow_resistance',
  'residue_affinity',
  'defiance_echo',
]);

export const PERMANENT_UPGRADE_LIST: readonly PermanentUpgradeDefinition[] = Object.freeze(
  PERMANENT_UPGRADE_IDS.map((id) => PERMANENT_UPGRADE_CATALOG[id])
);

const VALID_UPGRADE_ID_SET: ReadonlySet<string> = new Set<string>(PERMANENT_UPGRADE_IDS);

export function isValidPermanentUpgradeId(id: string): id is PermanentUpgradeId {
  return VALID_UPGRADE_ID_SET.has(id);
}

/**
 * Returns the clamped integer rank [0..maxRank] for a known permanent upgrade.
 */
export function getUpgradeRank(
  permanentUpgrades: Readonly<Record<string, number>> | null | undefined,
  id: PermanentUpgradeId
): number {
  const def = PERMANENT_UPGRADE_CATALOG[id];
  const raw = permanentUpgrades ? permanentUpgrades[id] : 0;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return 0;
  }
  return Math.min(def.maxRank, Math.floor(raw));
}

/**
 * Returns the Residue cost for the next rank, or null if already at maximum rank.
 */
export function getNextUpgradeCost(
  id: PermanentUpgradeId,
  currentRank: number
): number | null {
  const def = PERMANENT_UPGRADE_CATALOG[id];
  const cleanRank = Number.isFinite(currentRank) ? Math.max(0, Math.floor(currentRank)) : 0;
  if (cleanRank >= def.maxRank) {
    return null;
  }
  return def.rankCosts[cleanRank] ?? null;
}

/**
 * Sanitizes persisted upgrade rank maps:
 * - Known M8.3 upgrade IDs are clamped strictly to [0..maxRank].
 * - Unknown future-version keys (non-empty strings with finite non-negative ints) are preserved safely.
 */
export function sanitizePermanentUpgradeRanks(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const out: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey) continue;
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) continue;
    const whole = Math.floor(val);
    if (isValidPermanentUpgradeId(cleanKey)) {
      const clamped = Math.min(PERMANENT_UPGRADE_CATALOG[cleanKey].maxRank, whole);
      if (clamped > 0) {
        out[cleanKey] = clamped;
      }
    } else if (whole > 0) {
      out[cleanKey] = whole;
    }
  }
  return out;
}

/**
 * Immutable permanent modifier snapshot resolved once at official Anomaly Run start.
 * Strictly decoupled from temporary BoonModifiers and PlayerCombatState.
 */
export interface PermanentModifiers {
  readonly ranks: Readonly<Record<PermanentUpgradeId, number>>;
  /** Vital Anchor: 1.00 .. 1.25 (+5% base max HP per rank) */
  readonly maxHpMultiplier: number;
  /** Lethal Resonance: 1.00 .. 1.20 (+4% base weapon damage per rank) */
  readonly weaponDamageMultiplier: number;
  /** Phase Recovery: 0.85 .. 1.00 (-3% dash recharge duration per rank) */
  readonly dashCooldownMultiplier: number;
  /** Hollow Resistance: 0.00 .. 0.10 (2% incoming damage reduction per rank) */
  readonly incomingDamageReduction: number;
  /** Residue Affinity: 0.00 .. 0.25 (+5% retained Residue bonus per rank) */
  readonly residueAffinityBonusRate: number;
  /** Defiance Echo: 0.00 .. 0.15 (+5 percentage points Phase Defiance restore per rank) */
  readonly phaseDefianceBonusRestoreRatio: number;
}

const ZERO_RANKS: Readonly<Record<PermanentUpgradeId, number>> = Object.freeze({
  vital_anchor: 0,
  lethal_resonance: 0,
  phase_recovery: 0,
  hollow_resistance: 0,
  residue_affinity: 0,
  defiance_echo: 0,
});

/**
 * Identity permanent modifiers used when all ranks are zero AND in all non-official modes
 * (direct urban arenas, Combat Test Arenas, Mixed Trials, and Classic Broken Chapel).
 */
export const NEUTRAL_PERMANENT_MODIFIERS: PermanentModifiers = Object.freeze({
  ranks: ZERO_RANKS,
  maxHpMultiplier: 1,
  weaponDamageMultiplier: 1,
  dashCooldownMultiplier: 1,
  incomingDamageReduction: 0,
  residueAffinityBonusRate: 0,
  phaseDefianceBonusRestoreRatio: 0,
});

function roundRate(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Resolves an immutable run-start PermanentModifiers snapshot from persisted profile ranks.
 * All resolved values are clamped within safe gameplay bounds.
 */
export function resolvePermanentModifiers(
  permanentUpgrades: Readonly<Record<string, number>> | null | undefined
): PermanentModifiers {
  const vitalRank = getUpgradeRank(permanentUpgrades, 'vital_anchor');
  const lethalRank = getUpgradeRank(permanentUpgrades, 'lethal_resonance');
  const phaseRank = getUpgradeRank(permanentUpgrades, 'phase_recovery');
  const resistRank = getUpgradeRank(permanentUpgrades, 'hollow_resistance');
  const affinityRank = getUpgradeRank(permanentUpgrades, 'residue_affinity');
  const defianceRank = getUpgradeRank(permanentUpgrades, 'defiance_echo');

  if (
    vitalRank === 0 &&
    lethalRank === 0 &&
    phaseRank === 0 &&
    resistRank === 0 &&
    affinityRank === 0 &&
    defianceRank === 0
  ) {
    return NEUTRAL_PERMANENT_MODIFIERS;
  }

  const maxHpMultiplier = clamp(
    roundRate(1 + vitalRank * PERMANENT_UPGRADE_CATALOG.vital_anchor.effect.perRankValue),
    1,
    1.25
  );
  const weaponDamageMultiplier = clamp(
    roundRate(1 + lethalRank * PERMANENT_UPGRADE_CATALOG.lethal_resonance.effect.perRankValue),
    1,
    1.2
  );
  const dashCooldownMultiplier = clamp(
    roundRate(1 - phaseRank * PERMANENT_UPGRADE_CATALOG.phase_recovery.effect.perRankValue),
    0.85,
    1
  );
  const incomingDamageReduction = clamp(
    roundRate(resistRank * PERMANENT_UPGRADE_CATALOG.hollow_resistance.effect.perRankValue),
    0,
    0.1
  );
  const residueAffinityBonusRate = clamp(
    roundRate(affinityRank * PERMANENT_UPGRADE_CATALOG.residue_affinity.effect.perRankValue),
    0,
    0.25
  );
  const phaseDefianceBonusRestoreRatio = clamp(
    roundRate(defianceRank * PERMANENT_UPGRADE_CATALOG.defiance_echo.effect.perRankValue),
    0,
    0.15
  );

  return Object.freeze({
    ranks: Object.freeze({
      vital_anchor: vitalRank,
      lethal_resonance: lethalRank,
      phase_recovery: phaseRank,
      hollow_resistance: resistRank,
      residue_affinity: affinityRank,
      defiance_echo: defianceRank,
    }),
    maxHpMultiplier,
    weaponDamageMultiplier,
    dashCooldownMultiplier,
    incomingDamageReduction,
    residueAffinityBonusRate,
    phaseDefianceBonusRestoreRatio,
  });
}

// === DOCUMENTED EFFECTIVE STAT STACKING HELPERS ===

/**
 * Max HP stacking rule:
 * 1. Permanent Vital Anchor multiplies base max HP: round(baseMaxHp * permanent.maxHpMultiplier).
 * 2. Temporary Boon flat max HP bonuses (e.g., Kinetic Plating) stack ADDITIVELY on top.
 * Recalculating Boon totals or changing chambers never compounds Vital Anchor.
 */
export function computeEffectiveMaxHp(
  baseMaxHp: number,
  permanent: PermanentModifiers,
  boonMaxHpBonus = 0
): number {
  const permanentBase = Math.round(baseMaxHp * permanent.maxHpMultiplier);
  const safeBonus = Number.isFinite(boonMaxHpBonus) ? Math.max(0, Math.round(boonMaxHpBonus)) : 0;
  return Math.max(1, permanentBase + safeBonus);
}

/**
 * Weapon Damage stacking rule:
 * 1. Permanent Lethal Resonance multiplies base weapon damage (Spectral Daggers combo & Spectral Fan).
 * 2. Temporary Boon multipliers (combo, finisher, fan, dash-strike, marked, crit) stack MULTIPLICATIVELY.
 * Unrelated damage sources (dash burst AoE, mark detonation AoE, mark consume bonus, blink arrival)
 * do NOT pass through this multiplier.
 */
export function computeEffectiveWeaponBaseDamage(
  baseDamage: number,
  permanent: PermanentModifiers
): number {
  return Math.max(0, baseDamage * permanent.weaponDamageMultiplier);
}

/**
 * Dash Recharge Duration stacking rule:
 * Permanent Phase Recovery (0.85..1.00) and temporary Boon dash cooldown multipliers (e.g., Phantom Reflex)
 * stack MULTIPLICATIVELY, clamped to a safe lower floor (0.22s) to protect combat pacing.
 * Dash distance, speed, duration, and invulnerability timing remain untouched.
 */
export const MIN_SAFE_DASH_RECHARGE_SEC = 0.22;

export function computeEffectiveDashCooldown(
  baseDashCooldown: number,
  permanent: PermanentModifiers,
  boonDashCooldownMult = 1
): number {
  const safeBoonMult = Number.isFinite(boonDashCooldownMult)
    ? clamp(boonDashCooldownMult, 0.4, 2.0)
    : 1;
  const raw = baseDashCooldown * permanent.dashCooldownMultiplier * safeBoonMult;
  return Math.round(clamp(raw, MIN_SAFE_DASH_RECHARGE_SEC, baseDashCooldown * 2) * 1000) / 1000;
}

/**
 * Incoming Damage Reduction stacking rule (Hollow Resistance):
 * Applies permanent reduction (0%..10%) to positive incoming damage before HP subtraction.
 * Positive incoming damage always floors at >= 1 so mitigation can never create unintended invulnerability.
 */
export function computeMitigatedIncomingDamage(
  rawDamage: number,
  permanent: PermanentModifiers
): number {
  if (!Number.isFinite(rawDamage) || rawDamage <= 0) {
    return 0;
  }
  const reduction = clamp(permanent.incomingDamageReduction, 0, 0.1);
  if (reduction <= 0) {
    return rawDamage;
  }
  return Math.max(1, Math.round(rawDamage * (1 - reduction)));
}

/**
 * Phase Defiance Restoration stacking rule (Defiance Echo):
 * Adds +5 percentage points per rank (0.00..0.15) directly onto the 45% base restore fraction
 * (45% -> 50% -> 55% -> 60%), clamped safely to [0.45, 0.75].
 */
export function computePhaseDefianceRestoreRatio(permanent: PermanentModifiers): number {
  return roundRate(
    clamp(
      PHASE_DEFIANCE_BASE_RESTORE_RATIO + permanent.phaseDefianceBonusRestoreRatio,
      PHASE_DEFIANCE_BASE_RESTORE_RATIO,
      0.75
    )
  );
}
