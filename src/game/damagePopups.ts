import type { ScreenDamagePopup } from './types';

export type DamagePopupKind = ScreenDamagePopup['kind'];

export interface DamagePopupEntity {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  amount: number;
  age: number;
  maxAge: number;
  kind: DamagePopupKind;
  label?: string;
  isLethal: boolean;
  tiltSign: number;
}

export interface DamagePopupVisual {
  opacity: number;
  scale: number;
  tiltDeg: number;
}

export interface PopupHitSource {
  kind:
    | 'dagger'
    | 'phase_blade'
    | 'void_bow'
    | 'resonance_staff'
    | 'greatsword'
    | 'special_fan'
    | 'rupture'
    | 'void_reaper'
    | 'nullshot'
    | 'crossfire'
    | 'rift_scythe'
    | 'fracture_consume'
    | 'event_horizon'
    | 'entropy_dot'
    | 'blink'
    | 'mage_bolt'
    | 'nova'
    | 'hades_cast'
    | 'hades_call'
    | 'generic';
  step?: 1 | 2 | 3;
}

/**
 * Classifies an enemy hit into its floating damage popup tier and concise action tag.
 */
export function classifyDamagePopup(
  source: PopupHitSource,
  markConsumed: boolean,
  isLethal: boolean
): { kind: DamagePopupKind; label?: string } {
  if (source.kind === 'fracture_consume') {
    return { kind: 'mark', label: isLethal ? 'SHATTER · KILL' : 'SHATTER' };
  }
  if (markConsumed) {
    return { kind: 'mark', label: isLethal ? 'DETONATE · KILL' : 'DETONATE' };
  }
  if (source.kind === 'blink') {
    return { kind: 'finisher', label: isLethal ? 'BLINK · KILL' : 'BLINK' };
  }
  if (source.kind === 'rupture') {
    return { kind: 'mark', label: isLethal ? 'RUPTURE · KILL' : 'RUPTURE' };
  }
  if (source.kind === 'nullshot') {
    return { kind: 'mark', label: isLethal ? 'NULLSHOT · KILL' : 'NULLSHOT' };
  }
  if (source.kind === 'event_horizon') {
    return { kind: 'fan', label: isLethal ? 'HORIZON · KILL' : 'HORIZON' };
  }
  if (source.kind === 'crossfire') {
    return { kind: 'fan', label: isLethal ? 'CROSSFIRE · KILL' : undefined };
  }
  if (source.kind === 'phase_blade' && source.step === 3) {
    return { kind: 'finisher', label: isLethal ? 'JUDGMENT · KILL' : 'JUDGMENT' };
  }
  if (source.kind === 'resonance_staff' && source.step === 3) {
    return { kind: 'finisher', label: isLethal ? 'NOVA · KILL' : 'RESONANCE' };
  }
  if (source.kind === 'rift_scythe' && source.step === 3) {
    return { kind: 'finisher', label: isLethal ? 'REAP · KILL' : 'RIFT REAP' };
  }
  if (source.kind === 'greatsword' && source.step === 3) {
    return { kind: 'finisher', label: isLethal ? 'EXECUTION · KILL' : 'EXECUTION' };
  }
  if (source.kind === 'dagger' && source.step === 3) {
    return { kind: 'finisher', label: isLethal ? 'FINISHER · KILL' : 'FINISHER' };
  }
  if (source.kind === 'hades_call') {
    return { kind: 'mark', label: isLethal ? 'CALL · KILL' : 'CALL!' };
  }
  if (source.kind === 'hades_cast') {
    return { kind: 'finisher', label: isLethal ? 'CAST · KILL' : 'CAST!' };
  }
  if (source.kind === 'nova') {
    return { kind: 'finisher', label: isLethal ? 'NOVA · KILL' : 'NOVA' };
  }
  if (source.kind === 'special_fan' || source.kind === 'entropy_dot') {
    return { kind: 'fan', label: isLethal ? 'KILL' : undefined };
  }
  return { kind: 'normal', label: isLethal ? 'KILL' : undefined };
}

/**
 * Deterministic 6-slot fan pattern so rapid consecutive hits on the same target
 * cascade cleanly in a readable arc instead of stacking on identical screen pixels.
 */
const FAN_OFFSETS: ReadonlyArray<{ side: number; up: number; depth: number; tilt: number }> = [
  { side: 0.22, up: 0.0, depth: 0.08, tilt: 1 },
  { side: -0.34, up: 0.16, depth: -0.06, tilt: -1 },
  { side: 0.44, up: 0.28, depth: 0.04, tilt: 1 },
  { side: -0.18, up: 0.36, depth: 0.1, tilt: -1 },
  { side: 0.36, up: 0.12, depth: -0.1, tilt: 1 },
  { side: -0.42, up: 0.24, depth: 0.06, tilt: -1 },
];

export interface SpawnDamagePopupParams {
  id: number;
  x: number;
  y: number;
  z: number;
  amount: number;
  kind: DamagePopupKind;
  label?: string;
  isLethal?: boolean;
  /** Normalized knockback/impact direction in XZ (optional) */
  dirX?: number;
  dirZ?: number;
}

export function createDamagePopupEntity(params: SpawnDamagePopupParams): DamagePopupEntity {
  const slot = FAN_OFFSETS[Math.abs(params.id) % FAN_OFFSETS.length];
  const dirLen = Math.hypot(params.dirX ?? 0, params.dirZ ?? 0);
  const nx = dirLen > 0.001 ? (params.dirX ?? 0) / dirLen : 0;
  const nz = dirLen > 0.001 ? (params.dirZ ?? 0) / dirLen : 1;
  // Perpendicular lateral axis relative to strike direction
  const perpX = -nz;
  const perpZ = nx;

  const isHeavy = params.kind === 'mark' || params.kind === 'finisher' || !!params.isLethal;
  const isStatus = params.kind === 'stagger';
  const maxAge =
    params.kind === 'mark'
      ? 1.08
      : params.kind === 'stagger'
      ? 1.0
      : params.kind === 'finisher' || params.isLethal
      ? 0.94
      : 0.78;

  const lateralSpeed = isStatus
    ? -slot.tilt * 0.55
    : (isHeavy ? 1.25 : 0.95) * slot.side * 2.25;
  const pushSpeed = isStatus ? 0.15 : isHeavy ? 0.75 : 0.45;
  const vy = isStatus ? 3.65 : isHeavy ? 3.25 : 2.65;
  const lateralOffsetScale = isStatus ? 0.35 : 0.95;

  return {
    id: params.id,
    x: params.x + perpX * slot.side * lateralOffsetScale + nx * slot.depth * 0.35,
    y: params.y + (isStatus ? 0.45 + slot.up * 0.25 : slot.up * 0.65),
    z: params.z + perpZ * slot.side * lateralOffsetScale + nz * slot.depth * 0.35,
    vx: perpX * lateralSpeed + nx * pushSpeed,
    vy,
    vz: perpZ * lateralSpeed + nz * pushSpeed,
    amount: Math.max(0, Math.round(params.amount)),
    age: 0,
    maxAge,
    kind: params.kind,
    label: params.label,
    isLethal: !!params.isLethal,
    tiltSign: isStatus ? 0 : slot.tilt,
  };
}

/**
 * Advances a floating damage popup with snappy upward launch and smooth exponential drag.
 * Returns `false` once the popup has expired and should be removed.
 */
export function stepDamagePopup(pop: DamagePopupEntity, dt: number): boolean {
  const safeDt = Math.max(0, dt);
  pop.age += safeDt;
  if (pop.age >= pop.maxAge) {
    return false;
  }

  pop.x += pop.vx * safeDt;
  pop.y += pop.vy * safeDt;
  pop.z += pop.vz * safeDt;

  // Exponential drag settles rapid launch into a crisp readable float
  const horizDrag = Math.exp(-5.4 * safeDt);
  pop.vx *= horizDrag;
  pop.vz *= horizDrag;

  // Vertical speed eases down toward a gentle lingering ascent (~0.32 m/s)
  const targetVy = 0.32;
  const vertBlend = 1 - Math.exp(-4.6 * safeDt);
  pop.vy = pop.vy + (targetVy - pop.vy) * vertBlend;

  return true;
}

/**
 * Evaluates kinetic impact punch scale, opacity fade curve, and subtle tilt angle
 * for screen-space GameHud rendering.
 */
export function evaluateDamagePopupVisual(pop: DamagePopupEntity): DamagePopupVisual {
  const lifePct = Math.max(0, Math.min(1, pop.maxAge > 0 ? pop.age / pop.maxAge : 1));
  const isHeavy = pop.kind === 'mark' || pop.kind === 'finisher' || pop.isLethal;
  const peakScale = pop.kind === 'mark' ? 1.56 : isHeavy ? 1.44 : pop.kind === 'fan' ? 1.32 : 1.24;

  let scale: number;
  if (lifePct < 0.07) {
    // Crisp 0 -> peak punch on impact frame
    const t = lifePct / 0.07;
    scale = 0.85 + (peakScale - 0.85) * t;
  } else if (lifePct < 0.24) {
    // Smooth settle from punch peak to 1.0 reading scale
    const t = (lifePct - 0.07) / 0.17;
    const easeOut = 1 - Math.pow(1 - t, 3);
    scale = peakScale - (peakScale - 1.0) * easeOut;
  } else if (lifePct > 0.72) {
    // Slight graceful shrink on exit fade
    const t = (lifePct - 0.72) / 0.28;
    scale = 1.0 - t * 0.12;
  } else {
    scale = 1.0;
  }

  const opacity = lifePct < 0.68 ? 1 : Math.max(0, 1 - (lifePct - 0.68) / 0.32);

  // Kinetic tilt kicks slightly on heavy impacts and straightens smoothly
  const maxTilt = pop.kind === 'mark' ? 5.5 : isHeavy ? 4.2 : pop.kind === 'fan' ? 2.5 : 1.5;
  const tiltDecay = Math.max(0, 1 - lifePct * 1.45);
  const tiltDeg = Number((pop.tiltSign * maxTilt * tiltDecay).toFixed(2));

  return {
    opacity: Number(opacity.toFixed(3)),
    scale: Number(scale.toFixed(3)),
    tiltDeg,
  };
}
