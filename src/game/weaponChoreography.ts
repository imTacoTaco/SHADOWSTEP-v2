import type { WeaponId } from './types';

export type ChoreographyId =
  | 'sd_hit1'
  | 'sd_hit2'
  | 'sd_hit3'
  | 'sd_dash'
  | 'pb_hit1'
  | 'pb_hit2'
  | 'pb_hit3'
  | 'pb_dash'
  | 'vb_shot1'
  | 'vb_shot2'
  | 'vb_shot3'
  | 'vb_dash'
  | 'st_hit1'
  | 'st_hit2'
  | 'st_hit3'
  | 'st_dash'
  | 'gb_hit1'
  | 'gb_hit2'
  | 'gb_hit3'
  | 'gb_dash'
  | 'vr_shot1'
  | 'vr_shot2'
  | 'vr_shot3'
  | 'vr_dash'
  | 'rs_hit1'
  | 'rs_hit2'
  | 'rs_hit3'
  | 'rs_dash'
  | 'hades_cast'
  | 'hades_call_partial'
  | 'hades_call_greater'
  | 'blink_combo_1'
  | 'blink_combo_2'
  | 'blink_combo_3'
  | 'pb_judgement_flash'
  | 'vb_starfall'
  | 'st_aegis_nova'
  | 'gb_titan_leap'
  | 'vr_bullet_storm'
  | 'rs_soul_reap';

export type Vec3Tuple = readonly [number, number, number];

export interface ChoreographyPose {
  /** Whole-character Y spin overlay in radians (e.g. 360° tornado/backhand spin). */
  readonly rootSpinY: number;
  /** Whole-character vertical hop/leap offset in meters. */
  readonly rootHopY: number;
  /** Whole-character forward/backward pitch lean in radians. */
  readonly rootLeanX: number;
  /** Whole-character side bank/tilt roll in radians. */
  readonly rootLeanZ: number;
  /** Upper spine yaw/pitch/roll delta in radians. */
  readonly torsoDelta: Vec3Tuple;
  /** Right upper arm Euler delta in radians. */
  readonly rightArmDelta: Vec3Tuple;
  /** Left upper arm Euler delta in radians. */
  readonly leftArmDelta: Vec3Tuple;
  /** Right forearm Euler delta in radians. */
  readonly rightForearmDelta: Vec3Tuple;
  /** Left forearm Euler delta in radians. */
  readonly leftForearmDelta: Vec3Tuple;
  /** Expressive anime squash & stretch scale multiplier. */
  readonly squashScale: Vec3Tuple;
}

export type HitVfxShape =
  | 'diagonal_crescent'
  | 'double_helix_vortex'
  | 'x_scissor_cleave'
  | 'piercing_lance'
  | 'horizon_cleave'
  | 'rising_uppercut'
  | 'overhead_fissure'
  | 'gun_star_snap'
  | 'gun_spiral_snap'
  | 'gun_twin_nova'
  | 'gun_halo_spin'
  | 'chain_whip'
  | 'tornado_ring'
  | 'shatter_rend';

export interface HitVfxSignature {
  readonly id: ChoreographyId;
  readonly shape: HitVfxShape;
  readonly label: string;
  readonly deepHex: number;
  readonly midHex: number;
  readonly edgeHex: number;
  readonly accentHex: number;
  readonly radiusMult: number;
  readonly widthMult: number;
  readonly arcSpanRad: number;
  readonly tiltX: number;
  readonly tiltZ: number;
  readonly reverseSweep: boolean;
  readonly spawnDoubleArc: boolean;
  readonly spawnCrossArc: boolean;
  readonly spawnGroundRing: boolean;
  readonly spawnMachCone: boolean;
  readonly shardCount: number;
  readonly shakeMult: number;
  readonly audioPitchOffset: number;
}

export const NEUTRAL_CHOREOGRAPHY_POSE: ChoreographyPose = Object.freeze({
  rootSpinY: 0,
  rootHopY: 0,
  rootLeanX: 0,
  rootLeanZ: 0,
  torsoDelta: [0, 0, 0] as const,
  rightArmDelta: [0, 0, 0] as const,
  leftArmDelta: [0, 0, 0] as const,
  rightForearmDelta: [0, 0, 0] as const,
  leftForearmDelta: [0, 0, 0] as const,
  squashScale: [1, 1, 1] as const,
});

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Smooth bell envelope: 0 at t=0, peaks at 1 around peakT, eases back to 0 at t=1. */
function bell(t: number, peakT = 0.42): number {
  const c = clamp01(t);
  if (c <= 0 || c >= 1) return 0;
  if (c < peakT) {
    const u = c / Math.max(0.001, peakT);
    return u * u * (3 - 2 * u);
  }
  const u = (c - peakT) / Math.max(0.001, 1 - peakT);
  return 1 - u * u * (3 - 2 * u);
}

/** Snappy strike sweep curve: pulls back (-windup) before snapping sharply forward (+1) then settling to 0. */
function snapSweep(t: number, windupEnd = 0.24, hitPeak = 0.52): number {
  const c = clamp01(t);
  if (c < windupEnd) {
    const u = c / windupEnd;
    return -Math.sin(u * Math.PI * 0.5);
  }
  if (c < hitPeak) {
    const u = (c - windupEnd) / Math.max(0.001, hitPeak - windupEnd);
    const easeOut = 1 - Math.pow(1 - u, 3);
    return -1 + easeOut * 2.0;
  }
  const u = (c - hitPeak) / Math.max(0.001, 1 - hitPeak);
  const easeInOut = u * u * (3 - 2 * u);
  return 1 - easeInOut;
}

/** Full 360° or 180° spin curve that eases cleanly into full rotation and locks on follow-through. */
function spinCurve(t: number, totalRad: number, startT = 0.14, endT = 0.78): number {
  const c = clamp01(t);
  if (c <= startT) return 0;
  if (c >= endT) {
    // Smoothly stay aligned with 2π multiple (mod 2π = 0) or settle gently
    const rem = (c - endT) / Math.max(0.001, 1 - endT);
    const isFullTurn = Math.abs(Math.abs(totalRad) - Math.PI * 2) < 0.05;
    return isFullTurn ? totalRad : totalRad * (1 - rem * rem);
  }
  const u = (c - startT) / Math.max(0.001, endT - startT);
  const eased = 1 - Math.pow(1 - u, 2.6);
  return totalRad * eased;
}

/**
 * Resolves the canonical ChoreographyId for any weapon's primary hit or Dash-Strike.
 */
export function resolveWeaponChoreographyId(
  weaponId: WeaponId,
  step: 1 | 2 | 3,
  isDashStrike: boolean
): ChoreographyId {
  if (weaponId === 'phase_blade') {
    if (isDashStrike) return 'pb_dash';
    return step === 1 ? 'pb_hit1' : step === 2 ? 'pb_hit2' : 'pb_hit3';
  }
  if (weaponId === 'void_bow') {
    if (isDashStrike) return 'vb_dash';
    return step === 1 ? 'vb_shot1' : step === 2 ? 'vb_shot2' : 'vb_shot3';
  }
  if (weaponId === 'resonance_staff') {
    if (isDashStrike) return 'st_dash';
    return step === 1 ? 'st_hit1' : step === 2 ? 'st_hit2' : 'st_hit3';
  }
  if (weaponId === 'gravebreaker') {
    if (isDashStrike) return 'gb_dash';
    return step === 1 ? 'gb_hit1' : step === 2 ? 'gb_hit2' : 'gb_hit3';
  }
  if (weaponId === 'void_reapers') {
    if (isDashStrike) return 'vr_dash';
    return step === 1 ? 'vr_shot1' : step === 2 ? 'vr_shot2' : 'vr_shot3';
  }
  if (weaponId === 'rift_scythe') {
    if (isDashStrike) return 'rs_dash';
    return step === 1 ? 'rs_hit1' : step === 2 ? 'rs_hit2' : 'rs_hit3';
  }
  if (isDashStrike) return 'sd_dash';
  return step === 1 ? 'sd_hit1' : step === 2 ? 'sd_hit2' : 'sd_hit3';
}

/**
 * Evaluates a rich, mathematically distinct skeletal choreography pose at normalized clip progress `t ∈ [0..1]`.
 * Every combo step (1, 2, 3, Dash-Strike) and every skill has an unmistakable silhouette & dynamic body motion.
 */
export function evaluateChoreographyPose(id: ChoreographyId, rawT: number): ChoreographyPose {
  const t = clamp01(rawT);
  if (t <= 0.001 || t >= 0.999) {
    return NEUTRAL_CHOREOGRAPHY_POSE;
  }

  switch (id) {
    // === SPECTRAL DAGGERS ===
    case 'sd_hit1': {
      // Sharp low diagonal upward-left right-hand forehand rip
      const s = snapSweep(t, 0.22, 0.48);
      const b = bell(t, 0.45);
      return {
        rootSpinY: s * 0.42,
        rootHopY: 0,
        rootLeanX: b * 0.24,
        rootLeanZ: -b * 0.16,
        torsoDelta: [b * 0.16, s * 0.72, -b * 0.14],
        rightArmDelta: [-0.45 - s * 0.85, s * 0.95, 0.25 + b * 0.45],
        leftArmDelta: [0.35 * b, -0.45 * b, -0.35 * b],
        rightForearmDelta: [-0.35 * b, 0.2 * s, 0.3 * b],
        leftForearmDelta: [0.25 * b, 0, -0.2 * b],
        squashScale: [1 + b * 0.05, 1 - b * 0.05, 1 + b * 0.06],
      };
    }

    case 'sd_hit2': {
      // Full 360° acrobatic spinning reverse backhand cross-rip!
      const spin = spinCurve(t, Math.PI * 2, 0.12, 0.78);
      const b = bell(t, 0.46);
      const s = snapSweep(t, 0.18, 0.54);
      return {
        rootSpinY: spin,
        rootHopY: bell(t, 0.42) * 0.22,
        rootLeanX: b * 0.28,
        rootLeanZ: b * 0.26,
        torsoDelta: [b * 0.12, -s * 0.85, b * 0.22],
        rightArmDelta: [-0.32 * b, -0.9 * b, 1.05 * b],
        leftArmDelta: [-0.55 - s * 0.75, -s * 1.05, -0.95 * b],
        rightForearmDelta: [-0.25 * b, 0.35 * b, 0.4 * b],
        leftForearmDelta: [-0.4 * b, -0.35 * b, -0.45 * b],
        squashScale: [1 + b * 0.09, 1 - b * 0.07, 1 + b * 0.09],
      };
    }

    case 'sd_hit3': {
      // Airborne Twin X-Scissor Execution Leap -> crashing downward twin-blade slam!
      const hop = Math.sin(clamp01(t / 0.76) * Math.PI) * (t < 0.76 ? 0.62 : 0);
      const slam = snapSweep(t, 0.34, 0.62);
      const b = bell(t, 0.56);
      const stretch = t < 0.44 ? bell(t / 0.44, 0.5) * 0.11 : -bell((t - 0.44) / 0.56, 0.3) * 0.1;
      return {
        rootSpinY: 0,
        rootHopY: hop,
        rootLeanX: slam * 0.44,
        rootLeanZ: 0,
        torsoDelta: [slam * 0.52, 0, 0],
        // Both arms soar high overhead during leap (-slam), then rip down & outward in an X-cleave (+slam)
        rightArmDelta: [-0.85 + slam * 1.35, -0.55 + slam * 1.1, 0.68 - slam * 0.3],
        leftArmDelta: [-0.85 + slam * 1.35, 0.55 - slam * 1.1, -0.68 + slam * 0.3],
        rightForearmDelta: [-0.55 * b, 0.4 * slam, 0.35 * b],
        leftForearmDelta: [-0.55 * b, -0.4 * slam, -0.35 * b],
        squashScale: [1 - stretch * 0.6, 1 + stretch, 1 - stretch * 0.6],
      };
    }

    case 'sd_dash': {
      // Low crouched dual-blade Slipstream Piercing Thrust straight forward!
      const b = bell(t, 0.34);
      const thrust = snapSweep(t, 0.12, 0.38);
      return {
        rootSpinY: 0,
        rootHopY: -b * 0.14,
        rootLeanX: b * 0.48,
        rootLeanZ: 0,
        torsoDelta: [b * 0.36, 0.22 * b, 0],
        rightArmDelta: [-1.25 * Math.max(0, thrust), 0.18 * b, -0.25 * b],
        leftArmDelta: [-1.15 * Math.max(0, thrust), -0.18 * b, 0.25 * b],
        rightForearmDelta: [0.15 * b, 0, 0.1 * b],
        leftForearmDelta: [0.15 * b, 0, -0.1 * b],
        squashScale: [1 - b * 0.08, 1 - b * 0.08, 1 + b * 0.18],
      };
    }

    // === PHASE BLADE (PLASMA KATANA — IAIDO) ===
    case 'pb_hit1': {
      // Lightning Iaido horizontal draw-cut across body!
      const s = snapSweep(t, 0.2, 0.46);
      const b = bell(t, 0.44);
      return {
        rootSpinY: s * 0.64,
        rootHopY: -b * 0.06,
        rootLeanX: b * 0.3,
        rootLeanZ: -s * 0.18,
        torsoDelta: [b * 0.2, s * 0.92, -b * 0.14],
        rightArmDelta: [-0.38 - s * 0.95, s * 1.15, 0.42 * b],
        leftArmDelta: [0.3 * b, -0.52 * b, -0.4 * b],
        rightForearmDelta: [-0.28 * b, 0.28 * s, 0.22 * b],
        leftForearmDelta: [0.22 * b, 0, -0.18 * b],
        squashScale: [1 + b * 0.06, 1 - b * 0.06, 1 + b * 0.09],
      };
    }

    case 'pb_hit2': {
      // Crisp 360° Rising Violet Crescent Spin!
      const spin = spinCurve(t, -Math.PI * 2, 0.1, 0.78);
      const s = snapSweep(t, 0.2, 0.52);
      const b = bell(t, 0.48);
      return {
        rootSpinY: spin,
        rootHopY: bell(t, 0.46) * 0.26,
        rootLeanX: -s * 0.22,
        rootLeanZ: b * 0.24,
        torsoDelta: [-s * 0.24, -s * 0.86, b * 0.18],
        rightArmDelta: [-0.72 - s * 1.05, -s * 0.85, 0.72 * b],
        leftArmDelta: [0.25 * b, 0.45 * b, -0.65 * b],
        rightForearmDelta: [-0.35 * b, -0.22 * s, 0.25 * b],
        leftForearmDelta: [0.18 * b, 0, -0.22 * b],
        squashScale: [1 + b * 0.08, 1 - b * 0.05, 1 + b * 0.08],
      };
    }

    case 'pb_hit3': {
      // Airborne Phase Judgment Downward Katana Rend!
      const hop = Math.sin(clamp01(t / 0.72) * Math.PI) * (t < 0.72 ? 0.66 : 0);
      const slam = snapSweep(t, 0.34, 0.6);
      const b = bell(t, 0.54);
      return {
        rootSpinY: 0,
        rootHopY: hop,
        rootLeanX: slam * 0.52,
        rootLeanZ: 0,
        torsoDelta: [slam * 0.58, -slam * 0.22, 0],
        rightArmDelta: [-1.15 + slam * 1.65, -0.2 + slam * 0.65, 0.45 * (1 - slam)],
        leftArmDelta: [-0.85 + slam * 1.1, 0.38 - slam * 0.4, -0.35 * b],
        rightForearmDelta: [-0.46 * b, 0.2 * slam, 0.2 * b],
        leftForearmDelta: [-0.34 * b, -0.16 * slam, -0.2 * b],
        squashScale: [1 + b * 0.09, 1 - b * 0.08 + (hop > 0.2 ? 0.08 : 0), 1 + b * 0.09],
      };
    }

    case 'pb_dash': {
      // Blistering Horizontal Iaido Blink-Thrust!
      const b = bell(t, 0.32);
      const thrust = snapSweep(t, 0.1, 0.36);
      return {
        rootSpinY: -b * 0.48,
        rootHopY: -b * 0.16,
        rootLeanX: b * 0.52,
        rootLeanZ: -b * 0.22,
        torsoDelta: [b * 0.38, -0.52 * b, -0.15 * b],
        rightArmDelta: [-1.32 * Math.max(0, thrust), 0.25 * b, 0.22 * b],
        leftArmDelta: [0.42 * b, -0.58 * b, -0.52 * b],
        rightForearmDelta: [0.12 * b, 0.15 * b, 0],
        leftForearmDelta: [0.22 * b, 0, -0.18 * b],
        squashScale: [1 - b * 0.09, 1 - b * 0.08, 1 + b * 0.2],
      };
    }

    // === VOID BOW (RECURVE ENERGY BOW) ===
    case 'vb_shot1': {
      // Crisp side-stance archer draw & release!
      const b = bell(t, 0.28);
      return {
        rootSpinY: 0.42 * b,
        rootHopY: 0,
        rootLeanX: -0.08 * b,
        rootLeanZ: 0.08 * b,
        torsoDelta: [-0.06 * b, 0.56 * b, 0.05 * b],
        leftArmDelta: [-1.38 * b, 0.32 * b, -0.14 * b],
        rightArmDelta: [-0.92 * b, -0.88 * b, 0.65 * b],
        leftForearmDelta: [-0.1 * b, 0, 0],
        rightForearmDelta: [-0.88 * b, -0.45 * b, 0.25 * b],
        squashScale: [1 + b * 0.04, 1 - b * 0.03, 1],
      };
    }

    case 'vb_shot2': {
      // Athletic leaning snap-loose with opposite shoulder snap
      const b = bell(t, 0.26);
      return {
        rootSpinY: 0.5 * b,
        rootHopY: 0.05 * b,
        rootLeanX: -0.12 * b,
        rootLeanZ: -0.14 * b,
        torsoDelta: [-0.08 * b, 0.64 * b, -0.1 * b],
        leftArmDelta: [-1.42 * b, 0.36 * b, -0.22 * b],
        rightArmDelta: [-0.96 * b, -0.95 * b, 0.72 * b],
        leftForearmDelta: [-0.12 * b, 0, 0],
        rightForearmDelta: [-0.95 * b, -0.5 * b, 0.28 * b],
        squashScale: [1 + b * 0.05, 1 - b * 0.04, 1],
      };
    }

    case 'vb_shot3': {
      // Piercing Power-Shot — heroic recoil hop & full bow extension!
      const b = bell(t, 0.32);
      return {
        rootSpinY: 0.58 * b,
        rootHopY: 0.16 * b,
        rootLeanX: -0.24 * b,
        rootLeanZ: 0.12 * b,
        torsoDelta: [-0.18 * b, 0.72 * b, 0.08 * b],
        leftArmDelta: [-1.52 * b, 0.42 * b, -0.18 * b],
        rightArmDelta: [-1.05 * b, -1.08 * b, 0.85 * b],
        leftForearmDelta: [-0.08 * b, 0, 0],
        rightForearmDelta: [-1.05 * b, -0.62 * b, 0.32 * b],
        squashScale: [1 + b * 0.08, 1 - b * 0.06, 1 + b * 0.06],
      };
    }

    case 'vb_dash': {
      // Acrobatic 360° Aerial Dash Snap-Shot!
      const spin = spinCurve(t, Math.PI * 2, 0.08, 0.82);
      const b = bell(t, 0.44);
      return {
        rootSpinY: spin,
        rootHopY: b * 0.28,
        rootLeanX: b * 0.16,
        rootLeanZ: b * 0.24,
        torsoDelta: [b * 0.1, 0.42 * b, b * 0.16],
        leftArmDelta: [-1.32 * b, 0.35 * b, -0.35 * b],
        rightArmDelta: [-0.88 * b, -0.78 * b, 0.75 * b],
        leftForearmDelta: [-0.12 * b, 0, 0],
        rightForearmDelta: [-0.72 * b, -0.4 * b, 0.2 * b],
        squashScale: [1 + b * 0.06, 1 - b * 0.04, 1 + b * 0.08],
      };
    }

    // === RESONANCE STAFF (VOID ARCHMAGE SPELLCASTER — NEVER MELEE BONKS!) ===
    case 'st_hit1': {
      // Arcane Bolt: Right hand aims catalyst forward while left hand weaves an amethyst sigil
      const cast = snapSweep(t, 0.16, 0.44);
      const b = bell(t, 0.36);
      return {
        rootSpinY: -b * 0.22,
        rootHopY: 0.14 + b * 0.12,
        rootLeanX: -b * 0.08 + cast * 0.12,
        rootLeanZ: -b * 0.06,
        torsoDelta: [b * 0.06, -0.26 * b, -b * 0.05],
        rightArmDelta: [-0.95 * b - cast * 0.28, 0.16 * b, -0.18 * b],
        leftArmDelta: [-0.72 * b, -0.34 * b, 0.42 * b],
        rightForearmDelta: [-0.14 * b, 0.1 * b, 0.0],
        leftForearmDelta: [-0.36 * b, -0.22 * b, 0.18 * b],
        squashScale: [1 - b * 0.03, 1 + b * 0.05, 1 + b * 0.04],
      };
    }

    case 'st_hit2': {
      // Twin Star-Shards: Graceful floating dual-hand spell-weave flick releasing twin homing shards
      const s = snapSweep(t, 0.18, 0.48);
      const b = bell(t, 0.42);
      return {
        rootSpinY: s * 0.36,
        rootHopY: 0.18 + b * 0.18,
        rootLeanX: -b * 0.12,
        rootLeanZ: b * 0.14,
        torsoDelta: [-b * 0.08, s * 0.42, b * 0.1],
        rightArmDelta: [-1.08 * b, 0.46 * b, -0.52 * b],
        leftArmDelta: [-1.14 * b, -0.48 * b, 0.56 * b],
        rightForearmDelta: [-0.18 * b, 0.24 * s, -0.14 * b],
        leftForearmDelta: [-0.18 * b, -0.24 * s, 0.14 * b],
        squashScale: [1 + b * 0.04, 1 + b * 0.06, 1 - b * 0.03],
      };
    }

    case 'st_hit3': {
      // Void Comet: Levitates aloft raising staff skyward, then hurls an explosive amethyst comet forward!
      const rise = Math.sin(clamp01(t / 0.78) * Math.PI) * (t < 0.78 ? 0.44 : 0);
      const unleash = snapSweep(t, 0.34, 0.62);
      const b = bell(t, 0.5);
      return {
        rootSpinY: (1 - unleash) * -0.18,
        rootHopY: 0.16 + rise,
        rootLeanX: -0.18 * (1 - unleash) + unleash * 0.24,
        rootLeanZ: 0,
        torsoDelta: [-0.22 * (1 - unleash) + unleash * 0.28, 0, 0],
        rightArmDelta: [-1.45 + unleash * 0.55, 0.14 * b, -0.22 * (1 - unleash)],
        leftArmDelta: [-1.38 + unleash * 0.52, -0.26 * b, 0.34 * (1 - unleash)],
        rightForearmDelta: [-0.2 * b, 0.12 * unleash, 0],
        leftForearmDelta: [-0.22 * b, -0.12 * unleash, 0],
        squashScale: [1 - b * 0.04, 1 + b * 0.09, 1 + b * 0.06],
      };
    }

    case 'st_dash': {
      // Blink Cast: Agile floating arcane scatter volley mid-dash
      const b = bell(t, 0.32);
      const flick = snapSweep(t, 0.1, 0.38);
      return {
        rootSpinY: -b * 0.34,
        rootHopY: 0.18 + b * 0.16,
        rootLeanX: -b * 0.14,
        rootLeanZ: -b * 0.12,
        torsoDelta: [b * 0.1, -0.34 * b, -0.1 * b],
        rightArmDelta: [-1.18 * Math.max(0.15, flick), 0.22 * b, -0.28 * b],
        leftArmDelta: [-1.05 * Math.max(0.15, flick), -0.32 * b, 0.42 * b],
        rightForearmDelta: [-0.12 * b, 0.14 * b, 0],
        leftForearmDelta: [-0.16 * b, -0.18 * b, 0],
        squashScale: [1 - b * 0.05, 1 + b * 0.06, 1 + b * 0.1],
      };
    }

    // === GRAVEBREAKER (HEAVY GREATSWORD) ===
    case 'gb_hit1': {
      // Wide low heavy right-to-left Horizon Cleave
      const s = snapSweep(t, 0.3, 0.58);
      const b = bell(t, 0.52);
      return {
        rootSpinY: s * 0.72,
        rootHopY: -b * 0.08,
        rootLeanX: b * 0.26,
        rootLeanZ: -s * 0.22,
        torsoDelta: [b * 0.22, s * 0.96, -s * 0.18],
        rightArmDelta: [-0.45 * b, s * 1.15, 0.55 * b],
        leftArmDelta: [-0.42 * b, s * 0.95, 0.35 * b],
        rightForearmDelta: [-0.3 * b, 0.25 * s, 0.2 * b],
        leftForearmDelta: [-0.25 * b, 0.2 * s, -0.15 * b],
        squashScale: [1 + b * 0.08, 1 - b * 0.06, 1 + b * 0.06],
      };
    }

    case 'gb_hit2': {
      // Counter-clockwise spinning Rising Diagonal Uppercut!
      const spin = spinCurve(t, -Math.PI * 2, 0.14, 0.8);
      const s = snapSweep(t, 0.26, 0.58);
      const b = bell(t, 0.52);
      return {
        rootSpinY: spin,
        rootHopY: bell(t, 0.52) * 0.26,
        rootLeanX: -s * 0.34,
        rootLeanZ: b * 0.24,
        torsoDelta: [-s * 0.38, -s * 0.88, b * 0.2],
        rightArmDelta: [-0.65 - s * 1.15, -s * 0.65, 0.42 * b],
        leftArmDelta: [-0.55 - s * 1.05, -s * 0.55, -0.35 * b],
        rightForearmDelta: [-0.45 * b, -0.2 * s, 0.2 * b],
        leftForearmDelta: [-0.4 * b, -0.18 * s, -0.2 * b],
        squashScale: [1 - b * 0.05, 1 + b * 0.1, 1 - b * 0.05],
      };
    }

    case 'gb_hit3': {
      // Soaring Two-Handed Overhead Grave Execution Leap-Slam!
      const hop = Math.sin(clamp01(t / 0.68) * Math.PI) * (t < 0.68 ? 0.78 : 0);
      const slam = snapSweep(t, 0.4, 0.66);
      const impactSquash = t > 0.56 ? bell((t - 0.56) / 0.44, 0.25) : 0;
      return {
        rootSpinY: 0,
        rootHopY: hop,
        rootLeanX: slam * 0.54,
        rootLeanZ: 0,
        torsoDelta: [slam * 0.62, 0, 0],
        rightArmDelta: [-1.1 + slam * 1.75, 0.15 * slam, 0.25 * (1 - slam)],
        leftArmDelta: [-1.1 + slam * 1.75, -0.15 * slam, -0.25 * (1 - slam)],
        rightForearmDelta: [-0.5 * Math.max(0, -slam), 0, 0.15],
        leftForearmDelta: [-0.5 * Math.max(0, -slam), 0, -0.15],
        squashScale: [1 + impactSquash * 0.14, 1 - impactSquash * 0.14 + (hop > 0.2 ? 0.08 : 0), 1 + impactSquash * 0.14],
      };
    }

    case 'gb_dash': {
      // Forward shoulder-tackle horizontal lance thrust!
      const b = bell(t, 0.36);
      const thrust = snapSweep(t, 0.14, 0.42);
      return {
        rootSpinY: -b * 0.55,
        rootHopY: -b * 0.12,
        rootLeanX: b * 0.44,
        rootLeanZ: -b * 0.24,
        torsoDelta: [b * 0.32, -0.58 * b, -0.18 * b],
        rightArmDelta: [-1.12 * Math.max(0, thrust), 0.35 * b, 0.45 * b],
        leftArmDelta: [-0.95 * Math.max(0, thrust), 0.48 * b, 0.22 * b],
        rightForearmDelta: [-0.15 * b, 0.2 * b, 0.1 * b],
        leftForearmDelta: [-0.15 * b, 0.2 * b, -0.1 * b],
        squashScale: [1 - b * 0.06, 1 - b * 0.06, 1 + b * 0.15],
      };
    }

    // === VOID REAPERS (DUAL PISTOLS) ===
    case 'vr_shot1': {
      // Stylish right-arm gunslinger whip + crisp upward recoil kick
      const b = bell(t, 0.26);
      return {
        rootSpinY: -b * 0.28,
        rootHopY: 0,
        rootLeanX: -b * 0.12,
        rootLeanZ: -b * 0.14,
        torsoDelta: [-b * 0.1, -b * 0.42, -b * 0.1],
        rightArmDelta: [-1.32 * b - b * 0.34, 0.16 * b, 0.18 * b],
        leftArmDelta: [0.22 * b, -0.25 * b, -0.35 * b],
        rightForearmDelta: [-0.38 * b, 0, 0],
        leftForearmDelta: [0.15 * b, 0, 0],
        squashScale: [1 + b * 0.03, 1 - b * 0.03, 1],
      };
    }

    case 'vr_shot2': {
      // Stylish left-arm cross-body gunslinger snap + opposite shoulder twist
      const b = bell(t, 0.26);
      return {
        rootSpinY: b * 0.32,
        rootHopY: 0,
        rootLeanX: -b * 0.12,
        rootLeanZ: b * 0.16,
        torsoDelta: [-b * 0.1, b * 0.46, b * 0.12],
        rightArmDelta: [0.24 * b, 0.28 * b, 0.35 * b],
        leftArmDelta: [-1.36 * b - b * 0.34, -0.18 * b, -0.18 * b],
        rightForearmDelta: [0.15 * b, 0, 0],
        leftForearmDelta: [-0.38 * b, 0, 0],
        squashScale: [1 + b * 0.03, 1 - b * 0.03, 1],
      };
    }

    case 'vr_shot3': {
      // Twin Synchronized Thermal Overcharge Blast — both pistols crossed forward + heavy kickback!
      const b = bell(t, 0.3);
      return {
        rootSpinY: 0,
        rootHopY: b * 0.14,
        rootLeanX: -b * 0.32,
        rootLeanZ: 0,
        torsoDelta: [-b * 0.28, 0, 0],
        rightArmDelta: [-1.48 * b, -0.24 * b, 0.38 * b],
        leftArmDelta: [-1.48 * b, 0.24 * b, -0.38 * b],
        rightForearmDelta: [-0.52 * b, 0, 0.2 * b],
        leftForearmDelta: [-0.52 * b, 0, -0.2 * b],
        squashScale: [1 + b * 0.09, 1 - b * 0.08, 1 + b * 0.06],
      };
    }

    case 'vr_dash': {
      // Agile 360° Gun-Fu Spinning Crossfire Halo Barrage!
      const spin = spinCurve(t, Math.PI * 2, 0.08, 0.84);
      const b = bell(t, 0.45);
      return {
        rootSpinY: spin,
        rootHopY: b * 0.24,
        rootLeanX: b * 0.2,
        rootLeanZ: b * 0.22,
        torsoDelta: [b * 0.12, 0, b * 0.18],
        rightArmDelta: [-0.95 * b, 0.55 * b, 1.15 * b],
        leftArmDelta: [-0.95 * b, -0.55 * b, -1.15 * b],
        rightForearmDelta: [-0.15 * b, 0, 0],
        leftForearmDelta: [-0.15 * b, 0, 0],
        squashScale: [1 + b * 0.07, 1 - b * 0.05, 1 + b * 0.07],
      };
    }

    // === RIFT SCYTHE (CHAIN SCYTHE) ===
    case 'rs_hit1': {
      // Forward whipping chain lash thrust
      const s = snapSweep(t, 0.22, 0.48);
      const b = bell(t, 0.45);
      return {
        rootSpinY: s * 0.48,
        rootHopY: 0,
        rootLeanX: b * 0.34,
        rootLeanZ: -b * 0.16,
        torsoDelta: [b * 0.24, s * 0.78, -b * 0.12],
        rightArmDelta: [-1.05 * Math.max(0, s) - 0.3 * b, s * 0.65, 0.45 * b],
        leftArmDelta: [0.32 * b, -0.55 * b, -0.45 * b],
        rightForearmDelta: [-0.2 * b, 0.25 * s, 0.15 * b],
        leftForearmDelta: [0.2 * b, 0, -0.2 * b],
        squashScale: [1 - b * 0.04, 1 - b * 0.04, 1 + b * 0.12],
      };
    }

    case 'rs_hit2': {
      // Full-body 360° Tornado Scythe Whirlwind!
      const spin = spinCurve(t, -Math.PI * 2, 0.1, 0.82);
      const b = bell(t, 0.48);
      return {
        rootSpinY: spin,
        rootHopY: b * 0.28,
        rootLeanX: b * 0.18,
        rootLeanZ: -b * 0.26,
        torsoDelta: [b * 0.14, -b * 0.72, -b * 0.22],
        rightArmDelta: [-0.58 * b, 0.85 * b, 1.28 * b],
        leftArmDelta: [-0.42 * b, -0.75 * b, -1.08 * b],
        rightForearmDelta: [-0.18 * b, 0.2 * b, 0.35 * b],
        leftForearmDelta: [-0.18 * b, -0.2 * b, -0.35 * b],
        squashScale: [1 + b * 0.11, 1 - b * 0.08, 1 + b * 0.11],
      };
    }

    case 'rs_hit3': {
      // Overhead Rift Reap Guillotine Rend — high pull-back then crushing downward tear!
      const hop = Math.sin(clamp01(t / 0.72) * Math.PI) * (t < 0.72 ? 0.56 : 0);
      const slam = snapSweep(t, 0.36, 0.64);
      const b = bell(t, 0.55);
      return {
        rootSpinY: 0,
        rootHopY: hop,
        rootLeanX: slam * 0.48,
        rootLeanZ: 0,
        torsoDelta: [slam * 0.54, -slam * 0.28, 0],
        rightArmDelta: [-1.0 + slam * 1.58, -0.3 + slam * 0.72, 0.55 * (1 - slam)],
        leftArmDelta: [-0.72 + slam * 1.12, 0.42 - slam * 0.5, -0.5 * b],
        rightForearmDelta: [-0.48 * b, 0.22 * slam, 0.22 * b],
        leftForearmDelta: [-0.36 * b, -0.18 * slam, -0.22 * b],
        squashScale: [1 + b * 0.08, 1 - b * 0.06 + (hop > 0.18 ? 0.07 : 0), 1 + b * 0.08],
      };
    }

    case 'rs_dash': {
      // Low sliding horizontal crescent sweep
      const b = bell(t, 0.38);
      const s = snapSweep(t, 0.12, 0.46);
      return {
        rootSpinY: s * 0.85,
        rootHopY: -b * 0.18,
        rootLeanX: b * 0.42,
        rootLeanZ: b * 0.34,
        torsoDelta: [b * 0.28, s * 0.88, b * 0.24],
        rightArmDelta: [-0.38 * b, s * 1.18, 0.95 * b],
        leftArmDelta: [0.22 * b, -0.58 * b, -0.68 * b],
        rightForearmDelta: [-0.15 * b, 0.3 * s, 0.2 * b],
        leftForearmDelta: [0.15 * b, 0, -0.15 * b],
        squashScale: [1 + b * 0.1, 1 - b * 0.1, 1 + b * 0.12],
      };
    }

    // === HADES CAST & CALL SKILLS ===
    case 'hades_cast': {
      // Crisp athletic one-handed Rift Crystal hurl!
      const s = snapSweep(t, 0.2, 0.45);
      const b = bell(t, 0.4);
      return {
        rootSpinY: s * 0.52,
        rootHopY: b * 0.08,
        rootLeanX: b * 0.28,
        rootLeanZ: -b * 0.14,
        torsoDelta: [b * 0.18, s * 0.64, -b * 0.12],
        rightArmDelta: [-1.18 * Math.max(0, s) - 0.35 * b, s * 0.42, 0.25 * b],
        leftArmDelta: [0.28 * b, -0.45 * b, -0.52 * b],
        rightForearmDelta: [-0.22 * b, 0.18 * s, 0],
        leftForearmDelta: [0.18 * b, 0, -0.18 * b],
        squashScale: [1 - b * 0.04, 1 + b * 0.05, 1 + b * 0.08],
      };
    }

    case 'hades_call_partial': {
      // Heroic Storm Surge eruption pose — arms thrown wide, chest skyward!
      const b = bell(t, 0.44);
      return {
        rootSpinY: spinCurve(t, Math.PI * 2, 0.08, 0.72),
        rootHopY: b * 0.38,
        rootLeanX: -b * 0.26,
        rootLeanZ: 0,
        torsoDelta: [-b * 0.34, 0, 0],
        rightArmDelta: [-0.52 * b, 0.45 * b, 1.38 * b],
        leftArmDelta: [-0.52 * b, -0.45 * b, -1.38 * b],
        rightForearmDelta: [-0.32 * b, 0, 0.35 * b],
        leftForearmDelta: [-0.32 * b, 0, -0.35 * b],
        squashScale: [1 - b * 0.05, 1 + b * 0.12, 1 - b * 0.05],
      };
    }

    case 'hades_call_greater': {
      // EPIC GREATER CALL — Levitating Rift Cataclysm sky-beam pose!
      const b = bell(t, 0.42);
      return {
        rootSpinY: 0,
        rootHopY: b * 0.68,
        rootLeanX: -b * 0.38,
        rootLeanZ: 0,
        torsoDelta: [-b * 0.48, 0, 0],
        rightArmDelta: [-1.12 * b, 0.55 * b, 1.52 * b],
        leftArmDelta: [-1.12 * b, -0.55 * b, -1.52 * b],
        rightForearmDelta: [-0.45 * b, 0, 0.45 * b],
        leftForearmDelta: [-0.45 * b, 0, -0.45 * b],
        squashScale: [1 - b * 0.08, 1 + b * 0.16, 1 - b * 0.08],
      };
    }

    // === SHADOW BLINK 3-HIT EXECUTION COMBO ===
    case 'blink_combo_1': {
      // Lightning crouched arrival backstab cross-cut into the enemy's spine!
      const s = snapSweep(t, 0.14, 0.44);
      const b = bell(t, 0.4);
      return {
        rootSpinY: s * 0.62,
        rootHopY: -b * 0.12,
        rootLeanX: b * 0.44,
        rootLeanZ: -b * 0.18,
        torsoDelta: [b * 0.34, s * 0.92, -b * 0.16],
        rightArmDelta: [-0.65 - s * 0.92, s * 1.08, 0.48 * b],
        leftArmDelta: [-0.48 + s * 0.52, -0.78 * b, -0.62 * b],
        rightForearmDelta: [-0.38 * b, 0.32 * s, 0.35 * b],
        leftForearmDelta: [-0.28 * b, -0.22 * s, -0.28 * b],
        squashScale: [1 - b * 0.06, 1 - b * 0.06, 1 + b * 0.14],
      };
    }

    case 'blink_combo_2': {
      // Acrobatic 360° Phantom Cyclone double-blade vortex whirl!
      const spin = spinCurve(t, Math.PI * 2, 0.08, 0.78);
      const s = snapSweep(t, 0.16, 0.56);
      const b = bell(t, 0.46);
      return {
        rootSpinY: spin,
        rootHopY: bell(t, 0.44) * 0.28,
        rootLeanX: b * 0.24,
        rootLeanZ: b * 0.32,
        torsoDelta: [b * 0.14, -s * 0.96, b * 0.26],
        rightArmDelta: [-0.42 * b, -1.05 * b, 1.28 * b],
        leftArmDelta: [-0.42 * b, 1.05 * b, -1.28 * b],
        rightForearmDelta: [-0.3 * b, 0.4 * b, 0.45 * b],
        leftForearmDelta: [-0.3 * b, -0.4 * b, -0.45 * b],
        squashScale: [1 + b * 0.1, 1 - b * 0.06, 1 + b * 0.1],
      };
    }

    case 'blink_combo_3': {
      // High-flying Umbral X-Scissor Execution Leap -> crashing mark-detonation cleave!
      const hop = Math.sin(clamp01(t / 0.74) * Math.PI) * (t < 0.74 ? 0.64 : 0);
      const slam = snapSweep(t, 0.3, 0.6);
      const b = bell(t, 0.54);
      const stretch = t < 0.42 ? bell(t / 0.42, 0.5) * 0.13 : -bell((t - 0.42) / 0.58, 0.3) * 0.12;
      return {
        rootSpinY: 0,
        rootHopY: hop,
        rootLeanX: slam * 0.5,
        rootLeanZ: 0,
        torsoDelta: [slam * 0.58, 0, 0],
        rightArmDelta: [-0.95 + slam * 1.48, -0.64 + slam * 1.22, 0.78 - slam * 0.36],
        leftArmDelta: [-0.95 + slam * 1.48, 0.64 - slam * 1.22, -0.78 + slam * 0.36],
        rightForearmDelta: [-0.62 * b, 0.46 * slam, 0.4 * b],
        leftForearmDelta: [-0.62 * b, -0.46 * slam, -0.4 * b],
        squashScale: [1 - stretch * 0.65, 1 + stretch, 1 - stretch * 0.65],
      };
    }

    case 'pb_judgement_flash': {
      // Lightning Iaido Dash-Through: low crouched sheathe -> razor draw & dramatic flick!
      const s = snapSweep(t, 0.16, 0.46);
      const b = bell(t, 0.44);
      return {
        rootSpinY: s * 0.68,
        rootHopY: b * 0.14,
        rootLeanX: 0.48 * b,
        rootLeanZ: -0.32 * s,
        torsoDelta: [0.34 * b, s * 1.25, -0.26 * b],
        rightArmDelta: [-0.72 + s * 1.42, 0.95 * s, 0.58 * b],
        leftArmDelta: [0.42 * b, -0.78 * b, -0.52 * b],
        rightForearmDelta: [-0.45 * b, 0.5 * s, 0.4 * b],
        leftForearmDelta: [0.35 * b, -0.35 * b, -0.3 * b],
        squashScale: [1 - b * 0.08, 1 - b * 0.1, 1 + b * 0.22],
      };
    }

    case 'vb_starfall': {
      // Skyward Ranger Leap-Draw: hops back, arcs bow high toward sky to summon Starfall Rain!
      const b = bell(t, 0.42);
      const draw = snapSweep(t, 0.28, 0.62);
      return {
        rootSpinY: -0.28 * b,
        rootHopY: b * 0.46,
        rootLeanX: -0.34 * b,
        rootLeanZ: 0.14 * b,
        torsoDelta: [-0.32 * b, -0.42 * b, 0.12 * b],
        rightArmDelta: [-1.45 * b, -0.38 * draw, 0.42 * b],
        leftArmDelta: [-1.72 * b, 0.28 * b, -0.36 * b],
        rightForearmDelta: [-0.65 * b, 0.25 * draw, 0.35 * b],
        leftForearmDelta: [-0.32 * b, -0.2 * b, -0.25 * b],
        squashScale: [1 - b * 0.07, 1 + b * 0.14, 1 - b * 0.07],
      };
    }

    case 'st_aegis_nova': {
      // Arcane Polearm Ground Slam -> expanding harmonic Aegis Barrier & radial orb release!
      const b = bell(t, 0.48);
      const slam = snapSweep(t, 0.24, 0.56);
      return {
        rootSpinY: spinCurve(t, Math.PI, 0.08, 0.48),
        rootHopY: bell(t, 0.26) * 0.34,
        rootLeanX: slam * 0.28,
        rootLeanZ: 0,
        torsoDelta: [slam * 0.24, 0.36 * b, 0],
        rightArmDelta: [-1.25 + slam * 1.15, 0.55 * b, 0.85 * b],
        leftArmDelta: [-1.25 + slam * 1.15, -0.55 * b, -0.85 * b],
        rightForearmDelta: [-0.45 * b, 0.35 * b, 0.45 * b],
        leftForearmDelta: [-0.45 * b, -0.35 * b, -0.45 * b],
        squashScale: [1 + b * 0.14, 1 - b * 0.12, 1 + b * 0.14],
      };
    }

    case 'gb_titan_leap': {
      // Armored Juggernaut Meteor Vault: raises greatsword overhead mid-leap -> earth-shattering slam!
      const b = bell(t, 0.52);
      const slam = snapSweep(t, 0.45, 0.78);
      return {
        rootSpinY: 0,
        rootHopY: bell(t, 0.35) * 0.28,
        rootLeanX: -0.25 * bell(t, 0.25) + 0.62 * Math.max(0, slam),
        rootLeanZ: 0,
        torsoDelta: [0.48 * slam, 0.16 * b, 0],
        rightArmDelta: [-1.85 + Math.max(0, slam) * 2.55, 0.18 * b, 0.24 * b],
        leftArmDelta: [-1.85 + Math.max(0, slam) * 2.55, -0.18 * b, -0.24 * b],
        rightForearmDelta: [-0.52 * b, 0.15 * b, 0.22 * b],
        leftForearmDelta: [-0.52 * b, -0.15 * b, -0.22 * b],
        squashScale: [1 + Math.max(0, slam) * 0.18, 1 - Math.max(0, slam) * 0.18, 1 + Math.max(0, slam) * 0.18],
      };
    }

    case 'vr_bullet_storm': {
      // Gun-Fu 720° Cyclone: arms flung wide dual-wielding pistols in an unstoppable double spin!
      const spin = spinCurve(t, Math.PI * 4, 0.04, 0.92);
      const b = bell(t, 0.5);
      return {
        rootSpinY: spin,
        rootHopY: b * 0.24,
        rootLeanX: 0.16 * b,
        rootLeanZ: Math.sin(t * Math.PI * 4) * 0.22 * b,
        torsoDelta: [0.1 * b, 0, Math.sin(t * Math.PI * 4) * 0.16 * b],
        rightArmDelta: [-0.12 * b, 0.25 * b, 1.48 * b],
        leftArmDelta: [-0.12 * b, -0.25 * b, -1.48 * b],
        rightForearmDelta: [0, 0.15 * b, 0.22 * b],
        leftForearmDelta: [0, -0.15 * b, -0.22 * b],
        squashScale: [1 + b * 0.12, 1 - b * 0.08, 1 + b * 0.12],
      };
    }

    case 'rs_soul_reap': {
      // Soul Tether Yank -> 360° Wide Scythe Harvest Whirlwind!
      const spin = spinCurve(t, -Math.PI * 2, 0.24, 0.88);
      const s = snapSweep(t, 0.22, 0.58);
      const b = bell(t, 0.52);
      return {
        rootSpinY: spin,
        rootHopY: b * 0.18,
        rootLeanX: 0.26 * b,
        rootLeanZ: -0.24 * b,
        torsoDelta: [0.18 * b, -s * 0.95, -0.18 * b],
        rightArmDelta: [-0.42 - s * 0.72, -s * 1.12, 1.18 * b],
        leftArmDelta: [-0.36 * b, 0.88 * b, -0.98 * b],
        rightForearmDelta: [-0.38 * b, -0.45 * b, 0.42 * b],
        leftForearmDelta: [-0.28 * b, 0.4 * b, -0.38 * b],
        squashScale: [1 + b * 0.11, 1 - b * 0.08, 1 + b * 0.11],
      };
    }
  }
}

/**
 * Distinct per-hit VFX signatures so EVERY single attack step across all 4 weapons
 * has an immediately recognizable shape, color palette, trail geometry, and impact burst.
 */
export const HIT_VFX_SIGNATURES: Readonly<Record<ChoreographyId, HitVfxSignature>> = Object.freeze({
  // Spectral Daggers: Ice Cyan -> Electric Cobalt Double Vortex -> Crimson-Cyan X-Scissor Slam -> Blinding Turquoise Lance
  sd_hit1: {
    id: 'sd_hit1',
    shape: 'diagonal_crescent',
    label: 'Forehand Rip',
    deepHex: 0x052838,
    midHex: 0x38e8f2,
    edgeHex: 0xf4ffff,
    accentHex: 0x52d9e2,
    radiusMult: 1.0,
    widthMult: 1.0,
    arcSpanRad: Math.PI * 0.78,
    tiltX: 0.26,
    tiltZ: -0.44,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: false,
    shardCount: 7,
    shakeMult: 1.0,
    audioPitchOffset: 1.0,
  },
  sd_hit2: {
    id: 'sd_hit2',
    shape: 'double_helix_vortex',
    label: 'Spinning Vortex',
    deepHex: 0x0a1e4a,
    midHex: 0x38bdf8,
    edgeHex: 0xe0f2fe,
    accentHex: 0x60a5fa,
    radiusMult: 1.18,
    widthMult: 1.12,
    arcSpanRad: Math.PI * 1.16,
    tiltX: -0.14,
    tiltZ: 0.34,
    reverseSweep: true,
    spawnDoubleArc: true,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: false,
    shardCount: 14,
    shakeMult: 1.2,
    audioPitchOffset: 1.16,
  },
  sd_hit3: {
    id: 'sd_hit3',
    shape: 'x_scissor_cleave',
    label: 'X-Scissor Execution',
    deepHex: 0x26081a,
    midHex: 0xf43f5e,
    edgeHex: 0xffffff,
    accentHex: 0x38e8f2,
    radiusMult: 1.38,
    widthMult: 1.35,
    arcSpanRad: Math.PI * 1.18,
    tiltX: 0.12,
    tiltZ: -0.58,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: true,
    spawnGroundRing: true,
    spawnMachCone: false,
    shardCount: 24,
    shakeMult: 1.65,
    audioPitchOffset: 0.82,
  },
  sd_dash: {
    id: 'sd_dash',
    shape: 'piercing_lance',
    label: 'Slipstream Thrust',
    deepHex: 0x043342,
    midHex: 0x67f5ff,
    edgeHex: 0xffffff,
    accentHex: 0xa5f3fc,
    radiusMult: 1.08,
    widthMult: 0.86,
    arcSpanRad: Math.PI * 0.56,
    tiltX: 0.04,
    tiltZ: 0.0,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: true,
    shardCount: 12,
    shakeMult: 1.25,
    audioPitchOffset: 1.34,
  },

  // Phase Blade: Electric-Violet Plasma Iaido -> Spinning Magenta Crescent -> Radiant Violet-White Judgment -> Blink Lance
  pb_hit1: {
    id: 'pb_hit1',
    shape: 'diagonal_crescent',
    label: 'Iaido Draw Cut',
    deepHex: 0x220842,
    midHex: 0xa855f7,
    edgeHex: 0xfaf5ff,
    accentHex: 0xc084fc,
    radiusMult: 1.18,
    widthMult: 0.96,
    arcSpanRad: Math.PI * 0.92,
    tiltX: 0.18,
    tiltZ: -0.28,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: false,
    shardCount: 10,
    shakeMult: 1.08,
    audioPitchOffset: 1.06,
  },
  pb_hit2: {
    id: 'pb_hit2',
    shape: 'double_helix_vortex',
    label: 'Rising Violet Crescent',
    deepHex: 0x2e084a,
    midHex: 0xd946ef,
    edgeHex: 0xffffff,
    accentHex: 0xa855f7,
    radiusMult: 1.28,
    widthMult: 1.08,
    arcSpanRad: Math.PI * 1.24,
    tiltX: -0.22,
    tiltZ: 0.42,
    reverseSweep: true,
    spawnDoubleArc: true,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: false,
    shardCount: 16,
    shakeMult: 1.24,
    audioPitchOffset: 1.18,
  },
  pb_hit3: {
    id: 'pb_hit3',
    shape: 'x_scissor_cleave',
    label: 'Phase Judgment',
    deepHex: 0x1b0636,
    midHex: 0xc084fc,
    edgeHex: 0xffffff,
    accentHex: 0x38e8f2,
    radiusMult: 1.44,
    widthMult: 1.28,
    arcSpanRad: Math.PI * 1.28,
    tiltX: 0.1,
    tiltZ: 1.12,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: true,
    spawnGroundRing: true,
    spawnMachCone: false,
    shardCount: 24,
    shakeMult: 1.7,
    audioPitchOffset: 0.84,
  },
  pb_dash: {
    id: 'pb_dash',
    shape: 'piercing_lance',
    label: 'Blink Iaido Thrust',
    deepHex: 0x200840,
    midHex: 0xd8b4fe,
    edgeHex: 0xffffff,
    accentHex: 0xa855f7,
    radiusMult: 1.26,
    widthMult: 0.84,
    arcSpanRad: Math.PI * 0.62,
    tiltX: 0.04,
    tiltZ: 0.0,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: true,
    shardCount: 14,
    shakeMult: 1.3,
    audioPitchOffset: 1.38,
  },

  // Void Bow: Ice-Cyan Arrow -> Electric-Violet Snap -> Radiant Piercing Power Shot -> 360° Dash Halo
  vb_shot1: {
    id: 'vb_shot1',
    shape: 'gun_star_snap',
    label: 'Quick Loose',
    deepHex: 0x0c1e42,
    midHex: 0x38bdf8,
    edgeHex: 0xf0f9ff,
    accentHex: 0x818cf8,
    radiusMult: 0.9,
    widthMult: 0.82,
    arcSpanRad: Math.PI * 0.42,
    tiltX: 0,
    tiltZ: 0.12,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: false,
    shardCount: 6,
    shakeMult: 0.9,
    audioPitchOffset: 1.04,
  },
  vb_shot2: {
    id: 'vb_shot2',
    shape: 'gun_spiral_snap',
    label: 'Snap Draw',
    deepHex: 0x1e1048,
    midHex: 0x818cf8,
    edgeHex: 0xffffff,
    accentHex: 0x38bdf8,
    radiusMult: 0.96,
    widthMult: 0.88,
    arcSpanRad: Math.PI * 0.5,
    tiltX: 0,
    tiltZ: -0.14,
    reverseSweep: true,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: false,
    shardCount: 8,
    shakeMult: 1.0,
    audioPitchOffset: 1.14,
  },
  vb_shot3: {
    id: 'vb_shot3',
    shape: 'gun_twin_nova',
    label: 'Power Shot',
    deepHex: 0x26084a,
    midHex: 0xc084fc,
    edgeHex: 0xffffff,
    accentHex: 0x38e8f2,
    radiusMult: 1.3,
    widthMult: 1.18,
    arcSpanRad: Math.PI * 0.85,
    tiltX: 0,
    tiltZ: 0,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: true,
    shardCount: 16,
    shakeMult: 1.45,
    audioPitchOffset: 0.88,
  },
  vb_dash: {
    id: 'vb_dash',
    shape: 'gun_halo_spin',
    label: 'Dash Snap-Shot',
    deepHex: 0x16184c,
    midHex: 0x60a5fa,
    edgeHex: 0xffffff,
    accentHex: 0xc084fc,
    radiusMult: 1.2,
    widthMult: 1.0,
    arcSpanRad: Math.PI * 1.4,
    tiltX: 0,
    tiltZ: 0.1,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: false,
    spawnGroundRing: true,
    spawnMachCone: true,
    shardCount: 14,
    shakeMult: 1.22,
    audioPitchOffset: 1.26,
  },

  // Resonance Staff: Arcane Bolt -> Twin Star-Shards -> Void Comet -> Blink Cast (Pure Archmage Spellcraft)
  st_hit1: {
    id: 'st_hit1',
    shape: 'horizon_cleave',
    label: 'Arcane Bolt',
    deepHex: 0x240b42,
    midHex: 0xc084fc,
    edgeHex: 0xfaf5ff,
    accentHex: 0xa855f7,
    radiusMult: 1.05,
    widthMult: 0.95,
    arcSpanRad: Math.PI * 0.7,
    tiltX: 0.08,
    tiltZ: -0.12,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: false,
    shardCount: 10,
    shakeMult: 0.95,
    audioPitchOffset: 1.08,
  },
  st_hit2: {
    id: 'st_hit2',
    shape: 'tornado_ring',
    label: 'Twin Star-Shards',
    deepHex: 0x2d0a4e,
    midHex: 0xe879f9,
    edgeHex: 0xffffff,
    accentHex: 0x818cf8,
    radiusMult: 1.15,
    widthMult: 1.05,
    arcSpanRad: Math.PI * 1.15,
    tiltX: -0.05,
    tiltZ: 0.12,
    reverseSweep: true,
    spawnDoubleArc: true,
    spawnCrossArc: false,
    spawnGroundRing: true,
    spawnMachCone: false,
    shardCount: 14,
    shakeMult: 1.15,
    audioPitchOffset: 1.18,
  },
  st_hit3: {
    id: 'st_hit3',
    shape: 'overhead_fissure',
    label: 'Void Comet',
    deepHex: 0x2c0748,
    midHex: 0xd946ef,
    edgeHex: 0xffffff,
    accentHex: 0x38e8f2,
    radiusMult: 1.38,
    widthMult: 1.28,
    arcSpanRad: Math.PI * 1.32,
    tiltX: 0.04,
    tiltZ: 0.18,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: true,
    spawnGroundRing: true,
    spawnMachCone: false,
    shardCount: 24,
    shakeMult: 1.6,
    audioPitchOffset: 0.88,
  },
  st_dash: {
    id: 'st_dash',
    shape: 'piercing_lance',
    label: 'Blink Cast',
    deepHex: 0x200a44,
    midHex: 0xe879f9,
    edgeHex: 0xffffff,
    accentHex: 0xc084fc,
    radiusMult: 1.15,
    widthMult: 0.92,
    arcSpanRad: Math.PI * 0.72,
    tiltX: 0.04,
    tiltZ: 0.04,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: true,
    spawnMachCone: true,
    shardCount: 14,
    shakeMult: 1.15,
    audioPitchOffset: 1.24,
  },

  // Gravebreaker: Obsidian-Cyan Cleave -> Molten Amber-Cyan Rising Uppercut -> Crimson-Gold Overhead Fissure Slam -> Piercing Lance
  gb_hit1: {
    id: 'gb_hit1',
    shape: 'horizon_cleave',
    label: 'Horizon Cleave',
    deepHex: 0x052432,
    midHex: 0x38e8f2,
    edgeHex: 0xf0fdff,
    accentHex: 0x38bdf8,
    radiusMult: 1.04,
    widthMult: 1.05,
    arcSpanRad: Math.PI * 0.92,
    tiltX: 0.12,
    tiltZ: -0.22,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: false,
    shardCount: 10,
    shakeMult: 1.1,
    audioPitchOffset: 1.0,
  },
  gb_hit2: {
    id: 'gb_hit2',
    shape: 'rising_uppercut',
    label: 'Rising Uppercut',
    deepHex: 0x2a1408,
    midHex: 0xf59e0b,
    edgeHex: 0xfffbeb,
    accentHex: 0x38e8f2,
    radiusMult: 1.15,
    widthMult: 1.16,
    arcSpanRad: Math.PI * 1.06,
    tiltX: -0.46,
    tiltZ: 0.68,
    reverseSweep: true,
    spawnDoubleArc: true,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: false,
    shardCount: 16,
    shakeMult: 1.35,
    audioPitchOffset: 1.14,
  },
  gb_hit3: {
    id: 'gb_hit3',
    shape: 'overhead_fissure',
    label: 'Grave Execution',
    deepHex: 0x2c0714,
    midHex: 0xfb7185,
    edgeHex: 0xffffff,
    accentHex: 0xf59e0b,
    radiusMult: 1.36,
    widthMult: 1.4,
    arcSpanRad: Math.PI * 1.24,
    tiltX: 0.05,
    tiltZ: 1.36,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: true,
    spawnGroundRing: true,
    spawnMachCone: false,
    shardCount: 26,
    shakeMult: 1.85,
    audioPitchOffset: 0.74,
  },
  gb_dash: {
    id: 'gb_dash',
    shape: 'piercing_lance',
    label: 'Rift Thrust',
    deepHex: 0x062f42,
    midHex: 0x7ef9ff,
    edgeHex: 0xffffff,
    accentHex: 0x38e8f2,
    radiusMult: 1.12,
    widthMult: 0.96,
    arcSpanRad: Math.PI * 0.72,
    tiltX: 0.05,
    tiltZ: 0.08,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: true,
    shardCount: 14,
    shakeMult: 1.3,
    audioPitchOffset: 1.22,
  },

  // Void Reapers: Cyan Star Shot -> Violet Spiral Shot -> Crimson-Violet Twin Nova -> 360° Gun-Fu Halo
  vr_shot1: {
    id: 'vr_shot1',
    shape: 'gun_star_snap',
    label: 'Right Snap',
    deepHex: 0x082a40,
    midHex: 0x38e8f2,
    edgeHex: 0xf8ffff,
    accentHex: 0x38bdf8,
    radiusMult: 0.85,
    widthMult: 0.8,
    arcSpanRad: Math.PI * 0.45,
    tiltX: 0,
    tiltZ: 0.25,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: false,
    shardCount: 5,
    shakeMult: 0.85,
    audioPitchOffset: 1.0,
  },
  vr_shot2: {
    id: 'vr_shot2',
    shape: 'gun_spiral_snap',
    label: 'Left Snap',
    deepHex: 0x240c44,
    midHex: 0xa855f7,
    edgeHex: 0xfaf5ff,
    accentHex: 0xc084fc,
    radiusMult: 0.92,
    widthMult: 0.88,
    arcSpanRad: Math.PI * 0.55,
    tiltX: 0,
    tiltZ: -0.25,
    reverseSweep: true,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: false,
    shardCount: 7,
    shakeMult: 0.95,
    audioPitchOffset: 1.12,
  },
  vr_shot3: {
    id: 'vr_shot3',
    shape: 'gun_twin_nova',
    label: 'Twin Thermal Blast',
    deepHex: 0x350826,
    midHex: 0xf43f5e,
    edgeHex: 0xffffff,
    accentHex: 0xc084fc,
    radiusMult: 1.25,
    widthMult: 1.2,
    arcSpanRad: Math.PI * 0.85,
    tiltX: 0,
    tiltZ: 0,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: true,
    shardCount: 16,
    shakeMult: 1.45,
    audioPitchOffset: 0.86,
  },
  vr_dash: {
    id: 'vr_dash',
    shape: 'gun_halo_spin',
    label: 'Crossfire Spin',
    deepHex: 0x181448,
    midHex: 0x38bdf8,
    edgeHex: 0xffffff,
    accentHex: 0xa855f7,
    radiusMult: 1.18,
    widthMult: 1.0,
    arcSpanRad: Math.PI * 1.45,
    tiltX: 0,
    tiltZ: 0.1,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: false,
    spawnGroundRing: true,
    spawnMachCone: true,
    shardCount: 14,
    shakeMult: 1.2,
    audioPitchOffset: 1.25,
  },

  // Rift Scythe: Teal Chain Whip -> 360° Emerald-Teal Tornado -> Violet-Teal Guillotine Shatter -> Low Slide Crescent
  rs_hit1: {
    id: 'rs_hit1',
    shape: 'chain_whip',
    label: 'Chain Whip Lash',
    deepHex: 0x052e2b,
    midHex: 0x2dd4bf,
    edgeHex: 0xf0fdfa,
    accentHex: 0x5eead4,
    radiusMult: 1.08,
    widthMult: 0.94,
    arcSpanRad: Math.PI * 0.84,
    tiltX: 0.14,
    tiltZ: -0.28,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: true,
    shardCount: 9,
    shakeMult: 1.0,
    audioPitchOffset: 1.02,
  },
  rs_hit2: {
    id: 'rs_hit2',
    shape: 'tornado_ring',
    label: '360° Tornado Sweep',
    deepHex: 0x06353a,
    midHex: 0x14b8a6,
    edgeHex: 0xccfbf1,
    accentHex: 0x38e8f2,
    radiusMult: 1.28,
    widthMult: 1.15,
    arcSpanRad: Math.PI * 1.56,
    tiltX: -0.06,
    tiltZ: 0.16,
    reverseSweep: true,
    spawnDoubleArc: true,
    spawnCrossArc: false,
    spawnGroundRing: true,
    spawnMachCone: false,
    shardCount: 16,
    shakeMult: 1.28,
    audioPitchOffset: 1.18,
  },
  rs_hit3: {
    id: 'rs_hit3',
    shape: 'shatter_rend',
    label: 'Rift Reap Guillotine',
    deepHex: 0x210d3b,
    midHex: 0xa855f7,
    edgeHex: 0xffffff,
    accentHex: 0x2dd4bf,
    radiusMult: 1.38,
    widthMult: 1.38,
    arcSpanRad: Math.PI * 1.26,
    tiltX: 0.1,
    tiltZ: 1.22,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: true,
    spawnGroundRing: true,
    spawnMachCone: false,
    shardCount: 24,
    shakeMult: 1.65,
    audioPitchOffset: 0.8,
  },
  rs_dash: {
    id: 'rs_dash',
    shape: 'piercing_lance',
    label: 'Severance Slide',
    deepHex: 0x043338,
    midHex: 0x5eead4,
    edgeHex: 0xffffff,
    accentHex: 0x2dd4bf,
    radiusMult: 1.16,
    widthMult: 1.0,
    arcSpanRad: Math.PI * 0.96,
    tiltX: 0.08,
    tiltZ: 0.22,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: true,
    spawnMachCone: true,
    shardCount: 14,
    shakeMult: 1.25,
    audioPitchOffset: 1.28,
  },

  // Hades Cast & Call signatures
  hades_cast: {
    id: 'hades_cast',
    shape: 'piercing_lance',
    label: 'Rift Crystal Cast',
    deepHex: 0x3b0718,
    midHex: 0xf43f5e,
    edgeHex: 0xffffff,
    accentHex: 0x38e8f2,
    radiusMult: 0.95,
    widthMult: 0.8,
    arcSpanRad: Math.PI * 0.5,
    tiltX: 0,
    tiltZ: 0,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: true,
    shardCount: 10,
    shakeMult: 1.1,
    audioPitchOffset: 1.1,
  },
  hades_call_partial: {
    id: 'hades_call_partial',
    shape: 'tornado_ring',
    label: 'Storm Surge Call',
    deepHex: 0x160a38,
    midHex: 0x38e8f2,
    edgeHex: 0xffffff,
    accentHex: 0xf43f5e,
    radiusMult: 1.5,
    widthMult: 1.4,
    arcSpanRad: Math.PI * 1.8,
    tiltX: 0,
    tiltZ: 0,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: true,
    spawnGroundRing: true,
    spawnMachCone: false,
    shardCount: 26,
    shakeMult: 1.8,
    audioPitchOffset: 0.9,
  },
  hades_call_greater: {
    id: 'hades_call_greater',
    shape: 'x_scissor_cleave',
    label: 'Rift Cataclysm Greater Call',
    deepHex: 0x3a0518,
    midHex: 0xf43f5e,
    edgeHex: 0xffffff,
    accentHex: 0x38e8f2,
    radiusMult: 1.85,
    widthMult: 1.7,
    arcSpanRad: Math.PI * 2.0,
    tiltX: 0,
    tiltZ: 0,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: true,
    spawnGroundRing: true,
    spawnMachCone: true,
    shardCount: 36,
    shakeMult: 2.2,
    audioPitchOffset: 0.72,
  },
  blink_combo_1: {
    id: 'blink_combo_1',
    shape: 'piercing_lance',
    label: 'Shadow Backstab',
    deepHex: 0x05283a,
    midHex: 0x38e8f2,
    edgeHex: 0xffffff,
    accentHex: 0x67f5ff,
    radiusMult: 1.15,
    widthMult: 0.96,
    arcSpanRad: Math.PI * 0.88,
    tiltX: 0.12,
    tiltZ: -0.32,
    reverseSweep: false,
    spawnDoubleArc: false,
    spawnCrossArc: false,
    spawnGroundRing: false,
    spawnMachCone: true,
    shardCount: 12,
    shakeMult: 1.15,
    audioPitchOffset: 1.16,
  },
  blink_combo_2: {
    id: 'blink_combo_2',
    shape: 'double_helix_vortex',
    label: 'Phantom Cyclone',
    deepHex: 0x1d093d,
    midHex: 0xa855f7,
    edgeHex: 0xe0f2fe,
    accentHex: 0x38e8f2,
    radiusMult: 1.32,
    widthMult: 1.18,
    arcSpanRad: Math.PI * 1.72,
    tiltX: -0.08,
    tiltZ: 0.18,
    reverseSweep: true,
    spawnDoubleArc: true,
    spawnCrossArc: false,
    spawnGroundRing: true,
    spawnMachCone: false,
    shardCount: 18,
    shakeMult: 1.35,
    audioPitchOffset: 1.24,
  },
  blink_combo_3: {
    id: 'blink_combo_3',
    shape: 'x_scissor_cleave',
    label: 'Umbral X-Detonation',
    deepHex: 0x360824,
    midHex: 0xf43f5e,
    edgeHex: 0xffffff,
    accentHex: 0x38e8f2,
    radiusMult: 1.5,
    widthMult: 1.44,
    arcSpanRad: Math.PI * 1.36,
    tiltX: 0.14,
    tiltZ: 0.92,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: true,
    spawnGroundRing: true,
    spawnMachCone: true,
    shardCount: 28,
    shakeMult: 1.85,
    audioPitchOffset: 0.82,
  },
  pb_judgement_flash: {
    id: 'pb_judgement_flash',
    shape: 'x_scissor_cleave',
    label: 'Judgement Flash',
    deepHex: 0x240747,
    midHex: 0xa855f7,
    edgeHex: 0xffffff,
    accentHex: 0xf0abfc,
    radiusMult: 1.48,
    widthMult: 1.28,
    arcSpanRad: Math.PI * 1.32,
    tiltX: 0.08,
    tiltZ: -0.42,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: true,
    spawnGroundRing: true,
    spawnMachCone: true,
    shardCount: 24,
    shakeMult: 1.55,
    audioPitchOffset: 1.12,
  },
  vb_starfall: {
    id: 'vb_starfall',
    shape: 'gun_halo_spin',
    label: 'Starfall Rain',
    deepHex: 0x1e1b4b,
    midHex: 0x818cf8,
    edgeHex: 0xe0f2fe,
    accentHex: 0x38bdf8,
    radiusMult: 1.42,
    widthMult: 1.15,
    arcSpanRad: Math.PI * 1.6,
    tiltX: -0.22,
    tiltZ: 0.14,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: false,
    spawnGroundRing: true,
    spawnMachCone: true,
    shardCount: 20,
    shakeMult: 1.3,
    audioPitchOffset: 1.18,
  },
  st_aegis_nova: {
    id: 'st_aegis_nova',
    shape: 'tornado_ring',
    label: 'Aegis Nova',
    deepHex: 0x2e1065,
    midHex: 0xc084fc,
    edgeHex: 0xffffff,
    accentHex: 0x38e8f2,
    radiusMult: 1.65,
    widthMult: 1.42,
    arcSpanRad: Math.PI * 2.0,
    tiltX: 0,
    tiltZ: 0,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: false,
    spawnGroundRing: true,
    spawnMachCone: false,
    shardCount: 26,
    shakeMult: 1.65,
    audioPitchOffset: 0.92,
  },
  gb_titan_leap: {
    id: 'gb_titan_leap',
    shape: 'overhead_fissure',
    label: 'Titan Leap',
    deepHex: 0x451a03,
    midHex: 0xf59e0b,
    edgeHex: 0xfef08a,
    accentHex: 0x38e8f2,
    radiusMult: 1.75,
    widthMult: 1.62,
    arcSpanRad: Math.PI * 1.85,
    tiltX: 0.16,
    tiltZ: 0,
    reverseSweep: false,
    spawnDoubleArc: true,
    spawnCrossArc: true,
    spawnGroundRing: true,
    spawnMachCone: true,
    shardCount: 32,
    shakeMult: 2.1,
    audioPitchOffset: 0.72,
  },
  vr_bullet_storm: {
    id: 'vr_bullet_storm',
    shape: 'gun_halo_spin',
    label: 'Bullet Storm',
    deepHex: 0x431407,
    midHex: 0xfb923c,
    edgeHex: 0xffffff,
    accentHex: 0xb784f7,
    radiusMult: 1.5,
    widthMult: 1.24,
    arcSpanRad: Math.PI * 2.0,
    tiltX: 0,
    tiltZ: 0.1,
    reverseSweep: true,
    spawnDoubleArc: true,
    spawnCrossArc: false,
    spawnGroundRing: true,
    spawnMachCone: true,
    shardCount: 24,
    shakeMult: 1.45,
    audioPitchOffset: 1.22,
  },
  rs_soul_reap: {
    id: 'rs_soul_reap',
    shape: 'shatter_rend',
    label: 'Soul Tether',
    deepHex: 0x042f2e,
    midHex: 0x2dd4bf,
    edgeHex: 0xffffff,
    accentHex: 0xa855f7,
    radiusMult: 1.6,
    widthMult: 1.38,
    arcSpanRad: Math.PI * 1.9,
    tiltX: -0.06,
    tiltZ: -0.2,
    reverseSweep: true,
    spawnDoubleArc: true,
    spawnCrossArc: true,
    spawnGroundRing: true,
    spawnMachCone: false,
    shardCount: 26,
    shakeMult: 1.7,
    audioPitchOffset: 0.88,
  },
});
