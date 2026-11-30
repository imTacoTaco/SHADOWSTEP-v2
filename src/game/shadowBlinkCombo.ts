import type { ChoreographyId } from './weaponChoreography';

export interface ShadowBlinkComboStage {
  readonly index: 1 | 2 | 3;
  readonly name: string;
  /** Seconds after Blink arrival when this strike fires. */
  readonly atSec: number;
  /** Animation/choreography duration for this strike. */
  readonly durationSec: number;
  readonly damage: number;
  readonly poiseDamage: number;
  readonly knockback: number;
  readonly hitstop: number;
  readonly shake: number;
  readonly cleaveRadius: number;
  /** True only on the finisher so Stages 1-2 keep the Spectral Mark primed for detonation. */
  readonly consumesMark: boolean;
  readonly choreoId: ChoreographyId;
  readonly clipName: 'BlinkArrive' | 'Attack2' | 'Attack3';
  readonly popupTag: string;
}

export const SHADOW_BLINK_COMBO_STAGES: readonly [
  ShadowBlinkComboStage,
  ShadowBlinkComboStage,
  ShadowBlinkComboStage,
] = Object.freeze([
  {
    index: 1,
    name: 'Shadow Backstab',
    atSec: 0.0,
    durationSec: 0.14,
    damage: 14,
    poiseDamage: 18,
    knockback: 0.45,
    hitstop: 0.028,
    shake: 0.16,
    cleaveRadius: 2.5,
    consumesMark: false,
    choreoId: 'blink_combo_1',
    clipName: 'BlinkArrive',
    popupTag: 'SHADOW CUT',
  },
  {
    index: 2,
    name: 'Phantom Cyclone',
    atSec: 0.13,
    durationSec: 0.15,
    damage: 18,
    poiseDamage: 24,
    knockback: 0.65,
    hitstop: 0.032,
    shake: 0.22,
    cleaveRadius: 3.1,
    consumesMark: false,
    choreoId: 'blink_combo_2',
    clipName: 'Attack2',
    popupTag: 'PHANTOM SPIN',
  },
  {
    index: 3,
    name: 'Umbral X-Detonation',
    atSec: 0.27,
    durationSec: 0.22,
    damage: 26,
    poiseDamage: 40,
    knockback: 5.8,
    hitstop: 0.068,
    shake: 0.42,
    cleaveRadius: 3.5,
    consumesMark: true,
    choreoId: 'blink_combo_3',
    clipName: 'Attack3',
    popupTag: 'SHADOW FINISHER',
  },
]);

export const SHADOW_BLINK_COMBO_TOTAL_DURATION = 0.48;

export interface ShadowBlinkComboState {
  targetId: string;
  blinkSeq: number;
  elapsed: number;
  nextStageIndex: number;
}

export function createShadowBlinkComboState(
  targetId: string,
  blinkSeq: number
): ShadowBlinkComboState {
  return {
    targetId,
    blinkSeq,
    elapsed: 0,
    nextStageIndex: 0,
  };
}

export interface ShadowBlinkComboStepResult {
  readonly triggeredStages: readonly ShadowBlinkComboStage[];
  readonly finished: boolean;
}

/**
 * Advances the active Shadow Blink arrival combo timer and returns every combo strike
 * whose timestamp has been reached. Deterministic and safe for variable frame rates.
 */
export function stepShadowBlinkCombo(
  state: ShadowBlinkComboState,
  dt: number
): ShadowBlinkComboStepResult {
  const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  state.elapsed += safeDt;

  const triggeredStages: ShadowBlinkComboStage[] = [];
  while (
    state.nextStageIndex < SHADOW_BLINK_COMBO_STAGES.length &&
    state.elapsed >= SHADOW_BLINK_COMBO_STAGES[state.nextStageIndex].atSec
  ) {
    triggeredStages.push(SHADOW_BLINK_COMBO_STAGES[state.nextStageIndex]);
    state.nextStageIndex += 1;
  }

  const finished =
    state.nextStageIndex >= SHADOW_BLINK_COMBO_STAGES.length &&
    state.elapsed >= SHADOW_BLINK_COMBO_TOTAL_DURATION;

  return { triggeredStages, finished };
}

export interface ThrowMarkDecisionParams {
  currentMarkedId: string | null;
  hitEnemyId: string;
  bladeIndex: number;
  bladeCount: number;
  /** Number of distinct enemies hit so far by this throw cast (1 on the first hit). */
  castHitCount: number;
}

/**
 * Determines whether a Throw blade impact should apply/update Spectral Mark on `hitEnemyId`.
 * Guarantees that throwing blades ALWAYS marks an enemy when any blade connects:
 * - The first enemy hit by a throw always receives the mark (allowing effortless target switching).
 * - The center blade always takes priority if multiple enemies are hit in one fan throw.
 * - Any hit marks immediately if no enemy is currently marked.
 */
export function shouldApplyThrowMark(params: ThrowMarkDecisionParams): boolean {
  const centerIndex = Math.floor(Math.max(1, params.bladeCount) / 2);
  if (params.currentMarkedId === null) return true;
  if (params.castHitCount <= 1) return true;
  if (params.bladeIndex === centerIndex) return true;
  return params.currentMarkedId === params.hitEnemyId;
}
