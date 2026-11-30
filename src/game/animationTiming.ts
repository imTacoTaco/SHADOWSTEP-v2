/**
 * Pure animation timing & foot-contact synchronization helpers for SHADOWSTEP.
 * Decoupled from Three.js / WebGL so cadence & contact invariants are deterministically unit-tested.
 */

export type LocomotionTier = 'Idle' | 'Walk' | 'Run' | 'Sprint';

export interface FootContactResult {
  triggered: boolean;
  foot: 'left' | 'right' | null;
}

/**
 * Normalized foot-contact phases extracted directly from ual_humanoid.glb ankle/foot bone tracks:
 * - Walk_Loop / Walk_Formal_Loop (1.333s): left foot plants at 0.18, right foot at 0.68
 * - Jog_Fwd_Loop (0.917s): left foot plants at 0.04, right foot at 0.57
 * - Sprint_Loop (0.667s): left foot plants at 0.04, right foot at 0.54
 */
export const LOCOMOTION_FOOT_CONTACTS: Record<Exclude<LocomotionTier, 'Idle'>, readonly [number, number]> = {
  Walk: [0.18, 0.68],
  Run: [0.04, 0.57],
  Sprint: [0.04, 0.54],
};

/**
 * Selects the appropriate 3-tier grounded locomotion animation clip from horizontal speed
 * with subtle hysteresis so transitions between Idle / Walk / Run / Sprint never chatter.
 */
export function selectLocomotionTier(
  horizSpeed: number,
  currentTier: LocomotionTier,
  isSprintingInput: boolean
): LocomotionTier {
  // Stop threshold with hysteresis
  if (horizSpeed < 0.35 || (currentTier === 'Idle' && horizSpeed < 0.52)) {
    return 'Idle';
  }

  // Sprint band (actual sprint velocity or sprint key actively accelerating past run speed)
  if (horizSpeed >= 7.5 || (currentTier === 'Sprint' && horizSpeed >= 6.8 && isSprintingInput)) {
    return 'Sprint';
  }

  // Run (Jog_Fwd_Loop) band — matches SHADOWSTEP's 6.2 m/s agile base movement cleanly without skating
  if (horizSpeed >= 3.1 || (currentTier === 'Run' && horizSpeed >= 2.5)) {
    return 'Run';
  }

  return 'Walk';
}

/**
 * Computes playback speed multiplier matching physical horizontal ground velocity
 * to each UAL locomotion clip's natural stride speed, preventing foot sliding.
 */
export function computeLocomotionPlaybackRate(tier: LocomotionTier, horizSpeed: number): number {
  switch (tier) {
    case 'Walk':
      return Math.max(0.75, Math.min(1.4, horizSpeed / 2.25));
    case 'Run':
      return Math.max(0.85, Math.min(1.38, horizSpeed / 5.4));
    case 'Sprint':
      return Math.max(0.95, Math.min(1.42, horizSpeed / 8.6));
    case 'Idle':
    default:
      return 1.0;
  }
}

/**
 * Returns true if normalized phase [0, 1) crossed target phase `contact` moving forward
 * (handles wrap-around cleanly across 1.0 -> 0.0).
 */
export function crossedNormalizedPhase(prevPhase: number, nextPhase: number, contact: number): boolean {
  const p = ((prevPhase % 1) + 1) % 1;
  const n = ((nextPhase % 1) + 1) % 1;
  if (Math.abs(n - p) < 1e-6) return false;
  if (n > p) {
    return p < contact && contact <= n;
  }
  // Wrapped across 1 -> 0 boundary
  return contact > p || contact <= n;
}

/**
 * Checks whether advancing an active locomotion clip from `prevPhase` to `nextPhase`
 * crossed either the left or right foot-plant contact frame.
 */
export function detectFootContact(
  tier: LocomotionTier,
  prevPhase: number,
  nextPhase: number
): FootContactResult {
  if (tier === 'Idle') {
    return { triggered: false, foot: null };
  }
  const [leftContact, rightContact] = LOCOMOTION_FOOT_CONTACTS[tier];
  if (crossedNormalizedPhase(prevPhase, nextPhase, leftContact)) {
    return { triggered: true, foot: 'left' };
  }
  if (crossedNormalizedPhase(prevPhase, nextPhase, rightContact)) {
    return { triggered: true, foot: 'right' };
  }
  return { triggered: false, foot: null };
}
