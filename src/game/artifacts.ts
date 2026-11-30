/**
 * SHADOWSTEP — Anomaly Artifacts (Keepsake-Style Next-Run Loadout Modifiers).
 *
 * Six balanced permanent-unlock Artifacts equipped inside The Anchor prior to departure.
 * One Artifact can be active per official Anomaly Run and locks into the run-start loadout.
 *
 * Design principles:
 * - Guide early build direction without invalidating roguelite randomness.
 * - Clearly scoped: limited-duration rarity boosts, family weighting, starting protection,
 *   or weapon-mechanic tuning — never trivializing encounters.
 */

import type { ArtifactId, BoonFamily } from './types';

export interface ArtifactEffectProfile {
  /** Optional Boon family weight bonus (+0.6 = +60% offer weight) */
  readonly familyWeightBonus?: Partial<Record<BoonFamily, number>>;
  /** Guarantees at least 1 Boon of this family on Chamber 1 (or Chamber 1–2 for Resonance) */
  readonly guaranteedFamilyInChambers?: {
    readonly family: BoonFamily;
    readonly maxChamber: number;
  };
  /** Flat rarity roll boost limited to chambers <= rarityBoostMaxChamber */
  readonly rarityBoost: number;
  readonly rarityBoostMaxChamber: number;
  /** Flat bonus Max Vitality active during the run */
  readonly bonusMaxHp: number;
  /** Absorbs the first hit taken in every chamber (1-hit shield) */
  readonly chamberFirstHitShield: boolean;
  /** Flat Dash-Strike damage multiplier bonus (e.g. 0.12 = +12%) */
  readonly dashStrikeBonus: number;
  /** Multiplier on Weapon Special cooldown (<1 = faster) */
  readonly specialCooldownMult: number;
  /** Bonus Residue multiplier applied to special chambers (Fracture Trial, Cache, Elite Hunt) */
  readonly specialEventResidueBonusRate: number;
}

export interface ArtifactDefinition {
  readonly id: ArtifactId;
  readonly name: string;
  readonly subtitle: string;
  readonly isStarter: boolean;
  readonly unlockCostResidue: number;
  readonly accentHex: string;
  readonly iconKind: 'prism' | 'aegis' | 'shard' | 'coil' | 'ampoule' | 'tuning_fork';
  readonly summary: string;
  readonly detail: string;
  readonly scopeLabel: string;
  readonly effect: ArtifactEffectProfile;
}

export const DEFAULT_ARTIFACT_ID: ArtifactId = 'artifact_fracture_prism';

export const ARTIFACT_CATALOG: Readonly<Record<ArtifactId, ArtifactDefinition>> = Object.freeze({
  artifact_fracture_prism: Object.freeze({
    id: 'artifact_fracture_prism',
    name: 'Crit Charm',
    subtitle: 'Starter Charm',
    isStarter: true,
    unlockCostResidue: 0,
    accentHex: '#38e8f2',
    iconKind: 'prism',
    summary: 'More Crit powers offered. Guaranteed Crit power in Room 1.',
    detail: 'Helps you start a critical-hit build right away.',
    scopeLabel: 'Crit',
    effect: Object.freeze({
      familyWeightBonus: Object.freeze({ fracture: 0.6 }),
      guaranteedFamilyInChambers: Object.freeze({ family: 'fracture', maxChamber: 1 }),
      rarityBoost: 0,
      rarityBoostMaxChamber: 0,
      bonusMaxHp: 0,
      chamberFirstHitShield: false,
      dashStrikeBonus: 0,
      specialCooldownMult: 1.0,
      specialEventResidueBonusRate: 0,
    }),
  }),
  artifact_bastion_seal: Object.freeze({
    id: 'artifact_bastion_seal',
    name: 'Shield Charm',
    subtitle: 'Defense',
    isStarter: false,
    unlockCostResidue: 60,
    accentHex: '#34d399',
    iconKind: 'aegis',
    summary: '+25 Max HP and blocks the first hit you take in every room.',
    detail: 'Great for learning fights safely.',
    scopeLabel: 'Defense',
    effect: Object.freeze({
      familyWeightBonus: Object.freeze({ bastion: 0.35 }),
      rarityBoost: 0,
      rarityBoostMaxChamber: 0,
      bonusMaxHp: 25,
      chamberFirstHitShield: true,
      dashStrikeBonus: 0,
      specialCooldownMult: 1.0,
      specialEventResidueBonusRate: 0,
    }),
  }),
  artifact_gilded_shard: Object.freeze({
    id: 'artifact_gilded_shard',
    name: 'Lucky Charm',
    subtitle: 'Higher Rarity',
    isStarter: false,
    unlockCostResidue: 90,
    accentHex: '#f59e0b',
    iconKind: 'shard',
    summary: '+18% chance for Rare & Epic powers in Rooms 1–3.',
    detail: 'Boosts early power quality.',
    scopeLabel: 'Rarity',
    effect: Object.freeze({
      rarityBoost: 0.18,
      rarityBoostMaxChamber: 3,
      bonusMaxHp: 0,
      chamberFirstHitShield: false,
      dashStrikeBonus: 0,
      specialCooldownMult: 1.0,
      specialEventResidueBonusRate: 0,
    }),
  }),
  artifact_momentum_coil: Object.freeze({
    id: 'artifact_momentum_coil',
    name: 'Dash Charm',
    subtitle: 'Speed',
    isStarter: false,
    unlockCostResidue: 75,
    accentHex: '#f43f5e',
    iconKind: 'coil',
    summary: '+12% Dash Attack damage. Guaranteed Dash power in Room 1.',
    detail: 'Great for fast hit-and-run play.',
    scopeLabel: 'Dash',
    effect: Object.freeze({
      familyWeightBonus: Object.freeze({ momentum: 0.6 }),
      guaranteedFamilyInChambers: Object.freeze({ family: 'momentum', maxChamber: 1 }),
      rarityBoost: 0,
      rarityBoostMaxChamber: 0,
      bonusMaxHp: 0,
      chamberFirstHitShield: false,
      dashStrikeBonus: 0.12,
      specialCooldownMult: 1.0,
      specialEventResidueBonusRate: 0,
    }),
  }),
  artifact_entropy_vial: Object.freeze({
    id: 'artifact_entropy_vial',
    name: 'Burn Charm',
    subtitle: 'Burn & Bonus Currency',
    isStarter: false,
    unlockCostResidue: 80,
    accentHex: '#fb923c',
    iconKind: 'ampoule',
    summary: 'More Burn & Control powers, plus +20% currency from special rooms.',
    detail: 'Rewards extra currency and damage-over-time builds.',
    scopeLabel: 'Burn',
    effect: Object.freeze({
      familyWeightBonus: Object.freeze({ entropy: 0.55, void: 0.55 }),
      guaranteedFamilyInChambers: Object.freeze({ family: 'entropy', maxChamber: 1 }),
      rarityBoost: 0,
      rarityBoostMaxChamber: 0,
      bonusMaxHp: 0,
      chamberFirstHitShield: false,
      dashStrikeBonus: 0,
      specialCooldownMult: 1.0,
      specialEventResidueBonusRate: 0.2,
    }),
  }),
  artifact_resonance_core: Object.freeze({
    id: 'artifact_resonance_core',
    name: 'Weapon Charm',
    subtitle: 'Weapon Powers',
    isStarter: false,
    unlockCostResidue: 110,
    accentHex: '#2dd4bf',
    iconKind: 'tuning_fork',
    summary: '-15% Special cooldown. Guaranteed Weapon power in Rooms 1–2.',
    detail: 'Unlocks your weapon’s signature upgrades early.',
    scopeLabel: 'Weapon',
    effect: Object.freeze({
      familyWeightBonus: Object.freeze({ resonance: 0.65 }),
      guaranteedFamilyInChambers: Object.freeze({ family: 'resonance', maxChamber: 2 }),
      rarityBoost: 0,
      rarityBoostMaxChamber: 0,
      bonusMaxHp: 0,
      chamberFirstHitShield: false,
      dashStrikeBonus: 0,
      specialCooldownMult: 0.85,
      specialEventResidueBonusRate: 0,
    }),
  }),
});

export const ALL_ARTIFACT_IDS: readonly ArtifactId[] = Object.freeze(
  Object.keys(ARTIFACT_CATALOG) as ArtifactId[]
);

export const ARTIFACT_LIST: readonly ArtifactDefinition[] = Object.freeze(
  ALL_ARTIFACT_IDS.map((id) => ARTIFACT_CATALOG[id])
);

export function isValidArtifactId(value: unknown): value is ArtifactId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ARTIFACT_CATALOG, value);
}

export function getArtifactDefinition(artifactId: ArtifactId | null | undefined): ArtifactDefinition | null {
  if (!artifactId || !isValidArtifactId(artifactId)) return null;
  return ARTIFACT_CATALOG[artifactId];
}

export interface ResolvedArtifactRunEffects {
  readonly artifactId: ArtifactId | null;
  readonly artifactName: string;
  readonly familyWeightBonus: Partial<Record<BoonFamily, number>>;
  readonly guaranteedFamilyForChamber: BoonFamily | null;
  readonly rarityBoost: number;
  readonly bonusMaxHp: number;
  readonly chamberFirstHitShield: boolean;
  readonly dashStrikeBonus: number;
  readonly specialCooldownMult: number;
  readonly specialEventResidueBonusRate: number;
}

export const NEUTRAL_ARTIFACT_EFFECTS: ResolvedArtifactRunEffects = Object.freeze({
  artifactId: null,
  artifactName: 'None',
  familyWeightBonus: Object.freeze({}),
  guaranteedFamilyForChamber: null,
  rarityBoost: 0,
  bonusMaxHp: 0,
  chamberFirstHitShield: false,
  dashStrikeBonus: 0,
  specialCooldownMult: 1.0,
  specialEventResidueBonusRate: 0,
});

/**
 * Resolves the active Artifact's combat & draft effects for a specific chamber number.
 * Ensures limited-duration effects (such as Chambers 1–3 rarity boost or Chamber 1 family guarantee)
 * expire cleanly on later chambers.
 */
export function resolveArtifactEffectsForChamber(
  artifactId: ArtifactId | null | undefined,
  chamberNumber: number
): ResolvedArtifactRunEffects {
  const def = getArtifactDefinition(artifactId);
  if (!def) return NEUTRAL_ARTIFACT_EFFECTS;

  const ch = Math.max(1, Math.floor(chamberNumber));
  const e = def.effect;
  const rarityBoost = e.rarityBoost > 0 && ch <= e.rarityBoostMaxChamber ? e.rarityBoost : 0;
  const guaranteedFamilyForChamber =
    e.guaranteedFamilyInChambers && ch <= e.guaranteedFamilyInChambers.maxChamber
      ? e.guaranteedFamilyInChambers.family
      : null;

  return {
    artifactId: def.id,
    artifactName: def.name,
    familyWeightBonus: e.familyWeightBonus ?? {},
    guaranteedFamilyForChamber,
    rarityBoost,
    bonusMaxHp: e.bonusMaxHp,
    chamberFirstHitShield: e.chamberFirstHitShield,
    dashStrikeBonus: e.dashStrikeBonus,
    specialCooldownMult: e.specialCooldownMult,
    specialEventResidueBonusRate: e.specialEventResidueBonusRate,
  };
}
