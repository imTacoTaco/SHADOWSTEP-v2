/**
 * SHADOWSTEP — Interactive Tutorial Lobby State Machine & Arena Layout
 *
 * Pure, unit-tested progression tracker and training layout for the interactive
 * 3D Tutorial Lobby where players practice every mechanic (Movement/Dash, Primary Combo,
 * RMB Special, unique E Signature Skills, unique F Ultimates, and live 1–7 Weapon Switching)
 * against auto-respawning Holographic Training Dummies.
 */

import type { Vec3, WeaponId } from './types';

export type TutorialStepId =
  | 'move_dash'
  | 'primary_combo'
  | 'special_rmb'
  | 'signature_e'
  | 'ultimate_f'
  | 'switch_weapon';

export interface TutorialStepDefinition {
  readonly id: TutorialStepId;
  readonly index: number;
  readonly keyHint: string;
  readonly title: string;
  readonly instruction: string;
  readonly targetCount: number;
}

export interface TutorialStepProgress {
  readonly id: TutorialStepId;
  readonly keyHint: string;
  readonly title: string;
  readonly instruction: string;
  readonly current: number;
  readonly target: number;
  readonly completed: boolean;
}

export interface TutorialLobbySnapshot {
  readonly active: boolean;
  readonly steps: readonly TutorialStepProgress[];
  readonly completedCount: number;
  readonly totalSteps: number;
  readonly allCompleted: boolean;
  readonly activeStepId: TutorialStepId | null;
  readonly triedWeapons: readonly WeaponId[];
  readonly totalDamageDealt: number;
  readonly dummiesDefeated: number;
}

export interface TutorialDummySpawn {
  readonly id: string;
  readonly label: string;
  readonly position: Readonly<Vec3>;
  readonly maxHp: number;
}

/**
 * Unobstructed training formation in the south courtyard of The Anchor hall
 * (completely clear of the central core pedestal at z = -1.6 and structural columns at x = ±6.4).
 */
export const TUTORIAL_PLAYER_SPAWN: Readonly<{ x: number; y: number; z: number; yaw: number }> =
  Object.freeze({
    x: 0,
    y: 0,
    z: 10.2,
    yaw: 0,
  });

export const TUTORIAL_DUMMY_SPAWNS: readonly TutorialDummySpawn[] = Object.freeze([
  {
    id: 'tutorial_dummy_center',
    label: 'TRAINING DUMMY',
    position: { x: 0, y: 0, z: 2.4 },
    maxHp: 220,
  },
  {
    id: 'tutorial_dummy_left',
    label: 'FLANK DUMMY',
    position: { x: -3.6, y: 0, z: 3.6 },
    maxHp: 220,
  },
  {
    id: 'tutorial_dummy_right',
    label: 'FLANK DUMMY',
    position: { x: 3.6, y: 0, z: 3.6 },
    maxHp: 220,
  },
]);

export const TUTORIAL_WEAPON_HOTKEYS: Readonly<Record<string, WeaponId>> = Object.freeze({
  Digit1: 'spectral_daggers',
  Digit2: 'phase_blade',
  Digit3: 'void_bow',
  Digit4: 'resonance_staff',
  Digit5: 'gravebreaker',
  Digit6: 'void_reapers',
  Digit7: 'rift_scythe',
});

export const TUTORIAL_WEAPON_ORDER: readonly WeaponId[] = Object.freeze([
  'spectral_daggers',
  'phase_blade',
  'void_bow',
  'resonance_staff',
  'gravebreaker',
  'void_reapers',
  'rift_scythe',
]);

export const TUTORIAL_STEPS: readonly TutorialStepDefinition[] = Object.freeze([
  {
    id: 'move_dash',
    index: 1,
    keyHint: 'WASD + SPACE',
    title: 'Move & Multi-Dash',
    instruction: 'Use WASD to move and press Space / Shift to Shadow Dash.',
    targetCount: 1,
  },
  {
    id: 'primary_combo',
    index: 2,
    keyHint: 'LMB',
    title: 'Primary Combo / Spells',
    instruction: 'Land 3 primary hits or arcane spells on a Training Dummy.',
    targetCount: 3,
  },
  {
    id: 'special_rmb',
    index: 3,
    keyHint: 'RMB',
    title: 'Weapon Special',
    instruction: 'Use your weapon Special (RMB) — e.g. Blade Throw Mark, Volley, or Vortex.',
    targetCount: 1,
  },
  {
    id: 'signature_e',
    index: 4,
    keyHint: 'E',
    title: 'Unique E Skill',
    instruction: 'Press E to unleash your equipped weapon’s bespoke Signature Skill.',
    targetCount: 1,
  },
  {
    id: 'ultimate_f',
    index: 5,
    keyHint: 'F',
    title: 'Weapon Ultimate',
    instruction: 'Press F to activate your weapon’s unique Ultimate (auto-refills here!).',
    targetCount: 1,
  },
  {
    id: 'switch_weapon',
    index: 6,
    keyHint: '1–7',
    title: 'Try Another Weapon',
    instruction: 'Press 1–7 to live-swap weapons and test another stance & skill kit.',
    targetCount: 1,
  },
]);

export interface TutorialLobbyState {
  active: boolean;
  initialWeapon: WeaponId;
  counts: Record<TutorialStepId, number>;
  triedWeapons: Set<WeaponId>;
  totalDamageDealt: number;
  dummiesDefeated: number;
  dummyRespawnTimers: Map<string, number>;
  ultimateAutoRefillTimer: number;
}

export type TutorialEvent =
  | { type: 'dash' }
  | { type: 'primary_hit'; damage?: number }
  | { type: 'special_rmb' }
  | { type: 'signature_e' }
  | { type: 'ultimate_f' }
  | { type: 'switch_weapon'; weaponId: WeaponId }
  | { type: 'damage'; amount: number }
  | { type: 'dummy_defeated'; dummyId: string };

export const TUTORIAL_DUMMY_RESPAWN_SEC = 1.15;
export const TUTORIAL_ULT_REFILL_DELAY_SEC = 1.4;

export function createInitialTutorialLobbyState(
  initialWeapon: WeaponId = 'spectral_daggers'
): TutorialLobbyState {
  return {
    active: true,
    initialWeapon,
    counts: {
      move_dash: 0,
      primary_combo: 0,
      special_rmb: 0,
      signature_e: 0,
      ultimate_f: 0,
      switch_weapon: 0,
    },
    triedWeapons: new Set<WeaponId>([initialWeapon]),
    totalDamageDealt: 0,
    dummiesDefeated: 0,
    dummyRespawnTimers: new Map<string, number>(),
    ultimateAutoRefillTimer: 0,
  };
}

export function recordTutorialEvent(
  state: TutorialLobbyState,
  event: TutorialEvent
): { newlyCompletedStep: TutorialStepId | null } {
  if (!state.active) return { newlyCompletedStep: null };

  let newlyCompletedStep: TutorialStepId | null = null;
  const increment = (id: TutorialStepId, amount = 1) => {
    const def = TUTORIAL_STEPS.find((s) => s.id === id);
    if (!def) return;
    const prev = state.counts[id];
    const next = Math.min(def.targetCount, prev + amount);
    state.counts[id] = next;
    if (prev < def.targetCount && next >= def.targetCount) {
      newlyCompletedStep = id;
    }
  };

  switch (event.type) {
    case 'dash':
      increment('move_dash', 1);
      break;
    case 'primary_hit':
      increment('primary_combo', 1);
      if (event.damage && event.damage > 0) {
        state.totalDamageDealt += Math.round(event.damage);
      }
      break;
    case 'special_rmb':
      increment('special_rmb', 1);
      break;
    case 'signature_e':
      increment('signature_e', 1);
      break;
    case 'ultimate_f':
      increment('ultimate_f', 1);
      break;
    case 'switch_weapon':
      state.triedWeapons.add(event.weaponId);
      if (event.weaponId !== state.initialWeapon || state.triedWeapons.size >= 2) {
        increment('switch_weapon', 1);
      }
      break;
    case 'damage':
      if (event.amount > 0) {
        state.totalDamageDealt += Math.round(event.amount);
      }
      break;
    case 'dummy_defeated':
      state.dummiesDefeated += 1;
      state.dummyRespawnTimers.set(event.dummyId, TUTORIAL_DUMMY_RESPAWN_SEC);
      break;
  }

  return { newlyCompletedStep };
}

export function stepTutorialDummyRespawns(
  state: TutorialLobbyState,
  dt: number
): string[] {
  if (!state.active || state.dummyRespawnTimers.size === 0) return [];
  const respawnIds: string[] = [];
  for (const [id, remaining] of state.dummyRespawnTimers.entries()) {
    const next = remaining - Math.max(0, dt);
    if (next <= 0) {
      state.dummyRespawnTimers.delete(id);
      respawnIds.push(id);
    } else {
      state.dummyRespawnTimers.set(id, next);
    }
  }
  return respawnIds;
}

export function snapshotTutorialLobbyState(
  state: TutorialLobbyState | null
): TutorialLobbySnapshot | null {
  if (!state || !state.active) return null;
  let completedCount = 0;
  let activeStepId: TutorialStepId | null = null;
  const steps: TutorialStepProgress[] = TUTORIAL_STEPS.map((def) => {
    const current = Math.min(def.targetCount, state.counts[def.id] ?? 0);
    const completed = current >= def.targetCount;
    if (completed) {
      completedCount += 1;
    } else if (activeStepId === null) {
      activeStepId = def.id;
    }
    return {
      id: def.id,
      keyHint: def.keyHint,
      title: def.title,
      instruction: def.instruction,
      current,
      target: def.targetCount,
      completed,
    };
  });

  return {
    active: true,
    steps,
    completedCount,
    totalSteps: TUTORIAL_STEPS.length,
    allCompleted: completedCount >= TUTORIAL_STEPS.length,
    activeStepId,
    triedWeapons: Array.from(state.triedWeapons),
    totalDamageDealt: state.totalDamageDealt,
    dummiesDefeated: state.dummiesDefeated,
  };
}
