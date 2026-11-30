import * as THREE from 'three';

/**
 * Target world height (meters) for the custom Tripo/Mixamo protagonist GLB.
 * hero_character.glb spans y = [0.000, 0.979], so scale ~1.88 produces a
 * heroic 1.84m protagonist with soles mathematically grounded at y = 0.000.
 */
export const HERO_MODEL_HEIGHT_SCALE = 1.88;

export interface RetargetBoneMapping {
  srcName: string;
  dstName: string;
  srcChildHint?: string;
  dstChildHint?: string;
  alignLimbDirection?: boolean;
  isHips?: boolean;
}

/**
 * Topologically ordered mapping from UAL Rigify (`DEF-*`) to Mixamo (`mixamorig:*`).
 * Parent bones always precede child bones so a single pass updates world matrices cleanly.
 */
export const UAL_TO_MIXAMO_BONE_MAP: readonly RetargetBoneMapping[] = [
  { srcName: 'DEF-hips', dstName: 'mixamorig:Hips', isHips: true },
  { srcName: 'DEF-spine.001', dstName: 'mixamorig:Spine' },
  { srcName: 'DEF-spine.002', dstName: 'mixamorig:Spine1' },
  { srcName: 'DEF-spine.003', dstName: 'mixamorig:Spine2' },
  { srcName: 'DEF-neck', dstName: 'mixamorig:Neck' },
  { srcName: 'DEF-head', dstName: 'mixamorig:Head' },

  { srcName: 'DEF-shoulder.L', dstName: 'mixamorig:LeftShoulder' },
  {
    srcName: 'DEF-upper_arm.L',
    dstName: 'mixamorig:LeftArm',
    srcChildHint: 'DEF-forearm.L',
    dstChildHint: 'mixamorig:LeftForeArm',
    alignLimbDirection: true,
  },
  {
    srcName: 'DEF-forearm.L',
    dstName: 'mixamorig:LeftForeArm',
    srcChildHint: 'DEF-hand.L',
    dstChildHint: 'mixamorig:LeftHand',
    alignLimbDirection: true,
  },
  {
    srcName: 'DEF-hand.L',
    dstName: 'mixamorig:LeftHand',
    srcChildHint: 'DEF-f_middle.01.L',
    dstChildHint: 'mixamorig:LeftHandMiddle1',
    alignLimbDirection: true,
  },

  { srcName: 'DEF-shoulder.R', dstName: 'mixamorig:RightShoulder' },
  {
    srcName: 'DEF-upper_arm.R',
    dstName: 'mixamorig:RightArm',
    srcChildHint: 'DEF-forearm.R',
    dstChildHint: 'mixamorig:RightForeArm',
    alignLimbDirection: true,
  },
  {
    srcName: 'DEF-forearm.R',
    dstName: 'mixamorig:RightForeArm',
    srcChildHint: 'DEF-hand.R',
    dstChildHint: 'mixamorig:RightHand',
    alignLimbDirection: true,
  },
  {
    srcName: 'DEF-hand.R',
    dstName: 'mixamorig:RightHand',
    srcChildHint: 'DEF-f_middle.01.R',
    dstChildHint: 'mixamorig:RightHandMiddle1',
    alignLimbDirection: true,
  },

  {
    srcName: 'DEF-thigh.L',
    dstName: 'mixamorig:LeftUpLeg',
    srcChildHint: 'DEF-shin.L',
    dstChildHint: 'mixamorig:LeftLeg',
    alignLimbDirection: true,
  },
  {
    srcName: 'DEF-shin.L',
    dstName: 'mixamorig:LeftLeg',
    srcChildHint: 'DEF-foot.L',
    dstChildHint: 'mixamorig:LeftFoot',
    alignLimbDirection: true,
  },
  {
    srcName: 'DEF-foot.L',
    dstName: 'mixamorig:LeftFoot',
    srcChildHint: 'DEF-toe.L',
    dstChildHint: 'mixamorig:LeftToeBase',
    alignLimbDirection: true,
  },
  { srcName: 'DEF-toe.L', dstName: 'mixamorig:LeftToeBase' },

  {
    srcName: 'DEF-thigh.R',
    dstName: 'mixamorig:RightUpLeg',
    srcChildHint: 'DEF-shin.R',
    dstChildHint: 'mixamorig:RightLeg',
    alignLimbDirection: true,
  },
  {
    srcName: 'DEF-shin.R',
    dstName: 'mixamorig:RightLeg',
    srcChildHint: 'DEF-foot.R',
    dstChildHint: 'mixamorig:RightFoot',
    alignLimbDirection: true,
  },
  {
    srcName: 'DEF-foot.R',
    dstName: 'mixamorig:RightFoot',
    srcChildHint: 'DEF-toe.R',
    dstChildHint: 'mixamorig:RightToeBase',
    alignLimbDirection: true,
  },
  { srcName: 'DEF-toe.R', dstName: 'mixamorig:RightToeBase' },
];

interface ResolvedBonePair {
  srcBone: THREE.Object3D;
  dstBone: THREE.Object3D;
  /**
   * Precomputed constant world-space rest-pose transfer matrix:
   * M = (Q_srcRestWorld)^-1 * Q_poseAlign * Q_dstRestWorld
   * So at runtime: Q_dstWorld(t) = Q_srcWorld(t) * M
   */
  restOffsetQuat: THREE.Quaternion;
  isHips: boolean;
}

export interface MixamoRetargeterInstance {
  heroGroup: THREE.Group;
  rightHandBone: THREE.Bone | null;
  leftHandBone: THREE.Bone | null;
  rightWeaponSocket: THREE.Group | null;
  leftWeaponSocket: THREE.Group | null;
  flashMaterials: THREE.MeshStandardMaterial[];
  mappedBoneCount: number;
  update: () => void;
  dispose: () => void;
}

/**
 * Pure math helper: computes the constant rest-pose transfer quaternion `M`
 * that maps animated world orientations of `src` to `dst`, automatically
 * correcting for T-pose vs A-pose limb differences when rest direction vectors
 * are supplied.
 */
export function computeRetargetRestOffset(
  srcRestWorldQuat: THREE.Quaternion,
  dstRestWorldQuat: THREE.Quaternion,
  srcRestDir?: THREE.Vector3 | null,
  dstRestDir?: THREE.Vector3 | null
): THREE.Quaternion {
  const poseAlign = new THREE.Quaternion();
  if (
    srcRestDir &&
    dstRestDir &&
    srcRestDir.lengthSq() > 1e-6 &&
    dstRestDir.lengthSq() > 1e-6
  ) {
    const uSrc = srcRestDir.clone().normalize();
    const uDst = dstRestDir.clone().normalize();
    poseAlign.setFromUnitVectors(uDst, uSrc);
  }
  return srcRestWorldQuat
    .clone()
    .invert()
    .multiply(poseAlign)
    .multiply(dstRestWorldQuat);
}

/**
 * Pure math helper: computes the local quaternion for a destination bone given
 * the source bone's current world quaternion, its precomputed `restOffsetQuat`,
 * and the destination bone's parent world quaternion.
 */
export function computeRetargetedLocalQuat(
  srcWorldQuat: THREE.Quaternion,
  restOffsetQuat: THREE.Quaternion,
  dstParentWorldQuat: THREE.Quaternion,
  out: THREE.Quaternion
): THREE.Quaternion {
  // Q_dstWorld = Q_srcWorld * M
  // Q_dstLocal = (Q_dstParentWorld)^-1 * Q_dstWorld
  return out
    .copy(dstParentWorldQuat)
    .invert()
    .multiply(srcWorldQuat)
    .multiply(restOffsetQuat)
    .normalize();
}

export function normalizeRetargetBoneName(name: string): string {
  return name.toLowerCase().replace(/^mixamorig:?/, '').replace(/[.:]/g, '');
}

function findNodeExactOrNormalized(
  root: THREE.Object3D,
  name: string
): THREE.Object3D | null {
  const direct = root.getObjectByName(name);
  if (direct) return direct;
  const cleanTarget = normalizeRetargetBoneName(name);
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (found) return;
    if (normalizeRetargetBoneName(obj.name) === cleanTarget) {
      found = obj;
    }
  });
  return found;
}

export function applyNaturalWeaponGripFingers(heroRoot: THREE.Object3D): void {
  const fingerCurl = new THREE.Quaternion();
  const curlEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  heroRoot.traverse((obj) => {
    if (!(obj as THREE.Bone).isBone) return;
    const n = obj.name;
    if (!n.includes('Hand')) return;
    const isLeft = n.includes('LeftHand');
    const isRight = n.includes('RightHand');
    if (!isLeft && !isRight) return;

    // On hero_character.glb Mixamo rig, RightHand fingers have +Z inward (palm) while
    // LeftHand fingers have +Z outward (back of hand), so X curl must be mirrored by hand.
    const curlSign = isLeft ? -1 : 1;

    if (n.includes('Thumb1')) {
      curlEuler.set(0.32 * curlSign, 0.22 * curlSign, 0.28 * curlSign);
      fingerCurl.setFromEuler(curlEuler);
      obj.quaternion.multiply(fingerCurl);
    } else if (n.includes('Thumb2') || n.includes('Thumb3')) {
      curlEuler.set(0.36 * curlSign, 0, 0.14 * curlSign);
      fingerCurl.setFromEuler(curlEuler);
      obj.quaternion.multiply(fingerCurl);
    } else if (
      n.includes('Index1') ||
      n.includes('Middle1') ||
      n.includes('Ring1') ||
      n.includes('Pinky1')
    ) {
      curlEuler.set(0.58 * curlSign, 0, 0);
      fingerCurl.setFromEuler(curlEuler);
      obj.quaternion.multiply(fingerCurl);
    } else if (
      n.includes('Index2') ||
      n.includes('Middle2') ||
      n.includes('Ring2') ||
      n.includes('Pinky2')
    ) {
      curlEuler.set(0.76 * curlSign, 0, 0);
      fingerCurl.setFromEuler(curlEuler);
      obj.quaternion.multiply(fingerCurl);
    } else if (
      n.includes('Index3') ||
      n.includes('Middle3') ||
      n.includes('Ring3') ||
      n.includes('Pinky3')
    ) {
      curlEuler.set(0.48 * curlSign, 0, 0);
      fingerCurl.setFromEuler(curlEuler);
      obj.quaternion.multiply(fingerCurl);
    }
  });
}

/**
 * Calibrates Tripo/Mixamo baked PBR materials into a rich matte stylized streetwear
 * finish so cloth, hair, skin, and sneakers don't look glossy or plastic under bright
 * urban arena lights and IBL environment reflections.
 */
export function applyMatteStylizedHeroMaterial(mat: THREE.MeshStandardMaterial): void {
  if (mat.map) {
    mat.map.colorSpace = THREE.SRGBColorSpace;
  }
  // Remove Tripo's glossy/metallic specular texture channels so fabric & skin stay matte
  mat.roughnessMap = null;
  mat.metalnessMap = null;
  mat.roughness = 0.92;
  mat.metalness = 0.04;
  mat.envMapIntensity = 0.25;
  if (mat.normalMap && mat.normalScale) {
    mat.normalScale.set(0.65, 0.65);
  }
  mat.needsUpdate = true;
}

/**
 * Builds a live zero-GC World-Space Quaternion Retargeter that drives the
 * custom Mixamo-rigged protagonist GLB directly from the UAL skeletal animation
 * clips & procedural weapon choreography overlays.
 */
export function createMixamoHeroRetargeter(
  commonContainer: THREE.Object3D,
  srcUalRoot: THREE.Object3D,
  clonedHeroScene: THREE.Object3D,
  castShadow: boolean,
  heroScale = HERO_MODEL_HEIGHT_SCALE
): MixamoRetargeterInstance {
  const heroGroup = new THREE.Group();
  heroGroup.name = 'CustomGlbProtagonist';
  heroGroup.scale.setScalar(heroScale);
  heroGroup.add(clonedHeroScene);
  commonContainer.add(heroGroup);

  // Measure actual mesh rest bounds so soles sit mathematically flush at y = 0.000
  commonContainer.updateMatrixWorld(true);
  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const clonedMaterials: THREE.Material[] = [];

  clonedHeroScene.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.userData.sharedGlb = true;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;

      const matList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = matList.map((rawMat) => {
        if (!rawMat) return rawMat;
        const mat = rawMat.clone();
        clonedMaterials.push(mat);
        if (mat instanceof THREE.MeshStandardMaterial) {
          applyMatteStylizedHeroMaterial(mat);
          flashMaterials.push(mat);
        }
        return mat;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    }
  });

  // Compute exact rest-pose transforms in common container-local space (before any animation plays)
  srcUalRoot.updateMatrixWorld(true);
  heroGroup.updateMatrixWorld(true);

  const srcWorldPos = new THREE.Vector3();
  const srcChildPos = new THREE.Vector3();
  const dstWorldPos = new THREE.Vector3();
  const dstChildPos = new THREE.Vector3();
  const srcRestQuat = new THREE.Quaternion();
  const dstRestQuat = new THREE.Quaternion();

  const pairs: ResolvedBonePair[] = [];
  let hipsPair: ResolvedBonePair | null = null;
  let rightHandPair: ResolvedBonePair | null = null;
  let leftHandPair: ResolvedBonePair | null = null;

  for (const mapping of UAL_TO_MIXAMO_BONE_MAP) {
    const srcBone = findNodeExactOrNormalized(srcUalRoot, mapping.srcName);
    const dstBone = findNodeExactOrNormalized(clonedHeroScene, mapping.dstName);
    if (!srcBone || !dstBone) continue;

    srcBone.getWorldQuaternion(srcRestQuat);
    dstBone.getWorldQuaternion(dstRestQuat);

    let srcDir: THREE.Vector3 | null = null;
    let dstDir: THREE.Vector3 | null = null;
    if (mapping.alignLimbDirection && mapping.srcChildHint && mapping.dstChildHint) {
      const srcChild = findNodeExactOrNormalized(srcUalRoot, mapping.srcChildHint);
      const dstChild = findNodeExactOrNormalized(clonedHeroScene, mapping.dstChildHint);
      if (srcChild && dstChild) {
        srcBone.getWorldPosition(srcWorldPos);
        srcChild.getWorldPosition(srcChildPos);
        dstBone.getWorldPosition(dstWorldPos);
        dstChild.getWorldPosition(dstChildPos);
        srcDir = srcChildPos.clone().sub(srcWorldPos);
        dstDir = dstChildPos.clone().sub(dstWorldPos);
      }
    }

    const restOffsetQuat = computeRetargetRestOffset(
      srcRestQuat,
      dstRestQuat,
      srcDir,
      dstDir
    );

    const pair: ResolvedBonePair = {
      srcBone,
      dstBone,
      restOffsetQuat,
      isHips: Boolean(mapping.isHips),
    };
    pairs.push(pair);

    if (mapping.isHips) hipsPair = pair;
    if (mapping.dstName === 'mixamorig:RightHand') rightHandPair = pair;
    if (mapping.dstName === 'mixamorig:LeftHand') leftHandPair = pair;
  }

  // Capture rest hips position in common container-local space so player world movement & yaw never drift hips!
  const refFrame = srcUalRoot.parent ?? srcUalRoot;
  refFrame.updateMatrixWorld(true);
  const srcHipsRestFramePos = new THREE.Vector3();
  const dstHipsRestLocalPos = new THREE.Vector3();
  const dstHipsParentInFrameQuatInv = new THREE.Quaternion();
  let hipsHeightRatio = 1.0;

  if (hipsPair) {
    hipsPair.srcBone.getWorldPosition(srcHipsRestFramePos);
    refFrame.worldToLocal(srcHipsRestFramePos);

    const dstHipsRestFramePos = new THREE.Vector3();
    hipsPair.dstBone.getWorldPosition(dstHipsRestFramePos);
    refFrame.worldToLocal(dstHipsRestFramePos);

    dstHipsRestLocalPos.copy(hipsPair.dstBone.position);

    if (hipsPair.dstBone.parent) {
      const refQ = new THREE.Quaternion();
      const parentQ = new THREE.Quaternion();
      refFrame.getWorldQuaternion(refQ);
      hipsPair.dstBone.parent.getWorldQuaternion(parentQ);
      // parentInRefQ = refQ^-1 * parentQ -> inverse is parentQ^-1 * refQ
      dstHipsParentInFrameQuatInv.copy(parentQ).invert().multiply(refQ);
    }
    if (srcHipsRestFramePos.y > 0.1 && dstHipsRestFramePos.y > 0.1) {
      hipsHeightRatio = dstHipsRestFramePos.y / srcHipsRestFramePos.y;
    }
  }

  // Curl fingers naturally around weapon hilts once in rest pose
  applyNaturalWeaponGripFingers(clonedHeroScene);

  // Create basis-aligned, inverse-scaled weapon sockets inside actual Mixamo hands
  // so all 7 weapons match UAL DEF-hand.R / DEF-hand.L local axes identically!
  const invHeroScale = 1 / heroScale;
  let rightWeaponSocket: THREE.Group | null = null;
  let leftWeaponSocket: THREE.Group | null = null;

  if (rightHandPair) {
    rightWeaponSocket = new THREE.Group();
    rightWeaponSocket.name = 'MixamoRightWeaponSocket';
    rightWeaponSocket.scale.setScalar(invHeroScale);
    rightWeaponSocket.quaternion.copy(rightHandPair.restOffsetQuat).invert();
    rightHandPair.dstBone.add(rightWeaponSocket);
  }
  if (leftHandPair) {
    leftWeaponSocket = new THREE.Group();
    leftWeaponSocket.name = 'MixamoLeftWeaponSocket';
    leftWeaponSocket.scale.setScalar(invHeroScale);
    leftWeaponSocket.quaternion.copy(leftHandPair.restOffsetQuat).invert();
    leftHandPair.dstBone.add(leftWeaponSocket);
  }

  // Pre-allocated zero-GC scratch math objects for per-frame update()
  const _srcQ = new THREE.Quaternion();
  const _dstParentQ = new THREE.Quaternion();
  const _srcHipsNow = new THREE.Vector3();
  const _hipsDeltaFrame = new THREE.Vector3();

  const update = () => {
    const activeFrame = srcUalRoot.parent ?? srcUalRoot;
    activeFrame.updateMatrixWorld(true);

    // 1. Transfer hips vertical bounce / crouch / roll / death-fall displacement in container-local space
    if (hipsPair && hipsPair.dstBone.parent) {
      hipsPair.srcBone.getWorldPosition(_srcHipsNow);
      activeFrame.worldToLocal(_srcHipsNow);
      _hipsDeltaFrame
        .copy(_srcHipsNow)
        .sub(srcHipsRestFramePos)
        .multiplyScalar(hipsHeightRatio);

      // Convert container-local hips delta into hips parent's local coordinate space
      // (accounts for heroScale AND Mixamo node_0 -90 deg Y rotation!)
      _hipsDeltaFrame.applyQuaternion(dstHipsParentInFrameQuatInv).multiplyScalar(invHeroScale);

      hipsPair.dstBone.position.copy(dstHipsRestLocalPos).add(_hipsDeltaFrame);
    }

    // 2. Transfer world-space bone orientations topologically (parent before child)
    for (let i = 0; i < pairs.length; i++) {
      const pair = pairs[i];
      pair.srcBone.getWorldQuaternion(_srcQ);
      if (pair.dstBone.parent) {
        pair.dstBone.parent.getWorldQuaternion(_dstParentQ);
      } else {
        _dstParentQ.identity();
      }
      computeRetargetedLocalQuat(_srcQ, pair.restOffsetQuat, _dstParentQ, pair.dstBone.quaternion);
      pair.dstBone.updateMatrixWorld(false);
    }
  };

  return {
    heroGroup,
    rightHandBone: (rightHandPair?.dstBone as THREE.Bone) ?? null,
    leftHandBone: (leftHandPair?.dstBone as THREE.Bone) ?? null,
    rightWeaponSocket,
    leftWeaponSocket,
    flashMaterials,
    mappedBoneCount: pairs.length,
    update,
    dispose: () => {
      for (const m of clonedMaterials) {
        m.dispose();
      }
    },
  };
}
