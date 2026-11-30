import * as THREE from 'three';
import flagstoneUrl from '../assets/images/dark_mythic_flagstone_1795379850704.jpg';
import masonryUrl from '../assets/images/dark_mythic_masonry_1795379850895.jpg';
import statueStoneUrl from '../assets/images/dark_mythic_statue_stone_1795381359391.jpg';
import { DARK_MYTHIC_INT } from './palette';

export interface ChapelMaterialLibrary {
  floorStone: THREE.MeshStandardMaterial;
  carvedStone: THREE.MeshStandardMaterial;
  weatheredTrim: THREE.MeshStandardMaterial;
  darkSlate: THREE.MeshStandardMaterial;
  corruptedStone: THREE.MeshStandardMaterial;
  statueStone: THREE.MeshStandardMaterial;
  abyssRock: THREE.MeshStandardMaterial;
  tarnishedIron: THREE.MeshStandardMaterial;
  brazierEmber: THREE.MeshStandardMaterial;
  warmEmber: THREE.MeshStandardMaterial;
  violetEmber: THREE.MeshStandardMaterial;
  discoveryEmber: THREE.MeshStandardMaterial;
  sanctuaryGateRune: THREE.MeshStandardMaterial;
  contactShadowTex: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates a stylized painterly beveled-ashlar bump map on an offscreen 2D canvas.
 * Uses broad sculpted block shapes, soft beveled edge highlights, and selective mortar grooves
 * instead of high-frequency random pixel noise.
 */
function createPainterlyStoneBumpTexture(
  repeatX: number,
  repeatY: number,
  mode: 'ashlar' | 'flagstone'
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base mid-height stone plane
  ctx.fillStyle = '#848484';
  ctx.fillRect(0, 0, size, size);

  const rows = mode === 'ashlar' ? 4 : 3;
  const cols = mode === 'ashlar' ? 2 : 3;
  const cellH = size / rows;
  const cellW = size / cols;

  // Broad painterly tonal plane shifts per block (deterministic, zero static noise)
  for (let r = 0; r < rows; r++) {
    const rowOffset = mode === 'ashlar' && r % 2 === 1 ? cellW * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const bx = c * cellW + rowOffset;
      const by = r * cellH;
      const shade = 122 + (((r * 13 + (c + 2) * 29) % 5) - 2) * 9;
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(bx + 3, by + 3, cellW - 6, cellH - 6);

      // Subtle sculpted top-left edge highlight (bevel wear)
      ctx.fillStyle = 'rgba(204, 204, 204, 0.36)';
      ctx.fillRect(bx + 4, by + 4, cellW - 8, 3);
      ctx.fillRect(bx + 4, by + 4, 3, cellH - 8);

      // Recessed bottom-right bevel shadow
      ctx.fillStyle = 'rgba(54, 54, 54, 0.42)';
      ctx.fillRect(bx + 4, by + cellH - 7, cellW - 8, 3);
      ctx.fillRect(bx + cellW - 7, by + 4, 3, cellH - 8);
    }
  }

  // Deep clean mortar crevices
  ctx.strokeStyle = 'rgba(26, 26, 26, 0.85)';
  ctx.lineWidth = 3;
  for (let r = 0; r <= rows; r++) {
    const y = r * cellH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
    if (r < rows) {
      const rowOffset = mode === 'ashlar' && r % 2 === 1 ? cellW * 0.5 : 0;
      for (let c = 0; c <= cols; c++) {
        const x = (c * cellW + rowOffset) % size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + cellH);
        ctx.stroke();
      }
    }
  }

  // Selective painterly diagonal chisel planes (broad & restrained)
  ctx.strokeStyle = 'rgba(62, 62, 62, 0.35)';
  ctx.lineWidth = 2;
  const cracks: Array<[number, number, number, number]> = [
    [22, 18, 54, 42],
    [146, 78, 184, 108],
    [82, 148, 120, 174],
    [192, 204, 232, 234],
  ];
  for (const [x1, y1, x2, y2] of cracks) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

/**
 * Generates a soft radial alpha gradient for grounded actor contact shadows.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(6, 7, 12, 0.88)');
  grad.addColorStop(0.55, 'rgba(6, 7, 12, 0.44)');
  grad.addColorStop(1, 'rgba(6, 7, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Reusable DARK MYTHIC Chapel Material Library:
 * - Hand-painted stylized textures (flagstone, gothic masonry, sculpted bone limestone)
 * - Broad value separation between Obsidian (#14151D), Iron Slate (#383D4C), and Ancient Bone (#A8A39A)
 * - Matte weathered stone roughness (0.82–0.92), satin tarnished iron (0.42), restrained emissive accents.
 */
export function createChapelMaterials(renderer: THREE.WebGLRenderer): ChapelMaterialLibrary {
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures: THREE.Texture[] = [];

  const loadTiledColorMap = (url: string, rx: number, ry: number): THREE.Texture => {
    const tex = loader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = maxAniso;
    textures.push(tex);
    return tex;
  };

  const floorMap = loadTiledColorMap(flagstoneUrl, 6.5, 6.5);
  const masonryMap = loadTiledColorMap(masonryUrl, 2.2, 2.8);
  const statueMap = loadTiledColorMap(statueStoneUrl, 1.8, 1.8);
  const trimMap = loadTiledColorMap(statueStoneUrl, 2.4, 2.4);

  const floorBump = createPainterlyStoneBumpTexture(6.5, 6.5, 'flagstone');
  const masonryBump = createPainterlyStoneBumpTexture(2.2, 2.8, 'ashlar');
  const contactShadowTex = createContactShadowTexture();
  textures.push(floorBump, masonryBump, contactShadowTex);

  // Broad dark Obsidian/Iron-Slate flagstones with subtle Bone bevels (keeps foreground silhouettes crisp)
  const floorStone = new THREE.MeshStandardMaterial({
    color: 0xd4d2cd,
    map: floorMap,
    bumpMap: floorBump,
    bumpScale: 0.042,
    roughness: 0.88,
    metalness: 0.06,
  });

  // Painterly Iron Slate & Obsidian carved gothic masonry with selective Ancient Bone edge wear
  const carvedStone = new THREE.MeshStandardMaterial({
    color: 0xd8d7d4,
    map: masonryMap,
    bumpMap: masonryBump,
    bumpScale: 0.05,
    roughness: 0.87,
    metalness: 0.06,
  });

  // Weathered Ancient Bone & Slate trim for cornices, plinths, ribbed arch mouldings, and steps
  const weatheredTrim = new THREE.MeshStandardMaterial({
    color: 0x8d8c8b,
    map: trimMap,
    bumpMap: masonryBump,
    bumpScale: 0.036,
    roughness: 0.84,
    metalness: 0.08,
  });

  // Deep Obsidian-Slate slabs for runner inlays, altars, and threshold stonework
  const darkSlate = new THREE.MeshStandardMaterial({
    color: 0x6f7485,
    map: floorMap,
    bumpMap: floorBump,
    bumpScale: 0.032,
    roughness: 0.72,
    metalness: 0.16,
  });

  // Hollow Sanctum & Abyssal Gate corrupted obsidian-violet masonry
  const corruptedStone = new THREE.MeshStandardMaterial({
    color: 0x766c8c,
    map: masonryMap,
    bumpMap: masonryBump,
    bumpScale: 0.055,
    roughness: 0.82,
    metalness: 0.12,
    emissive: 0x1b122c,
    emissiveIntensity: 0.34,
  });

  // Sculpted Ancient Bone (#A8A39A) painterly limestone for the Colossal Broken Guardian & chapel statues
  const statueStone = new THREE.MeshStandardMaterial({
    color: 0xddd7cc,
    map: statueMap,
    bumpMap: masonryBump,
    bumpScale: 0.035,
    roughness: 0.83,
    metalness: 0.04,
  });

  // Deep Obsidian abyssal rock spires & undercrofts
  const abyssRock = new THREE.MeshStandardMaterial({
    color: DARK_MYTHIC_INT.obsidian,
    roughness: 0.95,
    metalness: 0.04,
  });

  // Forged weathered dark iron (satin, non-plastic)
  const tarnishedIron = new THREE.MeshStandardMaterial({
    color: DARK_MYTHIC_INT.ironSlate,
    roughness: 0.42,
    metalness: 0.76,
  });

  // Restrained Spectral Cyan (#52D9E2) brazier/beacon embers
  const brazierEmber = new THREE.MeshStandardMaterial({
    color: DARK_MYTHIC_INT.spectralCyanBright,
    emissive: DARK_MYTHIC_INT.spectralCyan,
    emissiveIntensity: 1.75,
    roughness: 0.3,
    metalness: 0.08,
  });

  // Warm Ember Gold (#D39A56) Forsaken Entrance brazier coals
  const warmEmber = new THREE.MeshStandardMaterial({
    color: DARK_MYTHIC_INT.emberGoldBright,
    emissive: DARK_MYTHIC_INT.emberGold,
    emissiveIntensity: 1.9,
    roughness: 0.3,
    metalness: 0.08,
  });

  // Void Violet (#A06AE0) Sanctum ritual flames
  const violetEmber = new THREE.MeshStandardMaterial({
    color: DARK_MYTHIC_INT.voidVioletBright,
    emissive: DARK_MYTHIC_INT.voidViolet,
    emissiveIntensity: 1.85,
    roughness: 0.28,
    metalness: 0.1,
  });

  // Discovery shrine Ember Gold rune accent
  const discoveryEmber = new THREE.MeshStandardMaterial({
    color: DARK_MYTHIC_INT.emberGoldBright,
    emissive: DARK_MYTHIC_INT.emberGold,
    emissiveIntensity: 1.75,
    roughness: 0.28,
    metalness: 0.12,
  });

  const sanctuaryGateRune = new THREE.MeshStandardMaterial({
    color: DARK_MYTHIC_INT.ironSlateLight,
    emissive: DARK_MYTHIC_INT.obsidian,
    emissiveIntensity: 0.35,
    roughness: 0.4,
    metalness: 0.35,
  });

  const materials = [
    floorStone,
    carvedStone,
    weatheredTrim,
    darkSlate,
    corruptedStone,
    statueStone,
    abyssRock,
    tarnishedIron,
    brazierEmber,
    warmEmber,
    violetEmber,
    discoveryEmber,
    sanctuaryGateRune,
  ];

  return {
    floorStone,
    carvedStone,
    weatheredTrim,
    darkSlate,
    corruptedStone,
    statueStone,
    abyssRock,
    tarnishedIron,
    brazierEmber,
    warmEmber,
    violetEmber,
    discoveryEmber,
    sanctuaryGateRune,
    contactShadowTex,
    dispose: () => {
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
