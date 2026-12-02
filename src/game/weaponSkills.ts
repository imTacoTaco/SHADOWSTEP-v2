/**
 * SHADOWSTEP — Per-Weapon Unique Skill Kits (RMB Special + E Signature Skill + F Ultimate)
 *
 * Every one of the 7 playable weapons has its own distinct playstyle, stance, animations,
 * E signature skill, and non-AoE-clone F Ultimate:
 *   1. spectral_daggers — Blade Throw (Marks) | Shadow Blink (Behind + 3-Hit Combo) | Phantom Waltz (Omnislash Teleport Chain)
 *   2. phase_blade      — Phase Sever (Piercing Waves) | Judgement Flash (Dash-Through + 3 Cuts) | Chrono Iaido (Time-Freeze + Delayed Cut Detonation)
 *   3. void_bow         — Void Volley (5-Arrow Fan) | Starfall Rain (Orbital Barrage) | Astral Barrage (28m Rail-Snipe + Triple-Homing Overdraw)
 *   4. resonance_staff  — Resonance Pulse (Gravity Vortex) | Aegis Nova (Shield + 6 Orbs) | Arcane Sanctum (Orbiting Familiar Turrets + Heal + Cast Haste)
 *   5. gravebreaker     — Rupture Slam (Charged Shockwave) | Titan Leap (Meteor Vault) | Colossus Form (+18% Giant Titan + 60% DR + Shockwave Swings)
 *   6. void_reapers     — Nullshot Beam (Piercing Rail) | Bullet Storm (Heat Vent + 720° Cyclone) | Gun-Kata Overclock (Zero-Heat +85% RoF + Ricochet)
 *   7. rift_scythe      — Event Horizon (Pull Field) | Soul Tether (Chain Yank + Harvest Heal) | Reaper's Mark (Soul Chain Web + Life Drain + 45% Shared Damage)
 */

import type { WeaponId } from './types';

export type WeaponESkillId =
  | 'shadow_blink'
  | 'judgement_flash'
  | 'starfall_rain'
  | 'aegis_nova'
  | 'titan_leap'
  | 'bullet_storm'
  | 'soul_reap';

export type WeaponUltimateId =
  | 'phantom_waltz'
  | 'chrono_iaido'
  | 'astral_barrage'
  | 'arcane_sanctum'
  | 'colossus_form'
  | 'gunkata_overclock'
  | 'reapers_mark';

export type WeaponUltimateStyle =
  | 'omnislash_chain'
  | 'time_dilation_cuts'
  | 'sniper_overdraw'
  | 'summon_turrets'
  | 'colossus_transform'
  | 'ricochet_overclock'
  | 'soul_tether_web';

export type WeaponSkillIconKind =
  | 'blink_daggers'
  | 'judgement_slash'
  | 'starfall_arrows'
  | 'aegis_barrier'
  | 'titan_meteor'
  | 'bullet_cyclone'
  | 'soul_chains';

export interface WeaponRmbSkillInfo {
  readonly name: string;
  readonly shortLabel: string;
  readonly inputHint: string;
  readonly description: string;
  readonly piercingWaves?: boolean;
}

export interface WeaponESkillInfo {
  readonly id: WeaponESkillId;
  readonly name: string;
  readonly shortLabel: string;
  readonly readyHint: string;
  readonly description: string;
  readonly cooldownSec: number;
  readonly accentHex: string;
  readonly accentInt: number;
  readonly secondaryInt: number;
  readonly iconKind: WeaponSkillIconKind;
  readonly requiresMark?: boolean;
}

export interface WeaponUltimateInfo {
  readonly id: WeaponUltimateId;
  readonly style: WeaponUltimateStyle;
  readonly name: string;
  readonly greaterName: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly accentHex: string;
  readonly primaryInt: number;
  readonly secondaryInt: number;
  readonly durationSec: number;
  readonly greaterDurationSec: number;
}

export interface WeaponSkillKit {
  readonly weaponId: WeaponId;
  readonly archetypeTag: string;
  readonly stanceLabel: string;
  readonly rmb: WeaponRmbSkillInfo;
  readonly eSkill: WeaponESkillInfo;
  readonly ultimate: WeaponUltimateInfo;
}

export const WEAPON_SKILL_KITS: Readonly<Record<WeaponId, WeaponSkillKit>> = Object.freeze({
  spectral_daggers: {
    weaponId: 'spectral_daggers',
    archetypeTag: 'Shadow Assassin',
    stanceLabel: 'Crouched Reverse-Grip',
    rmb: {
      name: 'Blade Throw',
      shortLabel: 'Throw',
      inputHint: 'RMB',
      description: 'Throws 3 spectral blades that damage and Mark enemies for Shadow Blink.',
    },
    eSkill: {
      id: 'shadow_blink',
      name: 'Shadow Blink',
      shortLabel: 'Blink',
      readyHint: 'Blink!',
      description:
        'Teleports directly behind a Marked enemy and unleashes a 3-hit Shadow Execution Combo. Resets on Marked kill.',
      cooldownSec: 5.6,
      accentHex: '#38e8f2',
      accentInt: 0x38e8f2,
      secondaryInt: 0xa855f7,
      iconKind: 'blink_daggers',
      requiresMark: true,
    },
    ultimate: {
      id: 'phantom_waltz',
      style: 'omnislash_chain',
      name: 'Phantom Waltz',
      greaterName: 'PHANTOM OMNISLASH',
      shortLabel: 'Waltz',
      description:
        'Teleports behind 4 (7 Greater) enemies in rapid sequence, backstabbing each with shadow trails, Marking them, and resetting Shadow Blink.',
      accentHex: '#38e8f2',
      primaryInt: 0x38e8f2,
      secondaryInt: 0xa855f7,
      durationSec: 1.1,
      greaterDurationSec: 1.65,
    },
  },

  phase_blade: {
    weaponId: 'phase_blade',
    archetypeTag: 'Plasma Iaido',
    stanceLabel: 'Side-On Iaido Guard',
    rmb: {
      name: 'Phase Sever',
      shortLabel: 'Sever',
      inputHint: 'RMB',
      description: 'Launches 3 piercing electric-violet plasma crescents that cut straight through crowds.',
      piercingWaves: true,
    },
    eSkill: {
      id: 'judgement_flash',
      name: 'Dimensional Cleave',
      shortLabel: 'Dim. Cleave',
      readyHint: 'Cleave',
      description:
        'Plants in an Iaido guard (deflects hits) and unleashes 3 sweeping 15m piercing violet crescent sword-waves across the arena.',
      cooldownSec: 5.0,
      accentHex: '#a855f7',
      accentInt: 0xa855f7,
      secondaryInt: 0xe879f9,
      iconKind: 'judgement_slash',
    },
    ultimate: {
      id: 'chrono_iaido',
      style: 'time_dilation_cuts',
      name: 'Chrono Iaido',
      greaterName: 'CHRONO SEVERANCE',
      shortLabel: 'Chrono',
      description:
        'Slows all enemies and projectiles to 22% speed for 4s (6s Greater). Every hit stacks Spatial Rift Cuts that detonate simultaneously when time resumes.',
      accentHex: '#c084fc',
      primaryInt: 0xa855f7,
      secondaryInt: 0xf0abfc,
      durationSec: 4.0,
      greaterDurationSec: 6.0,
    },
  },

  void_bow: {
    weaponId: 'void_bow',
    archetypeTag: 'Astral Ranger',
    stanceLabel: 'Side-Angled Archer Draw',
    rmb: {
      name: 'Void Volley',
      shortLabel: 'Volley',
      inputHint: 'RMB',
      description: 'Fires a wide 5-arrow energy fan that shreds groups at mid-to-long range.',
    },
    eSkill: {
      id: 'starfall_rain',
      name: 'Vault & Starfall',
      shortLabel: 'Starfall',
      readyHint: 'Rain',
      description:
        'Backflip-vaults 4.5m away from danger while firing a sky-arrow that rains 4 waves of orbital astral arrows down on enemies.',
      cooldownSec: 5.8,
      accentHex: '#818cf8',
      accentInt: 0x818cf8,
      secondaryInt: 0x38bdf8,
      iconKind: 'starfall_arrows',
    },
    ultimate: {
      id: 'astral_barrage',
      style: 'sniper_overdraw',
      name: 'Astral Barrage',
      greaterName: 'STARBREAKER OVERDRAW',
      shortLabel: 'Barrage',
      description:
        'Fires one piercing 28m Astral Rail-Snipe down your aim line, then enters Overdraw (+45% fire rate, every arrow splits into 3 homing Astral Arrows).',
      accentHex: '#818cf8',
      primaryInt: 0x818cf8,
      secondaryInt: 0x38bdf8,
      durationSec: 4.8,
      greaterDurationSec: 6.8,
    },
  },

  resonance_staff: {
    weaponId: 'resonance_staff',
    archetypeTag: 'Void Archmage',
    stanceLabel: 'Floating Archmage Hover',
    rmb: {
      name: 'Resonance Pulse',
      shortLabel: 'Pulse',
      inputHint: 'RMB',
      description: 'Conjures an amethyst gravity vortex that pulls foes inward and stacks Fracture Marks for Void Comet shatter.',
    },
    eSkill: {
      id: 'aegis_nova',
      name: 'Aegis Nova',
      shortLabel: 'Aegis',
      readyHint: 'Shield',
      description:
        'Conjures a 5.0s Arcane Barrier, restores +12 HP, repulses nearby enemies, and fires 8 homing amethyst Arcane Missiles.',
      cooldownSec: 6.2,
      accentHex: '#c084fc',
      accentInt: 0xc084fc,
      secondaryInt: 0x38e8f2,
      iconKind: 'aegis_barrier',
    },
    ultimate: {
      id: 'arcane_sanctum',
      style: 'summon_turrets',
      name: 'Arcane Sanctum',
      greaterName: 'GRAND ARCANE SANCTUM',
      shortLabel: 'Sanctum',
      description:
        'Summons 2 (3 Greater) orbiting Arcane Familiars that fire homing amethyst bolts, heals +4 HP/s, grants a Phase Barrier, and boosts cast speed +35%.',
      accentHex: '#d946ef',
      primaryInt: 0xc084fc,
      secondaryInt: 0x38e8f2,
      durationSec: 7.0,
      greaterDurationSec: 9.5,
    },
  },

  gravebreaker: {
    weaponId: 'gravebreaker',
    archetypeTag: 'Heavy Juggernaut',
    stanceLabel: 'Shoulder-Rest Titan',
    rmb: {
      name: 'Rupture Slam',
      shortLabel: 'Slam',
      inputHint: 'Hold RMB',
      description: 'Hold to charge a directional seismic shockwave that stuns and launches enemies.',
    },
    eSkill: {
      id: 'titan_leap',
      name: 'Titan Leap',
      shortLabel: 'Titan Leap',
      readyHint: 'Leap',
      description:
        'Vaults unstoppable through the air onto enemies and crashes down in a 5.2m seismic crater that shatters poise.',
      cooldownSec: 6.2,
      accentHex: '#f59e0b',
      accentInt: 0xf59e0b,
      secondaryInt: 0x38e8f2,
      iconKind: 'titan_meteor',
    },
    ultimate: {
      id: 'colossus_form',
      style: 'colossus_transform',
      name: 'Colossus Form',
      greaterName: 'TITAN ASCENDANT',
      shortLabel: 'Colossus',
      description:
        'Grow +18% larger for 6s (8.5s Greater) with 60% damage reduction, stagger immunity, +45% swing speed, and every swing fires a directional seismic shockwave.',
      accentHex: '#f59e0b',
      primaryInt: 0xf59e0b,
      secondaryInt: 0x38e8f2,
      durationSec: 6.0,
      greaterDurationSec: 8.5,
    },
  },

  void_reapers: {
    weaponId: 'void_reapers',
    archetypeTag: 'Gun-Fu Overclock',
    stanceLabel: 'Akimbo Gun-Fu Stance',
    rmb: {
      name: 'Nullshot Beam',
      shortLabel: 'Beam',
      inputHint: 'RMB',
      description: 'Fires a piercing rail beam through shields and foes (+25% damage above 65% Heat).',
    },
    eSkill: {
      id: 'bullet_storm',
      name: 'Bullet Storm',
      shortLabel: 'Cyclone',
      readyHint: 'Vent!',
      description:
        'Instantly vents 100% Heat, locks Heat at 0% for 2.6s, and spins 720° firing 12 piercing shots in all directions.',
      cooldownSec: 6.0,
      accentHex: '#fb923c',
      accentInt: 0xfb923c,
      secondaryInt: 0xb784f7,
      iconKind: 'bullet_cyclone',
    },
    ultimate: {
      id: 'gunkata_overclock',
      style: 'ricochet_overclock',
      name: 'Gun-Kata Overclock',
      greaterName: 'INFINITE GUN-KATA',
      shortLabel: 'Gun-Kata',
      description:
        'Vents all Heat, locks Zero-Heat for 5.5s (7.5s Greater), boosts fire rate +85%, and makes every pistol shot automatically ricochet to a nearby enemy.',
      accentHex: '#fb923c',
      primaryInt: 0xb784f7,
      secondaryInt: 0xfb923c,
      durationSec: 5.5,
      greaterDurationSec: 7.5,
    },
  },

  rift_scythe: {
    weaponId: 'rift_scythe',
    archetypeTag: 'Soul Harvester',
    stanceLabel: 'Cross-Guard Reaper',
    rmb: {
      name: 'Event Horizon',
      shortLabel: 'Pull Field',
      inputHint: 'RMB',
      description: 'Drops a rift vortex that drags enemies together and stacks Fracture Marks.',
    },
    eSkill: {
      id: 'soul_reap',
      name: 'Soul Tether',
      shortLabel: 'Soul Reap',
      readyHint: 'Reap',
      description:
        'Hurls spectral chains to yank enemies in front into melee range, then spins into a Soul Harvest that restores HP.',
      cooldownSec: 5.8,
      accentHex: '#2dd4bf',
      accentInt: 0x2dd4bf,
      secondaryInt: 0xa855f7,
      iconKind: 'soul_chains',
    },
    ultimate: {
      id: 'reapers_mark',
      style: 'soul_tether_web',
      name: "Reaper's Mark",
      greaterName: 'SOUL BINDING WEB',
      shortLabel: 'Tether',
      description:
        'Links up to 4 (6 Greater) enemies with Soul Chains for 5.5s (7.5s Greater): slows 45%, drains HP to heal you, and shares 45% of all damage across every tethered foe.',
      accentHex: '#2dd4bf',
      primaryInt: 0x2dd4bf,
      secondaryInt: 0xa855f7,
      durationSec: 5.5,
      greaterDurationSec: 7.5,
    },
  },
});

export function getWeaponSkillKit(weaponId: WeaponId): WeaponSkillKit {
  return WEAPON_SKILL_KITS[weaponId] ?? WEAPON_SKILL_KITS.spectral_daggers;
}

// ============================================================================
// Pure Decoupled Multi-Beat E-Skill State Machines (Unit-Tested)
// ============================================================================

/** Phase Blade (E): Judgement Flash — Dash-Through + 3 Delayed Anime Cuts */
export interface JudgementFlashState {
  readonly castSeq: number;
  readonly targetIds: readonly string[];
  readonly anchorX: number;
  readonly anchorZ: number;
  elapsed: number;
  nextWaveIndex: number;
  finished: boolean;
}

export const JUDGEMENT_FLASH_CONFIG = Object.freeze({
  dashDistance: 0,
  corridorHalfWidth: 2.8,
  waveRange: 15.0,
  waveSpeed: 36.0,
  initialSlashDamage: 22,
  initialPoise: 20,
  waveTimesSec: [0.0, 0.14, 0.28] as const,
  waveDamages: [24, 28, 40] as const,
  wavePoise: [18, 22, 42] as const,
  waveSpreadRad: [-0.26, 0.26, 0.0] as const,
  fallbackRadius: 4.8,
});

export function createJudgementFlashState(
  castSeq: number,
  targetIds: readonly string[],
  anchorX: number,
  anchorZ: number
): JudgementFlashState {
  return {
    castSeq,
    targetIds: [...targetIds],
    anchorX,
    anchorZ,
    elapsed: 0,
    nextWaveIndex: 0,
    finished: false,
  };
}

export function stepJudgementFlash(
  state: JudgementFlashState,
  dt: number
): { triggeredWaves: number[]; finished: boolean } {
  const triggeredWaves: number[] = [];
  if (state.finished) return { triggeredWaves, finished: true };

  state.elapsed += Math.max(0, dt);
  while (
    state.nextWaveIndex < JUDGEMENT_FLASH_CONFIG.waveTimesSec.length &&
    state.elapsed >= JUDGEMENT_FLASH_CONFIG.waveTimesSec[state.nextWaveIndex]
  ) {
    triggeredWaves.push(state.nextWaveIndex);
    state.nextWaveIndex += 1;
  }
  if (state.nextWaveIndex >= JUDGEMENT_FLASH_CONFIG.waveTimesSec.length) {
    state.finished = true;
  }
  return { triggeredWaves, finished: state.finished };
}

/** Void Bow (E): Vault & Starfall — Tactical Backflip + 4 Rapid Waves of Orbital Void Arrows */
export interface StarfallRainState {
  readonly castSeq: number;
  readonly centerX: number;
  readonly centerY: number;
  readonly centerZ: number;
  readonly radius: number;
  elapsed: number;
  nextWaveIndex: number;
  finished: boolean;
}

export const STARFALL_RAIN_CONFIG = Object.freeze({
  backflipDistance: 4.5,
  maxCastRange: 16.5,
  radius: 4.8,
  waveTimesSec: [0.0, 0.24, 0.48, 0.72] as const,
  waveDamages: [20, 20, 24, 34] as const,
  wavePoise: [14, 14, 18, 36] as const,
});

export function createStarfallRainState(
  castSeq: number,
  centerX: number,
  centerY: number,
  centerZ: number
): StarfallRainState {
  return {
    castSeq,
    centerX,
    centerY,
    centerZ,
    radius: STARFALL_RAIN_CONFIG.radius,
    elapsed: 0,
    nextWaveIndex: 0,
    finished: false,
  };
}

export function stepStarfallRain(
  state: StarfallRainState,
  dt: number
): { triggeredWaves: number[]; finished: boolean } {
  const triggeredWaves: number[] = [];
  if (state.finished) return { triggeredWaves, finished: true };

  state.elapsed += Math.max(0, dt);
  while (
    state.nextWaveIndex < STARFALL_RAIN_CONFIG.waveTimesSec.length &&
    state.elapsed >= STARFALL_RAIN_CONFIG.waveTimesSec[state.nextWaveIndex]
  ) {
    triggeredWaves.push(state.nextWaveIndex);
    state.nextWaveIndex += 1;
  }
  if (state.nextWaveIndex >= STARFALL_RAIN_CONFIG.waveTimesSec.length) {
    state.finished = true;
  }
  return { triggeredWaves, finished: state.finished };
}

/** Gravebreaker (E): Titan Leap — Armored Parabolic Meteor Vault & Crater Slam */
export interface TitanLeapState {
  readonly castSeq: number;
  readonly startX: number;
  readonly startY: number;
  readonly startZ: number;
  readonly destX: number;
  readonly destY: number;
  readonly destZ: number;
  readonly durationSec: number;
  readonly peakHeight: number;
  elapsed: number;
  landed: boolean;
}

export const TITAN_LEAP_CONFIG = Object.freeze({
  maxRange: 9.2,
  minRange: 3.6,
  durationSec: 0.44,
  peakHeight: 4.6,
  impactRadius: 5.8,
  impactDamage: 74,
  impactPoise: 82,
  impactKnockback: 10.2,
});

export function createTitanLeapState(
  castSeq: number,
  startX: number,
  startY: number,
  startZ: number,
  destX: number,
  destY: number,
  destZ: number
): TitanLeapState {
  return {
    castSeq,
    startX,
    startY,
    startZ,
    destX,
    destY,
    destZ,
    durationSec: TITAN_LEAP_CONFIG.durationSec,
    peakHeight: TITAN_LEAP_CONFIG.peakHeight,
    elapsed: 0,
    landed: false,
  };
}

export function stepTitanLeap(
  state: TitanLeapState,
  dt: number
): { x: number; y: number; z: number; progress: number; justLanded: boolean } {
  if (state.landed) {
    return { x: state.destX, y: state.destY, z: state.destZ, progress: 1, justLanded: false };
  }
  state.elapsed += Math.max(0, dt);
  const progress = Math.min(1, state.elapsed / Math.max(0.05, state.durationSec));
  const ease = 1 - Math.pow(1 - progress, 2);
  const x = state.startX + (state.destX - state.startX) * ease;
  const z = state.startZ + (state.destZ - state.startZ) * ease;
  const baseY = state.startY + (state.destY - state.startY) * progress;
  const arcY = 4 * state.peakHeight * progress * (1 - progress);
  const justLanded = progress >= 1;
  if (justLanded) {
    state.landed = true;
  }
  return { x, y: baseY + arcY, z, progress, justLanded };
}

/** Void Reapers (E): Bullet Storm — Instant Heat Vent + 720° 12-Shot Cyclone */
export interface BulletStormState {
  readonly castSeq: number;
  readonly baseYaw: number;
  elapsed: number;
  nextShotIndex: number;
  finished: boolean;
}

export const BULLET_STORM_CONFIG = Object.freeze({
  totalShots: 12,
  shotIntervalSec: 0.036,
  damagePerShot: 20,
  poisePerShot: 14,
  projectileSpeed: 42.0,
  maxRange: 15.5,
  zeroHeatDurationSec: 2.6,
});

export function createBulletStormState(castSeq: number, baseYaw: number): BulletStormState {
  return {
    castSeq,
    baseYaw,
    elapsed: 0,
    nextShotIndex: 0,
    finished: false,
  };
}

export function stepBulletStorm(
  state: BulletStormState,
  dt: number
): { firedShots: Array<{ index: number; yaw: number }>; finished: boolean } {
  const firedShots: Array<{ index: number; yaw: number }> = [];
  if (state.finished) return { firedShots, finished: true };

  state.elapsed += Math.max(0, dt);
  while (
    state.nextShotIndex < BULLET_STORM_CONFIG.totalShots &&
    state.elapsed >= state.nextShotIndex * BULLET_STORM_CONFIG.shotIntervalSec
  ) {
    const idx = state.nextShotIndex;
    const angleOffset = (idx / BULLET_STORM_CONFIG.totalShots) * Math.PI * 4;
    firedShots.push({ index: idx, yaw: state.baseYaw + angleOffset });
    state.nextShotIndex += 1;
  }
  if (state.nextShotIndex >= BULLET_STORM_CONFIG.totalShots) {
    state.finished = true;
  }
  return { firedShots, finished: state.finished };
}

/** Rift Scythe (E): Soul Tether & Reap — Frontal Chain Yank + Sweeping Harvest Heal */
export interface SoulReapState {
  readonly castSeq: number;
  elapsed: number;
  harvestTriggered: boolean;
  finished: boolean;
}

export const SOUL_REAP_CONFIG = Object.freeze({
  tetherRange: 10.2,
  tetherConeCos: 0.35,
  tetherDamage: 18,
  tetherPoise: 24,
  pullTargetDistance: 2.15,
  harvestDelaySec: 0.22,
  harvestRadius: 4.8,
  harvestDamage: 44,
  harvestPoise: 46,
  healPerEnemyHit: 5,
  maxHealPerCast: 15,
});

export function createSoulReapState(castSeq: number): SoulReapState {
  return {
    castSeq,
    elapsed: 0,
    harvestTriggered: false,
    finished: false,
  };
}

export function stepSoulReap(
  state: SoulReapState,
  dt: number
): { triggerHarvest: boolean; finished: boolean } {
  if (state.finished) return { triggerHarvest: false, finished: true };
  state.elapsed += Math.max(0, dt);
  if (!state.harvestTriggered && state.elapsed >= SOUL_REAP_CONFIG.harvestDelaySec) {
    state.harvestTriggered = true;
    state.finished = true;
    return { triggerHarvest: true, finished: true };
  }
  return { triggerHarvest: false, finished: false };
}

export function computeSoulReapHeal(enemiesHit: number): number {
  if (enemiesHit <= 0) return 0;
  return Math.min(SOUL_REAP_CONFIG.maxHealPerCast, enemiesHit * SOUL_REAP_CONFIG.healPerEnemyHit);
}

/** Resonance Staff (E): Aegis Nova tuning constants */
export const AEGIS_NOVA_CONFIG = Object.freeze({
  shieldDurationSec: 5.0,
  healAmount: 12,
  repulseRadius: 6.2,
  repulseDamage: 32,
  repulsePoise: 48,
  repulseKnockback: 11.2,
  orbCount: 8,
  orbDamage: 20,
  orbPoise: 14,
  orbSpeed: 29.0,
  orbRange: 17.5,
});

// ============================================================================
// Pure Decoupled Per-Weapon F-Ultimate State Machines (Zero Shared AoE Clones!)
// ============================================================================

/** 1. Spectral Daggers (F): Phantom Waltz — Sequential Behind-the-Back Omnislash Teleports */
export interface PhantomWaltzState {
  readonly castSeq: number;
  readonly isGreater: boolean;
  readonly maxStrikes: number;
  readonly strikeIntervalSec: number;
  strikesExecuted: number;
  elapsed: number;
  lastTargetId: string | null;
  finished: boolean;
}

export const PHANTOM_WALTZ_CONFIG = Object.freeze({
  partialStrikes: 4,
  greaterStrikes: 7,
  strikeIntervalSec: 0.15,
  strikeDamage: 36,
  greaterStrikeDamage: 46,
  finalStrikeMultiplier: 1.5,
  searchRange: 14.5,
});

export function createPhantomWaltzState(castSeq: number, isGreater: boolean): PhantomWaltzState {
  return {
    castSeq,
    isGreater,
    maxStrikes: isGreater ? PHANTOM_WALTZ_CONFIG.greaterStrikes : PHANTOM_WALTZ_CONFIG.partialStrikes,
    strikeIntervalSec: PHANTOM_WALTZ_CONFIG.strikeIntervalSec,
    strikesExecuted: 0,
    elapsed: 0,
    lastTargetId: null,
    finished: false,
  };
}

export function stepPhantomWaltz(
  state: PhantomWaltzState,
  dt: number
): { triggeredStrikes: Array<{ index: number; isFinal: boolean; damage: number }>; finished: boolean } {
  const triggeredStrikes: Array<{ index: number; isFinal: boolean; damage: number }> = [];
  if (state.finished) return { triggeredStrikes, finished: true };

  state.elapsed += Math.max(0, dt);
  while (
    state.strikesExecuted < state.maxStrikes &&
    state.elapsed >= state.strikesExecuted * state.strikeIntervalSec
  ) {
    const idx = state.strikesExecuted;
    const isFinal = idx === state.maxStrikes - 1;
    const base = state.isGreater
      ? PHANTOM_WALTZ_CONFIG.greaterStrikeDamage
      : PHANTOM_WALTZ_CONFIG.strikeDamage;
    const damage = Math.round(isFinal ? base * PHANTOM_WALTZ_CONFIG.finalStrikeMultiplier : base);
    triggeredStrikes.push({ index: idx, isFinal, damage });
    state.strikesExecuted += 1;
  }
  if (state.strikesExecuted >= state.maxStrikes) {
    state.finished = true;
  }
  return { triggeredStrikes, finished: state.finished };
}

/** 2. Phase Blade (F): Chrono Iaido — Time Dilation (22% Enemy Speed) + Delayed Rift Cut Detonation */
export interface ChronoIaidoState {
  readonly castSeq: number;
  readonly isGreater: boolean;
  readonly durationSec: number;
  readonly timeScale: number;
  elapsed: number;
  readonly cutStacks: Map<string, number>;
  finished: boolean;
}

export const CHRONO_IAIDO_CONFIG = Object.freeze({
  durationSec: 4.0,
  greaterDurationSec: 6.0,
  enemyTimeScale: 0.22,
  damagePerCutStack: 26,
  greaterDamagePerCutStack: 36,
  maxStacksPerEnemy: 12,
});

export function createChronoIaidoState(castSeq: number, isGreater: boolean): ChronoIaidoState {
  return {
    castSeq,
    isGreater,
    durationSec: isGreater ? CHRONO_IAIDO_CONFIG.greaterDurationSec : CHRONO_IAIDO_CONFIG.durationSec,
    timeScale: CHRONO_IAIDO_CONFIG.enemyTimeScale,
    elapsed: 0,
    cutStacks: new Map<string, number>(),
    finished: false,
  };
}

export function recordChronoIaidoCut(state: ChronoIaidoState, enemyId: string, stacks = 1): number {
  if (state.finished) return 0;
  const prev = state.cutStacks.get(enemyId) ?? 0;
  const next = Math.min(CHRONO_IAIDO_CONFIG.maxStacksPerEnemy, prev + Math.max(1, stacks));
  state.cutStacks.set(enemyId, next);
  return next;
}

export function stepChronoIaido(
  state: ChronoIaidoState,
  dt: number
): {
  detonations: Array<{ enemyId: string; stacks: number; damage: number }>;
  finished: boolean;
} {
  if (state.finished) return { detonations: [], finished: true };
  state.elapsed += Math.max(0, dt);
  if (state.elapsed >= state.durationSec) {
    state.finished = true;
    const perStack = state.isGreater
      ? CHRONO_IAIDO_CONFIG.greaterDamagePerCutStack
      : CHRONO_IAIDO_CONFIG.damagePerCutStack;
    const detonations: Array<{ enemyId: string; stacks: number; damage: number }> = [];
    for (const [enemyId, stacks] of state.cutStacks.entries()) {
      if (stacks > 0) {
        detonations.push({ enemyId, stacks, damage: stacks * perStack });
      }
    }
    return { detonations, finished: true };
  }
  return { detonations: [], finished: false };
}

/** 3. Void Bow (F): Astral Barrage — 28m Rail-Snipe + Triple-Homing Overdraw Buff */
export interface AstralBarrageState {
  readonly castSeq: number;
  readonly isGreater: boolean;
  readonly durationSec: number;
  remaining: number;
  finished: boolean;
}

export const ASTRAL_BARRAGE_CONFIG = Object.freeze({
  railRange: 28.0,
  railHalfWidth: 1.45,
  railDamage: 62,
  greaterRailDamage: 128,
  durationSec: 4.8,
  greaterDurationSec: 6.8,
  fireRateMultiplier: 1.45,
  splitArrowCount: 3,
  splitSpreadAnglesRad: [-0.17, 0, 0.17] as const,
  splitArrowDamageMult: 0.65,
});

export function createAstralBarrageState(castSeq: number, isGreater: boolean): AstralBarrageState {
  const durationSec = isGreater
    ? ASTRAL_BARRAGE_CONFIG.greaterDurationSec
    : ASTRAL_BARRAGE_CONFIG.durationSec;
  return {
    castSeq,
    isGreater,
    durationSec,
    remaining: durationSec,
    finished: false,
  };
}

export function stepAstralBarrage(state: AstralBarrageState, dt: number): { finished: boolean } {
  if (state.finished) return { finished: true };
  state.remaining = Math.max(0, state.remaining - Math.max(0, dt));
  if (state.remaining <= 0) {
    state.finished = true;
  }
  return { finished: state.finished };
}

/** 4. Resonance Staff (F): Arcane Sanctum — Orbiting Familiar Turrets + Heal + Cast Haste */
export interface ArcaneSanctumState {
  readonly castSeq: number;
  readonly isGreater: boolean;
  readonly familiarCount: number;
  readonly durationSec: number;
  remaining: number;
  fireAccum: number;
  healAccum: number;
  orbitAngle: number;
  nextFamiliarIdx: number;
  finished: boolean;
}

export const ARCANE_SANCTUM_CONFIG = Object.freeze({
  durationSec: 7.0,
  greaterDurationSec: 9.5,
  familiarCount: 2,
  greaterFamiliarCount: 3,
  orbitRadius: 1.45,
  orbitSpeedRad: 2.5,
  fireIntervalSec: 0.42,
  boltDamage: 20,
  greaterBoltDamage: 28,
  boltSpeed: 30.0,
  targetRange: 17.5,
  healPerSec: 4.0,
  castSpeedMultiplier: 1.35,
  barrierDurationSec: 4.0,
  greaterBarrierDurationSec: 6.0,
});

export function createArcaneSanctumState(castSeq: number, isGreater: boolean): ArcaneSanctumState {
  const durationSec = isGreater
    ? ARCANE_SANCTUM_CONFIG.greaterDurationSec
    : ARCANE_SANCTUM_CONFIG.durationSec;
  return {
    castSeq,
    isGreater,
    familiarCount: isGreater
      ? ARCANE_SANCTUM_CONFIG.greaterFamiliarCount
      : ARCANE_SANCTUM_CONFIG.familiarCount,
    durationSec,
    remaining: durationSec,
    fireAccum: ARCANE_SANCTUM_CONFIG.fireIntervalSec * 0.65,
    healAccum: 0,
    orbitAngle: 0,
    nextFamiliarIdx: 0,
    finished: false,
  };
}

export function stepArcaneSanctum(
  state: ArcaneSanctumState,
  dt: number
): {
  familiarOffsets: Array<{ dx: number; dy: number; dz: number }>;
  firedFamiliarIndices: number[];
  healAmount: number;
  finished: boolean;
} {
  const safeDt = Math.max(0, dt);
  const firedFamiliarIndices: number[] = [];
  let healAmount = 0;

  if (!state.finished) {
    state.remaining = Math.max(0, state.remaining - safeDt);
    state.orbitAngle += ARCANE_SANCTUM_CONFIG.orbitSpeedRad * safeDt;
    state.fireAccum += safeDt;
    while (state.fireAccum >= ARCANE_SANCTUM_CONFIG.fireIntervalSec) {
      state.fireAccum -= ARCANE_SANCTUM_CONFIG.fireIntervalSec;
      firedFamiliarIndices.push(state.nextFamiliarIdx % state.familiarCount);
      state.nextFamiliarIdx += 1;
    }
    state.healAccum += ARCANE_SANCTUM_CONFIG.healPerSec * safeDt;
    if (state.healAccum >= 1) {
      healAmount = Math.floor(state.healAccum);
      state.healAccum -= healAmount;
    }
    if (state.remaining <= 0) {
      state.finished = true;
    }
  }

  const familiarOffsets: Array<{ dx: number; dy: number; dz: number }> = [];
  for (let i = 0; i < state.familiarCount; i++) {
    const a = state.orbitAngle + (i / state.familiarCount) * Math.PI * 2;
    familiarOffsets.push({
      dx: Math.cos(a) * ARCANE_SANCTUM_CONFIG.orbitRadius,
      dy: 1.55 + Math.sin(state.orbitAngle * 2.1 + i * 2.0) * 0.16,
      dz: Math.sin(a) * ARCANE_SANCTUM_CONFIG.orbitRadius,
    });
  }

  return { familiarOffsets, firedFamiliarIndices, healAmount, finished: state.finished };
}

/** 5. Gravebreaker (F): Colossus Form — Giant Titan Transformation + 60% DR + Seismic Shockwave Swings */
export interface ColossusFormState {
  readonly castSeq: number;
  readonly isGreater: boolean;
  readonly durationSec: number;
  readonly visualScale: number;
  readonly damageReduction: number;
  readonly swingSpeedMultiplier: number;
  remaining: number;
  finished: boolean;
}

export const COLOSSUS_FORM_CONFIG = Object.freeze({
  durationSec: 6.0,
  greaterDurationSec: 8.5,
  visualScale: 1.18,
  damageReduction: 0.6,
  swingSpeedMultiplier: 1.45,
  shockwaveRange: 8.5,
  shockwaveHalfWidth: 1.85,
  shockwaveDamage: 32,
  greaterShockwaveDamage: 46,
  shockwavePoise: 42,
});

export function createColossusFormState(castSeq: number, isGreater: boolean): ColossusFormState {
  const durationSec = isGreater
    ? COLOSSUS_FORM_CONFIG.greaterDurationSec
    : COLOSSUS_FORM_CONFIG.durationSec;
  return {
    castSeq,
    isGreater,
    durationSec,
    visualScale: COLOSSUS_FORM_CONFIG.visualScale,
    damageReduction: COLOSSUS_FORM_CONFIG.damageReduction,
    swingSpeedMultiplier: COLOSSUS_FORM_CONFIG.swingSpeedMultiplier,
    remaining: durationSec,
    finished: false,
  };
}

export function stepColossusForm(state: ColossusFormState, dt: number): { finished: boolean } {
  if (state.finished) return { finished: true };
  state.remaining = Math.max(0, state.remaining - Math.max(0, dt));
  if (state.remaining <= 0) {
    state.finished = true;
  }
  return { finished: state.finished };
}

/** 6. Void Reapers (F): Gun-Kata Overclock — Zero-Heat Lock + +85% RoF + Auto-Ricochet */
export interface GunKataOverclockState {
  readonly castSeq: number;
  readonly isGreater: boolean;
  readonly durationSec: number;
  remaining: number;
  finished: boolean;
}

export const GUNKATA_OVERCLOCK_CONFIG = Object.freeze({
  durationSec: 5.5,
  greaterDurationSec: 7.5,
  fireRateMultiplier: 1.85,
  ricochetRange: 10.5,
  ricochetDamageRatio: 0.72,
  greaterRicochetDamageRatio: 0.9,
});

export function createGunKataOverclockState(
  castSeq: number,
  isGreater: boolean
): GunKataOverclockState {
  const durationSec = isGreater
    ? GUNKATA_OVERCLOCK_CONFIG.greaterDurationSec
    : GUNKATA_OVERCLOCK_CONFIG.durationSec;
  return {
    castSeq,
    isGreater,
    durationSec,
    remaining: durationSec,
    finished: false,
  };
}

export function stepGunKataOverclock(
  state: GunKataOverclockState,
  dt: number
): { finished: boolean } {
  if (state.finished) return { finished: true };
  state.remaining = Math.max(0, state.remaining - Math.max(0, dt));
  if (state.remaining <= 0) {
    state.finished = true;
  }
  return { finished: state.finished };
}

export function findGunKataRicochetTarget<
  T extends { id: string; x: number; z: number; alive: boolean }
>(
  hitEnemyId: string,
  originX: number,
  originZ: number,
  candidates: readonly T[],
  maxRange: number = GUNKATA_OVERCLOCK_CONFIG.ricochetRange
): T | null {
  let best: T | null = null;
  let bestDist = maxRange;
  for (const c of candidates) {
    if (!c.alive || c.id === hitEnemyId) continue;
    const d = Math.hypot(c.x - originX, c.z - originZ);
    if (d <= bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

/** 7. Rift Scythe (F): Reaper's Mark — Soul Tether Web + Life Drain + 45% Shared Damage */
export interface ReapersMarkState {
  readonly castSeq: number;
  readonly isGreater: boolean;
  readonly durationSec: number;
  readonly maxTethers: number;
  tetheredEnemyIds: string[];
  remaining: number;
  drainAccum: number;
  finished: boolean;
}

export const REAPERS_MARK_CONFIG = Object.freeze({
  durationSec: 5.5,
  greaterDurationSec: 7.5,
  tetherAcquireRange: 11.0,
  tetherBreakRange: 15.0,
  maxTethers: 4,
  greaterMaxTethers: 6,
  enemyMoveSlowMult: 0.55,
  drainTickSec: 0.5,
  drainDamagePerTick: 4,
  greaterDrainDamagePerTick: 6,
  healPerTetherPerTick: 1.5,
  maxHealPerTick: 6,
  sharedDamageRatio: 0.45,
});

export function createReapersMarkState(
  castSeq: number,
  isGreater: boolean,
  tetheredEnemyIds: readonly string[]
): ReapersMarkState {
  const durationSec = isGreater
    ? REAPERS_MARK_CONFIG.greaterDurationSec
    : REAPERS_MARK_CONFIG.durationSec;
  const maxTethers = isGreater
    ? REAPERS_MARK_CONFIG.greaterMaxTethers
    : REAPERS_MARK_CONFIG.maxTethers;
  return {
    castSeq,
    isGreater,
    durationSec,
    maxTethers,
    tetheredEnemyIds: tetheredEnemyIds.slice(0, maxTethers),
    remaining: durationSec,
    drainAccum: 0,
    finished: false,
  };
}

export function stepReapersMark(
  state: ReapersMarkState,
  dt: number
): { shouldDrainTick: boolean; drainDamage: number; healPerTarget: number; finished: boolean } {
  if (state.finished) {
    return { shouldDrainTick: false, drainDamage: 0, healPerTarget: 0, finished: true };
  }
  const safeDt = Math.max(0, dt);
  state.remaining = Math.max(0, state.remaining - safeDt);
  state.drainAccum += safeDt;
  let shouldDrainTick = false;
  if (state.drainAccum >= REAPERS_MARK_CONFIG.drainTickSec) {
    state.drainAccum -= REAPERS_MARK_CONFIG.drainTickSec;
    shouldDrainTick = true;
  }
  if (state.remaining <= 0 || state.tetheredEnemyIds.length === 0) {
    state.finished = true;
  }
  const drainDamage = state.isGreater
    ? REAPERS_MARK_CONFIG.greaterDrainDamagePerTick
    : REAPERS_MARK_CONFIG.drainDamagePerTick;
  return {
    shouldDrainTick,
    drainDamage,
    healPerTarget: REAPERS_MARK_CONFIG.healPerTetherPerTick,
    finished: state.finished,
  };
}

export function computeSharedTetherDamage(
  state: ReapersMarkState | null,
  sourceEnemyId: string,
  dealtDamage: number
): { targetIds: string[]; sharedDamage: number } {
  if (!state || state.finished || dealtDamage <= 0) {
    return { targetIds: [], sharedDamage: 0 };
  }
  if (!state.tetheredEnemyIds.includes(sourceEnemyId)) {
    return { targetIds: [], sharedDamage: 0 };
  }
  const targetIds = state.tetheredEnemyIds.filter((id) => id !== sourceEnemyId);
  if (targetIds.length === 0) {
    return { targetIds: [], sharedDamage: 0 };
  }
  const sharedDamage = Math.max(1, Math.round(dealtDamage * REAPERS_MARK_CONFIG.sharedDamageRatio));
  return { targetIds, sharedDamage };
}
