/**
 * Pure deterministic geometry, silhouette, and secondary-motion math helpers
 * for the SHADOWSTEP 3D streetwear protagonist model.
 *
 * Kept Three.js-free so every profile invariant (sole grounding, hair taper,
 * asymmetric hem drape, and bounded secondary motion) is fast and directly unit-tested.
 */

export interface HairCrossSectionPoint {
  side: number;
  normal: number;
}

export interface SecondaryMotionPose {
  thighStrapPitch: number;
  thighStrapRoll: number;
  drawstringPitch: number;
  drawstringSway: number;
  corePulse: number;
}

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Computes a smooth 6-point sculpted ribbon cross-section for a stylized 3D hair lock
 * at normalized curve parameter t in [0, 1].
 * Produces a soft convex outer crown ridge, tapered side edges, and a flat inner backing
 * that hugs the cranium — eliminating chunky low-poly diamond wedges.
 */
export function computeHairRibbonCrossSection(
  t: number,
  widthBase: number,
  thicknessBase: number
): HairCrossSectionPoint[] {
  const clampedT = Math.max(0, Math.min(1, t));
  // Gentle swell near root (t ~ 0.18), then clean stylized taper to a sharp tip at t = 1
  const profile =
    clampedT < 0.18
      ? 0.78 + (clampedT / 0.18) * 0.22
      : Math.pow(Math.max(0, 1 - (clampedT - 0.18) / 0.82), 0.76);

  const w = widthBase * Math.max(0.025, profile);
  const h = thicknessBase * Math.max(0.025, profile);

  // 6-vertex sculpted ribbon loop ordered around the perimeter (CCW)
  return [
    { side: -w, normal: -h * 0.10 }, // Left tapered edge
    { side: -w * 0.48, normal: h * 0.78 }, // Left bevel cheek
    { side: 0, normal: h * 1.06 }, // Sculpted central ridge
    { side: w * 0.48, normal: h * 0.78 }, // Right bevel cheek
    { side: w, normal: -h * 0.10 }, // Right tapered edge
    { side: 0, normal: -h * 0.56 }, // Soft inner underside
  ];
}

/**
 * Computes radial (x, z) contour for a hoodie torso ring vertex at angle theta
 * (theta = 0 is +Z front center, theta = PI is -Z back center, ±PI/2 are sides).
 * Incorporates subtle front zipper channel, athletic upper-back spine channel,
 * and multi-harmonic natural heavyweight fleece folds.
 */
export function computeHoodieRingPoint(
  theta: number,
  ringIndex: number,
  ringRatio: number,
  rx: number,
  rzFront: number,
  rzBack: number,
  zOffset: number,
  foldAmp: number,
  foldFreq: number
): { x: number; z: number } {
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  // Front center zipper channel indentation
  const zipCrease = cosT > 0.90 ? -(cosT - 0.90) * 0.048 : 0;

  // Subtle athletic back spine hollow across upper/mid back (visible in 3rd-person view!)
  const backWeight = Math.max(0, -cosT - 0.86) / 0.14;
  const upperMidMask = Math.sin(Math.max(0, Math.min(1, ringRatio)) * Math.PI);
  const spineChannel = backWeight * upperMidMask * 0.008;

  // Multi-harmonic soft cloth drape fold (avoids repetitive sine-wave corrugated look)
  const primaryFold = Math.sin(theta * foldFreq + ringIndex * 0.52) * foldAmp;
  const secondaryFold = Math.cos(theta * (foldFreq - 2) - ringIndex * 0.37) * (foldAmp * 0.35);
  const fold = primaryFold + secondaryFold;

  const rz = cosT >= 0 ? rzFront : rzBack;
  const x = sinT * (rx + fold);
  const z = zOffset + cosT * (rz + fold) + zipCrease + spineChannel;

  return { x, z };
}

/**
 * Computes the vertical drop of the layered off-white streetwear undershirt hem
 * around the waist (theta = 0 front, PI back, ±PI/2 sides).
 * Creates an authentic curved split-hem scoop (slightly longer at back and front,
 * subtle side-vent notches at the hips) instead of a rigid horizontal cylinder band.
 */
export function computeWhiteTeeHemY(theta: number, baseY: number, hemDepth: number): number {
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  // Side-vent lift near ±PI/2 where |sinT| approaches 1
  const sideNotch = Math.pow(Math.abs(sinT), 4) * 0.018 * hemDepth;
  // Subtle streetwear drop-tail scoop in back (-Z, cosT < 0)
  const backDrop = Math.max(0, -cosT) * 0.014 * hemDepth;
  // Gentle soft ripple around hem edge
  const ripple = Math.sin(theta * 5 + 0.4) * 0.003 * hemDepth;

  return baseY + sideNotch - backDrop + ripple;
}

/**
 * Generates an anatomical sneaker sole contour in the X-Z plane (with X = lateral width,
 * Y = forward Z axis in shape space before rotation) so high-top outsoles and midsoles
 * have a sleek curved streetwear silhouette instead of rectangular boxes.
 * Returned points are centered around x = 0 with z in [zBack, zFront].
 */
export function computeSneakerSoleContour(
  side: 1 | -1,
  halfWidth: number,
  zBack: number,
  zFront: number
): Point2D[] {
  const len = zFront - zBack;
  // Medial (inner) side has a slight arch waist indent; lateral (outer) side stays slightly fuller
  const medialSign = -side;
  const lateralSign = side;

  return [
    // Heel center back
    { x: 0, y: zBack },
    // Lateral heel corner
    { x: lateralSign * halfWidth * 0.86, y: zBack + len * 0.05 },
    // Lateral mid-heel
    { x: lateralSign * halfWidth * 0.96, y: zBack + len * 0.24 },
    // Lateral midfoot (slight athletic taper)
    { x: lateralSign * halfWidth * 0.93, y: zBack + len * 0.46 },
    // Lateral forefoot flare (chunky streetwear sole)
    { x: lateralSign * halfWidth * 1.04, y: zBack + len * 0.72 },
    // Lateral toe curve
    { x: lateralSign * halfWidth * 0.82, y: zBack + len * 0.91 },
    // Toe tip (slightly shifted toward big toe on medial side)
    { x: medialSign * halfWidth * 0.14, y: zFront },
    // Medial toe curve
    { x: medialSign * halfWidth * 0.78, y: zBack + len * 0.90 },
    // Medial forefoot
    { x: medialSign * halfWidth * 0.96, y: zBack + len * 0.70 },
    // Medial arch waist indent
    { x: medialSign * halfWidth * 0.80, y: zBack + len * 0.44 },
    // Medial heel
    { x: medialSign * halfWidth * 0.90, y: zBack + len * 0.20 },
    // Medial heel corner
    { x: medialSign * halfWidth * 0.78, y: zBack + len * 0.05 },
  ];
}

/**
 * Computes bounded, zero-allocation secondary-motion sway angles and subtle emissive
 * backpack core pulse driven by elapsed time, locomotion intensity [0..1], and dash state.
 */
export function computeSecondaryMotionPose(
  elapsed: number,
  moveIntensity: number,
  isDashing: boolean,
  isAttacking: boolean
): SecondaryMotionPose {
  const speed = Math.max(0, Math.min(1, moveIntensity));
  const dashBoost = isDashing ? 1.0 : 0.0;

  // Dangling right-thigh crimson webbing strap lags behind locomotion & flutters gently
  const strideWave = Math.sin(elapsed * (3.2 + speed * 5.8));
  const secondaryFlutter = Math.cos(elapsed * 7.4) * 0.035 * (speed + dashBoost * 0.6);
  const thighStrapPitch = Math.max(
    -0.36,
    Math.min(0.42, speed * 0.16 + dashBoost * 0.22 + strideWave * (0.025 + speed * 0.085))
  );
  const thighStrapRoll = Math.max(
    -0.24,
    Math.min(0.24, 0.05 + Math.cos(elapsed * (2.6 + speed * 4.5)) * (0.018 + speed * 0.055) + secondaryFlutter)
  );

  // Front hoodie drawstrings swing very subtly (clamped tightly so they never clip into chest)
  const drawstringPitch = Math.max(
    -0.14,
    Math.min(0.18, speed * 0.06 + dashBoost * 0.09 + Math.sin(elapsed * 4.2 + 0.8) * (0.012 + speed * 0.035))
  );
  const drawstringSway = Math.max(
    -0.12,
    Math.min(0.12, Math.sin(elapsed * 3.1) * (0.014 + speed * 0.045))
  );

  // Calm technical cyan anomaly core pulse on backpack & wrist (boosts smoothly on dash/attack)
  const breath = 0.5 + 0.5 * Math.sin(elapsed * 2.4);
  const combatBoost = isDashing ? 0.55 : isAttacking ? 0.35 : 0.0;
  const corePulse = Math.max(0.45, Math.min(1.65, 0.72 + breath * 0.28 + combatBoost));

  return {
    thighStrapPitch,
    thighStrapRoll,
    drawstringPitch,
    drawstringSway,
    corePulse,
  };
}
