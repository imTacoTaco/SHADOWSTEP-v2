import type { ActiveWorldId, ColliderBox, ColliderCylinder, Vec3, WalkableZone } from './types';
import {
  ANCHOR_HUB_PILLARS,
  ANCHOR_HUB_WALKABLE_ZONES,
  ANCHOR_HUB_WALLS,
} from './anchorHubPhysics';
import {
  URBAN_GARAGE_PILLARS,
  URBAN_GARAGE_WALKABLE_ZONES,
  URBAN_GARAGE_WALLS,
} from './urbanGaragePhysics';
import {
  URBAN_SUBWAY_PILLARS,
  URBAN_SUBWAY_WALKABLE_ZONES,
  URBAN_SUBWAY_WALLS,
} from './urbanSubwayPhysics';
import {
  URBAN_ROOFTOP_PILLARS,
  URBAN_ROOFTOP_WALKABLE_ZONES,
  URBAN_ROOFTOP_WALLS,
} from './urbanRooftopPhysics';
import { NEW_URBAN_CHAMBERS_PHYSICS, isNewUrbanChamberId } from './urbanChambersPhysics';

export const FIXED_DT = 1 / 60;
export const PLAYER_RADIUS = 0.42;
export const PLAYER_HEIGHT = 1.78;
export const GRAVITY = -26.0;
export const STEP_UP_HEIGHT = 0.48;

export const PLAYER_SPAWN: Vec3 = { x: 0, y: 0, z: 48.0 };
export const SANCTUARY_GATE_POS: Vec3 = { x: 0, y: 2.4, z: -104.5 };
export const SANCTUM_BARRIER_Z = -60.6;

// Dynamic violet rune barrier blocking passage into Region 4 until the 3 Ancient Seals are attuned
export const SANCTUM_BARRIER_BOX: ColliderBox = {
  id: 'sanctum_barrier',
  minX: -5.4,
  maxX: 5.4,
  minY: 1.2,
  maxY: 11.0,
  minZ: SANCTUM_BARRIER_Z - 0.55,
  maxZ: SANCTUM_BARRIER_Z + 0.55,
  blocksCamera: false,
};

let sanctumBarrierSolid = true;
let activePhysicsWorld: ActiveWorldId = 'chapel';

export function setSanctumBarrierSolid(solid: boolean): void {
  sanctumBarrierSolid = solid;
}

export function isSanctumBarrierSolid(): boolean {
  return sanctumBarrierSolid;
}

export function setActivePhysicsWorld(world: ActiveWorldId): void {
  activePhysicsWorld = world;
}

export function getActivePhysicsWorld(): ActiveWorldId {
  return activePhysicsWorld;
}

function getActiveWalkableZones(): WalkableZone[] {
  if (activePhysicsWorld === 'anchor_hub') return ANCHOR_HUB_WALKABLE_ZONES;
  if (activePhysicsWorld === 'urban_garage') return URBAN_GARAGE_WALKABLE_ZONES;
  if (activePhysicsWorld === 'urban_subway') return URBAN_SUBWAY_WALKABLE_ZONES;
  if (activePhysicsWorld === 'urban_rooftop') return URBAN_ROOFTOP_WALKABLE_ZONES;
  if (isNewUrbanChamberId(activePhysicsWorld)) {
    return NEW_URBAN_CHAMBERS_PHYSICS[activePhysicsWorld].walkableZones;
  }
  return CHAPEL_WALKABLE_ZONES;
}

function getActivePillars(): ColliderCylinder[] {
  if (activePhysicsWorld === 'anchor_hub') return ANCHOR_HUB_PILLARS;
  if (activePhysicsWorld === 'urban_garage') return URBAN_GARAGE_PILLARS;
  if (activePhysicsWorld === 'urban_subway') return URBAN_SUBWAY_PILLARS;
  if (activePhysicsWorld === 'urban_rooftop') return URBAN_ROOFTOP_PILLARS;
  if (isNewUrbanChamberId(activePhysicsWorld)) {
    return NEW_URBAN_CHAMBERS_PHYSICS[activePhysicsWorld].pillars;
  }
  return CHAPEL_PILLARS;
}

function getActiveWalls(): ColliderBox[] {
  if (activePhysicsWorld === 'anchor_hub') return ANCHOR_HUB_WALLS;
  if (activePhysicsWorld === 'urban_garage') return URBAN_GARAGE_WALLS;
  if (activePhysicsWorld === 'urban_subway') return URBAN_SUBWAY_WALLS;
  if (activePhysicsWorld === 'urban_rooftop') return URBAN_ROOFTOP_WALLS;
  if (isNewUrbanChamberId(activePhysicsWorld)) {
    return NEW_URBAN_CHAMBERS_PHYSICS[activePhysicsWorld].walls;
  }
  return CHAPEL_WALLS;
}

function isDynamicSanctumBarrierActive(): boolean {
  return activePhysicsWorld === 'chapel' && sanctumBarrierSolid;
}

/**
 * Shared architectural dimensions and walkable/blocking geometry for THE BROKEN CHAPEL
 * (4 continuous interconnected regions from South Z=+54.5 to North Z=-107.0).
 * Both the 3D scene builder and fixed-timestep physics consume these exact coordinates
 * so visual geometry and physical colliders align 1:1.
 * Shattered Cloister (crossing_main & CHAPEL_PILLARS[0..9]) preserves exact coordinates
 * so replayable Mixed Trials A-D remain 100% intact.
 */
export const CHAPEL_WALKABLE_ZONES: WalkableZone[] = [
  // === REGION 1: THE FORSAKEN ENTRANCE (Z: +54.5 .. +10.5, y = 0) ===
  { id: 'entrance_portico', minX: -9.5, maxX: 9.5, minZ: 30.5, maxZ: 54.5, y: 0 },
  { id: 'ossuary_alcove', minX: -16.4, maxX: -9.0, minZ: 33.4, maxZ: 42.6, y: 0 },
  { id: 'narthex', minX: -8.0, maxX: 8.0, minZ: 19.5, maxZ: 31.2, y: 0 },
  { id: 'nave_bridge', minX: -5.0, maxX: 5.0, minZ: 9.5, maxZ: 20.5, y: 0 },

  // === REGION 2: THE SHATTERED CLOISTER (Z: +10.5 .. -17.8, y = 0 & y = 1.6) ===
  { id: 'crossing_main', minX: -16.5, maxX: 16.5, minZ: -15.5, maxZ: 10.5, y: 0 },
  { id: 'west_gallery', minX: -16.4, maxX: -11.4, minZ: -11.0, maxZ: 3.5, y: 1.6 },
  {
    id: 'west_ramp',
    minX: -15.8,
    maxX: -12.0,
    minZ: 3.2,
    maxZ: 7.8,
    y: 0,
    rampAxis: 'z',
    yStart: 1.6,
    yEnd: 0,
  },
  {
    id: 'west_ramp_north',
    minX: -15.8,
    maxX: -12.0,
    minZ: -14.2,
    maxZ: -10.8,
    y: 0,
    rampAxis: 'z',
    yStart: 0,
    yEnd: 1.6,
  },
  { id: 'east_gallery', minX: 11.4, maxX: 16.4, minZ: -11.0, maxZ: 3.5, y: 1.6 },
  {
    id: 'east_ramp',
    minX: 12.0,
    maxX: 15.8,
    minZ: 3.2,
    maxZ: 7.8,
    y: 0,
    rampAxis: 'z',
    yStart: 1.6,
    yEnd: 0,
  },
  {
    id: 'east_ramp_north',
    minX: 12.0,
    maxX: 15.8,
    minZ: -14.2,
    maxZ: -10.8,
    y: 0,
    rampAxis: 'z',
    yStart: 0,
    yEnd: 1.6,
  },
  { id: 'east_reliquary_bridge', minX: 15.8, maxX: 19.4, minZ: -7.1, maxZ: -2.7, y: 1.6 },
  { id: 'east_reliquary_balcony', minX: 18.8, maxX: 25.4, minZ: -10.2, maxZ: 0.4, y: 1.6 },

  // === REGION 2 -> 3 STAIRS & REGION 3: THE HOLLOW SANCTUM (Z: -17.8 .. -61.0, y = 1.2) ===
  {
    id: 'sanctuary_stairs',
    minX: -6.2,
    maxX: 6.2,
    minZ: -17.8,
    maxZ: -14.0,
    y: 0,
    rampAxis: 'z',
    yStart: 1.2,
    yEnd: 0,
  },
  { id: 'sanctuary_dais', minX: -10.5, maxX: 10.5, minZ: -24.6, maxZ: -17.4, y: 1.2 },
  { id: 'sanctum_entry', minX: -5.4, maxX: 5.4, minZ: -30.4, maxZ: -24.0, y: 1.2 },
  { id: 'sanctum_hall', minX: -18.5, maxX: 18.5, minZ: -61.0, maxZ: -29.5, y: 1.2 },
  { id: 'scriptorium_nook', minX: -24.6, maxX: -18.0, minZ: -53.5, maxZ: -44.5, y: 1.2 },

  // === REGION 4: THE ABYSSAL GATE (Z: -61.0 .. -107.0, y = 1.2 -> 2.4) ===
  { id: 'abyssal_causeway', minX: -4.8, maxX: 4.8, minZ: -67.4, maxZ: -60.2, y: 1.2 },
  {
    id: 'abyssal_stairs',
    minX: -4.8,
    maxX: 4.8,
    minZ: -74.5,
    maxZ: -67.0,
    y: 1.2,
    rampAxis: 'z',
    yStart: 2.4,
    yEnd: 1.2,
  },
  { id: 'abyssal_arena', minX: -16.8, maxX: 16.8, minZ: -107.0, maxZ: -73.8, y: 2.4 },
];

// Monumental gothic piers (cylinder colliders matching sculpted piers)
// Indices 0..9 preserved at exact original coordinates for Mixed Trials A-D!
export const CHAPEL_PILLARS: ColliderCylinder[] = [
  // [0..1] Narthex twin sentinel piers
  { id: 'pillar_narthex_w', x: -6.1, z: 22.0, radius: 0.95, minY: 0, maxY: 16, blocksCamera: true },
  { id: 'pillar_narthex_e', x: 6.1, z: 22.0, radius: 0.95, minY: 0, maxY: 16, blocksCamera: true },
  // [2..7] Crossing grand colonnade (6 piers framing the Shattered Cloister)
  { id: 'pillar_arena_sw', x: -8.6, z: 6.8, radius: 1.15, minY: 0, maxY: 18, blocksCamera: true },
  { id: 'pillar_arena_se', x: 8.6, z: 6.8, radius: 1.15, minY: 0, maxY: 18, blocksCamera: true },
  { id: 'pillar_arena_mw', x: -9.4, z: -2.8, radius: 1.15, minY: 0, maxY: 18, blocksCamera: true },
  { id: 'pillar_arena_me', x: 9.4, z: -2.8, radius: 1.15, minY: 0, maxY: 18, blocksCamera: true },
  { id: 'pillar_arena_nw', x: -8.6, z: -12.0, radius: 1.15, minY: 0, maxY: 18, blocksCamera: true },
  { id: 'pillar_arena_ne', x: 8.6, z: -12.0, radius: 1.15, minY: 0, maxY: 18, blocksCamera: true },
  // [8..9] Sanctuary threshold twin piers
  { id: 'pillar_sanc_w', x: -6.8, z: -21.5, radius: 0.95, minY: 1.2, maxY: 19, blocksCamera: true },
  { id: 'pillar_sanc_e', x: 6.8, z: -21.5, radius: 0.95, minY: 1.2, maxY: 19, blocksCamera: true },
  // [10..13] Region 1 Forsaken Entrance Portico colonnade
  { id: 'pillar_portico_sw', x: -6.6, z: 46.0, radius: 0.95, minY: 0, maxY: 14, blocksCamera: true },
  { id: 'pillar_portico_se', x: 6.6, z: 46.0, radius: 0.95, minY: 0, maxY: 14, blocksCamera: true },
  { id: 'pillar_portico_nw', x: -6.6, z: 34.0, radius: 0.95, minY: 0, maxY: 15, blocksCamera: true },
  { id: 'pillar_portico_ne', x: 6.6, z: 34.0, radius: 0.95, minY: 0, maxY: 15, blocksCamera: true },
  // [14..19] Region 3 Hollow Sanctum Ritual Hall (6 solid cover piers vs Void Acolytes)
  { id: 'pillar_sanctum_sw', x: -10.2, z: -36.5, radius: 1.1, minY: 1.2, maxY: 19, blocksCamera: true },
  { id: 'pillar_sanctum_se', x: 10.2, z: -36.5, radius: 1.1, minY: 1.2, maxY: 19, blocksCamera: true },
  { id: 'pillar_sanctum_mw', x: -10.8, z: -45.2, radius: 1.1, minY: 1.2, maxY: 19, blocksCamera: true },
  { id: 'pillar_sanctum_me', x: 10.8, z: -45.2, radius: 1.1, minY: 1.2, maxY: 19, blocksCamera: true },
  { id: 'pillar_sanctum_nw', x: -10.2, z: -53.8, radius: 1.1, minY: 1.2, maxY: 19, blocksCamera: true },
  { id: 'pillar_sanctum_ne', x: 10.2, z: -53.8, radius: 1.1, minY: 1.2, maxY: 19, blocksCamera: true },
  // [20..23] Region 4 Abyssal Gate Arena (4 colossal outer piers framing Exemplar boss fight)
  { id: 'pillar_gate_sw', x: -11.4, z: -82.0, radius: 1.25, minY: 2.4, maxY: 22, blocksCamera: true },
  { id: 'pillar_gate_se', x: 11.4, z: -82.0, radius: 1.25, minY: 2.4, maxY: 22, blocksCamera: true },
  { id: 'pillar_gate_nw', x: -11.4, z: -96.5, radius: 1.25, minY: 2.4, maxY: 22, blocksCamera: true },
  { id: 'pillar_gate_ne', x: 11.4, z: -96.5, radius: 1.25, minY: 2.4, maxY: 22, blocksCamera: true },
];

// Solid architectural masonry walls, plinths, altar, and gallery ledges
export const CHAPEL_WALLS: ColliderBox[] = [
  // === REGION 1: FORSAKEN ENTRANCE ===
  { id: 'wall_south', minX: -10.2, maxX: 10.2, minY: 0, maxY: 11, minZ: 54.4, maxZ: 56.0, blocksCamera: true },
  { id: 'wall_portico_e', minX: 9.4, maxX: 10.6, minY: 0, maxY: 9, minZ: 30.6, maxZ: 54.6, blocksCamera: true },
  { id: 'wall_portico_ws', minX: -10.6, maxX: -9.4, minY: 0, maxY: 9, minZ: 42.4, maxZ: 54.6, blocksCamera: true },
  { id: 'wall_portico_wn', minX: -10.6, maxX: -9.4, minY: 0, maxY: 9, minZ: 30.6, maxZ: 33.6, blocksCamera: true },
  // West Ossuary Alcove enclosure
  { id: 'wall_ossuary_w', minX: -17.4, maxX: -16.3, minY: 0, maxY: 7.5, minZ: 33.2, maxZ: 42.8, blocksCamera: true },
  { id: 'wall_ossuary_s', minX: -16.8, maxX: -9.4, minY: 0, maxY: 7.5, minZ: 42.4, maxZ: 43.4, blocksCamera: true },
  { id: 'wall_ossuary_n', minX: -16.8, maxX: -9.4, minY: 0, maxY: 7.5, minZ: 32.4, maxZ: 33.5, blocksCamera: true },
  // Inner Narthex side walls
  { id: 'wall_narthex_w', minX: -9.0, maxX: -7.9, minY: 0, maxY: 9, minZ: 19.6, maxZ: 31.0, blocksCamera: true },
  { id: 'wall_narthex_e', minX: 7.9, maxX: 9.0, minY: 0, maxY: 9, minZ: 19.6, maxZ: 31.0, blocksCamera: true },
  // Nave bridge low ruined parapets
  { id: 'parapet_bridge_w', minX: -5.6, maxX: -4.85, minY: 0, maxY: 1.35, minZ: 10.2, maxZ: 19.8, blocksCamera: false },
  { id: 'parapet_bridge_e', minX: 4.85, maxX: 5.6, minY: 0, maxY: 1.35, minZ: 10.2, maxZ: 19.8, blocksCamera: false },

  // === REGION 2: SHATTERED CLOISTER ===
  { id: 'wall_arena_w', minX: -17.6, maxX: -16.4, minY: 0, maxY: 12, minZ: -15.6, maxZ: 10.5, blocksCamera: true },
  // East cloister wall split to open the East Reliquary Bridge at Z = -7.0 .. -2.8!
  { id: 'wall_arena_es', minX: 16.4, maxX: 17.6, minY: 0, maxY: 12, minZ: -2.8, maxZ: 10.5, blocksCamera: true },
  { id: 'wall_arena_en', minX: 16.4, maxX: 17.6, minY: 0, maxY: 12, minZ: -15.6, maxZ: -7.0, blocksCamera: true },
  // East Reliquary Balcony outer parapet walls
  { id: 'wall_reliquary_e', minX: 25.3, maxX: 26.3, minY: 1.6, maxY: 5.0, minZ: -10.4, maxZ: 0.6, blocksCamera: false },
  { id: 'wall_reliquary_s', minX: 18.8, maxX: 25.6, minY: 1.6, maxY: 4.5, minZ: 0.3, maxZ: 1.1, blocksCamera: false },
  { id: 'wall_reliquary_n', minX: 18.8, maxX: 25.6, minY: 1.6, maxY: 4.5, minZ: -10.9, maxZ: -10.1, blocksCamera: false },
  // Arena south flanking walls connecting bridge to cloister
  { id: 'wall_arena_sw', minX: -17.0, maxX: -4.9, minY: 0, maxY: 7.5, minZ: 10.2, maxZ: 11.4, blocksCamera: true },
  { id: 'wall_arena_se', minX: 4.9, maxX: 17.0, minY: 0, maxY: 7.5, minZ: 10.2, maxZ: 11.4, blocksCamera: true },
  // Arena north retaining walls flanking the sanctuary stairs
  { id: 'wall_sanc_ret_w', minX: -17.0, maxX: -6.2, minY: 0, maxY: 2.0, minZ: -17.6, maxZ: -15.2, blocksCamera: false },
  { id: 'wall_sanc_ret_e', minX: 6.2, maxX: 17.0, minY: 0, maxY: 2.0, minZ: -17.6, maxZ: -15.2, blocksCamera: false },
  // Elevated gallery retaining fronts (solid below y=1.52 so you use ramps or jump up)
  { id: 'gallery_base_w', minX: -16.4, maxX: -11.55, minY: 0, maxY: 1.52, minZ: -10.9, maxZ: 3.3, blocksCamera: false },
  { id: 'gallery_base_e', minX: 11.55, maxX: 16.4, minY: 0, maxY: 1.52, minZ: -10.9, maxZ: 3.3, blocksCamera: false },

  // === REGION 3: HOLLOW SANCTUM ===
  { id: 'wall_dais_w', minX: -11.6, maxX: -10.4, minY: 1.2, maxY: 11, minZ: -24.8, maxZ: -17.4, blocksCamera: true },
  { id: 'wall_dais_e', minX: 10.4, maxX: 11.6, minY: 1.2, maxY: 11, minZ: -24.8, maxZ: -17.4, blocksCamera: true },
  { id: 'wall_dais_nw', minX: -11.2, maxX: -5.3, minY: 1.2, maxY: 10, minZ: -25.4, maxZ: -24.3, blocksCamera: true },
  { id: 'wall_dais_ne', minX: 5.3, maxX: 11.2, minY: 1.2, maxY: 10, minZ: -25.4, maxZ: -24.3, blocksCamera: true },
  // Sanctum south flanking walls
  { id: 'wall_sanctum_sw', minX: -19.2, maxX: -5.3, minY: 1.2, maxY: 12, minZ: -30.2, maxZ: -29.0, blocksCamera: true },
  { id: 'wall_sanctum_se', minX: 5.3, maxX: 19.2, minY: 1.2, maxY: 12, minZ: -30.2, maxZ: -29.0, blocksCamera: true },
  // Sanctum east wall & west wall split for West Scriptorium Nook (Z = -53.5 .. -44.5)
  { id: 'wall_sanctum_e', minX: 18.4, maxX: 19.6, minY: 1.2, maxY: 13, minZ: -61.2, maxZ: -29.4, blocksCamera: true },
  { id: 'wall_sanctum_ws', minX: -19.6, maxX: -18.4, minY: 1.2, maxY: 13, minZ: -44.6, maxZ: -29.4, blocksCamera: true },
  { id: 'wall_sanctum_wn', minX: -19.6, maxX: -18.4, minY: 1.2, maxY: 13, minZ: -61.2, maxZ: -53.4, blocksCamera: true },
  // West Scriptorium Nook enclosure
  { id: 'wall_scriptorium_w', minX: -25.6, maxX: -24.5, minY: 1.2, maxY: 8.5, minZ: -53.6, maxZ: -44.4, blocksCamera: true },
  { id: 'wall_scriptorium_s', minX: -25.0, maxX: -18.4, minY: 1.2, maxY: 8.5, minZ: -44.6, maxZ: -43.6, blocksCamera: true },
  { id: 'wall_scriptorium_n', minX: -25.0, maxX: -18.4, minY: 1.2, maxY: 8.5, minZ: -54.4, maxZ: -53.4, blocksCamera: true },
  // Sanctum north walls flanking the Violet Barrier Archway (open between X = -4.9 .. +4.9)
  { id: 'wall_sanctum_nw', minX: -19.2, maxX: -4.9, minY: 1.2, maxY: 14, minZ: -61.6, maxZ: -60.4, blocksCamera: true },
  { id: 'wall_sanctum_ne', minX: 4.9, maxX: 19.2, minY: 1.2, maxY: 14, minZ: -61.6, maxZ: -60.4, blocksCamera: true },
  // Central fractured ritual altar (tactical mid-hall cover vs Void Acolytes)
  { id: 'sanctum_central_altar', minX: -2.15, maxX: 2.15, minY: 1.2, maxY: 3.1, minZ: -46.35, maxZ: -43.25, blocksCamera: false },

  // === REGION 4: ABYSSAL GATE ARENA ===
  { id: 'parapet_causeway_w', minX: -5.4, maxX: -4.75, minY: 1.2, maxY: 2.6, minZ: -67.2, maxZ: -60.6, blocksCamera: false },
  { id: 'parapet_causeway_e', minX: 4.75, maxX: 5.4, minY: 1.2, maxY: 2.6, minZ: -67.2, maxZ: -60.6, blocksCamera: false },
  { id: 'wall_gate_sw', minX: -17.6, maxX: -4.8, minY: 2.4, maxY: 9.0, minZ: -74.6, maxZ: -73.4, blocksCamera: true },
  { id: 'wall_gate_se', minX: 4.8, maxX: 17.6, minY: 2.4, maxY: 9.0, minZ: -74.6, maxZ: -73.4, blocksCamera: true },
  { id: 'wall_gate_w', minX: -17.8, maxX: -16.7, minY: 2.4, maxY: 14.0, minZ: -107.2, maxZ: -73.8, blocksCamera: true },
  { id: 'wall_gate_e', minX: 16.7, maxX: 17.8, minY: 2.4, maxY: 14.0, minZ: -107.2, maxZ: -73.8, blocksCamera: true },
  { id: 'wall_gate_n', minX: -17.6, maxX: 17.6, minY: 2.4, maxY: 22.0, minZ: -108.4, maxZ: -106.8, blocksCamera: true },
];

export function evaluateZoneHeight(zone: WalkableZone, x: number, z: number): number {
  if (!zone.rampAxis || zone.yStart === undefined || zone.yEnd === undefined) {
    return zone.y;
  }
  if (zone.rampAxis === 'z') {
    const span = zone.maxZ - zone.minZ;
    const t = span > 0 ? Math.max(0, Math.min(1, (z - zone.minZ) / span)) : 0;
    return zone.yStart + (zone.yEnd - zone.yStart) * t;
  } else {
    const span = zone.maxX - zone.minX;
    const t = span > 0 ? Math.max(0, Math.min(1, (x - zone.minX) / span)) : 0;
    return zone.yStart + (zone.yEnd - zone.yStart) * t;
  }
}

/**
 * Returns the highest walkable surface at (x, z) reachable from currentY (within step-up),
 * or null if (x, z) is over the endless abyss.
 */
export function groundHeightAt(x: number, z: number, currentY = 0): number | null {
  const zones = getActiveWalkableZones();
  let best: number | null = null;
  for (let i = 0; i < zones.length; i++) {
    const zone = zones[i];
    if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
      const h = evaluateZoneHeight(zone, x, z);
      // Reachable if below or within step-up / jump-onto clearance
      if (h <= currentY + STEP_UP_HEIGHT + 0.12) {
        if (best === null || h > best) {
          best = h;
        }
      }
    }
  }
  return best;
}

/**
 * Returns true if the point (x, y, z) with given horizontal radius is inside any solid collider.
 */
export function isBlockedByCollider(x: number, y: number, z: number, radius: number): boolean {
  const actorTop = y + PLAYER_HEIGHT;
  const pillars = getActivePillars();
  for (let i = 0; i < pillars.length; i++) {
    const p = pillars[i];
    if (y >= p.maxY || actorTop <= p.minY) continue;
    const dx = x - p.x;
    const dz = z - p.z;
    const minDist = p.radius + radius;
    if (dx * dx + dz * dz < minDist * minDist) return true;
  }
  const walls = getActiveWalls();
  const wallCount = isDynamicSanctumBarrierActive() ? walls.length + 1 : walls.length;
  for (let i = 0; i < wallCount; i++) {
    const w = i < walls.length ? walls[i] : SANCTUM_BARRIER_BOX;
    if (y >= w.maxY - 0.05 || actorTop <= w.minY) continue;
    const clampedX = Math.max(w.minX, Math.min(x, w.maxX));
    const clampedZ = Math.max(w.minZ, Math.min(z, w.maxZ));
    const dx = x - clampedX;
    const dz = z - clampedZ;
    if (dx * dx + dz * dz < radius * radius) return true;
  }
  return false;
}

/**
 * Resolves horizontal capsule movement against pillars, walls, and playable floor bounds,
 * returning the collision-safe position and whether a wall was hit.
 */
export function resolveHorizontalMovement(
  x: number,
  y: number,
  z: number,
  dx: number,
  dz: number,
  radius: number,
  keepOnFloor = true
): { x: number; z: number; collided: boolean } {
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / 0.25));
  const stepX = dx / steps;
  const stepZ = dz / steps;

  let cx = x;
  let cz = z;
  let collided = false;

  for (let s = 0; s < steps; s++) {
    let nx = cx + stepX;
    let nz = cz + stepZ;

    // Push out of cylinder pillars
    const pillars = getActivePillars();
    for (let i = 0; i < pillars.length; i++) {
      const p = pillars[i];
      if (y >= p.maxY || y + PLAYER_HEIGHT <= p.minY) continue;
      const vx = nx - p.x;
      const vz = nz - p.z;
      const dSq = vx * vx + vz * vz;
      const minD = p.radius + radius;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq) || 0.0001;
        nx = p.x + (vx / d) * minD;
        nz = p.z + (vz / d) * minD;
        collided = true;
      }
    }

    // Push out of AABB walls/ledges (+ dynamic Sanctum Barrier when locked)
    const walls = getActiveWalls();
    const wallCount = isDynamicSanctumBarrierActive() ? walls.length + 1 : walls.length;
    for (let i = 0; i < wallCount; i++) {
      const w = i < walls.length ? walls[i] : SANCTUM_BARRIER_BOX;
      if (y >= w.maxY - 0.08 || y + PLAYER_HEIGHT <= w.minY) continue;
      const clampedX = Math.max(w.minX, Math.min(nx, w.maxX));
      const clampedZ = Math.max(w.minZ, Math.min(nz, w.maxZ));
      const vx = nx - clampedX;
      const vz = nz - clampedZ;
      const dSq = vx * vx + vz * vz;
      if (dSq < radius * radius) {
        collided = true;
        if (dSq > 1e-8) {
          const d = Math.sqrt(dSq);
          nx = clampedX + (vx / d) * radius;
          nz = clampedZ + (vz / d) * radius;
        } else {
          // Center inside AABB: push along shallowest axis
          const penLeft = Math.abs(nx - w.minX);
          const penRight = Math.abs(w.maxX - nx);
          const penMinZ = Math.abs(nz - w.minZ);
          const penMaxZ = Math.abs(w.maxZ - nz);
          const minPen = Math.min(penLeft, penRight, penMinZ, penMaxZ);
          if (minPen === penLeft) nx = w.minX - radius;
          else if (minPen === penRight) nx = w.maxX + radius;
          else if (minPen === penMinZ) nz = w.minZ - radius;
          else nz = w.maxZ + radius;
        }
      }
    }

    // Keep grounded actors from sliding off into empty abyss (still allows jumping onto platforms)
    if (keepOnFloor) {
      const nextFloor = groundHeightAt(nx, nz, y);
      if (nextFloor === null) {
        // Try sliding along X only or Z only
        const xOnlyFloor = groundHeightAt(nx, cz, y);
        const zOnlyFloor = groundHeightAt(cx, nz, y);
        if (xOnlyFloor !== null && !isBlockedByCollider(nx, y, cz, radius)) {
          nz = cz;
        } else if (zOnlyFloor !== null && !isBlockedByCollider(cx, y, nz, radius)) {
          nx = cx;
        } else {
          nx = cx;
          nz = cz;
        }
        collided = true;
      }
    }

    cx = nx;
    cz = nz;
  }

  return { x: cx, z: cz, collided };
}

/**
 * Computes a collision-safe Shadow Blink arrival point near a marked target.
 * When `targetYaw` is provided, prefers arriving directly behind the target's back
 * (`+sin(yaw), +cos(yaw)`, opposite their forward `-sin(yaw), -cos(yaw)`) for guaranteed Backstab!
 * Otherwise falls back to the far side relative to the player, then tests flanking and closer
 * angles, ensuring walkable ground and zero collider overlap.
 */
export function findSafeBlinkDestination(
  playerPos: Vec3,
  targetPos: Vec3,
  targetRadius = 0.65,
  playerRadius = PLAYER_RADIUS,
  targetYaw?: number
): Vec3 {
  let dirX: number;
  let dirZ: number;
  if (typeof targetYaw === 'number' && Number.isFinite(targetYaw)) {
    // Enemy forward is (-sin(yaw), -cos(yaw)), so directly behind enemy's back is (+sin(yaw), +cos(yaw))
    dirX = Math.sin(targetYaw);
    dirZ = Math.cos(targetYaw);
  } else {
    dirX = targetPos.x - playerPos.x;
    dirZ = targetPos.z - playerPos.z;
    const len = Math.hypot(dirX, dirZ);
    if (len > 0.001) {
      dirX /= len;
      dirZ /= len;
    } else {
      dirX = 0;
      dirZ = -1;
    }
  }

  const baseAngle = Math.atan2(dirZ, dirX);
  const standOff = targetRadius + playerRadius + 0.68;
  // Angle offsets: 0 = directly behind target's back, then rear flanks, side flanks, then front-offset
  const angleOffsets = [
    0,
    Math.PI * 0.18,
    -Math.PI * 0.18,
    Math.PI * 0.38,
    -Math.PI * 0.38,
    Math.PI * 0.62,
    -Math.PI * 0.62,
    Math.PI * 0.85,
    -Math.PI * 0.85,
    Math.PI,
  ];
  const distMultipliers = [1.0, 1.35, 0.85];

  for (let m = 0; m < distMultipliers.length; m++) {
    const dist = standOff * distMultipliers[m];
    for (let a = 0; a < angleOffsets.length; a++) {
      const ang = baseAngle + angleOffsets[a];
      const cx = targetPos.x + Math.cos(ang) * dist;
      const cz = targetPos.z + Math.sin(ang) * dist;
      const floorY = groundHeightAt(cx, cz, targetPos.y + 0.5);
      if (floorY === null) continue;
      if (Math.abs(floorY - targetPos.y) > 1.8) continue;
      if (!isBlockedByCollider(cx, floorY, cz, playerRadius + 0.08)) {
        return { x: cx, y: floorY, z: cz };
      }
    }
  }

  // Fallback: stay at target's ground height slightly toward player
  const fx = targetPos.x - dirX * (targetRadius + playerRadius + 0.3);
  const fz = targetPos.z - dirZ * (targetRadius + playerRadius + 0.3);
  const fy = groundHeightAt(fx, fz, targetPos.y + 0.5) ?? playerPos.y;
  return { x: fx, y: fy, z: fz };
}

/**
 * Analytic raycast against camera-blocking walls and pillars for zero-GC camera pull-in.
 * Returns the closest hit distance in [0, maxDist], or maxDist if unobstructed.
 */
export function raycastEnvironmentDistance(
  origin: Vec3,
  dir: Vec3,
  maxDist: number,
  margin = 0.32
): number {
  let closest = maxDist;

  // Ray vs AABB walls
  const walls = getActiveWalls();
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    if (!w.blocksCamera) continue;

    let tmin = 0;
    let tmax = closest;

    // X slab
    if (Math.abs(dir.x) < 1e-6) {
      if (origin.x < w.minX || origin.x > w.maxX) continue;
    } else {
      const inv = 1 / dir.x;
      let t1 = (w.minX - origin.x) * inv;
      let t2 = (w.maxX - origin.x) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Y slab
    if (Math.abs(dir.y) < 1e-6) {
      if (origin.y < w.minY || origin.y > w.maxY) continue;
    } else {
      const inv = 1 / dir.y;
      let t1 = (w.minY - origin.y) * inv;
      let t2 = (w.maxY - origin.y) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Z slab
    if (Math.abs(dir.z) < 1e-6) {
      if (origin.z < w.minZ || origin.z > w.maxZ) continue;
    } else {
      const inv = 1 / dir.z;
      let t1 = (w.minZ - origin.z) * inv;
      let t2 = (w.maxZ - origin.z) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin > 0.05 && tmin < closest) {
      closest = tmin;
    }
  }

  // Ray vs vertical cylinder pillars (XZ projection + Y span check)
  const dx = dir.x;
  const dz = dir.z;
  const a = dx * dx + dz * dz;
  if (a > 1e-6) {
    const pillars = getActivePillars();
    for (let i = 0; i < pillars.length; i++) {
      const p = pillars[i];
      if (!p.blocksCamera) continue;
      const ox = origin.x - p.x;
      const oz = origin.z - p.z;
      const r = p.radius + 0.15;
      const b = 2 * (ox * dx + oz * dz);
      const c = ox * ox + oz * oz - r * r;
      const disc = b * b - 4 * a * c;
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      if (t > 0.05 && t < closest) {
        const hitY = origin.y + dir.y * t;
        if (hitY >= p.minY && hitY <= p.maxY) {
          closest = t;
        }
      }
    }
  }

  return Math.max(1.1, closest - margin);
}

/**
 * Returns true if the straight horizontal/3D segment between `from` and `to` (at torso height)
 * is unobstructed by solid chapel walls or pillars.
 * Prevents enemies from attacking or locking on unfairly through solid masonry.
 */
export function hasLineOfSight(from: Vec3, to: Vec3, heightOffset = 1.15): boolean {
  const ox = from.x;
  const oy = from.y + heightOffset;
  const oz = from.z;
  const tx = to.x;
  const ty = to.y + heightOffset;
  const tz = to.z;

  const dx = tx - ox;
  const dy = ty - oy;
  const dz = tz - oz;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.05) return true;

  const dirX = dx / dist;
  const dirY = dy / dist;
  const dirZ = dz / dist;

  // Check against all solid walls (including gallery retaining bases and parapets above torso height)
  const walls = getActiveWalls();
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    let tmin = 0;
    let tmax = dist;

    if (Math.abs(dirX) < 1e-6) {
      if (ox < w.minX || ox > w.maxX) continue;
    } else {
      const inv = 1 / dirX;
      let t1 = (w.minX - ox) * inv;
      let t2 = (w.maxX - ox) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dirY) < 1e-6) {
      if (oy < w.minY || oy > w.maxY) continue;
    } else {
      const inv = 1 / dirY;
      let t1 = (w.minY - oy) * inv;
      let t2 = (w.maxY - oy) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dirZ) < 1e-6) {
      if (oz < w.minZ || oz > w.maxZ) continue;
    } else {
      const inv = 1 / dirZ;
      let t1 = (w.minZ - oz) * inv;
      let t2 = (w.maxZ - oz) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin > 0.05 && tmin < dist - 0.15) {
      return false;
    }
  }

  // Check against cylindrical gothic piers
  const a = dirX * dirX + dirZ * dirZ;
  if (a > 1e-6) {
    const pillars = getActivePillars();
    for (let i = 0; i < pillars.length; i++) {
      const p = pillars[i];
      const rx = ox - p.x;
      const rz = oz - p.z;
      const r = p.radius - 0.04;
      const b = 2 * (rx * dirX + rz * dirZ);
      const c = rx * rx + rz * rz - r * r;
      const disc = b * b - 4 * a * c;
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      if (t > 0.05 && t < dist - 0.15) {
        const hitY = oy + dirY * t;
        if (hitY >= p.minY && hitY <= p.maxY) {
          return false;
        }
      }
    }
  }

  return true;
}

/**
 * Swept segment raycast for fast Void Reapers & enemy projectiles against all active walls & pillars.
 * Returns `{ hit: true, t, x, y, z }` with earliest `t` in [0, 1] when obstructed, else `{ hit: false, t: 1 }`.
 */
export function raycastProjectileEnvironment(
  from: Vec3,
  to: Vec3,
  projectileRadius = 0.14
): { hit: boolean; t: number; x: number; y: number; z: number } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-5) {
    return { hit: false, t: 1, x: to.x, y: to.y, z: to.z };
  }

  let bestT = 1.0;
  let hit = false;

  const walls = getActiveWalls();
  const wallCount = isDynamicSanctumBarrierActive() ? walls.length + 1 : walls.length;
  for (let i = 0; i < wallCount; i++) {
    const w = i < walls.length ? walls[i] : SANCTUM_BARRIER_BOX;
    let tmin = 0;
    let tmax = bestT;

    const minX = w.minX - projectileRadius;
    const maxX = w.maxX + projectileRadius;
    const minY = w.minY - projectileRadius;
    const maxY = w.maxY + projectileRadius;
    const minZ = w.minZ - projectileRadius;
    const maxZ = w.maxZ + projectileRadius;

    if (Math.abs(dx) < 1e-6) {
      if (from.x < minX || from.x > maxX) continue;
    } else {
      const inv = 1 / dx;
      let t1 = (minX - from.x) * inv;
      let t2 = (maxX - from.x) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dy) < 1e-6) {
      if (from.y < minY || from.y > maxY) continue;
    } else {
      const inv = 1 / dy;
      let t1 = (minY - from.y) * inv;
      let t2 = (maxY - from.y) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dz) < 1e-6) {
      if (from.z < minZ || from.z > maxZ) continue;
    } else {
      const inv = 1 / dz;
      let t1 = (minZ - from.z) * inv;
      let t2 = (maxZ - from.z) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin >= 0 && tmin < bestT) {
      bestT = tmin;
      hit = true;
    }
  }

  const a = dx * dx + dz * dz;
  if (a > 1e-6) {
    const pillars = getActivePillars();
    for (let i = 0; i < pillars.length; i++) {
      const p = pillars[i];
      const rx = from.x - p.x;
      const rz = from.z - p.z;
      const r = p.radius + projectileRadius;
      const b = 2 * (rx * dx + rz * dz);
      const c = rx * rx + rz * rz - r * r;
      const disc = b * b - 4 * a * c;
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      if (t >= 0 && t < bestT) {
        const hitY = from.y + dy * t;
        if (hitY >= p.minY && hitY <= p.maxY) {
          bestT = t;
          hit = true;
        }
      }
    }
  }

  return {
    hit,
    t: bestT,
    x: from.x + dx * bestT,
    y: from.y + dy * bestT,
    z: from.z + dz * bestT,
  };
}

/**
 * Clamps a candidate placement coordinate (e.g. Event Horizon field center) onto valid
 * walkable arena geometry clear of solid obstacles.
 */
export function clampPointToWalkableArena(
  originX: number,
  originY: number,
  originZ: number,
  targetX: number,
  targetZ: number
): Vec3 {
  const steps = 10;
  let lastGoodX = originX;
  let lastGoodY = originY;
  let lastGoodZ = originZ;

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const cx = originX + (targetX - originX) * t;
    const cz = originZ + (targetZ - originZ) * t;
    const fy = groundHeightAt(cx, cz, lastGoodY + 0.6);
    if (fy === null || isBlockedByCollider(cx, fy, cz, 0.5)) {
      break;
    }
    lastGoodX = cx;
    lastGoodY = fy;
    lastGoodZ = cz;
  }

  return { x: lastGoodX, y: lastGoodY, z: lastGoodZ };
}


