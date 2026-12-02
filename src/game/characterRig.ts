import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { loadCachedGlb } from './glbAssetLoader';
import {
  attachMageArmorPieces,
  buildMageSkinnedGarments,
  buildSculptedHood,
  buildSculptedMask,
  normalizeBoneName,
} from './characterGarments';
import { createCharacterMaterialSet } from './characterMaterials';
import {
  buildModernProtagonistVisuals,
  type ModernProtagonistBuildResult,
} from './modernProtagonist';
import {
  createMixamoHeroRetargeter,
  HERO_MODEL_HEIGHT_SCALE,
  type MixamoRetargeterInstance,
} from './mixamoRetargeter';
import { buildGravebreakerVisual, type GravebreakerVisual } from './gravebreaker';
import {
  buildPhaseBladeVisual,
  buildResonanceStaffVisual,
  buildVoidBowVisual,
  type PhaseBladeVisual,
  type ResonanceStaffVisual,
  type VoidBowVisual,
} from './referenceWeapons';
import { buildRiftScytheVisual, type RiftScytheVisual } from './riftScythe';
import { buildSpectralDaggerVisual, type SpectralDaggerVisual } from './spectralDagger';
import { buildVoidReaperPistolVisual, type VoidReaperPistolVisual } from './voidReapers';
import type { LocomotionTier } from './animationTiming';
import type { CombatForm, WeaponId } from './types';
import {
  evaluateChoreographyPose,
  type ChoreographyId,
} from './weaponChoreography';

export type PlayerClipName =
  | 'Idle'
  | 'Walk'
  | 'Run'
  | 'Sprint'
  | 'Jump'
  | 'Fall'
  | 'Land'
  | 'Dash'
  | 'Attack1'
  | 'Attack2'
  | 'Attack3'
  | 'DashStrike'
  | 'GbAttack1'
  | 'GbAttack2'
  | 'GbAttack3'
  | 'GbDashStrike'
  | 'GbRuptureCharge'
  | 'GbRuptureRelease'
  | 'VrFireRight'
  | 'VrFireLeft'
  | 'VrNullshotCharge'
  | 'VrNullshotFire'
  | 'VrCrossfire'
  | 'RsChainLash'
  | 'RsCrescentSweep'
  | 'RsRiftReap'
  | 'RsSeverance'
  | 'RsEventHorizon'
  | 'ThrowDagger'
  | 'BlinkArrive'
  | 'HadesCast'
  | 'HadesCall'
  | 'HadesGreaterCall'
  | 'MageCast'
  | 'MageNova'
  | 'MageVeil'
  | 'HitReact'
  | 'Death';

export interface LocomotionPhaseInfo {
  tier: LocomotionTier;
  phase: number;
  duration: number;
}

export interface PlayerRig {
  root: THREE.Group;
  contactShadow: THREE.Mesh;
  mageFocuses: THREE.Group[];
  currentClip: PlayerClipName;
  isLoaded: boolean;
  update: (dt: number) => void;
  playClip: (name: PlayerClipName, fadeSeconds?: number, timeScale?: number, loopOnce?: boolean, forceRestart?: boolean) => void;
  triggerChoreography: (id: ChoreographyId, durationSec: number) => void;
  clearChoreography: () => void;
  setFormVisuals: (form: CombatForm) => void;
  setWeaponVisuals: (weaponId: WeaponId) => void;
  setWeaponCharge: (charging: boolean, chargeRatio: number) => void;
  setWeaponHeatVisual: (heatRatio: number, overheated: boolean) => void;
  setUltimateVisuals: (weaponId: WeaponId, active: boolean, isGreater: boolean) => void;
  triggerPistolRecoil: (hand: 'left' | 'right') => void;
  setScytheExtension: (extensionRatio: number, sweepAngle?: number) => void;
  setHitFlash: (amount: number) => void;
  getLocomotionPhase: () => LocomotionPhaseInfo | null;
  getRightHandWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  getLeftHandWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

type ClipTransformMode = 'none' | 'mirrorX' | 'twinArms';

interface ClipMapping {
  sourceName: string;
  baseSpeed: number;
  startOffset?: number;
  transform?: ClipTransformMode;
}

/**
 * Authentic UAL skeletal clip mappings calibrated to exact bone-track contact timestamps:
 * - Walk_Loop (1.333s): foot contacts at 0.18 / 0.68
 * - Jog_Fwd_Loop (0.917s): foot contacts at 0.04 / 0.57 (base 6.4 m/s combat run)
 * - Sprint_Loop (0.667s): foot contacts at 0.04 / 0.54 (9.8 m/s sprint)
 *
 * M7 Dagger Combat Clips (eliminates placeholder Punch_Jab / Punch_Cross!):
 * Note: ual_humanoid.glb only ships ONE native melee blade clip (`Sword_Attack`).
 * Because its 53 Rigify bones have verified mathematical X-symmetry (`(qx, -qy, -qz, qw)`),
 * we derive three distinct full-body blade slashes directly from `Sword_Attack`:
 * - Attack1: Right-hand forehand diagonal slash (`Sword_Attack`, crisp early cut)
 * - Attack2: Left-hand reverse slash (`mirrorClipAcrossX(Sword_Attack)` — swaps .L/.R & reflects torso/arm sweep)
 * - Attack3: Twin cross-cleave finisher (`buildTwinSlashClip(Sword_Attack)` — drives both arms synchronously!)
 * - ThrowDagger (Spectral Fan Special): Wide forward release from `Spell_Simple_Shoot`
 * - BlinkArrive: Rapid mirrored arrival slice from `Sword_Attack`
 */
const ASSASSIN_CLIPS: Record<PlayerClipName, ClipMapping> = {
  Idle: { sourceName: 'Idle_Loop', baseSpeed: 0.92 },
  Walk: { sourceName: 'Walk_Loop', baseSpeed: 1.08 },
  Run: { sourceName: 'Jog_Fwd_Loop', baseSpeed: 1.1 },
  Sprint: { sourceName: 'Sprint_Loop', baseSpeed: 1.12 },
  Jump: { sourceName: 'Jump_Start', baseSpeed: 2.15, startOffset: 0.1 },
  Fall: { sourceName: 'Jump_Loop', baseSpeed: 1.12 },
  Land: { sourceName: 'Jump_Land', baseSpeed: 2.35, startOffset: 0.08 },
  Dash: { sourceName: 'Roll', baseSpeed: 3.55, startOffset: 0.08 },
  Attack1: { sourceName: 'Sword_Attack', baseSpeed: 2.35, startOffset: 0.18, transform: 'none' },
  Attack2: { sourceName: 'Sword_Attack', baseSpeed: 2.45, startOffset: 0.18, transform: 'mirrorX' },
  Attack3: { sourceName: 'Sword_Attack', baseSpeed: 2.0, startOffset: 0.17, transform: 'twinArms' },
  DashStrike: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 2.6, startOffset: 0.04, transform: 'twinArms' },
  // M8.4A Gravebreaker heavy two-handed greatsword combat clips (deliberate cadence & distinct arcs)
  GbAttack1: { sourceName: 'Sword_Attack', baseSpeed: 1.28, startOffset: 0.08, transform: 'none' },
  GbAttack2: { sourceName: 'Sword_Attack', baseSpeed: 1.2, startOffset: 0.07, transform: 'mirrorX' },
  GbAttack3: { sourceName: 'Sword_Attack', baseSpeed: 0.96, startOffset: 0.03, transform: 'twinArms' },
  GbDashStrike: { sourceName: 'Sword_Attack', baseSpeed: 1.56, startOffset: 0.12, transform: 'none' },
  GbRuptureCharge: { sourceName: 'Spell_Simple_Enter', baseSpeed: 0.65, startOffset: 0.0, transform: 'none' },
  GbRuptureRelease: { sourceName: 'Sword_Attack', baseSpeed: 1.26, startOffset: 0.14, transform: 'twinArms' },
  // M8.4B Void Reapers dual pistol clips
  VrFireRight: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 2.8, startOffset: 0.02, transform: 'none' },
  VrFireLeft: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 2.8, startOffset: 0.02, transform: 'mirrorX' },
  VrNullshotCharge: { sourceName: 'Spell_Simple_Enter', baseSpeed: 0.85, startOffset: 0.0, transform: 'twinArms' },
  VrNullshotFire: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 2.2, startOffset: 0.02, transform: 'twinArms' },
  VrCrossfire: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 3.1, startOffset: 0.02, transform: 'twinArms' },
  // M8.4B Rift Scythe chained controller clips
  RsChainLash: { sourceName: 'Sword_Attack', baseSpeed: 1.75, startOffset: 0.12, transform: 'none' },
  RsCrescentSweep: { sourceName: 'Sword_Attack', baseSpeed: 1.55, startOffset: 0.09, transform: 'mirrorX' },
  RsRiftReap: { sourceName: 'Sword_Attack', baseSpeed: 1.38, startOffset: 0.06, transform: 'twinArms' },
  RsSeverance: { sourceName: 'Sword_Attack', baseSpeed: 1.95, startOffset: 0.14, transform: 'mirrorX' },
  RsEventHorizon: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.8, startOffset: 0.02, transform: 'none' },
  ThrowDagger: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 2.2, startOffset: 0.04, transform: 'none' },
  BlinkArrive: { sourceName: 'Sword_Attack', baseSpeed: 2.6, startOffset: 0.23, transform: 'mirrorX' },
  HadesCast: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 2.4, startOffset: 0.02, transform: 'none' },
  HadesCall: { sourceName: 'Spell_Simple_Enter', baseSpeed: 1.65, startOffset: 0.0, transform: 'twinArms' },
  HadesGreaterCall: { sourceName: 'Spell_Simple_Enter', baseSpeed: 1.25, startOffset: 0.0, transform: 'twinArms' },
  MageCast: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.65, startOffset: 0.02 },
  MageNova: { sourceName: 'Spell_Simple_Enter', baseSpeed: 1.25 },
  MageVeil: { sourceName: 'Spell_Simple_Exit', baseSpeed: 1.35 },
  HitReact: { sourceName: 'Hit_Chest', baseSpeed: 1.25 },
  Death: { sourceName: 'Death01', baseSpeed: 1.55 },
};

const MAGE_CLIPS: Record<PlayerClipName, ClipMapping> = {
  Idle: { sourceName: 'Spell_Simple_Idle_Loop', baseSpeed: 0.92 },
  Walk: { sourceName: 'Walk_Formal_Loop', baseSpeed: 1.08 },
  Run: { sourceName: 'Jog_Fwd_Loop', baseSpeed: 1.06 },
  Sprint: { sourceName: 'Sprint_Loop', baseSpeed: 1.06 },
  Jump: { sourceName: 'Jump_Start', baseSpeed: 2.05, startOffset: 0.1 },
  Fall: { sourceName: 'Jump_Loop', baseSpeed: 1.08 },
  Land: { sourceName: 'Jump_Land', baseSpeed: 2.25, startOffset: 0.08 },
  Dash: { sourceName: 'Roll', baseSpeed: 3.4, startOffset: 0.08 },
  Attack1: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.65, startOffset: 0.02 },
  Attack2: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.72, startOffset: 0.02 },
  Attack3: { sourceName: 'Spell_Simple_Enter', baseSpeed: 1.25 },
  DashStrike: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 2.2, startOffset: 0.02 },
  GbAttack1: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.25, startOffset: 0.02 },
  GbAttack2: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.25, startOffset: 0.02 },
  GbAttack3: { sourceName: 'Spell_Simple_Enter', baseSpeed: 1.0 },
  GbDashStrike: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.4, startOffset: 0.02 },
  GbRuptureCharge: { sourceName: 'Spell_Simple_Enter', baseSpeed: 0.7 },
  GbRuptureRelease: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.3 },
  VrFireRight: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 2.2, startOffset: 0.02 },
  VrFireLeft: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 2.2, startOffset: 0.02 },
  VrNullshotCharge: { sourceName: 'Spell_Simple_Enter', baseSpeed: 0.9 },
  VrNullshotFire: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 2.0, startOffset: 0.02 },
  VrCrossfire: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 2.4, startOffset: 0.02 },
  RsChainLash: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.6, startOffset: 0.02 },
  RsCrescentSweep: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.5, startOffset: 0.02 },
  RsRiftReap: { sourceName: 'Spell_Simple_Enter', baseSpeed: 1.3 },
  RsSeverance: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.8, startOffset: 0.02 },
  RsEventHorizon: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.7, startOffset: 0.02 },
  ThrowDagger: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.65, startOffset: 0.02 },
  BlinkArrive: { sourceName: 'Roll', baseSpeed: 3.1, startOffset: 0.4 },
  HadesCast: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 2.2, startOffset: 0.02 },
  HadesCall: { sourceName: 'Spell_Simple_Enter', baseSpeed: 1.5 },
  HadesGreaterCall: { sourceName: 'Spell_Simple_Enter', baseSpeed: 1.2 },
  MageCast: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.65, startOffset: 0.02 },
  MageNova: { sourceName: 'Spell_Simple_Enter', baseSpeed: 1.25, startOffset: 0.0 },
  MageVeil: { sourceName: 'Spell_Simple_Exit', baseSpeed: 1.35, startOffset: 0.0 },
  HitReact: { sourceName: 'Hit_Chest', baseSpeed: 1.25 },
  Death: { sourceName: 'Death01', baseSpeed: 1.55 },
};

interface DaggerPoseTarget {
  leftRot: [number, number, number];
  rightRot: [number, number, number];
}

// Per-clip blade alignment inside hand palm sockets so daggers stay locked in closed fists
const DAGGER_CLIP_POSES: Partial<Record<PlayerClipName, DaggerPoseTarget>> = {
  Idle: { leftRot: [-0.10, -0.14, 0.06], rightRot: [-0.10, 0.14, -0.06] },
  Walk: { leftRot: [-0.08, -0.12, 0.05], rightRot: [-0.08, 0.12, -0.05] },
  Run: { leftRot: [-0.04, -0.10, 0.05], rightRot: [-0.04, 0.10, -0.05] },
  Sprint: { leftRot: [0.06, -0.10, 0.06], rightRot: [0.06, 0.10, -0.06] },
  Dash: { leftRot: [0.12, -0.08, 0.08], rightRot: [0.12, 0.08, -0.08] },
  Attack1: { leftRot: [0.18, -0.12, 0.10], rightRot: [-0.16, -0.18, 0.24] },
  Attack2: { leftRot: [-0.16, 0.18, -0.24], rightRot: [0.18, 0.12, -0.10] },
  Attack3: { leftRot: [-0.20, 0.20, -0.24], rightRot: [-0.20, -0.20, 0.24] },
  DashStrike: { leftRot: [0.32, 0.08, -0.06], rightRot: [0.32, -0.08, 0.06] },
  BlinkArrive: { leftRot: [-0.20, 0.20, -0.22], rightRot: [-0.20, -0.20, 0.22] },
  ThrowDagger: { leftRot: [-0.18, 0.14, -0.08], rightRot: [-0.18, -0.14, 0.08] },
  HadesCast: { leftRot: [0.18, 0.10, -0.12], rightRot: [0.32, -0.10, 0.08] },
  HadesCall: { leftRot: [-0.24, 0.22, -0.32], rightRot: [-0.24, -0.22, 0.32] },
  HadesGreaterCall: { leftRot: [-0.30, 0.26, -0.38], rightRot: [-0.30, -0.26, 0.38] },
};

const DEFAULT_DAGGER_POSE: DaggerPoseTarget = {
  leftRot: [-0.10, -0.14, 0.06],
  rightRot: [-0.10, 0.14, -0.06],
};

interface GreatswordPoseTarget {
  weaponRot: [number, number, number];
  leftArmOverlay: [number, number, number];
  leftForearmOverlay: [number, number, number];
  torsoPitch: number;
}

/**
 * Heavy two-handed greatsword posture & attack alignments.
 * Visually differentiates Gravebreaker from Spectral Daggers in idle, run, 3-hit combo,
 * heavy dash-strike, and Rupture charge/release.
 */
const GREATSWORD_CLIP_POSES: Partial<Record<PlayerClipName, GreatswordPoseTarget>> = {
  Idle: {
    weaponRot: [-0.22, 0.28, -0.22],
    leftArmOverlay: [0.24, 0.18, -0.28],
    leftForearmOverlay: [0.32, 0.12, 0.0],
    torsoPitch: 0.04,
  },
  Walk: {
    weaponRot: [-0.18, 0.24, -0.22],
    leftArmOverlay: [0.20, 0.16, -0.22],
    leftForearmOverlay: [0.24, 0.10, 0.0],
    torsoPitch: 0.06,
  },
  Run: {
    weaponRot: [0.32, 0.28, -0.34],
    leftArmOverlay: [0.18, 0.18, -0.22],
    leftForearmOverlay: [0.22, 0.08, 0.0],
    torsoPitch: 0.1,
  },
  Sprint: {
    weaponRot: [0.56, 0.34, -0.38],
    leftArmOverlay: [0.12, 0.12, -0.18],
    leftForearmOverlay: [0.18, 0.05, 0.0],
    torsoPitch: 0.14,
  },
  Dash: {
    weaponRot: [0.48, 0.24, -0.32],
    leftArmOverlay: [0.18, 0.16, -0.24],
    leftForearmOverlay: [0.24, 0.08, 0.0],
    torsoPitch: 0.12,
  },
  // Step 1: Broad horizontal cleave
  GbAttack1: {
    weaponRot: [-0.14, -0.42, 1.18],
    leftArmOverlay: [0.46, 0.38, -0.58],
    leftForearmOverlay: [0.52, 0.22, 0.0],
    torsoPitch: 0.08,
  },
  // Step 2: Reverse sweeping strike
  GbAttack2: {
    weaponRot: [-0.18, 0.44, -1.12],
    leftArmOverlay: [0.5, 0.44, -0.56],
    leftForearmOverlay: [0.54, 0.24, 0.0],
    torsoPitch: 0.09,
  },
  // Step 3: Powerful overhead execution strike
  GbAttack3: {
    weaponRot: [-0.56, 0.04, 0.04],
    leftArmOverlay: [0.64, 0.46, -0.62],
    leftForearmOverlay: [0.58, 0.26, 0.0],
    torsoPitch: 0.18,
  },
  // Heavy Dash-Strike: forward Rift Cleave
  GbDashStrike: {
    weaponRot: [-0.12, -0.34, 0.92],
    leftArmOverlay: [0.44, 0.36, -0.52],
    leftForearmOverlay: [0.48, 0.2, 0.0],
    torsoPitch: 0.14,
  },
  // Rupture Charge: raised blade channeling resonance
  GbRuptureCharge: {
    weaponRot: [-1.05, 0.08, 0.12],
    leftArmOverlay: [0.76, 0.48, -0.66],
    leftForearmOverlay: [0.68, 0.28, 0.0],
    torsoPitch: -0.1,
  },
  // Rupture Release: crushing overhead ground slam
  GbRuptureRelease: {
    weaponRot: [0.44, 0.02, 0.02],
    leftArmOverlay: [0.58, 0.44, -0.58],
    leftForearmOverlay: [0.52, 0.24, 0.0],
    torsoPitch: 0.24,
  },
};

const DEFAULT_GREATSWORD_POSE: GreatswordPoseTarget = GREATSWORD_CLIP_POSES.Idle!;

interface FormRigInstance {
  container: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<PlayerClipName, THREE.AnimationAction>>;
  clipMap: Record<PlayerClipName, ClipMapping>;
  rightHandBone: THREE.Bone | null;
  leftHandBone: THREE.Bone | null;
  leftUpperArmBone: THREE.Bone | null;
  leftForearmBone: THREE.Bone | null;
  rightUpperArmBone: THREE.Bone | null;
  rightForearmBone: THREE.Bone | null;
  spineUpperBone: THREE.Bone | null;
  rightDaggerMount: THREE.Group | null;
  leftDaggerMount: THREE.Group | null;
  rightDaggerVisual: SpectralDaggerVisual | null;
  leftDaggerVisual: SpectralDaggerVisual | null;
  gravebreakerMount: THREE.Group | null;
  gravebreakerVisual: GravebreakerVisual | null;
  voidReaperRightMount: THREE.Group | null;
  voidReaperLeftMount: THREE.Group | null;
  voidReaperRightVisual: VoidReaperPistolVisual | null;
  voidReaperLeftVisual: VoidReaperPistolVisual | null;
  riftScytheMount: THREE.Group | null;
  riftScytheVisual: RiftScytheVisual | null;
  phaseBladeMount: THREE.Group | null;
  phaseBladeVisual: PhaseBladeVisual | null;
  voidBowMount: THREE.Group | null;
  voidBowVisual: VoidBowVisual | null;
  resonanceStaffMount: THREE.Group | null;
  resonanceStaffVisual: ResonanceStaffVisual | null;
  activeClip: PlayerClipName | null;
}

export function loadSharedUalGltf(): Promise<GLTF> {
  return loadCachedGlb('models/ual_humanoid.glb');
}

export function loadHeroCharacterGltf(): Promise<GLTF | null> {
  return loadCachedGlb('models/hero_character.glb').catch((err) => {
    console.warn('Custom hero_character.glb unavailable, using fallback protagonist:', err);
    return null;
  });
}

export function loadSpectralDaggerGltf(): Promise<GLTF | null> {
  return loadCachedGlb('models/spectral_dagger.glb').catch((err) => {
    console.warn('Custom spectral_dagger.glb unavailable, using fallback dagger:', err);
    return null;
  });
}

function loadCharacterAssets(): Promise<{
  ual: GLTF;
  heroGlb: GLTF | null;
  daggerGlb: GLTF | null;
}> {
  return Promise.all([
    loadSharedUalGltf(),
    loadHeroCharacterGltf(),
    loadSpectralDaggerGltf(),
  ]).then(([ual, heroGlb, daggerGlb]) => ({
    ual,
    heroGlb,
    daggerGlb,
  }));
}

function findBoneInRoot(obj: THREE.Object3D, name: string): THREE.Bone | null {
  const target = normalizeBoneName(name);
  let found: THREE.Bone | null = null;
  obj.traverse((child) => {
    if (!found && (child as THREE.Bone).isBone && normalizeBoneName(child.name) === target) {
      found = child as THREE.Bone;
    }
  });
  return found;
}

function swapTrackLeftRight(trackName: string): string {
  const dotIdx = trackName.lastIndexOf('.');
  if (dotIdx <= 0) return trackName;
  const nodePart = trackName.slice(0, dotIdx);
  const propPart = trackName.slice(dotIdx);
  if (nodePart.endsWith('.L') || nodePart.endsWith('_L')) {
    return `${nodePart.slice(0, -1)}R${propPart}`;
  }
  if (nodePart.endsWith('.R') || nodePart.endsWith('_R')) {
    return `${nodePart.slice(0, -1)}L${propPart}`;
  }
  return trackName;
}

function mirrorTrackValuesAcrossX(track: THREE.KeyframeTrack): void {
  const vals = track.values;
  if (track.name.endsWith('.quaternion')) {
    for (let i = 0; i < vals.length; i += 4) {
      // Exact Rigify X-plane reflection: (qx, -qy, -qz, qw)
      vals[i + 1] = -vals[i + 1];
      vals[i + 2] = -vals[i + 2];
    }
  } else if (track.name.endsWith('.position')) {
    for (let i = 0; i < vals.length; i += 3) {
      vals[i] = -vals[i];
    }
  }
}

const LEFT_ARM_RE = /(shoulder|upper_arm|forearm|hand)[._]L\./i;
const RIGHT_ARM_RE = /(shoulder|upper_arm|forearm|hand)[._]R\./i;

/**
 * Strips any root-level horizontal XZ translation from UAL clips so physics stays authoritative,
 * and optionally applies exact X-axis skeletal mirroring (`mirrorX`) or twin-arm scissor-cleave
 * compositing (`twinArms`) so all 3 Spectral Dagger combo hits use authentic blade-swing tracks.
 */
function prepareClipForInPlace(
  sourceClip: THREE.AnimationClip,
  clipName: PlayerClipName,
  transform: ClipTransformMode = 'none'
): THREE.AnimationClip {
  const cloned = sourceClip.clone();
  cloned.name = clipName;

  if (transform === 'mirrorX') {
    for (const track of cloned.tracks) {
      track.name = swapTrackLeftRight(track.name);
      mirrorTrackValuesAcrossX(track);
    }
  } else if (transform === 'twinArms') {
    // Drive the left arm chain with the exact X-mirrored right-arm slash track so both daggers
    // sweep outward simultaneously in a readable twin cross-cleave finisher!
    const mirroredRightArms = new Map<string, THREE.KeyframeTrack>();
    for (const track of cloned.tracks) {
      if (RIGHT_ARM_RE.test(track.name)) {
        const copy = track.clone();
        copy.name = swapTrackLeftRight(track.name);
        mirrorTrackValuesAcrossX(copy);
        mirroredRightArms.set(copy.name, copy);
      }
    }
    cloned.tracks = cloned.tracks.map((track) => {
      if (LEFT_ARM_RE.test(track.name)) {
        const replacement = mirroredRightArms.get(track.name);
        if (replacement) return replacement;
      }
      return track;
    });
  }

  for (const track of cloned.tracks) {
    if (track.name === 'root.position') {
      const vals = track.values;
      for (let i = 0; i < vals.length; i += 3) {
        vals[i] = 0;
        vals[i + 2] = 0;
      }
    }
  }
  return cloned;
}

/**
 * Builds the overhauled playable SHADOWSTEP dual-form protagonist:
 * - Loads real CC0 13,743-tri 53-bone rigged humanoid (`ual_humanoid.glb`) + 46 authentic skeletal animations
 * - Instantiates TWO visually distinct dark-fantasy characters (`Assassin` and `Battlemage`)
 *   with custom vertex-weighted SkinnedMesh cloth garments, sculpted organic hoods/masks,
 *   forged graphite/leather/runic-cloth PBR textures + Sobel normal maps, and real CC0 spectral daggers
 *   seated cleanly inside the animated hand bones.
 */
export function createPlayerRig(
  contactShadowTex: THREE.CanvasTexture,
  castShadow: boolean,
  onAssetsLoaded?: () => void
): PlayerRig {
  const root = new THREE.Group();
  root.name = 'ShadowstepProtagonist';

  // Grounded radial contact shadow disc
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 22),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const mats = createCharacterMaterialSet(() => {
    onAssetsLoaded?.();
  });

  let activeForm: CombatForm = 'assassin';
  let activeWeapon: WeaponId = 'spectral_daggers';
  let weaponCharging = false;
  let weaponChargeRatio = 0;
  let weaponHeatRatio = 0;
  let weaponOverheated = false;
  let scytheExtRatio = 0;
  let scytheSweepAngle = 0;
  let ultimateVisualWeapon: WeaponId | null = null;
  let ultimateVisualActive = false;
  let ultimateVisualGreater = false;
  let currentUltimateScale = 1.0;

  // Orbiting Arcane Sanctum Familiar crystals (shown during Resonance Staff F Ultimate)
  const sanctumFamiliarsGroup = new THREE.Group();
  sanctumFamiliarsGroup.visible = false;
  root.add(sanctumFamiliarsGroup);
  const sanctumFamiliars: THREE.Group[] = [];
  const familiarCoreGeo = new THREE.OctahedronGeometry(0.17, 0);
  const familiarHaloGeo = new THREE.TorusGeometry(0.28, 0.024, 8, 22);
  const familiarCoreMat = new THREE.MeshStandardMaterial({
    color: 0xe879f9,
    emissive: 0xc084fc,
    emissiveIntensity: 2.1,
    roughness: 0.15,
    metalness: 0.4,
  });
  const familiarHaloMat = new THREE.MeshBasicMaterial({
    color: 0x38e8f2,
    transparent: true,
    opacity: 0.85,
  });
  for (let i = 0; i < 3; i++) {
    const fGroup = new THREE.Group();
    const core = new THREE.Mesh(familiarCoreGeo, familiarCoreMat);
    const halo = new THREE.Mesh(familiarHaloGeo, familiarHaloMat);
    halo.rotation.x = Math.PI * 0.42;
    fGroup.add(core, halo);
    sanctumFamiliarsGroup.add(fGroup);
    sanctumFamiliars.push(fGroup);
  }

  let currentClip: PlayerClipName = 'Idle';
  let pendingPlay: { name: PlayerClipName; fade: number; speed: number; loopOnce: boolean } = {
    name: 'Idle',
    fade: 0.05,
    speed: 1.0,
    loopOnce: false,
  };
  let isLoaded = false;
  let disposed = false;

  let assassinForm: FormRigInstance | null = null;
  let mageForm: FormRigInstance | null = null;
  let modernVisuals: ModernProtagonistBuildResult | null = null;
  let heroRetargeter: MixamoRetargeterInstance | null = null;
  const mageFocuses: THREE.Group[] = [];
  const overlayQuatScratch = new THREE.Quaternion();
  const overlayEulerScratch = new THREE.Euler(0, 0, 0, 'XYZ');

  const getAssassinBaseScale = (): [number, number, number] => {
    const base: [number, number, number] = heroRetargeter ? [1.0, 1.0, 1.0] : [0.95, 1.07, 0.95];
    return [
      base[0] * currentUltimateScale,
      base[1] * currentUltimateScale,
      base[2] * currentUltimateScale,
    ];
  };

  const applyClipToForm = (
    formRig: FormRigInstance | null,
    name: PlayerClipName,
    fadeSeconds: number,
    timeScale: number,
    loopOnce: boolean,
    forceRestart = false
  ) => {
    if (!formRig) return;
    const action = formRig.actions[name];
    const spec = formRig.clipMap[name];
    if (!action || !spec) return;

    action.setEffectiveTimeScale(Math.max(0.15, timeScale * spec.baseSpeed));
    if (loopOnce) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
    }

    if (formRig.activeClip === name && !loopOnce && !forceRestart) {
      return;
    }

    const prev = formRig.activeClip ? formRig.actions[formRig.activeClip] : undefined;
    action.reset();
    if (spec.startOffset && spec.startOffset > 0) {
      action.time = spec.startOffset;
    }
    action.setEffectiveWeight(1).play();
    if (prev && prev !== action && fadeSeconds > 0.005) {
      prev.crossFadeTo(action, fadeSeconds, false);
    } else if (prev && prev !== action) {
      prev.stop();
    }
    formRig.activeClip = name;
  };

  let daggerElapsed = 0;
  const buildFormInstance = (
    ual: GLTF,
    form: 'assassin' | 'mage',
    heroGlb: GLTF | null,
    daggerGlb: GLTF | null
  ): FormRigInstance => {
    const isMage = form === 'mage';
    const container = new THREE.Group();
    container.name = isMage ? 'BattlemageForm' : 'AssassinForm';
    // UAL model faces +Z; SHADOWSTEP forward is -Z -> rotate 180 deg around Y
    container.rotation.y = Math.PI;
    // Subtle stature difference: Assassin is sleek/athletic (1.0), Battlemage has stately armored presence (1.025)
    container.scale.setScalar(isMage ? 1.025 : 1.0);

    const clonedScene = SkeletonUtils.clone(ual.scene);
    container.add(clonedScene);

    // Locate primary SkinnedMesh(es) & skeleton
    let primarySkeleton: THREE.Skeleton | null = null;
    let primaryBindMatrix: THREE.Matrix4 | null = null;
    let mannequinParent: THREE.Object3D = clonedScene;
    const baseMannequinMeshes: THREE.SkinnedMesh[] = [];

    clonedScene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.sharedGlb = true;
      }
      if ((child as THREE.SkinnedMesh).isSkinnedMesh) {
        const sm = child as THREE.SkinnedMesh;
        sm.castShadow = castShadow;
        sm.receiveShadow = true;
        sm.frustumCulled = false;
        baseMannequinMeshes.push(sm);

        if (!primarySkeleton) {
          primarySkeleton = sm.skeleton;
          primaryBindMatrix = sm.bindMatrix.clone();
          if (sm.parent) mannequinParent = sm.parent;
        }

        if (isMage) {
          const origName = Array.isArray(sm.material)
            ? sm.material[0]?.name ?? ''
            : (sm.material as THREE.Material)?.name ?? '';
          sm.material = origName === 'M_Joints' ? mats.mageUnderclothMat : mats.mageArmorMat;
        }
      }
    });

    const findBone = (name: string) => findBoneInRoot(clonedScene, name);
    const headBone = findBone('DEF-head');
    const rightHandBone = findBone('DEF-hand.R');
    const leftHandBone = findBone('DEF-hand.L');
    const leftUpperArmBone = findBone('DEF-upper_arm.L');
    const leftForearmBone = findBone('DEF-forearm.L');
    const rightUpperArmBone = findBone('DEF-upper_arm.R');
    const rightForearmBone = findBone('DEF-forearm.R');
    const spineUpperBone = findBone('DEF-spine.002') ?? findBone('DEF-spine.003');

    let rightDaggerMount: THREE.Group | null = null;
    let leftDaggerMount: THREE.Group | null = null;
    let rightDaggerVisual: SpectralDaggerVisual | null = null;
    let leftDaggerVisual: SpectralDaggerVisual | null = null;
    let gravebreakerMount: THREE.Group | null = null;
    let gravebreakerVisual: GravebreakerVisual | null = null;
    let voidReaperRightMount: THREE.Group | null = null;
    let voidReaperLeftMount: THREE.Group | null = null;
    let voidReaperRightVisual: VoidReaperPistolVisual | null = null;
    let voidReaperLeftVisual: VoidReaperPistolVisual | null = null;
    let riftScytheMount: THREE.Group | null = null;
    let riftScytheVisual: RiftScytheVisual | null = null;

    if (isMage) {
      // Preserved Battlemage form for future Void Staff adaptation
      if (headBone) {
        const hood = buildSculptedHood(mats.mageClothMat, mats.mageTrimMat, 'mage', castShadow);
        headBone.add(hood);
        const mask = buildSculptedMask(mats.mageArmorMat, mats.mageTrimMat, mats.mageRuneMat, 'mage');
        headBone.add(mask);
      }
      if (primarySkeleton && primaryBindMatrix) {
        const garments = buildMageSkinnedGarments(
          primarySkeleton,
          mats.mageClothMat,
          mats.mageUnderclothMat,
          mats.mageEmbroideryMat,
          castShadow
        );
        for (const g of garments) {
          mannequinParent.add(g);
          g.bind(primarySkeleton, primaryBindMatrix);
        }
      }
      const focuses = attachMageArmorPieces(
        findBone,
        mats.mageArmorMat,
        mats.mageTrimMat,
        mats.mageRuneMat,
        castShadow
      );
      mageFocuses.length = 0;
      mageFocuses.push(...focuses);
    } else {
      if (heroGlb) {
        // Custom user-supplied Tripo/Mixamo GLB protagonist: preserve exact natural proportions
        container.scale.set(1.0, 1.0, 1.0);
        for (const sm of baseMannequinMeshes) {
          sm.visible = false;
          sm.castShadow = false;
        }
        const clonedHero = SkeletonUtils.clone(heroGlb.scene);
        heroRetargeter = createMixamoHeroRetargeter(
          container,
          clonedScene,
          clonedHero,
          castShadow,
          HERO_MODEL_HEIGHT_SCALE
        );
      } else {
        // Tall, lean 8-head ZZZ anime hero proportions fallback (soles flush at y = 0.000)
        container.scale.set(0.95, 1.07, 0.95);

        if (primarySkeleton && primaryBindMatrix) {
          modernVisuals = buildModernProtagonistVisuals(
            clonedScene,
            primarySkeleton,
            primaryBindMatrix,
            mannequinParent,
            findBone,
            castShadow
          );
          for (const sm of baseMannequinMeshes) {
            sm.visible = false;
            sm.castShadow = false;
          }
        }
      }

      let phaseBladeMount: THREE.Group | null = null;
      let phaseBladeVisual: PhaseBladeVisual | null = null;
      let voidBowMount: THREE.Group | null = null;
      let voidBowVisual: VoidBowVisual | null = null;
      let resonanceStaffMount: THREE.Group | null = null;
      let resonanceStaffVisual: ResonanceStaffVisual | null = null;

      // Mount weapons on basis-aligned Mixamo palm sockets when custom GLB hero is active, else UAL hands
      const rightMountTarget: THREE.Object3D | null =
        heroRetargeter?.rightWeaponSocket ?? rightHandBone;
      const leftMountTarget: THREE.Object3D | null =
        heroRetargeter?.leftWeaponSocket ?? leftHandBone;

      // Spectral Daggers, Phase Blade, Void Bow, Resonance Staff, Gravebreaker, Void Reapers, and Rift Scythe seated in palm sockets
      if (rightMountTarget) {
        rightDaggerVisual = buildSpectralDaggerVisual(
          'right',
          castShadow,
          daggerGlb?.scene ?? null
        );
        rightDaggerMount = rightDaggerVisual.group;
        rightMountTarget.add(rightDaggerMount);

        phaseBladeVisual = buildPhaseBladeVisual(castShadow);
        phaseBladeMount = phaseBladeVisual.group;
        rightMountTarget.add(phaseBladeMount);

        resonanceStaffVisual = buildResonanceStaffVisual(castShadow);
        resonanceStaffMount = resonanceStaffVisual.group;
        rightMountTarget.add(resonanceStaffMount);

        gravebreakerVisual = buildGravebreakerVisual(castShadow);
        gravebreakerMount = gravebreakerVisual.group;
        rightMountTarget.add(gravebreakerMount);

        voidReaperRightVisual = buildVoidReaperPistolVisual('right', castShadow);
        voidReaperRightMount = voidReaperRightVisual.group;
        rightMountTarget.add(voidReaperRightMount);

        riftScytheVisual = buildRiftScytheVisual(castShadow);
        riftScytheMount = riftScytheVisual.group;
        rightMountTarget.add(riftScytheMount);
      }
      if (leftMountTarget) {
        leftDaggerVisual = buildSpectralDaggerVisual(
          'left',
          castShadow,
          daggerGlb?.scene ?? null
        );
        leftDaggerMount = leftDaggerVisual.group;
        leftMountTarget.add(leftDaggerMount);

        voidBowVisual = buildVoidBowVisual(castShadow);
        voidBowMount = voidBowVisual.group;
        leftMountTarget.add(voidBowMount);

        voidReaperLeftVisual = buildVoidReaperPistolVisual('left', castShadow);
        voidReaperLeftMount = voidReaperLeftVisual.group;
        leftMountTarget.add(voidReaperLeftMount);
      }

      if (rightDaggerMount) rightDaggerMount.visible = activeWeapon === 'spectral_daggers';
      if (leftDaggerMount) leftDaggerMount.visible = activeWeapon === 'spectral_daggers';
      if (phaseBladeMount) phaseBladeMount.visible = activeWeapon === 'phase_blade';
      if (voidBowMount) voidBowMount.visible = activeWeapon === 'void_bow';
      if (resonanceStaffMount) resonanceStaffMount.visible = activeWeapon === 'resonance_staff';
      if (gravebreakerMount) gravebreakerMount.visible = activeWeapon === 'gravebreaker';
      if (voidReaperRightMount) voidReaperRightMount.visible = activeWeapon === 'void_reapers';
      if (voidReaperLeftMount) voidReaperLeftMount.visible = activeWeapon === 'void_reapers';
      if (riftScytheMount) riftScytheMount.visible = activeWeapon === 'rift_scythe';

      // Attach references onto container.userData temporarily? No — hoist declarations cleanly below!
      (container.userData as Record<string, unknown>)._refWeapons = {
        phaseBladeMount,
        phaseBladeVisual,
        voidBowMount,
        voidBowVisual,
        resonanceStaffMount,
        resonanceStaffVisual,
      };
    }

    // Bind authentic UAL AnimationClips to this character's mixer
    const mixer = new THREE.AnimationMixer(clonedScene);
    const clipMap = isMage ? MAGE_CLIPS : ASSASSIN_CLIPS;
    const actions: Partial<Record<PlayerClipName, THREE.AnimationAction>> = {};
    const clipByName = new Map<string, THREE.AnimationClip>();
    for (const c of ual.animations) {
      clipByName.set(c.name, c);
    }

    (Object.keys(clipMap) as PlayerClipName[]).forEach((key) => {
      const spec = clipMap[key];
      const src = clipByName.get(spec.sourceName) || clipByName.get('Idle_Loop');
      if (src) {
        const prepared = prepareClipForInPlace(src, key, spec.transform ?? 'none');
        actions[key] = mixer.clipAction(prepared);
      }
    });

    container.visible = form === activeForm;
    root.add(container);

    const refWeapons = ((container.userData as Record<string, unknown>)._refWeapons ?? {}) as {
      phaseBladeMount?: THREE.Group | null;
      phaseBladeVisual?: PhaseBladeVisual | null;
      voidBowMount?: THREE.Group | null;
      voidBowVisual?: VoidBowVisual | null;
      resonanceStaffMount?: THREE.Group | null;
      resonanceStaffVisual?: ResonanceStaffVisual | null;
    };

    return {
      container,
      mixer,
      actions,
      clipMap,
      rightHandBone,
      leftHandBone,
      leftUpperArmBone,
      leftForearmBone,
      rightUpperArmBone,
      rightForearmBone,
      spineUpperBone,
      rightDaggerMount,
      leftDaggerMount,
      rightDaggerVisual,
      leftDaggerVisual,
      gravebreakerMount,
      gravebreakerVisual,
      voidReaperRightMount,
      voidReaperLeftMount,
      voidReaperRightVisual,
      voidReaperLeftVisual,
      riftScytheMount,
      riftScytheVisual,
      phaseBladeMount: refWeapons.phaseBladeMount ?? null,
      phaseBladeVisual: refWeapons.phaseBladeVisual ?? null,
      voidBowMount: refWeapons.voidBowMount ?? null,
      voidBowVisual: refWeapons.voidBowVisual ?? null,
      resonanceStaffMount: refWeapons.resonanceStaffMount ?? null,
      resonanceStaffVisual: refWeapons.resonanceStaffVisual ?? null,
      activeClip: null,
    };
  };

  // Start async load of local GLB assets immediately
  loadCharacterAssets()
    .then(({ ual, heroGlb, daggerGlb }) => {
      if (disposed) return;

      assassinForm = buildFormInstance(ual, 'assassin', heroGlb, daggerGlb);
      mageForm = buildFormInstance(ual, 'mage', null, null);

      applyClipToForm(
        assassinForm,
        pendingPlay.name,
        0,
        pendingPlay.speed,
        pendingPlay.loopOnce,
        true
      );
      applyClipToForm(
        mageForm,
        pendingPlay.name,
        0,
        pendingPlay.speed,
        pendingPlay.loopOnce,
        true
      );

      // Advance one step immediately so meshes bind into combat Idle pose + weapon stance (never T-pose / unposed weapons!)
      assassinForm.mixer.update(0.016);
      applyWeaponStanceAndMountPose(assassinForm, 0.016, true);
      heroRetargeter?.update();
      mageForm.mixer.update(0.016);
      isLoaded = true;
      onAssetsLoaded?.();
    })
    .catch((err) => {
      if (disposed) return;
      console.error('Failed to load SHADOWSTEP character GLB assets:', err);
    });

  const playClip = (
    name: PlayerClipName,
    fadeSeconds = 0.14,
    timeScale = 1.0,
    loopOnce = false,
    forceRestart = false
  ) => {
    currentClip = name;
    pendingPlay = { name, fade: fadeSeconds, speed: timeScale, loopOnce };

    const activeRig = activeForm === 'mage' ? mageForm : assassinForm;
    if (activeRig) {
      applyClipToForm(activeRig, name, fadeSeconds, timeScale, loopOnce, forceRestart);
    }
  };

  const syncWeaponMountVisibility = () => {
    if (!assassinForm) return;
    const isDaggers = activeWeapon === 'spectral_daggers';
    const isPhaseBlade = activeWeapon === 'phase_blade';
    const isVoidBow = activeWeapon === 'void_bow';
    const isResonanceStaff = activeWeapon === 'resonance_staff';
    const isGravebreaker = activeWeapon === 'gravebreaker';
    const isVoidReapers = activeWeapon === 'void_reapers';
    const isRiftScythe = activeWeapon === 'rift_scythe';
    if (assassinForm.rightDaggerMount) assassinForm.rightDaggerMount.visible = isDaggers;
    if (assassinForm.leftDaggerMount) assassinForm.leftDaggerMount.visible = isDaggers;
    if (assassinForm.phaseBladeMount) assassinForm.phaseBladeMount.visible = isPhaseBlade;
    if (assassinForm.voidBowMount) assassinForm.voidBowMount.visible = isVoidBow;
    if (assassinForm.resonanceStaffMount) assassinForm.resonanceStaffMount.visible = isResonanceStaff;
    if (assassinForm.gravebreakerMount) assassinForm.gravebreakerMount.visible = isGravebreaker;
    if (assassinForm.voidReaperRightMount) assassinForm.voidReaperRightMount.visible = isVoidReapers;
    if (assassinForm.voidReaperLeftMount) assassinForm.voidReaperLeftMount.visible = isVoidReapers;
    if (assassinForm.riftScytheMount) assassinForm.riftScytheMount.visible = isRiftScythe;
  };

  const setWeaponVisuals = (weaponId: WeaponId) => {
    activeWeapon = weaponId;
    syncWeaponMountVisibility();
    if (assassinForm && activeForm !== 'mage') {
      assassinForm.mixer.update(0);
      applyWeaponStanceAndMountPose(assassinForm, 0, true);
      heroRetargeter?.update();
    }
  };

  const setWeaponCharge = (charging: boolean, chargeRatio: number) => {
    weaponCharging = charging;
    weaponChargeRatio = Math.max(0, Math.min(1, chargeRatio));
  };

  const setWeaponHeatVisual = (heatRatio: number, overheated: boolean) => {
    weaponHeatRatio = Math.max(0, Math.min(1, heatRatio));
    weaponOverheated = overheated;
    assassinForm?.voidReaperRightVisual?.setHeatVisual(weaponHeatRatio, weaponOverheated);
    assassinForm?.voidReaperLeftVisual?.setHeatVisual(weaponHeatRatio, weaponOverheated);
  };

  const triggerPistolRecoil = (hand: 'left' | 'right') => {
    if (hand === 'right') {
      assassinForm?.voidReaperRightVisual?.triggerRecoil();
    } else {
      assassinForm?.voidReaperLeftVisual?.triggerRecoil();
    }
  };

  const setScytheExtension = (extensionRatio: number, sweepAngle = 0) => {
    scytheExtRatio = Math.max(0, Math.min(1, extensionRatio));
    scytheSweepAngle = sweepAngle;
    assassinForm?.riftScytheVisual?.setExtension(scytheExtRatio, scytheSweepAngle);
  };

  const setFormVisuals = (form: CombatForm) => {
    activeForm = form;
    const isMage = form === 'mage';
    if (assassinForm) assassinForm.container.visible = !isMage;
    if (mageForm) mageForm.container.visible = isMage;

    // Immediately sync the newly revealed character's animation clip so transitions are crisp
    const activeRig = isMage ? mageForm : assassinForm;
    if (activeRig) {
      applyClipToForm(
        activeRig,
        pendingPlay.name,
        0.05,
        pendingPlay.speed,
        pendingPlay.loopOnce,
        true
      );
      activeRig.mixer.update(0.016);
      if (!isMage) {
        applyWeaponStanceAndMountPose(activeRig, 0.016, true);
        heroRetargeter?.update();
      }
    }
  };

  let activeChoreoId: ChoreographyId | null = null;
  let choreoElapsed = 0;
  let choreoDuration = 0.3;

  const triggerChoreography = (id: ChoreographyId, durationSec: number) => {
    activeChoreoId = id;
    choreoElapsed = 0;
    choreoDuration = Math.max(0.12, durationSec);
  };

  const clearChoreography = () => {
    activeChoreoId = null;
    choreoElapsed = 0;
    if (assassinForm) {
      const [baseSx, baseSy, baseSz] = getAssassinBaseScale();
      assassinForm.container.position.y = 0;
      assassinForm.container.rotation.set(0, Math.PI, 0);
      assassinForm.container.scale.set(baseSx, baseSy, baseSz);
    }
  };

  const applyBoneOverlay = (bone: THREE.Bone | null, x: number, y: number, z: number) => {
    if (!bone) return;
    overlayEulerScratch.set(x, y, z);
    overlayQuatScratch.setFromEuler(overlayEulerScratch);
    bone.quaternion.multiply(overlayQuatScratch);
  };

  function applyWeaponStanceAndMountPose(
    activeRig: FormRigInstance,
    dt: number,
    snapImmediate: boolean
  ) {
    const damp = snapImmediate ? 1 : 1 - Math.exp(-22 * Math.max(dt, 0.001));
    const clip = activeRig.activeClip;
    const canApplyStance =
      clip !== 'Death' && clip !== 'Dash' && clip !== 'HitReact' && !activeChoreoId;
    const isIdleLike = clip === 'Idle' || clip === 'Walk';
    const isLoco = isIdleLike || clip === 'Run';

    if (activeWeapon === 'gravebreaker') {
      // GRAVEBREAKER: Wide Grounded Titan Juggernaut Stance — heavy greatsword resting boldly over right shoulder
      const gbPose = (clip && GREATSWORD_CLIP_POSES[clip]) || DEFAULT_GREATSWORD_POSE;

      if (activeRig.gravebreakerMount) {
        const chargeRaise = weaponCharging ? -0.28 * weaponChargeRatio : 0;
        const shoulderRestX = isIdleLike && !activeChoreoId ? -0.42 : gbPose.weaponRot[0];
        const shoulderRestZ = isIdleLike && !activeChoreoId ? -0.26 : gbPose.weaponRot[2];
        activeRig.gravebreakerMount.rotation.x = THREE.MathUtils.lerp(
          activeRig.gravebreakerMount.rotation.x,
          shoulderRestX + chargeRaise,
          damp
        );
        activeRig.gravebreakerMount.rotation.y = THREE.MathUtils.lerp(
          activeRig.gravebreakerMount.rotation.y,
          gbPose.weaponRot[1],
          damp
        );
        activeRig.gravebreakerMount.rotation.z = THREE.MathUtils.lerp(
          activeRig.gravebreakerMount.rotation.z,
          shoulderRestZ,
          damp
        );
      }

      if (clip !== 'Death') {
        if (canApplyStance && isLoco) {
          const s = clip === 'Run' ? 0.65 : clip === 'Walk' ? 0.85 : 1.0;
          // Heavy greatsword braced high over right shoulder; left arm bracing low/forward
          applyBoneOverlay(activeRig.spineUpperBone, 0.14 * s, -0.24 * s, 0.08 * s);
          applyBoneOverlay(activeRig.rightUpperArmBone, -0.44 * s, 0.28 * s, -0.34 * s);
          applyBoneOverlay(activeRig.rightForearmBone, 0.56 * s, -0.18 * s, 0.0);
          applyBoneOverlay(activeRig.leftUpperArmBone, 0.28 * s, -0.24 * s, 0.22 * s);
          applyBoneOverlay(activeRig.leftForearmBone, 0.42 * s, -0.25 * s, 0.0);
        } else {
          applyBoneOverlay(
            activeRig.leftUpperArmBone,
            gbPose.leftArmOverlay[0],
            gbPose.leftArmOverlay[1],
            gbPose.leftArmOverlay[2]
          );
          applyBoneOverlay(
            activeRig.leftForearmBone,
            gbPose.leftForearmOverlay[0],
            gbPose.leftForearmOverlay[1],
            gbPose.leftForearmOverlay[2]
          );
          applyBoneOverlay(activeRig.spineUpperBone, gbPose.torsoPitch, 0, 0);
        }
      }

      const gbIntensity =
        ultimateVisualActive && ultimateVisualWeapon === 'gravebreaker'
          ? 1.0
          : clip === 'GbAttack3' || clip === 'GbRuptureRelease'
          ? 1.0
          : clip === 'GbAttack1' || clip === 'GbAttack2' || clip === 'GbDashStrike'
          ? 0.72
          : 0.08;
      activeRig.gravebreakerVisual?.update(
        dt,
        daggerElapsed,
        gbIntensity,
        weaponCharging ? weaponChargeRatio : 0
      );
    } else if (activeWeapon === 'void_reapers') {
      // VOID REAPERS: Balanced Akimbo Gun-Fu Stance — twin pistols held forward & crossed at tactical ready angle
      const isFiring =
        clip === 'VrFireRight' ||
        clip === 'VrFireLeft' ||
        clip === 'VrNullshotFire' ||
        clip === 'VrCrossfire';
      const isChargingNull = clip === 'VrNullshotCharge';

      if (clip !== 'Death' && clip !== 'Dash' && clip !== 'HitReact') {
        if (isLoco && !activeChoreoId) {
          const stanceScale = clip === 'Run' ? 0.82 : 1.0;
          applyBoneOverlay(activeRig.spineUpperBone, 0.1 * stanceScale, 0.08 * stanceScale, 0.0);
          applyBoneOverlay(
            activeRig.leftUpperArmBone,
            0.26 * stanceScale,
            -0.3 * stanceScale,
            0.18 * stanceScale
          );
          applyBoneOverlay(
            activeRig.leftForearmBone,
            1.04 * stanceScale,
            -0.46 * stanceScale,
            0.0
          );
          applyBoneOverlay(
            activeRig.rightUpperArmBone,
            0.26 * stanceScale,
            0.22 * stanceScale,
            -0.18 * stanceScale
          );
          applyBoneOverlay(
            activeRig.rightForearmBone,
            1.04 * stanceScale,
            0.46 * stanceScale,
            0.0
          );
        } else if (isFiring || isChargingNull) {
          applyBoneOverlay(activeRig.leftUpperArmBone, 0.36, -0.24, 0.12);
          applyBoneOverlay(activeRig.leftForearmBone, 0.92, -0.38, 0.0);
          applyBoneOverlay(activeRig.rightUpperArmBone, 0.36, 0.16, -0.12);
          applyBoneOverlay(activeRig.rightForearmBone, 0.92, 0.38, 0.0);
        }
      }

      const aimPitch =
        isFiring || isChargingNull ? 0.04 : clip === 'Sprint' ? -0.1 : 0.0;
      if (activeRig.voidReaperRightMount) {
        activeRig.voidReaperRightMount.rotation.x = THREE.MathUtils.lerp(
          activeRig.voidReaperRightMount.rotation.x,
          aimPitch,
          damp
        );
        activeRig.voidReaperRightMount.rotation.y = THREE.MathUtils.lerp(
          activeRig.voidReaperRightMount.rotation.y,
          0,
          damp
        );
        activeRig.voidReaperRightMount.rotation.z = THREE.MathUtils.lerp(
          activeRig.voidReaperRightMount.rotation.z,
          0,
          damp
        );
      }
      if (activeRig.voidReaperLeftMount) {
        activeRig.voidReaperLeftMount.rotation.x = THREE.MathUtils.lerp(
          activeRig.voidReaperLeftMount.rotation.x,
          aimPitch,
          damp
        );
        activeRig.voidReaperLeftMount.rotation.y = THREE.MathUtils.lerp(
          activeRig.voidReaperLeftMount.rotation.y,
          0,
          damp
        );
        activeRig.voidReaperLeftMount.rotation.z = THREE.MathUtils.lerp(
          activeRig.voidReaperLeftMount.rotation.z,
          0,
          damp
        );
      }
      activeRig.voidReaperRightVisual?.setHeatVisual(weaponHeatRatio, weaponOverheated);
      activeRig.voidReaperLeftVisual?.setHeatVisual(weaponHeatRatio, weaponOverheated);
      activeRig.voidReaperRightVisual?.update(dt, daggerElapsed);
      activeRig.voidReaperLeftVisual?.update(dt, daggerElapsed);
    } else if (activeWeapon === 'rift_scythe') {
      // RIFT SCYTHE: Tall Brooding Cross-Guard Reaper Stance — scythe held diagonally across torso with blade looming high
      const isScytheAttack =
        clip === 'RsChainLash' ||
        clip === 'RsCrescentSweep' ||
        clip === 'RsRiftReap' ||
        clip === 'RsSeverance';
      if (canApplyStance && isLoco) {
        const s = clip === 'Run' ? 0.6 : clip === 'Walk' ? 0.82 : 1.0;
        applyBoneOverlay(activeRig.spineUpperBone, -0.04 * s, -0.24 * s, -0.06 * s);
        applyBoneOverlay(activeRig.rightUpperArmBone, 0.24 * s, 0.34 * s, -0.32 * s);
        applyBoneOverlay(activeRig.rightForearmBone, 0.42 * s, 0.22 * s, 0.0);
        applyBoneOverlay(activeRig.leftUpperArmBone, 0.36 * s, 0.38 * s, 0.28 * s);
        applyBoneOverlay(activeRig.leftForearmBone, 0.62 * s, 0.24 * s, 0.0);
      }
      const targetPitch =
        clip === 'RsEventHorizon'
          ? -0.78
          : clip === 'RsCrescentSweep' || clip === 'RsSeverance'
          ? -0.12
          : clip === 'Sprint'
          ? 0.48
          : -0.28;
      const targetYaw = isScytheAttack || clip === 'RsEventHorizon' ? 0.0 : 0.34;
      const targetRoll =
        clip === 'RsCrescentSweep' || clip === 'RsSeverance'
          ? 1.28
          : clip === 'RsChainLash'
          ? 0.35
          : -0.34;
      if (activeRig.riftScytheMount) {
        activeRig.riftScytheMount.rotation.x = THREE.MathUtils.lerp(
          activeRig.riftScytheMount.rotation.x,
          targetPitch,
          damp
        );
        activeRig.riftScytheMount.rotation.y = THREE.MathUtils.lerp(
          activeRig.riftScytheMount.rotation.y,
          targetYaw,
          damp
        );
        activeRig.riftScytheMount.rotation.z = THREE.MathUtils.lerp(
          activeRig.riftScytheMount.rotation.z,
          targetRoll,
          damp
        );
      }
      const rsIntensity =
        clip === 'RsRiftReap' || clip === 'RsEventHorizon'
          ? 1.0
          : isScytheAttack
          ? 0.72
          : 0.16;
      activeRig.riftScytheVisual?.setExtension(scytheExtRatio, scytheSweepAngle);
      activeRig.riftScytheVisual?.update(dt, daggerElapsed, rsIntensity);
    } else if (activeWeapon === 'phase_blade') {
      // PHASE BLADE: Side-On Samurai Iaido Stance — torso turned side-on, katana angled low-right, off-hand poised on sheath
      const isAttack =
        clip === 'Attack1' ||
        clip === 'Attack2' ||
        clip === 'Attack3' ||
        clip === 'DashStrike' ||
        clip === 'ThrowDagger';
      if (canApplyStance && isLoco) {
        const s = clip === 'Run' ? 0.58 : clip === 'Walk' ? 0.82 : 1.0;
        applyBoneOverlay(activeRig.spineUpperBone, 0.08 * s, -0.38 * s, 0.05 * s);
        applyBoneOverlay(activeRig.rightUpperArmBone, -0.18 * s, 0.36 * s, -0.34 * s);
        applyBoneOverlay(activeRig.rightForearmBone, 0.34 * s, 0.24 * s, 0.0);
        // Off-hand poised near left hip / scabbard draw line
        applyBoneOverlay(activeRig.leftUpperArmBone, 0.42 * s, 0.46 * s, 0.18 * s);
        applyBoneOverlay(activeRig.leftForearmBone, 0.74 * s, 0.35 * s, 0.0);
      }
      const targetPitch =
        clip === 'Attack3'
          ? -0.42
          : clip === 'Attack2'
          ? -0.14
          : clip === 'Sprint'
          ? 0.58
          : 0.24;
      const targetYaw = isAttack ? 0.0 : 0.42;
      const targetRoll =
        clip === 'Attack1' ? 0.82 : clip === 'Attack2' ? -0.96 : -0.22;
      if (activeRig.phaseBladeMount) {
        activeRig.phaseBladeMount.rotation.x = THREE.MathUtils.lerp(
          activeRig.phaseBladeMount.rotation.x,
          targetPitch,
          damp
        );
        activeRig.phaseBladeMount.rotation.y = THREE.MathUtils.lerp(
          activeRig.phaseBladeMount.rotation.y,
          targetYaw,
          damp
        );
        activeRig.phaseBladeMount.rotation.z = THREE.MathUtils.lerp(
          activeRig.phaseBladeMount.rotation.z,
          targetRoll,
          damp
        );
      }
      const pbIntensity = clip === 'Attack3' ? 1.0 : isAttack ? 0.75 : 0.28;
      activeRig.phaseBladeVisual?.update(dt, daggerElapsed, pbIntensity);
    } else if (activeWeapon === 'void_bow') {
      // VOID BOW: Side-Angled Ranger Archer Stance — torso turned side-on, left arm aimed forward, right hand poised on bowstring
      const isFiring =
        clip === 'VrFireRight' ||
        clip === 'VrFireLeft' ||
        clip === 'VrCrossfire' ||
        clip === 'ThrowDagger';
      if (clip !== 'Death' && clip !== 'Dash' && clip !== 'HitReact') {
        const s = clip === 'Run' ? 0.72 : 1.0;
        const raiseX = isFiring ? 1.02 : clip === 'Run' ? 0.72 : 0.92;
        const elbowX = isFiring ? 0.16 : 0.22;
        applyBoneOverlay(activeRig.spineUpperBone, 0.04 * s, 0.38 * s, 0.0);
        applyBoneOverlay(activeRig.leftUpperArmBone, raiseX, -0.28, 0.26);
        applyBoneOverlay(activeRig.leftForearmBone, elbowX, 0.0, 0.0);
        // Right drawing hand pulled back toward cheek/bowstring
        applyBoneOverlay(activeRig.rightUpperArmBone, (isFiring ? 0.72 : 0.48) * s, -0.44 * s, -0.34 * s);
        applyBoneOverlay(activeRig.rightForearmBone, (isFiring ? 1.24 : 0.96) * s, -0.32 * s, 0.0);
      }
      if (activeRig.voidBowMount) {
        activeRig.voidBowMount.rotation.x = THREE.MathUtils.lerp(
          activeRig.voidBowMount.rotation.x,
          0,
          damp
        );
        activeRig.voidBowMount.rotation.y = THREE.MathUtils.lerp(
          activeRig.voidBowMount.rotation.y,
          0,
          damp
        );
        activeRig.voidBowMount.rotation.z = THREE.MathUtils.lerp(
          activeRig.voidBowMount.rotation.z,
          isFiring ? 0.04 : 0.0,
          damp
        );
      }
      const drawPulse = isFiring
        ? 0.95
        : 0.28 + Math.sin(daggerElapsed * 2.4) * 0.08;
      activeRig.voidBowVisual?.setDrawRatio(drawPulse);
      activeRig.voidBowVisual?.update(dt, daggerElapsed, isFiring ? 1.0 : 0.3);
    } else if (activeWeapon === 'resonance_staff') {
      // RESONANCE STAFF: Floating Upright Void Archmage Stance — staff held vertically aloft, left palm raised channeling runes
      const isCasting =
        clip === 'MageCast' ||
        clip === 'MageNova' ||
        clip === 'MageVeil' ||
        clip === 'RsEventHorizon' ||
        clip === 'HadesCall' ||
        clip === 'HadesGreaterCall';
      if (canApplyStance && isLoco) {
        const s = clip === 'Run' ? 0.85 : 1.0;
        const runePulse = Math.sin(daggerElapsed * 3.1) * 0.06;
        // Serene proud levitating posture — NEVER hunched like a brawler
        applyBoneOverlay(activeRig.spineUpperBone, -0.09 * s, 0.14 * s, 0.0);
        // Right hand holds catalyst staff upright & proud beside shoulder
        applyBoneOverlay(activeRig.rightUpperArmBone, 0.38 * s, 0.22 * s, -0.28 * s);
        applyBoneOverlay(activeRig.rightForearmBone, 0.68 * s, 0.1 * s, 0.0);
        // Left hand raised forward open, channeling floating amethyst runes
        applyBoneOverlay(activeRig.leftUpperArmBone, (0.62 + runePulse) * s, -0.32 * s, 0.36 * s);
        applyBoneOverlay(activeRig.leftForearmBone, (0.78 - runePulse) * s, -0.28 * s, 0.0);
      }
      const targetPitch =
        clip === 'MageNova' || clip === 'RsEventHorizon'
          ? -0.78
          : clip === 'MageCast'
          ? -0.46
          : clip === 'Sprint'
          ? 0.18
          : -0.08;
      const targetYaw = isCasting ? 0.0 : 0.12;
      const targetRoll = isCasting ? 0.06 : -0.06;
      if (activeRig.resonanceStaffMount) {
        activeRig.resonanceStaffMount.rotation.x = THREE.MathUtils.lerp(
          activeRig.resonanceStaffMount.rotation.x,
          targetPitch,
          damp
        );
        activeRig.resonanceStaffMount.rotation.y = THREE.MathUtils.lerp(
          activeRig.resonanceStaffMount.rotation.y,
          targetYaw,
          damp
        );
        activeRig.resonanceStaffMount.rotation.z = THREE.MathUtils.lerp(
          activeRig.resonanceStaffMount.rotation.z,
          targetRoll,
          damp
        );
      }
      const stIntensity =
        clip === 'MageNova' || clip === 'RsEventHorizon' || (ultimateVisualActive && ultimateVisualWeapon === 'resonance_staff')
          ? 1.0
          : isCasting
          ? 0.84
          : 0.42;
      activeRig.resonanceStaffVisual?.update(dt, daggerElapsed, stIntensity);
    } else {
      // SPECTRAL DAGGERS: Low Crouched Predator Assassin Stance — reverse-grip twin blades angled back, forward ninja lean
      if (canApplyStance && isLoco) {
        const s = clip === 'Run' ? 0.72 : clip === 'Walk' ? 0.88 : 1.0;
        applyBoneOverlay(activeRig.spineUpperBone, 0.22 * s, 0.08 * s, 0.0);
        applyBoneOverlay(activeRig.leftUpperArmBone, -0.18 * s, -0.44 * s, 0.38 * s);
        applyBoneOverlay(activeRig.leftForearmBone, 0.42 * s, -0.52 * s, 0.0);
        applyBoneOverlay(activeRig.rightUpperArmBone, -0.12 * s, 0.42 * s, -0.42 * s);
        applyBoneOverlay(activeRig.rightForearmBone, 0.36 * s, 0.48 * s, 0.0);
      }
      const targetPose = (clip && DAGGER_CLIP_POSES[clip]) || DEFAULT_DAGGER_POSE;
      if (activeRig.leftDaggerMount) {
        activeRig.leftDaggerMount.rotation.x = THREE.MathUtils.lerp(
          activeRig.leftDaggerMount.rotation.x,
          targetPose.leftRot[0],
          damp
        );
        activeRig.leftDaggerMount.rotation.y = THREE.MathUtils.lerp(
          activeRig.leftDaggerMount.rotation.y,
          targetPose.leftRot[1],
          damp
        );
        activeRig.leftDaggerMount.rotation.z = THREE.MathUtils.lerp(
          activeRig.leftDaggerMount.rotation.z,
          targetPose.leftRot[2],
          damp
        );
      }
      if (activeRig.rightDaggerMount) {
        activeRig.rightDaggerMount.rotation.x = THREE.MathUtils.lerp(
          activeRig.rightDaggerMount.rotation.x,
          targetPose.rightRot[0],
          damp
        );
        activeRig.rightDaggerMount.rotation.y = THREE.MathUtils.lerp(
          activeRig.rightDaggerMount.rotation.y,
          targetPose.rightRot[1],
          damp
        );
        activeRig.rightDaggerMount.rotation.z = THREE.MathUtils.lerp(
          activeRig.rightDaggerMount.rotation.z,
          targetPose.rightRot[2],
          damp
        );
      }
      const attackIntensity =
        clip === 'Attack3' ? 1.0 : clip === 'Attack1' || clip === 'Attack2' ? 0.65 : 0.0;
      activeRig.rightDaggerVisual?.update(dt, daggerElapsed, attackIntensity);
      activeRig.leftDaggerVisual?.update(dt, daggerElapsed, attackIntensity);
    }
  }

  const update = (dt: number) => {
    const activeRig = activeForm === 'mage' ? mageForm : assassinForm;
    if (!activeRig) return;

    activeRig.mixer.update(dt);

    // Smoothly align equipped weapon inside hand sockets and apply weapon-specific poses
    if (activeForm !== 'mage' && dt > 0) {
      daggerElapsed += dt;
      const damp = 1 - Math.exp(-22 * dt);

      // Smoothly scale up +18% during Gravebreaker Colossus Form F Ultimate!
      const targetUltScale =
        ultimateVisualActive && ultimateVisualWeapon === 'gravebreaker' ? 1.18 : 1.0;
      currentUltimateScale = THREE.MathUtils.lerp(
        currentUltimateScale,
        targetUltScale,
        1 - Math.exp(-9 * dt)
      );

      // Update orbiting Arcane Sanctum Familiar crystals (Resonance Staff F Ultimate)
      const showFamiliars =
        ultimateVisualActive && ultimateVisualWeapon === 'resonance_staff';
      sanctumFamiliarsGroup.visible = showFamiliars;
      if (showFamiliars) {
        const count = ultimateVisualGreater ? 3 : 2;
        for (let i = 0; i < sanctumFamiliars.length; i++) {
          const f = sanctumFamiliars[i];
          f.visible = i < count;
          if (i < count) {
            const angle = daggerElapsed * 2.5 + (i / count) * Math.PI * 2;
            f.position.set(
              Math.cos(angle) * 1.45,
              1.55 + Math.sin(daggerElapsed * 4.2 + i * 2.1) * 0.16,
              Math.sin(angle) * 1.45
            );
            f.rotation.y = daggerElapsed * 3.4 + i;
            f.rotation.x = Math.sin(daggerElapsed * 2.3 + i) * 0.35;
          }
        }
      }

      const [baseSx, baseSy, baseSz] = getAssassinBaseScale();
      // Resonance Staff Archmage glides with a gentle levitating hover above the floor!
      const archmageHoverY =
        activeWeapon === 'resonance_staff' && activeRig.activeClip !== 'Death'
          ? 0.16 + Math.sin(daggerElapsed * 2.8) * 0.055
          : 0;

      // Apply procedural per-hit skeletal choreography overlay (distinct spins, leaps, lunges & arm arcs!)
      if (activeChoreoId && activeRig.activeClip !== 'Death') {
        choreoElapsed += dt;
        const t = choreoElapsed / choreoDuration;
        if (t >= 1.0) {
          activeChoreoId = null;
          activeRig.container.position.y = archmageHoverY;
          activeRig.container.rotation.set(0, Math.PI, 0);
          activeRig.container.scale.set(baseSx, baseSy, baseSz);
        } else {
          const pose = evaluateChoreographyPose(activeChoreoId, t);
          activeRig.container.position.y = pose.rootHopY;
          activeRig.container.rotation.set(
            pose.rootLeanX,
            Math.PI + pose.rootSpinY,
            pose.rootLeanZ
          );
          activeRig.container.scale.set(
            baseSx * pose.squashScale[0],
            baseSy * pose.squashScale[1],
            baseSz * pose.squashScale[2]
          );

          applyBoneOverlay(
            activeRig.spineUpperBone,
            pose.torsoDelta[0],
            pose.torsoDelta[1],
            pose.torsoDelta[2]
          );
          applyBoneOverlay(
            activeRig.rightUpperArmBone,
            pose.rightArmDelta[0],
            pose.rightArmDelta[1],
            pose.rightArmDelta[2]
          );
          applyBoneOverlay(
            activeRig.leftUpperArmBone,
            pose.leftArmDelta[0],
            pose.leftArmDelta[1],
            pose.leftArmDelta[2]
          );
          applyBoneOverlay(
            activeRig.rightForearmBone,
            pose.rightForearmDelta[0],
            pose.rightForearmDelta[1],
            pose.rightForearmDelta[2]
          );
          applyBoneOverlay(
            activeRig.leftForearmBone,
            pose.leftForearmDelta[0],
            pose.leftForearmDelta[1],
            pose.leftForearmDelta[2]
          );
        }
      } else {
        activeRig.container.position.y = THREE.MathUtils.lerp(
          activeRig.container.position.y,
          archmageHoverY,
          damp
        );
        activeRig.container.rotation.x = THREE.MathUtils.lerp(activeRig.container.rotation.x, 0, damp);
        activeRig.container.rotation.y = Math.PI;
        activeRig.container.rotation.z = THREE.MathUtils.lerp(activeRig.container.rotation.z, 0, damp);
        activeRig.container.scale.x = THREE.MathUtils.lerp(activeRig.container.scale.x, baseSx, damp);
        activeRig.container.scale.y = THREE.MathUtils.lerp(activeRig.container.scale.y, baseSy, damp);
        activeRig.container.scale.z = THREE.MathUtils.lerp(activeRig.container.scale.z, baseSz, damp);
      }

      if (modernVisuals) {
        const clip = activeRig.activeClip;
        const moveIntensity =
          clip === 'Sprint' ? 1.0 : clip === 'Run' ? 0.72 : clip === 'Walk' ? 0.38 : 0.0;
        const isDashing = clip === 'Dash';
        const isAttacking =
          clip === 'Attack1' ||
          clip === 'Attack2' ||
          clip === 'Attack3' ||
          clip === 'GbAttack1' ||
          clip === 'GbAttack2' ||
          clip === 'GbAttack3' ||
          clip === 'GbDashStrike' ||
          clip === 'GbRuptureCharge' ||
          clip === 'GbRuptureRelease' ||
          clip === 'VrFireRight' ||
          clip === 'VrFireLeft' ||
          clip === 'VrNullshotCharge' ||
          clip === 'VrNullshotFire' ||
          clip === 'VrCrossfire' ||
          clip === 'RsChainLash' ||
          clip === 'RsCrescentSweep' ||
          clip === 'RsRiftReap' ||
          clip === 'RsSeverance' ||
          clip === 'RsEventHorizon' ||
          clip === 'ThrowDagger';
        modernVisuals.update(dt, daggerElapsed, moveIntensity, isDashing, isAttacking);
      }

      applyWeaponStanceAndMountPose(activeRig, dt, false);
    }

    // Retarget final animated + choreography + weapon-stance pose to custom Mixamo GLB hero
    if (activeForm !== 'mage') {
      heroRetargeter?.update();
    }
  };

  const getLocomotionPhase = (): LocomotionPhaseInfo | null => {
    const activeRig = activeForm === 'mage' ? mageForm : assassinForm;
    if (!activeRig || !activeRig.activeClip) return null;
    const clip = activeRig.activeClip;
    if (clip !== 'Walk' && clip !== 'Run' && clip !== 'Sprint' && clip !== 'Idle') return null;
    const action = activeRig.actions[clip];
    if (!action) return null;
    const duration = action.getClip().duration;
    if (duration <= 0.001) return null;
    const phase = ((action.time % duration) + duration) % duration / duration;
    return { tier: clip, phase, duration };
  };

  const setHitFlash = (amount: number) => {
    for (const m of mats.flashMaterials) {
      m.emissive.setRGB(amount * 0.85, amount * 0.22, amount * 0.22);
    }
    if (modernVisuals) {
      for (const m of modernVisuals.flashMaterials) {
        m.emissive.setRGB(amount * 0.85, amount * 0.22, amount * 0.22);
      }
    }
    if (heroRetargeter) {
      for (const m of heroRetargeter.flashMaterials) {
        m.emissive.setRGB(amount * 0.85, amount * 0.22, amount * 0.22);
      }
    }
  };

  const getRightHandWorldPos = (out: THREE.Vector3) => {
    if (activeForm !== 'mage' && heroRetargeter?.rightHandBone) {
      heroRetargeter.rightHandBone.getWorldPosition(out);
      return out;
    }
    const activeRig = activeForm === 'mage' ? mageForm : assassinForm;
    if (activeRig?.rightHandBone) {
      activeRig.rightHandBone.getWorldPosition(out);
      return out;
    }
    return out.copy(root.position).add(new THREE.Vector3(0.35, 1.25, 0));
  };

  const getLeftHandWorldPos = (out: THREE.Vector3) => {
    if (activeForm !== 'mage' && heroRetargeter?.leftHandBone) {
      heroRetargeter.leftHandBone.getWorldPosition(out);
      return out;
    }
    const activeRig = activeForm === 'mage' ? mageForm : assassinForm;
    if (activeRig?.leftHandBone) {
      activeRig.leftHandBone.getWorldPosition(out);
      return out;
    }
    return out.copy(root.position).add(new THREE.Vector3(-0.35, 1.25, 0));
  };

  return {
    root,
    contactShadow,
    mageFocuses,
    get currentClip() {
      return currentClip;
    },
    get isLoaded() {
      return isLoaded;
    },
    update,
    playClip,
    triggerChoreography,
    clearChoreography,
    setFormVisuals,
    setWeaponVisuals,
    setWeaponCharge,
    setWeaponHeatVisual,
    setUltimateVisuals: (weaponId: WeaponId, active: boolean, isGreater: boolean) => {
      ultimateVisualWeapon = active ? weaponId : null;
      ultimateVisualActive = active;
      ultimateVisualGreater = active && isGreater;
      if (!active) {
        sanctumFamiliarsGroup.visible = false;
      }
    },
    triggerPistolRecoil,
    setScytheExtension,
    setHitFlash,
    getLocomotionPhase,
    getRightHandWorldPos,
    getLeftHandWorldPos,
    dispose: () => {
      disposed = true;
      if (assassinForm) {
        assassinForm.rightDaggerVisual?.dispose();
        assassinForm.leftDaggerVisual?.dispose();
        assassinForm.phaseBladeVisual?.dispose();
        assassinForm.voidBowVisual?.dispose();
        assassinForm.resonanceStaffVisual?.dispose();
        assassinForm.gravebreakerVisual?.dispose();
        assassinForm.voidReaperRightVisual?.dispose();
        assassinForm.voidReaperLeftVisual?.dispose();
        assassinForm.riftScytheVisual?.dispose();
        assassinForm.mixer.stopAllAction();
        assassinForm.mixer.uncacheRoot(assassinForm.container);
        assassinForm = null;
      }
      if (mageForm) {
        mageForm.mixer.stopAllAction();
        mageForm.mixer.uncacheRoot(mageForm.container);
        mageForm = null;
      }
      if (modernVisuals) {
        modernVisuals.dispose();
        modernVisuals = null;
      }
      if (heroRetargeter) {
        heroRetargeter.dispose();
        heroRetargeter = null;
      }
      mats.dispose();

      const ownedGeos = new Set<THREE.BufferGeometry>();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          // Dispose all locally created procedural geometries while preserving cached GLB buffers
          if (m.geometry && !m.userData.sharedGlb) {
            ownedGeos.add(m.geometry);
          }
        }
      });
      ownedGeos.forEach((geo) => geo.dispose());
      (contactShadow.material as THREE.Material).dispose();
    },
  };
}
