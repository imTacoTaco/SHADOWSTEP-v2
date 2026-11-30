import * as THREE from 'three';
import { URBAN_COLOR_GRADE_GLSL } from './urbanStylizedShader';
import {
  computeHairRibbonCrossSection,
  computeHoodieRingPoint,
  computeWhiteTeeHemY,
  computeSneakerSoleContour,
  computeSecondaryMotionPose,
} from './protagonistGeometry';

export interface ModernProtagonistBuildResult {
  skinMat: THREE.MeshStandardMaterial;
  flashMaterials: THREE.MeshStandardMaterial[];
  update: (dt: number, elapsed: number, moveIntensity: number, isDashing: boolean, isAttacking: boolean) => void;
  dispose: () => void;
}

const sharedUrbanProtagonistUniform = { value: 0.0 };

/**
 * Toggles M7.5C Urban Garage stylized rim & color grading on the protagonist materials
 * without altering Broken Chapel presentation or allocating per-frame objects.
 */
export function setModernProtagonistUrbanMode(enabled: boolean): void {
  sharedUrbanProtagonistUniform.value = enabled ? 1.0 : 0.0;
}

interface StylizedShaderOptions {
  rimStrength: number;
  urbanRimBoost?: number;
  rimColor: [number, number, number];
  celBlend: number;
  shadowTint?: [number, number, number];
  hairSheen?: number;
  specPunch?: number;
}

/**
 * Creates a crisp Zenless-Zone-Zero-inspired inverted-hull dark ink outline material.
 * Extrudes vertices cleanly along un-skinned vertex normals BEFORE skeletal skinning
 * so it works seamlessly on BOTH SkinnedMesh garments and rigid bone-mounted accessories!
 */
function createInkOutlineMaterial(thickness: number, colorHex = 0x090b12): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.BackSide,
    depthWrite: true,
    toneMapped: true,
  });
  const tag = Math.round(thickness * 10000);
  mat.customProgramCacheKey = () => `shadowstep_zzz_ink_outline_${tag}_${colorHex}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOutlineThickness = { value: thickness };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uOutlineThickness;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed += normalize( normal ) * uOutlineThickness;`
      );
  };
  return mat;
}

/**
 * Clones a rigid Mesh into a synced BackSide inverted-hull ink outline child (shares geometry!).
 */
function addInkOutlineToMesh(mesh: THREE.Mesh, outlineMat: THREE.Material): void {
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.renderOrder = -1;
  mesh.add(outline);
}

/**
 * Creates a paired SkinnedMesh inverted-hull ink outline sharing the exact geometry & skeleton!
 */
function createSkinnedInkOutline(
  source: THREE.SkinnedMesh,
  outlineMat: THREE.Material
): THREE.SkinnedMesh {
  const outline = new THREE.SkinnedMesh(source.geometry, outlineMat);
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.frustumCulled = false;
  outline.renderOrder = -1;
  return outline;
}

/**
 * Applies crisp Zenless-Zone-Zero-inspired anime cel-shading directly onto a MeshStandardMaterial:
 * - Sharp, graphic 2-tone diffuse light/shadow step matching the reference sheet's stylized 3D look
 * - Material-aware shadow tinting (deep cool indigo-slate on black cloth; warm healthy shadow on skin)
 * - Clean sculpted anime crown hair highlight band (subtle cool steel-slate, zero white wire edges)
 * - Controlled silhouette rim so dark obsidian streetwear separates sharply against dark garage bays.
 */
function applyStylizedSurfaceResponse(
  mat: THREE.MeshStandardMaterial,
  opts: StylizedShaderOptions,
  cacheTag: string
): void {
  const shadowTint = opts.shadowTint ?? [0.78, 0.85, 1.08];
  const hairSheen = opts.hairSheen ?? 0.0;
  const specPunch = opts.specPunch ?? 0.14;
  const urbanRimBoost = opts.urbanRimBoost ?? 1.45;

  mat.customProgramCacheKey = () => `shadowstep_zzz_cel_v5_${cacheTag}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimStrength = { value: opts.rimStrength };
    shader.uniforms.uUrbanRimBoost = { value: urbanRimBoost };
    shader.uniforms.uRimColor = { value: new THREE.Vector3(...opts.rimColor) };
    shader.uniforms.uCelBlend = { value: opts.celBlend };
    shader.uniforms.uShadowTint = { value: new THREE.Vector3(...shadowTint) };
    shader.uniforms.uHairSheen = { value: hairSheen };
    shader.uniforms.uSpecPunch = { value: specPunch };
    shader.uniforms.uUrbanMode = sharedUrbanProtagonistUniform;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCharWorldNormal;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vCharWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uRimStrength;
        uniform float uUrbanRimBoost;
        uniform vec3 uRimColor;
        uniform float uCelBlend;
        uniform vec3 uShadowTint;
        uniform float uHairSheen;
        uniform float uSpecPunch;
        uniform float uUrbanMode;
        varying vec3 vCharWorldNormal;`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          vec3 cWorldN = normalize( vCharWorldNormal );
          float directLuma = dot( reflectedLight.directDiffuse, vec3( 0.299, 0.587, 0.114 ) );

          // Crisp ZZZ 2-band stylized cel transition (sharp graphic shadow terminator!)
          float band1 = smoothstep( 0.05, 0.16, directLuma );
          float band2 = smoothstep( 0.34, 0.54, directLuma );
          float stylizedStep = 0.28 + band1 * 0.66 + band2 * 0.22;
          float targetScale = directLuma > 0.0005 ? ( stylizedStep / max( directLuma, 0.08 ) ) : 1.0;
          targetScale = clamp( targetScale, 0.62, 1.38 );
          reflectedLight.directDiffuse = mix( reflectedLight.directDiffuse, reflectedLight.directDiffuse * targetScale, uCelBlend );

          // Material-aware cel shadow tinting (crisp cool shadows on cloth; warm healthy shadows on skin)
          float shadowMask = 1.0 - smoothstep( 0.05, 0.24, directLuma );
          reflectedLight.indirectDiffuse *= mix( vec3( 1.0 ), uShadowTint, shadowMask * uCelBlend * 0.68 );

          // Graphic specular highlight punch for sneakers, silver hardware & crimson trims
          float specLuma = dot( reflectedLight.directSpecular, vec3( 0.299, 0.587, 0.114 ) );
          reflectedLight.directSpecular *= ( 1.0 + smoothstep( 0.03, 0.18, specLuma ) * uSpecPunch );

          // Crisp stylized anime hair angel-ring highlight band across crown
          if ( uHairSheen > 0.01 ) {
            vec3 viewN = normalize( geometryNormal );
            vec3 viewV = normalize( geometryViewDir );
            vec3 crownHalf = normalize( viewV + normalize( vec3( 0.14, 0.94, 0.28 ) ) );
            float band = smoothstep( 0.84, 0.94, 1.0 - abs( dot( viewN, crownHalf ) - 0.15 ) );
            float topMask = smoothstep( 0.12, 0.72, cWorldN.y );
            reflectedLight.directSpecular += vec3( 0.52, 0.58, 0.72 ) * band * topMask * uHairSheen * mix( 0.75, 1.15, uUrbanMode );
          }

          // Clean upward-weighted silhouette rim so dark obsidian streetwear separates cleanly against dark walls
          float ndotv = saturate( dot( normalize( geometryNormal ), normalize( geometryViewDir ) ) );
          float upRimMask = smoothstep( -0.18, 0.70, cWorldN.y );
          float rimPower = mix( 3.2, 2.75, uUrbanMode );
          float rimGain = uRimStrength * mix( 1.0, uUrbanRimBoost, uUrbanMode );
          float rim = pow( 1.0 - ndotv, rimPower ) * rimGain * ( 0.32 + 0.68 * upRimMask );
          reflectedLight.indirectDiffuse += uRimColor * rim;

          // Subtle hero readability lift in dark Urban Garage bays
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3( 0.06, 0.07, 0.088 ) * uUrbanMode * ( 0.45 + 0.55 * upRimMask );
        }`
      )
      .replace(
        '#include <tonemapping_fragment>',
        `#include <tonemapping_fragment>
        if ( uUrbanMode > 0.5 ) {
          ${URBAN_COLOR_GRADE_GLSL}
        }`
      );
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  wrapRepeat = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = wrapRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = wrapRepeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates reference-accurate obsidian-black cropped streetwear zip-hoodie torso texture
 * with bold graphic anime cloth fold planes, crisp tailored back yoke seams, subtle side panels,
 * and dark ribbed hem (zero noisy text on lower back — sleek, graphic ZZZ aesthetic!).
 * UV: v = 1 (y = 0) neckline -> v = 0 (y = 512) hem; u = 0/1 front zip -> u = 0.5 (x = 256) back center.
 */
function createHoodieTorsoTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);

  // Rich stylized dark obsidian-graphite base (readable planes without crushing to flat black)
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#2a303f');
  bg.addColorStop(0.45, '#1f2430');
  bg.addColorStop(0.84, '#181c26');
  bg.addColorStop(1, '#12151d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Bold ZZZ-style painted graphic cloth fold planes across back & chest
  ctx.fillStyle = 'rgba(10,12,18,0.34)';
  // Diagonal back-waist cloth drape shadows converging toward waist
  ctx.beginPath();
  ctx.moveTo(150, 200);
  ctx.lineTo(222, 430);
  ctx.lineTo(188, 430);
  ctx.lineTo(126, 235);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(362, 200);
  ctx.lineTo(290, 430);
  ctx.lineTo(324, 430);
  ctx.lineTo(386, 235);
  ctx.closePath();
  ctx.fill();

  // Subtle lighter cool-slate facet catch along upper back shoulder blades (u ~ 0.5)
  ctx.fillStyle = 'rgba(130,146,178,0.11)';
  ctx.beginPath();
  ctx.moveTo(175, 48);
  ctx.lineTo(246, 86);
  ctx.lineTo(228, 178);
  ctx.lineTo(160, 148);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(337, 48);
  ctx.lineTo(266, 86);
  ctx.lineTo(284, 178);
  ctx.lineTo(352, 148);
  ctx.closePath();
  ctx.fill();

  // Sharp tailored upper-back V-yoke seam lines (crisp graphic stitch read from behind!)
  ctx.strokeStyle = 'rgba(162,178,208,0.28)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(118, 0);
  ctx.lineTo(152, 124);
  ctx.lineTo(256, 154);
  ctx.lineTo(360, 124);
  ctx.lineTo(394, 0);
  ctx.stroke();

  // Crisp center-back vertical jacket seam
  ctx.strokeStyle = 'rgba(10,12,18,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(256, 154);
  ctx.lineTo(256, 444);
  ctx.stroke();

  // Subtle side-seam gusset panels
  ctx.fillStyle = 'rgba(12,15,22,0.42)';
  ctx.fillRect(114, 96, 24, 348);
  ctx.fillRect(374, 96, 24, 348);

  // Subtle signature crimson hem woven label on back-right waist (restrained, authentic streetwear!)
  ctx.fillStyle = '#d91c34';
  ctx.fillRect(318, 412, 34, 12);
  ctx.fillStyle = 'rgba(240,244,250,0.85)';
  ctx.fillRect(324, 416, 14, 4);

  // Front open-jacket inner shirt placket shading (near x = 0..40 and x = 472..512)
  ctx.fillStyle = '#12151e';
  ctx.fillRect(0, 0, 26, 444);
  ctx.fillRect(486, 0, 26, 444);

  // Front kangaroo pocket angled seam outline
  ctx.strokeStyle = 'rgba(150,166,196,0.26)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(26, 304);
  ctx.lineTo(80, 304);
  ctx.lineTo(100, 434);
  ctx.moveTo(486, 304);
  ctx.lineTo(432, 304);
  ctx.lineTo(412, 434);
  ctx.stroke();

  // Heavyweight dark ribbed waistband at bottom (y = 442..512)
  ctx.fillStyle = '#131720';
  ctx.fillRect(0, 442, 512, 70);
  ctx.strokeStyle = 'rgba(165,180,210,0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 443);
  ctx.lineTo(512, 443);
  ctx.stroke();
  for (let x = 0; x < 512; x += 8) {
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, 446, 3, 66);
  }

  return finalizeColorTexture(canvas, 1, 1, false);
}

/**
 * Generates reference-accurate bloused streetwear sleeve textures:
 * - Right sleeve: crisp oversized white "404" stencil + bold crimson diagonal slashes + crimson forearm bar!
 * - Left sleeve: crisp graphic cloth fold planes + subtle crimson cuff accent!
 */
function createHoodieSleeveTexture(isRightSleeve: boolean): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#2a303f');
  bg.addColorStop(0.5, '#1f2430');
  bg.addColorStop(1, '#151922');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Stylized graphic angular sleeve folds (ZZZ-style bloused fabric creasing around elbow & cuff)
  ctx.fillStyle = 'rgba(9,11,18,0.34)';
  ctx.beginPath();
  ctx.moveTo(0, 232);
  ctx.lineTo(512, 252);
  ctx.lineTo(512, 286);
  ctx.lineTo(0, 264);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(130,148,180,0.12)';
  ctx.beginPath();
  ctx.moveTo(0, 212);
  ctx.lineTo(512, 230);
  ctx.lineTo(512, 248);
  ctx.lineTo(0, 228);
  ctx.closePath();
  ctx.fill();

  // Drop-shoulder seam ring
  ctx.strokeStyle = 'rgba(155,172,202,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 82);
  ctx.lineTo(512, 82);
  ctx.stroke();

  if (isRightSleeve) {
    // Matches BOTH portrait & full-body in reference sheet: bold white "404" + crimson red slanted blocks + forearm stripe!
    ctx.save();
    ctx.translate(242, 166);

    // Bold blocky white "404" streetwear print
    ctx.fillStyle = '#f2f5fa';
    ctx.font = '900 66px "Inter", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('404', 0, 0);

    // Bold crimson red diagonal graphic patches beneath "404" (seen clearly in reference portrait!)
    ctx.fillStyle = '#dc1e36';
    ctx.beginPath();
    ctx.moveTo(-58, 34);
    ctx.lineTo(-10, 34);
    ctx.lineTo(-24, 56);
    ctx.lineTo(-72, 56);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(4, 34);
    ctx.lineTo(64, 34);
    ctx.lineTo(50, 56);
    ctx.lineTo(-10, 56);
    ctx.closePath();
    ctx.fill();

    // Signature crimson vertical tech strip on outer forearm (matching full-body right sleeve!)
    ctx.fillStyle = '#dc1e36';
    ctx.fillRect(-10, 134, 16, 92);
    ctx.fillStyle = 'rgba(242,245,250,0.82)';
    ctx.fillRect(10, 146, 5, 58);

    ctx.restore();
  } else {
    // Left sleeve: clean graphic shoulder seam bar + subtle crimson lower cuff stripe
    ctx.save();
    ctx.translate(256, 174);
    ctx.fillStyle = 'rgba(150,166,196,0.20)';
    ctx.fillRect(-48, -8, 96, 5);
    ctx.fillStyle = '#dc1e36';
    ctx.fillRect(26, 164, 24, 10);
    ctx.restore();
  }

  // Tight dark ribbed cuff at wrist (y = 442..512)
  ctx.fillStyle = '#12151d';
  ctx.fillRect(0, 442, 512, 70);
  for (let x = 0; x < 512; x += 9) {
    ctx.fillStyle = 'rgba(255,255,255,0.065)';
    ctx.fillRect(x, 446, 3, 66);
  }

  return finalizeColorTexture(canvas, 1, 1, false);
}

/**
 * Generates reference-accurate dark graphite tapered cargo jogger texture with bold stylized
 * angular knee creases, sharp outer stitch lines, and crisp gathered elastic ankle cuffs.
 */
function createCargoDenimTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#2a3140');
  bg.addColorStop(0.46, '#232936');
  bg.addColorStop(0.84, '#1b202b');
  bg.addColorStop(1, '#141821');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Stylized graphic ZZZ diagonal cloth crease planes around knee & shin
  ctx.fillStyle = 'rgba(10,12,18,0.36)';
  ctx.beginPath();
  ctx.moveTo(0, 198);
  ctx.lineTo(512, 214);
  ctx.lineTo(512, 236);
  ctx.lineTo(0, 222);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(148,165,198,0.13)';
  ctx.beginPath();
  ctx.moveTo(0, 238);
  ctx.lineTo(512, 250);
  ctx.lineTo(512, 276);
  ctx.lineTo(0, 266);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(10,12,18,0.38)';
  ctx.beginPath();
  ctx.moveTo(0, 278);
  ctx.lineTo(512, 290);
  ctx.lineTo(512, 308);
  ctx.lineTo(0, 296);
  ctx.closePath();
  ctx.fill();

  // Sharp double-stitched outer/inner cargo seams
  ctx.strokeStyle = 'rgba(155,172,202,0.30)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 4]);
  for (const sx of [124, 134, 378, 388]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, 456);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Gathered elastic jogger ankle cuff (y = 456..512)
  ctx.fillStyle = '#131720';
  ctx.fillRect(0, 456, 512, 56);
  for (let x = 0; x < 512; x += 8) {
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(x, 458, 3, 54);
  }

  return finalizeColorTexture(canvas, 1, 1, false);
}

/**
 * Generates crisp off-white layered cotton undershirt hem texture with realistic cast shadow
 * right underneath the cropped black hoodie waistband and sharp graphic fold lines.
 */
function createWhiteUndershirtTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#788296');
  grad.addColorStop(0.24, '#c8d1e0');
  grad.addColorStop(0.55, '#edf1f7');
  grad.addColorStop(1, '#e1e7f1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle stylized angular hem folds
  for (let x = 0; x < 256; x += 18) {
    ctx.fillStyle = x % 36 === 0 ? 'rgba(56,66,86,0.08)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, 40, 8, 216);
  }

  ctx.strokeStyle = 'rgba(110,120,140,0.30)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(0, 232);
  ctx.lineTo(256, 232);
  ctx.stroke();
  ctx.setLineDash([]);

  return finalizeColorTexture(canvas, 1, 1, false);
}

/**
 * Generates portrait-faithful ZZZ stylized anime face texture matching the reference sheet:
 * - Warm tan skin with crisp graphic cel shading under bangs, cheekbones & jaw
 * - Sharp expressive dark-amber anime eyes with bold thick black brows
 * - Confident neutral-smirk mouth, angled white cheek bandage on left cheek (+X).
 */
function createStylizedFaceTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 512);

  ctx.fillStyle = '#d3a382';
  ctx.fillRect(0, 0, 1024, 512);

  const cx = 256;

  // Back & upper scalp dark under-tone so zero skin ever peeks through hair locks
  ctx.fillStyle = '#151822';
  ctx.fillRect(450, 0, 574, 360);
  ctx.fillRect(0, 0, 76, 360);
  ctx.fillRect(0, 0, 1024, 152);

  // Graphic under-jaw cel shadow
  const jawGrad = ctx.createLinearGradient(0, 355, 0, 476);
  jawGrad.addColorStop(0, 'rgba(136,82,56,0)');
  jawGrad.addColorStop(0.45, 'rgba(124,72,50,0.34)');
  jawGrad.addColorStop(1, 'rgba(98,56,40,0.54)');
  ctx.fillStyle = jawGrad;
  ctx.fillRect(88, 355, 336, 130);

  // Forehead hair-cast shadow wedge
  const browShade = ctx.createLinearGradient(0, 146, 0, 216);
  browShade.addColorStop(0, 'rgba(84,48,36,0.48)');
  browShade.addColorStop(1, 'rgba(84,48,36,0)');
  ctx.fillStyle = browShade;
  ctx.fillRect(96, 146, 320, 72);

  // Sharp ZZZ portrait eyes (determined warm golden-brown irises + thick bold dark brows)
  const drawEye = (side: -1 | 1) => {
    const ex = cx + side * 46;
    const ey = 250;

    // Upper eyelid crease
    ctx.strokeStyle = 'rgba(92,50,36,0.78)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(ex - side * 26, ey - 15);
    ctx.quadraticCurveTo(ex, ey - 24, ex + side * 27, ey - 12);
    ctx.stroke();

    // Sclera
    ctx.fillStyle = '#f6f2ec';
    ctx.beginPath();
    ctx.moveTo(ex - side * 25, ey + 2);
    ctx.quadraticCurveTo(ex, ey - 15, ex + side * 27, ey - 2);
    ctx.quadraticCurveTo(ex, ey + 13, ex - side * 25, ey + 2);
    ctx.closePath();
    ctx.fill();

    // Rich dark-brown iris + golden-amber lower crescent
    ctx.fillStyle = '#26140d';
    ctx.beginPath();
    ctx.ellipse(ex + side * 1, ey - 1, 12.2, 11.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#a36132';
    ctx.beginPath();
    ctx.ellipse(ex + side * 1, ey + 3.2, 8.6, 5.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0c0604';
    ctx.beginPath();
    ctx.arc(ex + side * 1, ey - 1, 5.4, 0, Math.PI * 2);
    ctx.fill();

    // Crisp anime eye catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - side * 3.4, ey - 5.2, 3.1, 0, Math.PI * 2);
    ctx.fill();

    // Bold graphic upper lash wing (matches portrait's sharp gaze!)
    ctx.strokeStyle = '#0e1118';
    ctx.lineWidth = 7.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - side * 27, ey + 2);
    ctx.quadraticCurveTo(ex, ey - 17, ex + side * 30, ey - 3);
    ctx.stroke();

    // Lower lid line
    ctx.strokeStyle = 'rgba(54,32,24,0.72)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(ex - side * 18, ey + 8);
    ctx.quadraticCurveTo(ex, ey + 13, ex + side * 22, ey + 6);
    ctx.stroke();

    // Bold sharp dark eyebrow matching reference portrait
    ctx.fillStyle = '#11141c';
    ctx.beginPath();
    ctx.moveTo(ex - side * 30, ey - 23);
    ctx.lineTo(ex + side * 30, ey - 35);
    ctx.lineTo(ex + side * 37, ey - 24);
    ctx.lineTo(ex - side * 27, ey - 14);
    ctx.closePath();
    ctx.fill();
  };

  drawEye(-1);
  drawEye(1);

  // Graphic anime nose wedge shadow
  ctx.fillStyle = 'rgba(122,70,48,0.58)';
  ctx.beginPath();
  ctx.moveTo(cx - 3, 254);
  ctx.lineTo(cx + 12, 296);
  ctx.lineTo(cx - 4, 300);
  ctx.closePath();
  ctx.fill();

  // Confident subtle smirk matching portrait
  ctx.strokeStyle = '#562d22';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 22, 336);
  ctx.quadraticCurveTo(cx + 2, 340, cx + 26, 331);
  ctx.stroke();

  ctx.fillStyle = 'rgba(124,72,50,0.44)';
  ctx.beginPath();
  ctx.ellipse(cx, 348, 14, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Signature crisp white adhesive bandage on LEFT cheek (x > cx, matching portrait!)
  ctx.save();
  ctx.translate(cx + 76, 302);
  ctx.rotate(-0.42);
  ctx.fillStyle = 'rgba(84,50,38,0.36)';
  ctx.fillRect(-22, -9, 48, 25);
  ctx.fillStyle = '#f5efe6';
  ctx.fillRect(-23, -11, 48, 25);
  ctx.fillStyle = '#e7dfd3';
  ctx.fillRect(-10, -10, 20, 23);
  ctx.strokeStyle = 'rgba(136,120,104,0.62)';
  ctx.lineWidth = 2.0;
  ctx.strokeRect(-23, -11, 48, 25);
  ctx.restore();

  return finalizeColorTexture(canvas, 1, 1, false);
}

/**
 * Generates bold stylized ZZZ dark obsidian-slate anime hair texture with painted graphic
 * cool-slate crown highlight bands (matches reference portrait hair sheen cleanly without noise!).
 */
function createStylizedHairTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#131620');
  grad.addColorStop(0.24, '#242a3a');
  grad.addColorStop(0.55, '#191e2a');
  grad.addColorStop(1, '#10131c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Graphic anime jagged crown highlight band (subtle steel-slate, zero white striping)
  ctx.fillStyle = 'rgba(112,126,158,0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 62);
  for (let x = 0; x <= 256; x += 32) {
    ctx.lineTo(x, x % 64 === 0 ? 52 : 68);
  }
  for (let x = 256; x >= 0; x -= 32) {
    ctx.lineTo(x, x % 64 === 0 ? 84 : 98);
  }
  ctx.closePath();
  ctx.fill();

  // Subtle dark separation streaks between hair locks
  for (let i = 0; i < 24; i++) {
    const x = (i / 24) * 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(84,96,124,0.14)' : 'rgba(6,8,14,0.28)';
    ctx.fillRect(x, 0, 4, 256);
  }

  return finalizeColorTexture(canvas, 1, 1, false);
}

/**
 * Generates crisp streetwear sneaker tongue badge (black square + crimson "X" + red bar).
 */
function createSneakerTongueTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#f2f5fa';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = '#151821';
  ctx.fillRect(20, 14, 88, 60);

  ctx.strokeStyle = '#df1f36';
  ctx.lineWidth = 11;
  ctx.lineCap = 'square';
  ctx.beginPath();
  ctx.moveTo(40, 28);
  ctx.lineTo(88, 60);
  ctx.moveTo(88, 28);
  ctx.lineTo(40, 60);
  ctx.stroke();

  ctx.fillStyle = '#df1f36';
  ctx.fillRect(20, 84, 88, 10);

  return finalizeColorTexture(canvas, 1, 1, false);
}

function normalizeBone(name: string): string {
  return name.replace(/[.:]/g, '');
}

function getBoneIndex(skeleton: THREE.Skeleton, name: string): number {
  const target = normalizeBone(name);
  const idx = skeleton.bones.findIndex((b) => normalizeBone(b.name) === target);
  return idx >= 0 ? idx : 0;
}

function createBindAlignedBoneGroup(
  bone: THREE.Bone,
  rootWorldInv: THREE.Matrix4
): THREE.Group {
  const boneBindInRoot = new THREE.Matrix4().multiplyMatrices(rootWorldInv, bone.matrixWorld);
  const invBoneBind = boneBindInRoot.clone().invert();
  const group = new THREE.Group();
  invBoneBind.decompose(group.position, group.quaternion, group.scale);
  bone.add(group);
  return group;
}

/**
 * Sweeps a clean flat beveled ribbon strap along a 3D Catmull-Rom curve.
 */
function buildFlatStrapGeo(
  points: THREE.Vector3[],
  width: number,
  thickness: number,
  ownedGeos: THREE.BufferGeometry[],
  segs = 24,
  preferAxis: THREE.Vector3 = new THREE.Vector3(1, 0, 0)
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const altAxis = new THREE.Vector3(0, 0, 1);

  const halfW = width * 0.5;
  const halfT = thickness * 0.5;
  const profile: Array<[number, number]> = [
    [-halfW, 0],
    [-halfW * 0.82, halfT],
    [halfW * 0.82, halfT],
    [halfW, 0],
    [halfW * 0.82, -halfT],
    [-halfW * 0.82, -halfT],
  ];
  const ringVerts = profile.length;

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPoint(t);
    curve.getTangent(t, tangent).normalize();

    const ref = Math.abs(tangent.dot(preferAxis)) > 0.88 ? altAxis : preferAxis;
    normal.crossVectors(tangent, ref).normalize();
    side.crossVectors(normal, tangent).normalize();

    for (let k = 0; k < ringVerts; k++) {
      const [pw, pt] = profile[k];
      positions.push(
        p.x + side.x * pw + normal.x * pt,
        p.y + side.y * pw + normal.y * pt,
        p.z + side.z * pw + normal.z * pt
      );
      uvs.push(k / ringVerts, t * 3.0);
    }
  }

  for (let i = 0; i < segs; i++) {
    const base = i * ringVerts;
    const next = (i + 1) * ringVerts;
    for (let k = 0; k < ringVerts; k++) {
      const k2 = (k + 1) % ringVerts;
      indices.push(base + k, next + k, base + k2);
      indices.push(base + k2, next + k, next + k2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  ownedGeos.push(geo);
  return geo;
}

function createRoundedRectShape(w: number, h: number, radius: number): THREE.Shape {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const r = Math.min(radius, hw * 0.9, hh * 0.9);
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

interface HoodieRing {
  y: number;
  zOffset: number;
  rx: number;
  rzFront: number;
  rzBack: number;
  foldAmp: number;
  foldFreq: number;
  hemScoop?: number;
  weights: Array<[string, number]>;
}

function buildSkinnedTubeRings(
  skeleton: THREE.Skeleton,
  rings: HoodieRing[],
  radialSegs: number,
  material: THREE.Material,
  castShadow: boolean,
  ownedGeos: THREE.BufferGeometry[],
  uvScaleU = 1.0,
  uvScaleV = 1.0,
  flipV = true,
  useHoodieSculpt = true
): THREE.SkinnedMesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];
  const stride = radialSegs + 1;

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const ratio = r / Math.max(1, rings.length - 1);
    const v = (flipV ? 1 - ratio : ratio) * uvScaleV;

    for (let s = 0; s <= radialSegs; s++) {
      const frac = s / radialSegs;
      const theta = frac * Math.PI * 2;

      let x: number;
      let z: number;
      if (useHoodieSculpt) {
        const pt = computeHoodieRingPoint(
          theta,
          r,
          ratio,
          ring.rx,
          ring.rzFront,
          ring.rzBack,
          ring.zOffset,
          ring.foldAmp,
          ring.foldFreq
        );
        x = pt.x;
        z = pt.z;
      } else {
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        const fold = Math.sin(theta * ring.foldFreq + r * 0.55) * ring.foldAmp;
        const rz = cosT >= 0 ? ring.rzFront : ring.rzBack;
        x = sinT * (ring.rx + fold);
        z = ring.zOffset + cosT * (rz + fold);
      }

      const y = ring.hemScoop ? computeWhiteTeeHemY(theta, ring.y, ring.hemScoop) : ring.y;

      positions.push(x, y, z);
      uvs.push(frac * uvScaleU, v);

      const bIds = [0, 0, 0, 0];
      const bWts = [0, 0, 0, 0];
      let sum = 0;
      for (let k = 0; k < Math.min(4, ring.weights.length); k++) {
        bIds[k] = getBoneIndex(skeleton, ring.weights[k][0]);
        bWts[k] = ring.weights[k][1];
        sum += bWts[k];
      }
      if (sum > 0) {
        for (let k = 0; k < 4; k++) bWts[k] /= sum;
      } else {
        bIds[0] = getBoneIndex(skeleton, 'DEF-spine.002');
        bWts[0] = 1;
      }

      skinIndices.push(bIds[0], bIds[1], bIds[2], bIds[3]);
      skinWeights.push(bWts[0], bWts[1], bWts[2], bWts[3]);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  ownedGeos.push(geo);

  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Builds dramatically bloused streetwear hoodie sleeves matching the reference sheet:
 * structured drop-shoulder, full sculpted upper/forearm blousing, gathering sharply into a snug wrist cuff!
 */
function buildHoodieSleeveSkinned(
  skeleton: THREE.Skeleton,
  side: 1 | -1,
  material: THREE.Material,
  castShadow: boolean,
  ownedGeos: THREE.BufferGeometry[]
): THREE.SkinnedMesh {
  const sfx = side === 1 ? 'L' : 'R';
  const rings: Array<{
    xAbs: number;
    cy: number;
    cz: number;
    ry: number;
    rz: number;
    fold: number;
    weights: Array<[string, number]>;
  }> = [
    { xAbs: 0.136, cy: 1.442, cz: -0.054, ry: 0.104, rz: 0.100, fold: 0.004, weights: [['DEF-spine.003', 0.55], [`DEF-shoulder.${sfx}`, 0.30], [`DEF-upper_arm.${sfx}`, 0.15]] },
    { xAbs: 0.205, cy: 1.444, cz: -0.062, ry: 0.100, rz: 0.097, fold: 0.006, weights: [[`DEF-shoulder.${sfx}`, 0.25], [`DEF-upper_arm.${sfx}`, 0.75]] },
    { xAbs: 0.285, cy: 1.442, cz: -0.065, ry: 0.098, rz: 0.095, fold: 0.008, weights: [[`DEF-upper_arm.${sfx}`, 1.0]] },
    { xAbs: 0.365, cy: 1.440, cz: -0.067, ry: 0.096, rz: 0.093, fold: 0.009, weights: [[`DEF-upper_arm.${sfx}`, 0.90], [`DEF-forearm.${sfx}`, 0.10]] },
    { xAbs: 0.440, cy: 1.438, cz: -0.068, ry: 0.092, rz: 0.089, fold: 0.010, weights: [[`DEF-upper_arm.${sfx}`, 0.65], [`DEF-forearm.${sfx}`, 0.35]] },
    { xAbs: 0.495, cy: 1.437, cz: -0.069, ry: 0.102, rz: 0.099, fold: 0.011, weights: [[`DEF-upper_arm.${sfx}`, 0.35], [`DEF-forearm.${sfx}`, 0.65]] },
    { xAbs: 0.568, cy: 1.436, cz: -0.069, ry: 0.105, rz: 0.102, fold: 0.011, weights: [[`DEF-forearm.${sfx}`, 0.95], [`DEF-upper_arm.${sfx}`, 0.05]] },
    { xAbs: 0.638, cy: 1.436, cz: -0.068, ry: 0.100, rz: 0.097, fold: 0.010, weights: [[`DEF-forearm.${sfx}`, 0.96], [`DEF-hand.${sfx}`, 0.04]] },
    { xAbs: 0.674, cy: 1.437, cz: -0.066, ry: 0.068, rz: 0.066, fold: 0.003, weights: [[`DEF-forearm.${sfx}`, 0.88], [`DEF-hand.${sfx}`, 0.12]] },
    { xAbs: 0.706, cy: 1.438, cz: -0.065, ry: 0.056, rz: 0.055, fold: 0.002, weights: [[`DEF-forearm.${sfx}`, 0.68], [`DEF-hand.${sfx}`, 0.32]] },
    { xAbs: 0.730, cy: 1.438, cz: -0.065, ry: 0.052, rz: 0.051, fold: 0.001, weights: [[`DEF-forearm.${sfx}`, 0.52], [`DEF-hand.${sfx}`, 0.48]] },
  ];

  const radialSegs = 24;
  const stride = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const vCoord = 1 - r / (rings.length - 1);

    for (let s = 0; s <= radialSegs; s++) {
      const frac = s / radialSegs;
      const theta = (frac - 0.5) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const ripple =
        Math.sin(theta * 5 + r * 0.72) * ring.fold +
        Math.cos(theta * 3 - r * 0.45) * (ring.fold * 0.35);
      const x = side * ring.xAbs;
      const y = ring.cy + cosT * (ring.ry + ripple);
      const z = ring.cz + -side * sinT * (ring.rz + ripple);

      positions.push(x, y, z);
      uvs.push(frac, vCoord);

      const bIds = [0, 0, 0, 0];
      const bWts = [0, 0, 0, 0];
      let sum = 0;
      for (let k = 0; k < Math.min(4, ring.weights.length); k++) {
        bIds[k] = getBoneIndex(skeleton, ring.weights[k][0]);
        bWts[k] = ring.weights[k][1];
        sum += bWts[k];
      }
      if (sum > 0) {
        for (let k = 0; k < 4; k++) bWts[k] /= sum;
      }
      skinIndices.push(bIds[0], bIds[1], bIds[2], bIds[3]);
      skinWeights.push(bWts[0], bWts[1], bWts[2], bWts[3]);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (side === 1) {
        indices.push(a, c, b);
        indices.push(b, c, d);
      } else {
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  ownedGeos.push(geo);

  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Builds sleek athletic tapered streetwear cargo joggers matching the reference sheet:
 * tailored thigh, sculpted angular knee pleats, clean taper down to a snug elastic ankle cuff!
 */
function buildCargoLegSkinned(
  skeleton: THREE.Skeleton,
  side: 1 | -1,
  material: THREE.Material,
  castShadow: boolean,
  ownedGeos: THREE.BufferGeometry[]
): THREE.SkinnedMesh {
  const sfx = side === 1 ? 'L' : 'R';
  const rings: Array<{
    y: number;
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    fold: number;
    kneePleat?: number;
    weights: Array<[string, number]>;
  }> = [
    { y: 0.938, cx: side * 0.088, cz: -0.008, rx: 0.102, rz: 0.108, fold: 0.004, weights: [['DEF-hips', 0.65], [`DEF-thigh.${sfx}`, 0.35]] },
    { y: 0.845, cx: side * 0.092, cz: 0.002, rx: 0.100, rz: 0.106, fold: 0.005, weights: [['DEF-hips', 0.25], [`DEF-thigh.${sfx}`, 0.75]] },
    { y: 0.735, cx: side * 0.093, cz: 0.004, rx: 0.096, rz: 0.102, fold: 0.007, weights: [[`DEF-thigh.${sfx}`, 0.96], ['DEF-hips', 0.04]] },
    { y: 0.625, cx: side * 0.093, cz: -0.003, rx: 0.091, rz: 0.097, fold: 0.008, weights: [[`DEF-thigh.${sfx}`, 0.88], [`DEF-shin.${sfx}`, 0.12]] },
    { y: 0.545, cx: side * 0.092, cz: -0.011, rx: 0.088, rz: 0.095, fold: 0.009, kneePleat: 0.008, weights: [[`DEF-thigh.${sfx}`, 0.60], [`DEF-shin.${sfx}`, 0.40]] },
    { y: 0.490, cx: side * 0.092, cz: -0.018, rx: 0.090, rz: 0.098, fold: 0.010, kneePleat: 0.012, weights: [[`DEF-thigh.${sfx}`, 0.36], [`DEF-shin.${sfx}`, 0.64]] },
    { y: 0.420, cx: side * 0.092, cz: -0.025, rx: 0.091, rz: 0.095, fold: 0.010, weights: [[`DEF-shin.${sfx}`, 0.90], [`DEF-thigh.${sfx}`, 0.10]] },
    { y: 0.330, cx: side * 0.092, cz: -0.032, rx: 0.086, rz: 0.091, fold: 0.010, weights: [[`DEF-shin.${sfx}`, 1.0]] },
    { y: 0.258, cx: side * 0.092, cz: -0.036, rx: 0.084, rz: 0.088, fold: 0.010, weights: [[`DEF-shin.${sfx}`, 0.96], [`DEF-foot.${sfx}`, 0.04]] },
    { y: 0.214, cx: side * 0.092, cz: -0.038, rx: 0.074, rz: 0.078, fold: 0.006, weights: [[`DEF-shin.${sfx}`, 0.92], [`DEF-foot.${sfx}`, 0.08]] },
    { y: 0.180, cx: side * 0.092, cz: -0.038, rx: 0.062, rz: 0.066, fold: 0.002, weights: [[`DEF-shin.${sfx}`, 0.86], [`DEF-foot.${sfx}`, 0.14]] },
    { y: 0.144, cx: side * 0.092, cz: -0.036, rx: 0.058, rz: 0.063, fold: 0.002, weights: [[`DEF-shin.${sfx}`, 0.78], [`DEF-foot.${sfx}`, 0.22]] },
  ];

  const radialSegs = 24;
  const stride = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const v = 1 - r / (rings.length - 1);

    for (let s = 0; s <= radialSegs; s++) {
      const frac = s / radialSegs;
      const theta = frac * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const ripple =
        Math.sin(theta * 5 + r * 0.88) * ring.fold +
        Math.cos(theta * 3 - r * 0.45) * (ring.fold * 0.35);

      const isInner = sinT * side < -0.2;
      const rxEff = isInner ? ring.rx * 0.86 : ring.rx;
      const kneeOut = ring.kneePleat && cosT > 0.35 ? (cosT - 0.35) * ring.kneePleat : 0;

      const x = ring.cx + sinT * (rxEff + ripple);
      const z = ring.cz + cosT * (ring.rz + ripple) + kneeOut;
      positions.push(x, ring.y, z);
      uvs.push(frac, v);

      const bIds = [0, 0, 0, 0];
      const bWts = [0, 0, 0, 0];
      let sum = 0;
      for (let k = 0; k < Math.min(4, ring.weights.length); k++) {
        bIds[k] = getBoneIndex(skeleton, ring.weights[k][0]);
        bWts[k] = ring.weights[k][1];
        sum += bWts[k];
      }
      if (sum > 0) {
        for (let k = 0; k < 4; k++) bWts[k] /= sum;
      }
      skinIndices.push(bIds[0], bIds[1], bIds[2], bIds[3]);
      skinWeights.push(bWts[0], bWts[1], bWts[2], bWts[3]);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  ownedGeos.push(geo);

  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Builds a sharp-tipped 6-point sculpted anime hair blade-ribbon along a Catmull-Rom curve.
 */
function buildHairStrandGeo(
  points: THREE.Vector3[],
  widthBase: number,
  thicknessBase: number,
  ownedGeos: THREE.BufferGeometry[],
  segs = 10
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const upRef = new THREE.Vector3(0, 1, 0);
  const altRef = new THREE.Vector3(1, 0, 0);
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();

  const ringVerts = 6;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPoint(t);
    curve.getTangent(t, tangent).normalize();

    const ref = Math.abs(tangent.dot(upRef)) > 0.92 ? altRef : upRef;
    side.crossVectors(tangent, ref).normalize();
    normal.crossVectors(side, tangent).normalize();

    const section = computeHairRibbonCrossSection(t, widthBase, thicknessBase);
    for (let k = 0; k < ringVerts; k++) {
      const pt = section[k];
      positions.push(
        p.x + side.x * pt.side + normal.x * pt.normal,
        p.y + side.y * pt.side + normal.y * pt.normal,
        p.z + side.z * pt.side + normal.z * pt.normal
      );
      uvs.push(k / ringVerts, 1 - t);
    }
  }

  for (let i = 0; i < segs; i++) {
    const base = i * ringVerts;
    const next = (i + 1) * ringVerts;
    for (let k = 0; k < ringVerts; k++) {
      const k2 = (k + 1) % ringVerts;
      indices.push(base + k, next + k, base + k2);
      indices.push(base + k2, next + k, next + k2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  ownedGeos.push(geo);
  return geo;
}

/**
 * Builds the reference-faithful sculpted ZZZ anime head, sharp jawline, left-ear silver hoop,
 * and 34-lock windswept spiky-layered dark-charcoal hair with crisp ink silhouette outlines.
 */
function buildSculptedHeadAndHair(
  faceMat: THREE.Material,
  skinMat: THREE.Material,
  hairMat: THREE.Material,
  metalMat: THREE.Material,
  inkThinMat: THREE.Material,
  castShadow: boolean,
  ownedGeos: THREE.BufferGeometry[],
  ownedMats: THREE.Material[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ModernProtagonistHead';

  // Sculpted sharp-jawed young adult anime cranium (slightly refined head size for heroic 8-head ratio)
  const headGeo = new THREE.SphereGeometry(0.110, 32, 24);
  const posAttr = headGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    let z = posAttr.getZ(i);

    x *= 0.84;
    y *= 1.15;
    z *= 1.06;

    // Sharp V-taper anime jawline & defined chin
    if (y < -0.018) {
      const jawT = THREE.MathUtils.clamp((-y - 0.018) / 0.108, 0, 1);
      x *= 1 - jawT * 0.34;
      if (z > 0) {
        z += jawT * 0.016 * Math.max(0, 1 - Math.abs(x) * 9.2);
      } else {
        z *= 1 - jawT * 0.22;
      }
    }
    if (z > 0.048 && y > -0.018 && y < 0.042) {
      z += 0.005;
    }
    posAttr.setXYZ(i, x, y, z);
  }
  headGeo.computeVertexNormals();
  ownedGeos.push(headGeo);

  const headMesh = new THREE.Mesh(headGeo, faceMat);
  headMesh.position.set(0, 1.706, 0.002);
  headMesh.castShadow = castShadow;
  headMesh.receiveShadow = true;
  addInkOutlineToMesh(headMesh, inkThinMat);
  group.add(headMesh);

  // Sculpted angular anime nose bridge (replaces raw cone for clean ZZZ 3/4 profile)
  const noseShape = new THREE.Shape();
  noseShape.moveTo(0, 0.020);
  noseShape.lineTo(0.015, -0.008);
  noseShape.lineTo(0.004, -0.014);
  noseShape.lineTo(0, -0.010);
  noseShape.closePath();
  const noseGeo = new THREE.ExtrudeGeometry(noseShape, {
    depth: 0.009,
    bevelEnabled: true,
    bevelThickness: 0.0025,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  noseGeo.translate(0, 0, -0.0045);
  noseGeo.rotateY(-Math.PI * 0.5);
  ownedGeos.push(noseGeo);
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.position.set(0, 1.678, 0.112);
  group.add(nose);

  // Signature angled white adhesive cheek bandage on left cheek (+X) matching reference portrait!
  const bandageShape = createRoundedRectShape(0.036, 0.015, 0.003);
  const bandageGeo = new THREE.ExtrudeGeometry(bandageShape, {
    depth: 0.0024,
    bevelEnabled: true,
    bevelThickness: 0.0008,
    bevelSize: 0.0008,
    bevelSegments: 1,
  });
  bandageGeo.center();
  ownedGeos.push(bandageGeo);
  const bandageMat = new THREE.MeshStandardMaterial({
    color: 0xf4f0e8,
    roughness: 0.72,
    metalness: 0.02,
  });
  ownedMats.push(bandageMat);
  const bandagePadGeo = new THREE.BoxGeometry(0.016, 0.011, 0.0034);
  ownedGeos.push(bandagePadGeo);
  const bandage = new THREE.Mesh(bandageGeo, bandageMat);
  bandage.position.set(0.048, 1.662, 0.098);
  bandage.rotation.set(0.14, 0.44, -0.46);
  group.add(bandage);
  const bandagePad = new THREE.Mesh(bandagePadGeo, bandageMat);
  bandagePad.position.set(0, 0, 0.0006);
  bandage.add(bandagePad);

  // Sculpted ears + signature silver hoop earring on left ear (+X)
  const earGeo = new THREE.SphereGeometry(0.022, 12, 10);
  earGeo.scale(0.42, 1.16, 0.76);
  ownedGeos.push(earGeo);
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * 0.092, 1.682, -0.006);
    ear.rotation.y = side * 0.24;
    addInkOutlineToMesh(ear, inkThinMat);
    group.add(ear);
  }

  const earringGeo = new THREE.TorusGeometry(0.0092, 0.0024, 8, 16);
  ownedGeos.push(earringGeo);
  const earring = new THREE.Mesh(earringGeo, metalMat);
  earring.position.set(0.098, 1.656, -0.002);
  earring.rotation.y = Math.PI * 0.45;
  group.add(earring);

  // Sculpted anatomical neck connecting head seamlessly into hoodie collar (athletic proportion)
  const neckGeo = new THREE.CylinderGeometry(0.055, 0.066, 0.135, 16);
  ownedGeos.push(neckGeo);
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.position.set(0, 1.564, -0.008);
  neckMesh.castShadow = castShadow;
  neckMesh.receiveShadow = true;
  addInkOutlineToMesh(neckMesh, inkThinMat);
  group.add(neckMesh);

  // Sculpted inner hair volume cap covering crown & occiput with zero bald gaps
  const capGeo = new THREE.SphereGeometry(0.123, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.72);
  capGeo.scale(0.92, 1.08, 1.11);
  ownedGeos.push(capGeo);
  const hairCap = new THREE.Mesh(capGeo, hairMat);
  hairCap.position.set(0, 1.726, -0.015);
  hairCap.rotation.x = -0.34;
  hairCap.castShadow = castShadow;
  hairCap.receiveShadow = true;
  addInkOutlineToMesh(hairCap, inkThinMat);
  group.add(hairCap);

  // Lush, bold sculpted ZZZ anime hair clumps matching the reference portrait & full-body!
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const strands: Array<{ pts: THREE.Vector3[]; w: number; h: number }> = [
    // --- Reference Portrait Sweeping Forehead Bangs (parted cleanly ABOVE eyes & brows!) ---
    { pts: [v(-0.022, 1.824, 0.056), v(-0.058, 1.798, 0.114), v(-0.088, 1.758, 0.116), v(-0.102, 1.716, 0.094)], w: 0.032, h: 0.015 },
    { pts: [v(0.004, 1.830, 0.058), v(-0.004, 1.802, 0.118), v(-0.012, 1.766, 0.122), v(-0.010, 1.744, 0.116)], w: 0.024, h: 0.013 },
    { pts: [v(0.028, 1.826, 0.056), v(0.056, 1.798, 0.114), v(0.084, 1.758, 0.114), v(0.098, 1.716, 0.092)], w: 0.032, h: 0.015 },
    { pts: [v(-0.054, 1.812, 0.044), v(-0.092, 1.768, 0.084), v(-0.112, 1.716, 0.078), v(-0.106, 1.662, 0.050)], w: 0.036, h: 0.016 },
    { pts: [v(0.056, 1.812, 0.044), v(0.094, 1.768, 0.084), v(0.112, 1.716, 0.076), v(0.106, 1.662, 0.048)], w: 0.036, h: 0.016 },

    // --- Controlled Stylish Crown Volume & Swept Crest (bold sculpted silhouette, no spindly antennas!) ---
    { pts: [v(-0.018, 1.822, 0.034), v(-0.052, 1.862, 0.048), v(-0.094, 1.862, 0.032)], w: 0.044, h: 0.019 },
    { pts: [v(0.012, 1.826, 0.024), v(0.044, 1.868, 0.034), v(0.088, 1.864, 0.020)], w: 0.044, h: 0.019 },
    { pts: [v(-0.026, 1.824, -0.008), v(-0.072, 1.864, -0.032), v(-0.124, 1.844, -0.062)], w: 0.048, h: 0.020 },
    { pts: [v(0.026, 1.824, -0.010), v(0.072, 1.862, -0.036), v(0.126, 1.838, -0.068)], w: 0.048, h: 0.020 },
    { pts: [v(0.000, 1.830, -0.014), v(-0.010, 1.868, -0.058), v(0.010, 1.848, -0.120)], w: 0.052, h: 0.021 },
    { pts: [v(-0.036, 1.822, -0.044), v(-0.080, 1.848, -0.094), v(-0.114, 1.806, -0.132)], w: 0.046, h: 0.019 },
    { pts: [v(0.038, 1.822, -0.044), v(0.084, 1.846, -0.094), v(0.118, 1.802, -0.130)], w: 0.046, h: 0.019 },

    // --- Dynamic Flaring Side & Temple Sweeps ---
    { pts: [v(-0.078, 1.790, 0.012), v(-0.120, 1.748, 0.008), v(-0.144, 1.694, -0.022), v(-0.126, 1.644, -0.044)], w: 0.044, h: 0.018 },
    { pts: [v(0.078, 1.790, 0.012), v(0.120, 1.748, 0.008), v(0.144, 1.694, -0.022), v(0.126, 1.644, -0.044)], w: 0.044, h: 0.018 },
    { pts: [v(-0.082, 1.778, -0.032), v(-0.128, 1.724, -0.068), v(-0.150, 1.664, -0.098), v(-0.122, 1.616, -0.104)], w: 0.046, h: 0.018 },
    { pts: [v(0.082, 1.778, -0.032), v(0.128, 1.724, -0.068), v(0.150, 1.664, -0.098), v(0.122, 1.616, -0.104)], w: 0.046, h: 0.018 },
    { pts: [v(-0.088, 1.724, -0.056), v(-0.132, 1.676, -0.084), v(-0.154, 1.634, -0.080)], w: 0.032, h: 0.014 },
    { pts: [v(0.088, 1.724, -0.056), v(0.132, 1.676, -0.084), v(0.154, 1.634, -0.080)], w: 0.032, h: 0.014 },

    // --- Heroic 3rd-Person Back Occiput Sweeping Layers ---
    { pts: [v(-0.012, 1.818, -0.058), v(-0.020, 1.762, -0.130), v(-0.028, 1.686, -0.150), v(-0.016, 1.612, -0.136)], w: 0.056, h: 0.020 },
    { pts: [v(0.024, 1.814, -0.060), v(0.034, 1.758, -0.130), v(0.042, 1.682, -0.148), v(0.028, 1.610, -0.134)], w: 0.054, h: 0.020 },
    { pts: [v(-0.056, 1.804, -0.056), v(-0.084, 1.742, -0.124), v(-0.096, 1.666, -0.142), v(-0.078, 1.596, -0.126)], w: 0.054, h: 0.020 },
    { pts: [v(0.058, 1.802, -0.056), v(0.086, 1.740, -0.124), v(0.098, 1.664, -0.140), v(0.080, 1.594, -0.124)], w: 0.054, h: 0.020 },

    // --- Flaring Layered Mid-Back Tips & Lower Nape ---
    { pts: [v(-0.036, 1.746, -0.100), v(-0.064, 1.674, -0.144), v(-0.084, 1.612, -0.150)], w: 0.042, h: 0.016 },
    { pts: [v(0.038, 1.746, -0.100), v(0.066, 1.672, -0.144), v(0.086, 1.610, -0.148)], w: 0.042, h: 0.016 },
    { pts: [v(0.002, 1.736, -0.106), v(0.010, 1.662, -0.150), v(0.004, 1.596, -0.152)], w: 0.046, h: 0.017 },
    { pts: [v(-0.028, 1.652, -0.118), v(-0.042, 1.594, -0.124), v(-0.034, 1.548, -0.110)], w: 0.038, h: 0.014 },
    { pts: [v(0.030, 1.652, -0.118), v(0.044, 1.594, -0.124), v(0.036, 1.548, -0.110)], w: 0.038, h: 0.014 },
    { pts: [v(0.000, 1.648, -0.122), v(0.004, 1.588, -0.128), v(-0.002, 1.544, -0.112)], w: 0.040, h: 0.014 },
    // --- Extra Reference Portrait Heroic Cowlick & Outer Temple Framing Wisps ---
    { pts: [v(-0.008, 1.832, 0.046), v(-0.026, 1.882, 0.072), v(-0.056, 1.894, 0.052)], w: 0.032, h: 0.015 },
    { pts: [v(0.014, 1.834, 0.044), v(0.042, 1.886, 0.064), v(0.078, 1.890, 0.044)], w: 0.030, h: 0.014 },
    { pts: [v(-0.062, 1.796, 0.068), v(-0.096, 1.748, 0.094), v(-0.100, 1.696, 0.078)], w: 0.022, h: 0.011 },
    { pts: [v(0.064, 1.796, 0.068), v(0.098, 1.748, 0.092), v(0.102, 1.696, 0.076)], w: 0.022, h: 0.011 },
  ];

  for (let i = 0; i < strands.length; i++) {
    const s = strands[i];
    const strandGeo = buildHairStrandGeo(s.pts, s.w, s.h, ownedGeos, 9);
    const strandMesh = new THREE.Mesh(strandGeo, hairMat);
    strandMesh.castShadow = castShadow;
    strandMesh.receiveShadow = true;
    // Ink-outline hero silhouette bangs, crown spikes, and back nape locks for razor-crisp ZZZ anime readability!
    if (i < 12 || i >= strands.length - 8) {
      addInkOutlineToMesh(strandMesh, inkThinMat);
    }
    group.add(strandMesh);
  }

  return group;
}

/**
 * Builds the reference-faithful MASSIVE STRUCTURED HIGH-NECK DRAPED HOOD (with bold deep-crimson
 * inner lining framing the collar & back), front silver zipper + crimson zip stripe + drawstrings,
 * AND the sleek BLACK & BOLD CRIMSON URBAN TACTICAL BACKPACK with prominent brushed-silver chest buckles!
 */
function buildHoodCollarAndBackpack(
  hoodieMat: THREE.Material,
  crimsonMat: THREE.Material,
  hoodLiningMat: THREE.Material,
  whiteMat: THREE.Material,
  backpackMat: THREE.Material,
  backpackTrimMat: THREE.Material,
  metalMat: THREE.Material,
  inkOutlineMat: THREE.Material,
  castShadow: boolean,
  ownedGeos: THREE.BufferGeometry[]
): { group: THREE.Group; drawstringPivot: THREE.Group } {
  const group = new THREE.Group();
  group.name = 'HoodieCollarAndBackpack';

  // 1. Dramatic Tall Structured Streetwear Hood Collar (rises high behind neck like the reference!)
  const buildDrapedHoodFold = (
    yBase: number,
    yBackBoost: number,
    radX: number,
    radZBack: number,
    radZFront: number,
    height: number,
    thickness: number,
    mat: THREE.Material,
    withOutline: boolean
  ): THREE.Mesh => {
    const segsU = 34;
    const segsV = 8;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const stride = segsU + 1;
    const startA = -Math.PI * 0.88;
    const endA = Math.PI * 0.88; // 0 = -Z back, ±PI = +Z front open collar

    for (let iv = 0; iv <= segsV; iv++) {
      const vf = iv / segsV;
      const lipOut = Math.sin(vf * Math.PI) * thickness;
      for (let iu = 0; iu <= segsU; iu++) {
        const uf = iu / segsU;
        const a = startA + (endA - startA) * uf;
        const sinA = Math.sin(a);
        const cosA = Math.cos(a);
        const backMask = Math.max(0, cosA);
        const foldRipple =
          (Math.sin(a * 5 + vf * 2.2) * 0.011 + Math.cos(a * 3 - vf * 1.4) * 0.005) *
          (0.35 + 0.65 * backMask);

        const rx = radX + lipOut * (0.76 + 0.56 * backMask) + foldRipple;
        const rz = (cosA >= 0 ? radZBack : radZFront) + lipOut * (0.44 + 0.96 * backMask) + foldRipple;

        const x = sinA * rx;
        const z = -0.022 - cosA * rz;
        const y =
          yBase +
          vf * height * (0.46 + 0.78 * backMask) +
          backMask * yBackBoost -
          Math.sin(vf * Math.PI) * 0.010;

        pos.push(x, y, z);
        uv.push(uf * 1.5, vf);
      }
    }
    for (let iv = 0; iv < segsV; iv++) {
      for (let iu = 0; iu < segsU; iu++) {
        const a = iv * stride + iu;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        idx.push(a, b, c);
        idx.push(b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    ownedGeos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    if (withOutline) {
      addInkOutlineToMesh(m, inkOutlineMat);
    }
    return m;
  };

  // Large structured billowing obsidian outer hood rising prominently behind neck/shoulders (exact reference silhouette!)
  group.add(buildDrapedHoodFold(1.404, 0.056, 0.166, 0.212, 0.140, 0.148, 0.042, hoodieMat, true));
  // Lower overlapping sculpted collar fold cascading over shoulders
  group.add(buildDrapedHoodFold(1.372, 0.024, 0.174, 0.220, 0.130, 0.072, 0.026, hoodieMat, false));
  // Rich deep-crimson inner hood lining clearly visible inside open collar & upper hood lip!
  group.add(buildDrapedHoodFold(1.434, 0.048, 0.136, 0.166, 0.118, 0.116, 0.022, hoodLiningMat, false));

  // Dark inner undershirt collar base bridging torso top cleanly around neck (zero hollow gap!)
  const collarBaseGeo = new THREE.CylinderGeometry(0.118, 0.142, 0.065, 18);
  ownedGeos.push(collarBaseGeo);
  const collarBase = new THREE.Mesh(collarBaseGeo, backpackTrimMat);
  collarBase.position.set(0, 1.462, -0.014);
  group.add(collarBase);

  // Crisp off-white crew-neck undershirt neckline peeking above open hoodie front
  const teeNeckGeo = new THREE.TorusGeometry(0.076, 0.012, 8, 18, Math.PI * 1.12);
  teeNeckGeo.rotateX(Math.PI * 0.5 + 0.16);
  ownedGeos.push(teeNeckGeo);
  const teeNeck = new THREE.Mesh(teeNeckGeo, whiteMat);
  teeNeck.position.set(0, 1.486, 0.008);
  teeNeck.rotation.z = -Math.PI * 0.06;
  group.add(teeNeck);

  // 2. Crisp front silver zipper track + YKK zipper pull + signature crimson right-front vertical pocket strip
  const zipTrackGeo = new THREE.BoxGeometry(0.011, 0.42, 0.010);
  const zipPullGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.014, 0.030, 0.004), {
    depth: 0.004,
    bevelEnabled: true,
    bevelThickness: 0.0015,
    bevelSize: 0.0015,
    bevelSegments: 2,
  });
  zipPullGeo.center();
  ownedGeos.push(zipTrackGeo, zipPullGeo);

  const zipPlacket = new THREE.Mesh(zipTrackGeo, metalMat);
  zipPlacket.position.set(0, 1.200, 0.146);
  group.add(zipPlacket);

  const zipPull = new THREE.Mesh(zipPullGeo, metalMat);
  zipPull.position.set(0, 1.400, 0.156);
  zipPull.rotation.x = -0.14;
  group.add(zipPull);

  const redPocketTrimGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.015, 0.138, 0.004), {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  redPocketTrimGeo.center();
  ownedGeos.push(redPocketTrimGeo);
  const redPocketTrim = new THREE.Mesh(redPocketTrimGeo, crimsonMat);
  redPocketTrim.position.set(-0.118, 1.095, 0.142);
  redPocketTrim.rotation.z = -0.32;
  group.add(redPocketTrim);

  // 3. Twin crisp thin off-white hoodie drawstrings with silver aglets (swaying smoothly in motion!)
  const drawstringPivot = new THREE.Group();
  drawstringPivot.position.set(0, 1.454, 0.128);
  const agletGeo = new THREE.CylinderGeometry(0.0048, 0.0045, 0.024, 8);
  const eyeletGeo = new THREE.TorusGeometry(0.0065, 0.0018, 6, 12);
  ownedGeos.push(agletGeo, eyeletGeo);

  for (const side of [-1, 1] as const) {
    const eyelet = new THREE.Mesh(eyeletGeo, metalMat);
    eyelet.position.set(side * 0.052, 1.454, 0.128);
    group.add(eyelet);

    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.052, 0.0, -0.002),
      new THREE.Vector3(side * 0.056, -0.070, 0.028),
      new THREE.Vector3(side * 0.052, -0.148, 0.035),
      new THREE.Vector3(side * 0.056, -0.212, 0.033),
    ]);
    const cordGeo = new THREE.TubeGeometry(cordCurve, 14, 0.0040, 7, false);
    ownedGeos.push(cordGeo);
    const cord = new THREE.Mesh(cordGeo, whiteMat);
    drawstringPivot.add(cord);

    const aglet = new THREE.Mesh(agletGeo, metalMat);
    aglet.position.set(side * 0.056, -0.224, 0.033);
    drawstringPivot.add(aglet);
  }
  group.add(drawstringPivot);

  // 4. REFERENCE-FAITHFUL BLACK & BOLD CRIMSON URBAN TACTICAL BACKPACK (ZERO cyan on pack!)
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 1.246, -0.174);

  // 4a. Sleek tapered obsidian-black ballistic main shell
  const packShape = new THREE.Shape();
  packShape.moveTo(-0.074, 0.164);
  packShape.lineTo(0.074, 0.164);
  packShape.quadraticCurveTo(0.114, 0.156, 0.124, 0.098);
  packShape.lineTo(0.116, -0.106);
  packShape.quadraticCurveTo(0.108, -0.150, 0.068, -0.158);
  packShape.lineTo(-0.068, -0.158);
  packShape.quadraticCurveTo(-0.108, -0.150, -0.116, -0.106);
  packShape.lineTo(-0.124, 0.098);
  packShape.quadraticCurveTo(-0.114, 0.156, -0.074, 0.164);

  const packHullGeo = new THREE.ExtrudeGeometry(packShape, {
    depth: 0.060,
    bevelEnabled: true,
    bevelThickness: 0.020,
    bevelSize: 0.014,
    bevelSegments: 3,
  });
  packHullGeo.translate(0, 0, -0.070);
  ownedGeos.push(packHullGeo);
  const packHull = new THREE.Mesh(packHullGeo, backpackMat);
  packHull.castShadow = castShadow;
  packHull.receiveShadow = true;
  addInkOutlineToMesh(packHull, inkOutlineMat);
  packGroup.add(packHull);

  // 4b. BOLD CRIMSON-RED angular side/upper accent shell panels (EXACTLY like the red backpack peeking behind his shoulder in reference!)
  const crimsonSideShape = new THREE.Shape();
  crimsonSideShape.moveTo(-0.024, 0.098);
  crimsonSideShape.lineTo(0.026, 0.080);
  crimsonSideShape.lineTo(0.020, -0.078);
  crimsonSideShape.lineTo(-0.022, -0.092);
  crimsonSideShape.closePath();

  const crimsonSideGeo = new THREE.ExtrudeGeometry(crimsonSideShape, {
    depth: 0.044,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  crimsonSideGeo.center();
  ownedGeos.push(crimsonSideGeo);

  for (const side of [-1, 1] as const) {
    const redWing = new THREE.Mesh(crimsonSideGeo, crimsonMat);
    redWing.position.set(side * 0.124, 0.014, -0.048);
    redWing.rotation.y = side * -0.22;
    redWing.castShadow = castShadow;
    addInkOutlineToMesh(redWing, inkOutlineMat);
    packGroup.add(redWing);
  }

  // 4c. Angled upper storm-flap lid overhanging the pack with bold crimson diagonal stripe!
  const lidShape = new THREE.Shape();
  lidShape.moveTo(-0.078, 0.068);
  lidShape.lineTo(0.078, 0.068);
  lidShape.quadraticCurveTo(0.110, 0.064, 0.116, 0.024);
  lidShape.lineTo(0.102, -0.048);
  lidShape.quadraticCurveTo(0.094, -0.062, 0.068, -0.066);
  lidShape.lineTo(0.0, -0.074);
  lidShape.lineTo(-0.068, -0.066);
  lidShape.quadraticCurveTo(-0.094, -0.062, -0.102, -0.048);
  lidShape.lineTo(-0.116, 0.024);
  lidShape.quadraticCurveTo(-0.110, 0.064, -0.078, 0.068);

  const lidGeo = new THREE.ExtrudeGeometry(lidShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.007,
    bevelSegments: 2,
  });
  lidGeo.translate(0, 0, -0.024);
  ownedGeos.push(lidGeo);
  const topLid = new THREE.Mesh(lidGeo, backpackTrimMat);
  topLid.position.set(0, 0.098, -0.072);
  topLid.rotation.x = 0.08;
  topLid.castShadow = castShadow;
  topLid.receiveShadow = true;
  addInkOutlineToMesh(topLid, inkOutlineMat);
  packGroup.add(topLid);

  // Bold crimson-red chevron accent bar across upper lid
  const lidRedBarGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.146, 0.022, 0.005), {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  lidRedBarGeo.center();
  ownedGeos.push(lidRedBarGeo);
  const lidRedBar = new THREE.Mesh(lidRedBarGeo, crimsonMat);
  lidRedBar.position.set(0, 0.084, -0.104);
  packGroup.add(lidRedBar);

  // 4d. Contoured beveled lower cargo pouch + crimson zip seam
  const podShape = createRoundedRectShape(0.188, 0.108, 0.022);
  const podGeo = new THREE.ExtrudeGeometry(podShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.007,
    bevelSegments: 2,
  });
  podGeo.translate(0, 0, -0.026);
  ownedGeos.push(podGeo);
  const packPod = new THREE.Mesh(podGeo, backpackMat);
  packPod.position.set(0, -0.072, -0.082);
  packPod.castShadow = castShadow;
  packPod.receiveShadow = true;
  addInkOutlineToMesh(packPod, inkOutlineMat);
  packGroup.add(packPod);

  const packZipTrimGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.166, 0.012, 0.004), {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  packZipTrimGeo.center();
  ownedGeos.push(packZipTrimGeo);
  const packZipTrim = new THREE.Mesh(packZipTrimGeo, crimsonMat);
  packZipTrim.position.set(0, -0.012, -0.112);
  packGroup.add(packZipTrim);

  // 4e. Top grab handle + twin vertical webbing straps & brushed-silver rectangular buckles
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.052, 0.156, -0.034),
    new THREE.Vector3(-0.038, 0.198, -0.042),
    new THREE.Vector3(0.0, 0.208, -0.046),
    new THREE.Vector3(0.038, 0.198, -0.042),
    new THREE.Vector3(0.052, 0.156, -0.034),
  ]);
  const handleGeo = new THREE.TubeGeometry(handleCurve, 14, 0.009, 8, false);
  ownedGeos.push(handleGeo);
  const topHandle = new THREE.Mesh(handleGeo, backpackTrimMat);
  packGroup.add(topHandle);

  const webGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.020, 0.254, 0.004), {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  webGeo.center();
  const packBuckleGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.032, 0.030, 0.005), {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  packBuckleGeo.center();
  ownedGeos.push(webGeo, packBuckleGeo);

  for (const sx of [-0.060, 0.060]) {
    const web = new THREE.Mesh(webGeo, backpackTrimMat);
    web.position.set(sx, 0.006, -0.100);
    packGroup.add(web);

    const buckle = new THREE.Mesh(packBuckleGeo, metalMat);
    buckle.position.set(sx, 0.038, -0.108);
    packGroup.add(buckle);
  }

  group.add(packGroup);

  // 5. Flat black ergonomic shoulder straps + PROMINENT brushed-silver rectangular chest buckles & crimson tabs!
  const chestBuckleGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.042, 0.052, 0.006), {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  chestBuckleGeo.center();
  const strapRedTagGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.036, 0.018, 0.004), {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  strapRedTagGeo.center();
  ownedGeos.push(chestBuckleGeo, strapRedTagGeo);

  for (const side of [-1, 1] as const) {
    const strapPts = [
      new THREE.Vector3(side * 0.094, 1.394, -0.178),
      new THREE.Vector3(side * 0.138, 1.484, -0.042),
      new THREE.Vector3(side * 0.136, 1.430, 0.114),
      new THREE.Vector3(side * 0.138, 1.280, 0.158),
      new THREE.Vector3(side * 0.168, 1.158, 0.108),
      new THREE.Vector3(side * 0.146, 1.110, -0.148),
    ];
    const strapGeo = buildFlatStrapGeo(strapPts, 0.042, 0.011, ownedGeos, 24, new THREE.Vector3(1, 0, 0));
    const strap = new THREE.Mesh(strapGeo, backpackTrimMat);
    strap.castShadow = castShadow;
    strap.receiveShadow = true;
    addInkOutlineToMesh(strap, inkOutlineMat);
    group.add(strap);

    // Prominent rectangular silver chest buckle + crimson woven tab (seen unmistakably in reference portrait!)
    const cBuckle = new THREE.Mesh(chestBuckleGeo, metalMat);
    cBuckle.position.set(side * 0.138, 1.330, 0.162);
    cBuckle.rotation.y = side * 0.22;
    group.add(cBuckle);

    const cTag = new THREE.Mesh(strapRedTagGeo, crimsonMat);
    cTag.position.set(side * 0.140, 1.284, 0.164);
    cTag.rotation.y = side * 0.22;
    group.add(cTag);
  }

  return { group, drawstringPivot };
}

/**
 * Builds sculpted beveled thigh cargo pockets matching the reference sheet:
 * prominent right-thigh cargo pocket with bold hanging crimson webbing strap + black keeper + silver clasp!
 */
function buildThighCargoPocket(
  side: 1 | -1,
  cargoMat: THREE.Material,
  crimsonMat: THREE.Material,
  backpackMat: THREE.Material,
  metalMat: THREE.Material,
  inkOutlineMat: THREE.Material,
  castShadow: boolean,
  ownedGeos: THREE.BufferGeometry[]
): { group: THREE.Group; strapPivot: THREE.Group | null } {
  const group = new THREE.Group();
  const outerX = side * 0.186;

  // Sculpted beveled gusseted cargo pocket hugging the leaner tapered thigh
  const pocketShape = createRoundedRectShape(0.118, 0.162, 0.016);
  const pocketGeo = new THREE.ExtrudeGeometry(pocketShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  pocketGeo.center();
  pocketGeo.rotateY(Math.PI * 0.5);
  ownedGeos.push(pocketGeo);

  const mainPocket = new THREE.Mesh(pocketGeo, cargoMat);
  mainPocket.position.set(outerX, 0.706, 0.006);
  mainPocket.rotation.z = side * -0.04;
  mainPocket.castShadow = castShadow;
  mainPocket.receiveShadow = true;
  addInkOutlineToMesh(mainPocket, inkOutlineMat);
  group.add(mainPocket);

  // Angled beveled storm flap
  const flapShape = createRoundedRectShape(0.124, 0.046, 0.008);
  const flapGeo = new THREE.ExtrudeGeometry(flapShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  flapGeo.center();
  flapGeo.rotateY(Math.PI * 0.5);
  ownedGeos.push(flapGeo);

  const flap = new THREE.Mesh(flapGeo, backpackMat);
  flap.position.set(outerX + side * 0.005, 0.772, 0.006);
  flap.rotation.z = side * -0.10;
  flap.castShadow = castShadow;
  addInkOutlineToMesh(flap, inkOutlineMat);
  group.add(flap);

  const snapGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.009, 8);
  snapGeo.rotateZ(Math.PI * 0.5);
  ownedGeos.push(snapGeo);
  for (const sz of [-0.030, 0.036]) {
    const snap = new THREE.Mesh(snapGeo, metalMat);
    snap.position.set(outerX + side * 0.022, 0.758, 0.006 + sz);
    group.add(snap);
  }

  let strapPivot: THREE.Group | null = null;

  if (side === -1) {
    // Character's RIGHT thigh (-X): iconic dangling crimson strap + black keeper + silver clasp (reference!)
    strapPivot = new THREE.Group();
    strapPivot.position.set(outerX - 0.020, 0.678, 0.020);

    const redStrapPts = [
      new THREE.Vector3(0, 0.0, 0),
      new THREE.Vector3(-0.006, -0.060, 0.006),
      new THREE.Vector3(-0.011, -0.128, -0.004),
      new THREE.Vector3(-0.008, -0.184, -0.014),
    ];
    const redStrapGeo = buildFlatStrapGeo(redStrapPts, 0.030, 0.007, ownedGeos, 12, new THREE.Vector3(0, 0, 1));
    const redStrap = new THREE.Mesh(redStrapGeo, crimsonMat);
    redStrap.castShadow = castShadow;
    addInkOutlineToMesh(redStrap, inkOutlineMat);
    strapPivot.add(redStrap);

    const loopGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.036, 0.038, 0.005), {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    });
    loopGeo.center();
    loopGeo.rotateY(Math.PI * 0.5);
    ownedGeos.push(loopGeo);
    const blackLoop = new THREE.Mesh(loopGeo, backpackMat);
    blackLoop.position.set(-0.004, -0.026, 0.003);
    strapPivot.add(blackLoop);

    const claspGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.036, 0.026, 0.004), {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    });
    claspGeo.center();
    claspGeo.rotateY(Math.PI * 0.5);
    ownedGeos.push(claspGeo);
    const clasp = new THREE.Mesh(claspGeo, metalMat);
    clasp.position.set(-0.009, -0.184, -0.014);
    strapPivot.add(clasp);

    group.add(strapPivot);

    // Silver hip D-ring above right pocket
    const hipClipGeo = new THREE.TorusGeometry(0.016, 0.0034, 8, 16);
    ownedGeos.push(hipClipGeo);
    const hipClip = new THREE.Mesh(hipClipGeo, metalMat);
    hipClip.position.set(-0.172, 0.856, 0.064);
    hipClip.rotation.y = 0.62;
    group.add(hipClip);
  }

  return { group, strapPivot };
}

/**
 * Builds sleek tactical fingerless gloves matching the reference sheet:
 * matte black palm & knuckle armor, crisp crimson back-of-hand emblem & wrist tab, slim inner palm for clean weapon grips!
 */
function buildFingerlessGlove(
  side: 1 | -1,
  gloveMat: THREE.Material,
  skinMat: THREE.Material,
  crimsonMat: THREE.Material,
  metalMat: THREE.Material,
  ownedGeos: THREE.BufferGeometry[]
): THREE.Group {
  const group = new THREE.Group();
  const wristX = side * 0.752;
  const palmX = side * 0.806;

  const cuffGeo = new THREE.CylinderGeometry(0.044, 0.046, 0.052, 14);
  cuffGeo.rotateZ(Math.PI * 0.5);
  ownedGeos.push(cuffGeo);
  const cuff = new THREE.Mesh(cuffGeo, gloveMat);
  cuff.position.set(wristX, 1.436, -0.064);
  group.add(cuff);

  const palmShape = createRoundedRectShape(0.092, 0.090, 0.018);
  const palmGeo = new THREE.ExtrudeGeometry(palmShape, {
    depth: 0.034,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  palmGeo.center();
  palmGeo.rotateX(Math.PI * 0.5);
  ownedGeos.push(palmGeo);
  const palm = new THREE.Mesh(palmGeo, gloveMat);
  palm.position.set(palmX, 1.435, -0.058);
  group.add(palm);

  const knuckleGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.022, 0.086, 0.006), {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  knuckleGeo.center();
  knuckleGeo.rotateX(Math.PI * 0.5);
  ownedGeos.push(knuckleGeo);
  const knuckle = new THREE.Mesh(knuckleGeo, gloveMat);
  knuckle.position.set(side * 0.846, 1.454, -0.056);
  group.add(knuckle);

  // Sculpted anatomical curled tan fingers + thumb gripping weapon hilts cleanly!
  const proxFingerGeo = new THREE.CapsuleGeometry(0.0095, 0.024, 4, 8);
  proxFingerGeo.rotateZ(Math.PI * 0.42 * side);
  const distFingerGeo = new THREE.CapsuleGeometry(0.0085, 0.022, 4, 8);
  distFingerGeo.rotateZ(Math.PI * 0.14 * side);
  ownedGeos.push(proxFingerGeo, distFingerGeo);
  for (let i = 0; i < 4; i++) {
    const fz = -0.088 + i * 0.021;
    const prox = new THREE.Mesh(proxFingerGeo, skinMat);
    prox.position.set(side * 0.858, 1.428, fz);
    group.add(prox);
    const dist = new THREE.Mesh(distFingerGeo, skinMat);
    dist.position.set(side * 0.870, 1.404, fz);
    group.add(dist);
  }
  const thumbGeo = new THREE.CapsuleGeometry(0.0105, 0.032, 4, 8);
  thumbGeo.rotateX(0.45);
  thumbGeo.rotateZ(-0.22 * side);
  ownedGeos.push(thumbGeo);
  const thumb = new THREE.Mesh(thumbGeo, skinMat);
  thumb.position.set(side * 0.822, 1.416, -0.010);
  group.add(thumb);

  const emblemGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.034, 0.034, 0.006), {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  emblemGeo.center();
  emblemGeo.rotateX(Math.PI * 0.5);
  ownedGeos.push(emblemGeo);
  const emblem = new THREE.Mesh(emblemGeo, crimsonMat);
  emblem.position.set(side * 0.804, 1.460, -0.056);
  group.add(emblem);

  const wristTabGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.020, 0.044, 0.004), {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  wristTabGeo.center();
  wristTabGeo.rotateX(Math.PI * 0.5);
  ownedGeos.push(wristTabGeo);
  const wristTab = new THREE.Mesh(wristTabGeo, crimsonMat);
  wristTab.position.set(wristX, 1.464, -0.064);
  group.add(wristTab);

  const rivetGeo = new THREE.BoxGeometry(0.014, 0.009, 0.024);
  ownedGeos.push(rivetGeo);
  const rivet = new THREE.Mesh(rivetGeo, metalMat);
  rivet.position.set(wristX - side * 0.012, 1.467, -0.064);
  group.add(rivet);

  return group;
}

function buildFootprintExtrusion(
  side: 1 | -1,
  halfWidth: number,
  zBack: number,
  zFront: number,
  depth: number,
  bevelThickness: number,
  bevelSize: number,
  fx: number,
  bottomY: number,
  ownedGeos: THREE.BufferGeometry[]
): THREE.BufferGeometry {
  const pts = computeSneakerSoleContour(side, halfWidth, zBack, zFront);
  const shape = new THREE.Shape();
  shape.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const midX = (prev.x + curr.x) * 0.5;
    const midY = (prev.y + curr.y) * 0.5;
    shape.quadraticCurveTo(prev.x, prev.y, midX, midY);
  }
  const last = pts[pts.length - 1];
  const first = pts[0];
  shape.quadraticCurveTo(last.x, last.y, first.x, first.y);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0,
    bevelThickness,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 8,
  });

  geo.rotateX(Math.PI * 0.5);
  geo.computeBoundingBox();
  const minY = geo.boundingBox ? geo.boundingBox.min.y : 0;
  geo.translate(fx, bottomY - minY, 0);
  geo.computeVertexNormals();
  ownedGeos.push(geo);
  return geo;
}

/**
 * Builds iconic reference-faithful high-top streetwear sneakers:
 * crisp white chunky midsole & toebox, cool light-gray quarter/collar, bold angular crimson
 * side V-chevron graphic, crimson collar rim & rear pull-loop, black lacing cage + white laces,
 * and tall white tongue with black square "X" crimson patch — dead flush at y = 0.000!
 */
function buildHighTopSneaker(
  side: 1 | -1,
  whiteMat: THREE.Material,
  grayMat: THREE.Material,
  darkMat: THREE.Material,
  crimsonMat: THREE.Material,
  metalMat: THREE.Material,
  tongueMat: THREE.Material,
  inkOutlineMat: THREE.Material,
  castShadow: boolean,
  ownedGeos: THREE.BufferGeometry[]
): THREE.Group {
  const group = new THREE.Group();
  const fx = side * 0.098;

  // 1. Dark rubber tread outsole — strictly dead-flush at y = 0.000!
  const outsoleGeo = buildFootprintExtrusion(side, 0.068, -0.106, 0.222, 0.011, 0.003, 0.003, fx, 0.0, ownedGeos);
  const outsole = new THREE.Mesh(outsoleGeo, darkMat);
  outsole.castShadow = castShadow;
  outsole.receiveShadow = true;
  group.add(outsole);

  // 2. Sculpted chunky white athletic streetwear midsole (y = 0.015..0.055)
  const midsoleGeo = buildFootprintExtrusion(side, 0.070, -0.108, 0.224, 0.026, 0.007, 0.005, fx, 0.015, ownedGeos);
  const midsole = new THREE.Mesh(midsoleGeo, whiteMat);
  midsole.castShadow = castShadow;
  midsole.receiveShadow = true;
  addInkOutlineToMesh(midsole, inkOutlineMat);
  group.add(midsole);

  // Bold crimson midsole heel stabilizer wedge
  const heelWedgeGeo = new THREE.CylinderGeometry(0.068, 0.071, 0.018, 16, 1, false, Math.PI * 0.65, Math.PI * 0.70);
  ownedGeos.push(heelWedgeGeo);
  const heelWedge = new THREE.Mesh(heelWedgeGeo, crimsonMat);
  heelWedge.position.set(fx, 0.036, -0.050);
  group.add(heelWedge);

  // 3. Smooth contoured white toebox & vamp upper
  const toeUpperGeo = new THREE.SphereGeometry(0.067, 18, 12);
  toeUpperGeo.scale(0.96, 0.70, 1.38);
  ownedGeos.push(toeUpperGeo);
  const toeUpper = new THREE.Mesh(toeUpperGeo, whiteMat);
  toeUpper.position.set(fx, 0.068, 0.138);
  toeUpper.castShadow = castShadow;
  toeUpper.receiveShadow = true;
  addInkOutlineToMesh(toeUpper, inkOutlineMat);
  group.add(toeUpper);

  // 4. Anatomical cool light-gray quarter shell
  const quarterGeo = buildFootprintExtrusion(side, 0.062, -0.096, 0.122, 0.056, 0.012, 0.006, fx, 0.048, ownedGeos);
  const quarter = new THREE.Mesh(quarterGeo, grayMat);
  quarter.castShadow = castShadow;
  quarter.receiveShadow = true;
  addInkOutlineToMesh(quarter, inkOutlineMat);
  group.add(quarter);

  // 5. Curved dark-charcoal wrap-around heel cup
  const heelCupGeo = new THREE.CylinderGeometry(0.067, 0.070, 0.074, 18, 1, false, Math.PI * 0.54, Math.PI * 0.92);
  ownedGeos.push(heelCupGeo);
  const heelCup = new THREE.Mesh(heelCupGeo, darkMat);
  heelCup.position.set(fx, 0.090, -0.044);
  heelCup.castShadow = castShadow;
  heelCup.receiveShadow = true;
  group.add(heelCup);

  // 6. Padded high-top ankle collar (reaches y = 0.194 so tapered cargo cuff tucks into it!)
  const collarGeo = new THREE.CylinderGeometry(0.063, 0.067, 0.096, 18);
  collarGeo.scale(0.95, 1.0, 1.15);
  ownedGeos.push(collarGeo);
  const collar = new THREE.Mesh(collarGeo, grayMat);
  collar.position.set(fx, 0.146, -0.034);
  collar.castShadow = castShadow;
  collar.receiveShadow = true;
  addInkOutlineToMesh(collar, inkOutlineMat);
  group.add(collar);

  // Bold crimson top collar rim & rear pull-loop
  const collarTrimGeo = new THREE.TorusGeometry(0.062, 0.011, 10, 20);
  collarTrimGeo.rotateX(Math.PI * 0.5);
  collarTrimGeo.scale(0.96, 1.0, 1.14);
  ownedGeos.push(collarTrimGeo);
  const collarTrim = new THREE.Mesh(collarTrimGeo, crimsonMat);
  collarTrim.position.set(fx, 0.186, -0.034);
  group.add(collarTrim);

  const pullLoopGeo = new THREE.TorusGeometry(0.016, 0.0048, 8, 14, Math.PI * 1.15);
  pullLoopGeo.rotateY(Math.PI * 0.5);
  ownedGeos.push(pullLoopGeo);
  const pullLoop = new THREE.Mesh(pullLoopGeo, crimsonMat);
  pullLoop.position.set(fx, 0.178, -0.104);
  pullLoop.rotation.x = -0.35;
  group.add(pullLoop);

  // 7. BOLD ANGULAR CRIMSON V-CHEVRON GRAPHIC on both sneaker sides (matches reference sneakers!)
  const chevronShape = new THREE.Shape();
  chevronShape.moveTo(-0.062, -0.010);
  chevronShape.lineTo(0.004, -0.028);
  chevronShape.lineTo(0.064, 0.022);
  chevronShape.lineTo(0.056, 0.036);
  chevronShape.lineTo(0.002, -0.006);
  chevronShape.lineTo(-0.058, 0.008);
  chevronShape.closePath();

  const chevronGeo = new THREE.ExtrudeGeometry(chevronShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  chevronGeo.center();
  chevronGeo.rotateY(Math.PI * 0.5);
  ownedGeos.push(chevronGeo);

  for (const sFace of [-1, 1] as const) {
    const chevron = new THREE.Mesh(chevronGeo, crimsonMat);
    chevron.position.set(fx + sFace * 0.065, 0.090, 0.016);
    group.add(chevron);
  }

  // 8. Tall white tongue with black square "X" crimson badge + black eyestay cage + white laces
  const tongueGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.072, 0.122, 0.014), {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  tongueGeo.center();
  ownedGeos.push(tongueGeo);
  const tongue = new THREE.Mesh(tongueGeo, tongueMat);
  tongue.position.set(fx, 0.162, 0.044);
  tongue.rotation.x = -0.34;
  addInkOutlineToMesh(tongue, inkOutlineMat);
  group.add(tongue);

  const eyestayGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.084, 0.104, 0.012), {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  eyestayGeo.center();
  eyestayGeo.rotateX(Math.PI * 0.5);
  ownedGeos.push(eyestayGeo);
  const eyestay = new THREE.Mesh(eyestayGeo, darkMat);
  eyestay.position.set(fx, 0.110, 0.080);
  eyestay.rotation.x = 0.48;
  group.add(eyestay);

  const laceGeo = new THREE.CapsuleGeometry(0.0048, 0.068, 4, 8);
  laceGeo.rotateZ(Math.PI * 0.5);
  const eyeletGeo = new THREE.TorusGeometry(0.0045, 0.0014, 6, 10);
  ownedGeos.push(laceGeo, eyeletGeo);

  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const ly = 0.095 + t * 0.048;
    const lz = 0.120 - t * 0.056;
    const lace = new THREE.Mesh(laceGeo, whiteMat);
    lace.position.set(fx, ly, lz);
    lace.rotation.x = 0.48;
    group.add(lace);

    for (const sFace of [-1, 1] as const) {
      const eyelet = new THREE.Mesh(eyeletGeo, metalMat);
      eyelet.position.set(fx + sFace * 0.038, ly, lz);
      eyelet.rotation.x = -0.9;
      group.add(eyelet);
    }
  }

  return group;
}

/**
 * Builds and attaches the ZZZ Reference-Faithful Urban Streetwear Protagonist onto the cloned
 * 53-bone UAL humanoid skeleton with inverted-hull ink outlines, crisp 2-band cel shading,
 * tailored heroic proportions, dramatic crimson-lined hood, black & red tactical pack, and
 * strict resource disposal hygiene.
 */
export function buildModernProtagonistVisuals(
  clonedScene: THREE.Object3D,
  primarySkeleton: THREE.Skeleton,
  primaryBindMatrix: THREE.Matrix4,
  mannequinParent: THREE.Object3D,
  findBone: (name: string) => THREE.Bone | null,
  castShadow: boolean
): ModernProtagonistBuildResult {
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTex: THREE.Texture[] = [];

  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    ownedTex.push(t);
    return t;
  };

  // --- Stylized ZZZ Graphic Textures ---
  const torsoTex = trackTex(createHoodieTorsoTexture());
  const rightSleeveTex = trackTex(createHoodieSleeveTexture(true));
  const leftSleeveTex = trackTex(createHoodieSleeveTexture(false));
  const cargoTex = trackTex(createCargoDenimTexture());
  const whiteUndershirtTex = trackTex(createWhiteUndershirtTexture());
  const faceTex = trackTex(createStylizedFaceTexture());
  const hairTex = trackTex(createStylizedHairTexture());
  const tongueTex = trackTex(createSneakerTongueTexture());

  // --- Inverted-Hull ZZZ Dark Ink Outline Materials ---
  const inkGarmentMat = trackMat(createInkOutlineMaterial(0.0046, 0x090b12));
  const inkThinMat = trackMat(createInkOutlineMaterial(0.0028, 0x090b12));

  // --- Crisp 2-Band Cel-Shaded Streetwear Materials (Strict Black / White / Crimson / Silver Palette!) ---
  const hoodieMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: torsoTex,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  applyStylizedSurfaceResponse(
    hoodieMat,
    {
      rimStrength: 0.14,
      urbanRimBoost: 1.45,
      rimColor: [0.52, 0.62, 0.78],
      celBlend: 0.72,
      shadowTint: [0.76, 0.84, 1.08],
      specPunch: 0.08,
    },
    'hoodie_torso_v5'
  );

  const hoodieRightSleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rightSleeveTex,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  applyStylizedSurfaceResponse(
    hoodieRightSleeveMat,
    {
      rimStrength: 0.14,
      urbanRimBoost: 1.45,
      rimColor: [0.52, 0.62, 0.78],
      celBlend: 0.72,
      shadowTint: [0.76, 0.84, 1.08],
      specPunch: 0.08,
    },
    'hoodie_rsleeve_v5'
  );

  const hoodieLeftSleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: leftSleeveTex,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  applyStylizedSurfaceResponse(
    hoodieLeftSleeveMat,
    {
      rimStrength: 0.14,
      urbanRimBoost: 1.45,
      rimColor: [0.52, 0.62, 0.78],
      celBlend: 0.72,
      shadowTint: [0.76, 0.84, 1.08],
      specPunch: 0.08,
    },
    'hoodie_lsleeve_v5'
  );

  // Signature bold ZZZ crimson red (backpack accents, sleeve slashes, thigh strap, sneaker chevron!)
  const crimsonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd61a32,
      roughness: 0.52,
      metalness: 0.06,
      side: THREE.DoubleSide,
    })
  );
  applyStylizedSurfaceResponse(
    crimsonMat,
    {
      rimStrength: 0.14,
      urbanRimBoost: 1.3,
      rimColor: [0.92, 0.32, 0.38],
      celBlend: 0.68,
      shadowTint: [0.80, 0.64, 0.78],
      specPunch: 0.22,
    },
    'crimson_v5'
  );

  // Richer deep-matte crimson fleece for inner hood lining (never looks bright coral-pink!)
  const hoodLiningCrimsonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9e1123,
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  applyStylizedSurfaceResponse(
    hoodLiningCrimsonMat,
    {
      rimStrength: 0.06,
      urbanRimBoost: 1.1,
      rimColor: [0.76, 0.20, 0.26],
      celBlend: 0.64,
      shadowTint: [0.70, 0.56, 0.68],
      specPunch: 0.06,
    },
    'hood_lining_v5'
  );

  const whiteHemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: whiteUndershirtTex,
      roughness: 0.84,
      metalness: 0.01,
      side: THREE.DoubleSide,
    })
  );
  applyStylizedSurfaceResponse(
    whiteHemMat,
    {
      rimStrength: 0.08,
      urbanRimBoost: 1.15,
      rimColor: [0.78, 0.84, 0.94],
      celBlend: 0.64,
      shadowTint: [0.78, 0.84, 1.02],
      specPunch: 0.06,
    },
    'white_hem_v5'
  );

  const cargoMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdde5f4,
      map: cargoTex,
      roughness: 0.82,
      metalness: 0.03,
      side: THREE.DoubleSide,
    })
  );
  applyStylizedSurfaceResponse(
    cargoMat,
    {
      rimStrength: 0.13,
      urbanRimBoost: 1.4,
      rimColor: [0.52, 0.64, 0.82],
      celBlend: 0.70,
      shadowTint: [0.74, 0.82, 1.08],
      specPunch: 0.14,
    },
    'cargo_v5'
  );

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4a483,
      roughness: 0.68,
      metalness: 0.01,
    })
  );
  applyStylizedSurfaceResponse(
    skinMat,
    {
      rimStrength: 0.10,
      urbanRimBoost: 1.2,
      rimColor: [0.94, 0.76, 0.64],
      celBlend: 0.62,
      shadowTint: [0.96, 0.76, 0.70],
      specPunch: 0.08,
    },
    'skin_v5'
  );

  const faceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: faceTex,
      roughness: 0.66,
      metalness: 0.01,
    })
  );
  applyStylizedSurfaceResponse(
    faceMat,
    {
      rimStrength: 0.10,
      urbanRimBoost: 1.2,
      rimColor: [0.94, 0.76, 0.64],
      celBlend: 0.62,
      shadowTint: [0.96, 0.76, 0.70],
      specPunch: 0.08,
    },
    'face_v5'
  );

  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hairTex,
      roughness: 0.66,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  applyStylizedSurfaceResponse(
    hairMat,
    {
      rimStrength: 0.07,
      urbanRimBoost: 1.1,
      rimColor: [0.40, 0.48, 0.64],
      celBlend: 0.68,
      shadowTint: [0.74, 0.80, 1.04],
      hairSheen: 0.30,
      specPunch: 0.14,
    },
    'hair_v5'
  );

  const gloveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x191e28,
      roughness: 0.56,
      metalness: 0.12,
    })
  );
  applyStylizedSurfaceResponse(
    gloveMat,
    {
      rimStrength: 0.13,
      urbanRimBoost: 1.4,
      rimColor: [0.54, 0.64, 0.80],
      celBlend: 0.66,
      specPunch: 0.24,
    },
    'glove_v5'
  );

  const backpackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x202634,
      roughness: 0.62,
      metalness: 0.12,
    })
  );
  applyStylizedSurfaceResponse(
    backpackMat,
    {
      rimStrength: 0.13,
      urbanRimBoost: 1.4,
      rimColor: [0.54, 0.66, 0.82],
      celBlend: 0.68,
      shadowTint: [0.76, 0.84, 1.08],
      specPunch: 0.24,
    },
    'pack_v5'
  );

  const backpackTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x151923,
      roughness: 0.52,
      metalness: 0.16,
    })
  );
  applyStylizedSurfaceResponse(
    backpackTrimMat,
    {
      rimStrength: 0.13,
      urbanRimBoost: 1.4,
      rimColor: [0.54, 0.66, 0.82],
      celBlend: 0.68,
      specPunch: 0.24,
    },
    'pack_trim_v5'
  );

  const metalHardwareMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2cee0,
      roughness: 0.22,
      metalness: 0.86,
      envMapIntensity: 1.5,
    })
  );

  const sneakerWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4f7fc,
      roughness: 0.44,
      metalness: 0.04,
    })
  );
  applyStylizedSurfaceResponse(
    sneakerWhiteMat,
    {
      rimStrength: 0.14,
      urbanRimBoost: 1.35,
      rimColor: [0.86, 0.92, 1.0],
      celBlend: 0.64,
      specPunch: 0.24,
    },
    'shoe_w_v5'
  );

  const sneakerGrayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb6c0cf,
      roughness: 0.62,
      metalness: 0.04,
    })
  );
  applyStylizedSurfaceResponse(
    sneakerGrayMat,
    {
      rimStrength: 0.15,
      urbanRimBoost: 1.4,
      rimColor: [0.76, 0.84, 0.96],
      celBlend: 0.66,
      specPunch: 0.18,
    },
    'shoe_g_v5'
  );

  const sneakerDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181c26,
      roughness: 0.48,
      metalness: 0.10,
    })
  );
  applyStylizedSurfaceResponse(
    sneakerDarkMat,
    {
      rimStrength: 0.15,
      urbanRimBoost: 1.5,
      rimColor: [0.58, 0.70, 0.86],
      celBlend: 0.66,
      specPunch: 0.26,
    },
    'shoe_d_v5'
  );

  const sneakerTongueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tongueTex,
      roughness: 0.54,
      metalness: 0.04,
    })
  );

  // --- 1. Vertex-Weighted SkinnedMesh Streetwear Garments + Paired Inverted-Hull Ink Outlines ---
  const skinnedGarments: THREE.SkinnedMesh[] = [];

  // Lean athletic V-taper cropped zip-hoodie torso (matches reference silhouette!)
  const hoodieTorso = buildSkinnedTubeRings(
    primarySkeleton,
    [
      { y: 1.490, zOffset: -0.015, rx: 0.142, rzFront: 0.118, rzBack: 0.134, foldAmp: 0.002, foldFreq: 5, weights: [['DEF-neck', 0.40], ['DEF-spine.003', 0.60]] },
      { y: 1.442, zOffset: -0.020, rx: 0.214, rzFront: 0.148, rzBack: 0.172, foldAmp: 0.005, foldFreq: 6, weights: [['DEF-spine.003', 0.88], ['DEF-neck', 0.12]] },
      { y: 1.375, zOffset: -0.019, rx: 0.210, rzFront: 0.152, rzBack: 0.172, foldAmp: 0.006, foldFreq: 6, weights: [['DEF-spine.003', 0.82], ['DEF-spine.002', 0.18]] },
      { y: 1.298, zOffset: -0.015, rx: 0.194, rzFront: 0.150, rzBack: 0.160, foldAmp: 0.007, foldFreq: 6, weights: [['DEF-spine.003', 0.42], ['DEF-spine.002', 0.58]] },
      { y: 1.216, zOffset: -0.012, rx: 0.184, rzFront: 0.146, rzBack: 0.152, foldAmp: 0.008, foldFreq: 7, weights: [['DEF-spine.002', 0.78], ['DEF-spine.001', 0.22]] },
      { y: 1.132, zOffset: -0.012, rx: 0.180, rzFront: 0.144, rzBack: 0.148, foldAmp: 0.009, foldFreq: 7, weights: [['DEF-spine.002', 0.35], ['DEF-spine.001', 0.65]] },
      { y: 1.050, zOffset: -0.014, rx: 0.184, rzFront: 0.144, rzBack: 0.150, foldAmp: 0.009, foldFreq: 7, weights: [['DEF-spine.001', 0.68], ['DEF-hips', 0.32]] },
      { y: 0.992, zOffset: -0.016, rx: 0.186, rzFront: 0.144, rzBack: 0.150, foldAmp: 0.008, foldFreq: 7, weights: [['DEF-hips', 0.65], ['DEF-spine.001', 0.35]] },
      { y: 0.962, zOffset: -0.015, rx: 0.176, rzFront: 0.136, rzBack: 0.142, foldAmp: 0.003, foldFreq: 6, weights: [['DEF-hips', 0.84], ['DEF-spine.001', 0.16]] },
      { y: 0.934, zOffset: -0.014, rx: 0.170, rzFront: 0.132, rzBack: 0.138, foldAmp: 0.002, foldFreq: 6, weights: [['DEF-hips', 0.90], ['DEF-spine.001', 0.10]] },
    ],
    32,
    hoodieMat,
    castShadow,
    ownedGeos,
    1.0,
    1.0,
    true,
    true
  );
  skinnedGarments.push(hoodieTorso);

  // Crisp tailored off-white layered tee peeking cleanly beneath cropped hoodie waistband
  const whiteHem = buildSkinnedTubeRings(
    primarySkeleton,
    [
      { y: 0.954, zOffset: -0.014, rx: 0.168, rzFront: 0.130, rzBack: 0.136, foldAmp: 0.003, foldFreq: 6, hemScoop: 0.15, weights: [['DEF-hips', 0.86], ['DEF-spine.001', 0.14]] },
      { y: 0.914, zOffset: -0.013, rx: 0.174, rzFront: 0.136, rzBack: 0.142, foldAmp: 0.005, foldFreq: 7, hemScoop: 0.60, weights: [['DEF-hips', 0.95], ['DEF-spine.001', 0.05]] },
      { y: 0.876, zOffset: -0.012, rx: 0.178, rzFront: 0.140, rzBack: 0.146, foldAmp: 0.006, foldFreq: 7, hemScoop: 0.90, weights: [['DEF-hips', 1.0]] },
    ],
    28,
    whiteHemMat,
    castShadow,
    ownedGeos,
    1.0,
    1.0,
    true,
    false
  );
  skinnedGarments.push(whiteHem);

  // Dramatically bloused hoodie sleeves (right sleeve displays bold "404" + crimson slashes + forearm stripe!)
  skinnedGarments.push(buildHoodieSleeveSkinned(primarySkeleton, 1, hoodieLeftSleeveMat, castShadow, ownedGeos));
  skinnedGarments.push(buildHoodieSleeveSkinned(primarySkeleton, -1, hoodieRightSleeveMat, castShadow, ownedGeos));

  // Sleek tapered cargo pelvic yoke
  const cargoPelvis = buildSkinnedTubeRings(
    primarySkeleton,
    [
      { y: 0.946, zOffset: -0.012, rx: 0.172, rzFront: 0.126, rzBack: 0.134, foldAmp: 0.003, foldFreq: 6, weights: [['DEF-hips', 1.0]] },
      { y: 0.868, zOffset: -0.010, rx: 0.178, rzFront: 0.124, rzBack: 0.132, foldAmp: 0.005, foldFreq: 6, weights: [['DEF-hips', 0.90], ['DEF-thigh.L', 0.05], ['DEF-thigh.R', 0.05]] },
      { y: 0.790, zOffset: -0.008, rx: 0.172, rzFront: 0.114, rzBack: 0.122, foldAmp: 0.004, foldFreq: 6, weights: [['DEF-hips', 0.75], ['DEF-thigh.L', 0.125], ['DEF-thigh.R', 0.125]] },
    ],
    26,
    cargoMat,
    castShadow,
    ownedGeos,
    1.0,
    0.35,
    true,
    false
  );
  skinnedGarments.push(cargoPelvis);

  // Sleek athletic tapered cargo trouser legs
  skinnedGarments.push(buildCargoLegSkinned(primarySkeleton, 1, cargoMat, castShadow, ownedGeos));
  skinnedGarments.push(buildCargoLegSkinned(primarySkeleton, -1, cargoMat, castShadow, ownedGeos));

  for (const garment of skinnedGarments) {
    mannequinParent.add(garment);
    garment.bind(primarySkeleton, primaryBindMatrix);

    // Pair every skinned garment with a crisp BackSide ZZZ ink silhouette outline!
    const outline = createSkinnedInkOutline(garment, inkGarmentMat);
    mannequinParent.add(outline);
    outline.bind(primarySkeleton, primaryBindMatrix);
  }

  // --- 2. Bind-Aligned Sculpted Hero Details Mounted Rigidly to UAL Bones ---
  clonedScene.updateMatrixWorld(true);
  const rootWorldInv = clonedScene.matrixWorld.clone().invert();

  let drawstringPivot: THREE.Group | null = null;
  let rightThighStrapPivot: THREE.Group | null = null;

  const headBone = findBone('DEF-head');
  if (headBone) {
    const headAnchor = createBindAlignedBoneGroup(headBone, rootWorldInv);
    headAnchor.add(
      buildSculptedHeadAndHair(faceMat, skinMat, hairMat, metalHardwareMat, inkThinMat, castShadow, ownedGeos, ownedMats)
    );
  }

  const chestBone = findBone('DEF-spine.003');
  if (chestBone) {
    const chestAnchor = createBindAlignedBoneGroup(chestBone, rootWorldInv);
    const chestParts = buildHoodCollarAndBackpack(
      hoodieMat,
      crimsonMat,
      hoodLiningCrimsonMat,
      whiteHemMat,
      backpackMat,
      backpackTrimMat,
      metalHardwareMat,
      inkGarmentMat,
      castShadow,
      ownedGeos
    );
    chestAnchor.add(chestParts.group);
    drawstringPivot = chestParts.drawstringPivot;
  }

  const rightThighBone = findBone('DEF-thigh.R');
  if (rightThighBone) {
    const rThighAnchor = createBindAlignedBoneGroup(rightThighBone, rootWorldInv);
    const rPocket = buildThighCargoPocket(
      -1,
      cargoMat,
      crimsonMat,
      backpackMat,
      metalHardwareMat,
      inkThinMat,
      castShadow,
      ownedGeos
    );
    rThighAnchor.add(rPocket.group);
    rightThighStrapPivot = rPocket.strapPivot;
  }

  const leftThighBone = findBone('DEF-thigh.L');
  if (leftThighBone) {
    const lThighAnchor = createBindAlignedBoneGroup(leftThighBone, rootWorldInv);
    const lPocket = buildThighCargoPocket(
      1,
      cargoMat,
      crimsonMat,
      backpackMat,
      metalHardwareMat,
      inkThinMat,
      castShadow,
      ownedGeos
    );
    lThighAnchor.add(lPocket.group);
  }

  const leftHandBone = findBone('DEF-hand.L');
  if (leftHandBone) {
    const lHandAnchor = createBindAlignedBoneGroup(leftHandBone, rootWorldInv);
    lHandAnchor.add(buildFingerlessGlove(1, gloveMat, skinMat, crimsonMat, metalHardwareMat, ownedGeos));
  }

  const rightHandBone = findBone('DEF-hand.R');
  if (rightHandBone) {
    const rHandAnchor = createBindAlignedBoneGroup(rightHandBone, rootWorldInv);
    rHandAnchor.add(buildFingerlessGlove(-1, gloveMat, skinMat, crimsonMat, metalHardwareMat, ownedGeos));
  }

  const leftFootBone = findBone('DEF-foot.L');
  if (leftFootBone) {
    const lFootAnchor = createBindAlignedBoneGroup(leftFootBone, rootWorldInv);
    lFootAnchor.add(
      buildHighTopSneaker(
        1,
        sneakerWhiteMat,
        sneakerGrayMat,
        sneakerDarkMat,
        crimsonMat,
        metalHardwareMat,
        sneakerTongueMat,
        inkThinMat,
        castShadow,
        ownedGeos
      )
    );
  }

  const rightFootBone = findBone('DEF-foot.R');
  if (rightFootBone) {
    const rFootAnchor = createBindAlignedBoneGroup(rightFootBone, rootWorldInv);
    rFootAnchor.add(
      buildHighTopSneaker(
        -1,
        sneakerWhiteMat,
        sneakerGrayMat,
        sneakerDarkMat,
        crimsonMat,
        metalHardwareMat,
        sneakerTongueMat,
        inkThinMat,
        castShadow,
        ownedGeos
      )
    );
  }

  const flashMaterials: THREE.MeshStandardMaterial[] = [
    hoodieMat,
    hoodieRightSleeveMat,
    hoodieLeftSleeveMat,
    crimsonMat,
    hoodLiningCrimsonMat,
    whiteHemMat,
    cargoMat,
    skinMat,
    faceMat,
    hairMat,
    gloveMat,
    backpackMat,
    backpackTrimMat,
    sneakerWhiteMat,
    sneakerGrayMat,
    sneakerDarkMat,
  ];

  const update = (
    dt: number,
    elapsed: number,
    moveIntensity: number,
    isDashing: boolean,
    isAttacking: boolean
  ): void => {
    const pose = computeSecondaryMotionPose(elapsed, moveIntensity, isDashing, isAttacking);
    const damp = 1 - Math.exp(-14 * Math.min(0.05, Math.max(0.001, dt)));

    if (rightThighStrapPivot) {
      rightThighStrapPivot.rotation.x = THREE.MathUtils.lerp(
        rightThighStrapPivot.rotation.x,
        pose.thighStrapPitch,
        damp
      );
      rightThighStrapPivot.rotation.z = THREE.MathUtils.lerp(
        rightThighStrapPivot.rotation.z,
        pose.thighStrapRoll,
        damp
      );
    }

    if (drawstringPivot) {
      drawstringPivot.rotation.x = THREE.MathUtils.lerp(
        drawstringPivot.rotation.x,
        pose.drawstringPitch,
        damp
      );
      drawstringPivot.rotation.z = THREE.MathUtils.lerp(
        drawstringPivot.rotation.z,
        pose.drawstringSway,
        damp
      );
    }
  };

  return {
    skinMat,
    flashMaterials,
    update,
    dispose: () => {
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      for (const t of ownedTex) t.dispose();
    },
  };
}
