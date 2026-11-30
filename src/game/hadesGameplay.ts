export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface HadesCameraConfig {
  yaw: number;
  pitch: number;
  combatDistance: number;
  hubDistance: number;
  fov: number;
  targetHeightOffset: number;
  lookAheadMax: number;
  lookAheadRatio: number;
  slowMoZoomDelta: number;
}

export const HADES_CAMERA_CONFIG: Readonly<HadesCameraConfig> = {
  yaw: 0.22,
  pitch: 0.86, // ~49.3 deg classic Hades 3/4 isometric pitch
  combatDistance: 17.2,
  hubDistance: 15.8,
  fov: 42,
  targetHeightOffset: 0.9,
  lookAheadMax: 1.65,
  lookAheadRatio: 0.22,
  slowMoZoomDelta: 2.35,
};

export interface HadesMovementTuning {
  baseRunSpeed: number;
  hubRunSpeed: number;
  accel: number;
  decel: number;
  dashSpeed: number;
  dashDuration: number;
  dashIFrames: number;
  dashCooldown: number;
  dashBufferWindow: number;
  dashStrikeCancelAfterSec: number;
}

export const HADES_MOVEMENT_TUNING: Readonly<HadesMovementTuning> = {
  baseRunSpeed: 8.6,
  hubRunSpeed: 8.2,
  accel: 56,
  decel: 50,
  dashSpeed: 20.8,
  dashDuration: 0.15,
  dashIFrames: 0.23,
  dashCooldown: 0.50,
  dashBufferWindow: 0.14,
  dashStrikeCancelAfterSec: 0.05,
};

export interface IsometricCameraInput {
  playerX: number;
  playerY: number;
  playerZ: number;
  cursorWorldX: number;
  cursorWorldZ: number;
  hasCursorTarget: boolean;
  isHub: boolean;
  slowMoFocus?: number; // 0..1
  yaw?: number;
  pitch?: number;
}

export interface IsometricCameraPose {
  cameraX: number;
  cameraY: number;
  cameraZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  distance: number;
  fov: number;
}

/**
 * Computes the classic Hades 3/4 isometric camera position and look-at target,
 * including subtle cursor look-ahead and chamber-clear slow-motion zoom-in.
 */
export function computeIsometricCameraPose(input: IsometricCameraInput): IsometricCameraPose {
  const yaw = input.yaw ?? HADES_CAMERA_CONFIG.yaw;
  const pitch = input.pitch ?? HADES_CAMERA_CONFIG.pitch;
  const slowMo = Math.max(0, Math.min(1, input.slowMoFocus ?? 0));

  let lookAheadX = 0;
  let lookAheadZ = 0;
  if (input.hasCursorTarget) {
    const dx = input.cursorWorldX - input.playerX;
    const dz = input.cursorWorldZ - input.playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.05) {
      const scaled = Math.min(HADES_CAMERA_CONFIG.lookAheadMax, dist * HADES_CAMERA_CONFIG.lookAheadRatio);
      const dampen = 1 - slowMo * 0.65;
      lookAheadX = (dx / dist) * scaled * dampen;
      lookAheadZ = (dz / dist) * scaled * dampen;
    }
  }

  const baseDist = input.isHub ? HADES_CAMERA_CONFIG.hubDistance : HADES_CAMERA_CONFIG.combatDistance;
  const distance = baseDist - slowMo * HADES_CAMERA_CONFIG.slowMoZoomDelta;

  const targetX = input.playerX + lookAheadX;
  const targetY = input.playerY + HADES_CAMERA_CONFIG.targetHeightOffset;
  const targetZ = input.playerZ + lookAheadZ;

  const horizDist = Math.cos(pitch) * distance;
  const vertDist = Math.sin(pitch) * distance;

  return {
    cameraX: targetX + Math.sin(yaw) * horizDist,
    cameraY: targetY + vertDist,
    cameraZ: targetZ + Math.cos(yaw) * horizDist,
    targetX,
    targetY,
    targetZ,
    distance,
    fov: HADES_CAMERA_CONFIG.fov - slowMo * 3.0,
  };
}

export interface ThirdPersonCameraConfig {
  defaultPitch: number;
  minPitch: number;
  maxPitch: number;
  combatDistance: number;
  hubDistance: number;
  maxCrowdPullback: number;
  pivotHeight: number;
  shoulderOffset: number;
  lookAheadDist: number;
  fov: number;
  dashFovBoost: number;
  slowMoZoomDelta: number;
  slowMoFovDelta: number;
}

export const THIRD_PERSON_CAMERA_CONFIG: Readonly<ThirdPersonCameraConfig> = {
  defaultPitch: 0.25, // ~14.3 deg over-the-shoulder 3D action camera
  minPitch: -0.22,
  maxPitch: 0.72,
  combatDistance: 5.75,
  hubDistance: 4.95,
  maxCrowdPullback: 1.45,
  pivotHeight: 1.66,
  shoulderOffset: 0.44,
  lookAheadDist: 10.5,
  fov: 58,
  dashFovBoost: 3.4,
  slowMoZoomDelta: 1.15,
  slowMoFovDelta: 6.5,
};

export interface ThirdPersonCameraInput {
  playerX: number;
  playerY: number;
  playerZ: number;
  yaw: number;
  pitch: number;
  isHub: boolean;
  crowdPullback?: number;
  slowMoFocus?: number;
  isDashing?: boolean;
  maxUnobstructedDistance?: number;
}

export interface ThirdPersonCameraPose {
  pivotX: number;
  pivotY: number;
  pivotZ: number;
  cameraX: number;
  cameraY: number;
  cameraZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  backDirX: number;
  backDirY: number;
  backDirZ: number;
  desiredDistance: number;
  distance: number;
  fov: number;
}

/**
 * Computes a responsive 3D third-person over-the-shoulder action camera pose
 * with wall-occlusion distance clamping, crowd pullback, dash FOV punch,
 * and Hades-style chamber-clear slow-motion zoom-in.
 */
export function computeThirdPersonCameraPose(
  input: ThirdPersonCameraInput,
): ThirdPersonCameraPose {
  const cfg = THIRD_PERSON_CAMERA_CONFIG;
  const clampedPitch = Math.max(cfg.minPitch, Math.min(cfg.maxPitch, input.pitch));
  const slowMo = Math.max(0, Math.min(1, input.slowMoFocus ?? 0));
  const crowd = Math.max(0, Math.min(cfg.maxCrowdPullback, input.crowdPullback ?? 0));

  const rightX = Math.cos(input.yaw);
  const rightZ = -Math.sin(input.yaw);
  const pivotX = input.playerX + rightX * cfg.shoulderOffset;
  const pivotY = input.playerY + cfg.pivotHeight;
  const pivotZ = input.playerZ + rightZ * cfg.shoulderOffset;

  const cosPitch = Math.cos(clampedPitch);
  const backDirX = Math.sin(input.yaw) * cosPitch;
  const backDirY = Math.sin(clampedPitch);
  const backDirZ = Math.cos(input.yaw) * cosPitch;

  const baseDist = input.isHub ? cfg.hubDistance : cfg.combatDistance + crowd;
  const desiredDistance = Math.max(2.2, baseDist - slowMo * cfg.slowMoZoomDelta);
  const distance =
    input.maxUnobstructedDistance !== undefined
      ? Math.max(1.4, Math.min(desiredDistance, input.maxUnobstructedDistance))
      : desiredDistance;

  const cameraX = pivotX + backDirX * distance;
  const cameraY = Math.max(input.playerY + 0.55, pivotY + backDirY * distance);
  const cameraZ = pivotZ + backDirZ * distance;

  const targetX = pivotX - backDirX * cfg.lookAheadDist;
  const targetY = pivotY - backDirY * cfg.lookAheadDist;
  const targetZ = pivotZ - backDirZ * cfg.lookAheadDist;

  const fov =
    cfg.fov +
    (input.isDashing ? cfg.dashFovBoost : 0) -
    slowMo * cfg.slowMoFovDelta;

  return {
    pivotX,
    pivotY,
    pivotZ,
    cameraX,
    cameraY,
    cameraZ,
    targetX,
    targetY,
    targetZ,
    backDirX,
    backDirY,
    backDirZ,
    desiredDistance,
    distance,
    fov,
  };
}

/**
 * Converts screen-aligned WASD inputs (inputX: -1..1 right, inputZ: -1..1 forward/up)
 * into world XZ direction aligned to the isometric camera yaw.
 */
export function computeScreenSpaceMoveVector(
  inputRight: number,
  inputUp: number,
  camYaw: number,
): { x: number; z: number; length: number } {
  const fwdX = -Math.sin(camYaw);
  const fwdZ = -Math.cos(camYaw);
  const rightX = Math.cos(camYaw);
  const rightZ = -Math.sin(camYaw);

  const rawX = fwdX * inputUp + rightX * inputRight;
  const rawZ = fwdZ * inputUp + rightZ * inputRight;
  const len = Math.hypot(rawX, rawZ);
  if (len <= 1e-6) {
    return { x: 0, z: 0, length: 0 };
  }
  return { x: rawX / len, z: rawZ / len, length: len };
}

/**
 * Intersects a 3D world ray with a horizontal floor plane y = planeY.
 * Returns null if the ray is nearly parallel to the plane or points away from it.
 */
export function intersectRayWithFloorPlane(
  origin: Vec3Like,
  direction: Vec3Like,
  planeY: number,
): { x: number; y: number; z: number } | null {
  if (Math.abs(direction.y) < 1e-5) return null;
  const t = (planeY - origin.y) / direction.y;
  if (t <= 0 || t > 220) return null;
  return {
    x: origin.x + direction.x * t,
    y: planeY,
    z: origin.z + direction.z * t,
  };
}

export interface AimTargetCandidate {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface HadesCursorAimResult {
  dirX: number;
  dirZ: number;
  yaw: number;
  aimX: number;
  aimZ: number;
  snappedEnemyId: string | null;
}

/**
 * Computes Hades-style cursor aim direction from the player to the floor cursor point,
 * with subtle magnetic target snapping when the cursor hovers near an enemy or closely
 * along the player-to-cursor line.
 */
export function resolveHadesCursorAim(
  playerX: number,
  playerZ: number,
  cursorX: number,
  cursorZ: number,
  fallbackYaw: number,
  enemies: readonly AimTargetCandidate[],
  options?: {
    cursorSnapRadius?: number;
    maxAssistRange?: number;
    coneCosThreshold?: number;
  },
): HadesCursorAimResult {
  const cursorSnapRadius = options?.cursorSnapRadius ?? 1.85;
  const maxAssistRange = options?.maxAssistRange ?? 14.5;
  const coneCosThreshold = options?.coneCosThreshold ?? 0.965; // ~15 deg tight Hades snap cone

  const rawDx = cursorX - playerX;
  const rawDz = cursorZ - playerZ;
  const rawDist = Math.hypot(rawDx, rawDz);

  let baseDirX = Math.sin(fallbackYaw);
  let baseDirZ = Math.cos(fallbackYaw);
  if (rawDist > 0.12) {
    baseDirX = rawDx / rawDist;
    baseDirZ = rawDz / rawDist;
  }

  let bestEnemy: AimTargetCandidate | null = null;
  let bestScore = Infinity;

  for (const enemy of enemies) {
    const toEx = enemy.x - playerX;
    const toEz = enemy.z - playerZ;
    const distFromPlayer = Math.hypot(toEx, toEz);
    if (distFromPlayer < 0.05 || distFromPlayer > maxAssistRange) continue;

    const distToCursor = Math.hypot(enemy.x - cursorX, enemy.z - cursorZ);
    const snapLimit = cursorSnapRadius + enemy.radius;

    // Case 1: Cursor is directly over or right next to the enemy
    if (distToCursor <= snapLimit) {
      const score = distToCursor * 0.75;
      if (score < bestScore) {
        bestScore = score;
        bestEnemy = enemy;
      }
      continue;
    }

    // Case 2: Enemy is tightly aligned along the aim ray between player and cursor (melee assist)
    if (distFromPlayer <= Math.max(4.6, rawDist + 1.2)) {
      const dot = (toEx * baseDirX + toEz * baseDirZ) / distFromPlayer;
      if (dot >= coneCosThreshold) {
        const perpDist = Math.abs(toEx * -baseDirZ + toEz * baseDirX);
        if (perpDist <= 1.25 + enemy.radius) {
          const score = 1.6 + perpDist + distFromPlayer * 0.08;
          if (score < bestScore) {
            bestScore = score;
            bestEnemy = enemy;
          }
        }
      }
    }
  }

  if (bestEnemy) {
    const dx = bestEnemy.x - playerX;
    const dz = bestEnemy.z - playerZ;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    return {
      dirX,
      dirZ,
      yaw: Math.atan2(dirX, dirZ),
      aimX: bestEnemy.x,
      aimZ: bestEnemy.z,
      snappedEnemyId: bestEnemy.id,
    };
  }

  return {
    dirX: baseDirX,
    dirZ: baseDirZ,
    yaw: Math.atan2(baseDirX, baseDirZ),
    aimX: rawDist > 0.12 ? cursorX : playerX + baseDirX * 3.5,
    aimZ: rawDist > 0.12 ? cursorZ : playerZ + baseDirZ * 3.5,
    snappedEnemyId: null,
  };
}

export interface BackstabEvaluation {
  isBackstab: boolean;
  damageMultiplier: number;
}

/**
 * Evaluates Hades Backstab bonus (+50% damage) using the enemy-local front/back dot product
 * (where < 0 means attacker is behind the enemy's facing vector).
 */
export function evaluateBackstab(
  frontBackDot: number,
  options?: { eligible?: boolean; bonusMultiplier?: number; threshold?: number },
): BackstabEvaluation {
  const eligible = options?.eligible ?? true;
  const threshold = options?.threshold ?? -0.25;
  const bonusMultiplier = options?.bonusMultiplier ?? 1.5;

  if (!eligible || frontBackDot > threshold) {
    return { isBackstab: false, damageMultiplier: 1.0 };
  }
  return { isBackstab: true, damageMultiplier: bonusMultiplier };
}

export interface WallSlamEvaluation {
  triggered: boolean;
  bonusDamage: number;
  bonusPoise: number;
  nextCooldownSec: number;
}

/**
 * Evaluates Hades Wall Slam bonus damage when a knocked-back enemy collides with
 * a solid arena wall or pillar at sufficient impact speed.
 */
export function evaluateWallSlam(params: {
  collided: boolean;
  knockbackActive: boolean;
  impactSpeed: number;
  wallSlamCooldown: number;
  isBoss?: boolean;
}): WallSlamEvaluation {
  if (!params.collided || !params.knockbackActive || params.wallSlamCooldown > 0) {
    return { triggered: false, bonusDamage: 0, bonusPoise: 0, nextCooldownSec: params.wallSlamCooldown };
  }
  const minSpeed = 5.8;
  if (params.impactSpeed < minSpeed) {
    return { triggered: false, bonusDamage: 0, bonusPoise: 0, nextCooldownSec: params.wallSlamCooldown };
  }

  const speedFactor = Math.min(1, (params.impactSpeed - minSpeed) / 10.0);
  const rawDamage = Math.round(24 + speedFactor * 20);
  const bonusDamage = params.isBoss ? Math.round(rawDamage * 0.75) : rawDamage;
  return {
    triggered: true,
    bonusDamage,
    bonusPoise: params.isBoss ? 22 : 38,
    nextCooldownSec: 0.45,
  };
}

export interface NearMissDodgeEvaluation {
  triggered: boolean;
  hitstopSec: number;
  nextCooldownSec: number;
}

/**
 * Evaluates Hades-style Near-Miss / Perfect Dodge when an enemy strike or projectile
 * intersects the player during active dash i-frames.
 */
export function evaluateNearMissDodge(params: {
  isDashing: boolean;
  nearMissCooldown: number;
}): NearMissDodgeEvaluation {
  if (!params.isDashing || params.nearMissCooldown > 0) {
    return { triggered: false, hitstopSec: 0, nextCooldownSec: params.nearMissCooldown };
  }
  return {
    triggered: true,
    hitstopSec: 0.036,
    nextCooldownSec: 0.46,
  };
}

export interface ChamberClearSlowMoState {
  active: boolean;
  elapsedSec: number;
  durationSec: number;
  minTimeScale: number;
  currentTimeScale: number;
  focusWeight: number; // 0..1 smooth camera zoom weight
  pendingTrigger: 'chamber_clear' | 'arena_victory' | null;
}

export function createChamberClearSlowMoState(): ChamberClearSlowMoState {
  return {
    active: false,
    elapsedSec: 0,
    durationSec: 0.54,
    minTimeScale: 0.20,
    currentTimeScale: 1.0,
    focusWeight: 0,
    pendingTrigger: null,
  };
}

/**
 * Triggers the signature Hades chamber-clear slow-motion beat on the final kill
 * of a chamber or arena run before opening the Boon draft or Victory screen.
 */
export function triggerChamberClearSlowMo(
  state: ChamberClearSlowMoState,
  trigger: 'chamber_clear' | 'arena_victory',
  durationSec = 0.54,
): void {
  state.active = true;
  state.elapsedSec = 0;
  state.durationSec = Math.max(0.25, durationSec);
  state.minTimeScale = 0.20;
  state.currentTimeScale = state.minTimeScale;
  state.focusWeight = 0.25;
  state.pendingTrigger = trigger;
}

/**
 * Steps the chamber-clear slow-motion beat in real unscaled seconds.
 * Returns the pending trigger type on the exact frame the slow-mo finishes.
 */
export function stepChamberClearSlowMo(
  state: ChamberClearSlowMoState,
  realDt: number,
): { timeScale: number; focusWeight: number; completedTrigger: 'chamber_clear' | 'arena_victory' | null } {
  if (!state.active) {
    state.currentTimeScale = 1.0;
    state.focusWeight = Math.max(0, state.focusWeight - realDt * 4.5);
    return { timeScale: 1.0, focusWeight: state.focusWeight, completedTrigger: null };
  }

  state.elapsedSec += Math.max(0, realDt);
  const t = Math.min(1, state.elapsedSec / state.durationSec);

  // Hold deep slow-mo for the first 62%, then smoothly ease back toward 0.72 before modal pops
  if (t < 0.62) {
    state.currentTimeScale = state.minTimeScale;
  } else {
    const ease = (t - 0.62) / 0.38;
    const smooth = ease * ease * (3 - 2 * ease);
    state.currentTimeScale = state.minTimeScale + (0.78 - state.minTimeScale) * smooth;
  }

  // Smooth bell curve for isometric camera zoom-in during the final blow
  state.focusWeight = Math.sin(t * Math.PI);

  if (t >= 1) {
    const completed = state.pendingTrigger;
    state.active = false;
    state.pendingTrigger = null;
    state.currentTimeScale = 1.0;
    state.focusWeight = 0;
    return { timeScale: 1.0, focusWeight: 0, completedTrigger: completed };
  }

  return {
    timeScale: state.currentTimeScale,
    focusWeight: state.focusWeight,
    completedTrigger: null,
  };
}
