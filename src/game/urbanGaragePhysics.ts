import type { ColliderBox, ColliderCylinder, Vec3, WalkableZone } from './types';

/**
 * Shared architectural & collision coordinates for M7.5A: UNDERGROUND PARKING GARAGE (Sector B2).
 * Both the 3D scene builder (urbanGarageBuilder.ts) and fixed-timestep physics (physics.ts)
 * consume these exact dimensions so visuals and collision align 1:1.
 *
 * Layout (32m wide × 34m deep, ceiling height 5.2m):
 * - Clear central two-lane combat aisle: X in [-7.8, +7.8], Z in [-10.5, +11.8]
 * - West & East parking bays with numbered spaces and 4 parked perimeter vehicles
 * - 8 structural concrete columns along X = ±8.6 and flanking the North concrete exit ramp
 * - Service Entrance on West wall (Z = -10.6), Emergency Exit on East wall (Z = -1.6)
 * - Concrete Exit Ramp rising at North end (Z = -14.0 .. -17.0, blocked by security barrier)
 * - Focal Supernatural Landmark ("B2 Rift Fracture") anchored at North-East bay (X = 2.9, Z = -11.4)
 */

export const URBAN_GARAGE_BOUNDS = {
  minX: -16.0,
  maxX: 16.0,
  minZ: -17.0,
  maxZ: 17.0,
  ceilingY: 5.2,
} as const;

export const URBAN_GARAGE_SPAWN = {
  playerSpawn: { x: 0, y: 0, z: 9.2 } as Vec3,
  stalkerSpawn: { x: -0.4, z: -2.2, yaw: Math.PI },
} as const;

export interface ParkedCarPlacement {
  id: string;
  /** Center X, Z on garage floor */
  x: number;
  z: number;
  /** Yaw in radians (0 = facing +Z, Math.PI/2 = facing +X) */
  yaw: number;
  /** Half extents in world X / Z for solid AABB collider */
  halfX: number;
  halfZ: number;
  height: number;
  bodyStyle: 'sedan' | 'hatchback' | 'suv';
  paintHex: number;
  hazardsOn?: boolean;
  stallLabel: string;
}

export const URBAN_GARAGE_CARS: ParkedCarPlacement[] = [
  {
    id: 'car_west_02',
    x: -12.8,
    z: 4.8,
    yaw: Math.PI * 0.5,
    halfX: 2.25,
    halfZ: 1.02,
    height: 1.48,
    bodyStyle: 'sedan',
    paintHex: 0x2d3440,
    stallLabel: '02',
  },
  {
    id: 'car_west_05',
    x: -12.6,
    z: -4.1,
    yaw: Math.PI * 0.5 + 0.08,
    halfX: 2.15,
    halfZ: 1.04,
    height: 1.44,
    bodyStyle: 'hatchback',
    paintHex: 0x52282d,
    hazardsOn: true,
    stallLabel: '05',
  },
  {
    id: 'car_east_11',
    x: 12.8,
    z: 4.8,
    yaw: -Math.PI * 0.5,
    halfX: 2.32,
    halfZ: 1.06,
    height: 1.66,
    bodyStyle: 'suv',
    paintHex: 0x6f757c,
    stallLabel: '11',
  },
  {
    id: 'car_east_15',
    x: 12.8,
    z: -11.6,
    yaw: -Math.PI * 0.5 - 0.04,
    halfX: 2.24,
    halfZ: 1.02,
    height: 1.48,
    bodyStyle: 'sedan',
    paintHex: 0x1f242c,
    stallLabel: '15',
  },
];

export const URBAN_GARAGE_LANDMARKS = {
  riftPos: { x: 3.1, y: 0, z: -11.4 } as Vec3,
  rampCenter: { x: -2.4, y: 0, z: -16.8 } as Vec3,
  serviceEntrance: { x: -16.0, y: 0, z: -10.6 } as Vec3,
  emergencyExit: { x: 16.0, y: 0, z: -6.8 } as Vec3,
} as const;

export const URBAN_GARAGE_WALKABLE_ZONES: WalkableZone[] = [
  // Main concrete parking deck floor
  {
    id: 'garage_main_deck',
    minX: -15.85,
    maxX: 15.85,
    minZ: -16.2,
    maxZ: 16.4,
    y: 0,
  },
  // Lower concrete ramp apron leading north up toward the shuttered exit lane
  {
    id: 'garage_ramp_apron',
    minX: -5.4,
    maxX: 0.6,
    minZ: -19.2,
    maxZ: -15.9,
    y: 0,
    rampAxis: 'z',
    yStart: 0.62,
    yEnd: 0,
  },
];

// Square concrete structural pillars represented as tight cylindrical colliders for smooth melee/dash sliding
export const URBAN_GARAGE_PILLARS: ColliderCylinder[] = [
  // West structural bay line (X = -8.6)
  { id: 'garage_col_w1', x: -8.6, z: 9.0, radius: 0.64, minY: 0, maxY: 5.3, blocksCamera: true },
  { id: 'garage_col_w2', x: -8.6, z: 0.5, radius: 0.64, minY: 0, maxY: 5.3, blocksCamera: true },
  { id: 'garage_col_w3', x: -8.6, z: -8.0, radius: 0.64, minY: 0, maxY: 5.3, blocksCamera: true },
  // East structural bay line (X = +8.6)
  { id: 'garage_col_e1', x: 8.6, z: 9.0, radius: 0.64, minY: 0, maxY: 5.3, blocksCamera: true },
  { id: 'garage_col_e2', x: 8.6, z: 0.5, radius: 0.64, minY: 0, maxY: 5.3, blocksCamera: true },
  { id: 'garage_col_e3', x: 8.6, z: -8.0, radius: 0.64, minY: 0, maxY: 5.3, blocksCamera: true },
  // Rear ramp framing columns (Z = -15.2)
  { id: 'garage_col_nw', x: -6.1, z: -15.2, radius: 0.62, minY: 0, maxY: 5.3, blocksCamera: true },
  { id: 'garage_col_ne', x: 1.4, z: -15.2, radius: 0.62, minY: 0, maxY: 5.3, blocksCamera: true },
];

export const URBAN_GARAGE_WALLS: ColliderBox[] = [
  // Outer concrete perimeter walls
  { id: 'garage_wall_south', minX: -16.8, maxX: 16.8, minY: 0, maxY: 5.6, minZ: 16.4, maxZ: 17.6, blocksCamera: true },
  { id: 'garage_wall_west', minX: -17.2, maxX: -15.9, minY: 0, maxY: 5.6, minZ: -17.4, maxZ: 17.4, blocksCamera: true },
  { id: 'garage_wall_east', minX: 15.9, maxX: 17.2, minY: 0, maxY: 5.6, minZ: -17.4, maxZ: 17.4, blocksCamera: true },
  // North wall split around the concrete ramp throat (X: -5.5 .. +0.7)
  { id: 'garage_wall_north_w', minX: -16.8, maxX: -5.5, minY: 0, maxY: 5.6, minZ: -17.2, maxZ: -16.1, blocksCamera: true },
  { id: 'garage_wall_north_e', minX: 0.7, maxX: 16.8, minY: 0, maxY: 5.6, minZ: -17.2, maxZ: -16.1, blocksCamera: true },
  // Ramp retaining side curbs and upper security barrier gate at Z = -19.2
  { id: 'garage_ramp_side_w', minX: -6.2, maxX: -5.45, minY: 0, maxY: 4.8, minZ: -20.0, maxZ: -16.0, blocksCamera: true },
  { id: 'garage_ramp_side_e', minX: 0.65, maxX: 1.4, minY: 0, maxY: 4.8, minZ: -20.0, maxZ: -16.0, blocksCamera: true },
  { id: 'garage_ramp_gate', minX: -5.8, maxX: 1.0, minY: 0, maxY: 4.5, minZ: -20.0, maxZ: -19.1, blocksCamera: true },
  // Solid AABB colliders matching the 4 parked perimeter vehicles (blocks actors, not camera)
  ...URBAN_GARAGE_CARS.map<ColliderBox>((car) => ({
    id: `collider_${car.id}`,
    minX: car.x - car.halfX,
    maxX: car.x + car.halfX,
    minY: 0,
    maxY: car.height,
    minZ: car.z - car.halfZ,
    maxZ: car.z + car.halfZ,
    blocksCamera: false,
  })),
  // Utility breaker/service island & concrete barrier at SE corner for perimeter silhouettes
  { id: 'garage_service_bollard_block', minX: -15.8, maxX: -14.7, minY: 0, maxY: 1.2, minZ: -12.6, maxZ: -11.9, blocksCamera: false },
  { id: 'garage_rift_core_crater', minX: 2.25, maxX: 3.55, minY: 0, maxY: 2.8, minZ: -12.05, maxZ: -10.75, blocksCamera: false },
];
