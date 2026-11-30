import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { buildSculptedHood, buildSculptedMask, normalizeBoneName } from './characterGarments';
import { loadSharedUalGltf } from './characterRig';
import type { AttackStepAnimStyle } from './enemyAi';
import { DARK_MYTHIC_INT } from './palette';
import { buildSpectralMarkVisual } from './spectralMarkVisual';
import type { EnemyAIState, SentinelVariant } from './types';
import { buildUrbanEnemyModel, type UrbanEnemyVisuals } from './urbanEnemyModels';

export type SentinelClipName =
  | 'Idle'
  | 'Patrol'
  | 'Alert'
  | 'Pursue'
  | 'SprintPursue'
  | 'Strafe'
  | 'Reposition'
  | 'TelegraphQuick'
  | 'AttackQuick'
  | 'TelegraphCombo1'
  | 'AttackCombo1'
  | 'TelegraphCombo2'
  | 'AttackCombo2'
  | 'TelegraphCombo3'
  | 'AttackCombo3'
  | 'TelegraphGapCloser'
  | 'AttackGapCloser'
  | 'TelegraphCleave'
  | 'AttackCleave'
  | 'TelegraphSlam'
  | 'AttackSlam'
  | 'TelegraphJudgment'
  | 'AttackJudgment'
  // Ash Stalker (strictly blade/predator clips — no punching animations!)
  | 'StalkerIdle'
  | 'StalkerStrafe'
  | 'TelegraphStalkerSlash'
  | 'AttackStalkerSlash'
  | 'TelegraphStalkerCombo1'
  | 'AttackStalkerCombo1'
  | 'TelegraphStalkerCombo2'
  | 'AttackStalkerCombo2'
  | 'TelegraphStalkerPounce'
  | 'AttackStalkerPounce'
  // Void Acolyte (authentic spellcasting clips)
  | 'AcolyteIdle'
  | 'AcolyteWalk'
  | 'TelegraphVoidBolt'
  | 'AttackVoidBolt'
  | 'TelegraphAbyssalSigil'
  | 'AttackAbyssalSigil'
  | 'TelegraphVoidPulse'
  | 'AttackVoidPulse'
  | 'Recover'
  | 'HitReactLight'
  | 'HitReactHeavy'
  | 'Stagger'
  | 'Death';

interface SentinelClipSpec {
  sourceName: string;
  baseSpeed: number;
  startOffset?: number;
  loopOnce?: boolean;
}

const SENTINEL_CLIP_MAP: Record<SentinelClipName, SentinelClipSpec> = {
  Idle: { sourceName: 'Sword_Idle', baseSpeed: 0.85 },
  Patrol: { sourceName: 'Walk_Formal_Loop', baseSpeed: 0.92 },
  Alert: { sourceName: 'Punch_Enter', baseSpeed: 1.75, loopOnce: true },
  Pursue: { sourceName: 'Jog_Fwd_Loop', baseSpeed: 1.12 },
  SprintPursue: { sourceName: 'Sprint_Loop', baseSpeed: 1.08 },
  Strafe: { sourceName: 'Walk_Loop', baseSpeed: 1.24 },
  // Agile evasive backstep/pivot when flanked repeatedly
  Reposition: { sourceName: 'Roll', baseSpeed: 2.35, startOffset: 0.08, loopOnce: true },
  // 1. Quick Slash: tight snap coil -> crisp jab-slash
  TelegraphQuick: { sourceName: 'Punch_Enter', baseSpeed: 1.25, loopOnce: true },
  AttackQuick: { sourceName: 'Punch_Jab', baseSpeed: 2.35, startOffset: 0.08, loopOnce: true },
  // 2. Combo Step 1 & Step 2 & Exemplar Step 3 (three visibly distinct swings!)
  TelegraphCombo1: { sourceName: 'Punch_Enter', baseSpeed: 1.0, loopOnce: true },
  AttackCombo1: { sourceName: 'Punch_Jab', baseSpeed: 2.05, startOffset: 0.06, loopOnce: true },
  TelegraphCombo2: { sourceName: 'Sword_Attack', baseSpeed: 0.55, startOffset: 0.04, loopOnce: true },
  AttackCombo2: { sourceName: 'Punch_Cross', baseSpeed: 2.2, startOffset: 0.12, loopOnce: true },
  TelegraphCombo3: { sourceName: 'Spell_Simple_Enter', baseSpeed: 0.78, startOffset: 0.04, loopOnce: true },
  AttackCombo3: { sourceName: 'Sword_Attack', baseSpeed: 2.25, startOffset: 0.24, loopOnce: true },
  // 3. Gap-Closer: unmistakable low coiled crouch -> explosive sprinting lunge
  TelegraphGapCloser: { sourceName: 'Crouch_Idle_Loop', baseSpeed: 1.15 },
  AttackGapCloser: { sourceName: 'Sprint_Loop', baseSpeed: 1.65, startOffset: 0.04 },
  // 4. Sweeping Cleave: wide greatsword draw -> full horizontal arc
  TelegraphCleave: { sourceName: 'Sword_Attack', baseSpeed: 0.42, startOffset: 0.04, loopOnce: true },
  AttackCleave: { sourceName: 'Sword_Attack', baseSpeed: 2.35, startOffset: 0.27, loopOnce: true },
  // 5. Overhead Slam: high raised channel -> crashing downward slam
  TelegraphSlam: { sourceName: 'Spell_Simple_Enter', baseSpeed: 0.62, startOffset: 0.02, loopOnce: true },
  AttackSlam: { sourceName: 'Sword_Attack', baseSpeed: 1.95, startOffset: 0.25, loopOnce: true },
  // 6. Exemplar Special (Sanctum Judgment): radiant stance -> outstretched radial detonation
  TelegraphJudgment: { sourceName: 'Spell_Simple_Enter', baseSpeed: 0.52, startOffset: 0.0, loopOnce: true },
  AttackJudgment: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.45, startOffset: 0.02, loopOnce: true },
  // === ASH STALKER (Authentic blade & prowling predator clips — zero punching clips!) ===
  StalkerIdle: { sourceName: 'Crouch_Idle_Loop', baseSpeed: 1.0 },
  StalkerStrafe: { sourceName: 'Crouch_Fwd_Loop', baseSpeed: 1.35 },
  TelegraphStalkerSlash: { sourceName: 'Sword_Attack', baseSpeed: 0.55, startOffset: 0.02, loopOnce: true },
  AttackStalkerSlash: { sourceName: 'Sword_Attack', baseSpeed: 2.7, startOffset: 0.25, loopOnce: true },
  TelegraphStalkerCombo1: { sourceName: 'Sword_Attack', baseSpeed: 0.5, startOffset: 0.03, loopOnce: true },
  AttackStalkerCombo1: { sourceName: 'Sword_Attack', baseSpeed: 2.55, startOffset: 0.25, loopOnce: true },
  TelegraphStalkerCombo2: { sourceName: 'Sword_Attack_RM', baseSpeed: 0.58, startOffset: 0.04, loopOnce: true },
  AttackStalkerCombo2: { sourceName: 'Sword_Attack_RM', baseSpeed: 2.5, startOffset: 0.26, loopOnce: true },
  TelegraphStalkerPounce: { sourceName: 'Crouch_Idle_Loop', baseSpeed: 1.4 },
  AttackStalkerPounce: { sourceName: 'Jump_Loop', baseSpeed: 1.4 },
  // === VOID ACOLYTE (Authentic ritual spellcasting clips) ===
  AcolyteIdle: { sourceName: 'Spell_Simple_Idle_Loop', baseSpeed: 0.92 },
  AcolyteWalk: { sourceName: 'Walk_Formal_Loop', baseSpeed: 1.08 },
  TelegraphVoidBolt: { sourceName: 'Spell_Simple_Enter', baseSpeed: 0.85, startOffset: 0.0, loopOnce: true },
  AttackVoidBolt: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.65, startOffset: 0.02, loopOnce: true },
  TelegraphAbyssalSigil: { sourceName: 'Spell_Simple_Enter', baseSpeed: 0.68, startOffset: 0.0, loopOnce: true },
  AttackAbyssalSigil: { sourceName: 'Spell_Simple_Exit', baseSpeed: 1.5, startOffset: 0.0, loopOnce: true },
  TelegraphVoidPulse: { sourceName: 'Crouch_Idle_Loop', baseSpeed: 1.15 },
  AttackVoidPulse: { sourceName: 'Spell_Simple_Shoot', baseSpeed: 1.85, startOffset: 0.02, loopOnce: true },
  // Weighted recovery inviting the player to punish
  Recover: { sourceName: 'Jump_Land', baseSpeed: 0.72, startOffset: 0.16, loopOnce: true },
  HitReactLight: { sourceName: 'Hit_Chest', baseSpeed: 1.55, loopOnce: true },
  HitReactHeavy: { sourceName: 'Hit_Head', baseSpeed: 1.25, loopOnce: true },
  Stagger: { sourceName: 'Hit_Head', baseSpeed: 0.78, loopOnce: true },
  Death: { sourceName: 'Death01', baseSpeed: 1.2, loopOnce: true },
};

export interface SentinelRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  variant: SentinelVariant;
  playClip: (name: SentinelClipName, fadeSeconds?: number, timeScale?: number, forceRestart?: boolean) => void;
  triggerDirectionalHit: (frontBack: number, leftRight: number, heavy: boolean) => void;
  updateVisuals: (
    dt: number,
    elapsed: number,
    aiState: EnemyAIState,
    stateProgress: number,
    moveSpeed: number,
    marked: boolean,
    hitFlash: number,
    activeAnimStyle: AttackStepAnimStyle | null,
    trackingLockRatio?: number,
    isSprinting?: boolean,
    fractureStacks?: number,
    conduitProtected?: boolean
  ) => void;
  dispose: () => void;
}

function findBone(obj: THREE.Object3D, name: string): THREE.Bone | null {
  const target = normalizeBoneName(name);
  let found: THREE.Bone | null = null;
  obj.traverse((child) => {
    if (!found && (child as THREE.Bone).isBone && normalizeBoneName(child.name) === target) {
      found = child as THREE.Bone;
    }
  });
  return found;
}

function prepareInPlaceClip(source: THREE.AnimationClip, clipName: SentinelClipName): THREE.AnimationClip {
  const cloned = source.clone();
  cloned.name = clipName;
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
 * Builds a rigged dark-fantasy Chapel Sentinel using the existing 53-bone skeletal humanoid
 * (`ual_humanoid.glb`) clad in carved weathered-limestone & blackened-iron armor, cathedral crown,
 * glowing runic core, and a bone-attached greatsword.
 *
 * Supports two distinct visual tiers:
 * - `sentinel`: Weathered limestone & blackened iron with amber runic core (Encounters 1 & 2)
 * - `exemplar`: Taller obsidian-iron & pale stone elite with dual gothic crown & crimson-gold core (Encounter 3)
 */
export function createSentinelRig(
  variant: SentinelVariant,
  contactShadowTex: THREE.CanvasTexture,
  castShadow: boolean,
  onReady?: () => void
): SentinelRig {
  const isExemplar = variant === 'exemplar';
  const isStalker = variant === 'ash_stalker';
  const isAcolyte = variant === 'void_acolyte';
  const isHollow = variant === 'hollow';
  const isWarden = variant === 'warden';
  const isFractured = variant === 'fractured';
  const isFracturedBoss = variant === 'fractured_boss';
  const isWhisper = variant === 'whisper';
  const isRevenant = variant === 'revenant';
  const isBulwark = variant === 'bulwark';
  const isConduit = variant === 'conduit';
  const isArchitect = variant === 'architect';
  const isDevourer = variant === 'devourer';

  // Shared animation & telegraph family flags
  const isStalkerAnim = isStalker || isHollow || isRevenant;
  const isAcolyteAnim = isAcolyte || isFractured || isWhisper || isConduit;
  const isBossAnim = isExemplar || isFracturedBoss || isArchitect || isDevourer;

  const scale = isDevourer
    ? 1.5
    : isArchitect
    ? 1.46
    : isFracturedBoss
    ? 1.44
    : isExemplar
    ? 1.34
    : isBulwark
    ? 1.3
    : isWarden
    ? 1.24
    : isFractured || isConduit
    ? 1.15
    : isAcolyte || isWhisper
    ? 1.1
    : isRevenant
    ? 1.08
    : isHollow
    ? 1.05
    : isStalker
    ? 1.04
    : 1.2;

  const root = new THREE.Group();
  root.name = isArchitect
    ? 'TheArchitect'
    : isDevourer
    ? 'TheDevourer'
    : isBulwark
    ? 'TheBulwark'
    : isConduit
    ? 'TheConduit'
    : isRevenant
    ? 'TheRevenant'
    : isWhisper
    ? 'TheWhisper'
    : isFracturedBoss
    ? 'TheFracturedPrime'
    : isFractured
    ? 'TheFractured'
    : isWarden
    ? 'TheWarden'
    : isHollow
    ? 'TheHollow'
    : isExemplar
    ? 'SanctumExemplar'
    : isStalker
    ? 'AshStalker'
    : isAcolyte
    ? 'VoidAcolyte'
    : 'ChapelSentinel';

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };
  const trackGroupGeos = (grp: THREE.Object3D) => {
    grp.traverse((ch) => {
      const m = ch as THREE.Mesh;
      if (m.isMesh && m.geometry) ownedGeos.push(m.geometry);
    });
  };

  // Distinct PBR material palettes per enemy archetype (including Urban Concept-Sheet roster)
  const stoneMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: isHollow
        ? 0xcbd2de // Off-white/light-gray streetwear hoodie
        : isWarden
        ? 0x1b202b // Matte-black heavy tactical armor
        : isFractured || isFracturedBoss
        ? 0xdce4f0 // Pale cracked alabaster anomaly shell
        : isExemplar
        ? 0x2d2c3a
        : isStalker
        ? 0x222530
        : isAcolyte
        ? 0x1e1a2b
        : 0x8f8a81,
      roughness: isHollow
        ? 0.84
        : isWarden
        ? 0.56
        : isFractured || isFracturedBoss
        ? 0.42
        : isExemplar
        ? 0.62
        : isStalker
        ? 0.8
        : isAcolyte
        ? 0.9
        : 0.86,
      metalness: isWarden
        ? 0.48
        : isFractured || isFracturedBoss
        ? 0.16
        : isHollow
        ? 0.05
        : isExemplar
        ? 0.42
        : isStalker
        ? 0.16
        : isAcolyte
        ? 0.06
        : 0.1,
      side: isAcolyteAnim || isStalkerAnim ? THREE.DoubleSide : THREE.FrontSide,
    })
  );
  const ironMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: isHollow
        ? 0x181c26 // Dark charcoal tactical joggers & shadow trim
        : isWarden
        ? 0x12151e // Deep matte riot steel
        : isFractured || isFracturedBoss
        ? 0x141822 // Obsidian fractured core & orbiting shards
        : isExemplar
        ? DARK_MYTHIC_INT.obsidian
        : isStalker
        ? 0x1a1d28
        : isAcolyte
        ? 0x2a253a
        : DARK_MYTHIC_INT.ironSlate,
      roughness: isWarden ? 0.36 : isFractured || isFracturedBoss ? 0.3 : isStalker ? 0.42 : isAcolyte ? 0.5 : 0.44,
      metalness: isWarden ? 0.8 : isFractured || isFracturedBoss ? 0.72 : isAcolyte ? 0.54 : 0.74,
    })
  );
  const trimMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: isHollow
        ? 0x3b4458
        : isWarden
        ? 0x2d3444
        : isFractured || isFracturedBoss
        ? 0xa9f4ff
        : isExemplar
        ? DARK_MYTHIC_INT.emberGold
        : isStalker
        ? DARK_MYTHIC_INT.ironSlateLight
        : isAcolyte
        ? 0x8c7da8
        : DARK_MYTHIC_INT.ancientBone,
      roughness: 0.34,
      metalness: 0.65,
    })
  );
  const coreColor = isArchitect
    ? 0x38e8f2
    : isDevourer
    ? 0xf43f5e
    : isBulwark
    ? 0xf59e0b
    : isConduit
    ? 0xc084fc
    : isRevenant
    ? 0xf97316
    : isWhisper
    ? 0x67e8f9
    : isHollow
    ? 0x4ef0ff // Spectral cyan visor slits & shadow blade edge
    : isWarden
    ? 0xf4223a // Crimson tactical visor & forearm conduits
    : isFractured || isFracturedBoss
    ? 0x38e8f2 // Glowing cyan body fissures & rift energy
    : isExemplar
    ? DARK_MYTHIC_INT.dangerCoral
    : isStalker
    ? DARK_MYTHIC_INT.dangerCoral
    : isAcolyte
    ? DARK_MYTHIC_INT.voidViolet
    : DARK_MYTHIC_INT.emberGold;
  const coreMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: coreColor,
      emissive: coreColor,
      emissiveIntensity: isBossAnim
        ? 2.45
        : isFractured || isWarden || isBulwark || isConduit
        ? 2.15
        : isHollow || isRevenant || isWhisper
        ? 1.95
        : isAcolyte
        ? 2.0
        : isStalker
        ? 1.75
        : 1.65,
      roughness: 0.24,
      metalness: 0.16,
    })
  );

  // === SPECTRAL MARK INDICATOR (M7.5D.3 fragmented geometric cyan/white crest + angular lock brackets) ===
  const markVisual = buildSpectralMarkVisual(scale);
  root.add(markVisual.group);

  // === RIFT SCYTHE FRACTURE MARK STACK CHEVRONS (1-3 distinct teal diamonds floating above enemy) ===
  const fractureGroup = new THREE.Group();
  fractureGroup.position.set(0, 2.28 * scale, 0);
  fractureGroup.visible = false;
  const fractureMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const fracturePipGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0));
  const fracturePips: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const pip = new THREE.Mesh(fracturePipGeo, fractureMat);
    pip.scale.set(1.15, 0.65, 0.55);
    pip.position.set((i - 1) * 0.28, 0, 0);
    pip.visible = false;
    fractureGroup.add(pip);
    fracturePips.push(pip);
  }
  root.add(fractureGroup);

  // === CONDUIT SUPPORT AURA / SHIELDED ALLY RING ===
  const conduitAuraMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const conduitAuraRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(isConduit ? 6.8 : 0.72 * scale, isConduit ? 7.05 : 0.88 * scale, 24)),
    conduitAuraMat
  );
  conduitAuraRing.rotation.x = -Math.PI / 2;
  conduitAuraRing.position.y = 0.05;
  conduitAuraRing.visible = isConduit;
  root.add(conduitAuraRing);

  // === TELEGRAPH 1: WIDE HORIZONTAL SWEEP FAN (Ember Gold / Danger Coral) ===
  const cleaveRadius = isBossAnim ? 3.85 : isWarden ? 3.7 : 3.6;
  const cleaveFanMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.emberGold,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const cleaveArcRad = Math.PI * 0.78;
  const cleaveFan = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.62, cleaveRadius, 24, 1, Math.PI * 0.5 - cleaveArcRad * 0.5, cleaveArcRad)),
    cleaveFanMat
  );
  cleaveFan.rotation.x = -Math.PI / 2;
  cleaveFan.position.y = 0.055;
  cleaveFan.visible = false;
  root.add(cleaveFan);

  const cleaveEdgeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.emberGoldBright,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const cleaveEdge = new THREE.Mesh(
    trackGeo(
      new THREE.RingGeometry(cleaveRadius - 0.18, cleaveRadius, 24, 1, Math.PI * 0.5 - cleaveArcRad * 0.5, cleaveArcRad)
    ),
    cleaveEdgeMat
  );
  cleaveEdge.rotation.x = -Math.PI / 2;
  cleaveEdge.position.y = 0.062;
  cleaveEdge.visible = false;
  root.add(cleaveEdge);

  // === TELEGRAPH 2: COMPACT QUICK SLASH ARC (Ember Gold Bright) ===
  const quickRadius = isBossAnim ? 2.95 : 2.75;
  const quickArcRad = Math.PI * 0.52;
  const quickFanMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.emberGoldBright,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const quickFan = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.55, quickRadius, 18, 1, Math.PI * 0.5 - quickArcRad * 0.5, quickArcRad)),
    quickFanMat
  );
  quickFan.rotation.x = -Math.PI / 2;
  quickFan.position.y = 0.058;
  quickFan.visible = false;
  root.add(quickFan);

  // === TELEGRAPH 3: GAP-CLOSER PIERCING THRUST CORRIDOR (Danger Coral / Ember Gold) ===
  const gapGroup = new THREE.Group();
  gapGroup.visible = false;
  const gapLaneLen = isBossAnim ? 6.4 : 5.8;
  const gapLaneMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.emberGold,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const gapLane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.18, gapLaneLen)), gapLaneMat);
  gapLane.rotation.x = -Math.PI / 2;
  gapLane.position.set(0, 0.056, -gapLaneLen * 0.5 - 0.3);
  gapGroup.add(gapLane);

  const gapArrowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.dangerCoralBright,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const gapChevron = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.45, 0.72, 3)), gapArrowMat);
  gapChevron.rotation.x = -Math.PI / 2;
  gapChevron.rotation.z = Math.PI * 0.5;
  gapChevron.position.set(0, 0.064, -gapLaneLen - 0.25);
  gapGroup.add(gapChevron);
  root.add(gapGroup);

  // === TELEGRAPH 4: LUNGING OVERHEAD SLAM CORRIDOR + IMPACT RING (Danger Coral #E66D62) ===
  const slamGroup = new THREE.Group();
  slamGroup.visible = false;
  const slamLaneMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.dangerCoral,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const slamLaneLen = isBossAnim ? 5.2 : 4.5;
  const slamLane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.48, slamLaneLen)), slamLaneMat);
  slamLane.rotation.x = -Math.PI / 2;
  slamLane.position.set(0, 0.055, -slamLaneLen * 0.5 - 0.25);
  slamGroup.add(slamLane);

  const slamImpactRadius = isBossAnim ? 2.35 : 2.1;
  const slamRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.dangerCoralBright,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const slamImpactRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(slamImpactRadius * 0.64, slamImpactRadius, 28)),
    slamRingMat
  );
  slamImpactRing.rotation.x = -Math.PI / 2;
  slamImpactRing.position.set(0, 0.064, -slamLaneLen * 0.72);
  slamGroup.add(slamImpactRing);
  root.add(slamGroup);

  // === TELEGRAPH 5: EXEMPLAR SPECIAL (SANCTUM JUDGMENT — Danger Coral Outer / Spectral Cyan Safe Eye) ===
  const judgmentGroup = new THREE.Group();
  judgmentGroup.visible = false;
  const judgmentOuterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.dangerCoral,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const judgmentDangerBand = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(2.55, 6.8, 40)),
    judgmentOuterMat
  );
  judgmentDangerBand.rotation.x = -Math.PI / 2;
  judgmentDangerBand.position.y = 0.052;
  judgmentGroup.add(judgmentDangerBand);

  const judgmentSafeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.spectralCyan,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const judgmentSafeEdge = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(2.36, 2.54, 32)),
    judgmentSafeMat
  );
  judgmentSafeEdge.rotation.x = -Math.PI / 2;
  judgmentSafeEdge.position.y = 0.065;
  judgmentGroup.add(judgmentSafeEdge);

  const judgmentOuterEdge = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(6.6, 6.84, 40)),
    slamRingMat
  );
  judgmentOuterEdge.rotation.x = -Math.PI / 2;
  judgmentOuterEdge.position.y = 0.065;
  judgmentGroup.add(judgmentOuterEdge);
  root.add(judgmentGroup);

  // === TELEGRAPH 6: VOID ACOLYTE BOLT AIM BEAM & DEFENSIVE PULSE RING (Void Violet #A06AE0 / Danger Coral) ===
  const acolyteBeamGroup = new THREE.Group();
  acolyteBeamGroup.visible = false;
  const acolyteBeamLen = 11.5;
  const acolyteBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.dangerCoral,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const acolyteBeam = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.46, acolyteBeamLen)),
    acolyteBeamMat
  );
  acolyteBeam.rotation.x = -Math.PI / 2;
  acolyteBeam.position.set(0, 0.064, -acolyteBeamLen * 0.5 - 0.35);
  acolyteBeamGroup.add(acolyteBeam);
  root.add(acolyteBeamGroup);

  const acolytePulseMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.voidViolet,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const acolytePulseRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.65, 3.4, 32)),
    acolytePulseMat
  );
  acolytePulseRing.rotation.x = -Math.PI / 2;
  acolytePulseRing.position.y = 0.06;
  acolytePulseRing.visible = false;
  root.add(acolytePulseRing);

  const acolyteCastGlyphMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.voidVioletBright,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const acolyteCastGlyph = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.92, 1.24, 6)),
    acolyteCastGlyphMat
  );
  acolyteCastGlyph.rotation.x = -Math.PI / 2;
  acolyteCastGlyph.position.y = 0.062;
  acolyteCastGlyph.visible = false;
  root.add(acolyteCastGlyph);

  // === ALERT / DETECTION GROUND PULSE RING ===
  const alertRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: coreColor,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const alertRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.9, 1.12, 24)), alertRingMat);
  alertRing.rotation.x = -Math.PI / 2;
  alertRing.position.y = 0.055;
  alertRing.visible = false;
  root.add(alertRing);

  // Contact shadow disc
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    })
  );
  const contactShadow = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.86 * scale, 20)), contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // === RIGGED 53-BONE SKELETAL SENTINEL INSTANCE ===
  let mixer: THREE.AnimationMixer | null = null;
  const actions: Partial<Record<SentinelClipName, THREE.AnimationAction>> = {};
  let activeClip: SentinelClipName | null = null;
  let pendingClip: { name: SentinelClipName; fade: number; speed: number } = {
    name: 'Idle',
    fade: 0.1,
    speed: 1.0,
  };
  let swordMount: THREE.Group | null = null;
  let offhandMount: THREE.Group | null = null;
  let focusOrb: THREE.Object3D | null = null;
  let shardHalo: THREE.Group | null = null;
  let urbanVisuals: UrbanEnemyVisuals | null = null;
  let disposed = false;

  // Directional hit-recoil spring state (set on every connected hit!)
  let recoilPitch = 0;
  let recoilRoll = 0;
  let hitReactOverrideTimer = 0;
  let hitReactHeavy = false;

  const applyClip = (
    name: SentinelClipName,
    fadeSeconds = 0.12,
    timeScale = 1.0,
    forceRestart = false
  ) => {
    pendingClip = { name, fade: fadeSeconds, speed: timeScale };
    if (!mixer) return;
    const action = actions[name];
    const spec = SENTINEL_CLIP_MAP[name];
    if (!action || !spec) return;

    action.setEffectiveTimeScale(Math.max(0.12, timeScale * spec.baseSpeed));
    if (spec.loopOnce) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
    }

    if (activeClip === name && !spec.loopOnce && !forceRestart) {
      return;
    }

    const prev = activeClip ? actions[activeClip] : undefined;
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
    activeClip = name;
  };

  // Load shared cached UAL 53-bone humanoid GLB and dress as a monumental gothic Sentinel
  loadSharedUalGltf()
    .then((ual) => {
      if (disposed) return;

      const skeletonContainer = new THREE.Group();
      // UAL faces +Z; SHADOWSTEP forward is -Z
      skeletonContainer.rotation.y = Math.PI;
      if (isStalkerAnim) {
        // Lean, agile silhouette noticeably slimmer than Warden/Sentinel!
        skeletonContainer.scale.set(0.92 * scale, scale, 0.92 * scale);
      } else if (isAcolyteAnim) {
        // Tall, eerie slender silhouette
        skeletonContainer.scale.set(0.95 * scale, 1.04 * scale, 0.95 * scale);
      } else if (isWarden) {
        // Broad heavy tactical bruiser silhouette
        skeletonContainer.scale.set(1.1 * scale, scale, 1.08 * scale);
      } else {
        skeletonContainer.scale.setScalar(scale);
      }

      const cloned = SkeletonUtils.clone(ual.scene);
      skeletonContainer.add(cloned);

      cloned.traverse((child) => {
        if ((child as THREE.SkinnedMesh).isSkinnedMesh) {
          const sm = child as THREE.SkinnedMesh;
          sm.castShadow = castShadow;
          sm.receiveShadow = true;
          sm.frustumCulled = false;
          const origName = Array.isArray(sm.material)
            ? sm.material[0]?.name ?? ''
            : (sm.material as THREE.Material)?.name ?? '';
          sm.material = origName === 'M_Joints' ? ironMaterial : stoneMaterial;
        }
      });

      // Attach sculpted dark-fantasy silhouette gear & weapons directly onto real skeletal bones
      const headBone = findBone(cloned, 'DEF-head');
      const hipsBone = findBone(cloned, 'DEF-hips');
      const chestBone = findBone(cloned, 'DEF-spine.003') || findBone(cloned, 'DEF-spine.002');
      const shoulderL = findBone(cloned, 'DEF-shoulder.L') || findBone(cloned, 'DEF-upper_arm.L');
      const shoulderR = findBone(cloned, 'DEF-shoulder.R') || findBone(cloned, 'DEF-upper_arm.R');
      const rightHandBone = findBone(cloned, 'DEF-hand.R');
      const leftHandBone = findBone(cloned, 'DEF-hand.L');

      if (isHollow || isWarden || isFractured || isFracturedBoss) {
        const urbanArchetype = isHollow
          ? 'hollow'
          : isWarden
          ? 'warden'
          : isFracturedBoss
          ? 'fractured_boss'
          : 'fractured';
        const builtUrban = buildUrbanEnemyModel({
          archetype: urbanArchetype,
          clonedScene: cloned,
          findBone,
          castShadow,
        });
        urbanVisuals = builtUrban.visuals;
        swordMount = builtUrban.swordMount;
        offhandMount = builtUrban.offhandMount;
      } else if (isStalker) {
        // === ASH STALKER: Hooded shadow hunter with leather/metal armor, ember runes & dual short blades ===
        if (headBone) {
          const hood = buildSculptedHood(stoneMaterial, trimMaterial, 'assassin', castShadow);
          trackGroupGeos(hood);
          headBone.add(hood);

          const mask = buildSculptedMask(ironMaterial, trimMaterial, coreMaterial, 'assassin');
          trackGroupGeos(mask);
          headBone.add(mask);
        }

        if (chestBone) {
          // Layered dark charcoal chest cuirass + ember diagonal sash
          const cuirass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.175, 0.145, 0.24, 7)), ironMaterial);
          cuirass.scale.set(1.06, 1, 0.72);
          cuirass.position.set(0, 0.08, 0.01);
          cuirass.castShadow = castShadow;
          chestBone.add(cuirass);

          const emberSigil = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.048, 0)), coreMaterial);
          emberSigil.scale.set(0.65, 1.4, 0.45);
          emberSigil.position.set(0, 0.09, 0.13);
          chestBone.add(emberSigil);

          // High jagged collar / cowl mantle
          const cowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.13, 8, 1, true)), stoneMaterial);
          cowl.position.set(0, 0.17, -0.02);
          cowl.castShadow = castShadow;
          chestBone.add(cowl);
        }

        const attachStalkerShoulder = (bone: THREE.Bone | null, side: -1 | 1) => {
          if (!bone) return;
          const guard = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.085, 0.18, 5)), ironMaterial);
          guard.position.set(side * 0.075, 0.06, -0.01);
          guard.rotation.z = side * -1.05;
          guard.castShadow = castShadow;
          bone.add(guard);

          const rim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, 0.11, 0.022)), coreMaterial);
          rim.position.set(side * 0.1, 0.05, 0.04);
          rim.rotation.z = side * -0.5;
          bone.add(rim);
        };
        attachStalkerShoulder(shoulderL, -1);
        attachStalkerShoulder(shoulderR, 1);

        if (hipsBone) {
          // Belted tattered hunter coat-tail flaps (front-open for leg clearance)
          const belt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.165, 0.17, 0.065, 10)), trimMaterial);
          belt.position.set(0, 0.01, 0);
          hipsBone.add(belt);

          const backTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.42, 0.025)), stoneMaterial);
          backTail.position.set(0, -0.22, -0.14);
          backTail.rotation.x = 0.24;
          backTail.castShadow = castShadow;
          hipsBone.add(backTail);

          for (const side of [-1, 1] as const) {
            const sideFlap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.34, 0.16)), stoneMaterial);
            sideFlap.position.set(side * 0.16, -0.18, -0.03);
            sideFlap.rotation.z = side * 0.18;
            hipsBone.add(sideFlap);
          }
        }

        const buildShortBlade = (side: -1 | 1): THREE.Group => {
          const holder = new THREE.Group();
          holder.position.set(side * -0.015, 0.07, 0.02);

          const bladeGrp = new THREE.Group();
          // Reverse-angled curved hunter dagger silhouette
          bladeGrp.rotation.set(Math.PI * 0.5, 0, side * -0.1);

          const hilt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.18, 6)), ironMaterial);
          hilt.position.y = -0.02;
          bladeGrp.add(hilt);

          const guard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.022, 0.032)), trimMaterial);
          guard.position.y = 0.07;
          bladeGrp.add(guard);

          const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.52, 0.014)), ironMaterial);
          blade.position.y = 0.34;
          blade.castShadow = castShadow;
          bladeGrp.add(blade);

          const tip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.15, 4)), trimMaterial);
          tip.position.y = 0.67;
          tip.rotation.y = Math.PI * 0.25;
          bladeGrp.add(tip);

          const emberEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.46, 0.02)), coreMaterial);
          emberEdge.position.set(side * 0.018, 0.34, 0);
          bladeGrp.add(emberEdge);

          holder.add(bladeGrp);
          return holder;
        };

        if (rightHandBone) {
          const rBlade = buildShortBlade(1);
          rightHandBone.add(rBlade);
          swordMount = rBlade;
        }
        if (leftHandBone) {
          const lBlade = buildShortBlade(-1);
          leftHandBone.add(lBlade);
          offhandMount = lBlade;
        }
      } else if (isAcolyte) {
        // === VOID ACOLYTE: Corrupted chapel cultist in dark ritual robes with violet arcane focus ===
        if (headBone) {
          const hood = buildSculptedHood(stoneMaterial, trimMaterial, 'mage', castShadow);
          trackGroupGeos(hood);
          headBone.add(hood);

          const mask = buildSculptedMask(ironMaterial, trimMaterial, coreMaterial, 'mage');
          trackGroupGeos(mask);
          headBone.add(mask);

          // Subtle floating dark ritual halo crest behind hood
          const crest = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.19, 0.012, 6, 16, Math.PI * 1.3)), trimMaterial);
          crest.position.set(0, 0.2, -0.09);
          crest.rotation.z = -Math.PI * 0.15;
          headBone.add(crest);
        }

        if (chestBone) {
          // Wide draped ritual mantle / shoulder capelet
          const mantle = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.14, 0.29, 0.24, 10, 1, true)),
            stoneMaterial
          );
          mantle.position.set(0, 0.11, -0.01);
          mantle.castShadow = castShadow;
          chestBone.add(mantle);

          const mantleRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.285, 0.012, 6, 18)), coreMaterial);
          mantleRim.rotation.x = Math.PI / 2;
          mantleRim.position.set(0, -0.005, -0.01);
          chestBone.add(mantleRim);

          // Ceremonial violet tabard emblem
          const stole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.32, 0.025)), ironMaterial);
          stole.position.set(0, 0.02, 0.14);
          chestBone.add(stole);

          const rune = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.055, 0)), coreMaterial);
          rune.scale.set(0.75, 1.35, 0.45);
          rune.position.set(0, 0.07, 0.16);
          chestBone.add(rune);
        }

        if (hipsBone) {
          // Full-length flared cultist ritual robe skirt (distinct tall robed silhouette!)
          const robeSkirt = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.175, 0.36, 0.88, 12, 1, true)),
            stoneMaterial
          );
          robeSkirt.position.set(0, -0.44, -0.01);
          robeSkirt.castShadow = castShadow;
          hipsBone.add(robeSkirt);

          const hemTrim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.355, 0.012, 6, 20)), trimMaterial);
          hemTrim.rotation.x = Math.PI / 2;
          hemTrim.position.set(0, -0.87, -0.01);
          hipsBone.add(hemTrim);

          const sash = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.19, 0.07, 10)), trimMaterial);
          sash.position.set(0, 0.01, 0);
          hipsBone.add(sash);
        }

        if (rightHandBone) {
          // Tall corrupted gothic focus staff with floating violet relic crystal
          const staff = new THREE.Group();
          staff.position.set(-0.02, 0.08, 0.03);

          const shaftGroup = new THREE.Group();
          shaftGroup.rotation.set(Math.PI * 0.5, 0, -0.05);

          const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 1.62, 7)), ironMaterial);
          shaft.position.y = 0.38;
          shaft.castShadow = castShadow;
          shaftGroup.add(shaft);

          const cradle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.13, 0.016, 6, 16, Math.PI * 1.45)), trimMaterial);
          cradle.position.y = 1.24;
          cradle.rotation.z = -Math.PI * 0.22;
          shaftGroup.add(cradle);

          const crystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.095, 0)), coreMaterial);
          crystal.scale.set(0.8, 1.35, 0.8);
          crystal.position.y = 1.26;
          shaftGroup.add(crystal);

          const haloRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.16, 0.012, 6, 18)), coreMaterial);
          haloRing.position.y = 1.26;
          shaftGroup.add(haloRing);
          focusOrb = haloRing;

          staff.add(shaftGroup);
          rightHandBone.add(staff);
          swordMount = staff;
        }

        if (leftHandBone) {
          // Off-hand hovering violet ritual focus orb
          const orbGroup = new THREE.Group();
          orbGroup.position.set(0.02, 0.12, 0.06);
          const orb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.065, 1)), coreMaterial);
          orbGroup.add(orb);
          leftHandBone.add(orbGroup);
          offhandMount = orbGroup;
        }
      } else {
        // === CHAPEL SENTINEL & SANCTUM EXEMPLAR (Preserved monumental carved-stone & greatsword rig!) ===
        if (headBone) {
          const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.03, 0.04)), coreMaterial);
          visor.position.set(0, 0.1, 0.13);
          headBone.add(visor);

          const browBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.118, 0.018, 6, 14)), ironMaterial);
          browBand.rotation.x = Math.PI / 2;
          browBand.position.set(0, 0.17, 0);
          headBone.add(browBand);

          const spikeCount = isExemplar ? 7 : 5;
          for (let i = 0; i < spikeCount; i++) {
            const t = (i / (spikeCount - 1)) * 2 - 1;
            const ang = t * 1.15;
            const spike = new THREE.Mesh(
              trackGeo(
                new THREE.ConeGeometry(0.022, isExemplar ? 0.24 - Math.abs(t) * 0.06 : 0.17 - Math.abs(t) * 0.04, 5)
              ),
              isExemplar ? trimMaterial : ironMaterial
            );
            spike.position.set(Math.sin(ang) * 0.115, 0.25, Math.cos(ang) * 0.115);
            spike.rotation.z = -Math.sin(ang) * 0.28;
            spike.rotation.x = Math.cos(ang) * 0.16;
            headBone.add(spike);
          }

          if (isExemplar) {
            const halo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.016, 6, 18)), trimMaterial);
            halo.position.set(0, 0.22, -0.1);
            headBone.add(halo);
            const haloCore = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.01, 6, 16)), coreMaterial);
            haloCore.position.set(0, 0.22, -0.1);
            headBone.add(haloCore);
          }
        }

        if (chestBone) {
          const plate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.18, 0.26, 7)), ironMaterial);
          plate.scale.set(1.1, 1, 0.72);
          plate.position.set(0, 0.08, 0.01);
          plate.castShadow = castShadow;
          chestBone.add(plate);

          const chestCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.075, 0)), coreMaterial);
          chestCore.scale.set(0.85, 1.35, 0.55);
          chestCore.position.set(0, 0.1, 0.16);
          chestBone.add(chestCore);

          const backRune = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.22, 0.04)), coreMaterial);
          backRune.position.set(0, 0.1, -0.16);
          chestBone.add(backRune);
        }

        const attachPauldron = (bone: THREE.Bone | null, side: -1 | 1) => {
          if (!bone) return;
          const pauldron = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.095, 0.135, 0.16, 6)),
            isExemplar ? trimMaterial : ironMaterial
          );
          pauldron.position.set(side * 0.08, 0.06, 0);
          pauldron.rotation.z = side * -0.45;
          pauldron.castShadow = castShadow;
          bone.add(pauldron);

          if (isExemplar) {
            const ridge = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.18, 5)), ironMaterial);
            ridge.position.set(side * 0.14, 0.14, 0);
            ridge.rotation.z = side * -0.52;
            bone.add(ridge);
          }
        };
        attachPauldron(shoulderL, -1);
        attachPauldron(shoulderR, 1);

        if (rightHandBone) {
          const sword = new THREE.Group();
          sword.position.set(-0.02, 0.075, 0.02);

          const bladeGroup = new THREE.Group();
          bladeGroup.rotation.set(Math.PI * 0.5, 0, -0.06);

          const hilt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.017, 0.02, 0.32, 7)), ironMaterial);
          hilt.position.y = -0.04;
          bladeGroup.add(hilt);

          const pommel = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.036, 0)), trimMaterial);
          pommel.position.y = -0.21;
          bladeGroup.add(pommel);

          const crossguard = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(isExemplar ? 0.34 : 0.28, 0.038, 0.048)),
            trimMaterial
          );
          crossguard.position.y = 0.11;
          bladeGroup.add(crossguard);

          const bladeLen = isExemplar ? 1.24 : 1.1;
          const blade = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(isExemplar ? 0.092 : 0.078, bladeLen, 0.024)),
            ironMaterial
          );
          blade.position.y = 0.13 + bladeLen * 0.5;
          blade.castShadow = castShadow;
          bladeGroup.add(blade);

          const tip = new THREE.Mesh(
            trackGeo(new THREE.ConeGeometry(isExemplar ? 0.065 : 0.055, 0.22, 4)),
            trimMaterial
          );
          tip.position.y = 0.13 + bladeLen + 0.11;
          tip.rotation.y = Math.PI * 0.25;
          bladeGroup.add(tip);

          const runeFuller = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.02, bladeLen * 0.8, 0.03)),
            coreMaterial
          );
          runeFuller.position.y = 0.13 + bladeLen * 0.48;
          bladeGroup.add(runeFuller);

          sword.add(bladeGroup);
          rightHandBone.add(sword);
          swordMount = sword;
        }
      }

      // === M9.2 DISTINCT VISUAL SILHOUETTES FOR NEW ARCHETYPES & BOSSES ===
      if (isBulwark) {
        // Large directional obsidian-gold tower shield on left forearm + heavy bastion pauldrons
        if (leftHandBone) {
          const shieldGroup = new THREE.Group();
          shieldGroup.position.set(0.06, 0.12, 0.24);
          const shieldSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 1.38, 0.1)), ironMaterial);
          shieldSlab.castShadow = castShadow;
          shieldGroup.add(shieldSlab);
          const shieldTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.82, 0.14, 0.13)), coreMaterial);
          shieldTrim.position.y = 0.42;
          shieldGroup.add(shieldTrim);
          const shieldSpine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 1.18, 0.14)), trimMaterial);
          shieldGroup.add(shieldSpine);
          leftHandBone.add(shieldGroup);
          offhandMount = shieldGroup;
        }
      } else if (isConduit) {
        // Tripartite floating crystalline prism crown & orbiting energy ring behind torso
        if (headBone) {
          const crown = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.22, 0)), coreMaterial);
          crown.scale.set(0.8, 1.7, 0.8);
          crown.position.set(0, 0.42, 0);
          headBone.add(crown);
        }
        if (chestBone) {
          const halo = new THREE.Group();
          halo.position.set(0, 0.2, -0.2);
          const torus = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.46, 0.032, 6, 18)), coreMaterial);
          halo.add(torus);
          chestBone.add(halo);
          shardHalo = halo;
        }
      } else if (isWhisper) {
        // Whispering resonance cowl & dual floating caster tuning prongs
        if (chestBone) {
          const halo = new THREE.Group();
          halo.position.set(0, 0.26, -0.16);
          for (const side of [-1, 1]) {
            const prong = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.05, 0.42, 4)), coreMaterial);
            prong.position.set(side * 0.32, 0.14, 0);
            prong.rotation.z = side * -0.25;
            halo.add(prong);
          }
          chestBone.add(halo);
          shardHalo = halo;
        }
      } else if (isRevenant) {
        // Horned crimson hunter mask & jagged back spine fins
        if (headBone) {
          for (const side of [-1, 1]) {
            const horn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.04, 0.26, 4)), coreMaterial);
            horn.position.set(side * 0.09, 0.26, 0.04);
            horn.rotation.z = side * -0.4;
            horn.rotation.x = 0.25;
            headBone.add(horn);
          }
        }
      } else if (isArchitect) {
        // Boss: Sovereign geometric halo + 4 orbiting obsidian-cyan obelisk pylons
        if (chestBone) {
          const halo = new THREE.Group();
          halo.position.set(0, 0.35, -0.22);
          const outer = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.76, 0.04, 8, 24)), coreMaterial);
          halo.add(outer);
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2;
            const obelisk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.56, 0.11)), ironMaterial);
            obelisk.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0);
            obelisk.rotation.z = a;
            halo.add(obelisk);
          }
          chestBone.add(halo);
          shardHalo = halo;
        }
      } else if (isDevourer) {
        // Boss: Apex rift-beast spiked shoulder mantle & massive twin crimson-obsidian claws
        if (chestBone) {
          for (let i = -2; i <= 2; i++) {
            const spike = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.09, 0.52, 4)), coreMaterial);
            spike.position.set(i * 0.16, 0.36 - Math.abs(i) * 0.04, -0.18);
            spike.rotation.x = -0.45;
            chestBone.add(spike);
          }
        }
        if (leftHandBone) {
          const clawGroup = new THREE.Group();
          const claw = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.12, 0.78, 4)), coreMaterial);
          claw.rotation.x = Math.PI * 0.5;
          claw.position.set(0, 0.08, 0.36);
          clawGroup.add(claw);
          leftHandBone.add(clawGroup);
          offhandMount = clawGroup;
        }
      }

      bodyPivot.add(skeletonContainer);

      mixer = new THREE.AnimationMixer(cloned);
      const clipByName = new Map<string, THREE.AnimationClip>();
      for (const c of ual.animations) {
        clipByName.set(c.name, c);
      }

      (Object.keys(SENTINEL_CLIP_MAP) as SentinelClipName[]).forEach((key) => {
        const spec = SENTINEL_CLIP_MAP[key];
        const src = clipByName.get(spec.sourceName) || clipByName.get('Idle_Loop');
        if (src && mixer) {
          actions[key] = mixer.clipAction(prepareInPlaceClip(src, key));
        }
      });

      applyClip(pendingClip.name, 0, pendingClip.speed, true);
      mixer.update(0.016);
      onReady?.();
    })
    .catch((err) => {
      if (disposed) return;
      console.error('Failed to initialize rigged Sentinel GLB:', err);
    });

  const triggerDirectionalHit = (frontBack: number, leftRight: number, heavy: boolean) => {
    const mag = heavy ? 0.34 : 0.2;
    recoilPitch = -frontBack * mag;
    recoilRoll = leftRight * mag * 0.9;
    hitReactOverrideTimer = heavy ? 0.22 : 0.15;
    hitReactHeavy = heavy;
  };

  const updateVisuals = (
    dt: number,
    elapsed: number,
    aiState: EnemyAIState,
    stateProgress: number,
    moveSpeed: number,
    marked: boolean,
    hitFlash: number,
    activeAnimStyle: AttackStepAnimStyle | null,
    trackingLockRatio = 0.56,
    isSprinting = false,
    fractureStacks = 0,
    conduitProtected = false
  ) => {
    // Restrained emissive hit flash so armor contours and carved stone shading stay legible mid-hit
    stoneMaterial.emissive.setRGB(hitFlash * 0.36, hitFlash * 0.34, hitFlash * 0.3);
    ironMaterial.emissive.setRGB(hitFlash * 0.28, hitFlash * 0.34, hitFlash * 0.42);
    if (urbanVisuals) {
      for (const m of urbanVisuals.flashMaterials) {
        if (!m.emissiveMap) {
          m.emissive.setRGB(hitFlash * 0.42, hitFlash * 0.36, hitFlash * 0.34);
        }
      }
      urbanVisuals.update(dt, elapsed, Math.min(1, moveSpeed / 5), aiState === 'attack' || aiState === 'telegraph');
    }

    const recoilDamp = Math.exp(-15 * dt);
    recoilPitch *= recoilDamp;
    recoilRoll *= recoilDamp;
    if (hitReactOverrideTimer > 0) {
      hitReactOverrideTimer = Math.max(0, hitReactOverrideTimer - dt);
    }

    // Spectral Mark fragmented geometric symbol & animated fractures
    markVisual.update(elapsed, marked && aiState !== 'dead');

    // Rift Scythe Fracture Mark chevron stacks (distinct teal diamonds)
    const showFracture = fractureStacks > 0 && aiState !== 'dead';
    fractureGroup.visible = showFracture;
    if (showFracture) {
      fractureGroup.rotation.y = elapsed * 1.8;
      fractureGroup.position.y = 2.28 * scale + Math.sin(elapsed * 4.2) * 0.07;
      for (let i = 0; i < 3; i++) {
        fracturePips[i].visible = i < fractureStacks;
        if (i < fractureStacks) {
          const offset = (i - (fractureStacks - 1) * 0.5) * 0.28;
          fracturePips[i].position.x = offset;
          fracturePips[i].rotation.y = elapsed * 3.0 + i;
        }
      }
    }

    // Conduit support aura or protected ally ring
    const showAura = aiState !== 'dead' && (isConduit || conduitProtected);
    conduitAuraRing.visible = showAura;
    if (showAura) {
      conduitAuraRing.rotation.z = elapsed * (isConduit ? 0.6 : 1.6);
      conduitAuraMat.opacity = isConduit
        ? 0.26 + Math.sin(elapsed * 3.2) * 0.08
        : 0.48 + Math.sin(elapsed * 5.0) * 0.14;
    }

    // Alert / Detection ground flare ring
    const isAlert = aiState === 'alert' || aiState === 'awakening';
    alertRing.visible = isAlert;
    if (isAlert) {
      const sc = 0.7 + stateProgress * 1.45;
      alertRing.scale.set(sc, sc, 1);
      alertRingMat.opacity = Math.max(0, (1 - stateProgress) * 0.78);
    }

    // Distinct ground telegraphs synced to each move's geometry and lock-in timing!
    const isTelegraph = aiState === 'telegraph';
    const locked = stateProgress >= trackingLockRatio;

    const showQuick =
      isTelegraph && (activeAnimStyle === 'quick' || activeAnimStyle === 'stalker_slash');
    const showSweep =
      isTelegraph &&
      (activeAnimStyle === 'cleave' ||
        activeAnimStyle === 'combo1' ||
        activeAnimStyle === 'combo2' ||
        activeAnimStyle === 'combo3' ||
        activeAnimStyle === 'stalker_combo1' ||
        activeAnimStyle === 'stalker_combo2');
    const showGap =
      isTelegraph && (activeAnimStyle === 'gap_closer' || activeAnimStyle === 'stalker_pounce');
    const showSlam = isTelegraph && activeAnimStyle === 'slam';
    const showJudgment = isTelegraph && activeAnimStyle === 'judgment';
    const showBoltBeam = isTelegraph && activeAnimStyle === 'void_bolt';
    const showPulseRing = isTelegraph && activeAnimStyle === 'void_pulse';
    const showCastGlyph = isTelegraph && activeAnimStyle === 'abyssal_sigil';

    quickFan.visible = showQuick;
    if (showQuick) {
      quickFanMat.color.setHex(activeAnimStyle === 'stalker_slash' ? 0xf97316 : 0xfef08a);
      const fill = 0.42 + stateProgress * 0.58;
      quickFan.scale.set(fill, fill, 1);
      quickFanMat.opacity = locked ? 0.65 : 0.32 + stateProgress * 0.26;
    }

    cleaveFan.visible = showSweep;
    cleaveEdge.visible = showSweep;
    if (showSweep) {
      const sweepColor =
        activeAnimStyle === 'combo3'
          ? 0xef4444
          : activeAnimStyle === 'combo2' ||
            activeAnimStyle === 'stalker_combo1' ||
            activeAnimStyle === 'stalker_combo2'
          ? 0xf97316
          : 0xf59e0b;
      cleaveFanMat.color.setHex(sweepColor);
      const scaleMul = isStalkerAnim ? 0.84 : 1.0;
      const fill = (0.34 + stateProgress * 0.66) * scaleMul;
      cleaveFan.scale.set(fill, fill, 1);
      cleaveEdge.scale.set(scaleMul, scaleMul, 1);
      cleaveFanMat.opacity = locked ? 0.56 : 0.28 + stateProgress * 0.24;
      cleaveEdgeMat.opacity = 0.45 + stateProgress * 0.5;
    }

    gapGroup.visible = showGap;
    if (showGap) {
      gapLaneMat.color.setHex(activeAnimStyle === 'stalker_pounce' ? 0xf97316 : 0xfbbf24);
      gapLaneMat.opacity = locked ? 0.6 : 0.24 + stateProgress * 0.26;
      gapArrowMat.opacity = 0.5 + stateProgress * 0.48;
      gapChevron.position.z = -gapLaneLen * (0.4 + stateProgress * 0.6) - 0.25;
    }

    slamGroup.visible = showSlam;
    if (showSlam) {
      const ringScale = 0.45 + stateProgress * 0.55;
      slamImpactRing.scale.set(ringScale, ringScale, 1);
      slamLaneMat.opacity = locked ? 0.54 : 0.24 + stateProgress * 0.22;
      slamRingMat.opacity = locked ? 0.74 : 0.34 + stateProgress * 0.35;
    }

    judgmentGroup.visible = showJudgment;
    if (showJudgment) {
      const pulse = 0.7 + Math.sin(elapsed * 22) * 0.14;
      judgmentOuterMat.opacity = (locked ? 0.48 : 0.22 + stateProgress * 0.22) * pulse;
      judgmentSafeMat.opacity = 0.55 + stateProgress * 0.4;
      slamRingMat.opacity = 0.62 + stateProgress * 0.35;
    }

    acolyteBeamGroup.visible = showBoltBeam;
    if (showBoltBeam) {
      acolyteBeamMat.opacity = locked ? 0.58 : 0.22 + stateProgress * 0.26;
    }

    acolytePulseRing.visible = showPulseRing;
    if (showPulseRing) {
      const pSc = 0.32 + stateProgress * 0.68;
      acolytePulseRing.scale.set(pSc, pSc, 1);
      acolytePulseMat.opacity = 0.34 + stateProgress * 0.46;
    }

    acolyteCastGlyph.visible = showCastGlyph;
    if (showCastGlyph) {
      acolyteCastGlyph.rotation.z = elapsed * 3.4;
      const gSc = 0.8 + stateProgress * 0.45;
      acolyteCastGlyph.scale.set(gSc, gSc, 1);
      acolyteCastGlyphMat.opacity = 0.45 + stateProgress * 0.48;
    }

    // Runic core intensity telegraph cue
    if (isTelegraph) {
      coreMaterial.emissiveIntensity =
        (activeAnimStyle === 'judgment' || activeAnimStyle === 'abyssal_sigil' ? 3.5 : 2.6) +
        stateProgress * 4.0;
    } else if (aiState === 'recover') {
      coreMaterial.emissiveIntensity = 0.55;
    } else if (aiState === 'dead') {
      coreMaterial.emissiveIntensity = 0.08;
    } else {
      coreMaterial.emissiveIntensity =
        (isBossAnim ? 2.35 : isAcolyteAnim || isWarden ? 2.25 : 1.85) + Math.sin(elapsed * 3.5) * 0.32;
    }

    // Drive skeletal AnimationMixer state cleanly per archetype
    if (aiState === 'dead') {
      applyClip('Death', 0.08, 1.0);
      contactShadowMat.opacity = Math.max(0, 0.54 * (1 - stateProgress));
      if (stateProgress > 0.65) {
        const sink = (stateProgress - 0.65) / 0.35;
        bodyPivot.position.y = -sink * 0.35;
      }
    } else {
      // Subtle airborne arc on Ash Stalker / Hollow pounce!
      const pounceHop =
        isStalkerAnim && aiState === 'attack' && activeAnimStyle === 'stalker_pounce'
          ? Math.sin(Math.min(1, stateProgress) * Math.PI) * 0.72
          : 0;
      bodyPivot.position.y = pounceHop;
      bodyPivot.rotation.x = recoilPitch;
      bodyPivot.rotation.z = recoilRoll;

      if (aiState === 'stagger') {
        applyClip('Stagger', 0.05, 1.0);
      } else if (aiState === 'reposition') {
        applyClip('Reposition', 0.04, isStalkerAnim ? 1.15 : 1.0);
      } else if (aiState === 'alert' || aiState === 'awakening') {
        applyClip(isAcolyteAnim ? 'TelegraphVoidBolt' : isStalkerAnim ? 'StalkerIdle' : 'Alert', 0.07, 1.0);
      } else if (aiState === 'telegraph') {
        switch (activeAnimStyle) {
          case 'quick':
            applyClip('TelegraphQuick', 0.06, 1.0);
            break;
          case 'combo1':
            applyClip('TelegraphCombo1', 0.06, 1.0);
            break;
          case 'combo2':
            applyClip('TelegraphCombo2', 0.06, 1.0);
            break;
          case 'combo3':
            applyClip('TelegraphCombo3', 0.08, 1.0);
            break;
          case 'gap_closer':
            applyClip('TelegraphGapCloser', 0.08, 1.0);
            break;
          case 'slam':
            applyClip('TelegraphSlam', 0.08, 1.0);
            break;
          case 'judgment':
            applyClip('TelegraphJudgment', 0.09, 1.0);
            break;
          case 'stalker_slash':
            applyClip('TelegraphStalkerSlash', 0.05, 1.0);
            break;
          case 'stalker_combo1':
            applyClip('TelegraphStalkerCombo1', 0.05, 1.0);
            break;
          case 'stalker_combo2':
            applyClip('TelegraphStalkerCombo2', 0.05, 1.0);
            break;
          case 'stalker_pounce':
            applyClip('TelegraphStalkerPounce', 0.07, 1.0);
            break;
          case 'void_bolt':
            applyClip('TelegraphVoidBolt', 0.08, 1.0);
            break;
          case 'abyssal_sigil':
            applyClip('TelegraphAbyssalSigil', 0.08, 1.0);
            break;
          case 'void_pulse':
            applyClip('TelegraphVoidPulse', 0.06, 1.0);
            break;
          default:
            applyClip('TelegraphCleave', 0.08, 1.0);
            break;
        }
      } else if (aiState === 'attack') {
        switch (activeAnimStyle) {
          case 'quick':
            applyClip('AttackQuick', 0.03, 1.0);
            break;
          case 'combo1':
            applyClip('AttackCombo1', 0.03, 1.0);
            break;
          case 'combo2':
            applyClip('AttackCombo2', 0.04, 1.0);
            break;
          case 'combo3':
            applyClip('AttackCombo3', 0.04, 1.0);
            break;
          case 'gap_closer':
            applyClip('AttackGapCloser', 0.04, 1.0);
            break;
          case 'slam':
            applyClip('AttackSlam', 0.04, 1.0);
            break;
          case 'judgment':
            applyClip('AttackJudgment', 0.04, 1.0);
            break;
          case 'stalker_slash':
            applyClip('AttackStalkerSlash', 0.03, 1.0);
            break;
          case 'stalker_combo1':
            applyClip('AttackStalkerCombo1', 0.03, 1.0);
            break;
          case 'stalker_combo2':
            applyClip('AttackStalkerCombo2', 0.03, 1.0);
            break;
          case 'stalker_pounce':
            applyClip('AttackStalkerPounce', 0.04, 1.0);
            break;
          case 'void_bolt':
            applyClip('AttackVoidBolt', 0.04, 1.0);
            break;
          case 'abyssal_sigil':
            applyClip('AttackAbyssalSigil', 0.04, 1.0);
            break;
          case 'void_pulse':
            applyClip('AttackVoidPulse', 0.04, 1.0);
            break;
          default:
            applyClip('AttackCleave', 0.04, 1.0);
            break;
        }
      } else if (aiState === 'recover') {
        applyClip(isAcolyteAnim ? 'AcolyteIdle' : 'Recover', 0.11, 1.0);
      } else if (hitReactOverrideTimer > 0) {
        applyClip(hitReactHeavy ? 'HitReactHeavy' : 'HitReactLight', 0.04, 1.0);
      } else if (aiState === 'patrol') {
        applyClip(isAcolyteAnim ? 'AcolyteWalk' : 'Patrol', 0.16, Math.max(0.8, moveSpeed / 1.9));
      } else if (aiState === 'pursue' && moveSpeed > 0.6) {
        if (isAcolyteAnim) {
          applyClip('AcolyteWalk', 0.12, Math.max(0.95, moveSpeed / 3.4));
        } else if (isSprinting) {
          applyClip('SprintPursue', 0.1, Math.max(0.9, moveSpeed / 6.8));
        } else {
          applyClip('Pursue', 0.1, Math.max(0.9, moveSpeed / 5.2));
        }
      } else if (aiState === 'strafe' && moveSpeed > 0.4) {
        if (isStalkerAnim) {
          applyClip('StalkerStrafe', 0.1, Math.max(0.95, moveSpeed / 4.2));
        } else if (isAcolyteAnim) {
          applyClip('AcolyteWalk', 0.12, Math.max(0.9, moveSpeed / 3.0));
        } else {
          applyClip('Strafe', 0.12, Math.max(0.9, moveSpeed / 3.1));
        }
      } else {
        applyClip(isStalkerAnim ? 'StalkerIdle' : isAcolyteAnim ? 'AcolyteIdle' : 'Idle', 0.14, 1.0);
      }
    }

    // Per-move weapon / focus orientation cues
    if (swordMount) {
      let targetPitch = 0;
      let targetRoll = 0;
      if (aiState === 'telegraph') {
        if (activeAnimStyle === 'slam' || activeAnimStyle === 'combo3') targetPitch = -0.95;
        else if (activeAnimStyle === 'gap_closer' || activeAnimStyle === 'stalker_pounce') targetPitch = -0.38;
        else if (activeAnimStyle === 'judgment') targetPitch = 1.25;
        else if (activeAnimStyle === 'combo2' || activeAnimStyle === 'stalker_combo2') {
          targetPitch = 0.25;
          targetRoll = -0.65;
        } else if (activeAnimStyle === 'quick' || activeAnimStyle === 'stalker_slash') {
          targetPitch = -0.25;
        } else if (activeAnimStyle === 'void_bolt' || activeAnimStyle === 'abyssal_sigil') {
          targetPitch = -0.55;
        } else targetPitch = 0.48;
      } else if (
        aiState === 'attack' &&
        (activeAnimStyle === 'gap_closer' || activeAnimStyle === 'stalker_pounce')
      ) {
        targetPitch = -0.62;
      } else if (aiState === 'recover') {
        targetPitch = 0.58;
      }
      const damp = 1 - Math.exp(-16 * dt);
      swordMount.rotation.x = THREE.MathUtils.lerp(swordMount.rotation.x, targetPitch, damp);
      swordMount.rotation.z = THREE.MathUtils.lerp(swordMount.rotation.z, targetRoll, damp);
    }

    if (offhandMount) {
      if (isAcolyteAnim || isFracturedBoss) {
        offhandMount.rotation.y = elapsed * 2.8;
        offhandMount.rotation.x = elapsed * 1.9;
      } else if (isStalkerAnim) {
        const tgt = aiState === 'telegraph' ? 0.55 : aiState === 'attack' ? -0.45 : 0;
        offhandMount.rotation.x = THREE.MathUtils.lerp(offhandMount.rotation.x, tgt, 1 - Math.exp(-16 * dt));
      }
    }

    if (focusOrb) {
      focusOrb.rotation.y = elapsed * (isTelegraph ? 6.5 : 2.2);
      focusOrb.rotation.x = Math.sin(elapsed * 2.5) * 0.45;
    }

    if (shardHalo) {
      shardHalo.rotation.z = elapsed * (isTelegraph ? 2.4 : 0.85);
      shardHalo.position.y = 0.18 + Math.sin(elapsed * 2.6) * 0.04;
    }

    if (mixer) {
      mixer.update(dt);
    }
  };

  return {
    root,
    bodyPivot,
    variant,
    playClip: applyClip,
    triggerDirectionalHit,
    updateVisuals,
    dispose: () => {
      disposed = true;
      if (mixer) {
        mixer.stopAllAction();
        mixer = null;
      }
      markVisual.dispose();
      urbanVisuals?.dispose();
      urbanVisuals = null;
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
}
