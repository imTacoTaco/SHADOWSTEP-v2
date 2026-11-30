/**
 * SHADOWSTEP — M9.1 Authored 3D Environment Builder for 6 New Urban Chambers.
 *
 * Visual geometry aligns 1:1 with NEW_URBAN_CHAMBERS_PHYSICS[sceneId] while giving
 * every chamber a genuinely distinct silhouette, color temperature, architectural
 * theme, and atmospheric lighting rig:
 *  - service_tunnel: Flooded underground concrete utility tunnel & twin steel catwalks
 *  - shopping_concourse: Abandoned brutalist atrium, skylight ribs & stalled central kiosk
 *  - loading_dock: Industrial freight yard, corrugated shipping containers & crane gantry
 *  - office_floor: Shattered high-rise corporate slab, breached elevator core & glass mullions
 *  - electrical_substation: Underground transformer hall, arcing busbar coils & elevated deck
 *  - railway_platform: Collapsed commuter platforms, canopy trusses & derailed steel coach
 */

import * as THREE from 'three';
import { NEW_URBAN_CHAMBERS_PHYSICS } from './urbanChambersPhysics';
import type { UrbanSceneId } from './types';

export type NewUrbanChamberId = Exclude<
  UrbanSceneId,
  'urban_garage' | 'urban_subway' | 'urban_rooftop'
>;

export interface BuiltUrbanChamber {
  group: THREE.Group;
  accentHex: number;
  fogHex: number;
  fogDensity: number;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

interface ChamberPalette {
  bg: number;
  fog: number;
  fogDensity: number;
  floorHex: string;
  wallHex: string;
  accentHex: number;
  secondaryHex: number;
  hemiSky: number;
  hemiGround: number;
  dirColor: number;
  dirIntensity: number;
  indoorCeiling: boolean;
}

const CHAMBER_PALETTES: Record<NewUrbanChamberId, ChamberPalette> = {
  service_tunnel: {
    bg: 0x060c12,
    fog: 0x071018,
    fogDensity: 0.027,
    floorHex: '#15202b',
    wallHex: '#1c2530',
    accentHex: 0x2dd4bf,
    secondaryHex: 0xf59e0b,
    hemiSky: 0x3b6e7a,
    hemiGround: 0x0d141c,
    dirColor: 0x8be4ea,
    dirIntensity: 0.72,
    indoorCeiling: true,
  },
  shopping_concourse: {
    bg: 0x0d121d,
    fog: 0x101724,
    fogDensity: 0.02,
    floorHex: '#252b38',
    wallHex: '#1e2432',
    accentHex: 0x38bdf8,
    secondaryHex: 0xe879f9,
    hemiSky: 0x64748b,
    hemiGround: 0x171b24,
    dirColor: 0xcbe3ff,
    dirIntensity: 0.9,
    indoorCeiling: false,
  },
  loading_dock: {
    bg: 0x0d1016,
    fog: 0x12151e,
    fogDensity: 0.021,
    floorHex: '#1f232b',
    wallHex: '#1a1e26',
    accentHex: 0xf59e0b,
    secondaryHex: 0x38e8f2,
    hemiSky: 0x6b635b,
    hemiGround: 0x14161c,
    dirColor: 0xfde2b3,
    dirIntensity: 0.86,
    indoorCeiling: false,
  },
  office_floor: {
    bg: 0x090e18,
    fog: 0x0c1322,
    fogDensity: 0.022,
    floorHex: '#1e2430',
    wallHex: '#171d29',
    accentHex: 0x60a5fa,
    secondaryHex: 0x38e8f2,
    hemiSky: 0x5c7599,
    hemiGround: 0x121722,
    dirColor: 0xbcd8ff,
    dirIntensity: 0.85,
    indoorCeiling: true,
  },
  electrical_substation: {
    bg: 0x070a14,
    fog: 0x090d1b,
    fogDensity: 0.024,
    floorHex: '#181c28',
    wallHex: '#131722',
    accentHex: 0x38e8f2,
    secondaryHex: 0xa855f7,
    hemiSky: 0x4b5c88,
    hemiGround: 0x0f1220,
    dirColor: 0x99d8ff,
    dirIntensity: 0.78,
    indoorCeiling: true,
  },
  railway_platform: {
    bg: 0x0b0e15,
    fog: 0x0e131d,
    fogDensity: 0.022,
    floorHex: '#1d2129',
    wallHex: '#171b23',
    accentHex: 0xfb923c,
    secondaryHex: 0x38e8f2,
    hemiSky: 0x5d687b,
    hemiGround: 0x12151c,
    dirColor: 0xd9e4f5,
    dirIntensity: 0.82,
    indoorCeiling: false,
  },
};

function createGridSurfaceTexture(hex: string, tileStep: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1200; i++) {
    const x = (i * 89) % 256;
    const y = (i * 197) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.34)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 256; p += tileStep) {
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

export function buildNewUrbanChamberEnvironment(
  scene: THREE.Scene,
  sceneId: NewUrbanChamberId,
  castShadow: boolean
): BuiltUrbanChamber {
  const def = NEW_URBAN_CHAMBERS_PHYSICS[sceneId];
  const pal = CHAMBER_PALETTES[sceneId];

  const group = new THREE.Group();
  group.name = `UrbanChamber_${sceneId}`;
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

  scene.background = new THREE.Color(pal.bg);
  scene.fog = new THREE.FogExp2(pal.fog, pal.fogDensity);

  // Lighting rig
  const hemi = new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, 0.85);
  group.add(hemi);

  const keyDir = new THREE.DirectionalLight(pal.dirColor, pal.dirIntensity);
  keyDir.position.set(10, 18, 12);
  if (castShadow) {
    keyDir.castShadow = true;
    keyDir.shadow.mapSize.set(1024, 1024);
    keyDir.shadow.camera.left = -18;
    keyDir.shadow.camera.right = 18;
    keyDir.shadow.camera.top = 18;
    keyDir.shadow.camera.bottom = -18;
    keyDir.shadow.camera.near = 1;
    keyDir.shadow.camera.far = 45;
    keyDir.shadow.bias = -0.0005;
  }
  group.add(keyDir);

  const accentLight1 = new THREE.PointLight(pal.accentHex, 13, 24, 1.5);
  accentLight1.position.set(0, 5.2, -5.0);
  group.add(accentLight1);

  const accentLight2 = new THREE.PointLight(pal.secondaryHex, 10, 22, 1.6);
  accentLight2.position.set(0, 4.8, 7.2);
  group.add(accentLight2);

  // Shared materials
  const floorTex = trackTex(createGridSurfaceTexture(pal.floorHex, 64));
  floorTex.repeat.set(9, 9);
  const wallTex = trackTex(createGridSurfaceTexture(pal.wallHex, 128));
  wallTex.repeat.set(5, 2);

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: sceneId === 'service_tunnel' ? 0.36 : 0.78,
      metalness: sceneId === 'service_tunnel' ? 0.25 : 0.14,
    })
  );
  const deckMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262f3d,
      roughness: 0.56,
      metalness: 0.54,
    })
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.84,
      metalness: 0.15,
    })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x293444,
      roughness: 0.42,
      metalness: 0.76,
    })
  );
  const containerMatA = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c2b24,
      roughness: 0.65,
      metalness: 0.42,
    })
  );
  const containerMatB = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x223b52,
      roughness: 0.62,
      metalness: 0.44,
    })
  );
  const accentEmissiveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.accentHex,
      emissive: pal.accentHex,
      emissiveIntensity: 1.75,
      roughness: 0.2,
      metalness: 0.15,
    })
  );
  const secondaryEmissiveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.secondaryHex,
      emissive: pal.secondaryHex,
      emissiveIntensity: 1.55,
      roughness: 0.22,
      metalness: 0.15,
    })
  );

  // 1. Walkable zones (exact 1:1 visual sync with physics walkableZones!)
  for (const z of def.walkableZones) {
    const sx = z.maxX - z.minX;
    const sz = z.maxZ - z.minZ;
    const cx = (z.minX + z.maxX) * 0.5;
    const cz = (z.minZ + z.maxZ) * 0.5;

    if (z.rampAxis === 'z' && typeof z.yStart === 'number' && typeof z.yEnd === 'number') {
      const dy = z.yEnd - z.yStart;
      const len = Math.hypot(sz, dy);
      const slope = Math.atan2(-dy, sz);
      const ramp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, 0.12, len)), deckMat);
      ramp.position.set(cx, (z.yStart + z.yEnd) * 0.5 - 0.05, cz);
      ramp.rotation.x = slope;
      ramp.receiveShadow = true;
      group.add(ramp);
    } else if (z.y <= 0.01) {
      const plane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(sx + 1.2, sz + 1.2)), floorMat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(cx, 0, cz);
      plane.receiveShadow = true;
      group.add(plane);
    } else {
      const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, z.y, sz)), deckMat);
      slab.position.set(cx, z.y * 0.5, cz);
      slab.receiveShadow = true;
      slab.castShadow = castShadow;
      group.add(slab);

      // Subtle glowing trim strip along elevated edge
      const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, 0.06, 0.08)), accentEmissiveMat);
      trim.position.set(cx, z.y + 0.02, z.maxZ - 0.05);
      group.add(trim);
    }
  }

  // 2. Walls & authored cover props matching def.walls 1:1
  for (const w of def.walls) {
    const sx = w.maxX - w.minX;
    const sy = w.maxY - w.minY;
    const sz = w.maxZ - w.minZ;
    const cx = (w.minX + w.maxX) * 0.5;
    const cy = (w.minY + w.maxY) * 0.5;
    const cz = (w.minZ + w.maxZ) * 0.5;

    const isContainerW = w.id === 'ld_container_w';
    const isContainerE = w.id === 'ld_container_e';
    const isTrain = w.id === 'rp_derailed_car';
    const isKiosk = w.id === 'sc_central_kiosk';
    const isXfmr = w.id.startsWith('es_xfmr');

    const mat = isContainerW
      ? containerMatA
      : isContainerE
      ? containerMatB
      : isTrain || isXfmr || isKiosk
      ? steelMat
      : wallMat;

    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx, sy, sz)), mat);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = castShadow && sy < 6;
    mesh.receiveShadow = true;
    if (w.id.includes('south') || (cz >= def.bounds.maxZ - 0.8 && sy >= 3.2)) {
      mesh.userData.isIsometricCutaway = true;
    }
    group.add(mesh);

    // Distinct silhouette details on centerpiece cover props
    if (isTrain) {
      // Glowing broken commuter windows along derailed train sides
      for (let wi = -2.8; wi <= 2.4; wi += 1.7) {
        const win = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx + 0.06, 0.72, 1.05)), secondaryEmissiveMat);
        win.position.set(cx, 1.95, cz + wi);
        group.add(win);
      }
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx * 0.86, 0.22, sz * 0.96)), wallMat);
      roof.position.set(cx, sy + 0.1, cz);
      group.add(roof);
    } else if (isKiosk) {
      const signBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx + 0.08, 0.24, sz + 0.08)), accentEmissiveMat);
      signBand.position.set(cx, sy - 0.28, cz);
      group.add(signBand);
    } else if (isXfmr) {
      const coilBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(sx * 0.82, 0.18, sz * 0.82)), accentEmissiveMat);
      coilBar.position.set(cx, sy + 0.14, cz);
      group.add(coilBar);
    }
  }

  // 3. Pillars / Coils / Canopy columns matching def.pillars 1:1
  const animatedRings: THREE.Mesh[] = [];
  for (const p of def.pillars) {
    const height = Math.max(2.5, p.maxY - p.minY);
    const col = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(p.radius * 0.9, p.radius, height, sceneId === 'electrical_substation' ? 12 : 8)),
      sceneId === 'electrical_substation' || sceneId === 'loading_dock' ? steelMat : wallMat
    );
    col.position.set(p.x, p.minY + height * 0.5, p.z);
    col.castShadow = castShadow;
    col.receiveShadow = true;
    group.add(col);

    // Emissive architectural ring accent on pillars/coils
    const ring = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(p.radius * 1.08, 0.055, 6, 18)),
      sceneId === 'electrical_substation' ? accentEmissiveMat : secondaryEmissiveMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(p.x, p.minY + 2.4, p.z);
    group.add(ring);
    animatedRings.push(ring);
  }

  // 4. Chamber-specific signature architectural framing & overhead silhouettes
  const spanX = def.bounds.maxX - def.bounds.minX;
  const spanZ = def.bounds.maxZ - def.bounds.minZ;

  if (pal.indoorCeiling) {
    const ceil = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(spanX + 2.0, 0.5, spanZ + 2.0)), wallMat);
    ceil.position.set(0, 10.2, 0);
    ceil.userData.isIsometricCutaway = true;
    group.add(ceil);
  }

  // Overhead ribs / gantry beams / skylights
  for (let z = -10; z <= 10; z += 5) {
    const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(spanX + 0.4, 0.55, 0.55)), steelMat);
    beam.position.set(0, pal.indoorCeiling ? 9.6 : 9.2, z);
    beam.userData.isIsometricCutaway = true;
    group.add(beam);

    const lamp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.6, 0.1, 0.24)),
      z % 10 === 0 ? accentEmissiveMat : secondaryEmissiveMat
    );
    lamp.position.set(0, pal.indoorCeiling ? 9.25 : 8.85, z);
    lamp.userData.isIsometricCutaway = true;
    group.add(lamp);
  }

  // Scene-specific ground details
  if (sceneId === 'service_tunnel') {
    // Flooded reflective teal drainage canal down the tunnel center
    const waterMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b2a34,
        emissive: 0x0c4a55,
        emissiveIntensity: 0.45,
        roughness: 0.12,
        metalness: 0.72,
      })
    );
    const canal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 28.4)), waterMat);
    canal.rotation.x = -Math.PI / 2;
    canal.position.set(0, 0.015, -0.2);
    group.add(canal);
  } else if (sceneId === 'railway_platform') {
    // Parallel steel commuter tracks down the sunken bed
    const railGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.08, 28.6));
    for (const rx of [-4.2, -2.8, 2.8, 4.2]) {
      const rail = new THREE.Mesh(railGeo, steelMat);
      rail.position.set(rx, 0.04, -0.2);
      group.add(rail);
    }
  } else if (sceneId === 'electrical_substation') {
    // Glowing power conduits radiating from central busbar pad
    const conduitMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0x38e8f2, transparent: true, opacity: 0.34 })
    );
    for (const cx of [-7.8, 7.8]) {
      const strip = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.22, 13.2)), conduitMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(cx, 0.02, -1.0);
      group.add(strip);
    }
  }

  // 5. Subtle floor markers for environmental hazard zones
  const hazardMats: THREE.MeshBasicMaterial[] = [];
  for (const h of def.hazardPositions) {
    const hMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: pal.accentHex,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const hRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(h.radius * 0.78, h.radius, 24)), hMat);
    hRing.rotation.x = -Math.PI / 2;
    hRing.position.set(h.x, 0.03, h.z);
    group.add(hRing);
    hazardMats.push(hMat);
  }

  const update = (_dt: number, elapsed: number): void => {
    for (let i = 0; i < animatedRings.length; i++) {
      const r = animatedRings[i];
      if (sceneId === 'electrical_substation') {
        r.position.y = 2.4 + Math.sin(elapsed * 3.4 + i * 1.4) * 0.45;
      }
    }
    for (let i = 0; i < hazardMats.length; i++) {
      hazardMats[i].opacity = 0.2 + Math.sin(elapsed * 3.0 + i) * 0.08;
    }
    accentLight1.intensity = 12 + Math.sin(elapsed * 2.2) * 1.6;
  };

  const dispose = (): void => {
    scene.remove(group);
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    for (const t of ownedTexs) t.dispose();
    ownedGeos.length = 0;
    ownedMats.length = 0;
    ownedTexs.length = 0;
  };

  return {
    group,
    accentHex: pal.accentHex,
    fogHex: pal.fog,
    fogDensity: pal.fogDensity,
    update,
    dispose,
  };
}
