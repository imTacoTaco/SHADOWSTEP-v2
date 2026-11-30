import type { ColliderBox, ColliderCylinder, Vec3, WalkableZone } from './types';

/**
 * Shared 1:1 architectural & collision coordinates for SCENE 2:
 * LINE 04 — ABANDONED ANOMALY SUBWAY STATION.
 *
 * Layout (34m wide × 34m deep, ceiling height 5.6m):
 * - Wide central tiled commuter platform: X in [-10.2, +10.2], Z in [-16.0, +16.0]
 * - West track bay (X in [-16.6, -10.4]) holds a halted, crimson-lit stylized commuter train car
 * - East track bay (X in [+10.4, +16.6]) features exposed electrified rails & cyan rift wall fracture
 * - 6 tiled structural platform columns along X = ±7.4 with glowing LINE 04 / 異常区 ANOMALY ZONE signage
 * - Open central combat lane (13.4m wide) preserving crisp Hades-style third-person readability
 * - South fare-gate turnstile barrier & North dual Hades Exit Rift Gates at Z = -13.4
 */

export const URBAN_SUBWAY_BOUNDS = {
  minX: -16.8,
  maxX: 16.8,
  minZ: -17.0,
  maxZ: 17.0,
  ceilingY: 5.6,
} as const;

export const URBAN_SUBWAY_SPAWN = {
  playerSpawn: { x: 0, y: 0, z: 9.6 } as Vec3,
} as const;

export const URBAN_SUBWAY_WALKABLE_ZONES: WalkableZone[] = [
  {
    id: 'subway_main_platform',
    minX: -10.35,
    maxX: 10.35,
    minZ: -16.2,
    maxZ: 16.2,
    y: 0,
  },
];

export const URBAN_SUBWAY_PILLARS: ColliderCylinder[] = [
  // West platform colonnade
  { id: 'subway_col_w1', x: -7.4, z: 8.6, radius: 0.56, minY: 0, maxY: 5.6, blocksCamera: true },
  { id: 'subway_col_w2', x: -7.4, z: 0.0, radius: 0.56, minY: 0, maxY: 5.6, blocksCamera: true },
  { id: 'subway_col_w3', x: -7.4, z: -8.6, radius: 0.56, minY: 0, maxY: 5.6, blocksCamera: true },
  // East platform colonnade
  { id: 'subway_col_e1', x: 7.4, z: 8.6, radius: 0.56, minY: 0, maxY: 5.6, blocksCamera: true },
  { id: 'subway_col_e2', x: 7.4, z: 0.0, radius: 0.56, minY: 0, maxY: 5.6, blocksCamera: true },
  { id: 'subway_col_e3', x: 7.4, z: -8.6, radius: 0.56, minY: 0, maxY: 5.6, blocksCamera: true },
];

export const URBAN_SUBWAY_WALLS: ColliderBox[] = [
  // Platform safety perimeter barriers (keep combat crisp on the platform without falling into rail pits)
  { id: 'subway_edge_west', minX: -11.4, maxX: -10.35, minY: 0, maxY: 4.5, minZ: -16.8, maxZ: 16.8, blocksCamera: false },
  { id: 'subway_edge_east', minX: 10.35, maxX: 11.4, minY: 0, maxY: 4.5, minZ: -16.8, maxZ: 16.8, blocksCamera: false },
  { id: 'subway_wall_north', minX: -17.0, maxX: 17.0, minY: 0, maxY: 5.8, minZ: -17.2, maxZ: -16.1, blocksCamera: true },
  { id: 'subway_wall_south', minX: -17.0, maxX: 17.0, minY: 0, maxY: 5.8, minZ: 16.1, maxZ: 17.2, blocksCamera: true },
  // Central ticket/bench islands flanking the outer edges for tactical LOS cover against The Fractured
  { id: 'subway_bench_w', minX: -9.5, maxX: -8.3, minY: 0, maxY: 1.05, minZ: -4.8, maxZ: -2.2, blocksCamera: false },
  { id: 'subway_bench_e', minX: 8.3, maxX: 9.5, minY: 0, maxY: 1.05, minZ: 2.2, maxZ: 4.8, blocksCamera: false },
];
