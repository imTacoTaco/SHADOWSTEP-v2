import * as THREE from 'three';
import { URBAN_ROOFTOP_PILLARS } from './urbanRooftopPhysics';
import type { UrbanSceneEnvironment } from './urbanSubwayBuilder';
import {
  applyUrbanStylizedShader,
  applyWetFloorReflectionShader,
} from './urbanStylizedShader';

function createHelipadDeckTexture(maxAniso: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const r = document.createElement('canvas');
  r.width = size;
  r.height = size;
  const rctx = r.getContext('2d')!;

  // Rain-darkened rooftop tarmac/concrete base
  ctx.fillStyle = '#202632';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#8e8e8e';
  rctx.fillRect(0, 0, size, size);

  // Subtle concrete panel grid
  ctx.strokeStyle = 'rgba(10, 14, 22, 0.65)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 8; i++) {
    const p = (i * size) / 8;
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
  }

  // Crisp painted industrial yellow helipad ring & central H / 404 combat landmark
  ctx.strokeStyle = '#dfa328';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 290, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(230, 236, 244, 0.72)';
  ctx.lineWidth = 8;
  ctx.setLineDash([34, 24]);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 336, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Central H marking
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(size / 2 - 96, size / 2 - 118, 34, 236);
  ctx.fillRect(size / 2 + 62, size / 2 - 118, 34, 236);
  ctx.fillRect(size / 2 - 96, size / 2 - 18, 192, 36);

  // Corner crimson hazard brackets
  ctx.strokeStyle = '#dc2638';
  ctx.lineWidth = 14;
  const m = 62;
  const len = 84;
  for (const [cx, cy, dx, dy] of [
    [m, m, 1, 1],
    [size - m, m, -1, 1],
    [m, size - m, 1, -1],
    [size - m, size - m, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * len, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * len);
    ctx.stroke();
  }

  // Glossy rain sheen across helipad center
  rctx.fillStyle = '#4c4c4c';
  rctx.beginPath();
  rctx.arc(size / 2, size / 2, 360, 0, Math.PI * 2);
  rctx.fill();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.anisotropy = maxAniso;

  return { map, roughnessMap };
}

function createRooftopBillboardTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0d1018';
  ctx.fillRect(0, 0, 512, 256);

  // Diagonal red-and-black industrial hazard header matching concept sheet VISUAL STYLE panel
  ctx.fillStyle = '#e11d38';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#0f131d';
  ctx.fillRect(14, 14, 484, 228);

  // Diagonal crimson flash slash
  ctx.fillStyle = '#e11d38';
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(132, 14);
  ctx.lineTo(68, 242);
  ctx.lineTo(14, 242);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 84px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('異常区', 285, 102);

  ctx.fillStyle = '#f43f5e';
  ctx.font = '800 32px sans-serif';
  ctx.fillText('ANOMALY ZONE · 404', 285, 184);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Builds Scene 3: SPIRE 404 — RAIN-SLICKED ROOFTOP ANOMALY OVERLOOK (BOSS ARENA).
 * Open-air skyscraper helipad surrounded by a dramatic stylized night skyline,
 * towering glowing 異常区 ANOMALY ZONE billboard, red aviation beacons, composite
 * rooftop HVAC cover units, and the monumental Sky Rift Fracture overhead.
 */
export function buildUrbanRooftop(
  renderer: THREE.WebGLRenderer,
  contactShadowTex: THREE.CanvasTexture,
  castShadows: boolean
): UrbanSceneEnvironment {
  const group = new THREE.Group();
  group.name = 'UrbanRooftop_Spire404';

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTex: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    ownedTex.push(t);
    return t;
  };

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const riftPulseUniform = { value: 1.0 };

  const deckTex = createHelipadDeckTexture(maxAniso);
  trackTex(deckTex.map);
  trackTex(deckTex.roughnessMap);
  const billboardTex = trackTex(createRooftopBillboardTexture(maxAniso));

  // Main rooftop helipad deck & brutalist tower pedestal extending downward
  const deckMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: deckTex.map,
      roughnessMap: deckTex.roughnessMap,
      roughness: 0.54,
      metalness: 0.14,
    })
  );
  applyUrbanStylizedShader(
    deckMat,
    {
      celBlend: 0.48,
      rimStrength: 0.1,
      rimColor: [0.65, 0.88, 1.0],
      specularBoost: 0.32,
      enableLightPools: false,
      enableArchAO: false,
      riftPulseUniform,
    },
    'rooftop_deck'
  );

  const deckMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(31.2, 1.2, 31.2)), deckMat);
  deckMesh.position.set(0, -0.6, 0);
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Brutalist skyscraper shaft descending into the city mist below
  const towerMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x131722, roughness: 0.84, metalness: 0.2 })
  );
  const shaftMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(30.4, 34.0, 30.4)), towerMat);
  shaftMesh.position.set(0, -18.2, 0);
  group.add(shaftMesh);

  // Rain-slicked wet puddle reflections across helipad
  const puddleAlphaCanvas = document.createElement('canvas');
  puddleAlphaCanvas.width = 256;
  puddleAlphaCanvas.height = 256;
  const pCtx = puddleAlphaCanvas.getContext('2d')!;
  pCtx.clearRect(0, 0, 256, 256);
  const drawBlob = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    pCtx.save();
    pCtx.translate(cx, cy);
    pCtx.scale(rx / 100, ry / 100);
    const g = pCtx.createRadialGradient(0, 0, 14, 0, 0, 100);
    g.addColorStop(0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.55, `rgba(255,255,255,${alpha * 0.58})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    pCtx.fillStyle = g;
    pCtx.beginPath();
    pCtx.arc(0, 0, 100, 0, Math.PI * 2);
    pCtx.fill();
    pCtx.restore();
  };
  drawBlob(128, 128, 92, 76, 0.9);
  drawBlob(90, 138, 56, 46, 0.68);
  drawBlob(164, 112, 58, 46, 0.68);
  const puddleAlphaTex = trackTex(new THREE.CanvasTexture(puddleAlphaCanvas));

  const wetMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1220,
      alphaMap: puddleAlphaTex,
      roughness: 0.06,
      metalness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  applyWetFloorReflectionShader(wetMat, riftPulseUniform);
  const puddleGeo = trackGeo(new THREE.PlaneGeometry(2, 2));
  for (const p of [
    { x: 0, z: -2.2, rx: 5.6, rz: 5.0, rot: 0.25 },
    { x: -5.4, z: 4.2, rx: 3.6, rz: 3.0, rot: -0.5 },
    { x: 5.6, z: 3.4, rx: 3.4, rz: 3.2, rot: 0.72 },
  ]) {
    const disc = new THREE.Mesh(puddleGeo, wetMat);
    disc.rotation.x = -Math.PI / 2;
    disc.rotation.z = p.rot;
    disc.scale.set(p.rx, p.rz, 1);
    disc.position.set(p.x, 0.022, p.z);
    group.add(disc);
  }

  // Low concrete perimeter parapet curbs + steel safety guardrails (open panoramic skyline!)
  const parapetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2a313f, roughness: 0.74, metalness: 0.22 })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1a1f2a, roughness: 0.44, metalness: 0.76 })
  );
  const yellowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe3a829, roughness: 0.5, metalness: 0.16 })
  );
  const beaconRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff3048,
      emissive: 0xf41d38,
      emissiveIntensity: 2.8,
      roughness: 0.2,
    })
  );

  const curbNS = trackGeo(new THREE.BoxGeometry(31.4, 0.85, 0.85));
  const curbEW = trackGeo(new THREE.BoxGeometry(0.85, 0.85, 31.4));
  for (const z of [-15.45, 15.45]) {
    const c = new THREE.Mesh(curbNS, parapetMat);
    c.position.set(0, 0.425, z);
    c.receiveShadow = true;
    group.add(c);
  }
  for (const x of [-15.45, 15.45]) {
    const c = new THREE.Mesh(curbEW, parapetMat);
    c.position.set(x, 0.425, 0);
    c.receiveShadow = true;
    group.add(c);
  }

  // Corner aviation warning beacon masts (matching URBAN_ROOFTOP_PILLARS 1:1)
  const mastGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 5.2, 8));
  const beaconGeo = trackGeo(new THREE.SphereGeometry(0.24, 10, 8));
  const beaconMeshes: THREE.Mesh[] = [];
  for (const p of URBAN_ROOFTOP_PILLARS) {
    const mast = new THREE.Mesh(mastGeo, steelMat);
    mast.position.set(p.x, 2.6, p.z);
    mast.castShadow = castShadows;
    group.add(mast);

    const bulb = new THREE.Mesh(beaconGeo, beaconRedMat);
    bulb.position.set(p.x, 5.35, p.z);
    group.add(bulb);
    beaconMeshes.push(bulb);
  }

  // 4 Composite Rooftop HVAC / Transformer cover housings (matching URBAN_ROOFTOP_WALLS 1:1)
  const hvacMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x333c4c, roughness: 0.62, metalness: 0.36 })
  );
  applyUrbanStylizedShader(
    hvacMat,
    { celBlend: 0.5, rimStrength: 0.16, rimColor: [0.68, 0.88, 1.0], riftPulseUniform },
    'rooftop_hvac'
  );
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  const hvacSpecs = [
    { x: -11.1, z: -7.4, w: 3.0, h: 1.85, d: 2.4 },
    { x: 11.1, z: -7.4, w: 3.0, h: 1.85, d: 2.4 },
    { x: -11.1, z: 6.0, w: 2.6, h: 1.7, d: 2.4 },
    { x: 11.1, z: 6.0, w: 2.6, h: 1.7, d: 2.4 },
  ];
  const fanGeo = trackGeo(new THREE.CylinderGeometry(0.65, 0.65, 0.14, 12));
  const hvacShadowGeo = trackGeo(new THREE.PlaneGeometry(4.2, 3.6));
  for (const h of hvacSpecs) {
    const grp = new THREE.Group();
    grp.position.set(h.x, 0, h.z);
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(h.w, h.h, h.d)), hvacMat);
    body.position.y = h.h * 0.5;
    body.castShadow = castShadows;
    body.receiveShadow = true;
    grp.add(body);

    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(h.w + 0.06, 0.18, h.d + 0.06)), yellowMat);
    stripe.position.y = 0.25;
    grp.add(stripe);

    const vent = new THREE.Mesh(fanGeo, steelMat);
    vent.position.set(0, h.h + 0.08, 0);
    grp.add(vent);

    const cs = new THREE.Mesh(hvacShadowGeo, shadowMat);
    cs.rotation.x = -Math.PI / 2;
    cs.position.y = 0.015;
    grp.add(cs);
    group.add(grp);
  }

  // Iconic glowing 異常区 / ANOMALY ZONE Rooftop Billboard Tower (North-West flank framed clearly below HUD)
  const billboardGroup = new THREE.Group();
  billboardGroup.position.set(-15.2, 0, -14.2);
  billboardGroup.rotation.y = Math.PI * 0.22;

  const legGeo = trackGeo(new THREE.BoxGeometry(0.32, 7.6, 0.32));
  for (const lx of [-3.2, 3.2]) {
    const leg = new THREE.Mesh(legGeo, steelMat);
    leg.position.set(lx, 3.8, 0);
    billboardGroup.add(leg);
  }
  const boardFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 4.0, 0.36)), steelMat);
  boardFrame.position.set(0, 6.2, 0);
  billboardGroup.add(boardFrame);

  const boardFaceMat = trackMat(new THREE.MeshBasicMaterial({ map: billboardTex }));
  const boardFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.4, 3.68)), boardFaceMat);
  boardFace.position.set(0, 6.2, 0.21);
  billboardGroup.add(boardFace);
  group.add(billboardGroup);

  // Monumental North Sky Rift Fracture + Orbiting Obsidian Monolith Slabs
  const skyRiftGroup = new THREE.Group();
  skyRiftGroup.position.set(0, 6.2, -19.2);

  const riftOuterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const riftCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe6fdff,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  // Jagged angular spatial tear silhouette
  const tearShape = new THREE.Shape();
  tearShape.moveTo(0, 6.5);
  tearShape.lineTo(1.8, 2.2);
  tearShape.lineTo(3.4, 0.6);
  tearShape.lineTo(1.3, -2.5);
  tearShape.lineTo(0.2, -5.6);
  tearShape.lineTo(-1.4, -2.1);
  tearShape.lineTo(-3.2, 0.3);
  tearShape.lineTo(-1.6, 2.6);
  tearShape.closePath();

  const tearMesh = new THREE.Mesh(trackGeo(new THREE.ShapeGeometry(tearShape)), riftOuterMat);
  skyRiftGroup.add(tearMesh);

  const innerTear = new THREE.Mesh(trackGeo(new THREE.ShapeGeometry(tearShape)), riftCoreMat);
  innerTear.scale.set(0.46, 0.74, 1);
  innerTear.position.z = 0.08;
  skyRiftGroup.add(innerTear);

  const monolithGeo = trackGeo(new THREE.OctahedronGeometry(0.95, 0));
  const monolithMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x141824,
      emissive: 0x16b8cc,
      emissiveIntensity: 0.42,
      roughness: 0.34,
      metalness: 0.72,
    })
  );
  const orbitingShards: Array<{ mesh: THREE.Mesh; radius: number; height: number; angle: number; speed: number }> = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(monolithGeo, monolithMat);
    const angle = (i / 8) * Math.PI * 2;
    const radius = 4.6 + (i % 3) * 1.4;
    const height = (i % 2 === 0 ? 1 : -1) * (1.2 + (i % 3) * 0.9);
    m.scale.set(0.55 + (i % 3) * 0.2, 1.55 + (i % 2) * 0.5, 0.45);
    skyRiftGroup.add(m);
    orbitingShards.push({ mesh: m, radius, height, angle, speed: 0.25 + (i % 3) * 0.1 });
  }
  group.add(skyRiftGroup);

  // Stylized Distant Night City Skyline (24 silhouette skyscrapers with glowing lit window grids)
  const winCanvas = document.createElement('canvas');
  winCanvas.width = 256;
  winCanvas.height = 512;
  const wCtx = winCanvas.getContext('2d')!;
  wCtx.fillStyle = '#0c111e';
  wCtx.fillRect(0, 0, 256, 512);
  for (let row = 0; row < 28; row++) {
    for (let col = 0; col < 8; col++) {
      const seed = (row * 31 + col * 17) % 19;
      if (seed < 7) continue;
      if (seed === 17) {
        wCtx.fillStyle = 'rgba(56, 232, 242, 0.72)';
      } else if (seed === 18) {
        wCtx.fillStyle = 'rgba(244, 63, 94, 0.62)';
      } else {
        const lum = 0.22 + (seed % 5) * 0.12;
        wCtx.fillStyle = `rgba(195, 218, 245, ${lum.toFixed(2)})`;
      }
      wCtx.fillRect(14 + col * 29, 10 + row * 17, 17, 8);
    }
  }
  const skylineWinTex = trackTex(new THREE.CanvasTexture(winCanvas));
  skylineWinTex.colorSpace = THREE.SRGBColorSpace;
  skylineWinTex.wrapS = THREE.RepeatWrapping;
  skylineWinTex.wrapT = THREE.RepeatWrapping;
  skylineWinTex.anisotropy = maxAniso;

  const skylineTowerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161d2e,
      map: skylineWinTex,
      emissive: 0x89b4e8,
      emissiveMap: skylineWinTex,
      emissiveIntensity: 0.78,
      roughness: 0.78,
      metalness: 0.28,
    })
  );
  const skylineCyanWinMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x38d9e8 })
  );
  const skylineRedWinMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xe62944 })
  );
  const skylineWarmWinMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xdce6f5 })
  );

  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2 + 0.12;
    const dist = 42 + (i % 4) * 10;
    const w = 6.5 + (i % 5) * 2.2;
    const h = 28 + ((i * 17) % 34);
    const d = 6.5 + ((i * 7) % 5) * 1.8;
    const bx = Math.sin(ang) * dist;
    const bz = Math.cos(ang) * dist;

    const tower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), skylineTowerMat);
    tower.position.set(bx, h * 0.5 - 24, bz);
    group.add(tower);

    // Subtle graphic architectural light band on tower crown
    const bandMat =
      i % 5 === 0 ? skylineRedWinMat : i % 3 === 0 ? skylineCyanWinMat : skylineWarmWinMat;
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.16, 0.45, d + 0.16)), bandMat);
    band.position.set(bx, h - 25.5, bz);
    group.add(band);
  }

  // Dynamic lighting rig for Spire 404 Rooftop (3 unshadowed PointLights)
  const riftLight = new THREE.PointLight(0x38e8f2, 6.4, 30, 1.45);
  riftLight.position.set(0, 6.2, -13.0);
  group.add(riftLight);

  const billboardLight = new THREE.PointLight(0xf4223a, 4.4, 24, 1.55);
  billboardLight.position.set(-11.5, 5.2, -4.5);
  group.add(billboardLight);

  const helipadFill = new THREE.PointLight(0xcbe6ff, 3.2, 28, 1.4);
  helipadFill.position.set(6.0, 7.0, 5.0);
  group.add(helipadFill);

  return {
    group,
    update(_dt, elapsed) {
      const pulse = 0.86 + Math.sin(elapsed * 2.8) * 0.16;
      riftPulseUniform.value = pulse;
      riftLight.intensity = 6.0 * pulse;
      tearMesh.scale.set(1 + Math.sin(elapsed * 3.4) * 0.04, 1 + Math.cos(elapsed * 2.6) * 0.03, 1);

      // Aviation warning beacon pulse
      const beaconOn = Math.sin(elapsed * 3.8) > -0.2 ? 2.8 : 0.45;
      beaconRedMat.emissiveIntensity = beaconOn;
      void beaconMeshes;

      for (const s of orbitingShards) {
        const a = s.angle + elapsed * s.speed;
        s.mesh.position.set(
          Math.cos(a) * s.radius,
          s.height + Math.sin(elapsed * 1.9 + s.angle) * 0.45,
          Math.sin(a) * 1.8
        );
        s.mesh.rotation.y = elapsed * 0.7 + s.angle;
        s.mesh.rotation.z = Math.sin(elapsed * 0.9 + s.angle) * 0.35;
      }
    },
    dispose() {
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      for (const t of ownedTex) t.dispose();
    },
  };
}
