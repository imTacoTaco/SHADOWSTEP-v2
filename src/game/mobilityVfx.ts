import * as THREE from 'three';

export interface MobilityVfxConfig {
  readonly dashStreakCount: number;
  readonly dashGroundStreakCount: number;
  readonly dashDuration: number;
  readonly blinkDepartureDuration: number;
  readonly blinkTransitionDuration: number;
  readonly blinkArrivalDuration: number;
  readonly blinkDepartureShards: number;
  readonly blinkTransitionShards: number;
  readonly blinkArrivalShards: number;
}

export const MOBILITY_VFX_CONFIG: MobilityVfxConfig = {
  dashStreakCount: 6,
  dashGroundStreakCount: 3,
  dashDuration: 0.17,
  blinkDepartureDuration: 0.16,
  blinkTransitionDuration: 0.145,
  blinkArrivalDuration: 0.22,
  blinkDepartureShards: 12,
  blinkTransitionShards: 8,
  blinkArrivalShards: 18,
};

/**
 * Builds a sharp, needle-tapered 3D crossed speed-streak BufferGeometry along local +Z
 * (0 = trailing tail, 1 = leading razor head) so streaks read crisply from every camera angle
 * without ever looking like generic cylinders or flat disappearing cards.
 */
export function createTaperedStreakGeometry(length = 1.65, maxHalfWidth = 0.085, segments = 12): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const addRibbonPlane = (vertical: boolean) => {
    const baseVertex = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      // Asymmetric razor spear taper: needle tail swells near u=0.72, snaps sharp at u=1
      const env = Math.pow(u, 0.65) * Math.pow(1 - u, 0.38) * 2.05;
      const hw = Math.max(0.002, maxHalfWidth * Math.min(1, env));
      const z = (0.5 - u) * length;

      if (vertical) {
        positions.push(0, -hw, z, 0, hw, z);
      } else {
        positions.push(-hw, 0, z, hw, 0, z);
      }
      uvs.push(u, 0, u, 1);

      if (i < segments) {
        const a = baseVertex + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, d, a, d, c);
      }
    }
  };

  addRibbonPlane(false);
  addRibbonPlane(true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a ground-level tapered angular energy wake streak lying flat in XZ (pointing along local -Z).
 */
export function createGroundWakeGeometry(length = 2.0, maxHalfWidth = 0.24, segments = 14): THREE.BufferGeometry {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const env = Math.pow(u, 0.7) * Math.pow(1 - u, 0.42) * 2.1;
    const hw = Math.max(0.004, maxHalfWidth * Math.min(1, env));
    const z = (0.5 - u) * length; // u=0 tail at +length/2, u=1 leading razor tip at -length/2

    const vIdx = i * 2;
    positions[vIdx * 3 + 0] = -hw;
    positions[vIdx * 3 + 1] = 0;
    positions[vIdx * 3 + 2] = z;
    uvs[vIdx * 2 + 0] = u;
    uvs[vIdx * 2 + 1] = 0;

    positions[(vIdx + 1) * 3 + 0] = hw;
    positions[(vIdx + 1) * 3 + 1] = 0;
    positions[(vIdx + 1) * 3 + 2] = z;
    uvs[(vIdx + 1) * 2 + 0] = u;
    uvs[(vIdx + 1) * 2 + 1] = 1;

    if (i < segments) {
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a jagged angular supernatural spatial fracture tear (vertical diamond-bolt tear in XY)
 * for Shadow Blink Arrival — echoing the Sector B2 anomaly rift with crisp dark interior & sharp edges.
 */
export function createSpatialTearGeometry(): THREE.BufferGeometry {
  // Asymmetric vertical lightning-diamond fracture silhouette
  const spine: Array<{ y: number; cx: number; hw: number }> = [
    { y: -0.92, cx: -0.02, hw: 0.008 },
    { y: -0.56, cx: 0.06, hw: 0.14 },
    { y: -0.18, cx: -0.05, hw: 0.28 },
    { y: 0.14, cx: 0.07, hw: 0.34 },
    { y: 0.48, cx: -0.04, hw: 0.22 },
    { y: 0.78, cx: 0.05, hw: 0.11 },
    { y: 1.06, cx: 0.0, hw: 0.008 },
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < spine.length; i++) {
    const s = spine[i];
    const v = i / (spine.length - 1);
    // 3 vertices across: left rim (u=0), dark rift center (u=0.5), right rim (u=1)
    positions.push(s.cx - s.hw, s.y, 0);
    uvs.push(0.0, v);

    positions.push(s.cx, s.y, 0.03);
    uvs.push(0.5, v);

    positions.push(s.cx + s.hw, s.y, 0);
    uvs.push(1.0, v);

    if (i < spine.length - 1) {
      const a = i * 3;
      const b = (i + 1) * 3;
      indices.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
      indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an angular fractured polygon ring (NOT a smooth magic circle!) for inward Departure collapse
 * and brief ground Arrival spatial cracks.
 */
export function createAngularFractureRingGeometry(points = 8, innerR = 0.62, outerR = 1.0): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= points; i++) {
    const idx = i % points;
    const angle = (idx / points) * Math.PI * 2;
    // Deliberate jagged angular radius jitter so the silhouette reads as fractured crystal/space, never a circle
    const jag = idx % 2 === 0 ? 1.08 : 0.84;
    const rOut = outerR * jag;
    const rIn = innerR * (idx % 2 === 0 ? 0.92 : 1.04);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const u = i / points;

    positions.push(cosA * rIn, 0, sinA * rIn);
    uvs.push(u, 0);

    positions.push(cosA * rOut, 0, sinA * rOut);
    uvs.push(u, 1);

    if (i < points) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a jagged segmented transition rift ribbon along local +Z from z=0 (departure) to z=1 (arrival)
 * with crossed vertical/horizontal planes so it reads sharply from any camera angle without looking like a cylinder beam.
 */
export function createBlinkPathRibbonGeometry(segments = 16): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const addJaggedPlane = (vertical: boolean) => {
    const base = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      // Needle taper at departure & arrival, sharp fractured kinks in the middle
      const env = Math.sin(u * Math.PI);
      const halfW = Math.max(0.015, 0.24 * Math.pow(env, 0.72));
      const kink = (i === 0 || i === segments) ? 0 : Math.sin(i * 2.7 + (vertical ? 1.1 : 0)) * 0.14 * env;

      if (vertical) {
        positions.push(kink, -halfW, u, kink, halfW, u);
      } else {
        positions.push(-halfW + kink, kink * 0.5, u, halfW + kink, kink * 0.5, u);
      }
      uvs.push(u, 0, u, 1);

      if (i < segments) {
        const a = base + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, d, a, d, c);
      }
    }
  };

  addJaggedPlane(false);
  addJaggedPlane(true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an angular faceted diamond-crystal shard for Dash sparks and Blink dark/cyan fragments.
 */
function createAngularFragmentGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array([
    0.0, 0.0, 0.26,
    0.048, 0.018, 0.02,
    0.0, 0.042, -0.02,
    -0.048, 0.018, 0.02,
    0.0, -0.032, -0.02,
    0.0, 0.0, -0.18,
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1,
    5, 2, 1, 5, 3, 2, 5, 4, 3, 5, 1, 4,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a crisp procedural streetwear protagonist silhouette texture (R = sharp rim mask, A = body mask)
 * matching our modern hoodie + spiky hair + backpack + crouched sprint stance — never a capsule mannequin.
 * Falls back cleanly to a 2x2 DataTexture when running in headless Node tests without DOM.
 */
function createProtagonistSilhouetteTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    const data = new Uint8Array([255, 255, 255, 255, 0, 0, 0, 0, 0, 0, 0, 0, 255, 255, 255, 255]);
    const tex = new THREE.DataTexture(data, 2, 2);
    tex.needsUpdate = true;
    return tex;
  }

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const traceProtagonistSilhouette = () => {
    ctx.beginPath();
    // Forward-leaning dynamic streetwear sprint silhouette (spiky hair, raised hoodie collar, twin blades)
    ctx.moveTo(148, 28);
    ctx.lineTo(164, 34);
    ctx.lineTo(172, 30);
    ctx.lineTo(176, 44);
    ctx.lineTo(184, 50);
    ctx.lineTo(172, 58);
    // Forward shoulder & thrusting lead sleeve + dagger tip
    ctx.lineTo(186, 72);
    ctx.lineTo(208, 94);
    ctx.lineTo(234, 104); // lead spectral dagger razor point
    ctx.lineTo(202, 108);
    ctx.lineTo(176, 98);
    // Angled oversized hoodie torso & flared streetwear jacket tail
    ctx.lineTo(170, 134);
    ctx.lineTo(176, 152);
    // Front driving cargo leg + chunky streetwear sneaker
    ctx.lineTo(194, 188);
    ctx.lineTo(206, 226);
    ctx.lineTo(222, 238);
    ctx.lineTo(186, 238);
    ctx.lineTo(172, 200);
    ctx.lineTo(148, 168);
    // Dynamic sprint stride gap
    ctx.lineTo(126, 160);
    // Trailing push-off leg
    ctx.lineTo(100, 192);
    ctx.lineTo(74, 224);
    ctx.lineTo(86, 236);
    ctx.lineTo(52, 232);
    ctx.lineTo(64, 206);
    ctx.lineTo(88, 166);
    // Trailing hoodie hem + swept back left dagger + compact tactical backpack
    ctx.lineTo(84, 146);
    ctx.lineTo(70, 128);
    ctx.lineTo(34, 136); // trailing spectral dagger swept back
    ctx.lineTo(62, 114);
    ctx.lineTo(84, 96);
    ctx.lineTo(80, 72); // compact tactical backpack silhouette
    ctx.lineTo(100, 56);
    // Raised hood & windswept back hair spikes
    ctx.lineTo(116, 42);
    ctx.lineTo(126, 30);
    ctx.lineTo(138, 34);
    ctx.closePath();
  };

  // Channel encoding: Green = solid silhouette interior, Red = sharp outer rim contour, Alpha = silhouette mask
  // 1. Crisp razor outer rim stroke (Red = 255)
  traceProtagonistSilhouette();
  ctx.lineJoin = 'miter';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255, 80, 255, 1.0)';
  ctx.stroke();

  // 2. Solid interior fill (Red = 0, Green = 255)
  traceProtagonistSilhouette();
  ctx.fillStyle = 'rgba(0, 255, 255, 1.0)';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSpeedStreakMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 1 },
      uEdgeColor: { value: new THREE.Color(0xf6feff) },
      uCoreColor: { value: new THREE.Color(0x45e8f5) },
      uDeepColor: { value: new THREE.Color(0x093b4f) },
      uSeed: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uOpacity;
      uniform vec3 uEdgeColor;
      uniform vec3 uCoreColor;
      uniform vec3 uDeepColor;
      uniform float uSeed;
      varying vec2 vUv;

      void main() {
        float u = vUv.x;
        float v = abs(vUv.y - 0.5) * 2.0; // 0 = sharp center spine, 1 = outer edge
        float p = clamp(uProgress, 0.0, 1.0);

        // Fast directional travel wipe: razor head zips forward, tail sweeps cleanly behind
        float head = smoothstep(0.0, 0.20, p);
        float tail = smoothstep(0.16, 0.96, p);
        float win = (1.0 - smoothstep(head - 0.08, head + 0.015, u)) * smoothstep(tail - 0.14, tail + 0.04, u);

        // Razor-sharp graphic color banding: deep cyan outer bevel -> electric cyan -> needle white spine
        float whiteSpine = 1.0 - smoothstep(0.14, 0.38, v);
        float tipWhite = smoothstep(0.72, 0.96, u) * (1.0 - p * 0.45);
        vec3 col = mix(uDeepColor, uCoreColor, 1.0 - smoothstep(0.32, 0.78, v));
        col = mix(col, uEdgeColor, clamp(whiteSpine * 0.94 + tipWhite * 0.85, 0.0, 1.0));

        // Hard graphic edge cutoff (zero blurry neon-pill glow)
        float edgeMask = 1.0 - smoothstep(0.54, 0.88, v);
        float endPinch = smoothstep(0.0, 0.06, u) * (1.0 - smoothstep(0.94, 1.0, u));
        float lifeFade = 1.0 - smoothstep(0.62, 1.0, p);
        float alpha = win * edgeMask * endPinch * lifeFade * uOpacity;
        if (alpha < 0.03) discard;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createSilhouetteEchoMaterial(tex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: tex },
      uProgress: { value: 0 },
      uMode: { value: 0 }, // 0 = Dash speed-sliced cyan/white silhouette, 1 = Blink dark spatial implosion distortion
      uShearX: { value: 0 },
      uOpacity: { value: 0.9 },
      uSeed: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uProgress;
      uniform float uMode;
      uniform float uShearX;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float p = clamp(uProgress, 0.0, 1.0);

        if (uMode < 0.5) {
          // Dash: sharp forward-lean speed shear along movement screen axis
          pos.x += (uv.y - 0.15) * uShearX * (0.28 + p * 0.45);
        } else {
          // Shadow Blink Departure: rapid dark spatial inward collapse + vertical rift stretch
          float pinch = 1.0 - smoothstep(0.0, 0.88, p) * 0.88;
          pos.x *= pinch;
          pos.y *= (1.0 + p * 0.28);
        }

        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uProgress;
      uniform float uMode;
      uniform float uOpacity;
      uniform float uSeed;
      varying vec2 vUv;

      void main() {
        float p = clamp(uProgress, 0.0, 1.0);
        vec2 uv = vUv;

        // Horizontal graphic speed-slice jitter (Dash) or angular reality glitch tears (Blink)
        float band = floor(uv.y * (uMode < 0.5 ? 16.0 : 14.0));
        float hash = fract(sin(band * 91.7 + uSeed * 17.3) * 43758.5453);
        float glitchOffset = (hash - 0.5) * (uMode < 0.5 ? 0.06 * p : 0.16 * smoothstep(0.10, 0.85, p));
        uv.x = clamp(uv.x + glitchOffset, 0.0, 1.0);

        vec4 mask = texture2D(uMap, uv);
        if (mask.a < 0.18) discard;

        // Slice BOTH interior and rim uniformly into clean graphic speed bands (never leaves a hollow chalk outline!)
        float speedBand = step(p * 1.05, hash * 0.55 + uv.x * 0.52 + 0.12);
        if (uMode < 0.5 && speedBand < 0.5) discard;

        vec3 col;
        float alpha;
        if (uMode < 0.5) {
          // Dash: rich deep-cyan streetwear graphic silhouette + bright cyan edge + sharp white leading edge accents
          vec3 deepFill = vec3(0.03, 0.24, 0.34);
          vec3 midCyan = vec3(0.14, 0.72, 0.84);
          vec3 brightEdge = vec3(0.32, 0.93, 0.98);
          vec3 whiteHighlight = vec3(0.95, 0.99, 1.0);
          float bodyGrad = smoothstep(0.15, 0.92, uv.x);
          col = mix(deepFill, midCyan, bodyGrad * 0.65);
          col = mix(col, brightEdge, clamp(mask.r * 1.1, 0.0, 1.0));
          col = mix(col, whiteHighlight, clamp(mask.r * smoothstep(0.55, 0.95, uv.x), 0.0, 0.88));
          alpha = (1.0 - smoothstep(0.28, 1.0, p)) * uOpacity * (0.76 + mask.r * 0.24);
        } else {
          // Blink Departure: obsidian black spatial distortion silhouette with razor cyan/white fracture cracks
          vec3 voidCol = vec3(0.012, 0.024, 0.048);
          float crack = step(0.82, fract(uv.y * 8.0 + hash * 2.9 + p * 2.8));
          vec3 rimCol = mix(vec3(0.26, 0.90, 0.96), vec3(0.97, 1.0, 1.0), crack);
          col = mix(voidCol, rimCol, clamp(mask.r * 1.15 + crack * 0.78, 0.0, 1.0));
          alpha = (1.0 - smoothstep(0.45, 1.0, p)) * uOpacity * 0.96;
        }

        if (alpha < 0.03) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createSpatialTearMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 1 },
      uSeed: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uProgress;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float p = clamp(uProgress, 0.0, 1.0);
        // Snappy rip-open (0..0.18), crisp hold, then razor snap-shut (0.45..1.0)
        float openEnv = smoothstep(0.0, 0.16, p) * (1.0 - smoothstep(0.42, 1.0, p));
        vec3 pos = position;
        pos.x *= (0.12 + openEnv * 1.15);
        pos.y *= (0.65 + smoothstep(0.0, 0.22, p) * 0.45);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uOpacity;
      uniform float uSeed;
      varying vec2 vUv;

      void main() {
        float p = clamp(uProgress, 0.0, 1.0);
        // u=0.5 is dark rift center; 0 and 1 are sharp jagged fracture rims
        float distFromCenter = abs(vUv.x - 0.5) * 2.0;
        float vertPinch = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));

        // Obsidian void core -> deep cyan halo -> razor off-white spatial fracture border
        vec3 voidBlack = vec3(0.015, 0.028, 0.055);
        vec3 deepCyan = vec3(0.05, 0.34, 0.46);
        vec3 brightCyan = vec3(0.30, 0.92, 0.97);
        vec3 hotWhite = vec3(0.97, 1.0, 1.0);

        float rimBand = smoothstep(0.56, 0.84, distFromCenter);
        float whiteEdge = smoothstep(0.80, 0.95, distFromCenter);
        float innerCrack = 1.0 - smoothstep(0.0, 0.14, abs(distFromCenter - 0.22 + sin(vUv.y * 18.0 + uSeed) * 0.08));

        vec3 col = mix(voidBlack, deepCyan, smoothstep(0.38, 0.64, distFromCenter));
        col = mix(col, brightCyan, rimBand);
        col = mix(col, hotWhite, clamp(whiteEdge + innerCrack * (1.0 - p) * 0.65, 0.0, 1.0));

        float fade = (1.0 - smoothstep(0.58, 1.0, p)) * vertPinch;
        float alpha = fade * uOpacity * (1.0 - smoothstep(0.94, 1.0, distFromCenter));
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.98));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createFractureRingMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 1 },
      uMode: { value: 0 }, // 0 = Blink Departure inward collapse, 1 = Blink Arrival ground crack
      uSeed: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uOpacity;
      uniform float uMode;
      uniform float uSeed;
      varying vec2 vUv;

      void main() {
        float p = clamp(uProgress, 0.0, 1.0);
        float v = vUv.y; // 0 = inner fracture, 1 = outer razor tip

        // Break ring into sharp angular graphic segments (never a continuous magic circle!)
        float seg = fract(vUv.x * 8.0 + uSeed * 0.3);
        float gap = smoothstep(0.06, 0.16, seg) * (1.0 - smoothstep(0.76, 0.92, seg));
        if (gap < 0.05) discard;

        vec3 darkVoid = vec3(0.02, 0.06, 0.11);
        vec3 cyanCol = vec3(0.29, 0.90, 0.96);
        vec3 whiteCol = vec3(0.96, 1.0, 1.0);

        float edgeHighlight = uMode < 0.5 ? smoothstep(0.55, 0.92, 1.0 - v) : smoothstep(0.60, 0.94, v);
        vec3 col = mix(darkVoid, cyanCol, smoothstep(0.18, 0.72, v));
        col = mix(col, whiteCol, edgeHighlight * 0.9);

        float lifeFade = 1.0 - smoothstep(0.52, 1.0, p);
        float alpha = gap * lifeFade * uOpacity * (1.0 - smoothstep(0.92, 1.0, v));
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createBlinkPathMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 1 },
      uSeed: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uOpacity;
      uniform float uSeed;
      varying vec2 vUv;

      void main() {
        float u = vUv.x; // 0 = departure, 1 = arrival
        float v = abs(vUv.y - 0.5) * 2.0; // 0 = core spine, 1 = outer jagged edge
        float p = clamp(uProgress, 0.0, 1.0);

        // Fragmented directional streak: breaks into crisp dashed reality shards rather than a solid cylinder beam
        float dashWave = fract(u * 6.5 - p * 2.4 + uSeed);
        float fragMask = smoothstep(0.12, 0.24, dashWave) * (1.0 - smoothstep(0.74, 0.88, dashWave));
        float tailWipe = smoothstep(p * 0.95 - 0.14, p * 0.95 + 0.06, u);
        float endTaper = smoothstep(0.0, 0.06, u) * (1.0 - smoothstep(0.94, 1.0, u));

        vec3 voidCol = vec3(0.02, 0.04, 0.08);
        vec3 cyanCol = vec3(0.28, 0.90, 0.96);
        vec3 whiteCol = vec3(0.97, 1.0, 1.0);

        float coreLine = 1.0 - smoothstep(0.14, 0.42, v);
        vec3 col = mix(voidCol, cyanCol, 1.0 - smoothstep(0.45, 0.92, v));
        col = mix(col, whiteCol, coreLine * 0.92);

        float edgeCut = 1.0 - smoothstep(0.78, 1.0, v);
        float lifeFade = 1.0 - smoothstep(0.55, 1.0, p);
        float alpha = (0.35 + fragMask * 0.65) * tailWipe * endTaper * edgeCut * lifeFade * uOpacity;
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

interface StreakSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
  isGround: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitchX: number;
  rollZ: number;
  baseScaleX: number;
  baseScaleY: number;
  baseScaleZ: number;
  stretchZ: number;
}

interface SilhouetteSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
  px: number;
  py: number;
  pz: number;
  driftX: number;
  driftZ: number;
  yaw: number;
}

interface TearSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
}

interface FractureRingSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  spinSpeed: number;
}

interface BlinkPathSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
}

interface MobilityShardSlot {
  active: boolean;
  age: number;
  maxAge: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  inward: boolean;
  drag: number;
  scale: number;
  spin: number;
}

const STREAK_POOL_SIZE = 16;
const SILHOUETTE_POOL_SIZE = 3;
const TEAR_POOL_SIZE = 3;
const RING_POOL_SIZE = 4;
const PATH_POOL_SIZE = 2;
const SHARD_POOL_SIZE = 56;

/**
 * 100% pooled, zero-GC Stylized Urban Supernatural VFX manager for Dash & Shadow Blink (M7.5D.2).
 * - Dash: physical speed streaks, brief speed-sliced streetwear silhouette echo, tapered cyan/white trails,
 *   and ground-level directional wake streaks with fast dissipation.
 * - Shadow Blink: 3-stage supernatural teleportation sequence:
 *   1) Departure: dark silhouette spatial implosion, inward fracture collapse & angular cyan/black fragments.
 *   2) Transition: short fragmented reality-tear energy streak connecting departure to arrival.
 *   3) Arrival: dark spatial fracture tear, sharp outward spectral/dark shards & crisp cyan/white accents.
 */
export class MobilityVfx {
  private readonly scene: THREE.Scene;

  // Shared pre-allocated geometries & silhouette texture
  private readonly streakGeo: THREE.BufferGeometry;
  private readonly groundWakeGeo: THREE.BufferGeometry;
  private readonly silhouetteGeo: THREE.PlaneGeometry;
  private readonly silhouetteTex: THREE.Texture;
  private readonly spatialTearGeo: THREE.BufferGeometry;
  private readonly fractureRingGeo: THREE.BufferGeometry;
  private readonly blinkPathGeo: THREE.BufferGeometry;
  private readonly shardGeo: THREE.BufferGeometry;

  // Fixed pools (zero runtime allocations)
  private readonly streaks: StreakSlot[] = [];
  private streakCursor = 0;

  private readonly silhouettes: SilhouetteSlot[] = [];
  private silhouetteCursor = 0;

  private readonly tears: TearSlot[] = [];
  private tearCursor = 0;

  private readonly rings: FractureRingSlot[] = [];
  private ringCursor = 0;

  private readonly paths: BlinkPathSlot[] = [];
  private pathCursor = 0;

  private readonly shardsMesh: THREE.InstancedMesh;
  private readonly shardsMat: THREE.MeshBasicMaterial;
  private readonly shards: MobilityShardSlot[] = [];
  private shardCursor = 0;

  // Active Dash continuous micro-trail timer
  private dashTrailCooldown = 0;
  private seedCounter = 0;

  // Reusable zero-GC math scratch helpers
  private readonly dummy = new THREE.Object3D();
  private readonly colorScratch = new THREE.Color();
  private readonly dirScratch = new THREE.Vector3();
  private readonly fwdAxis = new THREE.Vector3(0, 0, 1);
  private readonly quatScratch = new THREE.Quaternion();

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    this.streakGeo = createTaperedStreakGeometry(1.9, 0.044, 12);
    this.groundWakeGeo = createGroundWakeGeometry(2.25, 0.16, 14);
    this.silhouetteGeo = new THREE.PlaneGeometry(1.56, 1.84);
    this.silhouetteTex = createProtagonistSilhouetteTexture();
    this.spatialTearGeo = createSpatialTearGeometry();
    this.fractureRingGeo = createAngularFractureRingGeometry(8, 0.56, 1.0);
    this.blinkPathGeo = createBlinkPathRibbonGeometry(16);
    this.shardGeo = createAngularFragmentGeometry();

    // 1. Pre-allocate directional & ground streak pool
    for (let i = 0; i < STREAK_POOL_SIZE; i++) {
      const mat = createSpeedStreakMaterial();
      const mesh = new THREE.Mesh(this.streakGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      mesh.rotation.order = 'YXZ';
      this.scene.add(mesh);
      this.streaks.push({
        active: false,
        mesh,
        mat,
        age: 0,
        maxAge: 0.16,
        isGround: false,
        px: 0,
        py: 0,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: 0,
        pitchX: 0,
        rollZ: 0,
        baseScaleX: 1,
        baseScaleY: 1,
        baseScaleZ: 1,
        stretchZ: 0.35,
      });
    }

    // 2. Pre-allocate stylized streetwear silhouette echo pool
    for (let i = 0; i < SILHOUETTE_POOL_SIZE; i++) {
      const mat = createSilhouetteEchoMaterial(this.silhouetteTex);
      const mesh = new THREE.Mesh(this.silhouetteGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      this.scene.add(mesh);
      this.silhouettes.push({
        active: false,
        mesh,
        mat,
        age: 0,
        maxAge: 0.15,
        px: 0,
        py: 0,
        pz: 0,
        driftX: 0,
        driftZ: 0,
        yaw: 0,
      });
    }

    // 3. Pre-allocate Shadow Blink Arrival dark spatial fracture tear pool
    for (let i = 0; i < TEAR_POOL_SIZE; i++) {
      const mat = createSpatialTearMaterial();
      const mesh = new THREE.Mesh(this.spatialTearGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      mesh.rotation.order = 'YXZ';
      this.scene.add(mesh);
      this.tears.push({ active: false, mesh, mat, age: 0, maxAge: 0.22 });
    }

    // 4. Pre-allocate angular spatial collapse / arrival crack ring pool
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const mat = createFractureRingMaterial();
      const mesh = new THREE.Mesh(this.fractureRingGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      this.scene.add(mesh);
      this.rings.push({
        active: false,
        mesh,
        mat,
        age: 0,
        maxAge: 0.16,
        startScale: 1,
        endScale: 0.15,
        spinSpeed: 0,
      });
    }

    // 5. Pre-allocate fragmented Blink transition path pool
    for (let i = 0; i < PATH_POOL_SIZE; i++) {
      const mat = createBlinkPathMaterial();
      const mesh = new THREE.Mesh(this.blinkPathGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      this.scene.add(mesh);
      this.paths.push({ active: false, mesh, mat, age: 0, maxAge: 0.145 });
    }

    // 6. Pre-allocate InstancedMesh shard pool (NormalBlending so obsidian-black & crisp white/cyan shards both read cleanly!)
    this.shardsMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      toneMapped: false,
    });
    this.shardsMesh = new THREE.InstancedMesh(this.shardGeo, this.shardsMat, SHARD_POOL_SIZE);
    this.shardsMesh.frustumCulled = false;
    this.shardsMesh.renderOrder = 8;
    this.shardsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < SHARD_POOL_SIZE; i++) {
      this.shards.push({
        active: false,
        age: 0,
        maxAge: 0.2,
        px: 0,
        py: -999,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        targetX: 0,
        targetY: 0,
        targetZ: 0,
        inward: false,
        drag: 6,
        scale: 0,
        spin: 0,
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0.0001);
      this.dummy.updateMatrix();
      this.shardsMesh.setMatrixAt(i, this.dummy.matrix);
      this.shardsMesh.setColorAt(i, this.colorScratch.setHex(0x45e8f5));
    }
    this.shardsMesh.instanceMatrix.needsUpdate = true;
    if (this.shardsMesh.instanceColor) this.shardsMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.shardsMesh);
  }

  private nextSeed(): number {
    this.seedCounter = (this.seedCounter + 1.31) % 19.0;
    return this.seedCounter;
  }

  private acquireStreak(): StreakSlot {
    const slot = this.streaks[this.streakCursor];
    this.streakCursor = (this.streakCursor + 1) % this.streaks.length;
    return slot;
  }

  private spawnDirectionalStreak(params: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    vx: number;
    vy: number;
    vz: number;
    isGround: boolean;
    pitchX?: number;
    rollZ?: number;
    scaleX?: number;
    scaleY?: number;
    scaleZ?: number;
    stretchZ?: number;
    duration: number;
    opacity: number;
    edgeHex?: number;
    coreHex?: number;
    deepHex?: number;
  }): void {
    const slot = this.acquireStreak();
    const targetGeo = params.isGround ? this.groundWakeGeo : this.streakGeo;
    if (slot.mesh.geometry !== targetGeo) {
      slot.mesh.geometry = targetGeo;
    }

    slot.active = true;
    slot.age = 0;
    slot.maxAge = params.duration;
    slot.isGround = params.isGround;
    slot.px = params.x;
    slot.py = params.y;
    slot.pz = params.z;
    slot.vx = params.vx;
    slot.vy = params.vy;
    slot.vz = params.vz;
    slot.yaw = params.yaw;
    slot.pitchX = params.pitchX ?? 0;
    slot.rollZ = params.rollZ ?? 0;
    slot.baseScaleX = params.scaleX ?? 1;
    slot.baseScaleY = params.scaleY ?? 1;
    slot.baseScaleZ = params.scaleZ ?? 1;
    slot.stretchZ = params.stretchZ ?? 0.35;

    const u = slot.mat.uniforms;
    u.uProgress.value = 0;
    u.uOpacity.value = params.opacity;
    u.uSeed.value = this.nextSeed();
    (u.uEdgeColor.value as THREE.Color).setHex(params.edgeHex ?? 0xf7feff);
    (u.uCoreColor.value as THREE.Color).setHex(params.coreHex ?? 0x45e8f5);
    (u.uDeepColor.value as THREE.Color).setHex(params.deepHex ?? 0x093b4f);

    slot.mesh.visible = true;
    slot.mesh.position.set(slot.px, slot.py, slot.pz);
    slot.mesh.rotation.set(slot.pitchX, slot.yaw, slot.rollZ);
    slot.mesh.scale.set(slot.baseScaleX, slot.baseScaleY, slot.baseScaleZ);
  }

  private spawnSilhouetteEcho(
    x: number,
    y: number,
    z: number,
    yaw: number,
    mode: 'dash' | 'blink_departure',
    driftX: number,
    driftZ: number,
    duration: number
  ): void {
    const slot = this.silhouettes[this.silhouetteCursor];
    this.silhouetteCursor = (this.silhouetteCursor + 1) % this.silhouettes.length;

    slot.active = true;
    slot.age = 0;
    slot.maxAge = duration;
    slot.px = x;
    slot.py = y + 0.96;
    slot.pz = z;
    slot.driftX = driftX;
    slot.driftZ = driftZ;
    slot.yaw = yaw;

    const u = slot.mat.uniforms;
    u.uProgress.value = 0;
    u.uMode.value = mode === 'dash' ? 0.0 : 1.0;
    u.uShearX.value = mode === 'dash' ? 0.42 : 0.0;
    u.uOpacity.value = mode === 'dash' ? 0.78 : 0.94;
    u.uSeed.value = this.nextSeed();

    slot.mesh.visible = true;
    slot.mesh.position.set(slot.px, slot.py, slot.pz);
    slot.mesh.rotation.set(0, yaw, 0);
  }

  private spawnShard(params: {
    px: number;
    py: number;
    pz: number;
    vx: number;
    vy: number;
    vz: number;
    maxAge: number;
    scale: number;
    hex: number;
    drag?: number;
    inward?: boolean;
    targetX?: number;
    targetY?: number;
    targetZ?: number;
  }): void {
    const idx = this.shardCursor;
    this.shardCursor = (this.shardCursor + 1) % SHARD_POOL_SIZE;
    const sh = this.shards[idx];

    sh.active = true;
    sh.age = 0;
    sh.maxAge = params.maxAge;
    sh.px = params.px;
    sh.py = params.py;
    sh.pz = params.pz;
    sh.vx = params.vx;
    sh.vy = params.vy;
    sh.vz = params.vz;
    sh.targetX = params.targetX ?? params.px;
    sh.targetY = params.targetY ?? params.py;
    sh.targetZ = params.targetZ ?? params.pz;
    sh.inward = params.inward ?? false;
    sh.drag = params.drag ?? 6.4;
    sh.scale = params.scale;
    sh.spin = (idx % 2 === 0 ? 1 : -1) * (7.5 + (idx % 4) * 2.2);

    this.shardsMesh.setColorAt(idx, this.colorScratch.setHex(params.hex));
    if (this.shardsMesh.instanceColor) {
      this.shardsMesh.instanceColor.needsUpdate = true;
    }
  }

  /**
   * 1. DASH — PHYSICAL SPEED
   * Fires at Dash initiation:
   * - Brief stylized streetwear protagonist silhouette echo sliced into speed lines
   * - Sharp directional cyan & off-white speed streaks along movement vector
   * - Ground-level angular energy slip-streaks & directional rear-kick sparks
   */
  public spawnDashBurst(x: number, y: number, z: number, dirX: number, dirZ: number): void {
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    const rightX = -nz;
    const rightZ = nx;
    const yaw = Math.atan2(-nx, -nz);

    // 1. Brief stylized streetwear silhouette echo at launch point (vanishes cleanly in 0.135s)
    this.spawnSilhouetteEcho(x, y - 0.06, z, yaw, 'dash', nx * 1.6, nz * 1.6, 0.135);

    // 2. Aerodynamic V-wedge of razor-sharp speed needles hugging the crouched dash height (y = 0.24..1.08)
    const offsets: ReadonlyArray<[number, number, number, number, number, number]> = [
      // [lateral, height, forward, lengthScale, widthScale, pitchX]
      [0.0, 0.64, 0.88, 1.55, 1.05, 0.0],     // long central razor spear leading the dash
      [-0.36, 0.86, 0.42, 1.15, 0.72, -0.04], // upper-left slipstream needle
      [0.34, 0.78, 0.56, 1.28, 0.82, 0.03],   // upper-right slipstream needle
      [-0.28, 0.44, 0.34, 0.96, 0.66, 0.02],  // lower-left shear line
      [0.32, 0.38, 0.48, 1.18, 0.78, -0.02],  // lower-right shear line
      [0.04, 1.04, 0.22, 0.84, 0.56, -0.05],  // thin upper shoulder wind-cut
    ];
    for (let i = 0; i < Math.min(MOBILITY_VFX_CONFIG.dashStreakCount, offsets.length); i++) {
      const [lat, h, fwd, lSc, wSc, pitchX] = offsets[i];
      this.spawnDirectionalStreak({
        x: x + rightX * lat + nx * fwd,
        y: y + h,
        z: z + rightZ * lat + nz * fwd,
        yaw,
        vx: nx * (11.5 + (i === 0 ? 3.5 : (i % 3) * 1.2)),
        vy: 0,
        vz: nz * (11.5 + (i === 0 ? 3.5 : (i % 3) * 1.2)),
        isGround: false,
        pitchX,
        scaleX: wSc,
        scaleY: wSc,
        scaleZ: lSc,
        stretchZ: 0.48,
        duration: MOBILITY_VFX_CONFIG.dashDuration * (0.82 + (i % 3) * 0.09),
        opacity: i === 0 ? 0.96 : 0.86,
        deepHex: 0x052433,
      });
    }

    // 3. Crisp ground-level directional energy slip-streaks hugging the concrete floor
    const groundSpecs: ReadonlyArray<[number, number, number, number]> = [
      [0.0, 0.65, 1.38, 1.0],
      [-0.36, 0.28, 1.02, 0.66],
      [0.36, 0.28, 1.02, 0.66],
    ];
    for (let i = 0; i < Math.min(MOBILITY_VFX_CONFIG.dashGroundStreakCount, groundSpecs.length); i++) {
      const [lat, fwd, lSc, wSc] = groundSpecs[i];
      this.spawnDirectionalStreak({
        x: x + rightX * lat + nx * fwd,
        y: y + 0.036,
        z: z + rightZ * lat + nz * fwd,
        yaw,
        vx: nx * 9.8,
        vy: 0,
        vz: nz * 9.8,
        isGround: true,
        scaleX: wSc,
        scaleY: 1,
        scaleZ: lSc,
        stretchZ: 0.35,
        duration: MOBILITY_VFX_CONFIG.dashDuration,
        opacity: i === 0 ? 0.88 : 0.72,
        deepHex: 0x041d2a,
      });
    }

    // 4. Restrained directional speed sparks kicking back off sneakers
    for (let i = 0; i < 6; i++) {
      const side = (i % 2 === 0 ? 1 : -1) * (0.14 + (i % 3) * 0.12);
      this.spawnShard({
        px: x + rightX * side - nx * 0.15,
        py: y + 0.16 + (i % 3) * 0.12,
        pz: z + rightZ * side - nz * 0.15,
        vx: -nx * (3.8 + (i % 3) * 1.4) + rightX * side * 2.2,
        vy: 0.7 + (i % 3) * 0.35,
        vz: -nz * (3.8 + (i % 3) * 1.4) + rightZ * side * 2.2,
        maxAge: 0.13 + (i % 3) * 0.025,
        scale: 0.48 + (i % 2) * 0.18,
        hex: i % 2 === 0 ? 0xf5feff : 0x45e8f5,
        drag: 7.5,
      });
    }

    this.dashTrailCooldown = 0.042;
  }

  /**
   * Emits 1-2 crisp tapered motion ribbons mid-dash while combat.dashTimer > 0
   * to keep rapid physical momentum readable throughout the 150ms burst.
   */
  public emitActiveDashTrail(dt: number, x: number, y: number, z: number, dirX: number, dirZ: number): void {
    this.dashTrailCooldown -= dt;
    if (this.dashTrailCooldown > 0) return;
    this.dashTrailCooldown = 0.048;

    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    const rightX = -nz;
    const rightZ = nx;
    const yaw = Math.atan2(-nx, -nz);

    const side = this.streakCursor % 2 === 0 ? 0.28 : -0.28;
    this.spawnDirectionalStreak({
      x: x + rightX * side - nx * 0.32,
      y: y + 0.92 + (this.streakCursor % 3) * 0.16,
      z: z + rightZ * side - nz * 0.32,
      yaw,
      vx: nx * 5.2,
      vy: 0,
      vz: nz * 5.2,
      isGround: false,
      scaleX: 0.78,
      scaleY: 0.78,
      scaleZ: 1.08,
      stretchZ: 0.32,
      duration: 0.125,
      opacity: 0.82,
    });

    this.spawnDirectionalStreak({
      x: x - nx * 0.22,
      y: y + 0.046,
      z: z - nz * 0.22,
      yaw,
      vx: nx * 4.0,
      vy: 0,
      vz: nz * 4.0,
      isGround: true,
      scaleX: 0.75,
      scaleY: 1,
      scaleZ: 0.92,
      stretchZ: 0.28,
      duration: 0.13,
      opacity: 0.68,
    });
  }

  /**
   * 2A. SHADOW BLINK — STAGE 1: DEPARTURE
   * - Brief dark silhouette distortion pinching inward
   * - Sharp inward angular spatial collapse
   * - Angular cyan & void-black fragments snapping inward
   */
  public spawnBlinkDeparture(x: number, y: number, z: number, yaw: number): void {
    // 1. Dark spatial silhouette distortion collapsing inward
    this.spawnSilhouetteEcho(x, y, z, yaw, 'blink_departure', 0, 0, MOBILITY_VFX_CONFIG.blinkDepartureDuration);

    // 2. Sharp angular inward collapse fracture ring around torso
    const ring = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.rings.length;
    ring.active = true;
    ring.age = 0;
    ring.maxAge = 0.13;
    ring.startScale = 1.45;
    ring.endScale = 0.14;
    ring.spinSpeed = 5.4;
    ring.mat.uniforms.uProgress.value = 0;
    ring.mat.uniforms.uOpacity.value = 0.92;
    ring.mat.uniforms.uMode.value = 0.0;
    ring.mat.uniforms.uSeed.value = this.nextSeed();
    ring.mesh.visible = true;
    ring.mesh.position.set(x, y + 1.05, z);
    ring.mesh.rotation.set(0.24, yaw, 0.18);
    ring.mesh.scale.setScalar(ring.startScale);

    // 3. Angular cyan & obsidian-black fragments collapsing sharply inward toward center
    const count = MOBILITY_VFX_CONFIG.blinkDepartureShards;
    const cy = y + 1.06;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (i % 3) * 0.18;
      const rad = 0.95 + (i % 4) * 0.24;
      const yOff = ((i % 5) - 2) * 0.28;
      const sx = x + Math.cos(ang) * rad;
      const sy = cy + yOff;
      const sz = z + Math.sin(ang) * rad;
      const hex = i % 3 === 0 ? 0x070d16 : i % 3 === 1 ? 0x45e8f5 : 0xf4feff;

      this.spawnShard({
        px: sx,
        py: sy,
        pz: sz,
        vx: (x - sx) * 8.5,
        vy: (cy - sy) * 8.5,
        vz: (z - sz) * 8.5,
        maxAge: 0.11 + (i % 3) * 0.018,
        scale: 0.72 + (i % 3) * 0.18,
        hex,
        inward: true,
        targetX: x,
        targetY: cy,
        targetZ: z,
        drag: 1.5,
      });
    }
  }

  /**
   * 2B. SHADOW BLINK — STAGE 2: TRANSITION
   * Short, fragmented directional energy streak connecting departure -> arrival (zero persistent beam).
   */
  public spawnBlinkTransition(
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number
  ): void {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const dz = toZ - fromZ;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.25) return;

    const slot = this.paths[this.pathCursor];
    this.pathCursor = (this.pathCursor + 1) % this.paths.length;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = MOBILITY_VFX_CONFIG.blinkTransitionDuration;
    slot.mat.uniforms.uProgress.value = 0;
    slot.mat.uniforms.uOpacity.value = 0.92;
    slot.mat.uniforms.uSeed.value = this.nextSeed();

    slot.mesh.visible = true;
    slot.mesh.position.set(fromX, fromY + 1.05, fromZ);
    this.dirScratch.set(dx, dy, dz).normalize();
    slot.mesh.quaternion.setFromUnitVectors(this.fwdAxis, this.dirScratch);
    slot.mesh.scale.set(1.0, 1.0, dist);

    // Scatter brief fragmented cyan & void-black shards along the shattered travel path
    const count = MOBILITY_VFX_CONFIG.blinkTransitionShards;
    const invD = 1 / dist;
    const nx = dx * invD;
    const nz = dz * invD;
    const rx = -nz;
    const rz = nx;

    for (let i = 0; i < count; i++) {
      const f = 0.12 + (i / Math.max(1, count - 1)) * 0.76;
      const lat = ((i % 2 === 0 ? 1 : -1) * (0.14 + (i % 3) * 0.12));
      const yOff = ((i % 3) - 1) * 0.22;
      const hex = i % 3 === 0 ? 0x070d16 : i % 3 === 1 ? 0x45e8f5 : 0xf4feff;

      this.spawnShard({
        px: fromX + dx * f + rx * lat,
        py: fromY + 1.05 + dy * f + yOff,
        pz: fromZ + dz * f + rz * lat,
        vx: nx * 3.2 + rx * lat * 4.0,
        vy: yOff * 2.2,
        vz: nz * 3.2 + rz * lat * 4.0,
        maxAge: 0.11 + (i % 3) * 0.02,
        scale: 0.62 + (i % 3) * 0.16,
        hex,
        drag: 7.2,
      });
    }
  }

  /**
   * 2C. SHADOW BLINK — STAGE 3: ARRIVAL
   * - Brief dark spatial fracture tear ripping open cleanly at arrival
   * - Sharp outward burst of spectral cyan, off-white & void-black fragments
   * - Crisp angular arrival energy streaks & brief ground fracture crack (never obscures enemy telegraphs)
   */
  public spawnBlinkArrival(x: number, y: number, z: number, yaw: number): void {
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    // 1. Dark spatial fracture tear slightly behind/around reappearing protagonist (keeps silhouette readable!)
    const tear = this.tears[this.tearCursor];
    this.tearCursor = (this.tearCursor + 1) % this.tears.length;
    tear.active = true;
    tear.age = 0;
    tear.maxAge = MOBILITY_VFX_CONFIG.blinkArrivalDuration;
    tear.mat.uniforms.uProgress.value = 0;
    tear.mat.uniforms.uOpacity.value = 0.96;
    tear.mat.uniforms.uSeed.value = this.nextSeed();
    tear.mesh.visible = true;
    tear.mesh.position.set(x - fwdX * 0.24, y + 1.12, z - fwdZ * 0.24);
    tear.mesh.rotation.set(0, yaw, 0.18);
    tear.mesh.scale.set(1.25, 1.25, 1.0);

    // Secondary crossed thin fracture slit for dimensional shatter depth
    const tear2 = this.tears[this.tearCursor];
    this.tearCursor = (this.tearCursor + 1) % this.tears.length;
    tear2.active = true;
    tear2.age = 0;
    tear2.maxAge = MOBILITY_VFX_CONFIG.blinkArrivalDuration * 0.84;
    tear2.mat.uniforms.uProgress.value = 0;
    tear2.mat.uniforms.uOpacity.value = 0.88;
    tear2.mat.uniforms.uSeed.value = this.nextSeed();
    tear2.mesh.visible = true;
    tear2.mesh.position.set(x - fwdX * 0.20, y + 1.14, z - fwdZ * 0.20);
    tear2.mesh.rotation.set(0, yaw + Math.PI * 0.36, -0.32);
    tear2.mesh.scale.set(0.92, 1.05, 1.0);

    // 2. Angular ground spatial crack ring (tight radius 1.75m, fractured segments, vanishes fast)
    const ring = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.rings.length;
    ring.active = true;
    ring.age = 0;
    ring.maxAge = 0.20;
    ring.startScale = 0.38;
    ring.endScale = 1.78;
    ring.spinSpeed = -1.6;
    ring.mat.uniforms.uProgress.value = 0;
    ring.mat.uniforms.uOpacity.value = 0.86;
    ring.mat.uniforms.uMode.value = 1.0;
    ring.mat.uniforms.uSeed.value = this.nextSeed();
    ring.mesh.visible = true;
    ring.mesh.position.set(x, y + 0.055, z);
    ring.mesh.rotation.set(0, yaw, 0);
    ring.mesh.scale.setScalar(ring.startScale);

    // 3. Crisp diagonal cyan & off-white directional arrival slash-streaks bursting outward
    for (let i = 0; i < 4; i++) {
      const ang = yaw + (i - 1.5) * 0.42;
      const sx = -Math.sin(ang);
      const sz = -Math.cos(ang);
      this.spawnDirectionalStreak({
        x: x + sx * 0.45,
        y: y + 0.95 + (i % 2) * 0.35,
        z: z + sz * 0.45,
        yaw: ang,
        vx: sx * 9.5,
        vy: (i % 2 === 0 ? 1 : -1) * 1.4,
        vz: sz * 9.5,
        isGround: false,
        pitchX: (i % 2 === 0 ? -0.18 : 0.16),
        rollZ: (i % 2 === 0 ? 0.35 : -0.35),
        scaleX: 1.15,
        scaleY: 1.15,
        scaleZ: 1.28,
        stretchZ: 0.48,
        duration: 0.175,
        opacity: 0.92,
        edgeHex: 0xfaffff,
        coreHex: 0x45e8f5,
        deepHex: 0x062433,
      });
    }

    // 4. Sharp outward burst of spectral cyan, off-white & dark void fragments
    const count = MOBILITY_VFX_CONFIG.blinkArrivalShards;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (i % 3) * 0.14;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const dirX = fwdX * cosA + rightX * sinA;
      const dirZ = fwdZ * cosA + rightZ * sinA;
      const elev = ((i % 5) - 2) * 0.24;
      const spd = 7.4 + (i % 4) * 1.45;
      const hex = i % 3 === 0 ? 0x070d16 : i % 3 === 1 ? 0x48eaf6 : 0xf7feff;

      this.spawnShard({
        px: x + dirX * 0.26,
        py: y + 1.06 + elev * 0.35,
        pz: z + dirZ * 0.26,
        vx: dirX * spd,
        vy: elev * 4.5 + 0.8,
        vz: dirZ * spd,
        maxAge: 0.16 + (i % 4) * 0.024,
        scale: 0.82 + (i % 3) * 0.22,
        hex,
        drag: 6.8,
      });
    }
  }

  public update(dt: number, cameraX?: number, cameraZ?: number): void {
    // 1. Update directional & ground speed streaks
    for (let i = 0; i < this.streaks.length; i++) {
      const s = this.streaks[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const t = s.age / s.maxAge;
      const damp = Math.exp(-5.2 * dt);
      s.vx *= damp;
      s.vy *= damp;
      s.vz *= damp;
      s.px += s.vx * dt;
      s.py += s.vy * dt;
      s.pz += s.vz * dt;

      s.mat.uniforms.uProgress.value = t;
      s.mesh.position.set(s.px, s.py, s.pz);
      s.mesh.scale.set(
        s.baseScaleX * (1 - t * 0.35),
        s.baseScaleY * (1 - t * 0.35),
        s.baseScaleZ * (1 + t * s.stretchZ)
      );
    }

    // 2. Update stylized silhouette echoes (Y-aligned toward camera so silhouette never collapses edge-on)
    for (let i = 0; i < this.silhouettes.length; i++) {
      const sl = this.silhouettes[i];
      if (!sl.active) continue;
      sl.age += dt;
      if (sl.age >= sl.maxAge) {
        sl.active = false;
        sl.mesh.visible = false;
        continue;
      }
      const t = sl.age / sl.maxAge;
      sl.px += sl.driftX * dt * (1 - t);
      sl.pz += sl.driftZ * dt * (1 - t);
      sl.mat.uniforms.uProgress.value = t;
      sl.mesh.position.set(sl.px, sl.py, sl.pz);
      if (cameraX !== undefined && cameraZ !== undefined) {
        sl.mesh.rotation.y = Math.atan2(cameraX - sl.px, cameraZ - sl.pz);
      }
    }

    // 3. Update Arrival dark spatial fracture tears
    for (let i = 0; i < this.tears.length; i++) {
      const tr = this.tears[i];
      if (!tr.active) continue;
      tr.age += dt;
      if (tr.age >= tr.maxAge) {
        tr.active = false;
        tr.mesh.visible = false;
        continue;
      }
      tr.mat.uniforms.uProgress.value = tr.age / tr.maxAge;
    }

    // 4. Update angular spatial collapse & arrival crack rings
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.maxAge) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.maxAge;
      const ease = 1 - Math.pow(1 - t, 3);
      r.mat.uniforms.uProgress.value = t;
      r.mesh.scale.setScalar(r.startScale + (r.endScale - r.startScale) * ease);
      r.mesh.rotation.y += r.spinSpeed * dt;
    }

    // 5. Update fragmented Blink transition paths
    for (let i = 0; i < this.paths.length; i++) {
      const p = this.paths[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.mat.uniforms.uProgress.value = p.age / p.maxAge;
    }

    // 6. Update pooled InstancedMesh angular shards (zero allocations)
    let dirty = false;
    for (let i = 0; i < SHARD_POOL_SIZE; i++) {
      const sh = this.shards[i];
      if (!sh.active) continue;
      dirty = true;
      sh.age += dt;
      if (sh.age >= sh.maxAge) {
        sh.active = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0.0001);
        this.dummy.updateMatrix();
        this.shardsMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      const t = sh.age / sh.maxAge;
      if (sh.inward) {
        // Accelerate cleanly inward toward collapse focal point
        const pull = 1 - Math.exp(-12 * dt);
        sh.px += (sh.targetX - sh.px) * pull;
        sh.py += (sh.targetY - sh.py) * pull;
        sh.pz += (sh.targetZ - sh.pz) * pull;
      } else {
        const damp = Math.exp(-sh.drag * dt);
        sh.vx *= damp;
        sh.vy *= damp;
        sh.vz *= damp;
        sh.px += sh.vx * dt;
        sh.py += sh.vy * dt;
        sh.pz += sh.vz * dt;
      }

      const env = t < 0.16 ? t / 0.16 : Math.pow(1 - (t - 0.16) / 0.84, 1.3);
      const sc = Math.max(0.001, sh.scale * env);

      this.dummy.position.set(sh.px, sh.py, sh.pz);
      this.dirScratch.set(sh.vx, sh.vy, sh.vz);
      if (this.dirScratch.lengthSq() > 0.0004) {
        this.dirScratch.normalize();
        this.quatScratch.setFromUnitVectors(this.fwdAxis, this.dirScratch);
        this.dummy.quaternion.copy(this.quatScratch);
      } else {
        this.dummy.rotation.set(sh.age * sh.spin, sh.age * 4, 0);
      }
      this.dummy.rotateZ(sh.age * sh.spin);
      this.dummy.scale.set(sc * 0.85, sc * 0.85, sc * 1.45);
      this.dummy.updateMatrix();
      this.shardsMesh.setMatrixAt(i, this.dummy.matrix);
    }

    if (dirty) {
      this.shardsMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public getActiveCounts(): {
    streaks: number;
    silhouettes: number;
    tears: number;
    rings: number;
    paths: number;
    shards: number;
  } {
    let streaks = 0;
    let silhouettes = 0;
    let tears = 0;
    let rings = 0;
    let paths = 0;
    let shards = 0;
    for (const s of this.streaks) if (s.active) streaks++;
    for (const sl of this.silhouettes) if (sl.active) silhouettes++;
    for (const tr of this.tears) if (tr.active) tears++;
    for (const r of this.rings) if (r.active) rings++;
    for (const p of this.paths) if (p.active) paths++;
    for (const sh of this.shards) if (sh.active) shards++;
    return { streaks, silhouettes, tears, rings, paths, shards };
  }

  public dispose(): void {
    for (const s of this.streaks) {
      this.scene.remove(s.mesh);
      s.mat.dispose();
    }
    this.streaks.length = 0;

    for (const sl of this.silhouettes) {
      this.scene.remove(sl.mesh);
      sl.mat.dispose();
    }
    this.silhouettes.length = 0;

    for (const tr of this.tears) {
      this.scene.remove(tr.mesh);
      tr.mat.dispose();
    }
    this.tears.length = 0;

    for (const r of this.rings) {
      this.scene.remove(r.mesh);
      r.mat.dispose();
    }
    this.rings.length = 0;

    for (const p of this.paths) {
      this.scene.remove(p.mesh);
      p.mat.dispose();
    }
    this.paths.length = 0;

    this.scene.remove(this.shardsMesh);
    this.shardsMesh.dispose();
    this.shardsMat.dispose();

    this.streakGeo.dispose();
    this.groundWakeGeo.dispose();
    this.silhouetteGeo.dispose();
    this.silhouetteTex.dispose();
    this.spatialTearGeo.dispose();
    this.fractureRingGeo.dispose();
    this.blinkPathGeo.dispose();
    this.shardGeo.dispose();
  }
}
