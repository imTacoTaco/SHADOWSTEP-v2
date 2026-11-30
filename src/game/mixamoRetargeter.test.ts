import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  applyMatteStylizedHeroMaterial,
  applyNaturalWeaponGripFingers,
  computeRetargetRestOffset,
  computeRetargetedLocalQuat,
  createMixamoHeroRetargeter,
  HERO_MODEL_HEIGHT_SCALE,
  UAL_TO_MIXAMO_BONE_MAP,
} from './mixamoRetargeter';
import { buildPhaseBladeVisual, buildVoidBowVisual } from './referenceWeapons';

test('computeRetargetRestOffset lifts A-pose arm into T-pose so Idle arm-down returns target near rest', () => {
  // Source arm rest is pure T-pose along +X
  const srcRestQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2));
  const srcRestDir = new THREE.Vector3(1, 0, 0);

  // Target arm rest is A-pose ~69 deg below horizontal (matching hero_character.glb)
  const dstRestDir = new THREE.Vector3(0.358, -0.933, 0).normalize();
  const dstRestQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, -0.4, 0.3));

  const restOffset = computeRetargetRestOffset(srcRestQuat, dstRestQuat, srcRestDir, dstRestDir);

  // Simulate Idle animation rotating source arm from +X down to dstRestDir
  const idleDelta = new THREE.Quaternion().setFromUnitVectors(srcRestDir, dstRestDir);
  const srcIdleWorldQuat = idleDelta.clone().multiply(srcRestQuat);

  // Retargeted target world quat should match target's natural A-pose rest quat!
  const dstWorldQuat = srcIdleWorldQuat.clone().multiply(restOffset);
  const dot = Math.abs(dstWorldQuat.dot(dstRestQuat));
  assert.ok(dot > 0.999, `Expected target arm to rest cleanly near A-pose, got dot=${dot}`);
});

test('retargeter aligns Mixamo weapon sockets and stays drift-free under arbitrary player world movement & yaw', () => {
  const playerRoot = new THREE.Group();
  const container = new THREE.Group();
  container.rotation.y = Math.PI;
  playerRoot.add(container);

  const srcRoot = new THREE.Group();
  const srcHips = new THREE.Bone();
  srcHips.name = 'DEF-hips';
  srcHips.position.set(0, 0.92, 0);
  const srcUpperArmR = new THREE.Bone();
  srcUpperArmR.name = 'DEF-upper_arm.R';
  srcUpperArmR.position.set(-0.2, 0.5, 0);
  const srcForearmR = new THREE.Bone();
  srcForearmR.name = 'DEF-forearm.R';
  srcForearmR.position.set(-0.27, 0, 0);
  const srcHandR = new THREE.Bone();
  srcHandR.name = 'DEF-hand.R';
  srcHandR.position.set(-0.27, 0, 0);
  const srcMidR = new THREE.Bone();
  srcMidR.name = 'DEF-f_middle.01.R';
  srcMidR.position.set(-0.12, 0, 0);
  srcHandR.add(srcMidR);
  srcForearmR.add(srcHandR);
  srcUpperArmR.add(srcForearmR);
  srcHips.add(srcUpperArmR);
  srcRoot.add(srcHips);
  container.add(srcRoot);

  // Target Mixamo scene with -90 deg Y root & A-pose arm
  const dstRoot = new THREE.Group();
  const node0 = new THREE.Group();
  node0.rotation.y = -Math.PI / 2;
  const dstHips = new THREE.Bone();
  dstHips.name = 'mixamorig:Hips';
  dstHips.position.set(0, 0.53, 0);
  const dstArmR = new THREE.Bone();
  dstArmR.name = 'mixamorig:RightArm';
  dstArmR.position.set(0, 0.27, 0.09);
  dstArmR.rotation.set(0.3, 0.2, -1.1);
  const dstForearmR = new THREE.Bone();
  dstForearmR.name = 'mixamorig:RightForeArm';
  dstForearmR.position.set(0, 0.15, 0);
  const dstHandR = new THREE.Bone();
  dstHandR.name = 'mixamorig:RightHand';
  dstHandR.position.set(0, 0.13, 0);
  const dstMidR = new THREE.Bone();
  dstMidR.name = 'mixamorig:RightHandMiddle1';
  dstMidR.position.set(0, 0.06, 0);
  dstHandR.add(dstMidR);
  dstForearmR.add(dstHandR);
  dstArmR.add(dstForearmR);
  dstHips.add(dstArmR);
  node0.add(dstHips);
  dstRoot.add(node0);

  const retargeter = createMixamoHeroRetargeter(
    container,
    srcRoot,
    dstRoot,
    false,
    HERO_MODEL_HEIGHT_SCALE
  );

  assert.ok(retargeter.mappedBoneCount >= 4);
  assert.ok(retargeter.rightWeaponSocket);

  // Move and rotate the entire player root across the arena (must NEVER drift hips!)
  playerRoot.position.set(14.5, 0.5, -8.2);
  playerRoot.rotation.y = 1.85;

  // Animate source arm into an arbitrary slash pose + crouch hips
  srcHips.position.y = 0.80;
  srcUpperArmR.quaternion.setFromEuler(new THREE.Euler(0.8, -0.5, 0.9));
  srcForearmR.quaternion.setFromEuler(new THREE.Euler(-0.4, 0.3, 0.2));
  srcHandR.quaternion.setFromEuler(new THREE.Euler(0.25, -0.35, 0.45));

  playerRoot.updateMatrixWorld(true);
  retargeter.update();
  playerRoot.updateMatrixWorld(true);

  const srcHandWorldQ = new THREE.Quaternion();
  const socketWorldQ = new THREE.Quaternion();
  srcHandR.getWorldQuaternion(srcHandWorldQ);
  retargeter.rightWeaponSocket!.getWorldQuaternion(socketWorldQ);

  const alignmentDot = Math.abs(srcHandWorldQ.dot(socketWorldQ));
  assert.ok(
    alignmentDot > 0.999,
    `Weapon socket world orientation must match UAL hand identically, got dot=${alignmentDot}`
  );

  // Hips crouch should stay anchored to playerRoot XZ and dip downward cleanly in Y
  const dstHipsWorldPos = new THREE.Vector3();
  dstHips.getWorldPosition(dstHipsWorldPos);
  const dx = Math.abs(dstHipsWorldPos.x - playerRoot.position.x);
  const dz = Math.abs(dstHipsWorldPos.z - playerRoot.position.z);
  assert.ok(dx < 0.05 && dz < 0.05, `Hips drifted from playerRoot XZ: dx=${dx}, dz=${dz}`);
  const expectedY =
    playerRoot.position.y +
    0.53 * HERO_MODEL_HEIGHT_SCALE -
    0.12 * ((0.53 * HERO_MODEL_HEIGHT_SCALE) / 0.92);
  assert.ok(
    Math.abs(dstHipsWorldPos.y - expectedY) < 0.03,
    `Expected crouched hips world Y ~${expectedY.toFixed(3)}, got ${dstHipsWorldPos.y.toFixed(3)}`
  );

  retargeter.dispose();
});

test('computeRetargetedLocalQuat normalizes output quaternion cleanly', () => {
  const srcQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 1.1, -0.4));
  const restOff = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.2, 0.7, 0.3));
  const parentQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, -0.8, 0.2));
  const out = new THREE.Quaternion();
  computeRetargetedLocalQuat(srcQ, restOff, parentQ, out);
  assert.ok(Math.abs(out.length() - 1) < 1e-6);
});

test('retargeter maps all 22 UAL-to-Mixamo bones when GLTFLoader strips dots and colons from names', () => {
  const container = new THREE.Group();
  const srcRoot = new THREE.Group();
  const dstRoot = new THREE.Group();
  container.add(srcRoot);

  const sanitizeGltfName = (n: string) => n.replace(/[.:]/g, '');

  for (const mapping of UAL_TO_MIXAMO_BONE_MAP) {
    const sb = new THREE.Bone();
    sb.name = sanitizeGltfName(mapping.srcName);
    srcRoot.add(sb);

    const db = new THREE.Bone();
    db.name = sanitizeGltfName(mapping.dstName);
    dstRoot.add(db);
  }

  const retargeter = createMixamoHeroRetargeter(
    container,
    srcRoot,
    dstRoot,
    false,
    HERO_MODEL_HEIGHT_SCALE
  );

  assert.equal(
    retargeter.mappedBoneCount,
    UAL_TO_MIXAMO_BONE_MAP.length,
    `Expected all ${UAL_TO_MIXAMO_BONE_MAP.length} sanitized bones to map cleanly`
  );
  assert.ok(retargeter.rightWeaponSocket, 'Expected rightWeaponSocket to be created');
  assert.ok(retargeter.leftWeaponSocket, 'Expected leftWeaponSocket to be created');
  retargeter.dispose();
});

test('applyMatteStylizedHeroMaterial removes glossy metallic/roughness maps and sets matte finish', () => {
  const dummyTex = new THREE.Texture();
  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.3,
    metalness: 0.9,
    envMapIntensity: 1.5,
    roughnessMap: dummyTex,
    metalnessMap: dummyTex,
    normalMap: dummyTex,
  });

  applyMatteStylizedHeroMaterial(mat);

  assert.equal(mat.roughnessMap, null);
  assert.equal(mat.metalnessMap, null);
  assert.ok(mat.roughness >= 0.88, `Expected matte roughness >= 0.88, got ${mat.roughness}`);
  assert.ok(mat.metalness <= 0.08, `Expected low metalness <= 0.08, got ${mat.metalness}`);
  assert.ok(mat.envMapIntensity <= 0.35, `Expected low envMapIntensity <= 0.35, got ${mat.envMapIntensity}`);
  assert.ok(mat.normalMap === dummyTex, 'Expected normalMap to be preserved for cloth fold detail');
  mat.dispose();
  dummyTex.dispose();
});

test('applyNaturalWeaponGripFingers mirrors X curl on LeftHand vs RightHand so both hands grip inward', () => {
  const root = new THREE.Group();
  const leftIdx = new THREE.Bone();
  leftIdx.name = 'mixamorigLeftHandIndex1';
  const rightIdx = new THREE.Bone();
  rightIdx.name = 'mixamorigRightHandIndex1';
  const leftThumb = new THREE.Bone();
  leftThumb.name = 'mixamorigLeftHandThumb1';
  const rightThumb = new THREE.Bone();
  rightThumb.name = 'mixamorigRightHandThumb1';
  root.add(leftIdx, rightIdx, leftThumb, rightThumb);

  applyNaturalWeaponGripFingers(root);

  const leftEuler = new THREE.Euler().setFromQuaternion(leftIdx.quaternion, 'XYZ');
  const rightEuler = new THREE.Euler().setFromQuaternion(rightIdx.quaternion, 'XYZ');
  assert.ok(leftEuler.x < -0.4, `LeftHandIndex1 must curl negatively on X, got ${leftEuler.x}`);
  assert.ok(rightEuler.x > 0.4, `RightHandIndex1 must curl positively on X, got ${rightEuler.x}`);
  assert.ok(
    Math.abs(leftEuler.x + rightEuler.x) < 1e-5,
    `Left and right finger curls must be symmetric, got L=${leftEuler.x}, R=${rightEuler.x}`
  );

  const leftThumbEuler = new THREE.Euler().setFromQuaternion(leftThumb.quaternion, 'XYZ');
  const rightThumbEuler = new THREE.Euler().setFromQuaternion(rightThumb.quaternion, 'XYZ');
  assert.ok(leftThumbEuler.x < 0 && rightThumbEuler.x > 0);
});

test('Void Bow and Phase Blade align cleanly with UAL/Mixamo hand socket axes', () => {
  const bow = buildVoidBowVisual(false);
  const bowRoot = bow.group.children[0];
  assert.ok(bowRoot, 'Expected bowRoot child group');
  const bowUpperLimb = new THREE.Vector3(0, 1, 0).applyQuaternion(bowRoot.quaternion);
  const bowArrowAim = new THREE.Vector3(0, 0, 1).applyQuaternion(bowRoot.quaternion);
  assert.ok(bowUpperLimb.z > 0.99, `Bow upper limb (+Y) must align with hand thumb (+Z), got ${bowUpperLimb.toArray()}`);
  assert.ok(bowArrowAim.y > 0.99, `Bow arrow aim (+Z) must align with hand fingers (+Y), got ${bowArrowAim.toArray()}`);
  bow.dispose();

  const blade = buildPhaseBladeVisual(false);
  const weaponBody = blade.group.children[0];
  assert.ok(weaponBody, 'Expected weaponBody child group');
  const bladeTip = new THREE.Vector3(0, 1, 0).applyQuaternion(weaponBody.quaternion);
  const cuttingEdge = new THREE.Vector3(1, 0, 0).applyQuaternion(weaponBody.quaternion);
  assert.ok(bladeTip.z > 0.99, `Phase Blade tip (+Y) must align with hand thumb (+Z), got ${bladeTip.toArray()}`);
  assert.ok(cuttingEdge.y > 0.99, `Phase Blade cutting edge (+X) must align with hand fingers (+Y), got ${cuttingEdge.toArray()}`);
  blade.dispose();
});

