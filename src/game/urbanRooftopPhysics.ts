import type { ColliderBox, ColliderCylinder, Vec3, WalkableZone } from './types';

/**
 * Shared 1:1 architectural & collision coordinates for SCENE 3:
 * SPIRE 404 — RAIN-SLICKED ROOFTOP ANOMALY OVERLOOK (BOSS ARENA).
 *
 * Open-air brutalist skyscraper helipad suspended above a stylized night city skyline:
 * - Main circular-ish rectangular rooftop helipad deck: X in [-15.2, +15.2], Z in [-15.8, +15.4]
 * - Low industrial concrete parapet curbs around perimeter (open sky sightlines above 1.2m!)
 * - 4 corner tactical HVAC / generator cover housings keeping the central 16m helipad completely open
 *   for fast third-person boss combat against THE FRACTURED PRIME
 * - Towering Sky Rift Monolith anchored behind the north helipad edge (Z = -15.6)
 */

export const URBAN_ROOFTOP_BOUNDS = {
  minX: -15.6,
  maxX: 15.6,
  minZ: -16.0,
  maxZ: 15.6,
  ceilingY: 22.0,
} as const;

export const URBAN_ROOFTOP_SPAWN = {
  playerSpawn: { x: 0, y: 0, z: 9.8 } as Vec3,
  bossSpawn: { x: 0, z: -5.8, yaw: Math.PI },
} as const;

export const URBAN_ROOFTOP_WALKABLE_ZONES: WalkableZone[] = [
  {
    id: 'rooftop_helipad_deck',
    minX: -15.0,
    maxX: 15.0,
    minZ: -15.2,
    maxZ: 15.0,
    y: 0,
  },
];

export const URBAN_ROOFTOP_PILLARS: ColliderCylinder[] = [
  // Corner communications & red aviation beacon masts
  { id: 'roof_mast_nw', x: -13.2, z: -13.2, radius: 0.52, minY: 0, maxY: 9.5, blocksCamera: false },
  { id: 'roof_mast_ne', x: 13.2, z: -13.2, radius: 0.52, minY: 0, maxY: 9.5, blocksCamera: false },
  { id: 'roof_mast_sw', x: -13.2, z: 13.2, radius: 0.52, minY: 0, maxY: 9.5, blocksCamera: false },
  { id: 'roof_mast_se', x: 13.2, z: 13.2, radius: 0.52, minY: 0, maxY: 9.5, blocksCamera: false },
];

export const URBAN_ROOFTOP_WALLS: ColliderBox[] = [
  // Low concrete rooftop parapet walls (blocks actors, NEVER blocks camera so skyline stays panoramic!)
  { id: 'roof_parapet_n', minX: -15.8, maxX: 15.8, minY: 0, maxY: 1.4, minZ: -16.1, maxZ: -15.1, blocksCamera: false },
  { id: 'roof_parapet_s', minX: -15.8, maxX: 15.8, minY: 0, maxY: 1.4, minZ: 15.0, maxZ: 16.0, blocksCamera: false },
  { id: 'roof_parapet_w', minX: -16.0, maxX: -15.0, minY: 0, maxY: 1.4, minZ: -15.8, maxZ: 15.8, blocksCamera: false },
  { id: 'roof_parapet_e', minX: 15.0, maxX: 16.0, minY: 0, maxY: 1.4, minZ: -15.8, maxZ: 15.8, blocksCamera: false },
  // 4 perimeter tactical HVAC / transformer blocks (provides cover against Void Bolts & Rift surges)
  { id: 'roof_hvac_nw', minX: -12.6, maxX: -9.6, minY: 0, maxY: 1.9, minZ: -8.6, maxZ: -6.2, blocksCamera: false },
  { id: 'roof_hvac_ne', minX: 9.6, maxX: 12.6, minY: 0, maxY: 1.9, minZ: -8.6, maxZ: -6.2, blocksCamera: false },
  { id: 'roof_hvac_sw', minX: -12.4, maxX: -9.8, minY: 0, maxY: 1.75, minZ: 4.8, maxZ: 7.2, blocksCamera: false },
  { id: 'roof_hvac_se', minX: 9.8, maxX: 12.4, minY: 0, maxY: 1.75, minZ: 4.8, maxZ: 7.2, blocksCamera: false },
];
