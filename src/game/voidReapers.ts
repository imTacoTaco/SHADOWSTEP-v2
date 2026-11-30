import * as THREE from 'three';

export interface VoidReaperPistolVisual {
  group: THREE.Group;
  setHeatVisual: (heatRatio: number, overheated: boolean) => void;
  triggerRecoil: () => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export interface VoidReapersDisplayVisual {
  group: THREE.Group;
  update: (dt: number, elapsed: number, heatRatio?: number) => void;
  dispose: () => void;
}

const COLD_COLOR = new THREE.Color(0x38e8f2);
const WARM_COLOR = new THREE.Color(0xfb923c);
const HOT_COLOR = new THREE.Color(0xf43f5e);

/**
 * Builds one composite procedural 3D Void Reaper pistol.
 *
 * Grip-centered local space inside `bodyPivot`:
 * - (0, 0, 0) = center of the pistol handle (where the player's palm wraps)
 * - +Z = barrel / muzzle forward
 * - +Y = top of receiver / slide
 * - -Y = grip butt / magazine cap
 *
 * When mounted in a UAL DEF-hand bone (`forDisplay = false`), `orientationGroup`
 * rotates the pistol by (-90 deg X, 0, 180 deg Z) so:
 * - Grip axis (local Y) aligns with the fist hole (hand Z: pinky -Z to thumb +Z)
 * - Barrel axis (local +Z) points straight forward along the index finger / forearm (hand +Y)
 * - Slide sits cleanly above the thumb/knuckles with the handle gripped inside the palm.
 */
export function buildVoidReaperPistolVisual(
  hand: 'left' | 'right',
  castShadow = true,
  forDisplay = false
): VoidReaperPistolVisual {
  const group = new THREE.Group();
  group.name = hand === 'left' ? 'VoidReaperPistolLeft' : 'VoidReaperPistolRight';
  // Exact UAL DEF-hand closed-palm socket: tucked snugly inside curled fingers against the palm
  group.position.set(hand === 'right' ? -0.028 : 0.028, 0.086, 0.008);

  const orientationGroup = new THREE.Group();
  if (!forDisplay) {
    orientationGroup.rotation.order = 'XYZ';
    // Maps pistol local (+X, +Y top, +Z muzzle) -> hand local (-X, +Z thumb-up, +Y fingers-forward)
    orientationGroup.rotation.set(-Math.PI / 2, 0, Math.PI);
  }
  group.add(orientationGroup);

  // Recoil sub-pivot kicks crisply along -Z (back into wrist) and pitches muzzle upward (+Y)
  const bodyPivot = new THREE.Group();
  orientationGroup.add(bodyPivot);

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

  const obsidianMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x10151f,
      metalness: 0.86,
      roughness: 0.26,
    })
  );
  const gunmetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2e3b4e,
      metalness: 0.82,
      roughness: 0.28,
    })
  );
  const gripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x141923,
      metalness: 0.22,
      roughness: 0.82,
    })
  );
  const gripScaleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b495e,
      metalness: 0.65,
      roughness: 0.42,
    })
  );
  const coreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38e8f2,
      emissive: 0x38e8f2,
      emissiveIntensity: 1.65,
      metalness: 0.2,
      roughness: 0.15,
    })
  );
  const muzzleFlashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xa5f9ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // 1. Tactical handle centered directly at (0, 0, 0) inside the closed palm
  const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.148, 0.058)), gripMat);
  grip.position.set(0, -0.004, 0.0);
  grip.rotation.x = 0.20;
  grip.castShadow = castShadow;
  bodyPivot.add(grip);

  // Textured gunmetal grip side-scales so the handle reads clearly inside the dark glove
  const gripScaleGeo = trackGeo(new THREE.BoxGeometry(0.043, 0.106, 0.036));
  const gripScale = new THREE.Mesh(gripScaleGeo, gripScaleMat);
  gripScale.position.set(0, -0.006, -0.002);
  gripScale.rotation.x = 0.20;
  bodyPivot.add(gripScale);

  // Magazine / battery pommel cap peeking cleanly below the pinky
  const magBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.024, 0.066)), gunmetalMat);
  magBase.position.set(0, -0.078, -0.015);
  magBase.rotation.x = 0.20;
  bodyPivot.add(magBase);

  // 2. Receiver frame & trigger guard sitting flush above the thumb/index web
  const receiver = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.052, 0.058, 0.22)), obsidianMat);
  receiver.position.set(0, 0.074, 0.072);
  receiver.castShadow = castShadow;
  bodyPivot.add(receiver);

  const triggerGuardBottom = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.024, 0.010, 0.072)),
    gunmetalMat
  );
  triggerGuardBottom.position.set(0, 0.020, 0.058);
  bodyPivot.add(triggerGuardBottom);

  const triggerGuardFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.024, 0.034, 0.010)),
    gunmetalMat
  );
  triggerGuardFront.position.set(0, 0.036, 0.092);
  bodyPivot.add(triggerGuardFront);

  const trigger = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.010, 0.024, 0.010)), gripScaleMat);
  trigger.position.set(0, 0.038, 0.054);
  trigger.rotation.x = -0.35;
  bodyPivot.add(trigger);

  // 3. Sleek angular barrel shroud extending forward along +Z
  const shroud = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, 0.066, 0.30)), obsidianMat);
  shroud.position.set(0, 0.096, 0.208);
  shroud.castShadow = castShadow;
  bodyPivot.add(shroud);

  // Top twin cooling rails
  const railGeo = trackGeo(new THREE.BoxGeometry(0.013, 0.016, 0.28));
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, gunmetalMat);
    rail.position.set(side * 0.020, 0.134, 0.196);
    bodyPivot.add(rail);
  }

  // 4. Glowing thermal core chamber (shifts Cyan -> Amber -> Crimson with Heat)
  const chamberCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.024, 0.22)), coreMat);
  chamberCore.position.set(0, 0.100, 0.206);
  bodyPivot.add(chamberCore);

  // Muzzle vent rings
  const ventGeo = trackGeo(new THREE.BoxGeometry(0.054, 0.052, 0.020));
  for (const vz of [0.302, 0.342]) {
    const vent = new THREE.Mesh(ventGeo, gunmetalMat);
    vent.position.set(0, 0.096, vz);
    bodyPivot.add(vent);
  }

  // Recessed bore & underbarrel stabilizer
  const muzzleTip = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.015, 0.018, 0.050, 8)),
    gunmetalMat
  );
  muzzleTip.rotation.x = Math.PI / 2;
  muzzleTip.position.set(0, 0.102, 0.382);
  bodyPivot.add(muzzleTip);

  const underRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.030, 0.022, 0.20)), gunmetalMat);
  underRail.position.set(0, 0.056, 0.232);
  bodyPivot.add(underRail);

  // Rear iron sight bead
  const sightBead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.020, 0.013, 0.016)), coreMat);
  sightBead.position.set(0, 0.138, 0.026);
  bodyPivot.add(sightBead);

  // 5. Crisp directional muzzle flash burst
  const flashGroup = new THREE.Group();
  flashGroup.position.set(0, 0.102, 0.415);
  flashGroup.visible = false;
  const flashCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.055, 0.22, 6)), muzzleFlashMat);
  flashCone.rotation.x = Math.PI / 2;
  flashCone.position.z = 0.10;
  flashGroup.add(flashCone);
  const flashCross = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.17, 0.17)), muzzleFlashMat);
  flashCross.position.z = 0.02;
  flashGroup.add(flashCross);
  bodyPivot.add(flashGroup);

  let heatRatio = 0;
  let overheated = false;
  let recoilAmount = 0;
  let flashTimer = 0;
  const colorScratch = new THREE.Color();

  const setHeatVisual = (ratio: number, isOverheated: boolean): void => {
    heatRatio = Math.max(0, Math.min(1, ratio));
    overheated = isOverheated;
  };

  const triggerRecoil = (): void => {
    recoilAmount = 1.0;
    flashTimer = 0.065;
    flashGroup.rotation.z = Math.random() * Math.PI * 2;
  };

  const update = (dt: number, elapsed: number): void => {
    if (recoilAmount > 0) {
      recoilAmount = Math.max(0, recoilAmount - dt * 9.5);
    }
    bodyPivot.position.z = -recoilAmount * 0.055;
    bodyPivot.rotation.x = -recoilAmount * 0.26;

    if (flashTimer > 0) {
      flashTimer = Math.max(0, flashTimer - dt);
      flashGroup.visible = true;
      const t = flashTimer / 0.065;
      muzzleFlashMat.opacity = t * 0.92;
      flashGroup.scale.setScalar(0.65 + t * 0.55);
    } else {
      flashGroup.visible = false;
    }

    if (overheated) {
      const flash = 0.55 + 0.45 * Math.sin(elapsed * 22);
      colorScratch.copy(HOT_COLOR);
      coreMat.color.copy(colorScratch);
      coreMat.emissive.copy(colorScratch);
      coreMat.emissiveIntensity = 1.6 + flash * 2.1;
    } else if (heatRatio > 0.65) {
      const t = (heatRatio - 0.65) / 0.35;
      colorScratch.copy(WARM_COLOR).lerp(HOT_COLOR, t);
      coreMat.color.copy(colorScratch);
      coreMat.emissive.copy(colorScratch);
      coreMat.emissiveIntensity = 1.9 + t * 1.4 + Math.sin(elapsed * 14) * 0.25;
    } else if (heatRatio > 0.25) {
      const t = (heatRatio - 0.25) / 0.4;
      colorScratch.copy(COLD_COLOR).lerp(WARM_COLOR, t);
      coreMat.color.copy(colorScratch);
      coreMat.emissive.copy(colorScratch);
      coreMat.emissiveIntensity = 1.65 + t * 0.45;
    } else {
      coreMat.color.copy(COLD_COLOR);
      coreMat.emissive.copy(COLD_COLOR);
      coreMat.emissiveIntensity = 1.55 + Math.sin(elapsed * 3.2) * 0.16;
    }
  };

  const dispose = (): void => {
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    ownedGeos.length = 0;
    ownedMats.length = 0;
  };

  return { group, setHeatVisual, triggerRecoil, update, dispose };
}

/**
 * Paired dual-pistol display assembly for the Weapons 3D turntable and Safehouse weapon rack.
 */
export function buildVoidReapersDisplayPair(castShadow = true): VoidReapersDisplayVisual {
  const group = new THREE.Group();
  group.name = 'VoidReapersDisplayPair';

  const left = buildVoidReaperPistolVisual('left', castShadow, true);
  const right = buildVoidReaperPistolVisual('right', castShadow, true);

  left.group.position.set(-0.18, 0.02, -0.06);
  left.group.rotation.set(0.18, 0.24, 0.22);

  right.group.position.set(0.18, -0.08, 0.04);
  right.group.rotation.set(-0.14, -0.24, -0.22);

  group.add(left.group);
  group.add(right.group);

  return {
    group,
    update: (dt: number, elapsed: number, heatRatio = 0.15) => {
      left.setHeatVisual(heatRatio, false);
      right.setHeatVisual(heatRatio, false);
      left.update(dt, elapsed);
      right.update(dt, elapsed + 0.4);
    },
    dispose: () => {
      left.dispose();
      right.dispose();
    },
  };
}
