import * as THREE from 'three';
import assassinGraphiteUrl from '../assets/images/assassin_graphite_armor_1795296076745.jpg';
import battlemageClothUrl from '../assets/images/battlemage_runic_cloth_1795296075330.jpg';
import darkLeatherUrl from '../assets/images/dark_weathered_leather_1795296143231.jpg';
import { DARK_MYTHIC_INT } from './palette';

/**
 * Generates a tangent-space normal map from an albedo/height HTMLImageElement using a 3x3 Sobel filter.
 */
function buildNormalMapFromImage(img: HTMLImageElement, strength = 1.6, size = 512): HTMLCanvasElement {
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = size;
  srcCanvas.height = size;
  const sctx = srcCanvas.getContext('2d')!;
  sctx.drawImage(img, 0, 0, size, size);
  const srcData = sctx.getImageData(0, 0, size, size).data;

  const height = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const o = i * 4;
    height[i] = (srcData[o] * 0.299 + srcData[o + 1] * 0.587 + srcData[o + 2] * 0.114) / 255;
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = size;
  outCanvas.height = size;
  const octx = outCanvas.getContext('2d')!;
  const outImg = octx.createImageData(size, size);
  const dst = outImg.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(dX, dY, nz);

      const idx = (y * size + x) * 4;
      dst[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  octx.putImageData(outImg, 0, 0);
  return outCanvas;
}

interface PairedTextures {
  map: THREE.Texture;
  normalMap: THREE.CanvasTexture;
}

function loadPbrPair(
  url: string,
  repeatX: number,
  repeatY: number,
  normalStrength: number,
  onReady?: () => void
): PairedTextures {
  const placeholderCanvas = document.createElement('canvas');
  placeholderCanvas.width = 4;
  placeholderCanvas.height = 4;
  const pctx = placeholderCanvas.getContext('2d')!;
  pctx.fillStyle = '#8080ff';
  pctx.fillRect(0, 0, 4, 4);

  const normalMap = new THREE.CanvasTexture(placeholderCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeatX, repeatY);

  const loader = new THREE.TextureLoader();
  const map = loader.load(url, (loadedTex) => {
    const img = loadedTex.image as HTMLImageElement | undefined;
    if (img && img.width > 0) {
      normalMap.image = buildNormalMapFromImage(img, normalStrength, 512);
      normalMap.needsUpdate = true;
      onReady?.();
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  return { map, normalMap };
}

export interface CharacterMaterialSet {
  // Assassin materials
  assassinArmorMat: THREE.MeshStandardMaterial;
  assassinLeatherMat: THREE.MeshStandardMaterial;
  assassinClothMat: THREE.MeshStandardMaterial;
  assassinTrimMat: THREE.MeshStandardMaterial;
  assassinRuneMat: THREE.MeshStandardMaterial;
  assassinBladeSteelMat: THREE.MeshStandardMaterial;
  assassinBladeEdgeMat: THREE.MeshStandardMaterial;

  // Battlemage materials
  mageArmorMat: THREE.MeshStandardMaterial;
  mageClothMat: THREE.MeshStandardMaterial;
  mageUnderclothMat: THREE.MeshStandardMaterial;
  mageTrimMat: THREE.MeshStandardMaterial;
  mageEmbroideryMat: THREE.MeshStandardMaterial;
  mageRuneMat: THREE.MeshStandardMaterial;

  flashMaterials: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

/**
 * DARK MYTHIC character PBR material set:
 * - Matte painterly cloth & weathered leather (high roughness 0.80–0.93, zero plastic sheen).
 * - Brushed Iron Slate / Obsidian armor plates with restrained specular response.
 * - Assassin: Obsidian + Iron Slate + brushed Ancient Bone buckles + sharp Spectral Cyan (#52D9E2).
 * - Battlemage: Forged Slate-Violet heavy shoulders + Obsidian robes + tarnished Ember Gold (#D39A56) clasps + Void Violet (#A06AE0).
 */
export function createCharacterMaterialSet(onTextureReady?: () => void): CharacterMaterialSet {
  const texturesToDispose: THREE.Texture[] = [];

  // Softer normal strength avoids noisy micro-specular glints on UAL UV islands
  const armorTex = loadPbrPair(assassinGraphiteUrl, 1.2, 1.2, 1.45, onTextureReady);
  const leatherTex = loadPbrPair(darkLeatherUrl, 1.45, 1.45, 1.65, onTextureReady);
  const mageClothTex = loadPbrPair(battlemageClothUrl, 1.5, 1.9, 1.55, onTextureReady);
  const assassinClothTex = loadPbrPair(battlemageClothUrl, 1.45, 1.75, 1.35, onTextureReady);

  texturesToDispose.push(
    armorTex.map,
    armorTex.normalMap,
    leatherTex.map,
    leatherTex.normalMap,
    mageClothTex.map,
    mageClothTex.normalMap,
    assassinClothTex.map,
    assassinClothTex.normalMap
  );

  // === ASSASSIN: Slim Angular Obsidian & Iron Slate Silhouette + Spectral Cyan (#52D9E2) ===
  const assassinArmorMat = new THREE.MeshStandardMaterial({
    color: 0xa2aab8,
    map: armorTex.map,
    normalMap: armorTex.normalMap,
    normalScale: new THREE.Vector2(0.62, 0.62),
    metalness: 0.54,
    roughness: 0.49,
  });

  const assassinLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x7e8594,
    map: leatherTex.map,
    normalMap: leatherTex.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    metalness: 0.06,
    roughness: 0.84,
  });

  const assassinClothMat = new THREE.MeshStandardMaterial({
    color: 0x3f4657,
    map: assassinClothTex.map,
    normalMap: assassinClothTex.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    metalness: 0.02,
    roughness: 0.94,
    side: THREE.DoubleSide,
  });

  // Weathered Ancient Bone / brushed dark steel trim for crisp asymmetric silhouette read
  const assassinTrimMat = new THREE.MeshStandardMaterial({
    color: 0x868a91,
    metalness: 0.58,
    roughness: 0.44,
  });

  const assassinRuneMat = new THREE.MeshStandardMaterial({
    color: DARK_MYTHIC_INT.spectralCyanBright,
    emissive: DARK_MYTHIC_INT.spectralCyan,
    emissiveIntensity: 1.65,
    roughness: 0.28,
    metalness: 0.12,
  });

  const assassinBladeSteelMat = new THREE.MeshStandardMaterial({
    color: DARK_MYTHIC_INT.ironSlateLight,
    map: armorTex.map,
    normalMap: armorTex.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    metalness: 0.78,
    roughness: 0.3,
  });

  const assassinBladeEdgeMat = new THREE.MeshStandardMaterial({
    color: DARK_MYTHIC_INT.spectralCyanBright,
    emissive: DARK_MYTHIC_INT.spectralCyan,
    emissiveIntensity: 1.75,
    metalness: 0.45,
    roughness: 0.22,
  });

  // === BATTLEMAGE: Heavier Armored Shoulders, Layered Obsidian-Plum Robes, Ember Gold Trim + Void Violet (#A06AE0) ===
  const mageArmorMat = new THREE.MeshStandardMaterial({
    color: 0x9b95a8,
    map: armorTex.map,
    normalMap: armorTex.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    metalness: 0.58,
    roughness: 0.46,
  });

  const mageClothMat = new THREE.MeshStandardMaterial({
    color: 0x9e93b8,
    map: mageClothTex.map,
    normalMap: mageClothTex.normalMap,
    normalScale: new THREE.Vector2(0.72, 0.72),
    metalness: 0.03,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });

  const mageUnderclothMat = new THREE.MeshStandardMaterial({
    color: 0x574e69,
    map: leatherTex.map,
    normalMap: leatherTex.normalMap,
    normalScale: new THREE.Vector2(0.68, 0.68),
    metalness: 0.06,
    roughness: 0.85,
  });

  // Tarnished Ember-Gold / Bronze ceremonial gothic trim (distinct warm metallic accent vs Assassin's cold slate!)
  const mageTrimMat = new THREE.MeshStandardMaterial({
    color: 0x9b7e54,
    metalness: 0.68,
    roughness: 0.4,
  });

  // Restrained woven Void Violet hem trim
  const mageEmbroideryMat = new THREE.MeshStandardMaterial({
    color: 0x7a57a8,
    emissive: DARK_MYTHIC_INT.voidVioletDeep,
    emissiveIntensity: 0.68,
    metalness: 0.22,
    roughness: 0.64,
    side: THREE.DoubleSide,
  });

  const mageRuneMat = new THREE.MeshStandardMaterial({
    color: DARK_MYTHIC_INT.voidVioletBright,
    emissive: DARK_MYTHIC_INT.voidViolet,
    emissiveIntensity: 1.9,
    roughness: 0.24,
    metalness: 0.14,
  });

  const allMaterials = [
    assassinArmorMat,
    assassinLeatherMat,
    assassinClothMat,
    assassinTrimMat,
    assassinRuneMat,
    assassinBladeSteelMat,
    assassinBladeEdgeMat,
    mageArmorMat,
    mageClothMat,
    mageUnderclothMat,
    mageTrimMat,
    mageEmbroideryMat,
    mageRuneMat,
  ];

  const flashMaterials = [
    assassinArmorMat,
    assassinLeatherMat,
    assassinClothMat,
    mageArmorMat,
    mageClothMat,
    mageUnderclothMat,
  ];

  return {
    assassinArmorMat,
    assassinLeatherMat,
    assassinClothMat,
    assassinTrimMat,
    assassinRuneMat,
    assassinBladeSteelMat,
    assassinBladeEdgeMat,
    mageArmorMat,
    mageClothMat,
    mageUnderclothMat,
    mageTrimMat,
    mageEmbroideryMat,
    mageRuneMat,
    flashMaterials,
    dispose: () => {
      for (const m of allMaterials) m.dispose();
      for (const t of texturesToDispose) t.dispose();
    },
  };
}
