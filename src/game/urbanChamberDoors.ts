import * as THREE from 'three';
import type { ChamberDoorOption } from './types';

export interface ChamberDoorVisual {
  group: THREE.Group;
  setDoors: (doors: readonly ChamberDoorOption[], unlocked: boolean) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

interface SingleDoorRig {
  root: THREE.Group;
  veilMat: THREE.MeshBasicMaterial;
  rimMat: THREE.MeshStandardMaterial;
  floorStripMat: THREE.MeshBasicMaterial;
  emblemGroup: THREE.Group;
  emblemMat: THREE.MeshBasicMaterial;
  beaconLight: THREE.PointLight;
}

/**
 * Reusable 3D Hades-style Chamber Exit Portals (Left & Right).
 * Styled to match SHADOWSTEP's Urban Supernatural identity:
 * - Heavy charcoal steel industrial breach frame with yellow/crimson hazard accents
 * - Shimmering translucent spectral rift veil tinted to the door's reward aspect
 * - Hovering geometric hologram emblem above the lintel
 * - Full geometry & material tracking for zero WebGL memory leaks on disposal
 */
export function createChamberDoorsVisual(): ChamberDoorVisual {
  const group = new THREE.Group();
  group.name = 'HadesChamberDoors';
  group.visible = false;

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

  // Shared industrial frame geometries (created once, shared across both gates)
  const jambGeo = trackGeo(new THREE.BoxGeometry(0.36, 3.6, 0.44));
  const lintelGeo = trackGeo(new THREE.BoxGeometry(3.45, 0.34, 0.5));
  const capGeo = trackGeo(new THREE.BoxGeometry(3.65, 0.12, 0.58));
  const veilGeo = trackGeo(new THREE.PlaneGeometry(2.58, 3.28));
  const innerRimGeo = trackGeo(new THREE.BoxGeometry(0.08, 3.32, 0.1));
  const floorStripGeo = trackGeo(new THREE.PlaneGeometry(2.75, 1.35));
  const emblemOuterGeo = trackGeo(new THREE.OctahedronGeometry(0.32, 0));
  const emblemRingGeo = trackGeo(new THREE.TorusGeometry(0.46, 0.032, 6, 18));

  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1e28,
      roughness: 0.46,
      metalness: 0.72,
    })
  );
  const trimYellowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd99f2b,
      roughness: 0.5,
      metalness: 0.2,
    })
  );

  const buildDoor = (name: string): SingleDoorRig => {
    const root = new THREE.Group();
    root.name = name;

    const rimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38e8f2,
        emissive: 0x38e8f2,
        emissiveIntensity: 1.9,
        roughness: 0.25,
        metalness: 0.1,
      })
    );
    const veilMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38e8f2,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const floorStripMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38e8f2,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const emblemMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
      })
    );

    // Left & right industrial steel jambs grounded flush at y = 0
    const leftJamb = new THREE.Mesh(jambGeo, steelMat);
    leftJamb.position.set(-1.46, 1.8, 0);
    root.add(leftJamb);

    const rightJamb = new THREE.Mesh(jambGeo, steelMat);
    rightJamb.position.set(1.46, 1.8, 0);
    root.add(rightJamb);

    const lintel = new THREE.Mesh(lintelGeo, steelMat);
    lintel.position.set(0, 3.55, 0);
    root.add(lintel);

    const cap = new THREE.Mesh(capGeo, trimYellowMat);
    cap.position.set(0, 3.77, 0);
    root.add(cap);

    // Inner glowing energy trim rails
    const leftRim = new THREE.Mesh(innerRimGeo, rimMat);
    leftRim.position.set(-1.26, 1.66, 0.16);
    root.add(leftRim);

    const rightRim = new THREE.Mesh(innerRimGeo, rimMat);
    rightRim.position.set(1.26, 1.66, 0.16);
    root.add(rightRim);

    // Shimmering portal veil
    const veil = new THREE.Mesh(veilGeo, veilMat);
    veil.position.set(0, 1.66, 0);
    root.add(veil);

    // Ground threshold light spill pointing toward the player
    const floorStrip = new THREE.Mesh(floorStripGeo, floorStripMat);
    floorStrip.rotation.x = -Math.PI / 2;
    floorStrip.position.set(0, 0.035, 0.92);
    root.add(floorStrip);

    // Hovering Hades reward hologram emblem above portal
    const emblemGroup = new THREE.Group();
    emblemGroup.position.set(0, 2.55, 0.42);
    const core = new THREE.Mesh(emblemOuterGeo, emblemMat);
    core.scale.set(0.85, 1.25, 0.55);
    emblemGroup.add(core);

    const ring = new THREE.Mesh(emblemRingGeo, rimMat);
    emblemGroup.add(ring);
    root.add(emblemGroup);

    const beaconLight = new THREE.PointLight(0x38e8f2, 3.2, 8.5, 1.8);
    beaconLight.position.set(0, 2.2, 0.85);
    root.add(beaconLight);

    group.add(root);
    return { root, veilMat, rimMat, floorStripMat, emblemGroup, emblemMat, beaconLight };
  };

  const rigs: [SingleDoorRig, SingleDoorRig] = [
    buildDoor('ChamberDoor_Left'),
    buildDoor('ChamberDoor_Right'),
  ];

  let activeCount = 0;

  return {
    group,
    setDoors(doors, unlocked) {
      if (!unlocked || doors.length === 0) {
        group.visible = false;
        activeCount = 0;
        return;
      }
      group.visible = true;
      activeCount = Math.min(2, doors.length);
      for (let i = 0; i < 2; i++) {
        const rig = rigs[i];
        const door = doors[i];
        if (!door) {
          rig.root.visible = false;
          continue;
        }
        rig.root.visible = true;
        rig.root.position.set(door.x, door.y, door.z);
        const col = new THREE.Color(door.accentHex);
        rig.veilMat.color.copy(col);
        rig.rimMat.color.copy(col);
        rig.rimMat.emissive.copy(col);
        rig.floorStripMat.color.copy(col);
        rig.emblemMat.color.copy(col).lerp(new THREE.Color(0xffffff), 0.45);
        rig.beaconLight.color.copy(col);
      }
    },
    update(elapsed) {
      if (!group.visible || activeCount === 0) return;
      for (let i = 0; i < activeCount; i++) {
        const rig = rigs[i];
        const phase = elapsed * 2.6 + i * 1.4;
        rig.emblemGroup.position.y = 2.55 + Math.sin(phase) * 0.14;
        rig.emblemGroup.rotation.y = elapsed * 1.45 + i * 0.8;
        rig.veilMat.opacity = 0.24 + Math.sin(phase * 1.4) * 0.08;
        rig.floorStripMat.opacity = 0.28 + Math.sin(phase * 1.2) * 0.08;
        rig.beaconLight.intensity = 2.8 + Math.sin(phase * 1.6) * 0.65;
      }
    },
    dispose() {
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
}
