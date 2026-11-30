export type LowHpTier = 'none' | 'warning' | 'critical' | 'mortal';

export interface LowHpFxParams {
  active: boolean;
  intensity: number;
  criticalTier: LowHpTier;
  vignetteBaseOpacity: number;
  vignettePulseOpacity: number;
  vignetteSpreadPx: number;
  vignetteInnerClearPct: number;
  pulseDurationSec: number;
  aberrationShiftPx: number;
  aberrationOpacity: number;
  hudTextSplitPx: number;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Computes screen-space vignette pulse and chromatic aberration parameters
 * proportionally to the player's current normalized `lowHpIntensity` (0..1).
 *
 * Designed to intensify viscerally as vitality drops while preserving clear
 * central combat readability (`vignetteInnerClearPct >= 46`).
 */
export function computeLowHpFxParams(rawIntensity: number): LowHpFxParams {
  const intensity = clamp01(rawIntensity);
  if (intensity <= 0.001) {
    return {
      active: false,
      intensity: 0,
      criticalTier: 'none',
      vignetteBaseOpacity: 0,
      vignettePulseOpacity: 0,
      vignetteSpreadPx: 0,
      vignetteInnerClearPct: 64,
      pulseDurationSec: 1.6,
      aberrationShiftPx: 0,
      aberrationOpacity: 0,
      hudTextSplitPx: 0,
    };
  }

  // Smooth perceptual curve so early low-HP (<30 HP) is immediately legible and ramps steeply near death
  const eased = Math.pow(intensity, 0.85);
  const urgent = Math.pow(intensity, 1.15);

  const criticalTier: LowHpTier =
    intensity >= 0.72 ? 'mortal' : intensity >= 0.35 ? 'critical' : 'warning';

  const vignetteBaseOpacity = Number((0.18 + eased * 0.44).toFixed(3));
  const vignettePulseOpacity = Number((0.14 + urgent * 0.42).toFixed(3));
  const vignetteSpreadPx = Math.round(88 + eased * 102);
  // Keep central 46%..62% viewport clear so enemy telegraphs stay readable
  const vignetteInnerClearPct = Math.round(62 - eased * 16);
  // Faster heartbeat pulse as vitality approaches 0 (1.55s -> 0.68s)
  const pulseDurationSec = Number((1.55 - eased * 0.87).toFixed(2));
  // Horizontal crimson/cyan edge split (1.5px -> 8.5px)
  const aberrationShiftPx = Number((1.5 + urgent * 7.0).toFixed(2));
  const aberrationOpacity = Number((0.16 + eased * 0.52).toFixed(3));
  const hudTextSplitPx = Number((0.6 + urgent * 2.2).toFixed(2));

  return {
    active: true,
    intensity,
    criticalTier,
    vignetteBaseOpacity,
    vignettePulseOpacity,
    vignetteSpreadPx,
    vignetteInnerClearPct,
    pulseDurationSec,
    aberrationShiftPx,
    aberrationOpacity,
    hudTextSplitPx,
  };
}
