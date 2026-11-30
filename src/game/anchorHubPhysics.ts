/**
 * SHADOWSTEP — M8.5A The Anchor Physical 3D Safehouse Collision & Layout Geometry.
 *
 * Pure architectural bounds, walkable decks, ramps, concrete structural piers,
 * and enclosed perimeter walls for the underground refuge beneath Anomaly Zone 404.
 * Shared 1:1 between anchorHubBuilder.ts and physics.ts.
 */

import type { ColliderBox, ColliderCylinder, Vec3, WalkableZone } from './types';

export const ANCHOR_HUB_SPAWN: Readonly<{
  playerSpawn: Vec3;
  playerYaw: number;
}> = Object.freeze({
  // Open arrival pad facing North directly toward the central Anomaly Stabilization Core & Departure Rift Gate
  playerSpawn: { x: 0, y: 0, z: 10.6 },
  playerYaw: 0,
});

export const ANCHOR_HUB_BOUNDS = Object.freeze({
  minX: -14.2,
  maxX: 14.2,
  minZ: -15.6,
  maxZ: 14.4,
});

export const ANCHOR_HUB_WALKABLE_ZONES: WalkableZone[] = [
  // Central arrival hall, west progression bay, east armory bay, and south maintenance vestibule
  { id: 'anchor_main_deck', minX: -14.0, maxX: 14.0, minZ: -11.4, maxZ: 14.2, y: 0 },
  // Gentle stepped ramp ascending to the Departure Rift Gate dais
  {
    id: 'anchor_gate_ramp',
    minX: -5.2,
    maxX: 5.2,
    minZ: -12.6,
    maxZ: -10.8,
    y: 0,
    rampAxis: 'z',
    yStart: 0.4,
    yEnd: 0,
  },
  // Elevated Departure Rift Gate threshold dais (y = 0.4)
  { id: 'anchor_gate_dais', minX: -6.4, maxX: 6.4, minZ: -15.5, maxZ: -12.4, y: 0.4 },
];

export const ANCHOR_HUB_PILLARS: ColliderCylinder[] = [
  // Central Anomaly Stabilization Core obsidian containment pedestal (recognizable landmark)
  { id: 'anchor_core_pedestal', x: 0, z: -1.6, radius: 1.85, minY: 0, maxY: 11.5, blocksCamera: true },
  // Four monumental brutalist concrete structural columns framing the refuge hall
  { id: 'anchor_col_nw', x: -6.4, z: -7.8, radius: 0.85, minY: 0, maxY: 11.5, blocksCamera: true },
  { id: 'anchor_col_ne', x: 6.4, z: -7.8, radius: 0.85, minY: 0, maxY: 11.5, blocksCamera: true },
  { id: 'anchor_col_sw', x: -6.4, z: 4.8, radius: 0.85, minY: 0, maxY: 11.5, blocksCamera: true },
  { id: 'anchor_col_se', x: 6.4, z: 4.8, radius: 0.85, minY: 0, maxY: 11.5, blocksCamera: true },
];

export const ANCHOR_HUB_WALLS: ColliderBox[] = [
  // Enclosed brutalist underground perimeter walls
  { id: 'anchor_wall_n', minX: -15.0, maxX: 15.0, minY: 0, maxY: 12, minZ: -16.4, maxZ: -15.5, blocksCamera: true },
  { id: 'anchor_wall_s', minX: -15.0, maxX: 15.0, minY: 0, maxY: 12, minZ: 14.2, maxZ: 15.2, blocksCamera: true },
  { id: 'anchor_wall_w', minX: -15.0, maxX: -14.0, minY: 0, maxY: 12, minZ: -16.0, maxZ: 14.8, blocksCamera: true },
  { id: 'anchor_wall_e', minX: 14.0, maxX: 15.0, minY: 0, maxY: 12, minZ: -16.0, maxZ: 14.8, blocksCamera: true },

  // North side bulkhead alcoves flanking the Departure Rift Gate dais
  { id: 'anchor_bulkhead_nw', minX: -14.0, maxX: -6.4, minY: 0, maxY: 10, minZ: -15.6, maxZ: -11.6, blocksCamera: true },
  { id: 'anchor_bulkhead_ne', minX: 6.4, maxX: 14.0, minY: 0, maxY: 10, minZ: -15.6, maxZ: -11.6, blocksCamera: true },

  // Physical station console footprints (player walks right up to them without clipping inside)
  { id: 'anchor_terminal_desk', minX: -12.6, maxX: -9.8, minY: 0, maxY: 3.2, minZ: -4.2, maxZ: -0.2, blocksCamera: false },
  { id: 'armory_rack_plinth', minX: 9.8, maxX: 12.8, minY: 0, maxY: 3.4, minZ: -5.4, maxZ: 1.0, blocksCamera: false },
  { id: 'records_terminal_desk', minX: -10.4, maxX: -8.2, minY: 0, maxY: 2.8, minZ: 6.2, maxZ: 8.8, blocksCamera: false },
  // East maintenance turbine generator machinery block
  { id: 'anchor_generator_se', minX: 9.6, maxX: 13.6, minY: 0, maxY: 4.5, minZ: 6.4, maxZ: 11.4, blocksCamera: true },
];
