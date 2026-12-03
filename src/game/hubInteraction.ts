/**
 * SHADOWSTEP — M8.5A / M8.5B The Anchor Hub Interaction Framework & Records Formatter.
 *
 * Pure, reusable world interaction definitions and validation rules for the 3D safehouse:
 * - Stable station IDs, configurable world positions, interaction radii, and priorities
 * - Facing + proximity scoring so adjacent stations resolve unambiguously
 * - Modal open/close suppression and duplicate-interaction / duplicate-departure locks
 * - Persistent Records Terminal projection using strictly real PlayerProfile fields
 */

import type { HubInteractionPrompt, HubStationId, PlayerProfile, Vec3 } from './types';

export interface HubStationDefinition {
  readonly id: HubStationId;
  readonly title: string;
  readonly actionLabel: string;
  readonly subtitle: string;
  readonly position: Readonly<Vec3>;
  readonly interactRadius: number;
  readonly priority: number;
  readonly accentHex: string;
  readonly enabled: boolean;
}

/**
 * Authoritative physical coordinates for The Anchor underground safehouse stations.
 * Shared 1:1 between anchorHubBuilder.ts, anchorHubPhysics.ts, and hubInteraction.ts.
 */
export const ANCHOR_HUB_STATIONS: Readonly<Record<HubStationId, HubStationDefinition>> =
  Object.freeze({
    anchor_terminal: {
      id: 'anchor_terminal',
      title: 'Upgrades',
      actionLabel: 'Open',
      subtitle: 'Permanent stat upgrades',
      position: { x: -8.6, y: 0, z: -2.2 },
      interactRadius: 3.3,
      priority: 30,
      accentHex: '#38e8f2',
      enabled: true,
    },
    armory_rack: {
      id: 'armory_rack',
      title: 'Weapons',
      actionLabel: 'Open',
      subtitle: 'Switch weapons and charms',
      position: { x: 8.6, y: 0, z: -2.2 },
      interactRadius: 3.5,
      priority: 30,
      accentHex: '#7cecf4',
      enabled: true,
    },
    departure_gate: {
      id: 'departure_gate',
      title: 'Start Run',
      actionLabel: 'Enter',
      subtitle: 'Begin a 5-room run',
      position: { x: 0, y: 0.4, z: -13.6 },
      interactRadius: 4.1,
      priority: 40,
      accentHex: '#f43f5e',
      enabled: true,
    },
    records_terminal: {
      id: 'records_terminal',
      title: 'Archive & Lore',
      actionLabel: 'Open',
      subtitle: 'Run stats, guide, and decrypted lore',
      position: { x: -7.2, y: 0, z: 7.4 },
      interactRadius: 3.2,
      priority: 20,
      accentHex: '#b784f7',
      enabled: true,
    },
  });

export const ANCHOR_HUB_STATION_LIST: readonly HubStationDefinition[] = Object.freeze(
  Object.values(ANCHOR_HUB_STATIONS)
);

export interface HubInteractionState {
  activeModalStation: HubStationId | null;
  departureInProgress: boolean;
  departureTimer: number;
  departureDuration: number;
  interactCooldownTimer: number;
}

export function createInitialHubInteractionState(): HubInteractionState {
  return {
    activeModalStation: null,
    departureInProgress: false,
    departureTimer: 0,
    departureDuration: 0.85,
    interactCooldownTimer: 0,
  };
}

export function resetHubInteractionState(state: HubInteractionState): void {
  state.activeModalStation = null;
  state.departureInProgress = false;
  state.departureTimer = 0;
  state.interactCooldownTimer = 0;
}

export function isHubInputSuppressed(state: HubInteractionState): boolean {
  return state.activeModalStation !== null || state.departureInProgress;
}

/**
 * Evaluates which station (if any) the player can interact with based on proximity,
 * facing alignment, and station priority.
 */
export function resolveActiveHubStation(
  playerPos: Vec3,
  playerYaw: number,
  state: HubInteractionState,
  stations: readonly HubStationDefinition[] = ANCHOR_HUB_STATION_LIST
): HubInteractionPrompt | null {
  if (isHubInputSuppressed(state)) {
    return null;
  }

  const fwdX = -Math.sin(playerYaw);
  const fwdZ = -Math.cos(playerYaw);

  let best: { station: HubStationDefinition; score: number } | null = null;
  for (const station of stations) {
    if (!station.enabled) continue;
    const dx = station.position.x - playerPos.x;
    const dz = station.position.z - playerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > station.interactRadius) continue;

    // Gentle facing bonus (stations remain easy to trigger up close even at oblique angles)
    const dirDot = dist > 0.25 ? (dx * fwdX + dz * fwdZ) / dist : 1.0;
    if (dist > 1.7 && dirDot < -0.35) continue;

    const proximityScore = (1 - dist / station.interactRadius) * 20;
    const facingScore = Math.max(0, dirDot) * 8;
    const score = station.priority + proximityScore + facingScore;
    if (!best || score > best.score) {
      best = { station, score };
    }
  }

  if (!best) return null;
  const s = best.station;
  return {
    stationId: s.id,
    title: s.title,
    actionLabel: s.actionLabel,
    subtitle: s.subtitle,
    keyHint: 'E / F',
    accentHex: s.accentHex,
  };
}

/**
 * Safely triggers a station interaction with duplicate-trigger and departure locks.
 */
export function triggerHubStationInteraction(
  state: HubInteractionState,
  stationId: HubStationId
): { ok: boolean; kind: 'modal' | 'departure' | 'blocked' } {
  if (state.departureInProgress || state.activeModalStation !== null || state.interactCooldownTimer > 0) {
    return { ok: false, kind: 'blocked' };
  }

  if (stationId === 'departure_gate') {
    state.departureInProgress = true;
    state.departureTimer = 0;
    state.interactCooldownTimer = 0.35;
    return { ok: true, kind: 'departure' };
  }

  state.activeModalStation = stationId;
  state.interactCooldownTimer = 0.25;
  return { ok: true, kind: 'modal' };
}

export function closeHubStationModal(state: HubInteractionState): void {
  state.activeModalStation = null;
  state.interactCooldownTimer = 0.18;
}

export function stepHubInteractionState(
  state: HubInteractionState,
  dt: number
): { departureCompleted: boolean; transitionProgress: number } {
  if (state.interactCooldownTimer > 0) {
    state.interactCooldownTimer = Math.max(0, state.interactCooldownTimer - dt);
  }
  if (!state.departureInProgress) {
    return { departureCompleted: false, transitionProgress: 0 };
  }
  state.departureTimer += dt;
  const progress = Math.min(1, state.departureTimer / Math.max(0.1, state.departureDuration));
  if (state.departureTimer >= state.departureDuration) {
    state.departureInProgress = false;
    state.departureTimer = 0;
    return { departureCompleted: true, transitionProgress: 1 };
  }
  return { departureCompleted: false, transitionProgress: progress };
}

export interface AnchorRecordsViewModel {
  runsStarted: number;
  runsCompleted: number;
  runsFailed: number;
  bossesDefeated: number;
  enemiesDefeated: number;
  highestChamberReached: number;
  bestCompletionTimeSec: number | null;
  lifetimeResidue: number;
  currentResidue: number;
  discoveredEnemies: readonly string[];
  discoveredBoons: readonly string[];
}

/**
 * Projects strictly supported persistent PlayerProfile fields for the Records Terminal.
 * Never invents unsupported or mock statistics.
 */
export function buildAnchorRecordsViewModel(profile: PlayerProfile): AnchorRecordsViewModel {
  return {
    runsStarted: profile.runsStarted,
    runsCompleted: profile.runsCompleted,
    runsFailed: profile.runsFailed,
    bossesDefeated: profile.totalBossesDefeated,
    enemiesDefeated: profile.totalEnemiesDefeated,
    highestChamberReached: profile.highestChamberReached,
    bestCompletionTimeSec: profile.bestCompletionTimeSec,
    lifetimeResidue: profile.lifetimeAnomalyResidue,
    currentResidue: profile.anomalyResidue,
    discoveredEnemies: [...profile.discoveredEnemyTypes],
    discoveredBoons: [...profile.discoveredBoons],
  };
}
