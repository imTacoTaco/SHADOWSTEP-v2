/**
 * SHADOWSTEP — M8.4B Pure Weapon Arsenal Mechanics.
 *
 * Completely decoupled from Three.js for fast deterministic unit testing:
 * 1. Void Reapers — Anomaly Heat state machine, overheat lockout, cooling delay, Nullshot heat interaction.
 * 2. Swept Anti-Tunneling Projectile Collision — segment-vs-cylinder intersection + piercing deduplication.
 * 3. Rift Scythe — Fracture Marks stack/expiry/consume state machine (isolated from Spectral Marks).
 * 4. Rift Scythe — Event Horizon gravity field simulation with displacement caps, elite reduction, & boss immunity.
 */

import type { EnemyVariant } from './types';

// ============================================================================
// 1. VOID REAPERS — ANOMALY HEAT STATE MACHINE
// ============================================================================

export interface AnomalyHeatConfig {
  readonly maxHeat: number;
  readonly heatPerShot: number;
  readonly coolingDelaySec: number;
  readonly coolingRatePerSec: number;
  readonly overheatLockoutSec: number;
  readonly nullshotHeatCost: number;
  readonly warningRatio: number;
}

export const VOID_REAPERS_HEAT_CONFIG: AnomalyHeatConfig = Object.freeze({
  maxHeat: 100,
  heatPerShot: 8,
  coolingDelaySec: 0.6,
  coolingRatePerSec: 30,
  overheatLockoutSec: 1.8,
  nullshotHeatCost: 22,
  warningRatio: 0.72,
});

export interface WeaponHeatState {
  heat: number;
  overheated: boolean;
  overheatTimer: number;
  coolingDelayTimer: number;
}

export function createInitialWeaponHeatState(): WeaponHeatState {
  return {
    heat: 0,
    overheated: false,
    overheatTimer: 0,
    coolingDelayTimer: 0,
  };
}

export function resetWeaponHeatState(state: WeaponHeatState): void {
  state.heat = 0;
  state.overheated = false;
  state.overheatTimer = 0;
  state.coolingDelayTimer = 0;
}

export function canFireVoidReaperPrimary(state: WeaponHeatState): boolean {
  return !state.overheated;
}

/**
 * Registers a single Twin Fire shot, adding heat and entering overheat lockout
 * if maxHeat is reached or exceeded.
 */
export function registerVoidReaperShot(
  state: WeaponHeatState,
  config: AnomalyHeatConfig = VOID_REAPERS_HEAT_CONFIG,
  heatScale = 1.0
): { fired: boolean; triggeredOverheat: boolean; heatRatio: number } {
  if (state.overheated) {
    return {
      fired: false,
      triggeredOverheat: false,
      heatRatio: Math.min(1, state.heat / config.maxHeat),
    };
  }
  const delta = Math.max(1, config.heatPerShot * heatScale);
  state.heat = Math.min(config.maxHeat, state.heat + delta);
  state.coolingDelayTimer = config.coolingDelaySec;

  if (state.heat >= config.maxHeat) {
    state.heat = config.maxHeat;
    state.overheated = true;
    state.overheatTimer = config.overheatLockoutSec;
    return { fired: true, triggeredOverheat: true, heatRatio: 1 };
  }

  return {
    fired: true,
    triggeredOverheat: false,
    heatRatio: state.heat / config.maxHeat,
  };
}

/**
 * Nullshot heat interaction:
 * - Usable when NOT overheated; if fired at high heat (>= 65), Nullshot deals
 *   empowered thermal bonus (+25%) and vents 30 heat after firing instead of bricking,
 *   OR at low/normal heat adds controlled nullshotHeatCost (can trigger overheat at cap).
 * - If Cryo Vent Boon is active, extra cooling/venting applies.
 */
export function applyNullshotHeatInteraction(
  state: WeaponHeatState,
  config: AnomalyHeatConfig = VOID_REAPERS_HEAT_CONFIG,
  ventOnHighHeat = false
): { triggeredOverheat: boolean; thermalOvercharged: boolean; ventedAmount: number } {
  const highHeat = state.heat >= config.maxHeat * 0.65;
  if (ventOnHighHeat && highHeat) {
    const before = state.heat;
    state.heat = Math.max(0, state.heat - 32);
    state.coolingDelayTimer = config.coolingDelaySec * 0.5;
    return {
      triggeredOverheat: false,
      thermalOvercharged: true,
      ventedAmount: Math.round(before - state.heat),
    };
  }

  state.heat = Math.min(config.maxHeat, state.heat + config.nullshotHeatCost);
  state.coolingDelayTimer = config.coolingDelaySec;
  if (state.heat >= config.maxHeat) {
    state.overheated = true;
    state.overheatTimer = config.overheatLockoutSec;
    return { triggeredOverheat: true, thermalOvercharged: highHeat, ventedAmount: 0 };
  }
  return { triggeredOverheat: false, thermalOvercharged: highHeat, ventedAmount: 0 };
}

/**
 * Advances Anomaly Heat cooling and overheat recovery.
 */
export function stepWeaponHeat(
  state: WeaponHeatState,
  dt: number,
  config: AnomalyHeatConfig = VOID_REAPERS_HEAT_CONFIG,
  coolingRateMult = 1.0
): { recoveredFromOverheat: boolean } {
  let recoveredFromOverheat = false;
  if (state.overheated) {
    state.overheatTimer = Math.max(0, state.overheatTimer - dt);
    const progress =
      config.overheatLockoutSec > 0
        ? 1 - state.overheatTimer / config.overheatLockoutSec
        : 1;
    // Visually drain heat down smoothly across the overheat lockout window
    state.heat = Math.max(0, config.maxHeat * (1 - progress));
    if (state.overheatTimer <= 0) {
      state.overheated = false;
      state.heat = 0;
      state.coolingDelayTimer = 0;
      recoveredFromOverheat = true;
    }
    return { recoveredFromOverheat };
  }

  let coolDt = dt;
  if (state.coolingDelayTimer > 0) {
    if (coolDt <= state.coolingDelayTimer) {
      state.coolingDelayTimer -= coolDt;
      return { recoveredFromOverheat };
    }
    coolDt -= state.coolingDelayTimer;
    state.coolingDelayTimer = 0;
  }
  if (state.heat > 0 && coolDt > 0) {
    state.heat = Math.max(0, state.heat - config.coolingRatePerSec * coolingRateMult * coolDt);
  }

  return { recoveredFromOverheat };
}

// ============================================================================
// 2. SWEPT ANTI-TUNNELING PROJECTILE COLLISION
// ============================================================================

export interface SweptHitTarget {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  height?: number;
}

export interface SweptTargetHit {
  targetId: string;
  t: number;
  hitX: number;
  hitY: number;
  hitZ: number;
}

/**
 * Exact 2D segment-vs-circle intersection returning earliest parameter t in [0, 1]
 * or null if the swept segment does not intersect the inflated target cylinder.
 * Prevents high-velocity projectiles from ever tunneling through enemies.
 */
export function sweepSegmentCircle2D(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  cx: number,
  cz: number,
  combinedRadius: number
): number | null {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const fx = x0 - cx;
  const fz = z0 - cz;

  const r2 = combinedRadius * combinedRadius;
  const c = fx * fx + fz * fz - r2;
  // Already overlapping at start of frame
  if (c <= 0) return 0;

  const a = dx * dx + dz * dz;
  if (a < 1e-8) return null;

  const b = 2 * (fx * dx + fz * dz);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;

  const sqrtDisc = Math.sqrt(disc);
  const t1 = (-b - sqrtDisc) / (2 * a);
  if (t1 >= 0 && t1 <= 1) return t1;
  const t2 = (-b + sqrtDisc) / (2 * a);
  if (t2 >= 0 && t2 <= 1) return t2;
  return null;
}

/**
 * Evaluates a swept projectile step against an obstacle stop fraction `maxT` (in [0, 1])
 * and all candidate targets, returning hits sorted by earliest impact `t`.
 * Supports single-hit projectiles and piercing projectiles (Nullshot) with strict
 * per-projectile hit deduplication via `alreadyHitIds`.
 */
export function evaluateSweptProjectileStep(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  projectileRadius: number,
  targets: readonly SweptHitTarget[],
  piercing: boolean,
  alreadyHitIds: Set<string>,
  obstacleStopT = 1.0
): SweptTargetHit[] {
  const clampedMaxT = Math.max(0, Math.min(1, obstacleStopT));
  const hits: SweptTargetHit[] = [];

  for (const target of targets) {
    if (alreadyHitIds.has(target.id)) continue;
    const t = sweepSegmentCircle2D(
      x0,
      z0,
      x1,
      z1,
      target.x,
      target.z,
      target.radius + projectileRadius
    );
    if (t === null || t > clampedMaxT) continue;

    const hitY = y0 + (y1 - y0) * t;
    const targetMidY = target.y + (target.height ?? 1.8) * 0.58;
    const verticalHalf = (target.height ?? 1.8) * 0.68 + projectileRadius;
    if (Math.abs(hitY - targetMidY) > verticalHalf) continue;

    hits.push({
      targetId: target.id,
      t,
      hitX: x0 + (x1 - x0) * t,
      hitY,
      hitZ: z0 + (z1 - z0) * t,
    });
  }

  hits.sort((a, b) => a.t - b.t);

  if (!piercing && hits.length > 1) {
    const first = hits[0];
    alreadyHitIds.add(first.targetId);
    return [first];
  }

  for (const h of hits) {
    alreadyHitIds.add(h.targetId);
  }
  return hits;
}

// ============================================================================
// 3. RIFT SCYTHE — FRACTURE MARKS (ISOLATED FROM SPECTRAL MARKS)
// ============================================================================

export interface FractureMarkConfig {
  readonly maxStacks: number;
  readonly durationSec: number;
  readonly bonusDamagePerStack: number;
  readonly bonusPoisePerStack: number;
}

export const RIFT_SCYTHE_FRACTURE_CONFIG: FractureMarkConfig = Object.freeze({
  maxStacks: 3,
  durationSec: 5.0,
  bonusDamagePerStack: 18,
  bonusPoisePerStack: 14,
});

export interface FractureMarkEntry {
  stacks: number;
  remaining: number;
}

export type FractureMarkMap = Map<string, FractureMarkEntry>;

export function applyFractureMark(
  marks: FractureMarkMap,
  enemyId: string,
  stacksToAdd = 1,
  config: FractureMarkConfig = RIFT_SCYTHE_FRACTURE_CONFIG,
  extraDurationSec = 0,
  bonusMaxStacks = 0
): FractureMarkEntry {
  const cap = Math.max(1, config.maxStacks + bonusMaxStacks);
  const existing = marks.get(enemyId);
  const nextStacks = Math.min(cap, (existing?.stacks ?? 0) + Math.max(1, stacksToAdd));
  const entry: FractureMarkEntry = {
    stacks: nextStacks,
    remaining: config.durationSec + extraDurationSec,
  };
  marks.set(enemyId, entry);
  return entry;
}

export function getFractureMarkStacks(marks: FractureMarkMap, enemyId: string): number {
  return marks.get(enemyId)?.stacks ?? 0;
}

export function consumeFractureMarks(
  marks: FractureMarkMap,
  enemyId: string,
  config: FractureMarkConfig = RIFT_SCYTHE_FRACTURE_CONFIG
): { consumedStacks: number; bonusDamage: number; bonusPoise: number } {
  const existing = marks.get(enemyId);
  if (!existing || existing.stacks <= 0) {
    return { consumedStacks: 0, bonusDamage: 0, bonusPoise: 0 };
  }
  const stacks = existing.stacks;
  marks.delete(enemyId);
  return {
    consumedStacks: stacks,
    bonusDamage: stacks * config.bonusDamagePerStack,
    bonusPoise: stacks * config.bonusPoisePerStack,
  };
}

export function stepFractureMarks(marks: FractureMarkMap, dt: number): string[] {
  const expired: string[] = [];
  for (const [id, entry] of marks.entries()) {
    entry.remaining -= dt;
    if (entry.remaining <= 0) {
      marks.delete(id);
      expired.push(id);
    }
  }
  return expired;
}

export function clearEnemyFractureMark(marks: FractureMarkMap, enemyId: string): void {
  marks.delete(enemyId);
}

export function clearAllFractureMarks(marks: FractureMarkMap): void {
  marks.clear();
}

// ============================================================================
// 4. RIFT SCYTHE — EVENT HORIZON GRAVITY FIELD
// ============================================================================

export interface EventHorizonConfig {
  readonly durationSec: number;
  readonly radius: number;
  readonly cooldownSec: number;
  readonly tickIntervalSec: number;
  readonly tickDamage: number;
  readonly tickPoise: number;
  readonly pullSpeed: number;
  readonly maxDisplacementPerEnemy: number;
  readonly elitePullFactor: number;
  readonly bossPullFactor: number;
  readonly castRange: number;
}

export const EVENT_HORIZON_CONFIG: EventHorizonConfig = Object.freeze({
  durationSec: 2.0,
  radius: 3.5,
  cooldownSec: 7.0,
  tickIntervalSec: 0.5,
  tickDamage: 14,
  tickPoise: 10,
  pullSpeed: 4.8,
  maxDisplacementPerEnemy: 2.8,
  elitePullFactor: 0.4,
  bossPullFactor: 0,
  castRange: 6.5,
});

export interface EventHorizonFieldState {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  remaining: number;
  duration: number;
  tickTimer: number;
  tickInterval: number;
  tickDamage: number;
  tickPoise: number;
  pullSpeed: number;
  maxDisplacementPerEnemy: number;
  cumulativeDisplacementByEnemy: Map<string, number>;
  tickSeq: number;
}

export function createEventHorizonField(
  id: number,
  x: number,
  y: number,
  z: number,
  config: EventHorizonConfig = EVENT_HORIZON_CONFIG,
  radiusBonus = 0,
  durationBonus = 0
): EventHorizonFieldState {
  const duration = config.durationSec + durationBonus;
  return {
    id,
    x,
    y,
    z,
    radius: config.radius + radiusBonus,
    remaining: duration,
    duration,
    tickTimer: 0.12, // First pulse triggers shortly after placement for responsive feedback
    tickInterval: config.tickIntervalSec,
    tickDamage: config.tickDamage,
    tickPoise: config.tickPoise,
    pullSpeed: config.pullSpeed,
    maxDisplacementPerEnemy: config.maxDisplacementPerEnemy,
    cumulativeDisplacementByEnemy: new Map(),
    tickSeq: 0,
  };
}

export function getEventHorizonPullSusceptibility(
  variant: EnemyVariant,
  config: EventHorizonConfig = EVENT_HORIZON_CONFIG
): number {
  if (
    variant === 'fractured_boss' ||
    variant === 'exemplar' ||
    variant === 'architect' ||
    variant === 'devourer'
  ) {
    return config.bossPullFactor;
  }
  if (variant === 'warden' || variant === 'bulwark' || variant === 'fractured') {
    return config.elitePullFactor;
  }
  return 1.0;
}

export interface EventHorizonPullResult {
  dx: number;
  dz: number;
  distancePulled: number;
}

/**
 * Computes bounded, displacement-capped inward pull delta for a single enemy inside an Event Horizon field.
 * The caller MUST pass the returned `(dx, dz)` through `resolveHorizontalMovement` so enemies can NEVER
 * be pulled through walls, pillars, or off walkable ground.
 */
export function computeEventHorizonPullDelta(
  field: EventHorizonFieldState,
  enemyId: string,
  variant: EnemyVariant,
  ex: number,
  ez: number,
  dt: number,
  config: EventHorizonConfig = EVENT_HORIZON_CONFIG
): EventHorizonPullResult {
  const susceptibility = getEventHorizonPullSusceptibility(variant, config);
  if (susceptibility <= 0) {
    return { dx: 0, dz: 0, distancePulled: 0 };
  }

  const dxToCenter = field.x - ex;
  const dzToCenter = field.z - ez;
  const dist = Math.hypot(dxToCenter, dzToCenter);
  if (dist > field.radius || dist < 0.65) {
    return { dx: 0, dz: 0, distancePulled: 0 };
  }

  const alreadyPulled = field.cumulativeDisplacementByEnemy.get(enemyId) ?? 0;
  const remainingCap = Math.max(0, field.maxDisplacementPerEnemy - alreadyPulled);
  if (remainingCap <= 0.001) {
    return { dx: 0, dz: 0, distancePulled: 0 };
  }

  const rawStep = field.pullSpeed * susceptibility * dt;
  const clampedStep = Math.min(rawStep, remainingCap, Math.max(0, dist - 0.65));
  const nx = dxToCenter / dist;
  const nz = dzToCenter / dist;
  field.cumulativeDisplacementByEnemy.set(enemyId, alreadyPulled + clampedStep);

  return {
    dx: nx * clampedStep,
    dz: nz * clampedStep,
    distancePulled: clampedStep,
  };
}

export function stepEventHorizonField(
  field: EventHorizonFieldState,
  dt: number
): { expired: boolean; shouldDamageTick: boolean } {
  field.remaining -= dt;
  if (field.remaining <= 0) {
    field.remaining = 0;
    return { expired: true, shouldDamageTick: false };
  }

  field.tickTimer -= dt;
  if (field.tickTimer <= 0) {
    field.tickTimer += field.tickInterval;
    field.tickSeq += 1;
    return { expired: false, shouldDamageTick: true };
  }

  return { expired: false, shouldDamageTick: false };
}
