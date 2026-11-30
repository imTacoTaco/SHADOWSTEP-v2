/**
 * SHADOWSTEP — Expanded Boon Ecosystem, 4-Tier Rarity, Anomaly Catalyst Leveling,
 * Six Thematic Families, Synergies, Legendary Pinnacles, & Build-Aware Drafting.
 *
 * 48 functional Boons across 6 thematic families:
 *   1. Fracture  — marks, critical effects, chained shatter damage
 *   2. Momentum  — movement, dash attacks, aggressive tempo & cadences
 *   3. Entropy   — damage over time, corrosive rifts, volatile residue
 *   4. Bastion   — defense, vitality, shield recovery, poise resilience
 *   5. Void      — spatial manipulation, gravity control, AoE area denial
 *   6. Resonance — weapon-specific mechanical transformations across all 4 weapons
 *
 * Architecture:
 * - All 42 M9.3 Boons preserved with full backward compatibility
 * - 4 Rarity Tiers: Common (grey), Rare (blue), Epic (purple), Legendary (gold)
 *   ('exceptional' retained as legacy alias normalized to 'epic')
 * - 6 Legendary Boons (1 per family) with explicit build prerequisites (NOT stat-inflated copies)
 * - 6 Synergy Boons unlocked strictly when both prerequisite Boons are held
 * - Anomaly Catalyst leveling with diminishing returns (Lv1 1.00x -> Lv2 1.40x -> Lv3 1.72x -> Lv4 1.96x -> Lv5 2.14x)
 * - Build-aware offer annotations & single-source-of-truth ResolvedBuildStats calculator
 */

import { computeCorruptionEffects } from './anomalyEvents';
import { resolveArtifactEffectsForChamber } from './artifacts';
import {
  NEUTRAL_PERMANENT_MODIFIERS,
  computeEffectiveDashCooldown,
  computeEffectiveMaxHp,
  type PermanentModifiers,
} from './permanentUpgrades';
import type {
  ActiveBoon,
  ActiveCorruptionModifier,
  ArtifactId,
  BoonAspect,
  BoonBuildRelationTag,
  BoonFamily,
  BoonId,
  BoonOffer,
  BoonRarity,
  CanonicalBoonRarity,
  CatalystOffer,
  ResolvedBuildStats,
  SynergyProgressInfo,
  WeaponAspectId,
  WeaponId,
} from './types';
import { computeAspectCombatModifiers } from './weaponAspects';
import {
  DEFAULT_WEAPON_ID,
  getWeaponDefinition,
  type WeaponMechanicTag,
} from './weapons';

export type BoonWeaponCompatibility = 'universal' | 'weapon_specific';

export const MAX_BOON_TRIGGER_RECURSION_DEPTH = 1;

export const BOON_FAMILY_META: Readonly<
  Record<BoonFamily, { label: string; accentHex: string; aspect: BoonAspect; tagline: string }>
> = Object.freeze({
  fracture: {
    label: 'Crit',
    accentHex: '#38e8f2',
    aspect: 'spectral',
    tagline: 'Crits, marks & heavy hits',
  },
  momentum: {
    label: 'Speed',
    accentHex: '#f43f5e',
    aspect: 'overdrive',
    tagline: 'Dashing, speed & fast cooldowns',
  },
  entropy: {
    label: 'Burn',
    accentHex: '#fb923c',
    aspect: 'overdrive',
    tagline: 'Burn damage & explosions',
  },
  bastion: {
    label: 'Defense',
    accentHex: '#34d399',
    aspect: 'void',
    tagline: 'Health, healing & shields',
  },
  void: {
    label: 'Area',
    accentHex: '#b784f7',
    aspect: 'void',
    tagline: 'Bigger area & enemy slows',
  },
  resonance: {
    label: 'Weapon',
    accentHex: '#2dd4bf',
    aspect: 'spectral',
    tagline: 'Upgrades for your weapon',
  },
});

export const ASPECT_HEX: Record<BoonAspect, string> = {
  spectral: '#38e8f2',
  overdrive: '#f43f5e',
  void: '#b784f7',
};

export interface BoonRaritySpec {
  readonly id: CanonicalBoonRarity;
  readonly label: string;
  readonly colorHex: string;
  readonly borderHex: string;
  readonly bgHex: string;
  readonly tierRank: 1 | 2 | 3 | 4;
  readonly effectMultiplier: number;
  readonly baseRollThreshold: number;
}

/** Centralized 4-tier Boon rarity definitions & scaling rules */
export const BOON_RARITY_CONFIG: Readonly<Record<CanonicalBoonRarity, BoonRaritySpec>> =
  Object.freeze({
    common: Object.freeze({
      id: 'common',
      label: 'Common',
      colorHex: '#cbd5e1',
      borderHex: '#64748b',
      bgHex: 'rgba(100,116,139,0.14)',
      tierRank: 1,
      effectMultiplier: 1.0,
      baseRollThreshold: 0.0,
    }),
    rare: Object.freeze({
      id: 'rare',
      label: 'Rare',
      colorHex: '#38bdf8',
      borderHex: '#0ea5e9',
      bgHex: 'rgba(14,165,233,0.14)',
      tierRank: 2,
      effectMultiplier: 1.35,
      baseRollThreshold: 0.48,
    }),
    epic: Object.freeze({
      id: 'epic',
      label: 'Epic',
      colorHex: '#c084fc',
      borderHex: '#a855f7',
      bgHex: 'rgba(168,85,247,0.15)',
      tierRank: 3,
      effectMultiplier: 1.75,
      baseRollThreshold: 0.84,
    }),
    legendary: Object.freeze({
      id: 'legendary',
      label: 'Legendary',
      colorHex: '#f59e0b',
      borderHex: '#d97706',
      bgHex: 'rgba(245,158,11,0.16)',
      tierRank: 4,
      effectMultiplier: 1.0,
      baseRollThreshold: 0.92,
    }),
  });

export function normalizeBoonRarity(rarity: BoonRarity): CanonicalBoonRarity {
  if (rarity === 'legendary') return 'legendary';
  if (rarity === 'epic' || rarity === 'exceptional') return 'epic';
  if (rarity === 'rare') return 'rare';
  return 'common';
}

export function getBoonRaritySpec(rarity: BoonRarity): BoonRaritySpec {
  return BOON_RARITY_CONFIG[normalizeBoonRarity(rarity)];
}

export function getBoonRarityMultiplier(rarity: BoonRarity): number {
  return getBoonRaritySpec(rarity).effectMultiplier;
}

export function formatBoonRarityLabel(rarity: BoonRarity): string {
  return getBoonRaritySpec(rarity).label;
}

/**
 * Diminishing-returns leveling curve for Anomaly Catalysts (Lv.1 -> Lv.5):
 * Lv.1 = 1.00x (base)
 * Lv.2 = 1.40x (+40%)
 * Lv.3 = 1.72x (+32%)
 * Lv.4 = 1.96x (+24%)
 * Lv.5 = 2.14x (+18%)
 */
export const BOON_LEVEL_MULTIPLIERS: readonly number[] = Object.freeze([
  1.0, 1.4, 1.72, 1.96, 2.14,
]);

export function getBoonLevelMultiplier(level: number): number {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  if (safeLevel <= BOON_LEVEL_MULTIPLIERS.length) {
    return BOON_LEVEL_MULTIPLIERS[safeLevel - 1];
  }
  const extra = safeLevel - BOON_LEVEL_MULTIPLIERS.length;
  return Math.round((BOON_LEVEL_MULTIPLIERS[BOON_LEVEL_MULTIPLIERS.length - 1] + extra * 0.1) * 100) / 100;
}

export function getBoonTotalMultiplier(rarity: BoonRarity, level = 1): number {
  return getBoonRarityMultiplier(rarity) * getBoonLevelMultiplier(level);
}

const isTopRarity = (r: BoonRarity) => {
  const norm = normalizeBoonRarity(r);
  return norm === 'epic' || norm === 'legendary';
};

const eff = (r: BoonRarity, lv = 1) => getBoonTotalMultiplier(r, lv);

export interface BoonCatalogEntry {
  id: BoonId;
  name: string;
  aspect: BoonAspect;
  family: BoonFamily;
  slotLabel: string;
  accentHex: string;
  compatibility: BoonWeaponCompatibility;
  /** All mechanics listed must be supported by the weapon */
  requiredMechanics?: readonly WeaponMechanicTag[];
  /** At least one mechanic listed must be supported by the weapon (e.g. spectral_mark OR fracture_mark) */
  requiredAnyMechanics?: readonly WeaponMechanicTag[];
  weaponCompatibilityLabel?: string;
  isSynergy?: boolean;
  synergyPrerequisites?: readonly [BoonId, BoonId];
  /** Pinnacle Legendary Boon with explicit build prerequisites */
  isLegendary?: boolean;
  legendaryRequirementText?: string;
  legendaryPrerequisites?: {
    minFamilyCount?: { family: BoonFamily; count: number };
    requiredAnyBoonIds?: readonly BoonId[];
    requiredBoonIds?: readonly BoonId[];
  };
  /** Explicit rarities eligible for this Boon */
  eligibleRarities?: readonly CanonicalBoonRarity[];
  /** Whether Anomaly Catalysts can upgrade this Boon */
  levelable: boolean;
  /** Maximum Anomaly Catalyst level (1 for non-levelable Synergy/Legendary/flat-charge Boons) */
  maxLevel: number;
  /** Legacy draft stack cap (kept for compatibility with M9.3 draft tests) */
  maxStacks: number;
  triggerCooldownSec?: number;
  /** Status mechanic tag used for contextual build-interaction highlights */
  statusTag?: 'mark' | 'crit' | 'entropy' | 'stagger' | 'dash' | 'special' | 'defense';
  summaryFor: (rarity: BoonRarity, level?: number) => string;
  detailFor: (rarity: BoonRarity, level?: number) => string;
  shortStatFor: (rarity: BoonRarity, level?: number) => string;
}

export const BOON_CATALOG: Record<BoonId, BoonCatalogEntry> = {
  // ==========================================================================
  // CORE POWERS (12)
  // ==========================================================================
  phase_edge: {
    id: 'phase_edge',
    name: 'Sharp Edge',
    aspect: 'spectral',
    family: 'fracture',
    slotLabel: 'Attack',
    accentHex: BOON_FAMILY_META.fracture.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 3,
    summaryFor: (r, lv = 1) => `+${Math.round(24 * eff(r, lv))}% Attack Damage`,
    detailFor: () => 'Your basic attacks and shots hit harder.',
    shortStatFor: (r, lv = 1) => `+${Math.round(24 * eff(r, lv))}% Attack`,
  },
  shatter_fan: {
    id: 'shatter_fan',
    name: 'Extra Blades',
    aspect: 'spectral',
    family: 'resonance',
    slotLabel: 'Daggers · RMB',
    accentHex: BOON_FAMILY_META.resonance.accentHex,
    compatibility: 'weapon_specific',
    requiredMechanics: ['spectral_fan'],
    weaponCompatibilityLabel: 'Spectral Daggers',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'special',
    summaryFor: (r, lv = 1) =>
      `Throw +${isTopRarity(r) ? 2 : 1} extra blade${isTopRarity(r) ? 's' : ''} & +${Math.round(28 * eff(r, lv))}% throw damage`,
    detailFor: () => 'Wider blade throw makes it easier to mark multiple enemies.',
    shortStatFor: (r, lv = 1) => `+${isTopRarity(r) ? 2 : 1} Blades · +${Math.round(28 * eff(r, lv))}%`,
  },
  chain_blink: {
    id: 'chain_blink',
    name: 'Quick Teleport',
    aspect: 'spectral',
    family: 'resonance',
    slotLabel: 'Daggers · E',
    accentHex: BOON_FAMILY_META.resonance.accentHex,
    compatibility: 'weapon_specific',
    requiredMechanics: ['shadow_blink', 'spectral_mark'],
    weaponCompatibilityLabel: 'Spectral Daggers',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'mark',
    summaryFor: (r, lv = 1) =>
      `-${Math.min(58, Math.round(22 * eff(r, lv)))}% Teleport cooldown & +${Math.round(35 * eff(r, lv))}% Mark explosion`,
    detailFor: () => 'Teleport more often and hit harder when exploding Marks.',
    shortStatFor: (r, lv = 1) => `+${Math.round(35 * eff(r, lv))}% Mark Burst`,
  },
  rift_dash: {
    id: 'rift_dash',
    name: 'Dash Blast',
    aspect: 'spectral',
    family: 'momentum',
    slotLabel: 'Dash',
    accentHex: BOON_FAMILY_META.momentum.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 3,
    triggerCooldownSec: 0.45,
    statusTag: 'dash',
    summaryFor: (r, lv = 1) => `Dashing explodes for ${Math.round(18 * eff(r, lv))} area damage`,
    detailFor: () => 'Leaves a damaging shockwave behind whenever you dash.',
    shortStatFor: (r, lv = 1) => `${Math.round(18 * eff(r, lv))} Dash Blast`,
  },
  execution_protocol: {
    id: 'execution_protocol',
    name: 'Precision Crit',
    aspect: 'overdrive',
    family: 'fracture',
    slotLabel: 'Crit Chance',
    accentHex: BOON_FAMILY_META.fracture.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 3,
    statusTag: 'crit',
    summaryFor: (r, lv = 1) =>
      `+${Math.min(75, Math.round(18 * eff(r, lv)))}% Crit Chance (1.75× damage)`,
    detailFor: () => 'Your attacks land critical hits much more often.',
    shortStatFor: (r, lv = 1) => `+${Math.min(75, Math.round(18 * eff(r, lv)))}% Crit`,
  },
  bloodlust_momentum: {
    id: 'bloodlust_momentum',
    name: 'Heal on Kill',
    aspect: 'overdrive',
    family: 'bastion',
    slotLabel: 'Healing',
    accentHex: BOON_FAMILY_META.bastion.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 3,
    statusTag: 'defense',
    summaryFor: (r, lv = 1) => `Heal +${Math.round(6 * eff(r, lv))} HP every time you defeat an enemy`,
    detailFor: () => 'Stay healthy by staying aggressive.',
    shortStatFor: (r, lv = 1) => `+${Math.round(6 * eff(r, lv))} HP/Kill`,
  },
  breaker_strike: {
    id: 'breaker_strike',
    name: 'Guard Breaker',
    aspect: 'overdrive',
    family: 'fracture',
    slotLabel: 'Stun & Combo',
    accentHex: BOON_FAMILY_META.fracture.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 3,
    statusTag: 'stagger',
    summaryFor: (r, lv = 1) =>
      `+${Math.round(36 * eff(r, lv))}% Stun power & +${Math.round(25 * eff(r, lv))}% 3rd-hit damage`,
    detailFor: () => 'Stun heavy enemies faster and hit harder on your combo finisher.',
    shortStatFor: (r, lv = 1) => `+${Math.round(36 * eff(r, lv))}% Stun`,
  },
  dash_ambush: {
    id: 'dash_ambush',
    name: 'Dash Strike',
    aspect: 'overdrive',
    family: 'momentum',
    slotLabel: 'Dash Attack',
    accentHex: BOON_FAMILY_META.momentum.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 3,
    statusTag: 'dash',
    summaryFor: (r, lv = 1) => `Attacking right after a Dash deals +${Math.round(40 * eff(r, lv))}% damage`,
    detailFor: () => 'Makes Dash → Attack your hardest-hitting opener.',
    shortStatFor: (r, lv = 1) => `+${Math.round(40 * eff(r, lv))}% Dash-Hit`,
  },
  aegis_pulse: {
    id: 'aegis_pulse',
    name: 'Bonus Health',
    aspect: 'void',
    family: 'bastion',
    slotLabel: 'Max HP',
    accentHex: BOON_FAMILY_META.bastion.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 3,
    statusTag: 'defense',
    summaryFor: (r, lv = 1) => `+${Math.round(25 * eff(r, lv))} Max HP & instant heal`,
    detailFor: () => 'Raises your Max HP and heals you right away.',
    shortStatFor: (r, lv = 1) => `+${Math.round(25 * eff(r, lv))} Max HP`,
  },
  phantom_reflex: {
    id: 'phantom_reflex',
    name: 'Extra Dash',
    aspect: 'void',
    family: 'momentum',
    slotLabel: 'Dash',
    accentHex: BOON_FAMILY_META.momentum.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 3,
    maxStacks: 2,
    statusTag: 'dash',
    summaryFor: (r, lv = 1) =>
      `+1 Dash Charge & -${Math.min(48, Math.round(16 * eff(r, lv)))}% Dash cooldown`,
    detailFor: () => 'Dodge more attacks in a row with faster recharge.',
    shortStatFor: (r, lv = 1) => `+1 Dash · -${Math.min(48, Math.round(16 * eff(r, lv)))}% CD`,
  },
  static_detonation: {
    id: 'static_detonation',
    name: 'Mark Explosion',
    aspect: 'void',
    family: 'fracture',
    slotLabel: 'Marks',
    accentHex: BOON_FAMILY_META.fracture.accentHex,
    compatibility: 'weapon_specific',
    requiredAnyMechanics: ['spectral_mark', 'fracture_mark'],
    weaponCompatibilityLabel: 'Daggers · Rift Scythe',
    levelable: true,
    maxLevel: 5,
    maxStacks: 3,
    triggerCooldownSec: 0.35,
    statusTag: 'mark',
    summaryFor: (r, lv = 1) =>
      `Exploding a Mark blasts nearby enemies for ${Math.round(22 * eff(r, lv))} area damage`,
    detailFor: () => 'Turns single-target Mark bursts into group explosions.',
    shortStatFor: (r, lv = 1) => `${Math.round(22 * eff(r, lv))} Mark AoE`,
  },
  resonant_mark: {
    id: 'resonant_mark',
    name: 'Weak Spot',
    aspect: 'void',
    family: 'fracture',
    slotLabel: 'Marks',
    accentHex: BOON_FAMILY_META.fracture.accentHex,
    compatibility: 'weapon_specific',
    requiredAnyMechanics: ['spectral_mark', 'fracture_mark'],
    weaponCompatibilityLabel: 'Daggers · Rift Scythe',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'mark',
    summaryFor: (r, lv = 1) =>
      `Marked enemies take +${Math.round(20 * eff(r, lv))}% damage & Marks last +3.5s`,
    detailFor: () => 'Every hit deals more damage to marked enemies.',
    shortStatFor: (r, lv = 1) => `+${Math.round(20 * eff(r, lv))}% vs Marked`,
  },

  // ==========================================================================
  // CRIT FAMILY ADDITIONS (4)
  // ==========================================================================
  splinter_crit: {
    id: 'splinter_crit',
    name: 'Chain Crit',
    aspect: 'spectral',
    family: 'fracture',
    slotLabel: 'Crit',
    accentHex: BOON_FAMILY_META.fracture.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 2,
    triggerCooldownSec: 0.4,
    statusTag: 'crit',
    summaryFor: (r, lv = 1) =>
      `Crits bounce ${Math.round(16 * eff(r, lv))} bonus damage to 2 nearby enemies`,
    detailFor: () => 'Critical hits automatically splash damage onto nearby foes.',
    shortStatFor: (r, lv = 1) => `${Math.round(16 * eff(r, lv))} Crit Bounce`,
  },
  hemorrhage_edge: {
    id: 'hemorrhage_edge',
    name: 'Heavy Crits',
    aspect: 'overdrive',
    family: 'fracture',
    slotLabel: 'Crit Damage',
    accentHex: BOON_FAMILY_META.fracture.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 2,
    statusTag: 'crit',
    summaryFor: (r, lv = 1) =>
      `+${Math.round(32 * eff(r, lv))}% Crit Damage & +${Math.round(6 * getBoonLevelMultiplier(lv))}% Crit Chance`,
    detailFor: () => 'Makes every critical hit hit much harder.',
    shortStatFor: (r, lv = 1) => `+${Math.round(32 * eff(r, lv))}% Crit Dmg`,
  },
  expose_faultline: {
    id: 'expose_faultline',
    name: 'Stun Punish',
    aspect: 'spectral',
    family: 'fracture',
    slotLabel: 'Stun',
    accentHex: BOON_FAMILY_META.fracture.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 2,
    statusTag: 'stagger',
    summaryFor: (r, lv = 1) => `Stunned enemies take +${Math.round(30 * eff(r, lv))}% more damage`,
    detailFor: () => 'Melt enemies right after breaking their guard.',
    shortStatFor: (r, lv = 1) => `+${Math.round(30 * eff(r, lv))}% vs Stunned`,
  },
  finisher_cascade: {
    id: 'finisher_cascade',
    name: 'Shockwave Finisher',
    aspect: 'spectral',
    family: 'fracture',
    slotLabel: 'Special & Combo',
    accentHex: BOON_FAMILY_META.fracture.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 2,
    triggerCooldownSec: 0.6,
    statusTag: 'special',
    summaryFor: (r, lv = 1) =>
      `Specials & 3rd hits send a ${Math.round(20 * eff(r, lv))}-damage shockwave`,
    detailFor: () => 'Adds an area blast to your RMB special and combo finisher.',
    shortStatFor: (r, lv = 1) => `${Math.round(20 * eff(r, lv))} Wave`,
  },

  // ==========================================================================
  // SPEED FAMILY ADDITIONS (4)
  // ==========================================================================
  slipstream_cadence: {
    id: 'slipstream_cadence',
    name: 'Fleet Foot',
    aspect: 'overdrive',
    family: 'momentum',
    slotLabel: 'Move Speed',
    accentHex: BOON_FAMILY_META.momentum.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'dash',
    summaryFor: (r, lv = 1) =>
      `+${Math.min(38, Math.round(14 * eff(r, lv)))}% Move Speed & +${Math.round(12 * getBoonLevelMultiplier(lv))}% Attack Damage`,
    detailFor: () => 'Move faster to dodge attacks and deal extra damage.',
    shortStatFor: (r, lv = 1) => `+${Math.min(38, Math.round(14 * eff(r, lv)))}% Speed`,
  },
  adrenaline_surge: {
    id: 'adrenaline_surge',
    name: 'Kill Rush',
    aspect: 'overdrive',
    family: 'momentum',
    slotLabel: 'On Kill',
    accentHex: BOON_FAMILY_META.momentum.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 2,
    statusTag: 'special',
    summaryFor: (r, lv = 1) =>
      `Kills give +${Math.round(22 * eff(r, lv))}% damage for 4s & refund 35% Special cooldown`,
    detailFor: () => 'Defeating one enemy powers up your next attacks and RMB.',
    shortStatFor: (r, lv = 1) => `+${Math.round(22 * eff(r, lv))}% On Kill`,
  },
  kinetic_rebound: {
    id: 'kinetic_rebound',
    name: 'Dodge Counter',
    aspect: 'overdrive',
    family: 'momentum',
    slotLabel: 'Dodge',
    accentHex: BOON_FAMILY_META.momentum.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 2,
    triggerCooldownSec: 1.0,
    statusTag: 'dash',
    summaryFor: (r, lv = 1) =>
      `Dodging an attack makes your next hit deal +${Math.round(45 * eff(r, lv))}% damage`,
    detailFor: () => 'Dash right through an attack to hit back hard.',
    shortStatFor: (r, lv = 1) => `+${Math.round(45 * eff(r, lv))}% Counter`,
  },
  relentless_tempo: {
    id: 'relentless_tempo',
    name: 'Fast Special',
    aspect: 'overdrive',
    family: 'momentum',
    slotLabel: 'RMB Cooldown',
    accentHex: BOON_FAMILY_META.momentum.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'special',
    summaryFor: (r, lv = 1) =>
      `-${Math.min(55, Math.round(18 * eff(r, lv)))}% RMB Special cooldown`,
    detailFor: () => 'Use your weapon Special much more often.',
    shortStatFor: (r, lv = 1) => `-${Math.min(55, Math.round(18 * eff(r, lv)))}% RMB CD`,
  },

  // ==========================================================================
  // BURN FAMILY ADDITIONS (4)
  // ==========================================================================
  corrosive_rift: {
    id: 'corrosive_rift',
    name: 'Burning Hits',
    aspect: 'overdrive',
    family: 'entropy',
    slotLabel: 'Burn',
    accentHex: BOON_FAMILY_META.entropy.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 3,
    statusTag: 'entropy',
    summaryFor: (r, lv = 1) =>
      `Your hits burn enemies for ${Math.round(7 * eff(r, lv))} damage/sec for 3.5s`,
    detailFor: () => 'Enemies keep taking damage over time even while you dodge.',
    shortStatFor: (r, lv = 1) => `${Math.round(7 * eff(r, lv))}/s Burn`,
  },
  decay_cloud: {
    id: 'decay_cloud',
    name: 'Explode on Death',
    aspect: 'overdrive',
    family: 'entropy',
    slotLabel: 'On Kill',
    accentHex: BOON_FAMILY_META.entropy.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 2,
    triggerCooldownSec: 0.35,
    statusTag: 'entropy',
    summaryFor: (r, lv = 1) =>
      `Defeated enemies explode for ${Math.round(28 * eff(r, lv))} area damage & spread Burn`,
    detailFor: () => 'Clears grouped enemies in a chain reaction.',
    shortStatFor: (r, lv = 1) => `${Math.round(28 * eff(r, lv))} Death Boom`,
  },
  volatile_residue: {
    id: 'volatile_residue',
    name: 'Fuel the Fire',
    aspect: 'overdrive',
    family: 'entropy',
    slotLabel: 'Burn Bonus',
    accentHex: BOON_FAMILY_META.entropy.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 2,
    statusTag: 'entropy',
    summaryFor: (r, lv = 1) =>
      `Burning enemies take +${Math.round(18 * eff(r, lv))}% more weapon damage`,
    detailFor: () => 'Deal extra damage to any enemy currently burning.',
    shortStatFor: (r, lv = 1) => `+${Math.round(18 * eff(r, lv))}% vs Burn`,
  },
  entropy_leech: {
    id: 'entropy_leech',
    name: 'Burn Heal',
    aspect: 'void',
    family: 'entropy',
    slotLabel: 'Healing',
    accentHex: BOON_FAMILY_META.entropy.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    triggerCooldownSec: 1.2,
    statusTag: 'entropy',
    summaryFor: (r, lv = 1) =>
      `Burn ticks heal you for +${Math.round(2 * eff(r, lv))} HP (every 1.2s)`,
    detailFor: () => 'Steals health steadily from burning enemies.',
    shortStatFor: (r, lv = 1) => `+${Math.round(2 * eff(r, lv))} HP Leech`,
  },

  // ==========================================================================
  // DEFENSE FAMILY ADDITIONS (4)
  // ==========================================================================
  obsidian_ward: {
    id: 'obsidian_ward',
    name: 'Tough Skin',
    aspect: 'void',
    family: 'bastion',
    slotLabel: 'Armor',
    accentHex: BOON_FAMILY_META.bastion.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'defense',
    summaryFor: (r, lv = 1) =>
      `Take ${Math.min(35, Math.round(12 * eff(r, lv)))}% less damage from all hits`,
    detailFor: () => 'Reduces damage taken from enemies and bosses.',
    shortStatFor: (r, lv = 1) => `-${Math.min(35, Math.round(12 * eff(r, lv)))}% Taken`,
  },
  second_wind: {
    id: 'second_wind',
    name: 'Room Heal',
    aspect: 'void',
    family: 'bastion',
    slotLabel: 'Healing',
    accentHex: BOON_FAMILY_META.bastion.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 2,
    statusTag: 'defense',
    summaryFor: (r, lv = 1) =>
      `Heal +${Math.round(18 * eff(r, lv))} HP every time you clear a room`,
    detailFor: () => 'Start every next room healthier.',
    shortStatFor: (r, lv = 1) => `+${Math.round(18 * eff(r, lv))} HP/Room`,
  },
  fortified_stance: {
    id: 'fortified_stance',
    name: 'Healthy Power',
    aspect: 'void',
    family: 'bastion',
    slotLabel: 'High HP',
    accentHex: BOON_FAMILY_META.bastion.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 2,
    statusTag: 'defense',
    summaryFor: (r, lv = 1) =>
      `While above 65% HP, deal +${Math.round(20 * eff(r, lv))}% damage`,
    detailFor: () => 'Rewards dodging hits with a steady damage boost.',
    shortStatFor: (r, lv = 1) => `+${Math.round(20 * eff(r, lv))}% High HP`,
  },
  reactive_barrier: {
    id: 'reactive_barrier',
    name: 'Shock Shield',
    aspect: 'void',
    family: 'bastion',
    slotLabel: 'Counter',
    accentHex: BOON_FAMILY_META.bastion.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 2,
    triggerCooldownSec: 3.5,
    statusTag: 'defense',
    summaryFor: (r, lv = 1) =>
      `Getting hit blasts nearby enemies for ${Math.round(32 * eff(r, lv))} damage & stuns them`,
    detailFor: () => 'Pushes enemies back whenever you take a hit.',
    shortStatFor: (r, lv = 1) => `${Math.round(32 * eff(r, lv))} Shock`,
  },

  // ==========================================================================
  // AREA FAMILY ADDITIONS (4)
  // ==========================================================================
  gravity_snare: {
    id: 'gravity_snare',
    name: 'Slowing Special',
    aspect: 'void',
    family: 'void',
    slotLabel: 'Slow',
    accentHex: BOON_FAMILY_META.void.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'special',
    summaryFor: (r, lv = 1) =>
      `RMB Special slows enemies by ${Math.min(50, Math.round(22 * eff(r, lv)))}% for 2.5s`,
    detailFor: () => 'Makes fast enemies much easier to hit and dodge.',
    shortStatFor: (r, lv = 1) => `${Math.min(50, Math.round(22 * eff(r, lv)))}% Slow`,
  },
  spatial_compression: {
    id: 'spatial_compression',
    name: 'Bigger Blast',
    aspect: 'void',
    family: 'void',
    slotLabel: 'Area Size',
    accentHex: BOON_FAMILY_META.void.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'special',
    summaryFor: (r, lv = 1) =>
      `+${Math.min(65, Math.round(22 * eff(r, lv)))}% Special & blast size + ${Math.round(14 * getBoonLevelMultiplier(lv))}% Special damage`,
    detailFor: () => 'Makes your RMB Special and area blasts much larger.',
    shortStatFor: (r, lv = 1) => `+${Math.min(65, Math.round(22 * eff(r, lv)))}% Size`,
  },
  horizon_echo: {
    id: 'horizon_echo',
    name: 'Strong Special',
    aspect: 'void',
    family: 'void',
    slotLabel: 'RMB Special',
    accentHex: BOON_FAMILY_META.void.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 2,
    statusTag: 'special',
    summaryFor: (r, lv = 1) => `+${Math.round(26 * eff(r, lv))}% RMB Special damage`,
    detailFor: () => 'Your RMB Special hits significantly harder.',
    shortStatFor: (r, lv = 1) => `+${Math.round(26 * eff(r, lv))}% Special`,
  },
  singularity_pulse: {
    id: 'singularity_pulse',
    name: 'Dash Stun',
    aspect: 'void',
    family: 'void',
    slotLabel: 'Dash',
    accentHex: BOON_FAMILY_META.void.accentHex,
    compatibility: 'universal',
    levelable: true,
    maxLevel: 5,
    maxStacks: 2,
    triggerCooldownSec: 1.5,
    statusTag: 'dash',
    summaryFor: (r, lv = 1) =>
      `Dashing deals ${Math.round(14 * eff(r, lv))} area damage & stuns nearby enemies`,
    detailFor: () => 'Interrupts nearby enemies whenever you dash.',
    shortStatFor: (r, lv = 1) => `${Math.round(14 * eff(r, lv))} Dash Stun`,
  },

  // ==========================================================================
  // WEAPON-SPECIFIC UPGRADES (8)
  // ==========================================================================
  dagger_phantom_echo: {
    id: 'dagger_phantom_echo',
    name: 'Teleport Slash',
    aspect: 'spectral',
    family: 'resonance',
    slotLabel: 'Daggers · E',
    accentHex: BOON_FAMILY_META.resonance.accentHex,
    compatibility: 'weapon_specific',
    requiredMechanics: ['spectral_fan', 'shadow_blink'],
    weaponCompatibilityLabel: 'Spectral Daggers',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'mark',
    summaryFor: (r, lv = 1) =>
      `Teleporting (E) triggers a free ${Math.round(26 * eff(r, lv))}-damage cross-slash`,
    detailFor: () => 'Hits everything around your target the moment you teleport.',
    shortStatFor: (r, lv = 1) => `${Math.round(26 * eff(r, lv))} E Slash`,
  },
  gravebreaker_seismic_charge: {
    id: 'gravebreaker_seismic_charge',
    name: 'Fast Slam',
    aspect: 'spectral',
    family: 'resonance',
    slotLabel: 'Gravebreaker · RMB',
    accentHex: BOON_FAMILY_META.resonance.accentHex,
    compatibility: 'weapon_specific',
    requiredMechanics: ['rupture_shockwave'],
    weaponCompatibilityLabel: 'Gravebreaker',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'special',
    summaryFor: (r, lv = 1) =>
      `Slam charges ${Math.round(28 * eff(r, lv))}% faster & deals +${Math.round(24 * eff(r, lv))}% damage`,
    detailFor: () => 'Reach full-power ground slams much faster in combat.',
    shortStatFor: (r, lv = 1) => `+${Math.round(28 * eff(r, lv))}% Charge`,
  },
  gravebreaker_aftershock: {
    id: 'gravebreaker_aftershock',
    name: 'Aftershock',
    aspect: 'overdrive',
    family: 'resonance',
    slotLabel: 'Gravebreaker',
    accentHex: BOON_FAMILY_META.resonance.accentHex,
    compatibility: 'weapon_specific',
    requiredMechanics: ['rupture_shockwave'],
    weaponCompatibilityLabel: 'Gravebreaker',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    triggerCooldownSec: 0.8,
    statusTag: 'stagger',
    summaryFor: (r, lv = 1) =>
      `3rd hit & Slam trigger a ${Math.round(24 * eff(r, lv))}-damage shock ring`,
    detailFor: () => 'Hits surrounding enemies whenever your big swings land.',
    shortStatFor: (r, lv = 1) => `${Math.round(24 * eff(r, lv))} Shock Ring`,
  },
  reapers_cryo_vent: {
    id: 'reapers_cryo_vent',
    name: 'Fast Cooling',
    aspect: 'spectral',
    family: 'resonance',
    slotLabel: 'Void Reapers · Heat',
    accentHex: BOON_FAMILY_META.resonance.accentHex,
    compatibility: 'weapon_specific',
    requiredMechanics: ['anomaly_heat'],
    weaponCompatibilityLabel: 'Void Reapers',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'special',
    summaryFor: (r, lv = 1) =>
      `+${Math.round(35 * eff(r, lv))}% faster cooling & high-heat Beam cools 32 Heat`,
    detailFor: () => 'Keep shooting nonstop by cooling your guns with RMB Beam.',
    shortStatFor: (r, lv = 1) => `+${Math.round(35 * eff(r, lv))}% Cool`,
  },
  reapers_overclock_rail: {
    id: 'reapers_overclock_rail',
    name: 'Mega Beam',
    aspect: 'void',
    family: 'resonance',
    slotLabel: 'Void Reapers · RMB',
    accentHex: BOON_FAMILY_META.resonance.accentHex,
    compatibility: 'weapon_specific',
    requiredMechanics: ['piercing_nullshot'],
    weaponCompatibilityLabel: 'Void Reapers',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'special',
    summaryFor: (r, lv = 1) =>
      `Beam deals +${Math.round(32 * eff(r, lv))}% damage & is ${Math.round(30 * getBoonLevelMultiplier(lv))}% wider`,
    detailFor: () => 'A wider, stronger piercing beam that cuts through groups.',
    shortStatFor: (r, lv = 1) => `+${Math.round(32 * eff(r, lv))}% Beam`,
  },
  reapers_ricochet_pulse: {
    id: 'reapers_ricochet_pulse',
    name: 'Dash Volley',
    aspect: 'overdrive',
    family: 'resonance',
    slotLabel: 'Void Reapers · Dash',
    accentHex: BOON_FAMILY_META.resonance.accentHex,
    compatibility: 'weapon_specific',
    requiredMechanics: ['crossfire_burst'],
    weaponCompatibilityLabel: 'Void Reapers',
    levelable: true,
    maxLevel: 3,
    maxStacks: 2,
    statusTag: 'dash',
    summaryFor: (r, lv = 1) =>
      `+${(isTopRarity(r) ? 2 : 1) + Math.floor((lv - 1) / 2)} extra Dash-Burst shots & -${Math.min(40, Math.round(20 * getBoonLevelMultiplier(lv)))}% Heat/shot`,
    detailFor: () => 'Fires more shots after dashing while building less heat.',
    shortStatFor: (r, lv = 1) => `+${(isTopRarity(r) ? 2 : 1) + Math.floor((lv - 1) / 2)} Burst`,
  },
  scythe_reaper_tether: {
    id: 'scythe_reaper_tether',
    name: 'Extra Marks',
    aspect: 'spectral',
    family: 'resonance',
    slotLabel: 'Rift Scythe · Marks',
    accentHex: BOON_FAMILY_META.resonance.accentHex,
    compatibility: 'weapon_specific',
    requiredMechanics: ['fracture_chain', 'fracture_mark'],
    weaponCompatibilityLabel: 'Rift Scythe',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'mark',
    summaryFor: (r, lv = 1) =>
      `Stack up to 4 Marks & +${Math.round(28 * eff(r, lv))}% Mark explosion damage`,
    detailFor: () => 'Huge burst damage when your 3rd hit explodes Marks.',
    shortStatFor: (r, lv = 1) => `+${Math.round(28 * eff(r, lv))}% Burst`,
  },
  scythe_abyssal_harvest: {
    id: 'scythe_abyssal_harvest',
    name: 'Giant Pull Field',
    aspect: 'void',
    family: 'resonance',
    slotLabel: 'Rift Scythe · RMB',
    accentHex: BOON_FAMILY_META.resonance.accentHex,
    compatibility: 'weapon_specific',
    requiredMechanics: ['event_horizon'],
    weaponCompatibilityLabel: 'Rift Scythe',
    levelable: true,
    maxLevel: 4,
    maxStacks: 2,
    statusTag: 'special',
    summaryFor: (r, lv = 1) =>
      `Pull Field lasts +${(0.6 * eff(r, lv)).toFixed(1)}s, +${(0.9 * getBoonLevelMultiplier(lv)).toFixed(1)}m wider & +${Math.round(35 * eff(r, lv))}% damage`,
    detailFor: () => 'Pulls a much bigger group of enemies together for longer.',
    shortStatFor: (r, lv = 1) => `+${Math.round(35 * eff(r, lv))}% Pull`,
  },

  // ==========================================================================
  // COMBO POWERS (6) — UNLOCKED BY COMBINING 2 POWERS
  // ==========================================================================
  syn_shatterstorm: {
    id: 'syn_shatterstorm',
    name: 'Combo · Dash Crit Storm',
    aspect: 'spectral',
    family: 'fracture',
    slotLabel: 'Combo · Crit + Speed',
    accentHex: '#38e8f2',
    compatibility: 'universal',
    isSynergy: true,
    synergyPrerequisites: ['execution_protocol', 'dash_ambush'],
    eligibleRarities: ['epic'],
    levelable: false,
    maxLevel: 1,
    maxStacks: 1,
    triggerCooldownSec: 0.5,
    statusTag: 'crit',
    summaryFor: () => 'Dash-Attacks ALWAYS Crit and fire a 34-damage blast',
    detailFor: () => 'Combines Precision Crit + Dash Strike.',
    shortStatFor: () => '100% Dash Crit',
  },
  syn_phantom_overdrive: {
    id: 'syn_phantom_overdrive',
    name: 'Combo · Turbo Dash',
    aspect: 'overdrive',
    family: 'momentum',
    slotLabel: 'Combo · Speed',
    accentHex: '#f43f5e',
    compatibility: 'universal',
    isSynergy: true,
    synergyPrerequisites: ['rift_dash', 'phantom_reflex'],
    eligibleRarities: ['epic'],
    levelable: false,
    maxLevel: 1,
    maxStacks: 1,
    triggerCooldownSec: 0.4,
    statusTag: 'dash',
    summaryFor: () => 'Dash Blast deals 2× damage, is wider, and cuts Special cooldown 15% per hit',
    detailFor: () => 'Combines Dash Blast + Extra Dash.',
    shortStatFor: () => '2× Dash Blast',
  },
  syn_entropy_singularity: {
    id: 'syn_entropy_singularity',
    name: 'Combo · Burn Blast',
    aspect: 'void',
    family: 'entropy',
    slotLabel: 'Combo · Burn + Area',
    accentHex: '#fb923c',
    compatibility: 'universal',
    isSynergy: true,
    synergyPrerequisites: ['corrosive_rift', 'horizon_echo'],
    eligibleRarities: ['epic'],
    levelable: false,
    maxLevel: 1,
    maxStacks: 1,
    triggerCooldownSec: 0.75,
    statusTag: 'entropy',
    summaryFor: () => 'Your RMB Special explodes Burn on enemies for +42 bonus damage',
    detailFor: () => 'Combines Burning Hits + Strong Special.',
    shortStatFor: () => 'Explode Burn',
  },
  syn_iron_juggernaut: {
    id: 'syn_iron_juggernaut',
    name: 'Combo · Stun Healer',
    aspect: 'void',
    family: 'bastion',
    slotLabel: 'Combo · Defense + Crit',
    accentHex: '#34d399',
    compatibility: 'universal',
    isSynergy: true,
    synergyPrerequisites: ['aegis_pulse', 'breaker_strike'],
    eligibleRarities: ['epic'],
    levelable: false,
    maxLevel: 1,
    maxStacks: 1,
    statusTag: 'stagger',
    summaryFor: () => '+35% Stun power & heal +10 HP every time you stun an enemy',
    detailFor: () => 'Combines Bonus Health + Guard Breaker.',
    shortStatFor: () => '+10 HP on Stun',
  },
  syn_thermal_annihilation: {
    id: 'syn_thermal_annihilation',
    name: 'Combo · Overdrive Beam',
    aspect: 'void',
    family: 'resonance',
    slotLabel: 'Combo · Void Reapers',
    accentHex: '#b784f7',
    compatibility: 'weapon_specific',
    requiredMechanics: ['anomaly_heat', 'piercing_nullshot'],
    weaponCompatibilityLabel: 'Void Reapers',
    isSynergy: true,
    synergyPrerequisites: ['reapers_cryo_vent', 'reapers_overclock_rail'],
    eligibleRarities: ['epic'],
    levelable: false,
    maxLevel: 1,
    maxStacks: 1,
    statusTag: 'special',
    summaryFor: () => 'Firing Beam above 55 Heat deals +45% damage, clears ALL Heat, and boosts fire rate +25%',
    detailFor: () => 'Combines Fast Cooling + Mega Beam.',
    shortStatFor: () => 'Zero-Heat Beam',
  },
  syn_reapers_horizon: {
    id: 'syn_reapers_horizon',
    name: 'Combo · Gravity Harvest',
    aspect: 'spectral',
    family: 'resonance',
    slotLabel: 'Combo · Rift Scythe',
    accentHex: '#2dd4bf',
    compatibility: 'weapon_specific',
    requiredMechanics: ['fracture_mark', 'event_horizon'],
    weaponCompatibilityLabel: 'Rift Scythe',
    isSynergy: true,
    synergyPrerequisites: ['scythe_reaper_tether', 'scythe_abyssal_harvest'],
    eligibleRarities: ['epic'],
    levelable: false,
    maxLevel: 1,
    maxStacks: 1,
    statusTag: 'mark',
    summaryFor: () => 'Pull Field instantly stacks max Marks on enemies & +40% Mark explosion damage',
    detailFor: () => 'Combines Extra Marks + Giant Pull Field.',
    shortStatFor: () => 'Max-Mark Pull',
  },

  // ==========================================================================
  // LEGENDARY POWERS (6)
  // ==========================================================================
  leg_fracture_executioner: {
    id: 'leg_fracture_executioner',
    name: 'Instant Finisher',
    aspect: 'spectral',
    family: 'fracture',
    slotLabel: 'Legendary · Crit',
    accentHex: '#f59e0b',
    compatibility: 'universal',
    isLegendary: true,
    eligibleRarities: ['legendary'],
    legendaryRequirementText: 'Requires 2 Crit Powers',
    legendaryPrerequisites: { minFamilyCount: { family: 'fracture', count: 2 } },
    levelable: false,
    maxLevel: 1,
    maxStacks: 1,
    statusTag: 'crit',
    summaryFor: () => 'Crits instantly kill normal enemies below 32% HP & deal +55% damage to bosses',
    detailFor: () => 'Finish off wounded enemies and shred bosses with crits.',
    shortStatFor: () => 'Crit Execute <32%',
  },
  leg_momentum_phantom_time: {
    id: 'leg_momentum_phantom_time',
    name: 'Endless Dash',
    aspect: 'overdrive',
    family: 'momentum',
    slotLabel: 'Legendary · Speed',
    accentHex: '#f59e0b',
    compatibility: 'universal',
    isLegendary: true,
    eligibleRarities: ['legendary'],
    legendaryRequirementText: 'Requires 2 Speed Powers',
    legendaryPrerequisites: { minFamilyCount: { family: 'momentum', count: 2 } },
    levelable: false,
    maxLevel: 1,
    maxStacks: 1,
    statusTag: 'dash',
    summaryFor: () => 'Every 3rd Dash refunds 1 Dash Charge & boosts your next 2 hits by +45%',
    detailFor: () => 'Dash nonstop and hit back with huge power.',
    shortStatFor: () => '3rd Dash Refund +45%',
  },
  leg_entropy_collapse: {
    id: 'leg_entropy_collapse',
    name: 'Wildfire',
    aspect: 'overdrive',
    family: 'entropy',
    slotLabel: 'Legendary · Burn',
    accentHex: '#f59e0b',
    compatibility: 'universal',
    isLegendary: true,
    eligibleRarities: ['legendary'],
    legendaryRequirementText: 'Requires Burning Hits + 1 Burn Power',
    legendaryPrerequisites: {
      requiredBoonIds: ['corrosive_rift'],
      minFamilyCount: { family: 'entropy', count: 2 },
    },
    levelable: false,
    maxLevel: 1,
    maxStacks: 1,
    triggerCooldownSec: 1.1,
    statusTag: 'entropy',
    summaryFor: () => 'Burn ticks 65% faster & hitting a burning enemy triggers a 52-damage blast',
    detailFor: () => 'Turns burning enemies into explosive chain reactions.',
    shortStatFor: () => '52 Burn Blast',
  },
  leg_bastion_unbreakable: {
    id: 'leg_bastion_unbreakable',
    name: 'Auto Shield',
    aspect: 'void',
    family: 'bastion',
    slotLabel: 'Legendary · Defense',
    accentHex: '#f59e0b',
    compatibility: 'universal',
    isLegendary: true,
    eligibleRarities: ['legendary'],
    legendaryRequirementText: 'Requires 2 Defense Powers',
    legendaryPrerequisites: { minFamilyCount: { family: 'bastion', count: 2 } },
    levelable: false,
    maxLevel: 1,
    maxStacks: 1,
    triggerCooldownSec: 12.0,
    statusTag: 'defense',
    summaryFor: () => 'Gain a free 1-hit Shield every 12s that blasts nearby enemies for 65 damage when broken',
    detailFor: () => 'Blocks hits automatically and punishes attackers.',
    shortStatFor: () => '12s Shield + 65 Blast',
  },
  leg_void_event_collapse: {
    id: 'leg_void_event_collapse',
    name: 'Gravity Pull',
    aspect: 'void',
    family: 'void',
    slotLabel: 'Legendary · Area',
    accentHex: '#f59e0b',
    compatibility: 'universal',
    isLegendary: true,
    eligibleRarities: ['legendary'],
    legendaryRequirementText: 'Requires 2 Area Powers',
    legendaryPrerequisites: { minFamilyCount: { family: 'void', count: 2 } },
    levelable: false,
    maxLevel: 1,
    maxStacks: 1,
    triggerCooldownSec: 2.0,
    statusTag: 'special',
    summaryFor: () => 'Your RMB Special pulls enemies inward & makes them take +25% damage',
    detailFor: () => 'Groups enemies up and weakens them every time you use RMB.',
    shortStatFor: () => 'Pull +25% Damage',
  },
  leg_resonance_ascendant: {
    id: 'leg_resonance_ascendant',
    name: 'Weapon Master',
    aspect: 'spectral',
    family: 'resonance',
    slotLabel: 'Legendary · Weapon',
    accentHex: '#f59e0b',
    compatibility: 'universal',
    isLegendary: true,
    eligibleRarities: ['legendary'],
    legendaryRequirementText: 'Requires 1 Weapon Power',
    legendaryPrerequisites: { minFamilyCount: { family: 'resonance', count: 1 } },
    levelable: false,
    maxLevel: 1,
    maxStacks: 1,
    statusTag: 'special',
    summaryFor: () => '+22% Special & Dash-Attack damage, plus supercharges your weapon',
    detailFor: () =>
      'Daggers double-slash on Teleport · Gravebreaker wider Slam · Pistols 2.5s zero-heat after Beam · Scythe longer Pull Field.',
    shortStatFor: () => 'Weapon Master',
  },
};

export const ALL_BOON_IDS: readonly BoonId[] = Object.freeze(
  Object.keys(BOON_CATALOG) as BoonId[]
);

export const SYNERGY_BOON_IDS: readonly BoonId[] = Object.freeze(
  ALL_BOON_IDS.filter((id) => Boolean(BOON_CATALOG[id].isSynergy))
);

export const LEGENDARY_BOON_IDS: readonly BoonId[] = Object.freeze(
  ALL_BOON_IDS.filter((id) => Boolean(BOON_CATALOG[id].isLegendary))
);

export function isBoonCompatibleWithWeapon(boonId: BoonId, weaponId: WeaponId): boolean {
  const entry = BOON_CATALOG[boonId];
  if (!entry) return false;
  if (entry.compatibility === 'universal') {
    return true;
  }
  const weapon = getWeaponDefinition(weaponId);
  if (entry.requiredMechanics && entry.requiredMechanics.length > 0) {
    const allPresent = entry.requiredMechanics.every((m) =>
      weapon.supportedMechanics.includes(m)
    );
    if (!allPresent) return false;
  }
  if (entry.requiredAnyMechanics && entry.requiredAnyMechanics.length > 0) {
    const anyPresent = entry.requiredAnyMechanics.some((m) =>
      weapon.supportedMechanics.includes(m)
    );
    if (!anyPresent) return false;
  }
  return true;
}

export function areSynergyPrerequisitesMet(
  boonId: BoonId,
  activeBoons: readonly ActiveBoon[]
): boolean {
  const entry = BOON_CATALOG[boonId];
  if (!entry || !entry.isSynergy || !entry.synergyPrerequisites) return true;
  const owned = new Set(activeBoons.map((b) => b.id));
  return entry.synergyPrerequisites.every((req) => owned.has(req));
}

export function areLegendaryPrerequisitesMet(
  boonId: BoonId,
  activeBoons: readonly ActiveBoon[]
): boolean {
  const entry = BOON_CATALOG[boonId];
  if (!entry || !entry.isLegendary) return true;
  const prereq = entry.legendaryPrerequisites;
  if (!prereq) return true;

  const owned = new Set(activeBoons.map((b) => b.id));
  if (owned.has(boonId)) return false;

  if (prereq.requiredBoonIds && !prereq.requiredBoonIds.every((id) => owned.has(id))) {
    return false;
  }
  if (prereq.requiredAnyBoonIds && !prereq.requiredAnyBoonIds.some((id) => owned.has(id))) {
    return false;
  }
  if (prereq.minFamilyCount) {
    const famCount = activeBoons.filter(
      (b) => b.family === prereq.minFamilyCount!.family && !b.isLegendary
    ).length;
    if (famCount < prereq.minFamilyCount.count) {
      return false;
    }
  }
  return true;
}

export function getCompatibleBoonIds(
  weaponId: WeaponId,
  activeBoons: readonly ActiveBoon[] = []
): BoonId[] {
  return ALL_BOON_IDS.filter((id) => {
    if (!isBoonCompatibleWithWeapon(id, weaponId)) return false;
    const entry = BOON_CATALOG[id];
    if (entry.isSynergy && !areSynergyPrerequisitesMet(id, activeBoons)) {
      return false;
    }
    if (entry.isLegendary && !areLegendaryPrerequisitesMet(id, activeBoons)) {
      return false;
    }
    return true;
  });
}

/**
 * Evaluates all weapon-compatible Synergies against the current active build,
 * identifying Active, Eligible (2/2 prereqs met, ready to draft!), and In-Progress (1/2).
 */
export function evaluateSynergyProgress(
  activeBoons: readonly ActiveBoon[],
  weaponId: WeaponId = DEFAULT_WEAPON_ID
): SynergyProgressInfo[] {
  const ownedIds = new Set(activeBoons.map((b) => b.id));
  const out: SynergyProgressInfo[] = [];

  for (const synId of SYNERGY_BOON_IDS) {
    if (!isBoonCompatibleWithWeapon(synId, weaponId)) continue;
    const entry = BOON_CATALOG[synId];
    if (!entry.synergyPrerequisites) continue;
    const [reqA, reqB] = entry.synergyPrerequisites;
    const ownedPrereqs: BoonId[] = [];
    if (ownedIds.has(reqA)) ownedPrereqs.push(reqA);
    if (ownedIds.has(reqB)) ownedPrereqs.push(reqB);
    const ownedCount = ownedPrereqs.length as 0 | 1 | 2;
    const isActive = ownedIds.has(synId);
    const isEligible = !isActive && ownedCount === 2;

    out.push({
      synergyId: synId,
      name: entry.name.replace(/^(Synergy|Combo)\s*·\s*/, ''),
      family: entry.family,
      accentHex: entry.accentHex,
      prerequisites: [reqA, reqB],
      prerequisiteNames: [BOON_CATALOG[reqA].name, BOON_CATALOG[reqB].name],
      ownedCount,
      ownedPrerequisiteIds: ownedPrereqs,
      isActive,
      isEligible,
      summary: entry.summaryFor('epic', 1),
      weaponCompatibilityLabel: entry.weaponCompatibilityLabel ?? 'Any Weapon',
    });
  }

  // Sort: Active first, then Eligible (2/2), then In-Progress (1/2), then Undiscovered (0/2)
  out.sort((a, b) => {
    const score = (s: SynergyProgressInfo) => (s.isActive ? 3 : s.isEligible ? 2 : s.ownedCount);
    return score(b) - score(a);
  });

  return out;
}

/**
 * Computes build-aware contextual tags for a single Power offer so the player immediately sees
 * WHY this Power matters for their active build.
 */
export function annotateBoonOfferForBuild(
  boonId: BoonId,
  activeBoons: readonly ActiveBoon[],
  weaponId: WeaponId
): BoonBuildRelationTag[] {
  const entry = BOON_CATALOG[boonId];
  if (!entry) return [];
  const tags: BoonBuildRelationTag[] = [];
  const ownedIds = new Set(activeBoons.map((b) => b.id));
  const ownedExisting = activeBoons.find((b) => b.id === boonId);

  if (entry.isLegendary) {
    tags.push({
      kind: 'legendary_pinnacle',
      label: 'Legendary',
      detail: entry.legendaryRequirementText ?? 'Rare build reward',
      accentHex: '#f59e0b',
    });
  }

  if (entry.isSynergy && entry.synergyPrerequisites) {
    const [a, b] = entry.synergyPrerequisites;
    tags.push({
      kind: 'synergy_active',
      label: 'Combo Ready',
      detail: `${BOON_CATALOG[a].name} + ${BOON_CATALOG[b].name}`,
      accentHex: entry.accentHex,
      relatedSynergyId: boonId,
    });
  }

  if (ownedExisting) {
    const nextLv = Math.min(entry.maxLevel, ownedExisting.level + 1);
    tags.push({
      kind: 'level_upgrade',
      label: `Lv.${ownedExisting.level} → Lv.${nextLv}`,
      detail: 'Levels up this Power',
      accentHex: '#38bdf8',
    });
  }

  // Check if picking this Power unlocks or progresses any weapon-compatible unowned Combo
  for (const synId of SYNERGY_BOON_IDS) {
    if (ownedIds.has(synId)) continue;
    if (!isBoonCompatibleWithWeapon(synId, weaponId)) continue;
    const synEntry = BOON_CATALOG[synId];
    if (!synEntry.synergyPrerequisites) continue;
    const [reqA, reqB] = synEntry.synergyPrerequisites;
    if (reqA !== boonId && reqB !== boonId) continue;
    const otherId = reqA === boonId ? reqB : reqA;
    const shortSynName = synEntry.name.replace(/^(Synergy|Combo)\s*·\s*/, '');
    if (ownedIds.has(otherId)) {
      tags.push({
        kind: 'unlocks_synergy',
        label: `Unlocks Combo: ${shortSynName}`,
        detail: `Pairs with ${BOON_CATALOG[otherId].name}`,
        accentHex: '#f59e0b',
        relatedSynergyId: synId,
      });
    } else if (!ownedExisting) {
      tags.push({
        kind: 'synergy_progress',
        label: `Combo Path: ${shortSynName}`,
        detail: `Pair with ${BOON_CATALOG[otherId].name}`,
        accentHex: synEntry.accentHex,
        relatedSynergyId: synId,
      });
    }
  }

  if (entry.compatibility === 'weapon_specific' && !entry.isSynergy) {
    tags.push({
      kind: 'weapon_evolution',
      label: `${entry.weaponCompatibilityLabel ?? 'Weapon'} Upgrade`,
      detail: 'Upgrades your weapon',
      accentHex: BOON_FAMILY_META.resonance.accentHex,
    });
  }

  // Family affinity / Legendary progress highlight
  const sameFamilyCount = activeBoons.filter((b) => b.family === entry.family && b.id !== boonId).length;
  if (sameFamilyCount > 0 && !entry.isSynergy && !entry.isLegendary) {
    const famMeta = BOON_FAMILY_META[entry.family];
    tags.push({
      kind: 'strengthens_build',
      label: `Fits ${famMeta.label} (${sameFamilyCount + 1})`,
      detail:
        sameFamilyCount === 1
          ? `Unlocks ${famMeta.label} Legendary`
          : `Strengthens your ${famMeta.label} build`,
      accentHex: famMeta.accentHex,
    });
  }

  // Status interaction highlight
  if (tags.length < 3 && entry.statusTag && !entry.isSynergy && !entry.isLegendary) {
    const matchingStatus = activeBoons.find(
      (b) => b.id !== boonId && BOON_CATALOG[b.id]?.statusTag === entry.statusTag
    );
    if (matchingStatus) {
      const statusNames: Record<NonNullable<BoonCatalogEntry['statusTag']>, string> = {
        mark: 'Mark Build',
        crit: 'Crit Build',
        entropy: 'Burn Build',
        stagger: 'Stun Build',
        dash: 'Dash Build',
        special: 'Special Build',
        defense: 'Defense Build',
      };
      tags.push({
        kind: 'status_combo',
        label: statusNames[entry.statusTag],
        detail: `Works with ${matchingStatus.name}`,
        accentHex: entry.accentHex,
      });
    }
  }

  return tags.slice(0, 3);
}

/**
 * Checks whether an acquired Boon can be upgraded by an Anomaly Catalyst.
 * Strictly blocks Synergies, Legendaries, non-levelable Boons, and Boons at maxLevel.
 */
export function canLevelBoon(boon: ActiveBoon): boolean {
  const entry = BOON_CATALOG[boon.id];
  if (!entry) return false;
  if (!entry.levelable || entry.isSynergy || entry.isLegendary) return false;
  const maxLv = boon.maxLevel ?? entry.maxLevel;
  return boon.level < maxLv;
}

/**
 * Builds an exact Current Lv -> Next Lv preview for an eligible acquired Boon.
 */
export function getCatalystUpgradePreview(boon: ActiveBoon): CatalystOffer | null {
  if (!canLevelBoon(boon)) return null;
  const entry = BOON_CATALOG[boon.id];
  const currentLevel = Math.max(1, boon.level);
  const maxLevel = boon.maxLevel ?? entry.maxLevel;
  const nextLevel = Math.min(maxLevel, currentLevel + 1);
  const prevPct = Math.round(getBoonLevelMultiplier(currentLevel) * 100);
  const nextPct = Math.round(getBoonLevelMultiplier(nextLevel) * 100);
  const gainPct = nextPct - prevPct;

  return {
    boonId: boon.id,
    name: entry.name,
    family: entry.family,
    rarity: boon.rarity,
    slotLabel: entry.slotLabel,
    accentHex: entry.accentHex,
    currentLevel,
    nextLevel,
    maxLevel,
    currentSummary: entry.summaryFor(boon.rarity, currentLevel),
    nextSummary: entry.summaryFor(boon.rarity, nextLevel),
    deltaHighlight: `Lv.${currentLevel} → Lv.${nextLevel} (+${gainPct}%)`,
    detail: entry.detailFor(boon.rarity, nextLevel),
  };
}

/**
 * Deterministically selects up to `count` eligible acquired Boons for an Anomaly Catalyst upgrade draft.
 * Never offers maxed, non-levelable, duplicate, Synergy, or Legendary Boons.
 */
export function rollCatalystOffers(
  seedState: { seed: number },
  activeBoons: readonly ActiveBoon[],
  count = 3
): CatalystOffer[] {
  const eligible = activeBoons.filter((b) => canLevelBoon(b));
  if (eligible.length === 0) return [];

  const nextRand = (): number => {
    seedState.seed = (seedState.seed * 1664525 + 1013904223) >>> 0;
    return seedState.seed / 0xffffffff;
  };

  const pool = [...eligible];
  const picked: ActiveBoon[] = [];
  while (picked.length < count && pool.length > 0) {
    const idx = Math.floor(nextRand() * pool.length);
    picked.push(pool[idx]);
    pool.splice(idx, 1);
  }

  return picked
    .map((b) => getCatalystUpgradePreview(b))
    .filter((offer): offer is CatalystOffer => offer !== null);
}

export interface BoonModifiers {
  comboDamageMult: number;
  finisherDamageMult: number;
  fanDamageMult: number;
  extraFanBlades: number;
  markDetonateMult: number;
  markedTargetDamageMult: number;
  extraMarkDurationSec: number;
  blinkCooldownMult: number;
  dashCooldownMult: number;
  extraDashCharges: number;
  dashBurstDamage: number;
  dashBurstRadiusBonus: number;
  dashStrikeBonusMult: number;
  critChance: number;
  critMultiplier: number;
  poiseDamageMult: number;
  healOnKill: number;
  maxHpBonus: number;
  markAoeDamage: number;
  markAoeRadius: number;
  // M9.3 Expanded family & weapon mechanics
  critChainDamage: number;
  staggeredTargetDamageMult: number;
  finisherWaveDamage: number;
  moveSpeedMult: number;
  killSurgeDamageBonus: number;
  killSpecialCdRefund: number;
  perfectDashCounterBonus: number;
  specialCooldownMult: number;
  entropyDps: number;
  entropyDeathNovaDamage: number;
  entropyTargetDamageMult: number;
  entropyLeechHeal: number;
  incomingDamageReduction: number;
  healOnChamberClear: number;
  highHpDamageBonus: number;
  reactiveBarrierDamage: number;
  specialSlowRatio: number;
  aoeSizeMult: number;
  specialDamageMult: number;
  dashVoidPulseDamage: number;
  // Weapon-specific Resonance & Synergy modifiers
  blinkEchoSlashDamage: number;
  ruptureChargeSpeedMult: number;
  ruptureDamageMult: number;
  gravebreakerAftershockDamage: number;
  heatCoolingMult: number;
  heatPerShotMult: number;
  nullshotVentOnHighHeat: boolean;
  nullshotDamageMult: number;
  nullshotWidthMult: number;
  extraCrossfireShots: number;
  extraFractureMaxStacks: number;
  fractureConsumeDamageMult: number;
  eventHorizonDurationBonus: number;
  eventHorizonRadiusBonus: number;
  eventHorizonTickDamageMult: number;
  // Synergy flags
  synergyDashGuaranteedCrit: boolean;
  synergyDashShatterDamage: number;
  synergyDashSpecialRefund: number;
  synergySpecialDetonatesEntropy: number;
  synergyHealOnStagger: number;
  synergyThermalAnnihilation: boolean;
  synergyCollapseHarvest: boolean;
  // 6 Legendary Pinnacle flags & values
  legendaryCritExecuteThreshold: number;
  legendaryCritBossBonusMult: number;
  legendaryThirdDashRefund: boolean;
  legendaryThirdDashEmpowerBonus: number;
  legendaryEntropyTickSpeedMult: number;
  legendaryEntropyEruptionDamage: number;
  legendaryBarrierCooldownSec: number;
  legendaryBarrierBlastDamage: number;
  legendarySpecialImplosionVulnBonus: number;
  legendaryMasterworkAscendant: boolean;
}

export function computeBoonModifiers(activeBoons: readonly ActiveBoon[]): BoonModifiers {
  const mods: BoonModifiers = {
    comboDamageMult: 1,
    finisherDamageMult: 1,
    fanDamageMult: 1,
    extraFanBlades: 0,
    markDetonateMult: 1,
    markedTargetDamageMult: 1,
    extraMarkDurationSec: 0,
    blinkCooldownMult: 1,
    dashCooldownMult: 1,
    extraDashCharges: 0,
    dashBurstDamage: 0,
    dashBurstRadiusBonus: 0,
    dashStrikeBonusMult: 1.2, // Innate Dash-Strike feel (+20% base bonus)
    critChance: 0.05,
    critMultiplier: 1.75,
    poiseDamageMult: 1,
    healOnKill: 0,
    maxHpBonus: 0,
    markAoeDamage: 0,
    markAoeRadius: 5.2,
    critChainDamage: 0,
    staggeredTargetDamageMult: 1,
    finisherWaveDamage: 0,
    moveSpeedMult: 1,
    killSurgeDamageBonus: 0,
    killSpecialCdRefund: 0,
    perfectDashCounterBonus: 0,
    specialCooldownMult: 1,
    entropyDps: 0,
    entropyDeathNovaDamage: 0,
    entropyTargetDamageMult: 1,
    entropyLeechHeal: 0,
    incomingDamageReduction: 0,
    healOnChamberClear: 0,
    highHpDamageBonus: 0,
    reactiveBarrierDamage: 0,
    specialSlowRatio: 0,
    aoeSizeMult: 1,
    specialDamageMult: 1,
    dashVoidPulseDamage: 0,
    blinkEchoSlashDamage: 0,
    ruptureChargeSpeedMult: 1,
    ruptureDamageMult: 1,
    gravebreakerAftershockDamage: 0,
    heatCoolingMult: 1,
    heatPerShotMult: 1,
    nullshotVentOnHighHeat: false,
    nullshotDamageMult: 1,
    nullshotWidthMult: 1,
    extraCrossfireShots: 0,
    extraFractureMaxStacks: 0,
    fractureConsumeDamageMult: 1,
    eventHorizonDurationBonus: 0,
    eventHorizonRadiusBonus: 0,
    eventHorizonTickDamageMult: 1,
    synergyDashGuaranteedCrit: false,
    synergyDashShatterDamage: 0,
    synergyDashSpecialRefund: 0,
    synergySpecialDetonatesEntropy: 0,
    synergyHealOnStagger: 0,
    synergyThermalAnnihilation: false,
    synergyCollapseHarvest: false,
    legendaryCritExecuteThreshold: 0,
    legendaryCritBossBonusMult: 0,
    legendaryThirdDashRefund: false,
    legendaryThirdDashEmpowerBonus: 0,
    legendaryEntropyTickSpeedMult: 1,
    legendaryEntropyEruptionDamage: 0,
    legendaryBarrierCooldownSec: 0,
    legendaryBarrierBlastDamage: 0,
    legendarySpecialImplosionVulnBonus: 0,
    legendaryMasterworkAscendant: false,
  };

  for (const boon of activeBoons) {
    const entry = BOON_CATALOG[boon.id];
    const maxLv = entry?.maxLevel ?? 5;
    const cappedLevel = Math.min(maxLv, Math.max(1, boon.level));
    const lvScale = getBoonLevelMultiplier(cappedLevel);
    const mult = getBoonTotalMultiplier(boon.rarity, cappedLevel);

    switch (boon.id) {
      case 'phase_edge':
        mods.comboDamageMult += 0.24 * mult;
        break;
      case 'shatter_fan':
        mods.extraFanBlades += isTopRarity(boon.rarity) ? 2 : 1;
        mods.fanDamageMult += 0.28 * mult;
        break;
      case 'chain_blink':
        mods.blinkCooldownMult *= Math.max(0.42, 1 - 0.22 * mult);
        mods.markDetonateMult += 0.35 * mult;
        break;
      case 'rift_dash':
        mods.dashBurstDamage += Math.round(18 * mult);
        break;
      case 'execution_protocol':
        mods.critChance = Math.min(0.8, mods.critChance + 0.18 * mult);
        break;
      case 'bloodlust_momentum':
        mods.healOnKill += Math.round(6 * mult);
        break;
      case 'breaker_strike':
        mods.poiseDamageMult += 0.36 * mult;
        mods.finisherDamageMult += 0.25 * mult;
        break;
      case 'dash_ambush':
        mods.dashStrikeBonusMult += 0.4 * mult;
        break;
      case 'aegis_pulse':
        mods.maxHpBonus += Math.round(25 * mult);
        break;
      case 'phantom_reflex':
        mods.extraDashCharges = Math.min(2, mods.extraDashCharges + 1);
        mods.dashCooldownMult *= Math.max(0.5, 1 - 0.16 * mult);
        break;
      case 'static_detonation':
        mods.markAoeDamage += Math.round(22 * mult);
        break;
      case 'resonant_mark':
        mods.markedTargetDamageMult += 0.2 * mult;
        mods.extraMarkDurationSec += 3.5;
        break;
      // Fracture additions
      case 'splinter_crit':
        mods.critChainDamage += Math.round(16 * mult);
        break;
      case 'hemorrhage_edge':
        mods.critMultiplier += 0.32 * mult;
        mods.critChance = Math.min(0.8, mods.critChance + 0.06 * lvScale);
        break;
      case 'expose_faultline':
        mods.staggeredTargetDamageMult += 0.3 * mult;
        break;
      case 'finisher_cascade':
        mods.finisherWaveDamage += Math.round(20 * mult);
        break;
      // Momentum additions
      case 'slipstream_cadence':
        mods.moveSpeedMult = Math.min(1.38, mods.moveSpeedMult + 0.14 * mult);
        mods.comboDamageMult += 0.12 * lvScale;
        break;
      case 'adrenaline_surge':
        mods.killSurgeDamageBonus += 0.22 * mult;
        mods.killSpecialCdRefund = Math.min(0.6, mods.killSpecialCdRefund + 0.35);
        break;
      case 'kinetic_rebound':
        mods.perfectDashCounterBonus += 0.45 * mult;
        break;
      case 'relentless_tempo':
        mods.specialCooldownMult *= Math.max(0.45, 1 - 0.18 * mult);
        break;
      // Entropy additions
      case 'corrosive_rift':
        mods.entropyDps += Math.round(7 * mult);
        break;
      case 'decay_cloud':
        mods.entropyDeathNovaDamage += Math.round(28 * mult);
        break;
      case 'volatile_residue':
        mods.entropyTargetDamageMult += 0.18 * mult;
        break;
      case 'entropy_leech':
        mods.entropyLeechHeal += Math.round(2 * mult);
        break;
      // Bastion additions
      case 'obsidian_ward':
        mods.incomingDamageReduction = Math.min(0.35, mods.incomingDamageReduction + 0.12 * mult);
        break;
      case 'second_wind':
        mods.healOnChamberClear += Math.round(18 * mult);
        break;
      case 'fortified_stance':
        mods.highHpDamageBonus += 0.2 * mult;
        break;
      case 'reactive_barrier':
        mods.reactiveBarrierDamage += Math.round(32 * mult);
        break;
      // Void additions
      case 'gravity_snare':
        mods.specialSlowRatio = Math.min(0.5, mods.specialSlowRatio + 0.22 * mult);
        break;
      case 'spatial_compression':
        mods.aoeSizeMult = Math.min(1.65, mods.aoeSizeMult + 0.22 * mult);
        mods.specialDamageMult += 0.14 * lvScale;
        break;
      case 'horizon_echo':
        mods.specialDamageMult += 0.26 * mult;
        break;
      case 'singularity_pulse':
        mods.dashVoidPulseDamage += Math.round(14 * mult);
        break;
      // Resonance weapon evolutions
      case 'dagger_phantom_echo':
        mods.blinkEchoSlashDamage += Math.round(26 * mult);
        break;
      case 'gravebreaker_seismic_charge':
        mods.ruptureChargeSpeedMult += 0.28 * mult;
        mods.ruptureDamageMult += 0.24 * mult;
        break;
      case 'gravebreaker_aftershock':
        mods.gravebreakerAftershockDamage += Math.round(24 * mult);
        break;
      case 'reapers_cryo_vent':
        mods.heatCoolingMult += 0.35 * mult;
        mods.nullshotVentOnHighHeat = true;
        break;
      case 'reapers_overclock_rail':
        mods.nullshotDamageMult += 0.32 * mult;
        mods.nullshotWidthMult += 0.3 * lvScale;
        break;
      case 'reapers_ricochet_pulse':
        mods.extraCrossfireShots += (isTopRarity(boon.rarity) ? 2 : 1) + Math.floor((cappedLevel - 1) / 2);
        mods.heatPerShotMult *= Math.max(0.6, 1 - 0.2 * lvScale);
        break;
      case 'scythe_reaper_tether':
        mods.extraFractureMaxStacks = Math.min(2, mods.extraFractureMaxStacks + 1);
        mods.fractureConsumeDamageMult += 0.28 * mult;
        break;
      case 'scythe_abyssal_harvest':
        mods.eventHorizonDurationBonus += 0.6 * mult;
        mods.eventHorizonRadiusBonus += 0.9 * lvScale;
        mods.eventHorizonTickDamageMult += 0.35 * mult;
        break;
      // Synergies
      case 'syn_shatterstorm':
        mods.synergyDashGuaranteedCrit = true;
        mods.synergyDashShatterDamage += 34;
        break;
      case 'syn_phantom_overdrive':
        mods.dashBurstDamage = Math.round(Math.max(mods.dashBurstDamage, 18) * 2);
        mods.dashBurstRadiusBonus += 2.0;
        mods.synergyDashSpecialRefund = 0.15;
        break;
      case 'syn_entropy_singularity':
        mods.synergySpecialDetonatesEntropy += 42;
        break;
      case 'syn_iron_juggernaut':
        mods.poiseDamageMult += 0.35;
        mods.synergyHealOnStagger += 10;
        break;
      case 'syn_thermal_annihilation':
        mods.synergyThermalAnnihilation = true;
        mods.nullshotVentOnHighHeat = true;
        break;
      case 'syn_reapers_horizon':
        mods.synergyCollapseHarvest = true;
        mods.fractureConsumeDamageMult += 0.4;
        break;
      // Legendary Pinnacles
      case 'leg_fracture_executioner':
        mods.legendaryCritExecuteThreshold = 0.32;
        mods.legendaryCritBossBonusMult = 0.55;
        break;
      case 'leg_momentum_phantom_time':
        mods.legendaryThirdDashRefund = true;
        mods.legendaryThirdDashEmpowerBonus = 0.45;
        break;
      case 'leg_entropy_collapse':
        mods.legendaryEntropyTickSpeedMult = 1.65;
        mods.legendaryEntropyEruptionDamage = 52;
        break;
      case 'leg_bastion_unbreakable':
        mods.legendaryBarrierCooldownSec = 12.0;
        mods.legendaryBarrierBlastDamage = 65;
        break;
      case 'leg_void_event_collapse':
        mods.legendarySpecialImplosionVulnBonus = 0.25;
        break;
      case 'leg_resonance_ascendant':
        mods.legendaryMasterworkAscendant = true;
        mods.specialDamageMult += 0.22;
        mods.dashStrikeBonusMult += 0.22;
        break;
    }
  }

  // Apply Spatial Compression to Mark AoE radius cleanly
  mods.markAoeRadius = Math.round(5.2 * mods.aoeSizeMult * 100) / 100;

  return mods;
}

export interface ResolveEffectiveBuildStatsInput {
  baseMaxHp?: number;
  baseDashCharges?: number;
  baseDashCooldownSec?: number;
  weaponId: WeaponId;
  aspectId?: WeaponAspectId | null;
  artifactId?: ArtifactId | null;
  chamberNumber?: number;
  permanentMods?: PermanentModifiers;
  boonMods: BoonModifiers;
  activeCorruptions?: readonly ActiveCorruptionModifier[];
  sanctuaryBonusMaxHp?: number;
}

/**
 * Single source of truth for effective combat stats derived from Permanent Upgrades,
 * Weapon Aspect, Anomaly Artifact, Active Boons, and Temporary Corruptions.
 * Used identically by gameplay systems and the Active Build Overview modal.
 */
export function resolveEffectiveBuildStats(
  input: ResolveEffectiveBuildStatsInput
): ResolvedBuildStats {
  const baseMaxHp = input.baseMaxHp ?? 100;
  const baseDashCharges = input.baseDashCharges ?? 2;
  const baseDashCooldownSec = input.baseDashCooldownSec ?? 0.55;
  const permanent = input.permanentMods ?? NEUTRAL_PERMANENT_MODIFIERS;
  const aspectMods = computeAspectCombatModifiers(input.weaponId, input.aspectId);
  const artifactFx = resolveArtifactEffectsForChamber(input.artifactId, input.chamberNumber ?? 1);
  const corrFx = computeCorruptionEffects(input.activeCorruptions ?? []);
  const b = input.boonMods;

  const preCorrMaxHp =
    computeEffectiveMaxHp(baseMaxHp, permanent, b.maxHpBonus + artifactFx.bonusMaxHp) +
    (input.sanctuaryBonusMaxHp ?? 0);
  const maxHp = Math.max(40, Math.round(preCorrMaxHp * corrFx.maxHpMult));

  const weaponDamageMult =
    permanent.weaponDamageMultiplier *
    aspectMods.primaryDamageMult *
    b.comboDamageMult *
    corrFx.weaponDamageMult;

  const specialDamageMult =
    permanent.weaponDamageMultiplier *
    aspectMods.specialDamageMult *
    b.specialDamageMult *
    corrFx.weaponDamageMult;

  const dashStrikeMult =
    aspectMods.dashStrikeDamageMult *
    (b.dashStrikeBonusMult + artifactFx.dashStrikeBonus);

  const critChance = Math.min(0.95, b.critChance + aspectMods.critChanceBonus);
  const poiseMult = b.poiseDamageMult * aspectMods.poiseDamageMult;

  // Mitigation stacks cleanly without ever reaching invulnerability (hard cap 42%)
  const combinedMitigation = Math.min(
    0.42,
    1 - (1 - permanent.incomingDamageReduction) * (1 - b.incomingDamageReduction)
  );

  const dashCharges = Math.max(1, baseDashCharges + b.extraDashCharges - corrFx.dashChargePenalty);
  const dashCooldownSec = computeEffectiveDashCooldown(
    baseDashCooldownSec,
    permanent,
    b.dashCooldownMult
  );

  const totalSpecialCdMult = Math.max(
    0.35,
    b.specialCooldownMult * aspectMods.specialCooldownMult * artifactFx.specialCooldownMult
  );
  const specialCooldownReductionPct = Math.round((1 - totalSpecialCdMult) * 100);

  const residueBonusPct = Math.round(
    (permanent.residueAffinityBonusRate +
      corrFx.residueBonusRate +
      artifactFx.specialEventResidueBonusRate) *
      100
  );

  return {
    maxHp,
    weaponDamageBonusPct: Math.round((weaponDamageMult - 1) * 100),
    specialDamageBonusPct: Math.round((specialDamageMult - 1) * 100),
    dashStrikeBonusPct: Math.round((dashStrikeMult - 1) * 100),
    critChancePct: Math.round(critChance * 100),
    critMultiplier: Math.round(b.critMultiplier * 100) / 100,
    poiseBreakBonusPct: Math.round((poiseMult - 1) * 100),
    damageMitigationPct: Math.round(combinedMitigation * 100),
    moveSpeedBonusPct: Math.round((b.moveSpeedMult - 1) * 100),
    dashCharges,
    dashCooldownSec,
    specialCooldownReductionPct,
    entropyDps: Math.round(b.entropyDps * b.legendaryEntropyTickSpeedMult),
    healOnKill: b.healOnKill,
    healOnChamberClear: b.healOnChamberClear,
    residueBonusPct,
  };
}

export interface RollBoonDraftOptions {
  preferredAspect?: BoonAspect;
  preferredFamily?: BoonFamily;
  count?: number;
  weaponId?: WeaponId;
  artifactId?: ArtifactId | null;
  guaranteedMinRarity?: 'rare' | 'epic' | 'exceptional';
  rarityBoost?: number;
}

/**
 * Weighted, build-aware, weapon-compatible, duplicate-preventing Boon draft roller.
 * - Filters strictly by equipped weapon compatibility, Legendary/Synergy prerequisites, & stack/level caps
 * - Honors equipped Anomaly Artifact family weights, early guarantees, and chamber-scoped rarity boosts
 * - Rolls 4-tier rarities deterministically (Common, Rare, Epic, Legendary)
 * - Annotates every offer with build-relation & synergy-progress metadata
 */
export function rollExpandedBoonOffers(
  seedState: { seed: number },
  activeBoons: readonly ActiveBoon[],
  chamberNumber: number,
  options: RollBoonDraftOptions = {}
): BoonOffer[] {
  const count = options.count ?? 3;
  const weaponId = options.weaponId ?? DEFAULT_WEAPON_ID;
  const artifactFx = resolveArtifactEffectsForChamber(options.artifactId, chamberNumber);
  const nextRand = (): number => {
    seedState.seed = (seedState.seed * 1664525 + 1013904223) >>> 0;
    return seedState.seed / 0xffffffff;
  };

  const ownedMap = new Map<BoonId, ActiveBoon>();
  const familyCounts = new Map<BoonFamily, number>();
  for (const b of activeBoons) {
    ownedMap.set(b.id, b);
    familyCounts.set(b.family, (familyCounts.get(b.family) ?? 0) + b.level);
  }

  // Eligible Boons: compatible with weapon, Synergy/Legendary prerequisites met, and below cap
  const eligible = getCompatibleBoonIds(weaponId, activeBoons).filter((id) => {
    const entry = BOON_CATALOG[id];
    const owned = ownedMap.get(id);
    if (owned && owned.level >= Math.min(entry.maxStacks, entry.maxLevel)) return false;
    return true;
  });

  const pool = eligible.length >= count ? eligible : getCompatibleBoonIds(weaponId, activeBoons);

  const effectivePreferredFamily =
    options.preferredFamily ??
    (!options.preferredAspect ? artifactFx.guaranteedFamilyForChamber ?? undefined : undefined);

  const weighted = pool.map((id) => {
    const entry = BOON_CATALOG[id];
    let weight = 1.0;
    const owned = ownedMap.get(id);
    // Prefer unowned Boons first for rich build diversity, allow stacking/leveling if pool narrows
    if (owned) weight *= 0.28;
    if (entry.isSynergy) weight *= 4.6; // High chance to showcase unlocked Synergy!
    if (entry.isLegendary) weight *= 3.4; // Reward meeting Legendary prerequisites!
    if (effectivePreferredFamily && entry.family === effectivePreferredFamily) weight *= 2.4;
    if (options.preferredAspect && entry.aspect === options.preferredAspect) weight *= 1.8;

    // Artifact family weight boost
    const artifactFamBonus = artifactFx.familyWeightBonus[entry.family] ?? 0;
    if (artifactFamBonus > 0) {
      weight *= 1 + artifactFamBonus;
    }

    // Build-aware family affinity & weapon-specific Resonance highlighting
    const famRank = familyCounts.get(entry.family) ?? 0;
    if (famRank > 0) weight *= 1 + Math.min(0.8, famRank * 0.25);
    if (entry.compatibility === 'weapon_specific') weight *= 1.35;
    return { id, weight };
  });

  const picked: BoonId[] = [];
  const available = [...weighted];

  const pickFromList = (list: Array<{ id: BoonId; weight: number }>): BoonId => {
    const totalW = list.reduce((s, item) => s + item.weight, 0);
    let cursor = nextRand() * totalW;
    let chosenIdx = list.length - 1;
    for (let i = 0; i < list.length; i++) {
      cursor -= list[i].weight;
      if (cursor <= 0) {
        chosenIdx = i;
        break;
      }
    }
    return list[chosenIdx].id;
  };

  // Slot 1: Honor preferredAspect / preferredFamily (preserves exact M9.3 door-bias contract)
  if (count > 0 && available.length > 0 && (options.preferredFamily || options.preferredAspect)) {
    const preferred = available.filter((item) => {
      const entry = BOON_CATALOG[item.id];
      if (options.preferredFamily) return entry.family === options.preferredFamily;
      if (options.preferredAspect) return entry.aspect === options.preferredAspect;
      return false;
    });
    if (preferred.length > 0) {
      const firstId = pickFromList(preferred);
      picked.push(firstId);
      const rmIdx = available.findIndex((a) => a.id === firstId);
      if (rmIdx >= 0) available.splice(rmIdx, 1);
    }
  }

  // Artifact guaranteed family slot (when not already satisfied by slot 1)
  if (
    picked.length < count &&
    available.length > 0 &&
    artifactFx.guaranteedFamilyForChamber &&
    !picked.some((id) => BOON_CATALOG[id].family === artifactFx.guaranteedFamilyForChamber)
  ) {
    const famPool = available.filter(
      (item) => BOON_CATALOG[item.id].family === artifactFx.guaranteedFamilyForChamber
    );
    if (famPool.length > 0) {
      const guaranteedId = pickFromList(famPool);
      picked.push(guaranteedId);
      const rmIdx = available.findIndex((a) => a.id === guaranteedId);
      if (rmIdx >= 0) available.splice(rmIdx, 1);
    }
  }

  while (picked.length < count && available.length > 0) {
    const chosenId = pickFromList(available);
    picked.push(chosenId);
    const rmIdx = available.findIndex((a) => a.id === chosenId);
    if (rmIdx >= 0) available.splice(rmIdx, 1);
  }

  const totalRarityBoost = (options.rarityBoost ?? 0) + artifactFx.rarityBoost;

  return picked.map((id, idx) => {
    const entry = BOON_CATALOG[id];
    const owned = ownedMap.get(id);
    const roll =
      nextRand() +
      (chamberNumber - 1) * 0.08 +
      totalRarityBoost +
      (idx === 0 && (options.preferredAspect || options.preferredFamily) ? 0.1 : 0);

    let rarity: CanonicalBoonRarity;
    if (entry.isLegendary) {
      rarity = 'legendary';
    } else if (entry.isSynergy) {
      rarity = 'epic';
    } else {
      rarity =
        roll > BOON_RARITY_CONFIG.epic.baseRollThreshold
          ? 'epic'
          : roll > BOON_RARITY_CONFIG.rare.baseRollThreshold
          ? 'rare'
          : 'common';
    }

    if (!entry.isLegendary) {
      if (options.guaranteedMinRarity === 'epic' || options.guaranteedMinRarity === 'exceptional') {
        rarity = 'epic';
      } else if (options.guaranteedMinRarity === 'rare' && rarity === 'common') {
        rarity = 'rare';
      }
    }

    const currentLevel = owned?.level ?? 0;
    const previewLevel = owned ? Math.min(entry.maxLevel, currentLevel + 1) : 1;
    const buildRelations = annotateBoonOfferForBuild(id, activeBoons, weaponId);

    return {
      id,
      name: entry.name,
      aspect: entry.aspect,
      family: entry.family,
      rarity,
      slotLabel: entry.slotLabel,
      summary: entry.summaryFor(rarity, owned ? currentLevel : 1),
      nextLevelSummary: owned ? entry.summaryFor(rarity, previewLevel) : undefined,
      detail: entry.detailFor(rarity, previewLevel),
      accentHex: entry.isLegendary ? BOON_RARITY_CONFIG.legendary.colorHex : entry.accentHex,
      weaponCompatibilityLabel: entry.weaponCompatibilityLabel ?? 'Universal',
      isSynergy: entry.isSynergy,
      isLegendary: entry.isLegendary,
      synergyPrerequisites: entry.synergyPrerequisites ? [...entry.synergyPrerequisites] : undefined,
      legendaryRequirementText: entry.legendaryRequirementText,
      currentStack: currentLevel,
      maxStacks: entry.maxStacks,
      maxLevel: entry.maxLevel,
      levelable: entry.levelable,
      buildRelations,
    };
  });
}
