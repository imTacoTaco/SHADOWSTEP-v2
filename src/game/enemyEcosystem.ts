/**
 * SHADOWSTEP — M9.2 Enemy Ecosystem, Tactical Roles, Counterplay Mechanics & Boss Catalog.
 *
 * Pure, decoupled combat ecosystem rules:
 * - Role taxonomy: pressure, ranged, area_denial, defense, support, elite, boss
 * - 4 new enemy archetypes: The Whisper, The Revenant, The Bulwark, The Conduit
 * - 2 new multi-phase bosses: The Architect (spatial manipulation), The Devourer (close-range pursuit)
 * - Preserves Fractured Prime and all existing enemies
 * - Bulwark directional shield angle check (rewards flanking, back attacks, poise breaks, Event Horizon)
 * - Conduit protective link capping (max 35% DR, NEVER invulnerable, breaks on stagger/death)
 * - Boss phase evaluation (3 distinct phases for Architect & Devourer; 2 for Fractured Prime)
 */

import type { EnemyRole, EnemyVariant } from './types';

export interface EnemyRoleSpec {
  readonly variant: EnemyVariant;
  readonly displayName: string;
  readonly role: EnemyRole;
  readonly budgetCost: number;
  readonly minChamber: number;
  readonly maxPerWave: number;
  readonly isBoss: boolean;
  readonly isElite: boolean;
  readonly frontShieldReduction: number; // 0 for unshielded; 0.65 for Bulwark front arc
  readonly frontShieldCosThreshold: number; // cosine of half-shield cone
  readonly supportRadius: number; // > 0 for Conduit
}

export const ENEMY_ECOSYSTEM_SPECS: Readonly<Record<EnemyVariant, EnemyRoleSpec>> = Object.freeze({
  // Existing enemies preserved
  sentinel: {
    variant: 'sentinel',
    displayName: 'Chapel Sentinel',
    role: 'pressure',
    budgetCost: 3,
    minChamber: 1,
    maxPerWave: 3,
    isBoss: false,
    isElite: false,
    frontShieldReduction: 0,
    frontShieldCosThreshold: 1,
    supportRadius: 0,
  },
  exemplar: {
    variant: 'exemplar',
    displayName: 'Sanctum Exemplar',
    role: 'boss',
    budgetCost: 20,
    minChamber: 5,
    maxPerWave: 1,
    isBoss: true,
    isElite: true,
    frontShieldReduction: 0,
    frontShieldCosThreshold: 1,
    supportRadius: 0,
  },
  ash_stalker: {
    variant: 'ash_stalker',
    displayName: 'Ash Stalker',
    role: 'pressure',
    budgetCost: 2,
    minChamber: 1,
    maxPerWave: 3,
    isBoss: false,
    isElite: false,
    frontShieldReduction: 0,
    frontShieldCosThreshold: 1,
    supportRadius: 0,
  },
  void_acolyte: {
    variant: 'void_acolyte',
    displayName: 'Void Acolyte',
    role: 'area_denial',
    budgetCost: 3,
    minChamber: 1,
    maxPerWave: 2,
    isBoss: false,
    isElite: false,
    frontShieldReduction: 0,
    frontShieldCosThreshold: 1,
    supportRadius: 0,
  },
  hollow: {
    variant: 'hollow',
    displayName: 'The Hollow',
    role: 'pressure',
    budgetCost: 2,
    minChamber: 1,
    maxPerWave: 4,
    isBoss: false,
    isElite: false,
    frontShieldReduction: 0,
    frontShieldCosThreshold: 1,
    supportRadius: 0,
  },
  warden: {
    variant: 'warden',
    displayName: 'Rift Warden',
    role: 'elite',
    budgetCost: 5,
    minChamber: 2,
    maxPerWave: 2,
    isBoss: false,
    isElite: true,
    frontShieldReduction: 0,
    frontShieldCosThreshold: 1,
    supportRadius: 0,
  },
  fractured: {
    variant: 'fractured',
    displayName: 'The Fractured',
    role: 'area_denial',
    budgetCost: 4,
    minChamber: 2,
    maxPerWave: 2,
    isBoss: false,
    isElite: true,
    frontShieldReduction: 0,
    frontShieldCosThreshold: 1,
    supportRadius: 0,
  },
  fractured_boss: {
    variant: 'fractured_boss',
    displayName: 'Fractured Prime',
    role: 'boss',
    budgetCost: 24,
    minChamber: 5,
    maxPerWave: 1,
    isBoss: true,
    isElite: true,
    frontShieldReduction: 0,
    frontShieldCosThreshold: 1,
    supportRadius: 0,
  },

  // === M9.2 FOUR NEW ENEMY ARCHETYPES ===
  whisper: {
    variant: 'whisper',
    displayName: 'The Whisper',
    role: 'ranged',
    budgetCost: 3,
    minChamber: 1,
    maxPerWave: 2,
    isBoss: false,
    isElite: false,
    frontShieldReduction: 0,
    frontShieldCosThreshold: 1,
    supportRadius: 0,
  },
  revenant: {
    variant: 'revenant',
    displayName: 'The Revenant',
    role: 'pressure',
    budgetCost: 3,
    minChamber: 1,
    maxPerWave: 2,
    isBoss: false,
    isElite: false,
    frontShieldReduction: 0,
    frontShieldCosThreshold: 1,
    supportRadius: 0,
  },
  bulwark: {
    variant: 'bulwark',
    displayName: 'The Bulwark',
    role: 'defense',
    budgetCost: 5,
    minChamber: 2,
    maxPerWave: 2,
    isBoss: false,
    isElite: true,
    frontShieldReduction: 0.62, // Front arc reduces damage by 62%; flanking/back/staggered takes 100%!
    frontShieldCosThreshold: 0.45, // ~63 deg half-cone front shield
    supportRadius: 0,
  },
  conduit: {
    variant: 'conduit',
    displayName: 'The Conduit',
    role: 'support',
    budgetCost: 4,
    minChamber: 2,
    maxPerWave: 1, // Strict cap: never spawn multiple Conduits stacking together in one wave
    isBoss: false,
    isElite: false,
    frontShieldReduction: 0,
    frontShieldCosThreshold: 1,
    supportRadius: 9.5,
  },

  // === M9.2 TWO NEW MULTI-PHASE BOSSES ===
  architect: {
    variant: 'architect',
    displayName: 'The Architect',
    role: 'boss',
    budgetCost: 26,
    minChamber: 5,
    maxPerWave: 1,
    isBoss: true,
    isElite: true,
    frontShieldReduction: 0,
    frontShieldCosThreshold: 1,
    supportRadius: 0,
  },
  devourer: {
    variant: 'devourer',
    displayName: 'The Devourer',
    role: 'boss',
    budgetCost: 26,
    minChamber: 5,
    maxPerWave: 1,
    isBoss: true,
    isElite: true,
    frontShieldReduction: 0,
    frontShieldCosThreshold: 1,
    supportRadius: 0,
  },
});

export type FinalBossVariant = 'fractured_boss' | 'architect' | 'devourer';

export const FINAL_BOSS_CATALOG: ReadonlyArray<{
  readonly variant: FinalBossVariant;
  readonly displayName: string;
  readonly subtitle: string;
  readonly totalPhases: 2 | 3;
  readonly preferredChambers: readonly ('urban_rooftop' | 'office_floor' | 'electrical_substation')[];
}> = Object.freeze([
  {
    variant: 'fractured_boss',
    displayName: 'Fractured Prime',
    subtitle: 'Spire 404 Apex Anomaly',
    totalPhases: 2,
    preferredChambers: ['urban_rooftop'],
  },
  {
    variant: 'architect',
    displayName: 'The Architect',
    subtitle: 'Spatial Sovereign · 3-Phase Lattice',
    totalPhases: 3,
    preferredChambers: ['office_floor', 'electrical_substation', 'urban_rooftop'],
  },
  {
    variant: 'devourer',
    displayName: 'The Devourer',
    subtitle: 'Apex Pursuit Colossus · 3-Phase Hunt',
    totalPhases: 3,
    preferredChambers: ['electrical_substation', 'urban_rooftop', 'office_floor'],
  },
]);

/**
 * Evaluates directional front-shield mitigation (used by The Bulwark).
 * Returns multiplier in (0, 1] — always 1.0 when staggered, attacking/recovering,
 * pierced by Nullshot/Event Horizon, or struck from flanks/behind.
 */
export function evaluateDirectionalShieldMultiplier(
  variant: EnemyVariant,
  enemyYaw: number,
  enemyX: number,
  enemyZ: number,
  attackerX: number,
  attackerZ: number,
  isStaggeredOrRecovering: boolean,
  ignoresShield = false
): { multiplier: number; blockedFront: boolean } {
  const spec = ENEMY_ECOSYSTEM_SPECS[variant];
  if (!spec || spec.frontShieldReduction <= 0 || isStaggeredOrRecovering || ignoresShield) {
    return { multiplier: 1.0, blockedFront: false };
  }

  const dx = attackerX - enemyX;
  const dz = attackerZ - enemyZ;
  const len = Math.hypot(dx, dz);
  if (len < 0.01) {
    return { multiplier: 1.0, blockedFront: false };
  }

  const fwdX = -Math.sin(enemyYaw);
  const fwdZ = -Math.cos(enemyYaw);
  const dot = (dx / len) * fwdX + (dz / len) * fwdZ;
  if (dot >= spec.frontShieldCosThreshold) {
    return {
      multiplier: Math.max(0.35, 1.0 - spec.frontShieldReduction),
      blockedFront: true,
    };
  }
  return { multiplier: 1.0, blockedFront: false };
}

/**
 * M9.2 Conduit protective link cap:
 * - Active only while at least one non-dead, non-staggered Conduit is within supportRadius
 * - Never affects another Conduit (prevents mutual link loops)
 * - Strictly capped at 30% damage reduction (multiplier >= 0.70) — NEVER creates invulnerable groups!
 */
export const CONDUIT_MAX_DAMAGE_REDUCTION = 0.30;
export const CONDUIT_SPEED_BONUS = 0.14;

export interface ConduitLinkCandidate {
  id: string;
  variant: EnemyVariant;
  x: number;
  z: number;
  alive: boolean;
  staggered: boolean;
}

export function evaluateConduitProtection(
  target: ConduitLinkCandidate,
  allEnemies: readonly ConduitLinkCandidate[]
): { linked: boolean; sourceConduitId: string | null; incomingDamageMultiplier: number; speedMultiplier: number } {
  if (!target.alive || target.variant === 'conduit') {
    return { linked: false, sourceConduitId: null, incomingDamageMultiplier: 1.0, speedMultiplier: 1.0 };
  }
  const supportRadius = ENEMY_ECOSYSTEM_SPECS.conduit.supportRadius;
  let nearestConduitId: string | null = null;
  let nearestDist = supportRadius;

  for (const other of allEnemies) {
    if (other.id === target.id || other.variant !== 'conduit' || !other.alive || other.staggered) {
      continue;
    }
    const dist = Math.hypot(other.x - target.x, other.z - target.z);
    if (dist <= nearestDist) {
      nearestDist = dist;
      nearestConduitId = other.id;
    }
  }

  if (!nearestConduitId) {
    return { linked: false, sourceConduitId: null, incomingDamageMultiplier: 1.0, speedMultiplier: 1.0 };
  }

  return {
    linked: true,
    sourceConduitId: nearestConduitId,
    incomingDamageMultiplier: 1.0 - CONDUIT_MAX_DAMAGE_REDUCTION,
    speedMultiplier: 1.0 + CONDUIT_SPEED_BONUS,
  };
}

/**
 * Computes current boss phase (1..3) cleanly from HP ratio.
 */
export function evaluateBossPhase(
  variant: EnemyVariant,
  hp: number,
  maxHp: number
): 1 | 2 | 3 {
  const ratio = maxHp > 0 ? hp / maxHp : 1;
  if (variant === 'architect' || variant === 'devourer') {
    if (ratio <= 0.36) return 3;
    if (ratio <= 0.7) return 2;
    return 1;
  }
  return ratio <= 0.5 ? 2 : 1;
}

/**
 * Generates controlled spatial anomaly hazard coordinates for The Architect based on boss phase.
 * Always leaves navigable counterplay gaps around the player and arena perimeter.
 */
export function generateArchitectSpatialZones(
  phase: 1 | 2 | 3,
  playerX: number,
  playerZ: number,
  bossX: number,
  bossZ: number,
  castSeq: number
): Array<{ x: number; z: number; radius: number; delay: number; damage: number }> {
  const zones: Array<{ x: number; z: number; radius: number; delay: number; damage: number }> = [];
  if (phase === 1) {
    // Phase 1: Single telegraphed zone at player + 1 flanking geometric anchor
    zones.push({ x: playerX, z: playerZ, radius: 2.5, delay: 1.2, damage: 22 });
    const angle = castSeq * 1.1;
    zones.push({
      x: playerX + Math.cos(angle) * 4.2,
      z: playerZ + Math.sin(angle) * 4.2,
      radius: 2.3,
      delay: 1.35,
      damage: 20,
    });
  } else if (phase === 2) {
    // Phase 2: Tri-node lattice triangle around target with open exit lanes
    zones.push({ x: playerX, z: playerZ, radius: 2.4, delay: 1.1, damage: 24 });
    for (let i = 0; i < 2; i++) {
      const a = castSeq * 0.9 + i * Math.PI * 0.85;
      zones.push({
        x: playerX + Math.cos(a) * 4.5,
        z: playerZ + Math.sin(a) * 4.5,
        radius: 2.25,
        delay: 1.25,
        damage: 22,
      });
    }
  } else {
    // Phase 3: Cross-arena collapsing geometric diamond with clear safe corridors between nodes
    const baseAngle = castSeq * 0.75;
    for (let i = 0; i < 4; i++) {
      const a = baseAngle + (i * Math.PI) / 2;
      zones.push({
        x: bossX + Math.cos(a) * 5.6,
        z: bossZ + Math.sin(a) * 5.6,
        radius: 2.3,
        delay: 1.15,
        damage: 24,
      });
    }
  }
  return zones;
}

/**
 * Validates that a wave composition obeys ecosystem fairness caps
 * (e.g., max 1 Conduit, never purely uninteractive combinations).
 */
export function isWaveCompositionFair(variants: readonly EnemyVariant[]): boolean {
  if (variants.length === 0) return false;
  const counts = new Map<EnemyVariant, number>();
  for (const v of variants) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  for (const [v, count] of counts.entries()) {
    const spec = ENEMY_ECOSYSTEM_SPECS[v];
    if (!spec || count > spec.maxPerWave) return false;
  }
  // Never spawn a lone Conduit without a partner to support
  if (variants.length === 1 && variants[0] === 'conduit') return false;
  return true;
}
