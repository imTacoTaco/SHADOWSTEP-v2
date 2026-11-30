/**
 * SHADOWSTEP — M8.5A & M8.5B The Anchor Physical 3D Safehouse Environment Builder.
 *
 * Brutalist subterranean concrete, dark industrial steel, obsidian stabilization architecture,
 * restrained spectral cyan lighting, and four live physical stations matching
 * anchorHubPhysics.ts and ANCHOR_HUB_STATIONS 1:1:
 *   1. Central Anomaly Stabilization Core (recognizable architectural landmark)
 *   2. Physical Weapon Armory Bay (displays actual 3D weapon models with live locked/unlocked/equipped state)
 *   3. Physical Anchor Progression Terminal (triggers upgrade resonance pulse)
 *   4. Anomaly Archive / Records Terminal
 *   5. Monumental Departure Rift Gate on elevated dais (surges during run departure)
 */

import * as THREE from 'three';
import { ANCHOR_HUB_PILLARS, ANCHOR_HUB_WALLS } from './anchorHubPhysics';
import { buildGravebreakerVisual, type GravebreakerVisual } from './gravebreaker';
import { buildRiftScytheVisual, type RiftScytheVisual } from './riftScythe';
import { buildSpectralDaggerVisual, type SpectralDaggerVisual } from './spectralDagger';
import { buildVoidReapersDisplayPair, type VoidReapersDisplayVisual } from './voidReapers';
import type { HubStationId, WeaponId } from './types';

export interface AnchorHubVisualSyncState {
  unlockedWeapons: readonly WeaponId[];
  selectedWeapon: WeaponId;
  highlightedStation: HubStationId | null;
  departureProgress: number;
}

export interface AnchorHubEnvironment {
  group: THREE.Group;
  syncHubVisualState: (state: AnchorHubVisualSyncState) => void;
  triggerUpgradePulse: () => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

function createBrutalistConcreteTexture(baseHex: string, gridStep = 64, lineAlpha = 0.22): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle weathered concrete grain
  for (let i = 0; i < 1600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 151) % 256;
    const shade = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, 2, 2);
  }

  // Architectural formwork panel seams
  ctx.strokeStyle = `rgba(10, 14, 22, ${lineAlpha})`;
  ctx.lineWidth = 2;
  for (let p = 0; p <= 256; p += gridStep) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(256, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRiftPortalShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSurge: { value: 0 },
      uCoreColor: { value: new THREE.Color(0x38e8f2) },
      uRimColor: { value: new THREE.Color(0xf43f5e) },
      uVoidColor: { value: new THREE.Color(0x060910) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSurge;
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform vec3 uVoidColor;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float ang = atan(p.y, p.x);

        float swirl = sin(ang * 4.0 - uTime * (1.8 + uSurge * 5.0) + r * 6.0) * 0.5 + 0.5;
        float rings = sin(r * 14.0 - uTime * (2.5 + uSurge * 6.0)) * 0.5 + 0.5;
        float rim = smoothstep(0.55, 0.98, r);
        float center = 1.0 - smoothstep(0.0, 0.58, r);

        vec3 col = mix(uVoidColor, uCoreColor, center * (0.45 + swirl * 0.45) + rings * 0.18);
        col = mix(col, uRimColor, rim * (0.55 + swirl * 0.35));
        col += (uCoreColor * 0.65 + uRimColor * 0.35) * uSurge * 1.1;

        float alpha = smoothstep(1.02, 0.86, r) * (0.76 + uSurge * 0.24);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

interface WeaponRackSlotVisual {
  weaponId: WeaponId;
  mount: THREE.Group;
  baseY: number;
  ringMat: THREE.MeshBasicMaterial;
  lockBars: THREE.Group;
}

export function buildAnchorHubEnvironment(
  scene: THREE.Scene,
  castShadow: boolean
): AnchorHubEnvironment {
  const group = new THREE.Group();
  group.name = 'TheAnchorSafehouse';
  scene.add(group);

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTexs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    ownedTexs.push(t);
    return t;
  };

  // === ATMOSPHERE & LIGHTING ===
  scene.background = new THREE.Color(0x070b12);
  scene.fog = new THREE.FogExp2(0x080d16, 0.024);

  const hemi = new THREE.HemisphereLight(0x506986, 0x101520, 0.78);
  group.add(hemi);

  const keyDir = new THREE.DirectionalLight(0xa5d8f3, 0.82);
  keyDir.position.set(8, 16, 10);
  if (castShadow) {
    keyDir.castShadow = true;
    keyDir.shadow.mapSize.set(1024, 1024);
    keyDir.shadow.camera.left = -18;
    keyDir.shadow.camera.right = 18;
    keyDir.shadow.camera.top = 18;
    keyDir.shadow.camera.bottom = -18;
    keyDir.shadow.camera.near = 1;
    keyDir.shadow.camera.far = 42;
    keyDir.shadow.bias = -0.0005;
  }
  group.add(keyDir);

  // Restrained accent practical lights (kept to 4 total for Software WebGL performance!)
  const coreLight = new THREE.PointLight(0x38e8f2, 16, 22, 1.5);
  coreLight.position.set(0, 4.2, -1.6);
  group.add(coreLight);

  const gateLight = new THREE.PointLight(0xf43f5e, 14, 18, 1.6);
  gateLight.position.set(0, 4.4, -12.8);
  group.add(gateLight);

  const armoryLight = new THREE.PointLight(0x7cecf4, 10, 14, 1.6);
  armoryLight.position.set(9.2, 3.6, -2.2);
  group.add(armoryLight);

  const warmWorkLight = new THREE.PointLight(0xf59e0b, 9, 15, 1.7);
  warmWorkLight.position.set(-9.0, 3.8, 2.4);
  group.add(warmWorkLight);

  // === SHARED MATERIALS ===
  const floorTex = trackTex(createBrutalistConcreteTexture('#1a202c', 64, 0.34));
  floorTex.repeat.set(9, 10);
  const wallTex = trackTex(createBrutalistConcreteTexture('#141923', 128, 0.32));
  wallTex.repeat.set(6, 2);

  const concreteFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.78,
      metalness: 0.14,
    })
  );
  const concreteWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.86,
      metalness: 0.12,
    })
  );
  const obsidianMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f17,
      roughness: 0.28,
      metalness: 0.82,
    })
  );
  const industrialSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x263140,
      roughness: 0.42,
      metalness: 0.76,
    })
  );
  const darkTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161c27,
      roughness: 0.52,
      metalness: 0.68,
    })
  );
  const cyanGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38e8f2,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.9,
      roughness: 0.18,
      metalness: 0.15,
    })
  );
  const warmLampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.25,
      metalness: 0.1,
    })
  );
  const archiveGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 1.65,
      roughness: 0.2,
      metalness: 0.15,
    })
  );
  const gateBeaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xf43f5e,
      emissiveIntensity: 1.9,
      roughness: 0.2,
      metalness: 0.2,
    })
  );

  // === 1. FLOOR, ELEVATED DAIS & STEPPED RAMP ===
  const mainFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(29.2, 31.2)), concreteFloorMat);
  mainFloor.rotation.x = -Math.PI / 2;
  mainFloor.position.set(0, 0, -0.6);
  mainFloor.receiveShadow = true;
  group.add(mainFloor);

  // Departure Gate Dais (matches anchor_gate_dais: x -6.4..6.4, z -15.5..-12.4, y=0.4)
  const gateDais = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.8, 0.4, 3.2)), obsidianMat);
  gateDais.position.set(0, 0.2, -13.95);
  gateDais.receiveShadow = true;
  group.add(gateDais);

  // Gentle sloped ramp (matches anchor_gate_ramp: x -5.2..5.2, z -12.6..-10.8)
  const rampMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.4, 0.14, 1.9)), industrialSteelMat);
  rampMesh.position.set(0, 0.19, -11.7);
  rampMesh.rotation.x = Math.atan2(0.4, 1.8);
  rampMesh.receiveShadow = true;
  group.add(rampMesh);

  // Subtle floor inlaid spectral conduit channels connecting Arrival Pad -> Core -> Stations
  const floorLineMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38e8f2,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    })
  );
  const addFloorChannel = (x: number, z: number, w: number, l: number) => {
    const strip = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, l)), floorLineMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x, 0.014, z);
    group.add(strip);
  };
  addFloorChannel(0, 4.4, 0.16, 12.0); // Arrival -> Core
  addFloorChannel(0, -6.4, 0.22, 8.8); // Core -> Gate
  addFloorChannel(-5.4, -1.9, 7.6, 0.14); // Core -> Anchor Terminal
  addFloorChannel(5.4, -1.9, 7.6, 0.14); // Core -> Armory
  addFloorChannel(-4.2, 7.4, 7.2, 0.12); // Arrival -> Records Archive

  // Arrival pad steel inlay ring
  const arrivalRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(1.75, 1.95, 24)),
    floorLineMat
  );
  arrivalRing.rotation.x = -Math.PI / 2;
  arrivalRing.position.set(0, 0.016, 10.6);
  group.add(arrivalRing);

  // === 2. ENCLOSED BRUTALIST PERIMETER WALLS, CEILING RIBS & STRUCTURAL COLUMNS ===
  for (const w of ANCHOR_HUB_WALLS) {
    // Console footprints are built as bespoke architectural units below
    if (
      w.id === 'anchor_terminal_desk' ||
      w.id === 'armory_rack_plinth' ||
      w.id === 'records_terminal_desk' ||
      w.id === 'anchor_generator_se'
    ) {
      continue;
    }
    const sx = w.maxX - w.minX;
    const sy = w.maxY - w.minY;
    const sz = w.maxZ - w.minZ;
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, sy, sz)), concreteWallMat);
    mesh.position.set((w.minX + w.maxX) * 0.5, (w.minY + w.maxY) * 0.5, (w.minZ + w.maxZ) * 0.5);
    mesh.receiveShadow = true;
    if (w.id === 'anchor_wall_s') {
      mesh.userData.isIsometricCutaway = true;
    }
    group.add(mesh);
  }

  // Enclosed dark concrete ceiling slab + monumental steel structural ribs
  const ceiling = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(30.4, 0.6, 32.0)), concreteWallMat);
  ceiling.position.set(0, 11.4, -0.6);
  ceiling.userData.isIsometricCutaway = true;
  group.add(ceiling);

  const ribGeo = trackGeo(new THREE.BoxGeometry(28.6, 0.9, 0.72));
  const conduitGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 29.0, 8));
  for (const rz of [-10.5, -5.2, 0.2, 5.6, 11.0]) {
    const rib = new THREE.Mesh(ribGeo, darkTrimMat);
    rib.position.set(0, 10.7, rz);
    rib.userData.isIsometricCutaway = true;
    group.add(rib);

    // Overhead practical light fixtures tucked under ribs
    for (const lx of [-5.2, 5.2]) {
      const fixture = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.4, 0.14, 0.28)),
        rz === 5.6 || rz === 11.0 ? warmLampMat : cyanGlowMat
      );
      fixture.position.set(lx, 10.18, rz);
      fixture.userData.isIsometricCutaway = true;
      group.add(fixture);
    }
  }
  for (const px of [-12.2, 12.2]) {
    const pipe = new THREE.Mesh(conduitGeo, industrialSteelMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(px, 8.8, -0.5);
    pipe.userData.isIsometricCutaway = true;
    group.add(pipe);
  }

  // Four brutalist structural columns matching ANCHOR_HUB_PILLARS
  for (const p of ANCHOR_HUB_PILLARS) {
    if (p.id === 'anchor_core_pedestal') continue;
    const colBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(p.radius * 2.1, 1.1, p.radius * 2.1)),
      obsidianMat
    );
    colBase.position.set(p.x, 0.55, p.z);
    colBase.castShadow = castShadow;
    colBase.receiveShadow = true;
    group.add(colBase);

    const colShaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(p.radius * 0.92, p.radius, 10.2, 8)),
      concreteWallMat
    );
    colShaft.position.set(p.x, 6.2, p.z);
    colShaft.castShadow = castShadow;
    colShaft.receiveShadow = true;
    group.add(colShaft);

    const collar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(p.radius * 2.05, 0.28, p.radius * 2.05)),
      industrialSteelMat
    );
    collar.position.set(p.x, 4.2, p.z);
    group.add(collar);
  }

  // === 3. CENTRAL ANOMALY STABILIZATION CORE (RECOGNIZABLE LANDMARK at x=0, z=-1.6) ===
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 0, -1.6);
  group.add(coreGroup);

  const plinthLower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.85, 2.05, 0.72, 8)), obsidianMat);
  plinthLower.position.y = 0.36;
  plinthLower.castShadow = castShadow;
  plinthLower.receiveShadow = true;
  coreGroup.add(plinthLower);

  const plinthUpper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.38, 1.6, 0.45, 8)), industrialSteelMat);
  plinthUpper.position.y = 0.94;
  coreGroup.add(plinthUpper);

  // Vertical translucent cyan stabilization containment column
  const beamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38e8f2,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const containmentBeam = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.48, 0.72, 9.8, 16, 1, true)),
    beamMat
  );
  containmentBeam.position.y = 6.0;
  coreGroup.add(containmentBeam);

  // Suspended core monolith crystal
  const coreCrystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.68, 0)), cyanGlowMat);
  coreCrystal.scale.set(0.85, 2.2, 0.85);
  coreCrystal.position.y = 3.55;
  coreGroup.add(coreCrystal);

  // Three counter-rotating machined containment rings
  const ringOuter = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.55, 0.065, 8, 28)), industrialSteelMat);
  ringOuter.position.y = 3.55;
  coreGroup.add(ringOuter);

  const ringMid = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.22, 0.042, 8, 24)), cyanGlowMat);
  ringMid.position.y = 3.55;
  coreGroup.add(ringMid);

  const ringInner = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.92, 0.032, 6, 20)), obsidianMat);
  ringInner.position.y = 3.55;
  coreGroup.add(ringInner);

  // Upper ceiling containment crown
  const coreCrown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.1, 1.5, 1.3, 8)), obsidianMat);
  coreCrown.position.y = 10.6;
  coreGroup.add(coreCrown);

  // === 4. PHYSICAL WEAPON ARMORY BAY (East Wall: x=11.3, z=-2.2) ===
  const armoryGroup = new THREE.Group();
  armoryGroup.position.set(11.3, 0, -2.2);
  group.add(armoryGroup);

  const armoryPlinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 0.52, 6.4)), obsidianMat);
  armoryPlinth.position.y = 0.26;
  armoryPlinth.receiveShadow = true;
  armoryGroup.add(armoryPlinth);

  const armoryBackdrop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 3.6, 6.2)), darkTrimMat);
  armoryBackdrop.position.set(1.25, 2.0, 0);
  armoryGroup.add(armoryBackdrop);

  const armoryHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.28, 6.3)), industrialSteelMat);
  armoryHeader.position.set(0.95, 3.85, 0);
  armoryGroup.add(armoryHeader);

  const armoryLightBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.08, 5.8)), cyanGlowMat);
  armoryLightBar.position.set(0.68, 3.68, 0);
  armoryGroup.add(armoryLightBar);

  // Mount all 4 REAL 3D weapon models onto individual illuminated pedestals!
  const daggerDispL: SpectralDaggerVisual = buildSpectralDaggerVisual('left', false);
  const daggerDispR: SpectralDaggerVisual = buildSpectralDaggerVisual('right', false);
  const daggersRackGroup = new THREE.Group();
  daggerDispL.group.position.set(0, 0.14, -0.22);
  daggerDispL.group.rotation.set(0.2, Math.PI * 0.5, 0.4);
  daggerDispR.group.position.set(0, -0.06, 0.22);
  daggerDispR.group.rotation.set(-0.2, Math.PI * 0.5, -0.4);
  daggersRackGroup.add(daggerDispL.group, daggerDispR.group);

  const gbDisp: GravebreakerVisual = buildGravebreakerVisual(false);
  gbDisp.group.position.set(0, -0.35, 0);
  gbDisp.group.rotation.set(-Math.PI * 0.5, 0.25, 0);
  gbDisp.group.scale.setScalar(0.86);

  const vrDisp: VoidReapersDisplayVisual = buildVoidReapersDisplayPair(false);
  vrDisp.group.rotation.y = -Math.PI * 0.5;
  vrDisp.group.scale.setScalar(1.35);

  const rsDisp: RiftScytheVisual = buildRiftScytheVisual(false);
  rsDisp.group.position.set(0, -0.32, 0);
  rsDisp.group.rotation.set(-Math.PI * 0.5, 0.35, 0);
  rsDisp.group.scale.setScalar(0.84);

  const weaponDisplaySpecs: Array<{ id: WeaponId; z: number; obj: THREE.Object3D; baseY: number }> = [
    { id: 'spectral_daggers', z: -2.1, obj: daggersRackGroup, baseY: 1.72 },
    { id: 'gravebreaker', z: -0.7, obj: gbDisp.group, baseY: 1.82 },
    { id: 'void_reapers', z: 0.7, obj: vrDisp.group, baseY: 1.72 },
    { id: 'rift_scythe', z: 2.1, obj: rsDisp.group, baseY: 1.82 },
  ];

  const rackSlots: WeaponRackSlotVisual[] = [];
  for (const spec of weaponDisplaySpecs) {
    const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 0.32, 8)), industrialSteelMat);
    ped.position.set(0.15, 0.68, spec.z);
    armoryGroup.add(ped);

    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38e8f2,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
      })
    );
    const ring = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.34, 0.44, 16)), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0.15, 0.85, spec.z);
    armoryGroup.add(ring);

    const mount = new THREE.Group();
    mount.position.set(0.15, spec.baseY, spec.z);
    mount.add(spec.obj);
    armoryGroup.add(mount);

    // Subtle containment bars visible only while weapon is locked
    const lockBars = new THREE.Group();
    lockBars.position.set(0.15, 1.75, spec.z);
    const barMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x64748b,
        transparent: true,
        opacity: 0.28,
        wireframe: true,
      })
    );
    const cage = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 1.65, 8, 1, true)), barMat);
    lockBars.add(cage);
    armoryGroup.add(lockBars);

    rackSlots.push({
      weaponId: spec.id,
      mount,
      baseY: spec.baseY,
      ringMat,
      lockBars,
    });
  }

  // === 5. PHYSICAL ANCHOR PROGRESSION TERMINAL (West Wall: x=-11.2, z=-2.2) ===
  const terminalGroup = new THREE.Group();
  terminalGroup.position.set(-11.2, 0, -2.2);
  group.add(terminalGroup);

  const termDesk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 1.05, 3.8)), obsidianMat);
  termDesk.position.y = 0.525;
  termDesk.castShadow = castShadow;
  termDesk.receiveShadow = true;
  terminalGroup.add(termDesk);

  const termRack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 3.2, 3.4)), darkTrimMat);
  termRack.position.set(-0.95, 1.6, 0);
  terminalGroup.add(termRack);

  const termScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38e8f2,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.55,
      roughness: 0.12,
      metalness: 0.2,
    })
  );
  const termScreen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 1.45, 2.45)), termScreenMat);
  termScreen.position.set(-0.22, 1.85, 0);
  termScreen.rotation.z = -0.16;
  terminalGroup.add(termScreen);

  // Floating upgrade pulse ring over the Anchor Terminal
  const upgradePulseMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7cecf4,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const upgradePulseRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.85, 1.15, 24)), upgradePulseMat);
  upgradePulseRing.rotation.x = -Math.PI / 2;
  upgradePulseRing.position.set(1.8, 0.08, 0);
  terminalGroup.add(upgradePulseRing);

  // === 6. ANOMALY ARCHIVE / RECORDS TERMINAL (Southwest Bay: x=-9.3, z=7.5) ===
  const archiveGroup = new THREE.Group();
  archiveGroup.position.set(-9.3, 0, 7.5);
  group.add(archiveGroup);

  const archiveBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 1.0, 2.4)), obsidianMat);
  archiveBase.position.y = 0.5;
  archiveGroup.add(archiveBase);

  const archiveScreen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 1.28, 1.75)), archiveGlowMat);
  archiveScreen.position.set(0.15, 1.68, 0);
  archiveScreen.rotation.y = 0.35;
  archiveScreen.rotation.z = -0.14;
  archiveGroup.add(archiveScreen);

  // === 7. SOUTHEAST INDUSTRIAL GENERATOR & MAINTENANCE MACHINERY (x=11.6, z=8.9) ===
  const genGroup = new THREE.Group();
  genGroup.position.set(11.6, 0, 8.9);
  group.add(genGroup);

  const genBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 3.1, 4.8)), darkTrimMat);
  genBody.position.y = 1.55;
  genBody.castShadow = castShadow;
  genGroup.add(genBody);

  const turbineRotor = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.05, 1.05, 0.55, 12)),
    industrialSteelMat
  );
  turbineRotor.rotation.z = Math.PI / 2;
  turbineRotor.position.set(-1.95, 1.6, 0);
  genGroup.add(turbineRotor);

  const genWarningLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.42, 0.42)), warmLampMat);
  genWarningLight.position.set(-1.96, 2.85, -1.6);
  genGroup.add(genWarningLight);

  // === 8. MONUMENTAL DEPARTURE RIFT GATE (North Dais: x=0, y=0.4, z=-15.1) ===
  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, 0.4, -15.05);
  group.add(gateGroup);

  // Twin brutalist obsidian gate pylons + massive lintel
  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 7.6, 1.5)), obsidianMat);
    pylon.position.set(side * 3.7, 3.8, 0);
    pylon.castShadow = castShadow;
    gateGroup.add(pylon);

    const beacon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 4.8, 0.24)), gateBeaconMat);
    beacon.position.set(side * 2.92, 3.7, 0.65);
    gateGroup.add(beacon);
  }

  const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.2, 1.35, 1.7)), industrialSteelMat);
  lintel.position.set(0, 7.85, 0);
  gateGroup.add(lintel);

  // Rotating dimensional containment ring + animated rift portal plane
  const gateRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.75, 0.14, 10, 36)), industrialSteelMat);
  gateRing.position.set(0, 3.65, 0.22);
  gateGroup.add(gateRing);

  const portalMat = trackMat(createRiftPortalShader());
  const portalDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(2.64, 32)), portalMat);
  portalDisc.position.set(0, 3.65, 0.2);
  gateGroup.add(portalDisc);

  // === 9. DIEGETIC STATION FLOOR MARKERS (subtle glow rings that brighten on proximity) ===
  const stationRingMats: Record<HubStationId, THREE.MeshBasicMaterial> = {
    anchor_terminal: trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38e8f2, transparent: true, opacity: 0.26, side: THREE.DoubleSide })
    ),
    armory_rack: trackMat(
      new THREE.MeshBasicMaterial({ color: 0x7cecf4, transparent: true, opacity: 0.26, side: THREE.DoubleSide })
    ),
    departure_gate: trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.34, side: THREE.DoubleSide })
    ),
    records_terminal: trackMat(
      new THREE.MeshBasicMaterial({ color: 0xb784f7, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
    ),
  };

  const stationRingPositions: Array<{ id: HubStationId; x: number; y: number; z: number; r: number }> = [
    { id: 'anchor_terminal', x: -8.6, y: 0.02, z: -2.2, r: 1.25 },
    { id: 'armory_rack', x: 8.6, y: 0.02, z: -2.2, r: 1.25 },
    { id: 'departure_gate', x: 0, y: 0.42, z: -13.6, r: 1.65 },
    { id: 'records_terminal', x: -7.2, y: 0.02, z: 7.4, r: 1.15 },
  ];
  for (const sr of stationRingPositions) {
    const m = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(sr.r - 0.14, sr.r, 24)),
      stationRingMats[sr.id]
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(sr.x, sr.y, sr.z);
    group.add(m);
  }

  // === LIVE STATE ===
  let unlockedSet = new Set<WeaponId>(['spectral_daggers']);
  let equippedWeapon: WeaponId = 'spectral_daggers';
  let highlightedStation: HubStationId | null = null;
  let departureProgress = 0;
  let upgradePulseTimer = 0;

  const syncHubVisualState = (state: AnchorHubVisualSyncState): void => {
    unlockedSet = new Set(state.unlockedWeapons);
    equippedWeapon = state.selectedWeapon;
    highlightedStation = state.highlightedStation;
    departureProgress = Math.max(0, Math.min(1, state.departureProgress));

    for (const slot of rackSlots) {
      const unlocked = unlockedSet.has(slot.weaponId);
      const equipped = equippedWeapon === slot.weaponId;
      slot.lockBars.visible = !unlocked;
      if (equipped) {
        slot.ringMat.color.setHex(0x38e8f2);
        slot.ringMat.opacity = 0.95;
      } else if (unlocked) {
        slot.ringMat.color.setHex(0x64748b);
        slot.ringMat.opacity = 0.45;
      } else {
        slot.ringMat.color.setHex(0x334155);
        slot.ringMat.opacity = 0.18;
      }
    }
  };

  const triggerUpgradePulse = (): void => {
    upgradePulseTimer = 0.9;
  };

  const update = (dt: number, elapsed: number): void => {
    // Stabilization Core animation
    coreCrystal.rotation.y = elapsed * 0.55;
    coreCrystal.position.y = 3.55 + Math.sin(elapsed * 1.8) * 0.14;
    ringOuter.rotation.x = elapsed * 0.35;
    ringOuter.rotation.y = elapsed * 0.28;
    ringMid.rotation.x = -elapsed * 0.52;
    ringMid.rotation.z = elapsed * 0.4;
    ringInner.rotation.y = elapsed * 0.85;
    ringInner.rotation.z = -elapsed * 0.48;
    coreLight.intensity = 15 + Math.sin(elapsed * 2.6) * 2.2;

    // Industrial turbine rotor
    turbineRotor.rotation.x = elapsed * 1.4;

    // Departure Rift Gate vortex & surge
    portalMat.uniforms.uTime.value = elapsed;
    portalMat.uniforms.uSurge.value = departureProgress;
    gateRing.rotation.z = elapsed * (0.45 + departureProgress * 3.8);
    gateLight.intensity = 13 + Math.sin(elapsed * 3.2) * 2.0 + departureProgress * 22;

    // Armory 3D weapon pedestals subtle levitation & shaders
    daggerDispL.update(dt, elapsed, equippedWeapon === 'spectral_daggers' ? 0.65 : 0.1);
    daggerDispR.update(dt, elapsed, equippedWeapon === 'spectral_daggers' ? 0.65 : 0.1);
    gbDisp.update(dt, elapsed, equippedWeapon === 'gravebreaker' ? 0.65 : 0.1, 0);
    vrDisp.update(dt, elapsed, equippedWeapon === 'void_reapers' ? 0.35 : 0.05);
    rsDisp.update(dt, elapsed, equippedWeapon === 'rift_scythe' ? 0.65 : 0.1);

    for (const slot of rackSlots) {
      const equipped = slot.weaponId === equippedWeapon;
      const unlocked = unlockedSet.has(slot.weaponId);
      const bob = equipped ? Math.sin(elapsed * 2.4) * 0.075 : unlocked ? Math.sin(elapsed * 1.2) * 0.025 : 0;
      slot.mount.position.y = slot.baseY + (equipped ? 0.12 : 0) + bob;
      slot.mount.rotation.y = equipped ? Math.sin(elapsed * 0.9) * 0.28 : 0;
    }

    // Station proximity ring brightness
    (Object.keys(stationRingMats) as HubStationId[]).forEach((id) => {
      const isFocused = highlightedStation === id;
      const base = id === 'departure_gate' ? 0.34 : 0.22;
      stationRingMats[id].opacity = isFocused
        ? 0.72 + Math.sin(elapsed * 6.5) * 0.18
        : base + Math.sin(elapsed * 2.0) * 0.04;
    });

    // Upgrade resonance pulse on Anchor Terminal
    if (upgradePulseTimer > 0) {
      upgradePulseTimer = Math.max(0, upgradePulseTimer - dt);
      const p = 1 - upgradePulseTimer / 0.9;
      upgradePulseRing.scale.setScalar(0.6 + p * 3.2);
      upgradePulseMat.opacity = (1 - p) * 0.85;
      termScreenMat.emissiveIntensity = 1.55 + (1 - p) * 2.8;
    } else {
      upgradePulseMat.opacity = 0;
      termScreenMat.emissiveIntensity = 1.55 + Math.sin(elapsed * 2.4) * 0.18;
    }
  };

  const dispose = (): void => {
    scene.remove(group);
    daggerDispL.dispose();
    daggerDispR.dispose();
    gbDisp.dispose();
    vrDisp.dispose();
    rsDisp.dispose();
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    for (const t of ownedTexs) t.dispose();
    ownedGeos.length = 0;
    ownedMats.length = 0;
    ownedTexs.length = 0;
  };

  return { group, syncHubVisualState, triggerUpgradePulse, update, dispose };
}
