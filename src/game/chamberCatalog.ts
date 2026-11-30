/**
 * SHADOWSTEP — M9.1 Modular Chamber Catalog.
 *
 * Central strongly-typed registry unifying the 3 migrated arenas (Parking Garage,
 * Subway Platform, Spire Rooftop) with the 6 new authored urban chambers:
 *   1. Flooded Underground Service Tunnel
 *   2. Abandoned Shopping Concourse
 *   3. Industrial Loading Dock
 *   4. Ruined Office Floor
 *   5. Underground Electrical Substation
 *   6. Collapsed Railway Platform
 */

import type { SpecialChamberCategory, UrbanSceneId, Vec3 } from './types';
import { URBAN_GARAGE_BOUNDS, URBAN_GARAGE_SPAWN } from './urbanGaragePhysics';
import { URBAN_ROOFTOP_BOUNDS, URBAN_ROOFTOP_SPAWN } from './urbanRooftopPhysics';
import { URBAN_SUBWAY_BOUNDS, URBAN_SUBWAY_SPAWN } from './urbanSubwayPhysics';
import { NEW_URBAN_CHAMBERS_PHYSICS } from './urbanChambersPhysics';

export type ChamberEnvironmentTheme =
  | 'concrete_parking'
  | 'transit_tunnel'
  | 'spire_rooftop'
  | 'flooded_service'
  | 'abandoned_concourse'
  | 'industrial_dock'
  | 'ruined_office'
  | 'electrical_substation'
  | 'collapsed_railway';

export interface ChamberCatalogEntry {
  readonly id: UrbanSceneId;
  readonly name: string;
  readonly sectorCode: string;
  readonly subtitle: string;
  readonly theme: ChamberEnvironmentTheme;
  readonly minDifficultyTier: 1 | 2 | 3 | 4 | 5;
  readonly maxDifficultyTier: 1 | 2 | 3 | 4 | 5;
  readonly bossEligible: boolean;
  readonly eligibleCategories: readonly SpecialChamberCategory[];
  readonly playerSpawn: Readonly<Vec3>;
  readonly bounds: Readonly<{ minX: number; maxX: number; minZ: number; maxZ: number }>;
  readonly enemySpawnPoints: ReadonlyArray<Readonly<{ x: number; z: number }>>;
  readonly hazardPositions: ReadonlyArray<Readonly<{ x: number; z: number; radius: number }>>;
  readonly doorPositions: Readonly<{
    left: Readonly<Vec3>;
    right: Readonly<Vec3>;
  }>;
  readonly accentHex: string;
}

export const CHAMBER_CATALOG: Readonly<Record<UrbanSceneId, ChamberCatalogEntry>> = Object.freeze({
  urban_garage: {
    id: 'urban_garage',
    name: 'Sector B2 · Underground Parking',
    sectorCode: 'SECTOR B2',
    subtitle: 'Sub-level concrete deck fractured by an active cyan rift',
    theme: 'concrete_parking',
    minDifficultyTier: 1,
    maxDifficultyTier: 4,
    bossEligible: false,
    eligibleCategories: ['combat', 'elite_hunt', 'sanctuary', 'anomaly_cache', 'corrupted_shrine', 'fracture_trial'],
    playerSpawn: URBAN_GARAGE_SPAWN.playerSpawn,
    bounds: URBAN_GARAGE_BOUNDS,
    enemySpawnPoints: [
      { x: -4.2, z: -4.8 },
      { x: 4.2, z: -4.8 },
      { x: 0, z: -8.6 },
      { x: -6.6, z: 0.6 },
      { x: 6.6, z: 0.6 },
      { x: 0, z: -2.0 },
    ],
    hazardPositions: [{ x: 0, z: -5.2, radius: 2.0 }],
    doorPositions: {
      left: { x: -4.2, y: 0, z: -13.6 },
      right: { x: 4.2, y: 0, z: -13.6 },
    },
    accentHex: '#38e8f2',
  },
  urban_subway: {
    id: 'urban_subway',
    name: 'Line 04 · Anomaly Subway Platform',
    sectorCode: 'LINE 04',
    subtitle: 'Derailed transit concourse pulsing with crimson lockdown strobes',
    theme: 'transit_tunnel',
    minDifficultyTier: 1,
    maxDifficultyTier: 4,
    bossEligible: false,
    eligibleCategories: ['combat', 'elite_hunt', 'fracture_trial', 'corrupted_shrine', 'anomaly_cache'],
    playerSpawn: URBAN_SUBWAY_SPAWN.playerSpawn,
    bounds: URBAN_SUBWAY_BOUNDS,
    enemySpawnPoints: [
      { x: -5.2, z: -4.2 },
      { x: 5.2, z: -4.2 },
      { x: 0, z: -8.2 },
      { x: -7.5, z: 2.0 },
      { x: 7.5, z: 2.0 },
      { x: 0, z: -1.4 },
    ],
    hazardPositions: [{ x: 0, z: -5.8, radius: 2.2 }],
    doorPositions: {
      left: { x: -4.6, y: 0, z: -13.4 },
      right: { x: 4.6, y: 0, z: -13.4 },
    },
    accentHex: '#f43f5e',
  },
  urban_rooftop: {
    id: 'urban_rooftop',
    name: 'Spire 404 · Rooftop Overlook',
    sectorCode: 'SPIRE 404',
    subtitle: 'Rain-slicked skyscraper helipad beneath the Fracture Sky Rift',
    theme: 'spire_rooftop',
    minDifficultyTier: 3,
    maxDifficultyTier: 5,
    bossEligible: true,
    eligibleCategories: ['combat', 'elite_hunt', 'boss'],
    playerSpawn: URBAN_ROOFTOP_SPAWN.playerSpawn,
    bounds: URBAN_ROOFTOP_BOUNDS,
    enemySpawnPoints: [
      { x: 0, z: -6.4 },
      { x: -6.2, z: -4.2 },
      { x: 6.2, z: -4.2 },
      { x: -5.8, z: 3.2 },
      { x: 5.8, z: 3.2 },
      { x: 0, z: -1.6 },
    ],
    hazardPositions: [{ x: 0, z: -4.0, radius: 2.4 }],
    doorPositions: {
      left: { x: -4.5, y: 0, z: -13.4 },
      right: { x: 4.5, y: 0, z: -13.4 },
    },
    accentHex: '#b784f7',
  },
  service_tunnel: {
    id: 'service_tunnel',
    name: 'Drain 07 · Flooded Service Tunnel',
    sectorCode: 'DRAIN 07',
    subtitle: 'Submerged maintenance canal flanked by elevated steel catwalks',
    theme: 'flooded_service',
    minDifficultyTier: 1,
    maxDifficultyTier: 4,
    bossEligible: false,
    eligibleCategories: ['combat', 'sanctuary', 'anomaly_cache', 'corrupted_shrine', 'elite_hunt'],
    playerSpawn: NEW_URBAN_CHAMBERS_PHYSICS.service_tunnel.playerSpawn,
    bounds: NEW_URBAN_CHAMBERS_PHYSICS.service_tunnel.bounds,
    enemySpawnPoints: NEW_URBAN_CHAMBERS_PHYSICS.service_tunnel.enemySpawnPoints,
    hazardPositions: NEW_URBAN_CHAMBERS_PHYSICS.service_tunnel.hazardPositions,
    doorPositions: NEW_URBAN_CHAMBERS_PHYSICS.service_tunnel.doorPositions,
    accentHex: '#38e8f2',
  },
  shopping_concourse: {
    id: 'shopping_concourse',
    name: 'Atrium 12 · Abandoned Concourse',
    sectorCode: 'ATRIUM 12',
    subtitle: 'Shattered two-tier retail gallery circling a stalled escalator island',
    theme: 'abandoned_concourse',
    minDifficultyTier: 1,
    maxDifficultyTier: 4,
    bossEligible: false,
    eligibleCategories: ['combat', 'elite_hunt', 'anomaly_cache', 'sanctuary', 'fracture_trial'],
    playerSpawn: NEW_URBAN_CHAMBERS_PHYSICS.shopping_concourse.playerSpawn,
    bounds: NEW_URBAN_CHAMBERS_PHYSICS.shopping_concourse.bounds,
    enemySpawnPoints: NEW_URBAN_CHAMBERS_PHYSICS.shopping_concourse.enemySpawnPoints,
    hazardPositions: NEW_URBAN_CHAMBERS_PHYSICS.shopping_concourse.hazardPositions,
    doorPositions: NEW_URBAN_CHAMBERS_PHYSICS.shopping_concourse.doorPositions,
    accentHex: '#7cecf4',
  },
  loading_dock: {
    id: 'loading_dock',
    name: 'Bay 07 · Industrial Loading Dock',
    sectorCode: 'BAY 07',
    subtitle: 'Freight container choke lanes rising to a steel loading apron',
    theme: 'industrial_dock',
    minDifficultyTier: 1,
    maxDifficultyTier: 4,
    bossEligible: false,
    eligibleCategories: ['combat', 'elite_hunt', 'fracture_trial', 'corrupted_shrine'],
    playerSpawn: NEW_URBAN_CHAMBERS_PHYSICS.loading_dock.playerSpawn,
    bounds: NEW_URBAN_CHAMBERS_PHYSICS.loading_dock.bounds,
    enemySpawnPoints: NEW_URBAN_CHAMBERS_PHYSICS.loading_dock.enemySpawnPoints,
    hazardPositions: NEW_URBAN_CHAMBERS_PHYSICS.loading_dock.hazardPositions,
    doorPositions: NEW_URBAN_CHAMBERS_PHYSICS.loading_dock.doorPositions,
    accentHex: '#f59e0b',
  },
  office_floor: {
    id: 'office_floor',
    name: 'Tower C · Ruined Office Floor',
    sectorCode: 'FLOOR 19',
    subtitle: 'Breached corporate floorplate with glass-curtain flanking corridors',
    theme: 'ruined_office',
    minDifficultyTier: 2,
    maxDifficultyTier: 5,
    bossEligible: true,
    eligibleCategories: ['combat', 'elite_hunt', 'corrupted_shrine', 'anomaly_cache', 'boss'],
    playerSpawn: NEW_URBAN_CHAMBERS_PHYSICS.office_floor.playerSpawn,
    bounds: NEW_URBAN_CHAMBERS_PHYSICS.office_floor.bounds,
    enemySpawnPoints: NEW_URBAN_CHAMBERS_PHYSICS.office_floor.enemySpawnPoints,
    hazardPositions: NEW_URBAN_CHAMBERS_PHYSICS.office_floor.hazardPositions,
    doorPositions: NEW_URBAN_CHAMBERS_PHYSICS.office_floor.doorPositions,
    accentHex: '#b784f7',
  },
  electrical_substation: {
    id: 'electrical_substation',
    name: 'Grid 09 · Electrical Substation',
    sectorCode: 'GRID 09',
    subtitle: 'High-voltage transformer vault humming with unstable busbar arcs',
    theme: 'electrical_substation',
    minDifficultyTier: 2,
    maxDifficultyTier: 5,
    bossEligible: true,
    eligibleCategories: ['combat', 'elite_hunt', 'fracture_trial', 'corrupted_shrine', 'boss'],
    playerSpawn: NEW_URBAN_CHAMBERS_PHYSICS.electrical_substation.playerSpawn,
    bounds: NEW_URBAN_CHAMBERS_PHYSICS.electrical_substation.bounds,
    enemySpawnPoints: NEW_URBAN_CHAMBERS_PHYSICS.electrical_substation.enemySpawnPoints,
    hazardPositions: NEW_URBAN_CHAMBERS_PHYSICS.electrical_substation.hazardPositions,
    doorPositions: NEW_URBAN_CHAMBERS_PHYSICS.electrical_substation.doorPositions,
    accentHex: '#38e8f2',
  },
  railway_platform: {
    id: 'railway_platform',
    name: 'Spur 06 · Collapsed Railway',
    sectorCode: 'SPUR 06',
    subtitle: 'Twin elevated platforms split by a derailed steel commuter coach',
    theme: 'collapsed_railway',
    minDifficultyTier: 1,
    maxDifficultyTier: 4,
    bossEligible: false,
    eligibleCategories: ['combat', 'elite_hunt', 'sanctuary', 'fracture_trial', 'anomaly_cache'],
    playerSpawn: NEW_URBAN_CHAMBERS_PHYSICS.railway_platform.playerSpawn,
    bounds: NEW_URBAN_CHAMBERS_PHYSICS.railway_platform.bounds,
    enemySpawnPoints: NEW_URBAN_CHAMBERS_PHYSICS.railway_platform.enemySpawnPoints,
    hazardPositions: NEW_URBAN_CHAMBERS_PHYSICS.railway_platform.hazardPositions,
    doorPositions: NEW_URBAN_CHAMBERS_PHYSICS.railway_platform.doorPositions,
    accentHex: '#f43f5e',
  },
});

export const ALL_URBAN_CHAMBER_IDS: readonly UrbanSceneId[] = Object.freeze(
  Object.keys(CHAMBER_CATALOG) as UrbanSceneId[]
);

export const BOSS_ELIGIBLE_CHAMBER_IDS: readonly UrbanSceneId[] = Object.freeze(
  ALL_URBAN_CHAMBER_IDS.filter((id) => CHAMBER_CATALOG[id].bossEligible)
);

export function getChamberCatalogEntry(id: UrbanSceneId): ChamberCatalogEntry {
  return CHAMBER_CATALOG[id] ?? CHAMBER_CATALOG.urban_garage;
}
