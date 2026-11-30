/**
 * SHADOWSTEP — M9.1 Authored Collision & Navigation Physics for 6 New Urban Chambers.
 *
 * Each chamber has meaningfully distinct spatial geometry, sightlines, cover,
 * elevation/ramps, and flanking routes — never duplicated empty rectangles.
 * Visual builders in urbanChambersBuilder.ts read these exact coordinates 1:1.
 */

import type { ColliderBox, ColliderCylinder, UrbanSceneId, Vec3, WalkableZone } from './types';

export interface UrbanChamberPhysicsDef {
  readonly id: Exclude<UrbanSceneId, 'urban_garage' | 'urban_subway' | 'urban_rooftop'>;
  readonly playerSpawn: Readonly<Vec3>;
  readonly bounds: Readonly<{ minX: number; maxX: number; minZ: number; maxZ: number }>;
  readonly walkableZones: WalkableZone[];
  readonly pillars: ColliderCylinder[];
  readonly walls: ColliderBox[];
  readonly doorPositions: Readonly<{
    left: Readonly<Vec3>;
    right: Readonly<Vec3>;
  }>;
  readonly enemySpawnPoints: ReadonlyArray<Readonly<{ x: number; z: number }>>;
  readonly hazardPositions: ReadonlyArray<Readonly<{ x: number; z: number; radius: number }>>;
}

export const NEW_URBAN_CHAMBERS_PHYSICS: Readonly<
  Record<
    Exclude<UrbanSceneId, 'urban_garage' | 'urban_subway' | 'urban_rooftop'>,
    UrbanChamberPhysicsDef
  >
> = {
  // 1. FLOODED UNDERGROUND SERVICE TUNNEL:
  // Long vaulted concrete tunnel with sunken flooded drainage canal, twin raised flanking catwalks,
  // and heavy valve columns creating tight mid-range sightlines and flanking channels.
  service_tunnel: {
    id: 'service_tunnel',
    playerSpawn: { x: 0, y: 0, z: 8.8 },
    bounds: { minX: -12.0, maxX: 12.0, minZ: -15.2, maxZ: 14.8 },
    walkableZones: [
      { id: 'st_channel_floor', minX: -11.8, maxX: 11.8, minZ: -15.0, maxZ: 14.6, y: 0 },
      { id: 'st_west_catwalk', minX: -11.8, maxX: -7.2, minZ: -9.5, maxZ: 7.5, y: 0.75 },
      {
        id: 'st_west_ramp_s',
        minX: -11.4,
        maxX: -7.4,
        minZ: 7.2,
        maxZ: 10.6,
        y: 0,
        rampAxis: 'z',
        yStart: 0.75,
        yEnd: 0,
      },
      {
        id: 'st_west_ramp_n',
        minX: -11.4,
        maxX: -7.4,
        minZ: -12.8,
        maxZ: -9.2,
        y: 0,
        rampAxis: 'z',
        yStart: 0,
        yEnd: 0.75,
      },
      { id: 'st_east_catwalk', minX: 7.2, maxX: 11.8, minZ: -9.5, maxZ: 7.5, y: 0.75 },
      {
        id: 'st_east_ramp_s',
        minX: 7.4,
        maxX: 11.4,
        minZ: 7.2,
        maxZ: 10.6,
        y: 0,
        rampAxis: 'z',
        yStart: 0.75,
        yEnd: 0,
      },
      {
        id: 'st_east_ramp_n',
        minX: 7.4,
        maxX: 11.4,
        minZ: -12.8,
        maxZ: -9.2,
        y: 0,
        rampAxis: 'z',
        yStart: 0,
        yEnd: 0.75,
      },
    ],
    pillars: [
      { id: 'st_valve_nw', x: -4.2, z: -6.2, radius: 0.85, minY: 0, maxY: 9, blocksCamera: true },
      { id: 'st_valve_ne', x: 4.2, z: -6.2, radius: 0.85, minY: 0, maxY: 9, blocksCamera: true },
      { id: 'st_valve_sw', x: -4.2, z: 4.0, radius: 0.85, minY: 0, maxY: 9, blocksCamera: true },
      { id: 'st_valve_se', x: 4.2, z: 4.0, radius: 0.85, minY: 0, maxY: 9, blocksCamera: true },
    ],
    walls: [
      { id: 'st_wall_n', minX: -12.6, maxX: 12.6, minY: 0, maxY: 10, minZ: -15.8, maxZ: -15.0, blocksCamera: true },
      { id: 'st_wall_s', minX: -12.6, maxX: 12.6, minY: 0, maxY: 10, minZ: 14.6, maxZ: 15.4, blocksCamera: true },
      { id: 'st_wall_w', minX: -12.6, maxX: -11.8, minY: 0, maxY: 10, minZ: -15.4, maxZ: 15.0, blocksCamera: true },
      { id: 'st_wall_e', minX: 11.8, maxX: 12.6, minY: 0, maxY: 10, minZ: -15.4, maxZ: 15.0, blocksCamera: true },
    ],
    doorPositions: {
      left: { x: -4.0, y: 0, z: -13.6 },
      right: { x: 4.0, y: 0, z: -13.6 },
    },
    enemySpawnPoints: [
      { x: 0, z: -4.5 },
      { x: -8.8, z: -1.5 },
      { x: 8.8, z: -1.5 },
      { x: -2.2, z: -9.8 },
      { x: 2.2, z: -9.8 },
      { x: 0, z: 2.2 },
    ],
    hazardPositions: [
      { x: 0, z: -1.2, radius: 2.2 },
      { x: 0, z: -8.0, radius: 2.0 },
    ],
  },

  // 2. ABANDONED SHOPPING CONCOURSE:
  // Broad circular-feel atrium with a central stalled escalator island, perimeter glass-framed
  // storefronts, and octagonal skylight columns creating radial kite loops.
  shopping_concourse: {
    id: 'shopping_concourse',
    playerSpawn: { x: 0, y: 0, z: 8.4 },
    bounds: { minX: -15.6, maxX: 15.6, minZ: -14.8, maxZ: 14.6 },
    walkableZones: [
      { id: 'sc_atrium_floor', minX: -15.4, maxX: 15.4, minZ: -14.6, maxZ: 14.4, y: 0 },
      { id: 'sc_north_mezz', minX: -11.0, maxX: 11.0, minZ: -14.6, maxZ: -9.4, y: 0.6 },
      {
        id: 'sc_ramp_l',
        minX: -8.6,
        maxX: -4.2,
        minZ: -9.6,
        maxZ: -6.6,
        y: 0,
        rampAxis: 'z',
        yStart: 0.6,
        yEnd: 0,
      },
      {
        id: 'sc_ramp_r',
        minX: 4.2,
        maxX: 8.6,
        minZ: -9.6,
        maxZ: -6.6,
        y: 0,
        rampAxis: 'z',
        yStart: 0.6,
        yEnd: 0,
      },
    ],
    pillars: [
      { id: 'sc_col_nw', x: -10.0, z: -5.2, radius: 0.9, minY: 0, maxY: 12, blocksCamera: true },
      { id: 'sc_col_ne', x: 10.0, z: -5.2, radius: 0.9, minY: 0, maxY: 12, blocksCamera: true },
      { id: 'sc_col_sw', x: -10.0, z: 5.4, radius: 0.9, minY: 0, maxY: 12, blocksCamera: true },
      { id: 'sc_col_se', x: 10.0, z: 5.4, radius: 0.9, minY: 0, maxY: 12, blocksCamera: true },
    ],
    walls: [
      { id: 'sc_wall_n', minX: -16.2, maxX: 16.2, minY: 0, maxY: 12, minZ: -15.4, maxZ: -14.6, blocksCamera: true },
      { id: 'sc_wall_s', minX: -16.2, maxX: 16.2, minY: 0, maxY: 12, minZ: 14.4, maxZ: 15.2, blocksCamera: true },
      { id: 'sc_wall_w', minX: -16.2, maxX: -15.4, minY: 0, maxY: 12, minZ: -15.0, maxZ: 14.8, blocksCamera: true },
      { id: 'sc_wall_e', minX: 15.4, maxX: 16.2, minY: 0, maxY: 12, minZ: -15.0, maxZ: 14.8, blocksCamera: true },
      // Central stalled kiosk/escalator island splitting direct sightlines down the center
      { id: 'sc_central_kiosk', minX: -2.4, maxX: 2.4, minY: 0, maxY: 2.8, minZ: -2.6, maxZ: 2.4, blocksCamera: true },
    ],
    doorPositions: {
      left: { x: -4.8, y: 0.6, z: -13.4 },
      right: { x: 4.8, y: 0.6, z: -13.4 },
    },
    enemySpawnPoints: [
      { x: -6.2, z: -2.2 },
      { x: 6.2, z: -2.2 },
      { x: 0, z: -7.2 },
      { x: -6.8, z: 4.8 },
      { x: 6.8, z: 4.8 },
      { x: 0, z: -11.4 },
    ],
    hazardPositions: [
      { x: -5.6, z: 1.5, radius: 2.1 },
      { x: 5.6, z: 1.5, radius: 2.1 },
    ],
  },

  // 3. INDUSTRIAL LOADING DOCK:
  // Asymmetric freight-container lanes with an elevated concrete loading apron along the north
  // and heavy steel shipping containers creating tight ambush pockets and firing alleys.
  loading_dock: {
    id: 'loading_dock',
    playerSpawn: { x: 0, y: 0, z: 8.4 },
    bounds: { minX: -15.4, maxX: 15.4, minZ: -14.8, maxZ: 14.4 },
    walkableZones: [
      { id: 'ld_yard', minX: -15.2, maxX: 15.2, minZ: -14.6, maxZ: 14.2, y: 0 },
      { id: 'ld_north_apron', minX: -14.8, maxX: 14.8, minZ: -14.6, maxZ: -8.6, y: 0.7 },
      {
        id: 'ld_ramp_center',
        minX: -3.2,
        maxX: 3.2,
        minZ: -8.8,
        maxZ: -5.6,
        y: 0,
        rampAxis: 'z',
        yStart: 0.7,
        yEnd: 0,
      },
    ],
    pillars: [
      { id: 'ld_gantry_w', x: -12.0, z: 1.5, radius: 0.75, minY: 0, maxY: 11, blocksCamera: true },
      { id: 'ld_gantry_e', x: 12.0, z: 1.5, radius: 0.75, minY: 0, maxY: 11, blocksCamera: true },
    ],
    walls: [
      { id: 'ld_wall_n', minX: -16.0, maxX: 16.0, minY: 0, maxY: 11, minZ: -15.4, maxZ: -14.6, blocksCamera: true },
      { id: 'ld_wall_s', minX: -16.0, maxX: 16.0, minY: 0, maxY: 11, minZ: 14.2, maxZ: 15.0, blocksCamera: true },
      { id: 'ld_wall_w', minX: -16.0, maxX: -15.2, minY: 0, maxY: 11, minZ: -15.0, maxZ: 14.6, blocksCamera: true },
      { id: 'ld_wall_e', minX: 15.2, maxX: 16.0, minY: 0, maxY: 11, minZ: -15.0, maxZ: 14.6, blocksCamera: true },
      // Asymmetric freight shipping containers
      { id: 'ld_container_w', minX: -9.8, maxX: -5.4, minY: 0, maxY: 3.1, minZ: -3.4, maxZ: 3.4, blocksCamera: true },
      { id: 'ld_container_e', minX: 5.4, maxX: 9.8, minY: 0, maxY: 3.1, minZ: -1.6, maxZ: 5.2, blocksCamera: true },
    ],
    doorPositions: {
      left: { x: -5.2, y: 0.7, z: -13.4 },
      right: { x: 5.2, y: 0.7, z: -13.4 },
    },
    enemySpawnPoints: [
      { x: 0, z: -2.4 },
      { x: -12.2, z: -4.2 },
      { x: 12.2, z: -4.2 },
      { x: -4.8, z: -10.8 },
      { x: 4.8, z: -10.8 },
      { x: 0, z: 5.2 },
    ],
    hazardPositions: [
      { x: 0, z: 1.6, radius: 2.3 },
    ],
  },

  // 4. RUINED OFFICE FLOOR:
  // High-rise corporate floor shattered by an anomaly collapse; concrete elevator core offsets
  // sightlines while perimeter glass-curtain columns create crisp outer flanking rings.
  office_floor: {
    id: 'office_floor',
    playerSpawn: { x: 0, y: 0, z: 8.2 },
    bounds: { minX: -14.8, maxX: 14.8, minZ: -14.6, maxZ: 14.2 },
    walkableZones: [
      { id: 'of_main_slab', minX: -14.6, maxX: 14.6, minZ: -14.4, maxZ: 14.0, y: 0 },
    ],
    pillars: [
      { id: 'of_col_1', x: -8.4, z: -8.2, radius: 0.75, minY: 0, maxY: 10, blocksCamera: true },
      { id: 'of_col_2', x: 8.4, z: -8.2, radius: 0.75, minY: 0, maxY: 10, blocksCamera: true },
      { id: 'of_col_3', x: -8.4, z: 1.4, radius: 0.75, minY: 0, maxY: 10, blocksCamera: true },
      { id: 'of_col_4', x: 8.4, z: 1.4, radius: 0.75, minY: 0, maxY: 10, blocksCamera: true },
      { id: 'of_col_5', x: -8.4, z: 8.2, radius: 0.75, minY: 0, maxY: 10, blocksCamera: true },
      { id: 'of_col_6', x: 8.4, z: 8.2, radius: 0.75, minY: 0, maxY: 10, blocksCamera: true },
    ],
    walls: [
      { id: 'of_wall_n', minX: -15.4, maxX: 15.4, minY: 0, maxY: 10, minZ: -15.2, maxZ: -14.4, blocksCamera: true },
      { id: 'of_wall_s', minX: -15.4, maxX: 15.4, minY: 0, maxY: 10, minZ: 14.0, maxZ: 14.8, blocksCamera: true },
      { id: 'of_wall_w', minX: -15.4, maxX: -14.6, minY: 0, maxY: 10, minZ: -14.8, maxZ: 14.4, blocksCamera: true },
      { id: 'of_wall_e', minX: 14.6, maxX: 15.4, minY: 0, maxY: 10, minZ: -14.8, maxZ: 14.4, blocksCamera: true },
      // Partitioned concrete elevator core walls with a central breach corridor
      { id: 'of_core_w', minX: -4.8, maxX: -2.2, minY: 0, maxY: 4.5, minZ: -4.8, maxZ: -1.4, blocksCamera: true },
      { id: 'of_core_e', minX: 2.2, maxX: 4.8, minY: 0, maxY: 4.5, minZ: -4.8, maxZ: -1.4, blocksCamera: true },
    ],
    doorPositions: {
      left: { x: -4.6, y: 0, z: -13.2 },
      right: { x: 4.6, y: 0, z: -13.2 },
    },
    enemySpawnPoints: [
      { x: 0, z: -7.8 },
      { x: -11.4, z: -3.2 },
      { x: 11.4, z: -3.2 },
      { x: -4.5, z: 3.6 },
      { x: 4.5, z: 3.6 },
      { x: 0, z: -0.2 },
    ],
    hazardPositions: [
      { x: 0, z: -3.1, radius: 1.9 },
    ],
  },

  // 5. UNDERGROUND ELECTRICAL SUBSTATION:
  // Brutalist turbine hall with heavy transformer bays, central elevated busbar deck,
  // and periodic arcing coil hazards rewarding spatial positioning.
  electrical_substation: {
    id: 'electrical_substation',
    playerSpawn: { x: 0, y: 0, z: 8.4 },
    bounds: { minX: -15.0, maxX: 15.0, minZ: -14.8, maxZ: 14.4 },
    walkableZones: [
      { id: 'es_floor', minX: -14.8, maxX: 14.8, minZ: -14.6, maxZ: 14.2, y: 0 },
      { id: 'es_center_pad', minX: -4.6, maxX: 4.6, minZ: -4.2, maxZ: 3.4, y: 0.45 },
      {
        id: 'es_ramp_s',
        minX: -3.4,
        maxX: 3.4,
        minZ: 3.2,
        maxZ: 5.8,
        y: 0,
        rampAxis: 'z',
        yStart: 0.45,
        yEnd: 0,
      },
      {
        id: 'es_ramp_n',
        minX: -3.4,
        maxX: 3.4,
        minZ: -6.8,
        maxZ: -4.0,
        y: 0,
        rampAxis: 'z',
        yStart: 0,
        yEnd: 0.45,
      },
    ],
    pillars: [
      { id: 'es_coil_nw', x: -7.8, z: -7.6, radius: 1.1, minY: 0, maxY: 10, blocksCamera: true },
      { id: 'es_coil_ne', x: 7.8, z: -7.6, radius: 1.1, minY: 0, maxY: 10, blocksCamera: true },
      { id: 'es_coil_sw', x: -7.8, z: 5.6, radius: 1.1, minY: 0, maxY: 10, blocksCamera: true },
      { id: 'es_coil_se', x: 7.8, z: 5.6, radius: 1.1, minY: 0, maxY: 10, blocksCamera: true },
    ],
    walls: [
      { id: 'es_wall_n', minX: -15.6, maxX: 15.6, minY: 0, maxY: 11, minZ: -15.4, maxZ: -14.6, blocksCamera: true },
      { id: 'es_wall_s', minX: -15.6, maxX: 15.6, minY: 0, maxY: 11, minZ: 14.2, maxZ: 15.0, blocksCamera: true },
      { id: 'es_wall_w', minX: -15.6, maxX: -14.8, minY: 0, maxY: 11, minZ: -15.0, maxZ: 14.6, blocksCamera: true },
      { id: 'es_wall_e', minX: 14.8, maxX: 15.6, minY: 0, maxY: 11, minZ: -15.0, maxZ: 14.6, blocksCamera: true },
      // Side transformer housings
      { id: 'es_xfmr_w', minX: -14.8, maxX: -11.4, minY: 0, maxY: 4.2, minZ: -3.2, maxZ: 2.2, blocksCamera: true },
      { id: 'es_xfmr_e', minX: 11.4, maxX: 14.8, minY: 0, maxY: 4.2, minZ: -3.2, maxZ: 2.2, blocksCamera: true },
    ],
    doorPositions: {
      left: { x: -4.4, y: 0, z: -13.4 },
      right: { x: 4.4, y: 0, z: -13.4 },
    },
    enemySpawnPoints: [
      { x: 0, z: -0.6 },
      { x: -10.8, z: -7.5 },
      { x: 10.8, z: -7.5 },
      { x: -5.2, z: -9.8 },
      { x: 5.2, z: -9.8 },
      { x: -9.6, z: 3.4 },
      { x: 9.6, z: 3.4 },
    ],
    hazardPositions: [
      { x: -7.8, z: -1.0, radius: 2.4 },
      { x: 7.8, z: -1.0, radius: 2.4 },
    ],
  },

  // 6. COLLAPSED RAILWAY PLATFORM:
  // Twin commuter platforms separated by a sunken gravel rail bed containing a derailed steel coach
  // that splits the arena diagonally and gives strong flanking + high-ground positioning.
  railway_platform: {
    id: 'railway_platform',
    playerSpawn: { x: 0, y: 0, z: 8.6 },
    bounds: { minX: -15.2, maxX: 15.2, minZ: -15.0, maxZ: 14.6 },
    walkableZones: [
      { id: 'rp_track_bed', minX: -15.0, maxX: 15.0, minZ: -14.8, maxZ: 14.4, y: 0 },
      { id: 'rp_west_platform', minX: -15.0, maxX: -7.6, minZ: -11.5, maxZ: 10.2, y: 0.75 },
      {
        id: 'rp_west_ramp_s',
        minX: -14.2,
        maxX: -8.0,
        minZ: 10.0,
        maxZ: 13.0,
        y: 0,
        rampAxis: 'z',
        yStart: 0.75,
        yEnd: 0,
      },
      {
        id: 'rp_west_ramp_n',
        minX: -14.2,
        maxX: -8.0,
        minZ: -14.0,
        maxZ: -11.2,
        y: 0,
        rampAxis: 'z',
        yStart: 0,
        yEnd: 0.75,
      },
      { id: 'rp_east_platform', minX: 7.6, maxX: 15.0, minZ: -11.5, maxZ: 10.2, y: 0.75 },
      {
        id: 'rp_east_ramp_s',
        minX: 8.0,
        maxX: 14.2,
        minZ: 10.0,
        maxZ: 13.0,
        y: 0,
        rampAxis: 'z',
        yStart: 0.75,
        yEnd: 0,
      },
      {
        id: 'rp_east_ramp_n',
        minX: 8.0,
        maxX: 14.2,
        minZ: -14.0,
        maxZ: -11.2,
        y: 0,
        rampAxis: 'z',
        yStart: 0,
        yEnd: 0.75,
      },
    ],
    pillars: [
      { id: 'rp_canopy_nw', x: -11.4, z: -6.2, radius: 0.7, minY: 0.75, maxY: 10, blocksCamera: true },
      { id: 'rp_canopy_sw', x: -11.4, z: 4.8, radius: 0.7, minY: 0.75, maxY: 10, blocksCamera: true },
      { id: 'rp_canopy_ne', x: 11.4, z: -6.2, radius: 0.7, minY: 0.75, maxY: 10, blocksCamera: true },
      { id: 'rp_canopy_se', x: 11.4, z: 4.8, radius: 0.7, minY: 0.75, maxY: 10, blocksCamera: true },
    ],
    walls: [
      { id: 'rp_wall_n', minX: -15.8, maxX: 15.8, minY: 0, maxY: 11, minZ: -15.6, maxZ: -14.8, blocksCamera: true },
      { id: 'rp_wall_s', minX: -15.8, maxX: 15.8, minY: 0, maxY: 11, minZ: 14.4, maxZ: 15.2, blocksCamera: true },
      { id: 'rp_wall_w', minX: -15.8, maxX: -15.0, minY: 0, maxY: 11, minZ: -15.2, maxZ: 14.8, blocksCamera: true },
      { id: 'rp_wall_e', minX: 15.0, maxX: 15.8, minY: 0, maxY: 11, minZ: -15.2, maxZ: 14.8, blocksCamera: true },
      // Derailed commuter coach resting in the central track bed
      { id: 'rp_derailed_car', minX: -2.0, maxX: 2.0, minY: 0, maxY: 3.2, minZ: -5.2, maxZ: 3.2, blocksCamera: true },
    ],
    doorPositions: {
      left: { x: -4.2, y: 0, z: -13.6 },
      right: { x: 4.2, y: 0, z: -13.6 },
    },
    enemySpawnPoints: [
      { x: -10.5, z: -1.0 },
      { x: 10.5, z: -1.0 },
      { x: -4.4, z: -8.6 },
      { x: 4.4, z: -8.6 },
      { x: 0, z: -10.4 },
      { x: -4.6, z: 5.4 },
      { x: 4.6, z: 5.4 },
    ],
    hazardPositions: [
      { x: 0, z: -7.6, radius: 2.1 },
    ],
  },
};

export function isNewUrbanChamberId(
  id: string
): id is Exclude<UrbanSceneId, 'urban_garage' | 'urban_subway' | 'urban_rooftop'> {
  return id in NEW_URBAN_CHAMBERS_PHYSICS;
}
