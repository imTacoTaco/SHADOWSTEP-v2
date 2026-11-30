/**
 * SHADOWSTEP — Data-Driven Weapon Aspects System.
 *
 * Each of the 4 weapons maintains its original moveset as its free default Base Aspect
 * and gains a mechanically transformative Alternate Aspect unlockable permanently via
 * Anomaly Residue inside The Anchor Armory.
 *
 * Aspects are locked at run start inside RunLoadoutSnapshot and cannot be swapped mid-run.
 */

import type { WeaponAspectId, WeaponId } from './types';

export interface WeaponAspectCombatModifiers {
  /** Multiplier on primary attack damage (1.0 = base) */
  readonly primaryDamageMult: number;
  /** Multiplier on primary combo attack speed / animation pacing (1.0 = base, >1 = faster) */
  readonly attackSpeedMult: number;
  /** Multiplier on dash-attack damage */
  readonly dashStrikeDamageMult: number;
  /** Multiplier on weapon special damage */
  readonly specialDamageMult: number;
  /** Multiplier on weapon special cooldown (<1 = faster recharge) */
  readonly specialCooldownMult: number;
  /** Multiplier on weapon poise break */
  readonly poiseDamageMult: number;
  /** Flat bonus critical strike chance (0..0.3) */
  readonly critChanceBonus: number;
  // Aspect-specific mechanical transformations
  /** Eclipse Rend (Daggers): Shadow Blink resets Spectral Fan CD & Fan fires +2 piercing blades that detonate Marks */
  readonly blinkResetsFan: boolean;
  readonly bonusFanBlades: number;
  readonly fanDetonatesMark: boolean;
  /** Cataclysm Vanguard (Gravebreaker): +35% Rupture charge speed, Rupture pulls enemies inward, Dash-Cleave leaves tremor */
  readonly ruptureChargeSpeedMult: number;
  readonly rupturePullStrength: number;
  readonly dashCleaveTremorDamage: number;
  /** Overclock Breacher (Void Reapers): Above 50% Heat gain +22% fire rate & +18% Crit; Crossfire vents 18 Heat; Overheat threshold 88 */
  readonly highHeatFireRateBonus: number;
  readonly highHeatCritBonus: number;
  readonly crossfireHeatVent: number;
  readonly overheatThresholdOverride: number | null;
  /** Singularity Harvest (Rift Scythe): Rift Reap triggers mini pull vortex & Mark detonations refund 22% Event Horizon CD */
  readonly reapPullRadius: number;
  readonly markDetonateHorizonRefund: number;
  readonly bonusFractureConsumeMult: number;
}

export interface WeaponAspectDefinition {
  readonly id: WeaponAspectId;
  readonly weaponId: WeaponId;
  readonly name: string;
  readonly archetypeTag: string;
  readonly isBaseAspect: boolean;
  readonly unlockCostResidue: number;
  readonly accentHex: string;
  readonly summary: string;
  readonly mechanicalDelta: readonly string[];
  readonly tradeoffNote: string;
  readonly resonanceNote: string;
  readonly modifiers: WeaponAspectCombatModifiers;
}

const NEUTRAL_ASPECT_MODS: WeaponAspectCombatModifiers = Object.freeze({
  primaryDamageMult: 1.0,
  attackSpeedMult: 1.0,
  dashStrikeDamageMult: 1.0,
  specialDamageMult: 1.0,
  specialCooldownMult: 1.0,
  poiseDamageMult: 1.0,
  critChanceBonus: 0,
  blinkResetsFan: false,
  bonusFanBlades: 0,
  fanDetonatesMark: false,
  ruptureChargeSpeedMult: 1.0,
  rupturePullStrength: 0,
  dashCleaveTremorDamage: 0,
  highHeatFireRateBonus: 0,
  highHeatCritBonus: 0,
  crossfireHeatVent: 0,
  overheatThresholdOverride: null,
  reapPullRadius: 0,
  markDetonateHorizonRefund: 0,
  bonusFractureConsumeMult: 1.0,
});

export const DEFAULT_ASPECT_BY_WEAPON: Readonly<Record<WeaponId, WeaponAspectId>> = Object.freeze({
  spectral_daggers: 'aspect_daggers_phantom',
  phase_blade: 'aspect_phase_iaido',
  void_bow: 'aspect_bow_hunter',
  resonance_staff: 'aspect_staff_harmonic',
  gravebreaker: 'aspect_gravebreaker_obsidian',
  void_reapers: 'aspect_reapers_twin',
  rift_scythe: 'aspect_scythe_tether',
});

export const WEAPON_ASPECT_CATALOG: Readonly<Record<WeaponAspectId, WeaponAspectDefinition>> =
  Object.freeze({
    // =========================================================================
    // SPECTRAL DAGGERS
    // =========================================================================
    aspect_daggers_phantom: Object.freeze({
      id: 'aspect_daggers_phantom',
      weaponId: 'spectral_daggers',
      name: 'Standard',
      archetypeTag: 'Default · Fast & Balanced',
      isBaseAspect: true,
      unlockCostResidue: 0,
      accentHex: '#38e8f2',
      summary: 'Fast 3-hit slashes. Throw blades to mark enemies, then teleport behind them.',
      mechanicalDelta: [
        'Fast 3-hit melee combo',
        'RMB throws 3 blades that mark targets',
        'Press E to teleport behind a marked enemy',
      ],
      tradeoffNote: 'No downside — balanced for any build.',
      resonanceNote: 'Works with all Dagger powers.',
      modifiers: NEUTRAL_ASPECT_MODS,
    }),
    aspect_daggers_eclipse: Object.freeze({
      id: 'aspect_daggers_eclipse',
      weaponId: 'spectral_daggers',
      name: 'Eclipse',
      archetypeTag: 'Blade Throw & Teleport Loop',
      isBaseAspect: false,
      unlockCostResidue: 120,
      accentHex: '#2dd4bf',
      summary: 'Teleporting resets Blade Throw. Thrown blades explode Marks from range.',
      mechanicalDelta: [
        'Teleport (E) instantly resets Blade Throw (RMB)',
        '+2 extra thrown blades & +15% Special damage',
        'Throwing blades at marked enemies triggers a Mark blast',
      ],
      tradeoffNote: '-10% basic slash damage.',
      resonanceNote: 'Strong with Blade Throw & Mark powers.',
      modifiers: Object.freeze({
        ...NEUTRAL_ASPECT_MODS,
        primaryDamageMult: 0.9,
        specialDamageMult: 1.15,
        critChanceBonus: 0.06,
        blinkResetsFan: true,
        bonusFanBlades: 2,
        fanDetonatesMark: true,
      }),
    }),

    // =========================================================================
    // PHASE BLADE
    // =========================================================================
    aspect_phase_iaido: Object.freeze({
      id: 'aspect_phase_iaido',
      weaponId: 'phase_blade',
      name: 'Standard',
      archetypeTag: 'Default · Plasma Iaido',
      isBaseAspect: true,
      unlockCostResidue: 0,
      accentHex: '#a855f7',
      summary: 'Razor-sharp electric-violet katana slashes with sweeping reach and Phase Sever waves.',
      mechanicalDelta: [
        'Sweeping 3-hit plasma katana combo',
        'High-speed Blink Iaido Dash-Thrust',
        'RMB launches 3 electric-violet plasma waves',
      ],
      tradeoffNote: 'No downside — balanced precision blade.',
      resonanceNote: 'Works with all Blade & Crit powers.',
      modifiers: NEUTRAL_ASPECT_MODS,
    }),
    aspect_phase_phantom: Object.freeze({
      id: 'aspect_phase_phantom',
      weaponId: 'phase_blade',
      name: 'Phantom Edge',
      archetypeTag: 'Crit Iaido & Wave Burst',
      isBaseAspect: false,
      unlockCostResidue: 130,
      accentHex: '#d946ef',
      summary: 'Faster slashes, +12% Crit chance, and +2 extra Phase Sever waves on RMB.',
      mechanicalDelta: [
        '+14% attack speed & +12% Crit chance',
        '+2 extra violet waves on Phase Sever (RMB)',
        '+18% Dash-Thrust damage',
      ],
      tradeoffNote: '-10% base poise stagger per strike.',
      resonanceNote: 'Strong with Crit & Dash-Strike powers.',
      modifiers: Object.freeze({
        ...NEUTRAL_ASPECT_MODS,
        attackSpeedMult: 1.14,
        dashStrikeDamageMult: 1.18,
        poiseDamageMult: 0.9,
        critChanceBonus: 0.12,
        bonusFanBlades: 2,
      }),
    }),

    // =========================================================================
    // VOID BOW
    // =========================================================================
    aspect_bow_hunter: Object.freeze({
      id: 'aspect_bow_hunter',
      weaponId: 'void_bow',
      name: 'Standard',
      archetypeTag: 'Default · Piercing Recurve',
      isBaseAspect: true,
      unlockCostResidue: 0,
      accentHex: '#818cf8',
      summary: 'Crisp void-energy arrows with piercing Power Shots and a 5-arrow RMB Volley.',
      mechanicalDelta: [
        'Rapid energy arrows with zero overheat',
        'Every 3rd arrow pierces all targets in line',
        'RMB unleashes a wide 5-arrow Void Volley',
      ],
      tradeoffNote: 'No downside — versatile precision bow.',
      resonanceNote: 'Works with all Ranged & Crit powers.',
      modifiers: NEUTRAL_ASPECT_MODS,
    }),
    aspect_bow_tempest: Object.freeze({
      id: 'aspect_bow_tempest',
      weaponId: 'void_bow',
      name: 'Tempest Volley',
      archetypeTag: '7-Arrow Scatter Barrage',
      isBaseAspect: false,
      unlockCostResidue: 145,
      accentHex: '#38bdf8',
      summary: 'Void Volley fires 7 arrows with +20% Special damage and faster recharge.',
      mechanicalDelta: [
        '+2 extra Void Volley arrows (7-arrow fan)',
        '+20% Void Volley damage & 18% faster cooldown',
        '+10% Crit chance on all arrows',
      ],
      tradeoffNote: '-8% primary arrow damage.',
      resonanceNote: 'Strong with Special & Mark powers.',
      modifiers: Object.freeze({
        ...NEUTRAL_ASPECT_MODS,
        primaryDamageMult: 0.92,
        specialDamageMult: 1.2,
        specialCooldownMult: 0.82,
        critChanceBonus: 0.1,
        bonusFanBlades: 2,
        fanDetonatesMark: true,
      }),
    }),

    // =========================================================================
    // RESONANCE STAFF
    // =========================================================================
    aspect_staff_harmonic: Object.freeze({
      id: 'aspect_staff_harmonic',
      weaponId: 'resonance_staff',
      name: 'Standard',
      archetypeTag: 'Default · Gyro Polearm',
      isBaseAspect: true,
      unlockCostResidue: 0,
      accentHex: '#c084fc',
      summary: 'Wide arcane polearm sweeps and a pulsing gravity ring that pulls and shatters crowds.',
      mechanicalDelta: [
        'Wide 3-hit harmonic sweeps that stack Marks',
        '3rd hit slams an amethyst nova that shatters Marks',
        'RMB deploys a Resonance Pulse pull vortex',
      ],
      tradeoffNote: 'No downside — dominant crowd control.',
      resonanceNote: 'Works with all Area & Mark powers.',
      modifiers: NEUTRAL_ASPECT_MODS,
    }),
    aspect_staff_supernova: Object.freeze({
      id: 'aspect_staff_supernova',
      weaponId: 'resonance_staff',
      name: 'Supernova Core',
      archetypeTag: 'Vortex Shatter & Cooldown Reset',
      isBaseAspect: false,
      unlockCostResidue: 155,
      accentHex: '#e879f9',
      summary: 'Amethyst Nova explosions deal +30% Mark damage and refund Resonance Pulse cooldown.',
      mechanicalDelta: [
        '+30% Mark explosion damage on Hit 3',
        'Shattering Marks refunds 25% of Resonance Pulse CD',
        '+15% Resonance Pulse vortex damage',
      ],
      tradeoffNote: '-8% hit 1 & hit 2 base damage.',
      resonanceNote: 'Strong with Mark & Vortex powers.',
      modifiers: Object.freeze({
        ...NEUTRAL_ASPECT_MODS,
        primaryDamageMult: 0.92,
        specialDamageMult: 1.15,
        reapPullRadius: 4.8,
        markDetonateHorizonRefund: 0.25,
        bonusFractureConsumeMult: 1.3,
      }),
    }),

    // =========================================================================
    // GRAVEBREAKER
    // =========================================================================
    aspect_gravebreaker_obsidian: Object.freeze({
      id: 'aspect_gravebreaker_obsidian',
      weaponId: 'gravebreaker',
      name: 'Standard',
      archetypeTag: 'Default · Heavy Swings',
      isBaseAspect: true,
      unlockCostResidue: 0,
      accentHex: '#b784f7',
      summary: 'Slow, wide greatsword swings that break enemy guard, plus a charged shockwave.',
      mechanicalDelta: [
        'Wide 3-hit heavy sword swings',
        'Hold RMB to charge a heavy ground shockwave',
        'Dash-attack closes distance with a heavy cleave',
      ],
      tradeoffNote: 'No downside — solid heavy melee.',
      resonanceNote: 'Works with all Greatsword powers.',
      modifiers: NEUTRAL_ASPECT_MODS,
    }),
    aspect_gravebreaker_cataclysm: Object.freeze({
      id: 'aspect_gravebreaker_cataclysm',
      weaponId: 'gravebreaker',
      name: 'Quake',
      archetypeTag: 'Fast Charge & Ground Quake',
      isBaseAspect: false,
      unlockCostResidue: 140,
      accentHex: '#f43f5e',
      summary: 'Slam charges 35% faster and pulls enemies in. Dash-attack creates a shock ring.',
      mechanicalDelta: [
        'Slam (RMB) charges +35% faster and pulls targets inward',
        'Dash-attack triggers a 22-damage shock ring',
        '+20% Stun power on all hits',
      ],
      tradeoffNote: '+15% Slam cooldown & -8% swing speed.',
      resonanceNote: 'Strong with Slam & Stun powers.',
      modifiers: Object.freeze({
        ...NEUTRAL_ASPECT_MODS,
        attackSpeedMult: 0.92,
        specialCooldownMult: 1.15,
        poiseDamageMult: 1.2,
        dashStrikeDamageMult: 1.15,
        ruptureChargeSpeedMult: 1.35,
        rupturePullStrength: 2.4,
        dashCleaveTremorDamage: 22,
      }),
    }),

    // =========================================================================
    // VOID REAPERS
    // =========================================================================
    aspect_reapers_twin: Object.freeze({
      id: 'aspect_reapers_twin',
      weaponId: 'void_reapers',
      name: 'Standard',
      archetypeTag: 'Default · Dual Pistols',
      isBaseAspect: true,
      unlockCostResidue: 0,
      accentHex: '#38e8f2',
      summary: 'Rapid dual pistols with a 100-Heat gauge, dash bursts, and a piercing beam.',
      mechanicalDelta: [
        'Hold LMB to rapid-fire alternating shots',
        'Dash-attack fires a quick 3-shot burst',
        'RMB fires a piercing beam (stronger above 65% Heat)',
      ],
      tradeoffNote: 'No downside — reliable ranged fire.',
      resonanceNote: 'Works with all Pistol powers.',
      modifiers: NEUTRAL_ASPECT_MODS,
    }),
    aspect_reapers_overclock: Object.freeze({
      id: 'aspect_reapers_overclock',
      weaponId: 'void_reapers',
      name: 'Overclock',
      archetypeTag: 'High-Heat Crit Pistols',
      isBaseAspect: false,
      unlockCostResidue: 150,
      accentHex: '#f59e0b',
      summary: 'Above 50% Heat, shoot 22% faster with +18% Crit. Dash-burst cools 18 Heat.',
      mechanicalDelta: [
        'Above 50% Heat: +22% fire rate & +18% Crit chance',
        'Dash-attack cools 18 Heat immediately',
        '+12% Beam (RMB) damage',
      ],
      tradeoffNote: 'Overheats earlier at 88 Heat instead of 100.',
      resonanceNote: 'Strong with Cooling & Crit powers.',
      modifiers: Object.freeze({
        ...NEUTRAL_ASPECT_MODS,
        specialDamageMult: 1.12,
        highHeatFireRateBonus: 0.22,
        highHeatCritBonus: 0.18,
        crossfireHeatVent: 18,
        overheatThresholdOverride: 88,
      }),
    }),

    // =========================================================================
    // RIFT SCYTHE
    // =========================================================================
    aspect_scythe_tether: Object.freeze({
      id: 'aspect_scythe_tether',
      weaponId: 'rift_scythe',
      name: 'Standard',
      archetypeTag: 'Default · Mid-Range Sweeps',
      isBaseAspect: true,
      unlockCostResidue: 0,
      accentHex: '#b784f7',
      summary: 'Long-reach chain scythe. Stack Marks with sweeps, pull groups in, then explode them.',
      mechanicalDelta: [
        'Long-reach 3-hit sweeps that stack Marks',
        '3rd hit explodes all Marks for burst damage',
        'RMB drops a gravity field that pulls enemies together',
      ],
      tradeoffNote: 'No downside — versatile crowd control.',
      resonanceNote: 'Works with all Scythe powers.',
      modifiers: NEUTRAL_ASPECT_MODS,
    }),
    aspect_scythe_singularity: Object.freeze({
      id: 'aspect_scythe_singularity',
      weaponId: 'rift_scythe',
      name: 'Vortex',
      archetypeTag: 'Pull & Explode Groups',
      isBaseAspect: false,
      unlockCostResidue: 160,
      accentHex: '#c084fc',
      summary: 'Your 3rd hit pulls enemies inward before exploding Marks, recharging Pull Field.',
      mechanicalDelta: [
        '3rd hit pulls nearby enemies in before exploding Marks',
        'Exploding Marks refunds 22% of Pull Field cooldown',
        '+25% Mark explosion damage',
      ],
      tradeoffNote: '-10% hit 1 & hit 2 damage.',
      resonanceNote: 'Strong with Mark & Pull Field powers.',
      modifiers: Object.freeze({
        ...NEUTRAL_ASPECT_MODS,
        primaryDamageMult: 0.9,
        reapPullRadius: 4.6,
        markDetonateHorizonRefund: 0.22,
        bonusFractureConsumeMult: 1.25,
      }),
    }),
  });

export const ALL_WEAPON_ASPECT_IDS: readonly WeaponAspectId[] = Object.freeze(
  Object.keys(WEAPON_ASPECT_CATALOG) as WeaponAspectId[]
);

export const BASE_WEAPON_ASPECT_IDS: readonly WeaponAspectId[] = Object.freeze(
  ALL_WEAPON_ASPECT_IDS.filter((id) => WEAPON_ASPECT_CATALOG[id].isBaseAspect)
);

export function isValidWeaponAspectId(value: unknown): value is WeaponAspectId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(WEAPON_ASPECT_CATALOG, value)
  );
}

export function getWeaponAspectDefinition(aspectId: WeaponAspectId): WeaponAspectDefinition {
  return WEAPON_ASPECT_CATALOG[aspectId] ?? WEAPON_ASPECT_CATALOG.aspect_daggers_phantom;
}

export function getDefaultAspectForWeapon(weaponId: WeaponId): WeaponAspectId {
  return DEFAULT_ASPECT_BY_WEAPON[weaponId] ?? 'aspect_daggers_phantom';
}

export function getAspectsForWeapon(weaponId: WeaponId): readonly WeaponAspectDefinition[] {
  return ALL_WEAPON_ASPECT_IDS.map((id) => WEAPON_ASPECT_CATALOG[id]).filter(
    (a) => a.weaponId === weaponId
  );
}

export function isValidAspectForWeapon(weaponId: WeaponId, aspectId: unknown): aspectId is WeaponAspectId {
  if (!isValidWeaponAspectId(aspectId)) return false;
  return WEAPON_ASPECT_CATALOG[aspectId].weaponId === weaponId;
}

export function computeAspectCombatModifiers(
  weaponId: WeaponId,
  aspectId?: WeaponAspectId | null
): WeaponAspectCombatModifiers {
  if (!aspectId || !isValidAspectForWeapon(weaponId, aspectId)) {
    return WEAPON_ASPECT_CATALOG[getDefaultAspectForWeapon(weaponId)].modifiers;
  }
  return WEAPON_ASPECT_CATALOG[aspectId].modifiers;
}
