/**
 * SHADOWSTEP — Per-Weapon Unique Skill Kits (RMB Special + E Signature Skill + F Ultimate)
 *
 * Every one of the 7 playable weapons has its own distinct combat identity and complete skill kit:
 *   1. spectral_daggers — Blade Throw (Marks) | Shadow Blink (Behind + 3-Hit Combo) | Eclipse Barrage
 *   2. phase_blade      — Phase Sever (Piercing Waves) | Judgement Flash (Dash-Through + 3 Delayed Cuts) | Dimension Sever
 *   3. void_bow         — Void Volley (5-Arrow Fan) | Starfall Rain (Orbital Arrow Barrage) | Supernova Rail
 *   4. resonance_staff  — Resonance Pulse (Gravity Vortex) | Aegis Nova (Shield + Repulse + 6 Orbs) | Astral Singularity
 *   5. gravebreaker     — Rupture Slam (Charged Shockwave) | Titan Leap (Armored Meteor Vault) | Cataclysm Quake
 *   6. void_reapers     — Nullshot Beam (Piercing Rail) | Bullet Storm (Heat Vent + 360° Cyclone) | Hyperion Overdrive
 *   7. rift_scythe      — Event Horizon (Pull Field) | Soul Tether (Chain Yank + Harvest Heal) | Abyssal Harvest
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
  | 'eclipse_barrage'
  | 'dimension_sever'
  | 'supernova_rail'
  | 'astral_singularity'
  | 'cataclysm_quake'
  | 'hyperion_overdrive'
  | 'abyssal_harvest';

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
  readonly name: string;
  readonly greaterName: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly accentHex: string;
  readonly primaryInt: number;
  readonly secondaryInt: number;
  readonly burstRadius: number;
  readonly burstDamage: number;
  readonly greaterBurstDamage: number;
  readonly boltColorInt: number;
  readonly greaterBoltColorInt: number;
}

export interface WeaponSkillKit {
  readonly weaponId: WeaponId;
  readonly archetypeTag: string;
  readonly rmb: WeaponRmbSkillInfo;
  readonly eSkill: WeaponESkillInfo;
  readonly ultimate: WeaponUltimateInfo;
}

export const WEAPON_SKILL_KITS: Readonly<Record<WeaponId, WeaponSkillKit>> = Object.freeze({
  spectral_daggers: {
    weaponId: 'spectral_daggers',
    archetypeTag: 'Shadow Assassin',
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
      id: 'eclipse_barrage',
      name: 'Eclipse Barrage',
      greaterName: 'UMBRAL ECLIPSE',
      shortLabel: 'Eclipse',
      description:
        'Unleashes a shadow nova and rains phantom blades across nearby enemies during overdrive.',
      accentHex: '#38e8f2',
      primaryInt: 0x38e8f2,
      secondaryInt: 0xa855f7,
      burstRadius: 6.2,
      burstDamage: 48,
      greaterBurstDamage: 120,
      boltColorInt: 0x38e8f2,
      greaterBoltColorInt: 0xf43f5e,
    },
  },

  phase_blade: {
    weaponId: 'phase_blade',
    archetypeTag: 'Plasma Iaido',
    rmb: {
      name: 'Phase Sever',
      shortLabel: 'Sever',
      inputHint: 'RMB',
      description: 'Launches 3 piercing electric-violet plasma crescents that cut straight through crowds.',
      piercingWaves: true,
    },
    eSkill: {
      id: 'judgement_flash',
      name: 'Judgement Flash',
      shortLabel: 'Judgement',
      readyHint: 'Flash',
      description:
        'Blinks straight through enemies in a lightning Iaido dash, triggering 3 delayed Judgement Cuts on every foe sliced.',
      cooldownSec: 5.2,
      accentHex: '#a855f7',
      accentInt: 0xa855f7,
      secondaryInt: 0xe879f9,
      iconKind: 'judgement_slash',
    },
    ultimate: {
      id: 'dimension_sever',
      name: 'Dimension Sever',
      greaterName: 'JUDGEMENT END',
      shortLabel: 'Severance',
      description:
        'Shatters space with a colossal electric-violet cross-rift that slices every enemy in a wide radius.',
      accentHex: '#c084fc',
      primaryInt: 0xa855f7,
      secondaryInt: 0xf0abfc,
      burstRadius: 7.4,
      burstDamage: 56,
      greaterBurstDamage: 138,
      boltColorInt: 0xc084fc,
      greaterBoltColorInt: 0xe879f9,
    },
  },

  void_bow: {
    weaponId: 'void_bow',
    archetypeTag: 'Astral Ranger',
    rmb: {
      name: 'Void Volley',
      shortLabel: 'Volley',
      inputHint: 'RMB',
      description: 'Fires a wide 5-arrow energy fan that shreds groups at mid-to-long range.',
    },
    eSkill: {
      id: 'starfall_rain',
      name: 'Starfall Rain',
      shortLabel: 'Starfall',
      readyHint: 'Rain',
      description:
        'Calls down 4 rapid waves of orbital void arrows on the target area, pinning and shredding all enemies inside.',
      cooldownSec: 6.0,
      accentHex: '#818cf8',
      accentInt: 0x818cf8,
      secondaryInt: 0x38bdf8,
      iconKind: 'starfall_arrows',
    },
    ultimate: {
      id: 'supernova_rail',
      name: 'Supernova Rail',
      greaterName: 'STARBREAKER',
      shortLabel: 'Supernova',
      description:
        'Fires a colossal piercing astral rail-arrow across the entire arena and rains homing star-bolts.',
      accentHex: '#818cf8',
      primaryInt: 0x818cf8,
      secondaryInt: 0x38bdf8,
      burstRadius: 6.0,
      burstDamage: 52,
      greaterBurstDamage: 132,
      boltColorInt: 0x818cf8,
      greaterBoltColorInt: 0x38bdf8,
    },
  },

  resonance_staff: {
    weaponId: 'resonance_staff',
    archetypeTag: 'Arcane Polearm',
    rmb: {
      name: 'Resonance Pulse',
      shortLabel: 'Pulse',
      inputHint: 'RMB',
      description: 'Deploys an amethyst gravity ring that drags foes inward and stacks Fracture Marks.',
    },
    eSkill: {
      id: 'aegis_nova',
      name: 'Aegis Nova',
      shortLabel: 'Aegis',
      readyHint: 'Shield',
      description:
        'Activates a 2.8s Phase Barrier, blasts back nearby foes with a harmonic shockwave, and fires 6 arcane orbs.',
      cooldownSec: 6.4,
      accentHex: '#c084fc',
      accentInt: 0xc084fc,
      secondaryInt: 0x38e8f2,
      iconKind: 'aegis_barrier',
    },
    ultimate: {
      id: 'astral_singularity',
      name: 'Astral Singularity',
      greaterName: 'HARMONIC CATACLYSM',
      shortLabel: 'Singularity',
      description:
        'Pulls all enemies in 8.5m inward, grants a Phase Barrier, and shatters every Fracture Mark at amplified damage.',
      accentHex: '#d946ef',
      primaryInt: 0xc084fc,
      secondaryInt: 0x38e8f2,
      burstRadius: 8.2,
      burstDamage: 54,
      greaterBurstDamage: 134,
      boltColorInt: 0xc084fc,
      greaterBoltColorInt: 0xf0abfc,
    },
  },

  gravebreaker: {
    weaponId: 'gravebreaker',
    archetypeTag: 'Heavy Juggernaut',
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
      id: 'cataclysm_quake',
      name: 'Cataclysm Quake',
      greaterName: 'WORLD BREAKER',
      shortLabel: 'Quake',
      description:
        'Unleashes cascading seismic shockwave rings that crush poise and stagger every enemy across the chamber.',
      accentHex: '#f59e0b',
      primaryInt: 0xf59e0b,
      secondaryInt: 0x38e8f2,
      burstRadius: 8.6,
      burstDamage: 66,
      greaterBurstDamage: 155,
      boltColorInt: 0xf59e0b,
      greaterBoltColorInt: 0xfef08a,
    },
  },

  void_reapers: {
    weaponId: 'void_reapers',
    archetypeTag: 'Gun-Fu Overclock',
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
      id: 'hyperion_overdrive',
      name: 'Hyperion Overdrive',
      greaterName: 'ZERO-HEAT BARRAGE',
      shortLabel: 'Hyperion',
      description:
        'Vents all Heat, locks weapons at Zero-Heat during overdrive, and unleashes dual rail beams at surrounding foes.',
      accentHex: '#fb923c',
      primaryInt: 0xb784f7,
      secondaryInt: 0xfb923c,
      burstRadius: 6.8,
      burstDamage: 52,
      greaterBurstDamage: 130,
      boltColorInt: 0xfb923c,
      greaterBoltColorInt: 0xe879f9,
    },
  },

  rift_scythe: {
    weaponId: 'rift_scythe',
    archetypeTag: 'Soul Harvester',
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
      id: 'abyssal_harvest',
      name: 'Abyssal Harvest',
      greaterName: 'SOUL RECKONING',
      shortLabel: 'Harvest',
      description:
        'Pulls enemies across 8.5m into a teal scythe tempest, stacks max Fracture Marks, and shatters them for life steal.',
      accentHex: '#2dd4bf',
      primaryInt: 0x2dd4bf,
      secondaryInt: 0xa855f7,
      burstRadius: 8.5,
      burstDamage: 58,
      greaterBurstDamage: 142,
      boltColorInt: 0x2dd4bf,
      greaterBoltColorInt: 0x5eead4,
    },
  },
});

export function getWeaponSkillKit(weaponId: WeaponId): WeaponSkillKit {
  return WEAPON_SKILL_KITS[weaponId] ?? WEAPON_SKILL_KITS.spectral_daggers;
}

// ============================================================================
// Pure Decoupled Multi-Beat Skill State Machines (Unit-Tested)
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
  dashDistance: 9.2,
  corridorHalfWidth: 2.35,
  initialSlashDamage: 20,
  initialPoise: 18,
  waveTimesSec: [0.18, 0.31, 0.44] as const,
  waveDamages: [18, 22, 34] as const,
  wavePoise: [14, 18, 36] as const,
  fallbackRadius: 4.4,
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

/** Void Bow (E): Starfall Rain — 4 Rapid Waves of Orbital Void Arrows */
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
  maxCastRange: 16.5,
  radius: 4.5,
  waveTimesSec: [0.0, 0.26, 0.52, 0.78] as const,
  waveDamages: [18, 18, 20, 30] as const,
  wavePoise: [12, 12, 16, 32] as const,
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
  maxRange: 8.6,
  minRange: 3.4,
  durationSec: 0.34,
  peakHeight: 2.85,
  impactRadius: 5.2,
  impactDamage: 66,
  impactPoise: 74,
  impactKnockback: 9.2,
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
    // Two rapid interlocking 360° rings (total 720° gun-fu cyclone)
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
  shieldDurationSec: 2.8,
  repulseRadius: 5.6,
  repulseDamage: 30,
  repulsePoise: 44,
  repulseKnockback: 9.8,
  orbCount: 6,
  orbDamage: 18,
  orbPoise: 14,
  orbSpeed: 28.0,
  orbRange: 13.5,
});
