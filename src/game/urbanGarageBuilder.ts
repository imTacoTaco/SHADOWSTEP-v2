import * as THREE from 'three';
import {
  URBAN_GARAGE_BOUNDS,
  URBAN_GARAGE_CARS,
  URBAN_GARAGE_LANDMARKS,
  URBAN_GARAGE_PILLARS,
  type ParkedCarPlacement,
} from './urbanGaragePhysics';
import {
  applyUrbanStylizedShader,
  applyWetFloorReflectionShader,
} from './urbanStylizedShader';

export interface UrbanGarageEnvironment {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

interface FlickerFixture {
  tubeMat: THREE.MeshStandardMaterial;
  light?: THREE.PointLight;
  baseEmissive: number;
  baseLightIntensity: number;
  seed: number;
}

interface FloatingShard {
  mesh: THREE.Mesh;
  baseY: number;
  amp: number;
  speed: number;
  phase: number;
  rotSpeedX: number;
  rotSpeedY: number;
}

interface HazardLamp {
  mat: THREE.MeshBasicMaterial;
  phaseOffset: number;
}

function createGarageFloorTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Base deep stylized cool-slate concrete slab (cleaner contrast under fluorescent pools)
  cctx.fillStyle = '#29303c';
  cctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#dcdcdc';
  rctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Subtle troweled concrete tonal & roughness variation (deterministic pseudo-random)
  let seed = 4131;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 38;
    const delta = (rand() - 0.5) * 18;
    const shade = Math.round(42 + delta);
    cctx.fillStyle = `rgba(${shade}, ${shade + 6}, ${shade + 14}, 0.16)`;
    cctx.beginPath();
    cctx.arc(x, y, r, 0, Math.PI * 2);
    cctx.fill();

    const rShade = Math.round(176 + (rand() - 0.5) * 76);
    rctx.fillStyle = `rgba(${rShade}, ${rShade}, ${rShade}, 0.28)`;
    rctx.beginPath();
    rctx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    rctx.fill();
  }

  // Subtle tire-wear & oil-dampened streaks (higher specular contrast in roughnessMap)
  for (let i = 0; i < 18; i++) {
    const y = rand() * size;
    const w = 90 + rand() * 230;
    const x = rand() * size;
    cctx.fillStyle = 'rgba(18, 22, 29, 0.22)';
    cctx.fillRect(x, y, w, 12 + rand() * 14);
    rctx.fillStyle = 'rgba(92, 92, 92, 0.36)';
    rctx.fillRect(x, y, w, 12 + rand() * 14);
  }

  // Crisp saw-cut concrete expansion joints (2x2 slab grid per tile)
  const step = size / 2;
  cctx.strokeStyle = 'rgba(11, 14, 20, 0.86)';
  cctx.lineWidth = 3.5;
  bctx.strokeStyle = 'rgba(16, 16, 16, 0.95)';
  bctx.lineWidth = 3.5;
  for (let k = 0; k <= 2; k++) {
    const p = k * step;
    cctx.beginPath();
    cctx.moveTo(0, p);
    cctx.lineTo(size, p);
    cctx.moveTo(p, 0);
    cctx.lineTo(p, size);
    cctx.stroke();

    bctx.beginPath();
    bctx.moveTo(0, p);
    bctx.lineTo(size, p);
    bctx.moveTo(p, 0);
    bctx.lineTo(p, size);
    bctx.stroke();
  }

  // Fine aggregate grain speckles on bump map
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const g = rand() > 0.5 ? 156 : 96;
    bctx.fillStyle = `rgba(${g}, ${g}, ${g}, 0.35)`;
    bctx.fillRect(x, y, 2, 2);
  }

  // Hairline structural cracks in a few slab corners
  cctx.strokeStyle = 'rgba(20, 22, 26, 0.45)';
  cctx.lineWidth = 1.4;
  bctx.strokeStyle = 'rgba(40, 40, 40, 0.55)';
  bctx.lineWidth = 1.4;
  for (let c = 0; c < 6; c++) {
    let cx = rand() * size;
    let cy = rand() * size;
    cctx.beginPath();
    bctx.beginPath();
    cctx.moveTo(cx, cy);
    bctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 38;
      cy += (rand() - 0.5) * 38;
      cctx.lineTo(cx, cy);
      bctx.lineTo(cx, cy);
    }
    cctx.stroke();
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(7, 7.5);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(7, 7.5);
  roughnessMap.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(7, 7.5);
  bumpMap.anisotropy = maxAniso;

  return { map, roughnessMap, bumpMap };
}

function createGarageWallTexture(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;

  // Upper poured concrete (deeper cool charcoal-slate for dramatic bay contrast)
  ctx.fillStyle = '#303743';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  // Darker lower wainscot band (contemporary urban garage dado)
  ctx.fillStyle = '#191e28';
  ctx.fillRect(0, h * 0.66, w, h * 0.34);

  // Crisp industrial yellow painted safety stripe at waist height
  ctx.fillStyle = '#d69d2c';
  ctx.fillRect(0, h * 0.635, w, 14);
  ctx.fillStyle = '#12151d';
  ctx.fillRect(0, h * 0.66, w, 6);

  // Horizontal poured-concrete formwork lift seams & form-tie holes
  ctx.strokeStyle = 'rgba(20, 23, 28, 0.45)';
  ctx.lineWidth = 2;
  bctx.strokeStyle = 'rgba(35, 35, 35, 0.7)';
  bctx.lineWidth = 2;
  for (let y = 64; y < h; y += 96) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(w, y);
    bctx.stroke();

    for (let x = 48; x < w; x += 128) {
      ctx.fillStyle = 'rgba(18, 20, 24, 0.55)';
      ctx.beginPath();
      ctx.arc(x, y - 34, 3.5, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = '#303030';
      bctx.beginPath();
      bctx.arc(x, y - 34, 4, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  // Subtle vertical rainwater seepage streaks & damp grime on concrete walls
  for (let s = 0; s < 9; s++) {
    const sx = (s * 61 + 23) % w;
    const sw = 10 + (s % 4) * 7;
    const sh = 140 + (s % 3) * 95;
    const seepGrad = ctx.createLinearGradient(0, 0, 0, sh);
    seepGrad.addColorStop(0, 'rgba(14, 18, 24, 0.34)');
    seepGrad.addColorStop(1, 'rgba(14, 18, 24, 0)');
    ctx.fillStyle = seepGrad;
    ctx.fillRect(sx, 0, sw, sh);
  }

  // Subtle damp water staining near floor base and upper soffit
  const botGrad = ctx.createLinearGradient(0, h * 0.82, 0, h);
  botGrad.addColorStop(0, 'rgba(12, 15, 19, 0)');
  botGrad.addColorStop(1, 'rgba(12, 15, 19, 0.55)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, h * 0.82, w, h * 0.18);

  const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.2);
  topGrad.addColorStop(0, 'rgba(14, 17, 22, 0.52)');
  topGrad.addColorStop(1, 'rgba(14, 17, 22, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, w, h * 0.2);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(4, 1);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.repeat.set(4, 1);
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function createPillarTexture(bayCode: string, maxAniso: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Cast concrete body (crisp cool architectural concrete separating from dark dado)
  ctx.fillStyle = '#404856';
  ctx.fillRect(0, 0, w, h);

  // Subtle graphic concrete paneling & tonal variation
  for (let i = 0; i < 40; i++) {
    const shade = 54 + ((i * 19) % 18);
    ctx.fillStyle = `rgba(${shade}, ${shade + 6}, ${shade + 14}, 0.24)`;
    ctx.fillRect((i * 47) % w, (i * 83) % h, 52, 34);
  }

  // Lower dark rubberized bumper base with deep ground-contact shading
  ctx.fillStyle = '#161a22';
  ctx.fillRect(0, h * 0.78, w, h * 0.22);

  // Punchy industrial yellow/charcoal hazard stripe band (matches concept sheet B2 columns)
  const bandTop = h * 0.62;
  const bandH = h * 0.16;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, bandTop, w, bandH);
  ctx.clip();
  ctx.fillStyle = '#e0a528';
  ctx.fillRect(0, bandTop, w, bandH);
  ctx.fillStyle = '#141820';
  for (let x = -bandH; x < w + bandH; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, bandTop + bandH);
    ctx.lineTo(x + 20, bandTop + bandH);
    ctx.lineTo(x + 20 + bandH * 0.75, bandTop);
    ctx.lineTo(x + bandH * 0.75, bandTop);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Dark painted bay-identifier header plate with crisp graphic border
  ctx.fillStyle = '#19222f';
  ctx.fillRect(14, h * 0.36, w - 28, 94);
  ctx.strokeStyle = 'rgba(232, 236, 244, 0.48)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(16, h * 0.36 + 2, w - 32, 90);

  // Stenciled sector + bay code
  ctx.fillStyle = '#eceff5';
  ctx.font = '800 44px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(bayCode, w / 2, h * 0.36 + 38);

  ctx.fillStyle = '#9db7cf';
  ctx.font = '700 18px "Inter", system-ui, sans-serif';
  ctx.fillText('LEVEL B2', w / 2, h * 0.36 + 74);

  // Subtle vertical grime/AO gradient at top & bottom of column shaft
  const footAo = ctx.createLinearGradient(0, h * 0.86, 0, h);
  footAo.addColorStop(0, 'rgba(8, 10, 15, 0)');
  footAo.addColorStop(1, 'rgba(8, 10, 15, 0.55)');
  ctx.fillStyle = footAo;
  ctx.fillRect(0, h * 0.86, w, h * 0.14);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createFloorNumberTexture(label: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(214, 210, 198, 0.68)';
  ctx.font = '700 68px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createArrowMarkingTexture(
  kind: 'straight' | 'exit_left' | 'slow',
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  if (kind === 'slow') {
    ctx.fillStyle = 'rgba(208, 164, 78, 0.56)';
    ctx.font = '800 72px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SLOW', 128, 128);
  } else {
    ctx.fillStyle = 'rgba(218, 214, 202, 0.54)';
    ctx.beginPath();
    ctx.moveTo(128, 24);
    ctx.lineTo(192, 108);
    ctx.lineTo(152, 108);
    ctx.lineTo(152, 224);
    ctx.lineTo(104, 224);
    ctx.lineTo(104, 108);
    ctx.lineTo(64, 108);
    ctx.closePath();
    ctx.fill();

    if (kind === 'exit_left') {
      ctx.fillStyle = 'rgba(208, 164, 78, 0.64)';
      ctx.font = '800 34px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EXIT', 128, 250);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createSignTexture(
  text: string,
  subtext: string,
  bgHex: string,
  fgHex: string,
  borderHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (subtext) {
    ctx.font = '800 58px "Inter", system-ui, sans-serif';
    ctx.fillText(text, 256, 62);
    ctx.font = '600 28px "Inter", system-ui, sans-serif';
    ctx.globalAlpha = 0.85;
    ctx.fillText(subtext, 256, 118);
  } else {
    ctx.font = '800 84px "Inter", system-ui, sans-serif';
    ctx.fillText(text, 256, 84);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createWetPuddleTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = size;
  alphaCanvas.height = size;
  const actx = alphaCanvas.getContext('2d')!;

  // Cool wet-slate absorption base (dynamic tube/cyan/crimson reflections are computed in shader)
  cctx.fillStyle = '#172334';
  cctx.fillRect(0, 0, size, size);

  // Subtle damp cool sheen gradient so puddles read like reflective wet concrete rather than opaque oil
  const sheen = cctx.createRadialGradient(128, 128, 14, 128, 128, 120);
  sheen.addColorStop(0, 'rgba(30, 44, 64, 0.85)');
  sheen.addColorStop(0.6, 'rgba(20, 31, 46, 0.74)');
  sheen.addColorStop(1, 'rgba(13, 21, 33, 0.55)');
  cctx.fillStyle = sheen;
  cctx.fillRect(0, 0, size, size);

  // Organic irregular puddle alpha silhouette with softly feathered damp edges
  actx.clearRect(0, 0, size, size);
  const blobs: Array<[number, number, number, number, number]> = [
    [126, 128, 86, 62, 0.72],
    [82, 116, 54, 44, 0.58],
    [168, 138, 56, 38, 0.62],
    [118, 168, 46, 34, 0.52],
    [156, 94, 42, 30, 0.48],
  ];
  for (const [bx, by, rx, ry, alpha] of blobs) {
    actx.save();
    actx.translate(bx, by);
    actx.scale(1, ry / rx);
    const grad = actx.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.58, `rgba(255, 255, 255, ${alpha * 0.65})`);
    grad.addColorStop(0.84, `rgba(255, 255, 255, ${alpha * 0.22})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    actx.fillStyle = grad;
    actx.beginPath();
    actx.arc(0, 0, rx, 0, Math.PI * 2);
    actx.fill();
    actx.restore();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;
  const alphaMap = new THREE.CanvasTexture(alphaCanvas);
  return { map, alphaMap };
}

function createFixtureHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(220, 242, 255, 0.62)');
  grad.addColorStop(0.4, 'rgba(165, 212, 242, 0.22)');
  grad.addColorStop(1, 'rgba(120, 175, 220, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCorrugatedShutterTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#363d47';
  ctx.fillRect(0, 0, w, h);

  // Horizontal interlocking steel rolling-shutter slats
  for (let y = 0; y < h; y += 16) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, y, w, 3);
    ctx.fillStyle = 'rgba(10, 12, 16, 0.52)';
    ctx.fillRect(0, y + 12, w, 4);
  }
  // Vertical guide rails & faint grime gradient
  ctx.fillStyle = 'rgba(15, 18, 22, 0.45)';
  ctx.fillRect(0, 0, 18, h);
  ctx.fillRect(w - 18, 0, 18, h);

  // Bottom yellow/black caution bar on rolling gate
  const barY = h - 26;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, barY, w, 26);
  ctx.clip();
  ctx.fillStyle = '#b9832c';
  ctx.fillRect(0, barY, w, 26);
  ctx.fillStyle = '#181c22';
  for (let x = -30; x < w + 30; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + 22, h);
    ctx.lineTo(x + 36, barY);
    ctx.lineTo(x + 14, barY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createRiftFractureDecalTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Distorted, impossible dark shadows pooling asymmetrically out from the anomaly base
  const shadowTendrils: Array<[number, number, number]> = [
    [-0.45, 245, 34],
    [0.62, 215, 26],
    [2.15, 240, 38],
    [3.38, 225, 28],
    [4.65, 195, 24],
  ];
  for (const [ang, len, spread] of shadowTendrils) {
    const ex = cx + Math.cos(ang) * len;
    const ey = cy + Math.sin(ang) * len;
    const grad = ctx.createLinearGradient(cx, cy, ex, ey);
    grad.addColorStop(0, 'rgba(4, 7, 12, 0.82)');
    grad.addColorStop(0.55, 'rgba(6, 10, 16, 0.44)');
    grad.addColorStop(1, 'rgba(6, 10, 16, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang + 1.57) * 14, cy + Math.sin(ang + 1.57) * 14);
    ctx.quadraticCurveTo(
      cx + Math.cos(ang + 0.14) * (len * 0.56),
      cy + Math.sin(ang + 0.14) * (len * 0.56),
      ex + Math.cos(ang + 1.57) * spread,
      ey + Math.sin(ang + 1.57) * spread
    );
    ctx.lineTo(ex - Math.cos(ang + 1.57) * (spread * 0.65), ey - Math.sin(ang + 1.57) * (spread * 0.65));
    ctx.lineTo(cx - Math.cos(ang + 1.57) * 14, cy - Math.sin(ang + 1.57) * 14);
    ctx.closePath();
    ctx.fill();
  }

  // Soft dark scorched/warped concrete epicenter
  const coreHalo = ctx.createRadialGradient(cx, cy, 10, cx, cy, 170);
  coreHalo.addColorStop(0, 'rgba(6, 14, 20, 0.94)');
  coreHalo.addColorStop(0.36, 'rgba(18, 52, 62, 0.48)');
  coreHalo.addColorStop(0.7, 'rgba(8, 14, 20, 0.18)');
  coreHalo.addColorStop(1, 'rgba(8, 14, 20, 0)');
  ctx.fillStyle = coreHalo;
  ctx.beginPath();
  ctx.arc(cx, cy, 170, 0, Math.PI * 2);
  ctx.fill();

  // Branching hairline supernatural cyan fractures radiating from core
  const branches = [
    [0.18, 220],
    [0.92, 195],
    [1.76, 232],
    [2.52, 185],
    [3.28, 224],
    [4.12, 190],
    [4.92, 222],
    [5.66, 178],
  ];

  for (let b = 0; b < branches.length; b++) {
    const [baseAng, maxR] = branches[b];
    const pts: Array<[number, number]> = [[cx, cy]];
    let ang = baseAng;
    let r = 0;
    for (let s = 1; s <= 7; s++) {
      r = (s / 7) * maxR;
      ang += Math.sin(b * 3.1 + s * 2.3) * 0.15;
      pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
    }

    // Outer faint cyan bleed
    ctx.strokeStyle = 'rgba(82, 217, 226, 0.36)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();

    // Inner hairline luminous fissure
    ctx.strokeStyle = 'rgba(176, 248, 255, 0.88)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();

    // Sub-fork midway
    if (pts.length >= 5) {
      const [fx, fy] = pts[3];
      const subAng = ang + (b % 2 === 0 ? 0.52 : -0.52);
      ctx.strokeStyle = 'rgba(82, 217, 226, 0.48)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(subAng) * 58, fy + Math.sin(subAng) * 58);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Builds a composite contemporary parked vehicle (12+ distinct parts across chassis,
 * cabin greenhouse, tinted glass, wheels/rims, headlights/taillights, mirrors, bumper trim).
 * Local forward axis is +Z so yaw = Math.PI/2 points the nose +X toward the center aisle.
 */
function createParkedCar(
  spec: ParkedCarPlacement,
  contactShadowTex: THREE.CanvasTexture,
  castShadow: boolean,
  disposables: Array<{ dispose: () => void }>,
  hazardLamps: HazardLamp[],
  riftPulseUniform: { value: number }
): THREE.Group {
  const car = new THREE.Group();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.paintHex,
    roughness: 0.28,
    metalness: 0.62,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.55,
  });
  applyUrbanStylizedShader(
    paintMat,
    {
      celBlend: 0.38,
      rimStrength: 0.38,
      rimColor: [0.72, 0.84, 0.98],
      specularBoost: 0.52,
      enableLightPools: true,
      poolReceive: 1.25,
      riftPulseUniform,
    },
    'car_paint'
  );
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1019,
    roughness: 0.05,
    metalness: 0.32,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.1,
  });
  applyUrbanStylizedShader(
    glassMat,
    {
      celBlend: 0.25,
      rimStrength: 0.40,
      rimColor: [0.74, 0.88, 1.0],
      specularBoost: 0.58,
      enableLightPools: true,
      poolReceive: 0.85,
      riftPulseUniform,
    },
    'car_glass'
  );
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x13171e,
    roughness: 0.84,
    metalness: 0.14,
  });
  applyUrbanStylizedShader(
    trimMat,
    { celBlend: 0.38, rimStrength: 0.10, rimColor: [0.42, 0.50, 0.64], enableLightPools: true, poolReceive: 0.6, riftPulseUniform },
    'car_trim'
  );
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0e1116,
    roughness: 0.92,
    metalness: 0.03,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xb2bcc9,
    roughness: 0.22,
    metalness: 0.88,
    envMapIntensity: 1.45,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xe6f0f8,
    emissive: 0xaad0e6,
    emissiveIntensity: 0.24,
    roughness: 0.1,
    metalness: 0.1,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x8f1c25,
    emissive: 0xd92232,
    emissiveIntensity: spec.hazardsOn ? 0.85 : 0.32,
    roughness: 0.16,
    metalness: 0.1,
  });
  disposables.push(paintMat, glassMat, trimMat, tireMat, rimMat, headlightMat, taillightMat);

  const length = spec.bodyStyle === 'suv' ? 4.45 : spec.bodyStyle === 'hatchback' ? 4.1 : 4.35;
  const width = spec.bodyStyle === 'suv' ? 1.94 : 1.84;
  const halfL = length / 2;
  const beltY = spec.bodyStyle === 'suv' ? 0.96 : 0.86;
  const roofY = spec.bodyStyle === 'suv' ? 1.62 : 1.42;

  // 1. Sculpted side-profile lower hull via ExtrudeGeometry (extruded along X)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-halfL, 0.28);
  hullShape.lineTo(halfL, 0.28);
  hullShape.lineTo(halfL - 0.08, 0.62);
  hullShape.lineTo(halfL - 0.22, beltY - 0.08);
  hullShape.lineTo(-halfL + 0.18, beltY);
  hullShape.lineTo(-halfL + 0.04, 0.68);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: width - 0.08,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  hullGeo.translate(0, 0, -(width - 0.08) / 2);
  // ExtrudeGeometry builds in XY extruded along Z; rotate so profile runs along Z and width spans X!
  hullGeo.rotateY(-Math.PI / 2);
  disposables.push(hullGeo);
  const hullMesh = new THREE.Mesh(hullGeo, paintMat);
  hullMesh.castShadow = castShadow;
  hullMesh.receiveShadow = true;
  car.add(hullMesh);

  // 2. Sculpted upper cabin greenhouse (tapered roof & sloped windshield/rear hatch)
  const cabinShape = new THREE.Shape();
  const frontGlassZ = spec.bodyStyle === 'suv' ? 0.88 : 0.92;
  const frontRoofZ = spec.bodyStyle === 'suv' ? 0.34 : 0.24;
  const rearRoofZ = spec.bodyStyle === 'sedan' ? -0.92 : spec.bodyStyle === 'suv' ? -1.68 : -1.42;
  const rearGlassZ = spec.bodyStyle === 'sedan' ? -1.56 : spec.bodyStyle === 'suv' ? -1.96 : -1.82;
  cabinShape.moveTo(rearGlassZ, beltY - 0.04);
  cabinShape.lineTo(frontGlassZ, beltY - 0.04);
  cabinShape.lineTo(frontRoofZ, roofY);
  cabinShape.lineTo(rearRoofZ, roofY);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: width - 0.34,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  cabinGeo.translate(0, 0, -(width - 0.34) / 2);
  cabinGeo.rotateY(-Math.PI / 2);
  disposables.push(cabinGeo);
  const cabinMesh = new THREE.Mesh(cabinGeo, paintMat);
  cabinMesh.castShadow = castShadow;
  cabinMesh.receiveShadow = true;
  car.add(cabinMesh);

  // 3. Glossy tinted window wrap inset slightly proud of cabin sides/front/back
  const glassGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: width - 0.3,
    bevelEnabled: false,
  });
  glassGeo.translate(0, 0, -(width - 0.3) / 2);
  glassGeo.rotateY(-Math.PI / 2);
  disposables.push(glassGeo);
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.scale.set(1.01, 0.84, 0.96);
  glassMesh.position.y = beltY * 0.14;
  car.add(glassMesh);

  // 4. Front & rear matte dark bumper fascias + grille
  const bumperGeo = new THREE.BoxGeometry(width + 0.04, 0.26, 0.22);
  disposables.push(bumperGeo);
  const frontBumper = new THREE.Mesh(bumperGeo, trimMat);
  frontBumper.position.set(0, 0.38, halfL - 0.04);
  car.add(frontBumper);
  const rearBumper = new THREE.Mesh(bumperGeo, trimMat);
  rearBumper.position.set(0, 0.4, -halfL + 0.04);
  car.add(rearBumper);

  const grilleGeo = new THREE.BoxGeometry(width * 0.56, 0.18, 0.08);
  disposables.push(grilleGeo);
  const grille = new THREE.Mesh(grilleGeo, trimMat);
  grille.position.set(0, 0.6, halfL + 0.02);
  car.add(grille);

  // 5. Headlights & taillight housings
  const lampGeo = new THREE.BoxGeometry(0.36, 0.13, 0.08);
  disposables.push(lampGeo);
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(lampGeo, headlightMat);
    hl.position.set(sx * (width * 0.34), 0.65, halfL - 0.01);
    car.add(hl);

    const tl = new THREE.Mesh(lampGeo, taillightMat);
    tl.position.set(sx * (width * 0.34), 0.72, -halfL + 0.01);
    car.add(tl);

    // Side mirrors
    const mirrorGeo = new THREE.BoxGeometry(0.18, 0.1, 0.13);
    disposables.push(mirrorGeo);
    const mirror = new THREE.Mesh(mirrorGeo, paintMat);
    mirror.position.set(sx * (width * 0.5 + 0.05), beltY + 0.06, frontRoofZ + 0.24);
    car.add(mirror);
  }

  // Optional amber hazard blinker lamps on the crooked hatchback near the anomaly
  if (spec.hazardsOn) {
    const hazMat = new THREE.MeshBasicMaterial({ color: 0xe69832 });
    disposables.push(hazMat);
    const hazGeo = new THREE.BoxGeometry(0.16, 0.1, 0.09);
    disposables.push(hazGeo);
    for (const sx of [-1, 1]) {
      const fHaz = new THREE.Mesh(hazGeo, hazMat);
      fHaz.position.set(sx * (width * 0.43), 0.65, halfL + 0.01);
      car.add(fHaz);
      const rHaz = new THREE.Mesh(hazGeo, hazMat);
      rHaz.position.set(sx * (width * 0.43), 0.72, -halfL - 0.01);
      car.add(rHaz);
    }
    hazardLamps.push({ mat: hazMat, phaseOffset: 0.4 });
  }

  // 6. 4 Rubber tires + metallic alloy rims
  const wheelR = spec.bodyStyle === 'suv' ? 0.36 : 0.33;
  const tireGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.24, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelR * 0.58, wheelR * 0.58, 0.26, 12);
  rimGeo.rotateZ(Math.PI / 2);
  disposables.push(tireGeo, rimGeo);

  const wheelAxleZ = [halfL - 0.84, -halfL + 0.84];
  for (const wz of wheelAxleZ) {
    for (const sx of [-1, 1]) {
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.position.set(sx * (width * 0.48), wheelR, wz);
      tire.castShadow = castShadow;
      car.add(tire);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.set(sx * (width * 0.485), wheelR, wz);
      car.add(rim);
    }
  }

  // 7. Grounded radial contact shadow beneath vehicle chassis (deeper shadow grounding)
  const shadowGeo = new THREE.PlaneGeometry(width + 1.05, length + 1.05);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  });
  disposables.push(shadowGeo, shadowMat);
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.017;
  car.add(shadowPlane);

  car.position.set(spec.x, 0, spec.z);
  car.rotation.y = spec.yaw;
  return car;
}

/**
 * Builds the isolated M7.5A Underground Parking Garage ("Sector B2") scene.
 * Purely procedural, lightweight, reusable geometries & materials, aligned 1:1 with urbanGaragePhysics.ts.
 */
export function buildUrbanGarage(
  renderer: THREE.WebGLRenderer,
  contactShadowTex: THREE.CanvasTexture,
  castShadow: boolean
): UrbanGarageEnvironment {
  const group = new THREE.Group();
  group.name = 'urban_parking_garage_b2';

  const disposables: Array<{ dispose: () => void }> = [];
  const flickerFixtures: FlickerFixture[] = [];
  const floatingShards: FloatingShard[] = [];
  const hazardLamps: HazardLamp[] = [];
  const riftPulseUniform = { value: 1.0 };

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const { minX, maxX, minZ, maxZ, ceilingY } = URBAN_GARAGE_BOUNDS;
  const width = maxX - minX; // 32m
  const depth = maxZ - minZ; // 34m

  // === SHARED STYLIZED MATERIALS (M7.5C MATERIAL SEPARATION + ANALYTIC POOLS & ARCH AO) ===
  const floorTex = createGarageFloorTextures(maxAniso);
  disposables.push(floorTex.map, floorTex.roughnessMap, floorTex.bumpMap);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: floorTex.map,
    roughnessMap: floorTex.roughnessMap,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.028,
    roughness: 0.82,
    metalness: 0.06,
    envMapIntensity: 0.65,
  });
  applyUrbanStylizedShader(
    floorMat,
    {
      celBlend: 0.44,
      rimStrength: 0.06,
      rimColor: [0.58, 0.72, 0.88],
      specularBoost: 0.34,
      enableLightPools: true,
      enableArchAO: true,
      poolReceive: 1.15,
      riftPulseUniform,
    },
    'floor'
  );

  const wallTex = createGarageWallTexture(maxAniso);
  disposables.push(wallTex.map, wallTex.bumpMap);
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wallTex.map,
    bumpMap: wallTex.bumpMap,
    bumpScale: 0.032,
    roughness: 0.90,
    metalness: 0.04,
  });
  applyUrbanStylizedShader(
    wallMat,
    {
      celBlend: 0.46,
      rimStrength: 0.08,
      rimColor: [0.50, 0.62, 0.78],
      enableLightPools: true,
      enableArchAO: true,
      poolReceive: 0.75,
      riftPulseUniform,
    },
    'wall'
  );

  const rawConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x2c333f,
    roughness: 0.91,
    metalness: 0.05,
  });
  applyUrbanStylizedShader(
    rawConcreteMat,
    {
      celBlend: 0.46,
      rimStrength: 0.14,
      rimColor: [0.58, 0.70, 0.86],
      enableLightPools: true,
      enableArchAO: true,
      poolReceive: 0.85,
      riftPulseUniform,
    },
    'raw_concrete'
  );
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x161b24,
    roughness: 0.95,
    metalness: 0.04,
  });
  applyUrbanStylizedShader(
    ceilingMat,
    {
      celBlend: 0.42,
      rimStrength: 0.04,
      rimColor: [0.42, 0.52, 0.68],
      enableLightPools: false,
      enableArchAO: true,
      riftPulseUniform,
    },
    'ceiling'
  );
  const ductMetalMat = new THREE.MeshStandardMaterial({
    color: 0x626d7d,
    roughness: 0.34,
    metalness: 0.78,
    envMapIntensity: 1.45,
  });
  applyUrbanStylizedShader(
    ductMetalMat,
    {
      celBlend: 0.34,
      rimStrength: 0.24,
      rimColor: [0.76, 0.86, 0.98],
      specularBoost: 0.46,
      enableLightPools: true,
      poolReceive: 0.72,
      riftPulseUniform,
    },
    'duct_metal'
  );
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x1a202a,
    roughness: 0.42,
    metalness: 0.74,
    envMapIntensity: 1.25,
  });
  applyUrbanStylizedShader(
    darkIronMat,
    {
      celBlend: 0.36,
      rimStrength: 0.20,
      rimColor: [0.62, 0.74, 0.88],
      specularBoost: 0.38,
      enableLightPools: true,
      poolReceive: 0.68,
      riftPulseUniform,
    },
    'dark_iron'
  );
  const sprinklerPipeMat = new THREE.MeshStandardMaterial({
    color: 0xa42230,
    roughness: 0.36,
    metalness: 0.46,
    envMapIntensity: 1.35,
  });
  applyUrbanStylizedShader(
    sprinklerPipeMat,
    {
      celBlend: 0.36,
      rimStrength: 0.22,
      rimColor: [0.95, 0.36, 0.42],
      specularBoost: 0.42,
      enableLightPools: true,
      poolReceive: 0.75,
      riftPulseUniform,
    },
    'sprinkler_red'
  );
  const hazardYellowMat = new THREE.MeshStandardMaterial({
    color: 0xdca229,
    roughness: 0.54,
    metalness: 0.16,
  });
  applyUrbanStylizedShader(
    hazardYellowMat,
    {
      celBlend: 0.42,
      rimStrength: 0.18,
      rimColor: [0.96, 0.78, 0.34],
      enableLightPools: true,
      poolReceive: 0.9,
      riftPulseUniform,
    },
    'hazard_yellow'
  );
  // Floor road markings upgraded to lit stylized StandardMaterials so they sit naturally inside light pools & shadows
  const paintLineWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xd9dde6,
    roughness: 0.78,
    metalness: 0.03,
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  applyUrbanStylizedShader(
    paintLineWhiteMat,
    {
      celBlend: 0.40,
      rimStrength: 0.04,
      rimColor: [0.7, 0.78, 0.9],
      enableLightPools: true,
      enableArchAO: true,
      poolReceive: 1.15,
      riftPulseUniform,
    },
    'paint_line_w'
  );
  const paintLineYellowMat = new THREE.MeshStandardMaterial({
    color: 0xe3a82c,
    roughness: 0.72,
    metalness: 0.04,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  applyUrbanStylizedShader(
    paintLineYellowMat,
    {
      celBlend: 0.40,
      rimStrength: 0.05,
      rimColor: [0.96, 0.78, 0.34],
      enableLightPools: true,
      enableArchAO: true,
      poolReceive: 1.15,
      riftPulseUniform,
    },
    'paint_line_y'
  );
  disposables.push(
    floorMat,
    wallMat,
    rawConcreteMat,
    ceilingMat,
    ductMetalMat,
    darkIronMat,
    sprinklerPipeMat,
    hazardYellowMat,
    paintLineWhiteMat,
    paintLineYellowMat
  );

  // === 1. CONCRETE FLOOR & ENCLOSED CEILING SLAB ===
  const floorGeo = new THREE.PlaneGeometry(width + 1.2, depth + 1.2);
  disposables.push(floorGeo);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  const ceilingGeo = new THREE.PlaneGeometry(width + 2, depth + 8);
  disposables.push(ceilingGeo);
  const ceilingMesh = new THREE.Mesh(ceilingGeo, ceilingMat);
  ceilingMesh.rotation.x = Math.PI / 2;
  ceilingMesh.position.set(0, ceilingY, -2);
  ceilingMesh.userData.isIsometricCutaway = true;
  group.add(ceilingMesh);

  // === 2. PERIMETER POURED CONCRETE WALLS ===
  const addWall = (w: number, h: number, d: number, x: number, y: number, z: number, cutaway = false) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = castShadow;
    if (cutaway) mesh.userData.isIsometricCutaway = true;
    group.add(mesh);
  };
  // South, West, East full walls
  addWall(width + 1.2, ceilingY, 0.8, 0, ceilingY / 2, maxZ + 0.1, true);
  addWall(0.8, ceilingY, depth + 1.2, minX - 0.3, ceilingY / 2, 0);
  addWall(0.8, ceilingY, depth + 1.2, maxX + 0.3, ceilingY / 2, 0);
  // North wall flanking the Concrete Exit Ramp throat (X: -5.5 .. +0.7 open)
  addWall(10.8, ceilingY, 0.8, -10.9, ceilingY / 2, -16.6);
  addWall(15.6, ceilingY, 0.8, 8.5, ceilingY / 2, -16.6);

  // === 3. 8 COMPOSITE REINFORCED CONCRETE COLUMNS WITH BAY MARKERS & HAZARD BANDS ===
  const bayCodes = ['B2-01', 'B2-02', 'B2-03', 'B2-04', 'B2-05', 'B2-06', 'R-01', 'R-02'];
  const basePlinthGeo = new THREE.BoxGeometry(1.16, 0.32, 1.16);
  const capitalGeo = new THREE.BoxGeometry(1.42, 0.38, 1.42);
  const shaftGeo = new THREE.BoxGeometry(0.92, ceilingY - 0.64, 0.92);
  const cornerGuardGeo = new THREE.BoxGeometry(0.08, 1.35, 0.08);
  const pillarShadowGeo = new THREE.PlaneGeometry(2.35, 2.35);
  const pillarShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  disposables.push(basePlinthGeo, capitalGeo, shaftGeo, cornerGuardGeo, pillarShadowGeo, pillarShadowMat);

  URBAN_GARAGE_PILLARS.forEach((p, idx) => {
    const colGroup = new THREE.Group();
    colGroup.position.set(p.x, 0, p.z);

    const colTex = createPillarTexture(bayCodes[idx] ?? `B2-0${idx + 1}`, maxAniso);
    const colMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: colTex,
      roughness: 0.84,
      metalness: 0.06,
    });
    applyUrbanStylizedShader(
      colMat,
      {
        celBlend: 0.45,
        rimStrength: 0.16,
        rimColor: [0.62, 0.76, 0.92],
        enableLightPools: true,
        enableArchAO: true,
        poolReceive: 0.95,
        riftPulseUniform,
      },
      'pillar'
    );
    disposables.push(colTex, colMat);

    // Grounded architectural contact shadow beneath concrete pillar plinth
    const pShadow = new THREE.Mesh(pillarShadowGeo, pillarShadowMat);
    pShadow.rotation.x = -Math.PI / 2;
    pShadow.position.y = 0.013;
    colGroup.add(pShadow);

    const plinth = new THREE.Mesh(basePlinthGeo, rawConcreteMat);
    plinth.position.y = 0.16;
    plinth.receiveShadow = true;
    colGroup.add(plinth);

    const shaft = new THREE.Mesh(shaftGeo, colMat);
    shaft.position.y = 0.32 + (ceilingY - 0.64) / 2;
    shaft.castShadow = castShadow;
    shaft.receiveShadow = true;
    colGroup.add(shaft);

    const cap = new THREE.Mesh(capitalGeo, rawConcreteMat);
    cap.position.y = ceilingY - 0.19;
    colGroup.add(cap);

    // Steel angle-iron corner guards on lower shaft
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const guard = new THREE.Mesh(cornerGuardGeo, darkIronMat);
        guard.position.set(sx * 0.45, 0.98, sz * 0.45);
        colGroup.add(guard);
      }
    }

    group.add(colGroup);
  });

  // === 4. CEILING CONCRETE BEAMS, HVAC DUCTWORK & FIRE SPRINKLER PIPES ===
  const beamXs = [-8.6, 0, 8.6];
  const beamZs = [9.0, 0.5, -8.0, -15.2];

  const transBeamGeo = new THREE.BoxGeometry(width + 0.6, 0.58, 0.62);
  const longBeamGeo = new THREE.BoxGeometry(0.56, 0.48, depth + 0.6);
  disposables.push(transBeamGeo, longBeamGeo);

  for (const bz of beamZs) {
    const beam = new THREE.Mesh(transBeamGeo, rawConcreteMat);
    beam.position.set(0, ceilingY - 0.29, bz);
    beam.userData.isIsometricCutaway = true;
    group.add(beam);
  }
  for (const bx of beamXs) {
    const beam = new THREE.Mesh(longBeamGeo, rawConcreteMat);
    beam.position.set(bx, ceilingY - 0.24, 0);
    beam.userData.isIsometricCutaway = true;
    group.add(beam);
  }

  // Galvanized rectangular HVAC air ducts + mounting straps along X = ±6.4
  const ductGeo = new THREE.BoxGeometry(0.76, 0.36, depth - 2.4);
  const strapGeo = new THREE.BoxGeometry(0.84, 0.42, 0.1);
  disposables.push(ductGeo, strapGeo);
  for (const dx of [-6.4, 6.4]) {
    const duct = new THREE.Mesh(ductGeo, ductMetalMat);
    duct.position.set(dx, ceilingY - 0.52, -0.4);
    duct.userData.isIsometricCutaway = true;
    group.add(duct);
    for (let sz = -13; sz <= 13; sz += 5.2) {
      const strap = new THREE.Mesh(strapGeo, darkIronMat);
      strap.position.set(dx, ceilingY - 0.52, sz);
      strap.userData.isIsometricCutaway = true;
      group.add(strap);
    }
  }

  // Red overhead fire-sprinkler main pipes along X = ±2.9
  const pipeGeo = new THREE.CylinderGeometry(0.065, 0.065, depth - 2.0, 8);
  pipeGeo.rotateX(Math.PI / 2);
  disposables.push(pipeGeo);
  for (const px of [-2.9, 2.9]) {
    const pipe = new THREE.Mesh(pipeGeo, sprinklerPipeMat);
    pipe.position.set(px, ceilingY - 0.42, -0.4);
    pipe.userData.isIsometricCutaway = true;
    group.add(pipe);
  }

  // === 5. INDUSTRIAL FLUORESCENT FIXTURES (WITH SUBTLE SELECTIVE FLICKER) ===
  const housingGeo = new THREE.BoxGeometry(0.36, 0.1, 2.6);
  const tubeGeo = new THREE.CylinderGeometry(0.032, 0.032, 2.44, 8);
  tubeGeo.rotateX(Math.PI / 2);
  const rodGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.44, 6);
  disposables.push(housingGeo, tubeGeo, rodGeo);

  const fixtureSpecs: Array<{
    x: number;
    z: number;
    flicker: boolean;
    dim?: boolean;
    seed: number;
  }> = [
    { x: -4.4, z: 11.2, flicker: false, seed: 1.1 },
    { x: 4.4, z: 11.2, flicker: false, seed: 2.3 },
    { x: -4.4, z: 4.7, flicker: false, seed: 3.7 },
    { x: 4.4, z: 4.7, flicker: true, seed: 5.2 },
    { x: -4.4, z: -3.7, flicker: true, seed: 8.4 },
    { x: 4.4, z: -3.7, flicker: false, seed: 10.1 },
    { x: -4.4, z: -11.6, flicker: false, seed: 12.6 },
    { x: 4.4, z: -11.6, flicker: true, dim: true, seed: 16.9 },
    { x: -12.4, z: 0.5, flicker: false, dim: true, seed: 19.2 },
    { x: 12.4, z: 0.5, flicker: false, dim: true, seed: 22.8 },
  ];

  // Intentional localized cinematic PointLights (strictly preserving the 4-light GPU budget!)
  // Positioned cleanly below fluorescent bays (never colliding with the center ceiling beam)
  const aisleFrontLight = new THREE.PointLight(0xdaf0ff, 12.5, 16.0, 1.85);
  aisleFrontLight.position.set(2.2, ceilingY - 0.95, 7.6);
  group.add(aisleFrontLight);

  const aisleCombatLight = new THREE.PointLight(0xe4f5ff, 15.5, 17.0, 1.8);
  aisleCombatLight.position.set(-2.0, ceilingY - 0.95, -0.4);
  group.add(aisleCombatLight);

  const riftCyanLight = new THREE.PointLight(0x32e4f4, 15.5, 18.0, 1.65);
  riftCyanLight.position.set(
    URBAN_GARAGE_LANDMARKS.riftPos.x,
    2.1,
    URBAN_GARAGE_LANDMARKS.riftPos.z + 0.8
  );
  group.add(riftCyanLight);

  // Restrained crimson emergency accent light on east/mid flank (concept-sheet red bounce)
  const emergencyRedLight = new THREE.PointLight(0xe6243a, 12.0, 17.0, 1.75);
  emergencyRedLight.position.set(10.8, 3.15, -6.2);
  group.add(emergencyRedLight);

  const fixtureHaloTex = createFixtureHaloTexture();
  const fixtureHaloGeo = new THREE.PlaneGeometry(1.75, 3.35);
  const fixtureHaloMat = new THREE.MeshBasicMaterial({
    map: fixtureHaloTex,
    color: 0xd6efff,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  disposables.push(fixtureHaloTex, fixtureHaloGeo, fixtureHaloMat);

  fixtureSpecs.forEach((f, idx) => {
    const fGroup = new THREE.Group();
    fGroup.position.set(f.x, ceilingY - 0.42, f.z);

    const housing = new THREE.Mesh(housingGeo, darkIronMat);
    fGroup.add(housing);

    for (const rz of [-0.95, 0.95]) {
      const rod = new THREE.Mesh(rodGeo, darkIronMat);
      rod.position.set(0, 0.22, rz);
      fGroup.add(rod);
    }

    const baseEmissive = f.dim ? 1.2 : 2.65;
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0xf2fbff,
      emissive: f.dim ? 0x8fb8cc : 0xdaf3ff,
      emissiveIntensity: baseEmissive,
      roughness: 0.16,
      metalness: 0.04,
    });
    disposables.push(tubeMat);

    for (const tx of [-0.08, 0.08]) {
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.position.set(tx, -0.06, 0);
      fGroup.add(tube);
    }

    if (!f.dim) {
      const halo = new THREE.Mesh(fixtureHaloGeo, fixtureHaloMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = -0.11;
      fGroup.add(halo);
    }

    if (f.flicker) {
      flickerFixtures.push({
        tubeMat,
        light: idx === 4 ? aisleCombatLight : undefined,
        baseEmissive,
        baseLightIntensity: idx === 4 ? 15.5 : 0,
        seed: f.seed,
      });
    }

    fGroup.userData.isIsometricCutaway = true;
    group.add(fGroup);
  });

  // === 6. PARKING LINES, NUMBERED STALLS, WHEEL STOPS & DIRECTIONAL MARKINGS ===
  const stallStripeGeo = new THREE.PlaneGeometry(5.3, 0.13);
  const wheelStopGeo = new THREE.BoxGeometry(0.24, 0.14, 1.95);
  const numberDecalGeo = new THREE.PlaneGeometry(1.1, 1.1);
  disposables.push(stallStripeGeo, wheelStopGeo, numberDecalGeo);

  // West parking bays (01..08) and East parking bays (09..16)
  const bayZs = [11.8, 8.3, 4.8, 1.3, -2.2, -5.7, -9.2, -12.7];
  // Boundary stripes between stalls
  const stripeZs = [13.55, 10.05, 6.55, 3.05, -0.45, -3.95, -7.45, -10.95, -14.45];

  for (const sz of stripeZs) {
    // Skip West stripe right across Service Entrance threshold (Z = -10.6)
    if (Math.abs(sz + 10.95) > 0.2) {
      const wLine = new THREE.Mesh(stallStripeGeo, paintLineWhiteMat);
      wLine.rotation.x = -Math.PI / 2;
      wLine.position.set(-12.95, 0.014, sz);
      group.add(wLine);
    }
    // Skip East stripe across Emergency Exit safe zone (Z = -1.6)
    if (Math.abs(sz + 0.45) > 0.2 && Math.abs(sz + 3.95) > 0.2) {
      const eLine = new THREE.Mesh(stallStripeGeo, paintLineWhiteMat);
      eLine.rotation.x = -Math.PI / 2;
      eLine.position.set(12.95, 0.014, sz);
      group.add(eLine);
    }
  }

  // Stall numbers & concrete wheel stops
  bayZs.forEach((bz, i) => {
    const westNum = String(i + 1).padStart(2, '0');
    const eastNum = String(i + 9).padStart(2, '0');

    // West stalls (skip stall 07 in front of Service Entrance)
    if (i !== 6) {
      const wTex = createFloorNumberTexture(westNum, maxAniso);
      const wMat = new THREE.MeshStandardMaterial({
        map: wTex,
        roughness: 0.80,
        metalness: 0.02,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      applyUrbanStylizedShader(
        wMat,
        { celBlend: 0.4, rimStrength: 0.03, rimColor: [0.6, 0.7, 0.85], enableLightPools: true, enableArchAO: true, poolReceive: 1.1, riftPulseUniform },
        'floor_decal'
      );
      disposables.push(wTex, wMat);
      const wNum = new THREE.Mesh(numberDecalGeo, wMat);
      wNum.rotation.x = -Math.PI / 2;
      wNum.rotation.z = -Math.PI / 2;
      wNum.position.set(-10.1, 0.015, bz);
      group.add(wNum);

      const curb = new THREE.Mesh(wheelStopGeo, rawConcreteMat);
      curb.position.set(-15.05, 0.07, bz);
      group.add(curb);
    }

    // East stalls (skip stall 13 in front of Emergency Exit)
    if (i !== 4) {
      const eTex = createFloorNumberTexture(eastNum, maxAniso);
      const eMat = new THREE.MeshStandardMaterial({
        map: eTex,
        roughness: 0.80,
        metalness: 0.02,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      applyUrbanStylizedShader(
        eMat,
        { celBlend: 0.4, rimStrength: 0.03, rimColor: [0.6, 0.7, 0.85], enableLightPools: true, enableArchAO: true, poolReceive: 1.1, riftPulseUniform },
        'floor_decal'
      );
      disposables.push(eTex, eMat);
      const eNum = new THREE.Mesh(numberDecalGeo, eMat);
      eNum.rotation.x = -Math.PI / 2;
      eNum.rotation.z = Math.PI / 2;
      eNum.position.set(10.1, 0.015, bz);
      group.add(eNum);

      const curb = new THREE.Mesh(wheelStopGeo, rawConcreteMat);
      curb.position.set(15.05, 0.07, bz);
      group.add(curb);
    }
  });

  // Central aisle dashed yellow divider line & edge lane stripes
  const centerDashGeo = new THREE.PlaneGeometry(0.16, 2.0);
  const edgeLineGeo = new THREE.PlaneGeometry(0.13, 27.6);
  disposables.push(centerDashGeo, edgeLineGeo);
  for (let cz = -12.0; cz <= 12.0; cz += 3.8) {
    const dash = new THREE.Mesh(centerDashGeo, paintLineYellowMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.014, cz);
    group.add(dash);
  }
  for (const ex of [-9.45, 9.45]) {
    const edge = new THREE.Mesh(edgeLineGeo, paintLineWhiteMat);
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(ex, 0.014, -0.5);
    group.add(edge);
  }

  // Directional pavement arrows & SLOW stencil
  const arrowStraightTex = createArrowMarkingTexture('straight', maxAniso);
  const arrowExitTex = createArrowMarkingTexture('exit_left', maxAniso);
  const slowTex = createArrowMarkingTexture('slow', maxAniso);
  disposables.push(arrowStraightTex, arrowExitTex, slowTex);

  const arrowGeo = new THREE.PlaneGeometry(2.2, 2.8);
  disposables.push(arrowGeo);
  const placeDecal = (tex: THREE.CanvasTexture, x: number, z: number, rotZ = 0, scale = 1) => {
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.03,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    applyUrbanStylizedShader(
      mat,
      { celBlend: 0.4, rimStrength: 0.03, rimColor: [0.65, 0.75, 0.88], enableLightPools: true, enableArchAO: true, poolReceive: 1.15, riftPulseUniform },
      'floor_decal'
    );
    disposables.push(mat);
    const m = new THREE.Mesh(arrowGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotZ;
    m.scale.setScalar(scale);
    m.position.set(x, 0.016, z);
    group.add(m);
  };
  placeDecal(arrowStraightTex, -2.5, 5.2, 0, 1.0);
  placeDecal(arrowExitTex, -2.5, -9.8, 0, 1.05);
  placeDecal(arrowStraightTex, 2.5, 1.2, Math.PI, 0.95);
  placeDecal(slowTex, 0.0, 12.6, 0, 1.15);

  // Yellow safety hatched zones in front of Service Entrance & Emergency Exit
  const hatchBarGeo = new THREE.PlaneGeometry(2.6, 0.16);
  disposables.push(hatchBarGeo);
  for (let i = 0; i < 6; i++) {
    const hW = new THREE.Mesh(hatchBarGeo, paintLineYellowMat);
    hW.rotation.x = -Math.PI / 2;
    hW.rotation.z = Math.PI / 4;
    hW.position.set(-14.2, 0.015, -12.2 + i * 0.65);
    group.add(hW);

    const hE = new THREE.Mesh(hatchBarGeo, paintLineYellowMat);
    hE.rotation.x = -Math.PI / 2;
    hE.rotation.z = -Math.PI / 4;
    hE.position.set(14.2, 0.015, -3.2 + i * 0.65);
    group.add(hE);
  }

  // === 7. STYLIZED WET-FLOOR HIGHLIGHTS (CAMERA-REACTIVE FLUORESCENT, CRIMSON & CYAN REFLECTIONS) ===
  const puddleTex = createWetPuddleTextures(maxAniso);
  disposables.push(puddleTex.map, puddleTex.alphaMap);
  const wetPuddleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: puddleTex.map,
    alphaMap: puddleTex.alphaMap,
    roughness: 0.04,
    metalness: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.3,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  applyWetFloorReflectionShader(wetPuddleMat, riftPulseUniform);
  disposables.push(wetPuddleMat);

  const puddleGeo = new THREE.PlaneGeometry(1, 1);
  disposables.push(puddleGeo);
  const puddles: Array<{ x: number; z: number; sx: number; sz: number; rot: number }> = [
    { x: -2.4, z: -13.9, sx: 6.4, sz: 3.2, rot: 0.1 }, // Drainage runoff below ramp grate
    { x: 3.0, z: -10.4, sx: 6.2, sz: 5.0, rot: -0.32 }, // Damp sheen catching cyan rift & crimson reflection
    { x: -5.2, z: -1.8, sx: 4.4, sz: 2.8, rot: 0.36 }, // Pipe drip near west aisle
    { x: 2.1, z: 3.4, sx: 5.2, sz: 3.0, rot: -0.18 }, // Mid-aisle fluorescent & crimson sheen
    { x: -3.4, z: 7.2, sx: 3.8, sz: 2.4, rot: 0.52 }, // Subtle foreground catch-light
  ];
  for (const pd of puddles) {
    const pMesh = new THREE.Mesh(puddleGeo, wetPuddleMat);
    pMesh.rotation.x = -Math.PI / 2;
    pMesh.rotation.z = pd.rot;
    pMesh.scale.set(pd.sx, pd.sz, 1);
    pMesh.position.set(pd.x, 0.02, pd.z);
    group.add(pMesh);
  }

  // === 8. 4 PARKED PERIMETER CARS (COMPOSITE MULTI-PART VEHICLES) ===
  for (const carSpec of URBAN_GARAGE_CARS) {
    const car = createParkedCar(
      carSpec,
      contactShadowTex,
      castShadow,
      disposables,
      hazardLamps,
      riftPulseUniform
    );
    group.add(car);
  }

  // === 9. LANDMARK A: CONCRETE EXIT RAMP (NORTH, X: -5.4 .. +0.6, Z: -16 .. -24) ===
  const rampGroup = new THREE.Group();
  // Sloped concrete ramp slab
  const rampDeckGeo = new THREE.BoxGeometry(6.0, 0.28, 8.6);
  disposables.push(rampDeckGeo);
  const rampDeck = new THREE.Mesh(rampDeckGeo, floorMat);
  rampDeck.position.set(-2.4, 0.72, -20.1);
  rampDeck.rotation.x = 0.205;
  rampDeck.receiveShadow = true;
  rampGroup.add(rampDeck);

  // Side retaining curbs & concrete ramp walls
  const rampWallGeo = new THREE.BoxGeometry(0.6, 5.2, 8.8);
  disposables.push(rampWallGeo);
  for (const rx of [-5.75, 0.95]) {
    const rw = new THREE.Mesh(rampWallGeo, wallMat);
    rw.position.set(rx, 2.6, -20.4);
    rampGroup.add(rw);
  }

  // Drainage trench grate across base of ramp (Z = -15.8)
  const grateGeo = new THREE.BoxGeometry(5.8, 0.05, 0.56);
  disposables.push(grateGeo);
  const grate = new THREE.Mesh(grateGeo, darkIronMat);
  grate.position.set(-2.4, 0.025, -15.85);
  rampGroup.add(grate);

  // Overhead MAX HEIGHT 2.1M clearance bar hanging high above ramp throat (clear of enemy nameplates)
  const clearanceTex = createSignTexture(
    'MAX HEIGHT 2.1M',
    'EXIT TO STREET LEVEL',
    '#c9922c',
    '#14171d',
    '#14171d',
    maxAniso
  );
  const clearanceMat = new THREE.MeshStandardMaterial({
    map: clearanceTex,
    roughness: 0.45,
    metalness: 0.15,
  });
  disposables.push(clearanceTex, clearanceMat);
  const clearanceBarGeo = new THREE.BoxGeometry(4.4, 0.36, 0.12);
  disposables.push(clearanceBarGeo);
  const clearanceBar = new THREE.Mesh(clearanceBarGeo, clearanceMat);
  clearanceBar.position.set(-2.4, 4.02, -15.7);
  rampGroup.add(clearanceBar);
  for (const cx of [-4.2, -0.6]) {
    const chain = new THREE.Mesh(rodGeo, darkIronMat);
    chain.scale.set(1.2, 2.0, 1.2);
    chain.position.set(cx, 4.62, -15.7);
    rampGroup.add(chain);
  }

  // Ribbed galvanized security shutter gate partway up ramp (Z = -19.2) with pale night-city spill above
  const shutterTex = createCorrugatedShutterTexture(maxAniso);
  const shutterMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: shutterTex,
    roughness: 0.38,
    metalness: 0.72,
    envMapIntensity: 1.35,
  });
  applyUrbanStylizedShader(
    shutterMat,
    {
      celBlend: 0.38,
      rimStrength: 0.16,
      rimColor: [0.66, 0.78, 0.94],
      specularBoost: 0.38,
      enableLightPools: true,
      enableArchAO: true,
      poolReceive: 0.8,
      riftPulseUniform,
    },
    'shutter'
  );
  disposables.push(shutterTex, shutterMat);
  const shutterGeo = new THREE.BoxGeometry(6.0, 2.75, 0.18);
  disposables.push(shutterGeo);
  const shutter = new THREE.Mesh(shutterGeo, shutterMat);
  shutter.position.set(-2.4, 2.02, -19.25);
  rampGroup.add(shutter);

  const upperSpillGeo = new THREE.PlaneGeometry(5.8, 1.35);
  const upperSpillMat = new THREE.MeshBasicMaterial({
    color: 0x455c78,
    transparent: true,
    opacity: 0.62,
  });
  disposables.push(upperSpillGeo, upperSpillMat);
  const upperSpill = new THREE.Mesh(upperSpillGeo, upperSpillMat);
  upperSpill.position.set(-2.4, 4.12, -19.4);
  rampGroup.add(upperSpill);
  group.add(rampGroup);

  // Suspended corridor wayfinding blade signs visible from the central gameplay camera
  const exitBladeTex = createSignTexture('EXIT →', 'STAIRWELL B2', '#0e291c', '#6ff0a4', '#39b86e', maxAniso);
  const exitBladeMat = new THREE.MeshStandardMaterial({
    map: exitBladeTex,
    emissive: 0x2ec26f,
    emissiveMap: exitBladeTex,
    emissiveIntensity: 1.45,
    roughness: 0.3,
  });
  const svcBladeTex = createSignTexture('← SERVICE', 'UTILITY · B2', '#1d222b', '#e2b76e', '#b8822e', maxAniso);
  const svcBladeMat = new THREE.MeshStandardMaterial({
    map: svcBladeTex,
    emissive: 0xb87c2e,
    emissiveMap: svcBladeTex,
    emissiveIntensity: 0.65,
    roughness: 0.38,
  });
  const bladeGeo = new THREE.BoxGeometry(1.55, 0.42, 0.12);
  disposables.push(exitBladeTex, exitBladeMat, svcBladeTex, svcBladeMat, bladeGeo);

  const exitBlade = new THREE.Mesh(bladeGeo, exitBladeMat);
  exitBlade.position.set(7.4, 4.02, -7.85);
  group.add(exitBlade);

  const svcBlade = new THREE.Mesh(bladeGeo, svcBladeMat);
  svcBlade.position.set(-7.4, 4.02, -7.85);
  group.add(svcBlade);

  // === 10. LANDMARK B: SERVICE ENTRANCE (WEST WALL, X = -15.9, Z = -10.6) ===
  const serviceGroup = new THREE.Group();
  serviceGroup.position.set(minX + 0.08, 0, URBAN_GARAGE_LANDMARKS.serviceEntrance.z);

  const svcFrameGeo = new THREE.BoxGeometry(0.28, 2.85, 2.75);
  const svcDoorGeo = new THREE.BoxGeometry(0.16, 2.58, 1.16);
  const breakerGeo = new THREE.BoxGeometry(0.32, 1.15, 0.85);
  const bollardGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.05, 10);
  disposables.push(svcFrameGeo, svcDoorGeo, breakerGeo, bollardGeo);

  const svcFrame = new THREE.Mesh(svcFrameGeo, darkIronMat);
  svcFrame.position.set(0.05, 1.42, 0);
  serviceGroup.add(svcFrame);

  for (const dz of [-0.62, 0.62]) {
    const door = new THREE.Mesh(svcDoorGeo, ductMetalMat);
    door.position.set(0.14, 1.29, dz);
    serviceGroup.add(door);
  }

  // Service sign placard & amber caged bulkhead lamp above lintel
  const svcSignTex = createSignTexture(
    'SERVICE',
    'UTILITY · LEVEL B2',
    '#20252d',
    '#e0c694',
    '#c28a30',
    maxAniso
  );
  const svcSignMat = new THREE.MeshStandardMaterial({ map: svcSignTex, roughness: 0.5 });
  disposables.push(svcSignTex, svcSignMat);
  const svcSignGeo = new THREE.BoxGeometry(0.08, 0.44, 1.45);
  disposables.push(svcSignGeo);
  const svcSign = new THREE.Mesh(svcSignGeo, svcSignMat);
  svcSign.position.set(0.16, 3.16, 0);
  serviceGroup.add(svcSign);

  const bulkheadGeo = new THREE.SphereGeometry(0.14, 10, 8);
  const bulkheadMat = new THREE.MeshStandardMaterial({
    color: 0xf4c37d,
    emissive: 0xdf9438,
    emissiveIntensity: 2.2,
    roughness: 0.25,
  });
  disposables.push(bulkheadGeo, bulkheadMat);
  const bulkhead = new THREE.Mesh(bulkheadGeo, bulkheadMat);
  bulkhead.position.set(0.24, 3.62, 0);
  serviceGroup.add(bulkhead);

  // Electrical breaker box & safety bollards
  const breaker = new THREE.Mesh(breakerGeo, darkIronMat);
  breaker.position.set(0.22, 1.55, -2.05);
  serviceGroup.add(breaker);
  for (const bz of [-1.72, 1.72]) {
    const bol = new THREE.Mesh(bollardGeo, hazardYellowMat);
    bol.position.set(0.75, 0.525, bz);
    serviceGroup.add(bol);
  }
  group.add(serviceGroup);

  // === 11. LANDMARK C: EMERGENCY EXIT (EAST WALL, X = +15.9, Z = -1.6) ===
  const exitGroup = new THREE.Group();
  exitGroup.position.set(maxX - 0.08, 0, URBAN_GARAGE_LANDMARKS.emergencyExit.z);

  const exitFrameGeo = new THREE.BoxGeometry(0.26, 2.65, 1.65);
  const exitDoorGeo = new THREE.BoxGeometry(0.16, 2.42, 1.28);
  const pushBarGeo = new THREE.BoxGeometry(0.12, 0.08, 0.92);
  const extBoxGeo = new THREE.BoxGeometry(0.22, 0.72, 0.34);
  disposables.push(exitFrameGeo, exitDoorGeo, pushBarGeo, extBoxGeo);

  const exitFrame = new THREE.Mesh(exitFrameGeo, darkIronMat);
  exitFrame.position.set(-0.05, 1.32, 0);
  exitGroup.add(exitFrame);

  const exitDoorMat = new THREE.MeshStandardMaterial({
    color: 0x262f3b,
    roughness: 0.46,
    metalness: 0.48,
    envMapIntensity: 1.2,
  });
  applyUrbanStylizedShader(
    exitDoorMat,
    { celBlend: 0.38, rimStrength: 0.16, rimColor: [0.6, 0.75, 0.88], enableLightPools: true, poolReceive: 0.85, riftPulseUniform },
    'exit_door'
  );
  disposables.push(exitDoorMat);
  const exitDoor = new THREE.Mesh(exitDoorGeo, exitDoorMat);
  exitDoor.position.set(-0.14, 1.21, 0);
  exitGroup.add(exitDoor);

  const pushBar = new THREE.Mesh(pushBarGeo, ductMetalMat);
  pushBar.position.set(-0.24, 1.05, 0);
  exitGroup.add(pushBar);

  // Illuminated green EXIT box sign (iconic contemporary cue!)
  const exitSignTex = createSignTexture('EXIT', '', '#0d2b1d', '#6ef0a4', '#3ec97a', maxAniso);
  const exitSignMat = new THREE.MeshStandardMaterial({
    map: exitSignTex,
    emissive: 0x32c874,
    emissiveMap: exitSignTex,
    emissiveIntensity: 1.85,
    roughness: 0.25,
  });
  disposables.push(exitSignTex, exitSignMat);
  const exitSignGeo = new THREE.BoxGeometry(0.14, 0.36, 0.92);
  disposables.push(exitSignGeo);
  const exitSign = new THREE.Mesh(exitSignGeo, exitSignMat);
  exitSign.position.set(-0.22, 2.98, 0);
  exitGroup.add(exitSign);

  // Red fire-extinguisher wall cabinet next to stairwell door + restrained crimson emergency beacon lens
  const extBox = new THREE.Mesh(extBoxGeo, sprinklerPipeMat);
  extBox.position.set(-0.18, 1.38, 1.35);
  exitGroup.add(extBox);

  const emergencyBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xff4254,
    emissive: 0xe61e34,
    emissiveIntensity: 2.3,
    roughness: 0.2,
    metalness: 0.05,
  });
  const emergencyBeaconGeo = new THREE.BoxGeometry(0.10, 0.14, 0.24);
  disposables.push(emergencyBeaconMat, emergencyBeaconGeo);
  const emergencyBeacon = new THREE.Mesh(emergencyBeaconGeo, emergencyBeaconMat);
  emergencyBeacon.position.set(-0.20, 2.38, 1.35);
  exitGroup.add(emergencyBeacon);
  group.add(exitGroup);

  // === 12. MEMORABLE SUPERNATURAL LANDMARK: THE B2 RIFT FRACTURE ===
  const riftGroup = new THREE.Group();
  const rp = URBAN_GARAGE_LANDMARKS.riftPos;
  riftGroup.position.set(rp.x, 0, rp.z);

  // 12a. Radiating cyan hairline fractures + organic distorted impossible shadows on cracked concrete
  const riftDecalTex = createRiftFractureDecalTexture(maxAniso);
  const riftDecalMat = new THREE.MeshBasicMaterial({
    map: riftDecalTex,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const riftDecalGeo = new THREE.PlaneGeometry(8.8, 8.8);
  disposables.push(riftDecalTex, riftDecalMat, riftDecalGeo);
  const riftDecal = new THREE.Mesh(riftDecalGeo, riftDecalMat);
  riftDecal.rotation.x = -Math.PI / 2;
  riftDecal.position.y = 0.026;
  riftGroup.add(riftDecal);

  // 12b. Asymmetrical jagged spatial fracture (dark void inner tear + restrained luminous cyan rim)
  const tearShape = new THREE.Shape();
  tearShape.moveTo(-0.04, 0.08);
  tearShape.lineTo(0.22, 0.62);
  tearShape.lineTo(0.05, 1.24);
  tearShape.lineTo(0.38, 1.92);
  tearShape.lineTo(0.14, 2.68);
  tearShape.lineTo(0.28, 3.45);
  tearShape.lineTo(-0.06, 4.18);
  tearShape.lineTo(-0.18, 3.22);
  tearShape.lineTo(-0.04, 2.48);
  tearShape.lineTo(-0.34, 1.66);
  tearShape.lineTo(-0.12, 0.92);
  tearShape.closePath();

  const innerVoidShape = new THREE.Shape();
  innerVoidShape.moveTo(-0.02, 0.25);
  innerVoidShape.lineTo(0.11, 0.78);
  innerVoidShape.lineTo(0.01, 1.32);
  innerVoidShape.lineTo(0.19, 1.94);
  innerVoidShape.lineTo(0.04, 2.68);
  innerVoidShape.lineTo(-0.05, 3.65);
  innerVoidShape.lineTo(-0.1, 2.55);
  innerVoidShape.lineTo(-0.18, 1.68);
  innerVoidShape.lineTo(-0.05, 0.96);
  innerVoidShape.closePath();

  const tearGeo = new THREE.ShapeGeometry(tearShape);
  const innerVoidGeo = new THREE.ShapeGeometry(innerVoidShape);
  const tearCoreMat = new THREE.MeshBasicMaterial({
    color: 0x6ae4ee,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const tearOuterMat = new THREE.MeshBasicMaterial({
    color: 0x26859b,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const tearVoidMat = new THREE.MeshBasicMaterial({
    color: 0x050910,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  disposables.push(tearGeo, innerVoidGeo, tearCoreMat, tearOuterMat, tearVoidMat);

  const riftFissurePivot = new THREE.Group();
  const tearCoreA = new THREE.Mesh(tearGeo, tearCoreMat);
  const tearVoid = new THREE.Mesh(innerVoidGeo, tearVoidMat);
  tearVoid.position.z = 0.01;
  const tearCoreB = new THREE.Mesh(tearGeo, tearCoreMat);
  tearCoreB.rotation.y = Math.PI * 0.42;
  tearCoreB.scale.set(0.76, 0.92, 0.76);
  const tearAura = new THREE.Mesh(tearGeo, tearOuterMat);
  tearAura.scale.set(1.85, 1.06, 1.85);
  tearAura.rotation.y = 0.18;
  riftFissurePivot.add(tearCoreA, tearVoid, tearCoreB, tearAura);
  riftGroup.add(riftFissurePivot);

  // 12d. Suspended broken concrete slabs hovering in low-gravity anomaly drift
  const chunkGeoA = new THREE.DodecahedronGeometry(0.24, 0);
  const chunkGeoB = new THREE.BoxGeometry(0.42, 0.14, 0.34);
  const chunkMat = new THREE.MeshStandardMaterial({
    color: 0x3c4553,
    emissive: 0x16788a,
    emissiveIntensity: 0.42,
    roughness: 0.82,
    metalness: 0.10,
  });
  applyUrbanStylizedShader(
    chunkMat,
    { celBlend: 0.44, rimStrength: 0.32, rimColor: [0.22, 0.90, 0.98], enableLightPools: false, riftPulseUniform },
    'rift_chunk'
  );
  disposables.push(chunkGeoA, chunkGeoB, chunkMat);

  const shardPositions: Array<[number, number, number, boolean]> = [
    [-0.95, 0.85, 0.65, true],
    [0.88, 1.42, 0.48, false],
    [-0.68, 2.35, -0.52, false],
    [0.72, 2.85, -0.35, true],
    [-1.22, 1.65, -0.18, true],
    [1.15, 0.72, -0.62, false],
    [0.12, 3.45, 0.55, true],
  ];
  shardPositions.forEach(([sx, sy, sz, isBox], i) => {
    const mesh = new THREE.Mesh(isBox ? chunkGeoB : chunkGeoA, chunkMat);
    mesh.position.set(sx, sy, sz);
    mesh.rotation.set(i * 0.7, i * 1.1, i * 0.5);
    mesh.castShadow = castShadow;
    riftGroup.add(mesh);
    floatingShards.push({
      mesh,
      baseY: sy,
      amp: 0.12 + (i % 3) * 0.04,
      speed: 0.9 + (i % 4) * 0.22,
      phase: i * 1.35,
      rotSpeedX: (i % 2 === 0 ? 1 : -1) * 0.28,
      rotSpeedY: 0.34,
    });
  });

  // 12e. Localized atmospheric drift motes strictly around the B2 Rift Fracture
  const moteCount = 48;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSpeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const ang = (i / moteCount) * Math.PI * 2 * 3.7;
    const rad = 0.35 + ((i * 29) % 100) / 100 * 4.2;
    motePositions[i * 3] = Math.cos(ang) * rad;
    motePositions[i * 3 + 1] = 0.2 + ((i * 43) % 100) / 100 * 4.3;
    motePositions[i * 3 + 2] = Math.sin(ang) * rad;
    moteSpeeds[i] = 0.18 + ((i * 17) % 10) * 0.03;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0x7be6ef,
    size: 0.085,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(moteGeo, moteMat);
  const motePoints = new THREE.Points(moteGeo, moteMat);
  riftGroup.add(motePoints);

  group.add(riftGroup);

  // === PER-FRAME SUBTLE ATMOSPHERE, FLICKER & ANOMALY UPDATE ===
  const update = (dt: number, elapsed: number): void => {
    // 1. Subtle fluorescent ballast flicker on selected fixtures
    for (const fx of flickerFixtures) {
      const waveA = Math.sin(elapsed * 7.3 + fx.seed);
      const waveB = Math.sin(elapsed * 23.1 + fx.seed * 2.4);
      const dip = waveA > 0.72 && waveB > 0.35 ? 0.38 : 1.0 - Math.max(0, waveB - 0.85) * 1.4;
      fx.tubeMat.emissiveIntensity = fx.baseEmissive * dip;
      if (fx.light) {
        fx.light.intensity = fx.baseLightIntensity * (0.78 + dip * 0.22);
      }
    }

    // 2. Slow amber hazard blinker on crooked perimeter car
    for (const h of hazardLamps) {
      const on = Math.sin((elapsed + h.phaseOffset) * 5.2) > 0.12;
      h.mat.color.setHex(on ? 0xf2a134 : 0x3b240c);
    }

    // 3. Restrained breathing of the B2 Rift Fracture, cyan light & wet-floor reflection pulse
    const riftPulse = 0.88 + Math.sin(elapsed * 2.2) * 0.12 + Math.sin(elapsed * 5.7) * 0.04;
    riftPulseUniform.value = riftPulse;
    riftCyanLight.intensity = 15.5 * riftPulse;
    emergencyRedLight.intensity = 11.5 + Math.sin(elapsed * 1.8) * 1.2;
    tearCoreMat.opacity = 0.78 + Math.sin(elapsed * 2.8) * 0.12;
    tearOuterMat.opacity = 0.30 + Math.sin(elapsed * 1.9 + 1.0) * 0.08;
    riftFissurePivot.rotation.y = Math.sin(elapsed * 0.35) * 0.14;

    for (const sh of floatingShards) {
      sh.mesh.position.y = sh.baseY + Math.sin(elapsed * sh.speed + sh.phase) * sh.amp;
      sh.mesh.rotation.x += sh.rotSpeedX * dt;
      sh.mesh.rotation.y += sh.rotSpeedY * dt;
    }

    // 4. Slow upward drift of localized anomaly motes
    const posAttr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < moteCount; i++) {
      let y = posAttr.getY(i) + moteSpeeds[i] * dt;
      if (y > 4.6) y = 0.18;
      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;
  };

  const dispose = (): void => {
    for (const item of disposables) {
      item.dispose();
    }
  };

  return { group, update, dispose };
}
