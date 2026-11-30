import * as THREE from 'three';
import { URBAN_SUBWAY_BOUNDS, URBAN_SUBWAY_PILLARS } from './urbanSubwayPhysics';
import {
  applyUrbanStylizedShader,
  applyWetFloorReflectionShader,
} from './urbanStylizedShader';

export interface UrbanSceneEnvironment {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

function createSubwayPlatformTexture(maxAniso: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const r = document.createElement('canvas');
  r.width = size;
  r.height = size;
  const rctx = r.getContext('2d')!;

  ctx.fillStyle = '#252b36';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, size, size);

  // Subtle architectural transit granite pavers (4x4 grid)
  const step = size / 4;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const shade = 36 + ((gx * 7 + gy * 13) % 10);
      ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 13})`;
      ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);

      const rough = 165 + ((gx * 19 + gy * 11) % 55);
      rctx.fillStyle = `rgb(${rough}, ${rough}, ${rough})`;
      rctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
    }
  }

  ctx.strokeStyle = 'rgba(10, 13, 20, 0.85)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(5, 8);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(5, 8);
  roughnessMap.anisotropy = maxAniso;

  return { map, roughnessMap };
}

function createAnomalySignTexture(
  titleJp: string,
  subtitleEn: string,
  accentHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0e1118';
  ctx.fillRect(0, 0, 512, 256);

  // Diagonal crimson/charcoal hazard stripes matching concept sheet VISUAL STYLE panel
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 34);
  ctx.fillRect(0, 222, 512, 34);

  ctx.strokeStyle = '#e8ecf2';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 46, 484, 164);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = '900 78px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(titleJp, 256, 114);

  ctx.fillStyle = accentHex;
  ctx.font = '800 30px sans-serif';
  ctx.fillText(subtitleEn, 256, 178);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createSubwayWallTileTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#242a35';
  ctx.fillRect(0, 0, 512, 512);

  // Clean horizontal subway brick tile bands
  ctx.strokeStyle = 'rgba(12, 16, 23, 0.72)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    const offset = ((y / 32) % 2) * 32;
    for (let x = offset; x < 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 32);
      ctx.stroke();
    }
  }

  // Bold Line 04 crimson transit ribbon stripe
  ctx.fillStyle = '#cf1f34';
  ctx.fillRect(0, 176, 512, 36);
  ctx.fillStyle = '#e9edf2';
  ctx.fillRect(0, 212, 512, 10);

  // Dark transit dado base
  ctx.fillStyle = '#151923';
  ctx.fillRect(0, 355, 512, 157);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Builds Scene 2: LINE 04 — ABANDONED ANOMALY SUBWAY STATION.
 * Styled identically to SHADOWSTEP's Urban Supernatural concept sheet:
 * charcoal-slate tiles, crimson LINE 04 stripe & emergency strobes, yellow tactile edges,
 * composite halted metro car in the west track bay, glowing 異常区 ANOMALY ZONE billboards,
 * wet puddle reflections, and a fracturing cyan Rift tearing into the east tunnel wall.
 */
export function buildUrbanSubway(
  renderer: THREE.WebGLRenderer,
  contactShadowTex: THREE.CanvasTexture,
  castShadows: boolean
): UrbanSceneEnvironment {
  const group = new THREE.Group();
  group.name = 'UrbanSubway_Line04';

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

  const floorTex = createSubwayPlatformTexture(maxAniso);
  trackTex(floorTex.map);
  trackTex(floorTex.roughnessMap);
  const wallTex = trackTex(createSubwayWallTileTexture(maxAniso));
  const anomalySignTex = trackTex(createAnomalySignTexture('異常区', 'ANOMALY ZONE · LINE 04', '#dc2638', maxAniso));
  const cyanSignTex = trackTex(createAnomalySignTexture('SECTOR 04', 'TRANSIT CONTAINMENT', '#22d3ee', maxAniso));

  // Platform main slab
  const platformMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex.map,
      roughnessMap: floorTex.roughnessMap,
      roughness: 0.78,
      metalness: 0.08,
    })
  );
  applyUrbanStylizedShader(
    platformMat,
    {
      celBlend: 0.56,
      rimStrength: 0.08,
      rimColor: [0.68, 0.85, 0.98],
      specularBoost: 0.24,
      enableLightPools: true,
      enableArchAO: true,
      poolReceive: 1.0,
      riftPulseUniform,
    },
    'subway_floor'
  );

  const platformMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20.8, 0.9, 34.0)), platformMat);
  platformMesh.position.set(0, -0.45, 0);
  platformMesh.receiveShadow = true;
  group.add(platformMesh);

  // Tactile industrial yellow safety strips along West & East platform ledges
  const yellowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe3a829,
      roughness: 0.52,
      metalness: 0.14,
    })
  );
  applyUrbanStylizedShader(
    yellowMat,
    { celBlend: 0.45, rimStrength: 0.12, rimColor: [1, 0.9, 0.6], enableLightPools: true, riftPulseUniform },
    'subway_yellow'
  );
  const tactileGeo = trackGeo(new THREE.BoxGeometry(0.52, 0.03, 33.4));
  for (const side of [-1, 1] as const) {
    const strip = new THREE.Mesh(tactileGeo, yellowMat);
    strip.position.set(side * 9.95, 0.018, 0);
    group.add(strip);
  }

  // Wet platform puddles reflecting overhead fluorescent strips, crimson strobes & cyan rift
  const puddleAlphaCanvas = document.createElement('canvas');
  puddleAlphaCanvas.width = 256;
  puddleAlphaCanvas.height = 256;
  const pCtx = puddleAlphaCanvas.getContext('2d')!;
  pCtx.clearRect(0, 0, 256, 256);
  const drawBlob = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    pCtx.save();
    pCtx.translate(cx, cy);
    pCtx.scale(rx / 100, ry / 100);
    const g = pCtx.createRadialGradient(0, 0, 12, 0, 0, 100);
    g.addColorStop(0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.55, `rgba(255,255,255,${alpha * 0.65})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    pCtx.fillStyle = g;
    pCtx.beginPath();
    pCtx.arc(0, 0, 100, 0, Math.PI * 2);
    pCtx.fill();
    pCtx.restore();
  };
  drawBlob(128, 128, 92, 74, 0.92);
  drawBlob(92, 114, 60, 48, 0.72);
  drawBlob(166, 146, 56, 44, 0.68);
  const puddleAlphaTex = trackTex(new THREE.CanvasTexture(puddleAlphaCanvas));

  const wetMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0d1522,
      alphaMap: puddleAlphaTex,
      roughness: 0.08,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  applyWetFloorReflectionShader(wetMat, riftPulseUniform);

  const puddleSpecs = [
    { x: -1.8, z: 3.4, rx: 3.8, rz: 5.0, rot: 0.35 },
    { x: 2.8, z: -5.4, rx: 4.2, rz: 5.6, rot: -0.42 },
    { x: -3.2, z: -8.6, rx: 3.0, rz: 3.8, rot: 0.9 },
  ];
  const puddlePlaneGeo = trackGeo(new THREE.PlaneGeometry(2, 2));
  for (const p of puddleSpecs) {
    const disc = new THREE.Mesh(puddlePlaneGeo, wetMat);
    disc.rotation.x = -Math.PI / 2;
    disc.rotation.z = p.rot;
    disc.scale.set(p.rx, p.rz, 1);
    disc.position.set(p.x, 0.022, p.z);
    group.add(disc);
  }

  // Sunken railway beds on West (X = -13.6) and East (X = +13.6)
  const ballastMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x12151d, roughness: 0.94, metalness: 0.05 })
  );
  const railMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6f7c8f, roughness: 0.3, metalness: 0.85 })
  );
  const trackBedGeo = trackGeo(new THREE.BoxGeometry(6.4, 0.3, 35.0));
  const railGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.14, 34.4));
  for (const side of [-1, 1] as const) {
    const bed = new THREE.Mesh(trackBedGeo, ballastMat);
    bed.position.set(side * 13.6, -1.05, 0);
    group.add(bed);
    for (const rOff of [-0.95, 0.95]) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(side * 13.6 + rOff, -0.84, 0);
      group.add(rail);
    }
  }

  // Outer tiled subway tunnel walls & concrete vaulted ceiling
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wallTex,
      roughness: 0.72,
      metalness: 0.12,
    })
  );
  applyUrbanStylizedShader(
    wallMat,
    {
      celBlend: 0.52,
      rimStrength: 0.08,
      rimColor: [0.6, 0.78, 0.96],
      enableLightPools: true,
      enableArchAO: true,
      riftPulseUniform,
    },
    'subway_wall'
  );

  const sideWallGeo = trackGeo(new THREE.BoxGeometry(0.6, URBAN_SUBWAY_BOUNDS.ceilingY + 1.4, 35.0));
  const endWallGeo = trackGeo(new THREE.BoxGeometry(34.2, URBAN_SUBWAY_BOUNDS.ceilingY + 1.4, 0.6));
  const westWall = new THREE.Mesh(sideWallGeo, wallMat);
  westWall.position.set(-16.8, 2.2, 0);
  group.add(westWall);

  const eastWall = new THREE.Mesh(sideWallGeo, wallMat);
  eastWall.position.set(16.8, 2.2, 0);
  group.add(eastWall);

  const northWall = new THREE.Mesh(endWallGeo, wallMat);
  northWall.position.set(0, 2.2, -16.8);
  group.add(northWall);

  const southWall = new THREE.Mesh(endWallGeo, wallMat);
  southWall.position.set(0, 2.2, 16.8);
  southWall.userData.isIsometricCutaway = true;
  group.add(southWall);

  const ceilingMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x161b25, roughness: 0.88, metalness: 0.15 })
  );
  const ceilingMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(34.4, 0.5, 35.2)), ceilingMat);
  ceilingMesh.position.set(0, URBAN_SUBWAY_BOUNDS.ceilingY + 0.25, 0);
  ceilingMesh.userData.isIsometricCutaway = true;
  group.add(ceilingMesh);

  // Structural steel ceiling girders & fluorescent transit light strips
  const girderMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1f2532, roughness: 0.5, metalness: 0.65 })
  );
  const girderGeo = trackGeo(new THREE.BoxGeometry(33.2, 0.34, 0.42));
  const tubeGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.1, 4.2));
  const tubeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeaf6ff,
      emissive: 0xd6efff,
      emissiveIntensity: 2.35,
      roughness: 0.2,
    })
  );
  const redTubeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff3b52,
      emissive: 0xf4223a,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    })
  );

  for (const z of [-12.5, -4.2, 4.2, 12.5]) {
    const girder = new THREE.Mesh(girderGeo, girderMat);
    girder.position.set(0, URBAN_SUBWAY_BOUNDS.ceilingY - 0.18, z);
    girder.userData.isIsometricCutaway = true;
    group.add(girder);
  }

  for (const x of [-4.2, 4.2]) {
    for (const z of [-10.0, -2.0, 6.0]) {
      const strip = new THREE.Mesh(tubeGeo, x > 0 && z === -2.0 ? redTubeMat : tubeMat);
      strip.position.set(x, URBAN_SUBWAY_BOUNDS.ceilingY - 0.38, z);
      strip.userData.isIsometricCutaway = true;
      group.add(strip);
    }
  }

  // 6 structural platform columns (matching URBAN_SUBWAY_PILLARS 1:1) with LINE 04 bands & contact shadows
  const colMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2c3442, roughness: 0.64, metalness: 0.24 })
  );
  applyUrbanStylizedShader(
    colMat,
    { celBlend: 0.5, rimStrength: 0.14, rimColor: [0.72, 0.88, 1.0], enableLightPools: true, riftPulseUniform },
    'subway_col'
  );
  const colRedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcf1f34, roughness: 0.48, metalness: 0.22 })
  );
  const colBodyGeo = trackGeo(new THREE.BoxGeometry(0.86, URBAN_SUBWAY_BOUNDS.ceilingY, 0.86));
  const colBandGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.42, 0.92));
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    })
  );
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(2.3, 2.3));

  for (const p of URBAN_SUBWAY_PILLARS) {
    const col = new THREE.Mesh(colBodyGeo, colMat);
    col.position.set(p.x, URBAN_SUBWAY_BOUNDS.ceilingY * 0.5, p.z);
    col.castShadow = castShadows;
    col.receiveShadow = true;
    group.add(col);

    const band = new THREE.Mesh(colBandGeo, colRedMat);
    band.position.set(p.x, 2.25, p.z);
    group.add(band);

    const baseStrip = new THREE.Mesh(colBandGeo, yellowMat);
    baseStrip.scale.set(1.01, 0.42, 1.01);
    baseStrip.position.set(p.x, 0.22, p.z);
    group.add(baseStrip);

    const cs = new THREE.Mesh(shadowGeo, shadowMat);
    cs.rotation.x = -Math.PI / 2;
    cs.position.set(p.x, 0.015, p.z);
    group.add(cs);
  }

  // Stylized Composite Commuter Subway Train Car on West Track (9 distinct parts!)
  const trainGroup = new THREE.Group();
  trainGroup.name = 'HaltedMetroTrain';
  trainGroup.position.set(-13.3, -0.78, -1.2);

  const trainBodyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x262d3a, roughness: 0.42, metalness: 0.55 })
  );
  applyUrbanStylizedShader(
    trainBodyMat,
    { celBlend: 0.45, rimStrength: 0.18, rimColor: [0.85, 0.92, 1.0], enableLightPools: true, riftPulseUniform },
    'subway_train'
  );
  const trainTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd8dde6, roughness: 0.35, metalness: 0.4 })
  );
  const trainWindowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff4c5e,
      emissive: 0xd91c34,
      emissiveIntensity: 1.35,
      roughness: 0.14,
      metalness: 0.2,
    })
  );
  const headlightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xffeeb5 })
  );

  const trainHull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.0, 2.75, 22.0)), trainBodyMat);
  trainHull.position.set(0, 1.85, 0);
  trainGroup.add(trainHull);

  const trainRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 0.35, 21.6)), trainTrimMat);
  trainRoof.position.set(0, 3.35, 0);
  trainGroup.add(trainRoof);

  // Crimson transit livery stripe along car side
  const trainStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.06, 0.32, 22.02)), colRedMat);
  trainStripe.position.set(0, 1.32, 0);
  trainGroup.add(trainStripe);

  // Glowing crimson interior subway car windows
  const winGeo = trackGeo(new THREE.BoxGeometry(3.08, 0.88, 2.55));
  for (const wz of [-8.0, -4.0, 0.0, 4.0, 8.0]) {
    const w = new THREE.Mesh(winGeo, trainWindowMat);
    w.position.set(0, 2.28, wz);
    trainGroup.add(w);
  }

  // Roof HVAC pods
  const hvacGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.36, 2.8));
  for (const az of [-6.0, 0, 6.0]) {
    const pod = new THREE.Mesh(hvacGeo, girderMat);
    pod.position.set(0, 3.68, az);
    trainGroup.add(pod);
  }

  // Undercarriage bogies & headlights
  const bogieGeo = trackGeo(new THREE.BoxGeometry(2.4, 0.55, 3.2));
  for (const bz of [-7.2, 7.2]) {
    const bogie = new THREE.Mesh(bogieGeo, ballastMat);
    bogie.position.set(0, 0.32, bz);
    trainGroup.add(bogie);
  }
  for (const hx of [-0.85, 0.85]) {
    const lamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.24, 0.12)), headlightMat);
    lamp.position.set(hx, 1.35, 11.02);
    trainGroup.add(lamp);
  }
  group.add(trainGroup);

  // Tactical platform benches (matching URBAN_SUBWAY_WALLS colliders 1:1)
  const benchSeatGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.48, 2.55));
  const benchBackGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.55, 2.55));
  for (const b of [
    { x: -8.9, z: -3.5, side: -1 },
    { x: 8.9, z: 3.5, side: 1 },
  ]) {
    const seat = new THREE.Mesh(benchSeatGeo, girderMat);
    seat.position.set(b.x, 0.26, b.z);
    group.add(seat);
    const back = new THREE.Mesh(benchBackGeo, colRedMat);
    back.position.set(b.x + b.side * 0.45, 0.72, b.z);
    group.add(back);
  }

  // Graphic 異常区 / ANOMALY ZONE illuminated signs mounted flush on North & East tunnel walls
  const signGeo = trackGeo(new THREE.PlaneGeometry(5.6, 2.6));
  const signMatA = trackMat(
    new THREE.MeshBasicMaterial({ map: anomalySignTex })
  );
  const signMatB = trackMat(
    new THREE.MeshBasicMaterial({ map: cyanSignTex })
  );
  const northSign = new THREE.Mesh(signGeo, signMatA);
  northSign.position.set(0, 3.85, -16.42);
  group.add(northSign);

  const eastSign = new THREE.Mesh(signGeo, signMatA);
  eastSign.rotation.y = -Math.PI / 2;
  eastSign.position.set(16.42, 3.1, 4.2);
  group.add(eastSign);

  const westSign = new THREE.Mesh(signGeo, signMatB);
  westSign.rotation.y = Math.PI / 2;
  westSign.position.set(-16.42, 3.6, -10.5);
  group.add(westSign);

  // East Tunnel Cyan Rift Anomaly Breach + floating obsidian/concrete shards
  const riftCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7ef5ff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const riftPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.2, 4.4)), riftCoreMat);
  riftPlane.rotation.y = -Math.PI / 2;
  riftPlane.position.set(16.3, 2.1, -6.2);
  group.add(riftPlane);

  const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.45, 0));
  const shardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x151923,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.45,
      roughness: 0.38,
      metalness: 0.65,
    })
  );
  const shards: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(shardGeo, shardMat);
    const baseY = 1.1 + (i % 3) * 1.15;
    s.position.set(14.5 - (i % 2) * 0.9, baseY, -8.5 + i * 0.95);
    s.scale.set(0.6 + (i % 3) * 0.25, 1.2 + (i % 2) * 0.4, 0.55);
    group.add(s);
    shards.push({ mesh: s, baseY, phase: i * 1.1 });
  }

  // Balanced dynamic lighting budget (3 unshadowed PointLights)
  const riftLight = new THREE.PointLight(0x38e8f2, 5.2, 22, 1.55);
  riftLight.position.set(11.8, 2.5, -6.2);
  group.add(riftLight);

  const crimsonLight = new THREE.PointLight(0xf4223a, 4.2, 22, 1.6);
  crimsonLight.position.set(-9.5, 3.2, -1.5);
  group.add(crimsonLight);

  const coolOverhead = new THREE.PointLight(0xd9f0ff, 3.6, 26, 1.4);
  coolOverhead.position.set(0, 4.7, 3.0);
  group.add(coolOverhead);

  return {
    group,
    update(_dt, elapsed) {
      const pulse = 0.88 + Math.sin(elapsed * 3.2) * 0.14;
      riftPulseUniform.value = pulse;
      riftLight.intensity = 4.8 * pulse;
      crimsonLight.intensity = 3.6 + Math.sin(elapsed * 4.5) * 0.85;
      for (const s of shards) {
        s.mesh.position.y = s.baseY + Math.sin(elapsed * 2.1 + s.phase) * 0.24;
        s.mesh.rotation.y = elapsed * 0.85 + s.phase;
        s.mesh.rotation.x = Math.sin(elapsed * 0.7 + s.phase) * 0.3;
      }
    },
    dispose() {
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      for (const t of ownedTex) t.dispose();
    },
  };
}
