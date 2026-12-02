/**
 * SHADOWSTEP — M8.4A / M8.4B Modular Weapon Architecture & Four-Weapon Arsenal Catalog.
 *
 * Centralizes strongly typed weapon definitions separated from runtime combat state:
 *   1. Spectral Daggers (0 Residue)   — Assassin: rapid slashes, Spectral Fan, Spectral Mark & Shadow Blink
 *   2. Gravebreaker     (150 Residue) — Juggernaut: deliberate heavy cleaves, high stagger, charged Rupture shockwave
 *   3. Void Reapers     (200 Residue) — Gunslinger: sustained Twin Fire, Anomaly Heat, Nullshot piercing rail, Crossfire dash burst
 *   4. Rift Scythe      (250 Residue) — Controller: 3-stage extending Fracture Chain, Fracture Marks, Event Horizon gravity pull, Severance dash sweep
 */

import { getArtifactDefinition } from './artifacts';
import { DARK_MYTHIC_HEX, DARK_MYTHIC_INT } from './palette';
import type { EncounterMode, WeaponId } from './types';
import {
  getDefaultAspectForWeapon,
  getWeaponAspectDefinition,
  isValidAspectForWeapon,
} from './weaponAspects';

export type WeaponCategory =
  | 'melee_twin'
  | 'melee_heavy'
  | 'ranged'
  | 'projectile'
  | 'crowd_control';

export type WeaponHitboxShape =
  | 'arc'
  | 'overhead_corridor'
  | 'directional_wave'
  | 'projectile'
  | 'chain_lash';

export type WeaponMechanicTag =
  | 'primary_combo'
  | 'dash_strike'
  | 'spectral_fan'
  | 'spectral_mark'
  | 'shadow_blink'
  | 'rupture_shockwave'
  | 'ranged_projectiles'
  | 'anomaly_heat'
  | 'piercing_nullshot'
  | 'crossfire_burst'
  | 'fracture_chain'
  | 'fracture_mark'
  | 'event_horizon';

export type WeaponAttackClipId =
  | 'Attack1'
  | 'Attack2'
  | 'Attack3'
  | 'GbAttack1'
  | 'GbAttack2'
  | 'GbAttack3'
  | 'GbDashStrike'
  | 'VrTwinFire'
  | 'VrCrossfire'
  | 'RsChainLash'
  | 'RsCrescentSweep'
  | 'RsRiftReap'
  | 'RsSeverance'
  | 'MageCast'
  | 'MageNova';

export type WeaponSpecialClipId =
  | 'ThrowDagger'
  | 'GbRuptureRelease'
  | 'VrNullshotRelease'
  | 'RsEventHorizonCast';

export interface WeaponAttackSpec {
  step: 1 | 2 | 3;
  name: string;
  clipName: WeaponAttackClipId;
  hitboxShape: WeaponHitboxShape;
  windup: number;
  active: number;
  recovery: number;
  /** Earliest timestamp inside recovery when this strike can chain into the next step (null = must finish recovery or dash-cancel). */
  chainCancelAt: number | null;
  /** Earliest timestamp inside recovery when normal movement can smoothly break out. */
  moveCancelAt: number;
  damage: number;
  poiseDamage: number;
  range: number;
  /** Cosine of half-cone angle for arc hitboxes (or forward alignment threshold for corridor hitboxes). */
  arcCos: number;
  /** Optional corridor half-width for focused overhead/corridor or chain-lash strikes. */
  corridorHalfWidth?: number;
  lungeSpeed: number;
  hitstop: number;
  knockback: number;
  shake: number;
  isDashStrike?: boolean;
  /** Rift Scythe visual chain extension ratio [0..1] during active strike */
  chainExtendRatio?: number;
  /** Rift Scythe Fracture Mark interaction */
  appliesFractureMark?: boolean;
  consumesFractureMarks?: boolean;
}

export interface InstantFanSpecialSpec {
  readonly kind: 'instant_fan';
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly inputHint: string;
  readonly cooldown: number;
  readonly bladeCount: number;
  readonly spreadRad: number;
  readonly maxRange: number;
  readonly projectileSpeed: number;
  readonly damage: number;
  readonly poiseDamage: number;
  readonly appliesSpectralMark: boolean;
  readonly releaseClip: WeaponSpecialClipId;
}

export interface RuptureSpecialSpec {
  readonly kind: 'charge_shockwave';
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly inputHint: string;
  readonly cooldown: number;
  readonly minChargeSec: number;
  readonly fullChargeSec: number;
  readonly autoReleaseSec: number;
  readonly recoverySec: number;
  readonly moveSpeedMultWhileCharging: number;
  readonly minDamage: number;
  readonly maxDamage: number;
  readonly minPoise: number;
  readonly maxPoise: number;
  readonly minRange: number;
  readonly maxRange: number;
  readonly minHalfWidth: number;
  readonly maxHalfWidth: number;
  readonly minKnockback: number;
  readonly maxKnockback: number;
  readonly hitstop: number;
  readonly shakeMin: number;
  readonly shakeMax: number;
  readonly chargeClip: 'GbRuptureCharge';
  readonly releaseClip: WeaponSpecialClipId;
}

export interface PiercingNullshotSpecialSpec {
  readonly kind: 'piercing_nullshot';
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly inputHint: string;
  readonly cooldown: number;
  readonly chargeSec: number;
  readonly recoverySec: number;
  readonly range: number;
  readonly beamRadius: number;
  readonly damage: number;
  readonly poiseDamage: number;
  readonly knockback: number;
  readonly heatCost: number;
  readonly thermalOverchargeMult: number;
  readonly hitstop: number;
  readonly shake: number;
  readonly releaseClip: WeaponSpecialClipId;
}

export interface EventHorizonSpecialSpec {
  readonly kind: 'event_horizon_field';
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly inputHint: string;
  readonly cooldown: number;
  readonly recoverySec: number;
  readonly castRange: number;
  readonly fieldRadius: number;
  readonly durationSec: number;
  readonly tickIntervalSec: number;
  readonly tickDamage: number;
  readonly tickPoise: number;
  readonly pullSpeed: number;
  readonly maxDisplacementPerEnemy: number;
  readonly appliesFractureMarkOnTick: boolean;
  readonly releaseClip: WeaponSpecialClipId;
}

export type WeaponSpecialDefinition =
  | InstantFanSpecialSpec
  | RuptureSpecialSpec
  | PiercingNullshotSpecialSpec
  | EventHorizonSpecialSpec;

export interface WeaponRelativeStats {
  /** Normalized 1–100 comparative display values for The Armory */
  readonly damage: number;
  readonly speed: number;
  readonly reach: number;
  readonly stagger: number;
  readonly commitment: number;
}

export interface WeaponVisualAudioIds {
  readonly modelId:
    | 'spectral_daggers_twin'
    | 'phase_blade_katana'
    | 'void_bow_recurve'
    | 'resonance_staff_polearm'
    | 'gravebreaker_greatsword'
    | 'void_reapers_dual_pistols'
    | 'rift_scythe_chain';
  readonly slashVfxId:
    | 'dagger_arc'
    | 'phase_blade_arc'
    | 'void_bow_shot'
    | 'resonance_staff_arc'
    | 'greatsword_cleave'
    | 'void_reaper_muzzle'
    | 'rift_scythe_arc';
  readonly specialVfxId:
    | 'spectral_fan_blades'
    | 'phase_sever_wave'
    | 'void_bow_volley'
    | 'resonance_pulse_vortex'
    | 'rupture_shockwave'
    | 'nullshot_rail'
    | 'event_horizon_vortex';
  readonly swingAudioId:
    | 'dagger_slash'
    | 'phase_blade_cut'
    | 'void_bow_twang'
    | 'resonance_staff_sweep'
    | 'greatsword_swing'
    | 'void_reaper_shot'
    | 'rift_scythe_lash';
  readonly hitAudioId:
    | 'dagger_hit'
    | 'phase_blade_hit'
    | 'void_bow_impact'
    | 'resonance_staff_impact'
    | 'greatsword_impact'
    | 'void_reaper_impact'
    | 'rift_scythe_reap';
  readonly specialAudioId:
    | 'spectral_fan_cast'
    | 'rupture_detonation'
    | 'nullshot_fire'
    | 'event_horizon_cast';
}

export interface WeaponRangedConfig {
  readonly fireIntervalSec: number;
  readonly projectileSpeed: number;
  readonly projectileRadius: number;
  readonly maxRange: number;
  readonly damagePerShot: number;
  readonly poisePerShot: number;
  readonly knockbackPerShot: number;
  readonly crossfireShotCount: number;
  readonly crossfireIntervalSec: number;
  readonly crossfireDamagePerShot: number;
  readonly crossfireSpreadRad: number;
}

export interface WeaponMechanicsConfig {
  readonly usesSpectralMark: boolean;
  readonly usesShadowBlink: boolean;
  readonly usesAnomalyHeat: boolean;
  readonly usesFractureMarks: boolean;
  readonly hitSourceKind:
    | 'dagger'
    | 'phase_blade'
    | 'void_bow'
    | 'resonance_staff'
    | 'greatsword'
    | 'void_reaper'
    | 'rift_scythe';
  readonly specialHitSourceKind: 'special_fan' | 'rupture' | 'nullshot' | 'event_horizon';
  readonly comboResetWindow: number;
  readonly softTargetRange: number;
  readonly basicName: string;
  readonly specialName: string;
  readonly dashStrikeName: string;
  readonly blinkName: string;
  readonly dashName: string;
  readonly twoHandedGrip: boolean;
  readonly uniqueMechanicTitle: string;
  readonly uniqueMechanicSummary: string;
  readonly ranged?: WeaponRangedConfig;
}

export interface WeaponPermanentModCompatibility {
  readonly lethalResonanceAppliesToPrimary: boolean;
  readonly lethalResonanceAppliesToDashStrike: boolean;
  readonly lethalResonanceAppliesToSpecial: boolean;
}

export interface WeaponDefinition {
  readonly id: WeaponId;
  readonly name: string;
  readonly subtitle: string;
  readonly combatIdentity: string;
  readonly description: string;
  readonly category: WeaponCategory;
  readonly unlockCost: number;
  readonly unlockedByDefault: boolean;
  readonly accentHex: string;
  readonly accentInt: number;
  readonly relativeStats: WeaponRelativeStats;
  readonly comboSequence: readonly [WeaponAttackSpec, WeaponAttackSpec, WeaponAttackSpec];
  readonly dashStrike: WeaponAttackSpec;
  readonly special: WeaponSpecialDefinition;
  readonly mechanics: WeaponMechanicsConfig;
  readonly visualAudio: WeaponVisualAudioIds;
  readonly supportedMechanics: readonly WeaponMechanicTag[];
  readonly permanentModCompatibility: WeaponPermanentModCompatibility;
}

export const WEAPON_IDS: readonly WeaponId[] = Object.freeze([
  'spectral_daggers',
  'phase_blade',
  'void_bow',
  'resonance_staff',
  'gravebreaker',
  'void_reapers',
  'rift_scythe',
]);

export const DEFAULT_WEAPON_ID: WeaponId = 'spectral_daggers';

/**
 * Centralized strongly typed four-weapon arsenal catalog.
 * Only fully implemented, playable weapons belong here.
 */
export const WEAPON_CATALOG: Readonly<Record<WeaponId, WeaponDefinition>> = Object.freeze({
  spectral_daggers: {
    id: 'spectral_daggers',
    name: 'Spectral Daggers',
    subtitle: 'Fast Twin Blades',
    combatIdentity: 'Fast · Marks & Teleport',
    description:
      'Fast twin blades. Throw blades (RMB) to mark enemies, then teleport behind them (E).',
    category: 'melee_twin',
    unlockCost: 0,
    unlockedByDefault: true,
    accentHex: DARK_MYTHIC_HEX.spectralCyan,
    accentInt: DARK_MYTHIC_INT.spectralCyan,
    relativeStats: {
      damage: 58,
      speed: 94,
      reach: 52,
      stagger: 48,
      commitment: 28,
    },
    comboSequence: [
      {
        step: 1,
        name: 'Forehand Slice',
        clipName: 'Attack1',
        hitboxShape: 'arc',
        windup: 0.075,
        active: 0.105,
        recovery: 0.18,
        chainCancelAt: 0.035,
        moveCancelAt: 0.11,
        damage: 16,
        poiseDamage: 14,
        range: 2.8,
        arcCos: 0.2,
        lungeSpeed: 4.8,
        hitstop: 0.028,
        knockback: 1.9,
        shake: 0.13,
      },
      {
        step: 2,
        name: 'Cross Slash',
        clipName: 'Attack2',
        hitboxShape: 'arc',
        windup: 0.065,
        active: 0.105,
        recovery: 0.19,
        chainCancelAt: 0.035,
        moveCancelAt: 0.115,
        damage: 19,
        poiseDamage: 18,
        range: 2.9,
        arcCos: 0.12,
        lungeSpeed: 5.8,
        hitstop: 0.034,
        knockback: 2.4,
        shake: 0.17,
      },
      {
        step: 3,
        name: 'Twin Cross-Cleave',
        clipName: 'Attack3',
        hitboxShape: 'arc',
        windup: 0.11,
        active: 0.13,
        recovery: 0.3,
        chainCancelAt: null,
        moveCancelAt: 0.21,
        damage: 30,
        poiseDamage: 32,
        range: 3.25,
        arcCos: -0.1,
        lungeSpeed: 7.8,
        hitstop: 0.056,
        knockback: 5.4,
        shake: 0.34,
      },
    ],
    dashStrike: {
      step: 1,
      name: 'Slipstream Lunge',
      clipName: 'Attack1',
      hitboxShape: 'arc',
      windup: 0.06,
      active: 0.105,
      recovery: 0.17,
      chainCancelAt: 0.035,
      moveCancelAt: 0.1,
      damage: 16,
      poiseDamage: 16,
      range: 3.05,
      arcCos: 0.15,
      lungeSpeed: 6.4,
      hitstop: 0.032,
      knockback: 2.3,
      shake: 0.16,
      isDashStrike: true,
    },
    special: {
      kind: 'instant_fan',
      id: 'spectral_fan',
      name: 'Blade Throw',
      description: 'Throw 3 blades forward that damage and Mark enemies.',
      inputHint: 'RMB · Instant',
      cooldown: 1.55,
      bladeCount: 3,
      spreadRad: 0.19,
      maxRange: 14.5,
      projectileSpeed: 34.0,
      damage: 12,
      poiseDamage: 10,
      appliesSpectralMark: true,
      releaseClip: 'ThrowDagger',
    },
    mechanics: {
      usesSpectralMark: true,
      usesShadowBlink: true,
      usesAnomalyHeat: false,
      usesFractureMarks: false,
      hitSourceKind: 'dagger',
      specialHitSourceKind: 'special_fan',
      comboResetWindow: 0.78,
      softTargetRange: 5.5,
      basicName: 'Slash Combo',
      specialName: 'Blade Throw',
      dashStrikeName: 'Dash Slash',
      blinkName: 'Shadow Blink',
      dashName: 'Dash',
      twoHandedGrip: false,
      uniqueMechanicTitle: 'Mark & Shadow Blink',
      uniqueMechanicSummary:
        'Throw blades (RMB) to Mark enemies, then press E to Blink behind them for a 3-hit Shadow Combo.',
    },
    visualAudio: {
      modelId: 'spectral_daggers_twin',
      slashVfxId: 'dagger_arc',
      specialVfxId: 'spectral_fan_blades',
      swingAudioId: 'dagger_slash',
      hitAudioId: 'dagger_hit',
      specialAudioId: 'spectral_fan_cast',
    },
    supportedMechanics: [
      'primary_combo',
      'dash_strike',
      'spectral_fan',
      'spectral_mark',
      'shadow_blink',
    ],
    permanentModCompatibility: {
      lethalResonanceAppliesToPrimary: true,
      lethalResonanceAppliesToDashStrike: true,
      lethalResonanceAppliesToSpecial: true,
    },
  },

  phase_blade: {
    id: 'phase_blade',
    name: 'Phase Blade',
    subtitle: 'Plasma Katana',
    combatIdentity: 'Precision · Iaido Slashes & Wave',
    description:
      'High-frequency plasma katana with sweeping Iaido slashes and electric-violet crescent wave specials.',
    category: 'melee_twin',
    unlockCost: 100,
    unlockedByDefault: false,
    accentHex: '#a855f7',
    accentInt: 0xa855f7,
    relativeStats: {
      damage: 78,
      speed: 86,
      reach: 74,
      stagger: 64,
      commitment: 42,
    },
    comboSequence: [
      {
        step: 1,
        name: 'Iaido Draw Cut',
        clipName: 'Attack1',
        hitboxShape: 'arc',
        windup: 0.085,
        active: 0.11,
        recovery: 0.21,
        chainCancelAt: 0.045,
        moveCancelAt: 0.13,
        damage: 22,
        poiseDamage: 20,
        range: 3.65,
        arcCos: 0.08,
        lungeSpeed: 5.8,
        hitstop: 0.034,
        knockback: 2.6,
        shake: 0.16,
      },
      {
        step: 2,
        name: 'Rising Violet Crescent',
        clipName: 'Attack2',
        hitboxShape: 'arc',
        windup: 0.08,
        active: 0.115,
        recovery: 0.22,
        chainCancelAt: 0.045,
        moveCancelAt: 0.135,
        damage: 26,
        poiseDamage: 24,
        range: 3.85,
        arcCos: 0.0,
        lungeSpeed: 6.4,
        hitstop: 0.04,
        knockback: 3.1,
        shake: 0.2,
      },
      {
        step: 3,
        name: 'Phase Judgment',
        clipName: 'Attack3',
        hitboxShape: 'arc',
        windup: 0.13,
        active: 0.135,
        recovery: 0.33,
        chainCancelAt: null,
        moveCancelAt: 0.23,
        damage: 42,
        poiseDamage: 44,
        range: 4.25,
        arcCos: -0.18,
        lungeSpeed: 8.6,
        hitstop: 0.062,
        knockback: 6.0,
        shake: 0.38,
      },
    ],
    dashStrike: {
      step: 1,
      name: 'Blink Iaido Thrust',
      clipName: 'Attack1',
      hitboxShape: 'overhead_corridor',
      windup: 0.065,
      active: 0.115,
      recovery: 0.19,
      chainCancelAt: 0.045,
      moveCancelAt: 0.12,
      damage: 28,
      poiseDamage: 26,
      range: 4.4,
      arcCos: 0.45,
      corridorHalfWidth: 1.25,
      lungeSpeed: 8.4,
      hitstop: 0.04,
      knockback: 3.2,
      shake: 0.21,
      isDashStrike: true,
    },
    special: {
      kind: 'instant_fan',
      id: 'phase_sever',
      name: 'Phase Sever',
      description: 'Unleashes 3 piercing electric-violet plasma crescents that cut straight through crowds.',
      inputHint: 'RMB · Piercing Waves',
      cooldown: 1.85,
      bladeCount: 3,
      spreadRad: 0.22,
      maxRange: 14.5,
      projectileSpeed: 37.0,
      damage: 19,
      poiseDamage: 16,
      appliesSpectralMark: false,
      releaseClip: 'ThrowDagger',
    },
    mechanics: {
      usesSpectralMark: false,
      usesShadowBlink: false,
      usesAnomalyHeat: false,
      usesFractureMarks: false,
      hitSourceKind: 'phase_blade',
      specialHitSourceKind: 'special_fan',
      comboResetWindow: 0.84,
      softTargetRange: 6.2,
      basicName: 'Iaido Combo',
      specialName: 'Phase Sever',
      dashStrikeName: 'Blink Thrust',
      blinkName: 'Judgement Flash',
      dashName: 'Dash',
      twoHandedGrip: false,
      uniqueMechanicTitle: 'Iaido & Judgement Flash',
      uniqueMechanicSummary:
        'RMB fires piercing plasma crescents; E dashes through foes and triggers 3 delayed Judgement Cuts.',
    },
    visualAudio: {
      modelId: 'phase_blade_katana',
      slashVfxId: 'phase_blade_arc',
      specialVfxId: 'phase_sever_wave',
      swingAudioId: 'phase_blade_cut',
      hitAudioId: 'phase_blade_hit',
      specialAudioId: 'spectral_fan_cast',
    },
    supportedMechanics: ['primary_combo', 'dash_strike', 'spectral_fan'],
    permanentModCompatibility: {
      lethalResonanceAppliesToPrimary: true,
      lethalResonanceAppliesToDashStrike: true,
      lethalResonanceAppliesToSpecial: true,
    },
  },

  void_bow: {
    id: 'void_bow',
    name: 'Void Bow',
    subtitle: 'Recurve Energy Bow',
    combatIdentity: 'Ranged · Piercing Arrows & Volley',
    description:
      'High-tech recurve energy bow firing crackling violet void arrows with a wide 5-arrow Void Volley special.',
    category: 'ranged',
    unlockCost: 140,
    unlockedByDefault: false,
    accentHex: '#818cf8',
    accentInt: 0x818cf8,
    relativeStats: {
      damage: 82,
      speed: 78,
      reach: 98,
      stagger: 56,
      commitment: 36,
    },
    comboSequence: [
      {
        step: 1,
        name: 'Quick Loose',
        clipName: 'VrTwinFire',
        hitboxShape: 'projectile',
        windup: 0.04,
        active: 0.06,
        recovery: 0.09,
        chainCancelAt: 0.04,
        moveCancelAt: 0.03,
        damage: 20,
        poiseDamage: 14,
        range: 21.0,
        arcCos: 0.92,
        lungeSpeed: 0,
        hitstop: 0.016,
        knockback: 1.8,
        shake: 0.08,
      },
      {
        step: 2,
        name: 'Snap Draw',
        clipName: 'VrTwinFire',
        hitboxShape: 'projectile',
        windup: 0.04,
        active: 0.06,
        recovery: 0.09,
        chainCancelAt: 0.04,
        moveCancelAt: 0.03,
        damage: 22,
        poiseDamage: 16,
        range: 21.0,
        arcCos: 0.92,
        lungeSpeed: 0,
        hitstop: 0.018,
        knockback: 2.0,
        shake: 0.09,
      },
      {
        step: 3,
        name: 'Power Shot',
        clipName: 'VrTwinFire',
        hitboxShape: 'projectile',
        windup: 0.05,
        active: 0.07,
        recovery: 0.1,
        chainCancelAt: null,
        moveCancelAt: 0.04,
        damage: 34,
        poiseDamage: 26,
        range: 23.0,
        arcCos: 0.92,
        lungeSpeed: 0,
        hitstop: 0.028,
        knockback: 3.4,
        shake: 0.14,
      },
    ],
    dashStrike: {
      step: 1,
      name: 'Dash Snap-Shot',
      clipName: 'VrCrossfire',
      hitboxShape: 'projectile',
      windup: 0.04,
      active: 0.1,
      recovery: 0.1,
      chainCancelAt: 0.04,
      moveCancelAt: 0.04,
      damage: 26,
      poiseDamage: 18,
      range: 19.5,
      arcCos: 0.88,
      lungeSpeed: 1.8,
      hitstop: 0.02,
      knockback: 2.4,
      shake: 0.11,
      isDashStrike: true,
    },
    special: {
      kind: 'instant_fan',
      id: 'void_volley',
      name: 'Void Volley',
      description: 'Releases a wide fan of 5 energy arrows that shred crowds at range.',
      inputHint: 'RMB · 5-Arrow Fan',
      cooldown: 1.65,
      bladeCount: 5,
      spreadRad: 0.15,
      maxRange: 17.5,
      projectileSpeed: 42.0,
      damage: 15,
      poiseDamage: 12,
      appliesSpectralMark: false,
      releaseClip: 'ThrowDagger',
    },
    mechanics: {
      usesSpectralMark: false,
      usesShadowBlink: false,
      usesAnomalyHeat: false,
      usesFractureMarks: false,
      hitSourceKind: 'void_bow',
      specialHitSourceKind: 'special_fan',
      comboResetWindow: 0.75,
      softTargetRange: 20.0,
      basicName: 'Void Arrow',
      specialName: 'Void Volley',
      dashStrikeName: 'Dash Shot',
      blinkName: 'Starfall Rain',
      dashName: 'Dash',
      twoHandedGrip: false,
      uniqueMechanicTitle: 'Volley & Starfall Rain',
      uniqueMechanicSummary:
        'RMB fires a 5-arrow fan; E calls down 4 waves of orbital Starfall arrows on the target zone.',
      ranged: {
        fireIntervalSec: 0.24,
        projectileSpeed: 48.0,
        projectileRadius: 0.28,
        maxRange: 22.0,
        damagePerShot: 21,
        poisePerShot: 14,
        knockbackPerShot: 1.9,
        crossfireShotCount: 2,
        crossfireIntervalSec: 0.06,
        crossfireDamagePerShot: 20,
        crossfireSpreadRad: 0.09,
      },
    },
    visualAudio: {
      modelId: 'void_bow_recurve',
      slashVfxId: 'void_bow_shot',
      specialVfxId: 'void_bow_volley',
      swingAudioId: 'void_bow_twang',
      hitAudioId: 'void_bow_impact',
      specialAudioId: 'spectral_fan_cast',
    },
    supportedMechanics: ['primary_combo', 'dash_strike', 'ranged_projectiles', 'spectral_fan'],
    permanentModCompatibility: {
      lethalResonanceAppliesToPrimary: true,
      lethalResonanceAppliesToDashStrike: true,
      lethalResonanceAppliesToSpecial: true,
    },
  },

  resonance_staff: {
    id: 'resonance_staff',
    name: 'Resonance Staff',
    subtitle: 'Void Archmage Catalyst',
    combatIdentity: 'Spellcaster · Homing Spells & Comets',
    description:
      'Floating amethyst archmage catalyst. Casts a 3-spell arcane cadence—Arcane Bolt, Twin Star-Shards, and an explosive Void Comet that shatters Fracture Marks.',
    category: 'crowd_control',
    unlockCost: 160,
    unlockedByDefault: false,
    accentHex: '#c084fc',
    accentInt: 0xc084fc,
    relativeStats: {
      damage: 84,
      speed: 78,
      reach: 96,
      stagger: 78,
      commitment: 36,
    },
    comboSequence: [
      {
        step: 1,
        name: 'Arcane Bolt',
        clipName: 'MageCast',
        hitboxShape: 'projectile',
        windup: 0.08,
        active: 0.1,
        recovery: 0.18,
        chainCancelAt: 0.06,
        moveCancelAt: 0.12,
        damage: 24,
        poiseDamage: 18,
        range: 21.0,
        arcCos: 0.5,
        lungeSpeed: 0.0,
        hitstop: 0.02,
        knockback: 2.2,
        shake: 0.12,
        appliesFractureMark: true,
      },
      {
        step: 2,
        name: 'Twin Star-Shards',
        clipName: 'MageCast',
        hitboxShape: 'projectile',
        windup: 0.09,
        active: 0.1,
        recovery: 0.2,
        chainCancelAt: 0.07,
        moveCancelAt: 0.14,
        damage: 32,
        poiseDamage: 24,
        range: 21.0,
        arcCos: 0.4,
        lungeSpeed: 0.0,
        hitstop: 0.026,
        knockback: 2.6,
        shake: 0.16,
        appliesFractureMark: true,
      },
      {
        step: 3,
        name: 'Void Comet',
        clipName: 'MageNova',
        hitboxShape: 'projectile',
        windup: 0.14,
        active: 0.14,
        recovery: 0.28,
        chainCancelAt: null,
        moveCancelAt: 0.2,
        damage: 44,
        poiseDamage: 48,
        range: 22.0,
        arcCos: 0.35,
        lungeSpeed: 0.0,
        hitstop: 0.048,
        knockback: 5.4,
        shake: 0.32,
        consumesFractureMarks: true,
      },
    ],
    dashStrike: {
      step: 1,
      name: 'Blink Cast',
      clipName: 'MageCast',
      hitboxShape: 'projectile',
      windup: 0.06,
      active: 0.1,
      recovery: 0.16,
      chainCancelAt: 0.06,
      moveCancelAt: 0.12,
      damage: 24,
      poiseDamage: 18,
      range: 17.5,
      arcCos: 0.45,
      lungeSpeed: 0.0,
      hitstop: 0.024,
      knockback: 2.8,
      shake: 0.16,
      isDashStrike: true,
      appliesFractureMark: true,
    },
    special: {
      kind: 'event_horizon_field',
      id: 'resonance_pulse',
      name: 'Resonance Pulse',
      description: 'Conjures a pulsing amethyst gravity vortex that drags foes inward and stacks Fracture Marks for Void Comet shatter.',
      inputHint: 'RMB · Pulse Vortex',
      cooldown: 6.2,
      recoverySec: 0.22,
      castRange: 9.0,
      fieldRadius: 3.9,
      durationSec: 2.3,
      tickIntervalSec: 0.45,
      tickDamage: 16,
      tickPoise: 14,
      pullSpeed: 5.4,
      maxDisplacementPerEnemy: 3.2,
      appliesFractureMarkOnTick: true,
      releaseClip: 'RsEventHorizonCast',
    },
    mechanics: {
      usesSpectralMark: false,
      usesShadowBlink: false,
      usesAnomalyHeat: false,
      usesFractureMarks: true,
      hitSourceKind: 'resonance_staff',
      specialHitSourceKind: 'event_horizon',
      comboResetWindow: 1.05,
      softTargetRange: 19.5,
      basicName: 'Arcane Spellcraft',
      specialName: 'Resonance Pulse',
      dashStrikeName: 'Blink Cast',
      blinkName: 'Aegis Nova',
      dashName: 'Blink Step',
      twoHandedGrip: false,
      uniqueMechanicTitle: 'Spell Cadence & Void Comet',
      uniqueMechanicSummary:
        'Casts homing Arcane Bolts, Twin Star-Shards, and an explosive Void Comet that shatters Fracture Marks; F summons orbiting Arcane Familiars.',
      ranged: {
        fireIntervalSec: 0.34,
        projectileSpeed: 31.0,
        maxRange: 21.5,
        damagePerShot: 24,
        poisePerShot: 18,
        projectileRadius: 0.44,
        knockbackPerShot: 2.2,
        crossfireShotCount: 3,
        crossfireIntervalSec: 0.05,
        crossfireDamagePerShot: 15,
        crossfireSpreadRad: 0.16,
      },
    },
    visualAudio: {
      modelId: 'resonance_staff_polearm',
      slashVfxId: 'resonance_staff_arc',
      specialVfxId: 'resonance_pulse_vortex',
      swingAudioId: 'resonance_staff_sweep',
      hitAudioId: 'resonance_staff_impact',
      specialAudioId: 'event_horizon_cast',
    },
    supportedMechanics: ['primary_combo', 'dash_strike', 'ranged_projectiles', 'fracture_mark', 'event_horizon'],
    permanentModCompatibility: {
      lethalResonanceAppliesToPrimary: true,
      lethalResonanceAppliesToDashStrike: true,
      lethalResonanceAppliesToSpecial: true,
    },
  },

  gravebreaker: {
    id: 'gravebreaker',
    name: 'Gravebreaker',
    subtitle: 'Heavy Greatsword',
    combatIdentity: 'Heavy · Big Damage & Stun',
    description:
      'Heavy greatsword with wide swings and high stun. Hold RMB to charge a ground shockwave.',
    category: 'melee_heavy',
    unlockCost: 150,
    unlockedByDefault: false,
    accentHex: '#38e8f2',
    accentInt: 0x38e8f2,
    relativeStats: {
      damage: 92,
      speed: 44,
      reach: 88,
      stagger: 94,
      commitment: 84,
    },
    comboSequence: [
      {
        step: 1,
        name: 'Horizon Cleave',
        clipName: 'GbAttack1',
        hitboxShape: 'arc',
        windup: 0.21,
        active: 0.115,
        recovery: 0.36,
        chainCancelAt: 0.16,
        moveCancelAt: 0.26,
        damage: 34,
        poiseDamage: 36,
        range: 4.15,
        arcCos: 0.04,
        lungeSpeed: 3.4,
        hitstop: 0.048,
        knockback: 4.8,
        shake: 0.22,
      },
      {
        step: 2,
        name: 'Backhand Sweep',
        clipName: 'GbAttack2',
        hitboxShape: 'arc',
        windup: 0.23,
        active: 0.12,
        recovery: 0.4,
        chainCancelAt: 0.18,
        moveCancelAt: 0.29,
        damage: 40,
        poiseDamage: 44,
        range: 4.35,
        arcCos: -0.02,
        lungeSpeed: 4.0,
        hitstop: 0.056,
        knockback: 5.6,
        shake: 0.28,
      },
      {
        step: 3,
        name: 'Grave Execution',
        clipName: 'GbAttack3',
        hitboxShape: 'overhead_corridor',
        windup: 0.31,
        active: 0.14,
        recovery: 0.54,
        chainCancelAt: null,
        moveCancelAt: 0.38,
        damage: 64,
        poiseDamage: 76,
        range: 4.6,
        arcCos: 0.42,
        corridorHalfWidth: 1.55,
        lungeSpeed: 5.2,
        hitstop: 0.078,
        knockback: 8.2,
        shake: 0.44,
      },
    ],
    dashStrike: {
      step: 1,
      name: 'Rift Cleave',
      clipName: 'GbDashStrike',
      hitboxShape: 'arc',
      windup: 0.145,
      active: 0.115,
      recovery: 0.31,
      chainCancelAt: 0.15,
      moveCancelAt: 0.23,
      damage: 40,
      poiseDamage: 46,
      range: 4.3,
      arcCos: 0.12,
      lungeSpeed: 7.2,
      hitstop: 0.056,
      knockback: 5.8,
      shake: 0.28,
      isDashStrike: true,
    },
    special: {
      kind: 'charge_shockwave',
      id: 'rupture',
      name: 'Slam',
      description: 'Hold RMB to charge, then release to send a heavy shockwave forward.',
      inputHint: 'Hold RMB · Charge',
      cooldown: 4.2,
      minChargeSec: 0.18,
      fullChargeSec: 0.9,
      autoReleaseSec: 1.55,
      recoverySec: 0.42,
      moveSpeedMultWhileCharging: 0.36,
      minDamage: 38,
      maxDamage: 88,
      minPoise: 46,
      maxPoise: 102,
      minRange: 6.2,
      maxRange: 10.6,
      minHalfWidth: 1.55,
      maxHalfWidth: 2.45,
      minKnockback: 6.2,
      maxKnockback: 11.4,
      hitstop: 0.068,
      shakeMin: 0.28,
      shakeMax: 0.56,
      chargeClip: 'GbRuptureCharge',
      releaseClip: 'GbRuptureRelease',
    },
    mechanics: {
      usesSpectralMark: false,
      usesShadowBlink: false,
      usesAnomalyHeat: false,
      usesFractureMarks: false,
      hitSourceKind: 'greatsword',
      specialHitSourceKind: 'rupture',
      comboResetWindow: 0.96,
      softTargetRange: 6.6,
      basicName: 'Heavy Swing',
      specialName: 'Slam',
      dashStrikeName: 'Dash Cleave',
      blinkName: 'Titan Leap',
      dashName: 'Dash',
      twoHandedGrip: true,
      uniqueMechanicTitle: 'Slam & Titan Leap',
      uniqueMechanicSummary:
        'Hold RMB for a seismic shockwave; press E for an armored Meteor Leap that shatters poise.',
    },
    visualAudio: {
      modelId: 'gravebreaker_greatsword',
      slashVfxId: 'greatsword_cleave',
      specialVfxId: 'rupture_shockwave',
      swingAudioId: 'greatsword_swing',
      hitAudioId: 'greatsword_impact',
      specialAudioId: 'rupture_detonation',
    },
    supportedMechanics: ['primary_combo', 'dash_strike', 'rupture_shockwave'],
    permanentModCompatibility: {
      lethalResonanceAppliesToPrimary: true,
      lethalResonanceAppliesToDashStrike: true,
      lethalResonanceAppliesToSpecial: true,
    },
  },

  void_reapers: {
    id: 'void_reapers',
    name: 'Void Reapers',
    subtitle: 'Dual Pistols',
    combatIdentity: 'Ranged · Rapid Fire & Beam',
    description:
      'Dual rapid-fire pistols. Watch your Heat bar so you don\'t overheat, and fire a piercing beam with RMB.',
    category: 'ranged',
    unlockCost: 200,
    unlockedByDefault: false,
    accentHex: '#b784f7',
    accentInt: 0xb784f7,
    relativeStats: {
      damage: 74,
      speed: 88,
      reach: 96,
      stagger: 42,
      commitment: 34,
    },
    // Representative combo metadata for Armory display & fallback melee spec consumers
    comboSequence: [
      {
        step: 1,
        name: 'Twin Fire · Left',
        clipName: 'VrTwinFire',
        hitboxShape: 'projectile',
        windup: 0.03,
        active: 0.06,
        recovery: 0.07,
        chainCancelAt: 0.03,
        moveCancelAt: 0.02,
        damage: 14,
        poiseDamage: 8,
        range: 18.0,
        arcCos: 0.9,
        lungeSpeed: 0,
        hitstop: 0.012,
        knockback: 1.1,
        shake: 0.06,
      },
      {
        step: 2,
        name: 'Twin Fire · Right',
        clipName: 'VrTwinFire',
        hitboxShape: 'projectile',
        windup: 0.03,
        active: 0.06,
        recovery: 0.07,
        chainCancelAt: 0.03,
        moveCancelAt: 0.02,
        damage: 14,
        poiseDamage: 8,
        range: 18.0,
        arcCos: 0.9,
        lungeSpeed: 0,
        hitstop: 0.012,
        knockback: 1.1,
        shake: 0.06,
      },
      {
        step: 3,
        name: 'Thermal Cadence',
        clipName: 'VrTwinFire',
        hitboxShape: 'projectile',
        windup: 0.03,
        active: 0.06,
        recovery: 0.07,
        chainCancelAt: null,
        moveCancelAt: 0.02,
        damage: 18,
        poiseDamage: 12,
        range: 18.0,
        arcCos: 0.9,
        lungeSpeed: 0,
        hitstop: 0.018,
        knockback: 1.5,
        shake: 0.09,
      },
    ],
    dashStrike: {
      step: 1,
      name: 'Crossfire Burst',
      clipName: 'VrCrossfire',
      hitboxShape: 'projectile',
      windup: 0.04,
      active: 0.14,
      recovery: 0.12,
      chainCancelAt: 0.05,
      moveCancelAt: 0.04,
      damage: 15,
      poiseDamage: 10,
      range: 16.5,
      arcCos: 0.85,
      lungeSpeed: 2.0,
      hitstop: 0.016,
      knockback: 1.6,
      shake: 0.1,
      isDashStrike: true,
    },
    special: {
      kind: 'piercing_nullshot',
      id: 'nullshot',
      name: 'Beam',
      description: 'Fires a piercing beam through shields and enemies. Deals +25% damage at high heat.',
      inputHint: 'RMB · Piercing Beam',
      cooldown: 3.6,
      chargeSec: 0.24,
      recoverySec: 0.26,
      range: 22.0,
      beamRadius: 0.58,
      damage: 46,
      poiseDamage: 42,
      knockback: 5.5,
      heatCost: 22,
      thermalOverchargeMult: 1.25,
      hitstop: 0.048,
      shake: 0.3,
      releaseClip: 'VrNullshotRelease',
    },
    mechanics: {
      usesSpectralMark: false,
      usesShadowBlink: false,
      usesAnomalyHeat: true,
      usesFractureMarks: false,
      hitSourceKind: 'void_reaper',
      specialHitSourceKind: 'nullshot',
      comboResetWindow: 0.65,
      softTargetRange: 17.5,
      basicName: 'Shoot',
      specialName: 'Beam',
      dashStrikeName: 'Dash Burst',
      blinkName: 'Bullet Storm',
      dashName: 'Dash',
      twoHandedGrip: false,
      uniqueMechanicTitle: 'Heat & Bullet Storm',
      uniqueMechanicSummary:
        'RMB fires a piercing beam (+25% dmg above 65% Heat); E vents 100% Heat in a 360° bullet cyclone.',
      ranged: {
        fireIntervalSec: 0.16,
        projectileSpeed: 42.0,
        projectileRadius: 0.24,
        maxRange: 19.5,
        damagePerShot: 14,
        poisePerShot: 9,
        knockbackPerShot: 1.15,
        crossfireShotCount: 3,
        crossfireIntervalSec: 0.055,
        crossfireDamagePerShot: 14,
        crossfireSpreadRad: 0.11,
      },
    },
    visualAudio: {
      modelId: 'void_reapers_dual_pistols',
      slashVfxId: 'void_reaper_muzzle',
      specialVfxId: 'nullshot_rail',
      swingAudioId: 'void_reaper_shot',
      hitAudioId: 'void_reaper_impact',
      specialAudioId: 'nullshot_fire',
    },
    supportedMechanics: [
      'primary_combo',
      'dash_strike',
      'ranged_projectiles',
      'anomaly_heat',
      'piercing_nullshot',
      'crossfire_burst',
    ],
    permanentModCompatibility: {
      lethalResonanceAppliesToPrimary: true,
      lethalResonanceAppliesToDashStrike: true,
      lethalResonanceAppliesToSpecial: true,
    },
  },

  rift_scythe: {
    id: 'rift_scythe',
    name: 'Rift Scythe',
    subtitle: 'Chain Scythe',
    combatIdentity: 'Mid-Range · Pull & Sweeps',
    description:
      'Long-reach chain scythe. Pull groups together with RMB, stack Marks, and explode them on hit 3.',
    category: 'crowd_control',
    unlockCost: 250,
    unlockedByDefault: false,
    accentHex: '#2dd4bf',
    accentInt: 0x2dd4bf,
    relativeStats: {
      damage: 78,
      speed: 66,
      reach: 92,
      stagger: 76,
      commitment: 58,
    },
    comboSequence: [
      {
        step: 1,
        name: 'Chain Lash',
        clipName: 'RsChainLash',
        hitboxShape: 'chain_lash',
        windup: 0.13,
        active: 0.12,
        recovery: 0.26,
        chainCancelAt: 0.08,
        moveCancelAt: 0.17,
        damage: 22,
        poiseDamage: 20,
        range: 5.8,
        arcCos: 0.65,
        corridorHalfWidth: 1.25,
        lungeSpeed: 2.4,
        hitstop: 0.034,
        knockback: 2.2,
        shake: 0.16,
        chainExtendRatio: 0.92,
        appliesFractureMark: true,
      },
      {
        step: 2,
        name: 'Crescent Sweep',
        clipName: 'RsCrescentSweep',
        hitboxShape: 'arc',
        windup: 0.15,
        active: 0.13,
        recovery: 0.29,
        chainCancelAt: 0.1,
        moveCancelAt: 0.19,
        damage: 26,
        poiseDamage: 26,
        range: 5.2,
        arcCos: -0.25, // Wide 210° chain sweep around the player
        lungeSpeed: 2.8,
        hitstop: 0.042,
        knockback: 3.1,
        shake: 0.22,
        chainExtendRatio: 0.85,
        appliesFractureMark: true,
      },
      {
        step: 3,
        name: 'Rift Reap',
        clipName: 'RsRiftReap',
        hitboxShape: 'arc',
        windup: 0.2,
        active: 0.14,
        recovery: 0.4,
        chainCancelAt: null,
        moveCancelAt: 0.28,
        damage: 38,
        poiseDamage: 46,
        range: 5.6,
        arcCos: -0.15,
        lungeSpeed: 4.4,
        hitstop: 0.062,
        knockback: 4.5,
        shake: 0.34,
        chainExtendRatio: 1.0,
        consumesFractureMarks: true,
      },
    ],
    dashStrike: {
      step: 1,
      name: 'Severance',
      clipName: 'RsSeverance',
      hitboxShape: 'arc',
      windup: 0.095,
      active: 0.12,
      recovery: 0.24,
      chainCancelAt: 0.08,
      moveCancelAt: 0.16,
      damage: 24,
      poiseDamage: 24,
      range: 4.9,
      arcCos: -0.15,
      lungeSpeed: 6.2,
      hitstop: 0.038,
      knockback: 3.0,
      shake: 0.2,
      isDashStrike: true,
      chainExtendRatio: 0.78,
      appliesFractureMark: true,
    },
    special: {
      kind: 'event_horizon_field',
      id: 'event_horizon',
      name: 'Pull Field',
      description: 'Drops a gravity zone that pulls enemies together and marks them.',
      inputHint: 'RMB · Gravity Pull',
      cooldown: 7.0,
      recoverySec: 0.28,
      castRange: 6.5,
      fieldRadius: 3.5,
      durationSec: 2.0,
      tickIntervalSec: 0.5,
      tickDamage: 14,
      tickPoise: 10,
      pullSpeed: 4.8,
      maxDisplacementPerEnemy: 2.8,
      appliesFractureMarkOnTick: true,
      releaseClip: 'RsEventHorizonCast',
    },
    mechanics: {
      usesSpectralMark: false,
      usesShadowBlink: false,
      usesAnomalyHeat: false,
      usesFractureMarks: true,
      hitSourceKind: 'rift_scythe',
      specialHitSourceKind: 'event_horizon',
      comboResetWindow: 0.92,
      softTargetRange: 7.2,
      basicName: 'Chain Sweep',
      specialName: 'Pull Field',
      dashStrikeName: 'Dash Sweep',
      blinkName: 'Soul Tether',
      dashName: 'Dash',
      twoHandedGrip: false,
      uniqueMechanicTitle: 'Pull & Soul Tether',
      uniqueMechanicSummary:
        'RMB pulls & stacks Marks; E yanks enemies in front with spectral chains and harvests HP.',
    },
    visualAudio: {
      modelId: 'rift_scythe_chain',
      slashVfxId: 'rift_scythe_arc',
      specialVfxId: 'event_horizon_vortex',
      swingAudioId: 'rift_scythe_lash',
      hitAudioId: 'rift_scythe_reap',
      specialAudioId: 'event_horizon_cast',
    },
    supportedMechanics: [
      'primary_combo',
      'dash_strike',
      'fracture_chain',
      'fracture_mark',
      'event_horizon',
    ],
    permanentModCompatibility: {
      lethalResonanceAppliesToPrimary: true,
      lethalResonanceAppliesToDashStrike: true,
      lethalResonanceAppliesToSpecial: true,
    },
  },
});

export function isValidWeaponId(value: unknown): value is WeaponId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(WEAPON_CATALOG, value);
}

export function getWeaponDefinition(weaponId: WeaponId): WeaponDefinition {
  return WEAPON_CATALOG[weaponId] ?? WEAPON_CATALOG[DEFAULT_WEAPON_ID];
}

export function getAllWeaponDefinitions(): readonly WeaponDefinition[] {
  return WEAPON_IDS.map((id) => WEAPON_CATALOG[id]);
}

export function getWeaponComboSpec(weaponId: WeaponId, step: 1 | 2 | 3): WeaponAttackSpec {
  const def = getWeaponDefinition(weaponId);
  return def.comboSequence[step - 1];
}

export function getWeaponDashStrikeSpec(weaponId: WeaponId): WeaponAttackSpec {
  return getWeaponDefinition(weaponId).dashStrike;
}

export interface RunLoadoutSnapshot {
  readonly weaponId: WeaponId;
  readonly weaponName: string;
  readonly weaponSubtitle: string;
  readonly aspectId: import('./types').WeaponAspectId;
  readonly aspectName: string;
  readonly artifactId: import('./types').ArtifactId | null;
  readonly artifactName: string;
}

export function createRunLoadoutSnapshot(
  weaponId: WeaponId,
  aspectId?: import('./types').WeaponAspectId | null,
  artifactId?: import('./types').ArtifactId | null
): RunLoadoutSnapshot {
  const def = getWeaponDefinition(weaponId);
  const resolvedAspectId: import('./types').WeaponAspectId =
    aspectId && isValidAspectForWeapon(def.id, aspectId)
      ? aspectId
      : getDefaultAspectForWeapon(def.id);
  const aspectDef = getWeaponAspectDefinition(resolvedAspectId);
  const artifactDef = artifactId ? getArtifactDefinition(artifactId) : null;
  return Object.freeze({
    weaponId: def.id,
    weaponName: def.name,
    weaponSubtitle: def.subtitle,
    aspectId: aspectDef.id,
    aspectName: aspectDef.name,
    artifactId: artifactDef ? artifactDef.id : null,
    artifactName: artifactDef ? artifactDef.name : 'None',
  });
}

/**
 * Resolves the immutable weapon loadout snapshot for any encounter mode:
 * - Official `anomaly_run` and `anchor_hub` strictly use the player's persistent selected weapon,
 *   selected Weapon Aspect, and equipped Anomaly Artifact.
 * - Direct test arenas and Classic Broken Chapel isolate progression and default
 *   to Spectral Daggers (Base Aspect, no Artifact) unless an explicit development-only override is provided.
 */
export function resolveModeWeaponLoadout(
  mode: EncounterMode,
  profileSelectedWeapon: WeaponId,
  devWeaponOverride: WeaponId | null = null,
  profileSelectedAspect?: import('./types').WeaponAspectId | null,
  profileSelectedArtifact?: import('./types').ArtifactId | null
): RunLoadoutSnapshot {
  if (mode === 'anomaly_run' || mode === 'anchor_hub' || mode === 'tutorial_lobby') {
    return createRunLoadoutSnapshot(
      profileSelectedWeapon,
      profileSelectedAspect,
      profileSelectedArtifact
    );
  }
  return createRunLoadoutSnapshot(devWeaponOverride ?? DEFAULT_WEAPON_ID, null, null);
}

export interface RuptureEvaluation {
  /** Normalized charge [0..1] where 0 = quick tap/minimum charge, 1 = full charge */
  readonly chargeRatio: number;
  readonly isFullCharge: boolean;
  readonly damage: number;
  readonly poiseDamage: number;
  readonly range: number;
  readonly halfWidth: number;
  readonly knockback: number;
  readonly shake: number;
}

/**
 * Pure Rupture charge evaluator: maps held charge duration into deterministic
 * damage, poise break, directional corridor reach, half-width, knockback, and shake.
 */
export function evaluateRuptureCharge(
  spec: RuptureSpecialSpec,
  chargeTimeSec: number
): RuptureEvaluation {
  const safeTime = Number.isFinite(chargeTimeSec) ? Math.max(0, chargeTimeSec) : 0;
  const span = Math.max(0.05, spec.fullChargeSec - spec.minChargeSec);
  const rawRatio = safeTime <= spec.minChargeSec ? 0 : (safeTime - spec.minChargeSec) / span;
  const chargeRatio = Math.max(0, Math.min(1, rawRatio));
  const lerp = (a: number, b: number) => a + (b - a) * chargeRatio;

  return {
    chargeRatio: Math.round(chargeRatio * 1000) / 1000,
    isFullCharge: chargeRatio >= 0.99,
    damage: Math.round(lerp(spec.minDamage, spec.maxDamage)),
    poiseDamage: Math.round(lerp(spec.minPoise, spec.maxPoise)),
    range: Math.round(lerp(spec.minRange, spec.maxRange) * 100) / 100,
    halfWidth: Math.round(lerp(spec.minHalfWidth, spec.maxHalfWidth) * 100) / 100,
    knockback: Math.round(lerp(spec.minKnockback, spec.maxKnockback) * 100) / 100,
    shake: Math.round(lerp(spec.shakeMin, spec.shakeMax) * 1000) / 1000,
  };
}

/**
 * Pure geometric intersection test for directional shockwave corridors (Rupture, overhead slams, Chain Lash).
 * Tests whether a target cylinder lies inside the oriented forward rectangle [-0.55 .. range]
 * with lateral half-width + targetRadius and reasonable vertical tolerance.
 */
export function isTargetInDirectionalShockwave(
  originX: number,
  originY: number,
  originZ: number,
  forwardX: number,
  forwardZ: number,
  targetX: number,
  targetY: number,
  targetZ: number,
  targetRadius: number,
  range: number,
  halfWidth: number,
  verticalTolerance = 2.6
): boolean {
  if (Math.abs(targetY - originY) > verticalTolerance) return false;
  const fLen = Math.hypot(forwardX, forwardZ);
  const fx = fLen > 0.0001 ? forwardX / fLen : 0;
  const fz = fLen > 0.0001 ? forwardZ / fLen : -1;
  // Right-hand perpendicular vector in XZ
  const rx = -fz;
  const rz = fx;

  const dx = targetX - originX;
  const dz = targetZ - originZ;
  const forwardProj = dx * fx + dz * fz;
  const lateralDist = Math.abs(dx * rx + dz * rz);

  if (forwardProj < -0.55 - targetRadius || forwardProj > range + targetRadius) {
    return false;
  }
  return lateralDist <= halfWidth + targetRadius;
}
