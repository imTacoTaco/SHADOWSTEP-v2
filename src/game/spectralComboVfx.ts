import * as THREE from 'three';

export type ComboStep = 1 | 2 | 3;

export interface ComboSlashConfig {
  readonly step: ComboStep;
  readonly label: string;
  readonly arcRadians: number;
  readonly outerRadius: number;
  readonly peakWidth: number;
  readonly duration: number;
  readonly darkInteriorStrength: number;
  readonly edgeWidth: number;
  readonly streakCount: number;
  readonly shardCount: number;
}

export const COMBO_SLASH_CONFIGS: Readonly<Record<ComboStep, ComboSlashConfig>> = {
  1: {
    step: 1,
    label: 'Quick Slash',
    arcRadians: Math.PI * 0.56, // ~101° short sharp arc
    outerRadius: 2.08,
    peakWidth: 0.48,
    duration: 0.145,
    darkInteriorStrength: 0.22,
    edgeWidth: 0.15,
    streakCount: 0,
    shardCount: 4,
  },
  2: {
    step: 2,
    label: 'Cross Slash',
    arcRadians: Math.PI * 0.78, // ~140° wider directional sweep
    outerRadius: 2.46,
    peakWidth: 0.76,
    duration: 0.185,
    darkInteriorStrength: 0.42,
    edgeWidth: 0.22,
    streakCount: 2,
    shardCount: 8,
  },
  3: {
    step: 3,
    label: 'Spectral Finisher',
    arcRadians: Math.PI * 0.96, // ~173° large powerful graphic cleave
    outerRadius: 2.86,
    peakWidth: 1.24,
    duration: 0.245,
    darkInteriorStrength: 0.94,
    edgeWidth: 0.25,
    streakCount: 2,
    shardCount: 20,
  },
};

export interface TaperedSlashGeometryOptions {
  arcRadians: number;
  outerRadius: number;
  peakWidth: number;
  segments?: number;
  camberY?: number;
  leadFlare?: number;
}

/**
 * Evaluates the asymmetric graphic blade-crescent width envelope along u ∈ [0..1]
 * (0 = needle trailing tail, ~0.68 = bold graphic belly, 1 = razor leading tip).
 */
export function evaluateSlashEnvelope(u: number): number {
  const clamped = Math.max(0, Math.min(1, u));
  // Smooth asymmetric taper: slender trailing tail swells to a strong forward-weighted crescent, then snaps sharply to tip
  const tailRise = Math.pow(clamped, 0.72);
  const headSnap = Math.pow(1 - clamped, 0.42);
  const raw = tailRise * headSnap * 2.18;
  return Math.max(0, Math.min(1, raw));
}

/**
 * Builds a custom sharp, tapered stylized crescent BufferGeometry in player-aligned local space:
 * - Local -Z = straight ahead, +X = right, +Y = up.
 * - u = 0 sits at +arc/2 (trailing tail on right), u = 1 sits at -arc/2 (razor leading tip on left).
 * - Mirroring scale.x = -1 flips the sweep cleanly to left-to-right with zero duplicate GPU buffers.
 * - v = 0 = inner wake edge, v = 1 = outer razor cutting edge.
 */
export function createTaperedSlashGeometry(opts: TaperedSlashGeometryOptions): THREE.BufferGeometry {
  const segments = Math.max(12, opts.segments ?? 28);
  const halfArc = opts.arcRadians * 0.5;
  const camberY = opts.camberY ?? 0.08;
  const leadFlare = opts.leadFlare ?? 0.14;

  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    // Sweep from +halfArc (right tail) across 0 (front) to -halfArc (left tip)
    const theta = halfArc - u * opts.arcRadians;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    const env = evaluateSlashEnvelope(u);
    // Subtle outward whip flare near leading half so the crescent feels fast & hand-drawn, never a rigid compass ring
    const dynamicOuterR = opts.outerRadius * (0.93 + 0.07 * Math.sin(u * Math.PI) + leadFlare * Math.pow(u, 1.8) * (1 - u * 0.45));
    const bandW = Math.max(0.004, opts.peakWidth * env);
    const innerR = Math.max(0.22, dynamicOuterR - bandW);

    // Subtle 3D ribbon camber so the slash catches camera angles cleanly
    const yOuter = Math.sin(u * Math.PI) * camberY;
    const yInner = -Math.sin(u * Math.PI) * camberY * 0.55;

    const vIdx = i * 2;
    // Inner vertex (v = 0)
    positions[vIdx * 3 + 0] = sinT * innerR;
    positions[vIdx * 3 + 1] = yInner;
    positions[vIdx * 3 + 2] = -cosT * innerR;
    uvs[vIdx * 2 + 0] = u;
    uvs[vIdx * 2 + 1] = 0.0;

    // Outer cutting-edge vertex (v = 1)
    positions[(vIdx + 1) * 3 + 0] = sinT * dynamicOuterR;
    positions[(vIdx + 1) * 3 + 1] = yOuter;
    positions[(vIdx + 1) * 3 + 2] = -cosT * dynamicOuterR;
    uvs[(vIdx + 1) * 2 + 0] = u;
    uvs[(vIdx + 1) * 2 + 1] = 1.0;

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
 * Builds a sharp angular diamond-crystal fragment geometry for combo sparks and Hit 3 finisher shards.
 */
function createEnergyShardGeometry(): THREE.BufferGeometry {
  // Elongated asymmetric angular blade shard along +Z
  const positions = new Float32Array([
    0.0, 0.0, 0.24,    // 0: sharp front tip
    0.036, 0.012, 0.02, // 1: right upper shoulder
    0.0, 0.028, -0.02,  // 2: top ridge
    -0.036, 0.012, 0.02, // 3: left upper shoulder
    0.0, -0.022, -0.02, // 4: bottom ridge
    0.0, 0.0, -0.18,    // 5: sharp trailing tail
  ]);
  const indices = [
    0, 1, 2,
    0, 2, 3,
    0, 3, 4,
    0, 4, 1,
    5, 2, 1,
    5, 3, 2,
    5, 4, 3,
    5, 1, 4,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createGraphicSlashMaterial(additive: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 1 },
      uDarkInterior: { value: 0.3 },
      uEdgeWidth: { value: 0.18 },
      uFractureStrength: { value: 0.45 },
      uSeed: { value: 0 },
      uEdgeColor: { value: new THREE.Color(0xf6feff) },
      uCoreColor: { value: new THREE.Color(0x46e6f2) },
      uInnerColor: { value: new THREE.Color(0x093a4d) },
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
      uniform float uDarkInterior;
      uniform float uEdgeWidth;
      uniform float uFractureStrength;
      uniform float uSeed;
      uniform vec3 uEdgeColor;
      uniform vec3 uCoreColor;
      uniform vec3 uInnerColor;

      varying vec2 vUv;

      // Crisp deterministic angular streak / fracture signal along the slash wake
      float streakPattern(float u, float v, float seed) {
        float s1 = abs(fract(v * 6.5 + u * 2.2 + seed) - 0.5) * 2.0;
        float s2 = abs(fract(v * 11.0 - u * 3.4 + seed * 1.7) - 0.5) * 2.0;
        return clamp((1.0 - smoothstep(0.0, 0.28, s1)) * 0.7 + (1.0 - smoothstep(0.0, 0.22, s2)) * 0.5, 0.0, 1.0);
      }

      void main() {
        float u = vUv.x;
        float v = vUv.y;
        float p = clamp(uProgress, 0.0, 1.0);

        // 1. Directional wipe-in (leading tip shoots forward fast) & tail-chases-head crisp wipe-out
        float headPos = smoothstep(0.0, 0.24, p);
        float tailPos = smoothstep(0.22, 0.98, p);
        float headMask = 1.0 - smoothstep(headPos - 0.08, headPos + 0.02, u);
        float tailMask = smoothstep(tailPos - 0.14, tailPos + 0.05, u);
        float arcWindow = headMask * tailMask;

        // Tapered graphic inner/outer boundary (crisp outer edge, stylized stepped inner edge)
        float streaks = streakPattern(u, v, uSeed);
        float erosion = p * 0.55 * (1.0 - v * 0.65) + streaks * uFractureStrength * (0.28 + p * 0.45) * (1.0 - smoothstep(0.75, 0.96, v));
        float innerCut = smoothstep(0.04 + erosion, 0.22 + erosion, v);
        float outerCut = 1.0 - smoothstep(0.95, 1.0, v);

        // Sharp tip & tail alpha pinch so ends are always razor-pointed
        float endPinch = smoothstep(0.0, 0.07, u) * (1.0 - smoothstep(0.93, 1.0, u));

        // 2. Stylized 3-zone graphic color separation:
        //    - Inner wake: darker deep-cyan interior (strongest on Hit 3 Finisher)
        //    - Mid blade: vibrant spectral cyan
        //    - Outer cutting edge: razor-crisp off-white leading edge
        float edgeThreshold = 1.0 - clamp(uEdgeWidth, 0.08, 0.38);
        float whiteEdgeMask = smoothstep(edgeThreshold - 0.07, edgeThreshold + 0.04, v);
        // Leading tip gets an extra crisp hot-white spear flash
        float tipHot = smoothstep(0.66, 0.94, u) * smoothstep(0.45, 0.85, v) * (1.0 - p * 0.65);

        float coreBand = smoothstep(0.46, 0.76, v);
        vec3 darkInteriorCol = mix(uCoreColor * 0.52, uInnerColor, uDarkInterior);
        vec3 bodyCol = mix(darkInteriorCol, uCoreColor, coreBand);

        // Stylized sharp energy fracture lines carving cyan/white veins through the dark interior
        float fractureVein = smoothstep(0.58, 0.86, streaks) * uFractureStrength * (1.0 - whiteEdgeMask);
        bodyCol = mix(bodyCol, uCoreColor * 1.25, fractureVein * 0.78);

        // Crisp off-white cutting edge
        vec3 finalCol = mix(bodyCol, uEdgeColor, clamp(whiteEdgeMask + tipHot * 0.85, 0.0, 1.0));

        // Controlled transparency: opaque-looking graphic body at peak, sharp vanish without muddy lingering glow
        float lifeFade = 1.0 - smoothstep(0.66, 1.0, p);
        float alpha = arcWindow * innerCut * outerCut * endPinch * lifeFade * uOpacity;
        if (alpha < 0.015) discard;

        gl_FragColor = vec4(finalCol, clamp(alpha, 0.0, 0.98));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    toneMapped: false,
  });
}

interface SlashSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  additive: boolean;
  age: number;
  maxAge: number;
  baseYOffset: number;
  forwardOffset: number;
  yaw: number;
  spinY: number;
  pitchX: number;
  rollZ: number;
  mirrorX: number;
  baseScale: number;
  scaleGrow: number;
  followWeight: number;
  spawnX: number;
  spawnY: number;
  spawnZ: number;
}

interface FinisherShardSlot {
  active: boolean;
  age: number;
  maxAge: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  scale: number;
  spin: number;
}

const SLASH_POOL_GRAPHIC = 10;
const SLASH_POOL_ADDITIVE = 6;
const SHARD_POOL_SIZE = 48;

/**
 * 100% pooled, zero-GC stylized 3-hit Spectral Daggers combo VFX system.
 * Pre-allocates all custom tapered crescent geometries, graphic shader materials,
 * and fragmented energy shard InstancedMesh buffers at construction time.
 */
export class SpectralComboVfx {
  private readonly scene: THREE.Scene;

  // Shared custom tapered crescent geometries
  private readonly quickSlashGeo: THREE.BufferGeometry;
  private readonly crossSlashGeo: THREE.BufferGeometry;
  private readonly finisherSlashGeo: THREE.BufferGeometry;
  private readonly streakArcGeo: THREE.BufferGeometry;
  private readonly shardGeo: THREE.BufferGeometry;

  // Pre-allocated slash pools (graphic NormalBlending + razor AdditiveBlending accents)
  private readonly graphicPool: SlashSlot[] = [];
  private readonly additivePool: SlashSlot[] = [];
  private graphicCursor = 0;
  private additiveCursor = 0;

  // Pre-allocated InstancedMesh pool for crisp fragmented energy shards
  private readonly shardsMesh: THREE.InstancedMesh;
  private readonly shardsMat: THREE.MeshBasicMaterial;
  private readonly shards: FinisherShardSlot[] = [];
  private shardCursor = 0;

  // Reusable zero-GC scratch helpers
  private readonly dummy = new THREE.Object3D();
  private readonly colorScratch = new THREE.Color();
  private readonly velDir = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3(0, 1, 0);
  private readonly fwdVec = new THREE.Vector3(0, 0, 1);
  private readonly quatScratch = new THREE.Quaternion();
  private seedCounter = 0;

  // M8.4A Rupture directional ground telegraph & shockwave corridor pool
  private readonly ruptureCorridorGeo: THREE.PlaneGeometry;
  private readonly ruptureCrestGeo: THREE.BufferGeometry;
  private readonly ruptureTelegraphMat: THREE.ShaderMaterial;
  private readonly ruptureTelegraphMesh: THREE.Mesh;
  private ruptureElapsed = 0;
  private readonly ruptureWaves: Array<{
    active: boolean;
    age: number;
    maxAge: number;
    originX: number;
    originY: number;
    originZ: number;
    yaw: number;
    range: number;
    halfWidth: number;
    chargeRatio: number;
    corridorMesh: THREE.Mesh;
    corridorMat: THREE.ShaderMaterial;
    crestMesh: THREE.Mesh;
    crestMat: THREE.ShaderMaterial;
  }> = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // 1. Build 4 shared sharp, tapered stylized crescent BufferGeometries
    const c1 = COMBO_SLASH_CONFIGS[1];
    const c2 = COMBO_SLASH_CONFIGS[2];
    const c3 = COMBO_SLASH_CONFIGS[3];

    this.quickSlashGeo = createTaperedSlashGeometry({
      arcRadians: c1.arcRadians,
      outerRadius: c1.outerRadius,
      peakWidth: c1.peakWidth,
      segments: 24,
      camberY: 0.06,
      leadFlare: 0.14,
    });
    this.crossSlashGeo = createTaperedSlashGeometry({
      arcRadians: c2.arcRadians,
      outerRadius: c2.outerRadius,
      peakWidth: c2.peakWidth,
      segments: 28,
      camberY: 0.09,
      leadFlare: 0.16,
    });
    this.finisherSlashGeo = createTaperedSlashGeometry({
      arcRadians: c3.arcRadians,
      outerRadius: c3.outerRadius,
      peakWidth: c3.peakWidth,
      segments: 34,
      camberY: 0.13,
      leadFlare: 0.20,
    });
    this.streakArcGeo = createTaperedSlashGeometry({
      arcRadians: Math.PI * 0.72,
      outerRadius: 2.52,
      peakWidth: 0.14,
      segments: 24,
      camberY: 0.04,
      leadFlare: 0.18,
    });

    // 2. Pre-allocate graphic slash pool (NormalBlending -> enables dark cyan interior + crisp white edge)
    for (let i = 0; i < SLASH_POOL_GRAPHIC; i++) {
      const mat = createGraphicSlashMaterial(false);
      const mesh = new THREE.Mesh(this.quickSlashGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      mesh.rotation.order = 'YXZ';
      this.scene.add(mesh);
      this.graphicPool.push({
        active: false,
        mesh,
        mat,
        additive: false,
        age: 0,
        maxAge: 0.16,
        baseYOffset: 1.15,
        forwardOffset: 0.18,
        yaw: 0,
        spinY: 0,
        pitchX: 0,
        rollZ: 0,
        mirrorX: 1,
        baseScale: 1,
        scaleGrow: 0.08,
        followWeight: 0.72,
        spawnX: 0,
        spawnY: 0,
        spawnZ: 0,
      });
    }

    // 3. Pre-allocate additive razor-streak / leading-flash pool
    for (let i = 0; i < SLASH_POOL_ADDITIVE; i++) {
      const mat = createGraphicSlashMaterial(true);
      const mesh = new THREE.Mesh(this.streakArcGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 7;
      mesh.rotation.order = 'YXZ';
      this.scene.add(mesh);
      this.additivePool.push({
        active: false,
        mesh,
        mat,
        additive: true,
        age: 0,
        maxAge: 0.14,
        baseYOffset: 1.15,
        forwardOffset: 0.2,
        yaw: 0,
        spinY: 0,
        pitchX: 0,
        rollZ: 0,
        mirrorX: 1,
        baseScale: 1,
        scaleGrow: 0.12,
        followWeight: 0.5,
        spawnX: 0,
        spawnY: 0,
        spawnZ: 0,
      });
    }

    // 4. Pre-allocate InstancedMesh pool of angular fragmented energy shards
    this.shardGeo = createEnergyShardGeometry();
    this.shardsMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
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
        maxAge: 0.24,
        px: 0,
        py: -999,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        drag: 5.5,
        scale: 0,
        spin: 0,
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0.0001);
      this.dummy.updateMatrix();
      this.shardsMesh.setMatrixAt(i, this.dummy.matrix);
      this.shardsMesh.setColorAt(i, this.colorScratch.setHex(0x52e6f2));
    }
    this.shardsMesh.instanceMatrix.needsUpdate = true;
    if (this.shardsMesh.instanceColor) this.shardsMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.shardsMesh);

    // 5. M8.4A Rupture directional ground telegraph & shockwave wave pool
    // Unit plane spanning X: [-1..1] (scaled by halfWidth), Z: [0..-1] (scaled by range)
    this.ruptureCorridorGeo = new THREE.PlaneGeometry(2, 1, 1, 1);
    this.ruptureCorridorGeo.rotateX(-Math.PI / 2);
    this.ruptureCorridorGeo.translate(0, 0, -0.5);

    // Arched vertical energy crest wave sweeping down the Rupture corridor
    this.ruptureCrestGeo = createTaperedSlashGeometry({
      arcRadians: Math.PI * 0.88,
      outerRadius: 1.55,
      peakWidth: 0.78,
      segments: 24,
      camberY: 0.24,
      leadFlare: 0.14,
    });

    this.ruptureTelegraphMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uCharge: { value: 0 },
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
        uniform float uCharge;
        varying vec2 vUv;
        void main() {
          // vUv.x: 0..1 across width, vUv.y: 0 = player origin -> 1 = far end of corridor
          float edgeX = abs(vUv.x - 0.5) * 2.0;
          float forward = 1.0 - vUv.y;
          float sideRail = smoothstep(0.84, 0.96, edgeX) * (1.0 - smoothstep(0.97, 1.0, edgeX));
          float farCap = smoothstep(0.92, 0.99, forward) * (1.0 - smoothstep(0.99, 1.0, forward));
          // Forward-marching chevron energy lines
          float chevPattern = fract(forward * 5.0 - edgeX * 0.85 - uTime * (1.8 + uCharge * 2.6));
          float chevron = smoothstep(0.82, 0.94, chevPattern) * (1.0 - edgeX * 0.65);
          // Progressive fill bar along corridor matching chargeRatio
          float fillMask = (1.0 - smoothstep(uCharge - 0.05, uCharge + 0.03, forward)) * (1.0 - edgeX * 0.45);
          float baseGlow = (0.14 + uCharge * 0.16) * (1.0 - edgeX * 0.55) * (1.0 - forward * 0.35);
          float alpha = clamp(baseGlow + sideRail * 0.78 + farCap * 0.65 + chevron * (0.28 + uCharge * 0.38) + fillMask * 0.26, 0.0, 0.88);
          // Crisp edge fade at very origin
          alpha *= smoothstep(0.0, 0.06, forward);

          vec3 baseCol = vec3(0.06, 0.32, 0.42);
          vec3 cyanCol = vec3(0.22, 0.91, 0.95);
          vec3 hotCol = vec3(0.92, 0.99, 1.0);
          vec3 col = mix(baseCol, cyanCol, clamp(fillMask * 0.75 + chevron + sideRail, 0.0, 1.0));
          col = mix(col, hotCol, clamp(sideRail * 0.55 + farCap * 0.7 + (uCharge > 0.96 ? 0.35 : 0.0), 0.0, 1.0));
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.ruptureTelegraphMesh = new THREE.Mesh(this.ruptureCorridorGeo, this.ruptureTelegraphMat);
    this.ruptureTelegraphMesh.visible = false;
    this.ruptureTelegraphMesh.frustumCulled = false;
    this.ruptureTelegraphMesh.renderOrder = 4;
    this.scene.add(this.ruptureTelegraphMesh);

    for (let i = 0; i < 3; i++) {
      const corridorMat = new THREE.ShaderMaterial({
        uniforms: {
          uProgress: { value: 0 },
          uCharge: { value: 0.5 },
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
          uniform float uCharge;
          varying vec2 vUv;
          void main() {
            float p = clamp(uProgress, 0.0, 1.0);
            float edgeX = abs(vUv.x - 0.5) * 2.0;
            float forward = 1.0 - vUv.y;

            // Shockwave front rushes along corridor in first 42% of lifetime
            float front = smoothstep(0.0, 0.46, p);
            float frontBand = exp(-pow((forward - front) * 9.5, 2.0));
            float wakeMask = (1.0 - smoothstep(front - 0.06, front + 0.04, forward)) * (1.0 - p * 0.88);

            // Jagged fracture fault lines tearing through obsidian ground
            float zig = abs(sin(forward * 18.0 + edgeX * 6.0) * 0.5 + sin(forward * 9.0 - edgeX * 11.0) * 0.5);
            float crackCore = (1.0 - smoothstep(0.05, 0.38, edgeX)) * (0.55 + 0.45 * zig);
            float sideCrack = smoothstep(0.65, 0.92, edgeX) * (1.0 - smoothstep(0.92, 1.0, edgeX));

            float fadeOut = 1.0 - smoothstep(0.45, 1.0, p);
            float alpha = clamp((wakeMask * (0.42 + crackCore * 0.65 + sideCrack * 0.5) + frontBand * 0.95) * fadeOut, 0.0, 0.96);
            alpha *= (1.0 - smoothstep(0.92, 1.0, edgeX));

            vec3 obsidianVoid = vec3(0.03, 0.14, 0.2);
            vec3 cyan = vec3(0.22, 0.92, 0.96);
            vec3 whiteHot = vec3(0.95, 1.0, 1.0);
            vec3 col = mix(obsidianVoid, cyan, clamp(crackCore + sideCrack * 0.8 + frontBand, 0.0, 1.0));
            col = mix(col, whiteHot, clamp(frontBand * 0.85 + crackCore * uCharge * 0.35, 0.0, 1.0));
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });

      const corridorMesh = new THREE.Mesh(this.ruptureCorridorGeo, corridorMat);
      corridorMesh.visible = false;
      corridorMesh.frustumCulled = false;
      corridorMesh.renderOrder = 5;
      this.scene.add(corridorMesh);

      const crestMat = createGraphicSlashMaterial(true);
      const crestMesh = new THREE.Mesh(this.ruptureCrestGeo, crestMat);
      crestMesh.visible = false;
      crestMesh.frustumCulled = false;
      crestMesh.renderOrder = 7;
      crestMesh.rotation.order = 'YXZ';
      this.scene.add(crestMesh);

      this.ruptureWaves.push({
        active: false,
        age: 0,
        maxAge: 0.56,
        originX: 0,
        originY: 0,
        originZ: 0,
        yaw: 0,
        range: 8,
        halfWidth: 2,
        chargeRatio: 0.5,
        corridorMesh,
        corridorMat,
        crestMesh,
        crestMat,
      });
    }
  }

  private acquireSlash(additive: boolean): SlashSlot {
    if (additive) {
      const slot = this.additivePool[this.additiveCursor];
      this.additiveCursor = (this.additiveCursor + 1) % this.additivePool.length;
      return slot;
    }
    const slot = this.graphicPool[this.graphicCursor];
    this.graphicCursor = (this.graphicCursor + 1) % this.graphicPool.length;
    return slot;
  }

  private activateSlash(
    slot: SlashSlot,
    geo: THREE.BufferGeometry,
    params: {
      x: number;
      y: number;
      z: number;
      yaw: number;
      yOffset: number;
      forwardOffset: number;
      pitchX: number;
      rollZ: number;
      mirrorX: 1 | -1;
      spinY: number;
      baseScale: number;
      scaleGrow: number;
      duration: number;
      followWeight: number;
      opacity: number;
      darkInterior: number;
      edgeWidth: number;
      fractureStrength: number;
      edgeHex: number;
      coreHex: number;
      innerHex: number;
    }
  ): void {
    this.seedCounter = (this.seedCounter + 1.37) % 17.0;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = params.duration;
    slot.spawnX = params.x;
    slot.spawnY = params.y;
    slot.spawnZ = params.z;
    slot.baseYOffset = params.yOffset;
    slot.forwardOffset = params.forwardOffset;
    slot.yaw = params.yaw;
    slot.spinY = params.spinY;
    slot.pitchX = params.pitchX;
    slot.rollZ = params.rollZ;
    slot.mirrorX = params.mirrorX;
    slot.baseScale = params.baseScale;
    slot.scaleGrow = params.scaleGrow;
    slot.followWeight = params.followWeight;

    if (slot.mesh.geometry !== geo) {
      slot.mesh.geometry = geo;
    }
    slot.mesh.visible = true;

    const u = slot.mat.uniforms;
    u.uProgress.value = 0;
    u.uOpacity.value = params.opacity;
    u.uDarkInterior.value = params.darkInterior;
    u.uEdgeWidth.value = params.edgeWidth;
    u.uFractureStrength.value = params.fractureStrength;
    u.uSeed.value = this.seedCounter;
    (u.uEdgeColor.value as THREE.Color).setHex(params.edgeHex);
    (u.uCoreColor.value as THREE.Color).setHex(params.coreHex);
    (u.uInnerColor.value as THREE.Color).setHex(params.innerHex);

    this.applySlashTransform(slot, params.x, params.y, params.z, 0);
  }

  private applySlashTransform(
    slot: SlashSlot,
    anchorX: number,
    anchorY: number,
    anchorZ: number,
    progress: number
  ): void {
    const px = slot.spawnX + (anchorX - slot.spawnX) * slot.followWeight;
    const py = slot.spawnY + (anchorY - slot.spawnY) * slot.followWeight;
    const pz = slot.spawnZ + (anchorZ - slot.spawnZ) * slot.followWeight;

    const fwdX = -Math.sin(slot.yaw);
    const fwdZ = -Math.cos(slot.yaw);

    slot.mesh.position.set(
      px + fwdX * slot.forwardOffset,
      py + slot.baseYOffset,
      pz + fwdZ * slot.forwardOffset
    );
    slot.mesh.rotation.set(slot.pitchX, slot.yaw + slot.spinY * progress, slot.rollZ);

    const sc = slot.baseScale * (1 + slot.scaleGrow * progress);
    slot.mesh.scale.set(sc * slot.mirrorX, sc, sc);
  }

  private spawnDirectionalShards(
    x: number,
    y: number,
    z: number,
    yaw: number,
    count: number,
    arcSpread: number,
    radius: number,
    speed: number,
    scale: number,
    rollTilt: number
  ): void {
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    for (let i = 0; i < count; i++) {
      const idx = this.shardCursor;
      this.shardCursor = (this.shardCursor + 1) % SHARD_POOL_SIZE;
      const sh = this.shards[idx];

      // Distribute shards cleanly along the cutting arc rather than a messy radial sphere
      const frac = count > 1 ? i / (count - 1) - 0.5 : 0;
      const jitter = (((i * 73) % 19) / 19 - 0.5) * 0.22;
      const angle = (frac + jitter * 0.35) * arcSpread;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      const dirX = fwdX * cosA + rightX * sinA;
      const dirZ = fwdZ * cosA + rightZ * sinA;
      const arcRadius = radius * (0.68 + ((i * 29) % 10) * 0.038);
      const tiltY = sinA * Math.sin(rollTilt) * arcRadius * 0.55;

      sh.active = true;
      sh.age = 0;
      sh.maxAge = 0.16 + ((i * 37) % 11) * 0.014;
      sh.px = x + dirX * arcRadius;
      sh.py = y + 1.12 + tiltY + (((i * 17) % 7) - 3) * 0.04;
      sh.pz = z + dirZ * arcRadius;

      const spd = speed * (0.72 + ((i * 41) % 10) * 0.065);
      sh.vx = dirX * spd;
      sh.vy = tiltY * 1.4 + (((i * 13) % 9) - 4) * 0.28;
      sh.vz = dirZ * spd;
      sh.drag = 6.2;
      sh.scale = scale * (0.65 + ((i * 23) % 10) * 0.075);
      sh.spin = (i % 2 === 0 ? 1 : -1) * (6.0 + (i % 4) * 2.5);

      // Alternating crisp off-white, bright cyan, and deep electric cyan fragments
      const colorMode = i % 3;
      const hex = colorMode === 0 ? 0xf4feff : colorMode === 1 ? 0x4be8f4 : 0x169fb5;
      this.shardsMesh.setColorAt(idx, this.colorScratch.setHex(hex));
    }
    if (this.shardsMesh.instanceColor) {
      this.shardsMesh.instanceColor.needsUpdate = true;
    }
  }

  /**
   * Triggers the choreographed stylized slash VFX for Spectral Daggers Combo Hit 1, 2, or 3.
   * Synchronized with existing attack active frames and actual arm swing trajectories:
   * - Hit 1 (Quick Slash): Short sharp right-to-left diagonal cyan arc, thin white cutting edge, fast dissipation.
   * - Hit 2 (Cross Slash): Wider left-to-right directional layered cyan/white slash + brief movement streaks.
   * - Hit 3 (Spectral Finisher): Large powerful twin X-cleave graphic slash with bright cutting edge,
   *   darker cyan interior, fracture streaks, and short-lived fragmented energy shards.
   */
  public spawnComboSlash(
    x: number,
    y: number,
    z: number,
    yaw: number,
    step: ComboStep,
    isDashStrike = false
  ): void {
    const cfg = COMBO_SLASH_CONFIGS[step];

    if (isDashStrike) {
      // Dash-Strike — Blinding Turquoise-White Slipstream Piercing Slash
      const lance = this.acquireSlash(false);
      this.activateSlash(lance, this.quickSlashGeo, {
        x,
        y,
        z,
        yaw,
        yOffset: 1.12,
        forwardOffset: 0.65,
        pitchX: 0.04,
        rollZ: 0.04,
        mirrorX: 1,
        spinY: 0.16,
        baseScale: 1.12,
        scaleGrow: 0.24,
        duration: 0.17,
        followWeight: 0.55,
        opacity: 0.96,
        darkInterior: 0.22,
        edgeWidth: 0.44,
        fractureStrength: 0.55,
        edgeHex: 0xffffff,
        coreHex: 0x67f5ff,
        innerHex: 0x053445,
      });
      const streak = this.acquireSlash(true);
      this.activateSlash(streak, this.streakArcGeo, {
        x,
        y,
        z,
        yaw,
        yOffset: 1.14,
        forwardOffset: 0.82,
        pitchX: 0.04,
        rollZ: -0.06,
        mirrorX: -1,
        spinY: -0.22,
        baseScale: 1.24,
        scaleGrow: 0.28,
        duration: 0.15,
        followWeight: 0.45,
        opacity: 0.92,
        darkInterior: 0.0,
        edgeWidth: 0.62,
        fractureStrength: 0.2,
        edgeHex: 0xffffff,
        coreHex: 0xa5f3fc,
        innerHex: 0x38e8f2,
      });
      this.spawnDirectionalShards(x, y, z, yaw, 12, 1.2, 1.9, 9.6, 0.95, 0.05);
      return;
    }

    if (step === 1) {
      // Hit 1 — Sharp Ice-Cyan Diagonal Forehand Rip (low right -> high left)
      const primary = this.acquireSlash(false);
      this.activateSlash(primary, this.quickSlashGeo, {
        x,
        y,
        z,
        yaw: yaw - 0.14,
        yOffset: 1.18,
        forwardOffset: 0.22,
        pitchX: 0.18,
        rollZ: 0.44,
        mirrorX: 1,
        spinY: 0.52,
        baseScale: 1.04,
        scaleGrow: 0.1,
        duration: cfg.duration,
        followWeight: 0.78,
        opacity: 0.94,
        darkInterior: cfg.darkInteriorStrength,
        edgeWidth: cfg.edgeWidth,
        fractureStrength: 0.3,
        edgeHex: 0xf7feff,
        coreHex: 0x38e8f2,
        innerHex: 0x083b4d,
      });

      this.spawnDirectionalShards(x, y, z, yaw, cfg.shardCount, 0.95, 1.5, 5.8, 0.64, 0.42);
      return;
    }

    if (step === 2) {
      // Hit 2 — Electric Cobalt-Blue 360° Spinning Double-Helix Vortex Rip!
      const primary = this.acquireSlash(false);
      this.activateSlash(primary, this.crossSlashGeo, {
        x,
        y,
        z,
        yaw: yaw + 0.18,
        yOffset: 1.14,
        forwardOffset: 0.26,
        pitchX: -0.14,
        rollZ: -0.34,
        mirrorX: -1,
        spinY: -1.15,
        baseScale: 1.12,
        scaleGrow: 0.14,
        duration: cfg.duration * 1.08,
        followWeight: 0.82,
        opacity: 0.96,
        darkInterior: cfg.darkInteriorStrength,
        edgeWidth: cfg.edgeWidth * 1.1,
        fractureStrength: 0.56,
        edgeHex: 0xe0f2fe,
        coreHex: 0x38bdf8,
        innerHex: 0x0a1e4a,
      });

      // Counter-tilted upper helix ring wrapping around the 360° spin
      const layer = this.acquireSlash(true);
      this.activateSlash(layer, this.crossSlashGeo, {
        x,
        y,
        z,
        yaw: yaw - 0.35,
        yOffset: 1.38,
        forwardOffset: 0.18,
        pitchX: 0.22,
        rollZ: 0.24,
        mirrorX: -1,
        spinY: -1.45,
        baseScale: 1.24,
        scaleGrow: 0.16,
        duration: cfg.duration * 0.92,
        followWeight: 0.72,
        opacity: 0.86,
        darkInterior: 0.08,
        edgeWidth: 0.44,
        fractureStrength: 0.42,
        edgeHex: 0xffffff,
        coreHex: 0x60a5fa,
        innerHex: 0x1d4ed8,
      });

      for (let s = 0; s < cfg.streakCount; s++) {
        const streak = this.acquireSlash(true);
        const offsetSign = s === 0 ? 1 : -1;
        this.activateSlash(streak, this.streakArcGeo, {
          x,
          y,
          z,
          yaw: yaw + 0.15 + s * 0.14,
          yOffset: 1.18 + offsetSign * 0.24,
          forwardOffset: 0.28 + s * 0.08,
          pitchX: 0.12 * offsetSign,
          rollZ: -0.34 + offsetSign * 0.18,
          mirrorX: -1,
          spinY: -1.3,
          baseScale: 1.14 + s * 0.12,
          scaleGrow: 0.18,
          duration: cfg.duration * 0.76,
          followWeight: 0.52,
          opacity: 0.88,
          darkInterior: 0.0,
          edgeWidth: 0.54,
          fractureStrength: 0.22,
          edgeHex: 0xffffff,
          coreHex: 0x93c5fd,
          innerHex: 0x3b82f6,
        });
      }

      this.spawnDirectionalShards(x, y, z, yaw, cfg.shardCount, 1.55, 1.85, 7.6, 0.9, -0.32);
      return;
    }

    // Hit 3 — Blazing Crimson-Cyan Airborne X-Scissor Execution Finisher!
    const primary = this.acquireSlash(false);
    this.activateSlash(primary, this.finisherSlashGeo, {
      x,
      y,
      z,
      yaw: yaw - 0.12,
      yOffset: 1.32,
      forwardOffset: 0.34,
      pitchX: 0.24,
      rollZ: 0.56,
      mirrorX: 1,
      spinY: 0.58,
      baseScale: 1.2,
      scaleGrow: 0.18,
      duration: cfg.duration * 1.12,
      followWeight: 0.76,
      opacity: 0.99,
      darkInterior: cfg.darkInteriorStrength,
      edgeWidth: cfg.edgeWidth * 1.15,
      fractureStrength: 0.9,
      edgeHex: 0xffffff,
      coreHex: 0xf43f5e, // Dramatic crimson execution blade!
      innerHex: 0x26081a,
    });

    // Opposing razor cyan scissor X-blade creating unmistakable blazing dual-tone X-cross!
    const cross = this.acquireSlash(false);
    this.activateSlash(cross, this.crossSlashGeo, {
      x,
      y,
      z,
      yaw: yaw + 0.14,
      yOffset: 1.38,
      forwardOffset: 0.38,
      pitchX: 0.18,
      rollZ: -0.62,
      mirrorX: -1,
      spinY: -0.64,
      baseScale: 1.34,
      scaleGrow: 0.2,
      duration: cfg.duration * 1.04,
      followWeight: 0.72,
      opacity: 0.98,
      darkInterior: cfg.darkInteriorStrength * 0.92,
      edgeWidth: cfg.edgeWidth * 1.12,
      fractureStrength: 0.84,
      edgeHex: 0xffffff,
      coreHex: 0x38e8f2, // Electric cyan contrasting the crimson X-blade
      innerHex: 0x052130,
    });

    for (let s = 0; s < cfg.streakCount; s++) {
      const flash = this.acquireSlash(true);
      const isMain = s === 0;
      this.activateSlash(flash, this.streakArcGeo, {
        x,
        y,
        z,
        yaw: yaw + (isMain ? -0.06 : 0.12),
        yOffset: isMain ? 1.34 : 1.18,
        forwardOffset: 0.44,
        pitchX: isMain ? 0.24 : 0.16,
        rollZ: isMain ? 0.56 : -0.62,
        mirrorX: isMain ? 1 : -1,
        spinY: isMain ? 0.68 : -0.72,
        baseScale: isMain ? 1.36 : 1.28,
        scaleGrow: 0.22,
        duration: cfg.duration * 0.68,
        followWeight: 0.55,
        opacity: 0.94,
        darkInterior: 0.0,
        edgeWidth: 0.62,
        fractureStrength: 0.26,
        edgeHex: 0xffffff,
        coreHex: isMain ? 0xfb7185 : 0x8ef9ff,
        innerHex: isMain ? 0xe11d48 : 0x38e8f2,
      });
    }

    this.spawnDirectionalShards(x, y, z, yaw, cfg.shardCount, 2.25, 2.15, 9.6, 1.42, 0.26);
  }

  /**
   * Gravebreaker heavy greatsword — distinct visual identity on every single swing:
   * - Hit 1: Broad obsidian-cyan Horizon Cleave
   * - Hit 2: Blazing Molten Amber-Gold Rising Diagonal Uppercut
   * - Hit 3: Towering Crimson-Gold Overhead Grave Execution Fissure Slam
   * - Dash-Strike: High-velocity Turquoise-White Piercing Rift Cleave
   */
  public spawnGravebreakerSlash(
    x: number,
    y: number,
    z: number,
    yaw: number,
    step: ComboStep,
    isDashStrike = false
  ): void {
    if (isDashStrike) {
      const main = this.acquireSlash(false);
      this.activateSlash(main, this.finisherSlashGeo, {
        x,
        y,
        z,
        yaw: yaw - 0.08,
        yOffset: 1.16,
        forwardOffset: 0.62,
        pitchX: 0.06,
        rollZ: 0.08,
        mirrorX: 1,
        spinY: 0.72,
        baseScale: 1.48,
        scaleGrow: 0.22,
        duration: 0.23,
        followWeight: 0.72,
        opacity: 0.98,
        darkInterior: 0.86,
        edgeWidth: 0.28,
        fractureStrength: 0.88,
        edgeHex: 0xffffff,
        coreHex: 0x7ef9ff,
        innerHex: 0x062f42,
      });
      const rim = this.acquireSlash(true);
      this.activateSlash(rim, this.streakArcGeo, {
        x,
        y,
        z,
        yaw,
        yOffset: 1.2,
        forwardOffset: 0.72,
        pitchX: 0.06,
        rollZ: 0.08,
        mirrorX: 1,
        spinY: 0.8,
        baseScale: 1.62,
        scaleGrow: 0.24,
        duration: 0.19,
        followWeight: 0.55,
        opacity: 0.9,
        darkInterior: 0.0,
        edgeWidth: 0.56,
        fractureStrength: 0.25,
        edgeHex: 0xffffff,
        coreHex: 0xa5f3fc,
        innerHex: 0x38e8f2,
      });
      this.spawnDirectionalShards(x, y, z, yaw, 16, 2.2, 2.4, 9.8, 1.4, 0.12);
      return;
    }

    if (step === 1) {
      // Step 1: Horizon Cleave — broad obsidian-cyan horizontal sweep
      const cleave = this.acquireSlash(false);
      this.activateSlash(cleave, this.finisherSlashGeo, {
        x,
        y,
        z,
        yaw: yaw - 0.14,
        yOffset: 1.14,
        forwardOffset: 0.38,
        pitchX: 0.14,
        rollZ: 0.16,
        mirrorX: 1,
        spinY: 0.52,
        baseScale: 1.44,
        scaleGrow: 0.14,
        duration: 0.26,
        followWeight: 0.72,
        opacity: 0.96,
        darkInterior: 0.92,
        edgeWidth: 0.22,
        fractureStrength: 0.82,
        edgeHex: 0xf4feff,
        coreHex: 0x38e8f2,
        innerHex: 0x051c29,
      });
      const rim = this.acquireSlash(true);
      this.activateSlash(rim, this.streakArcGeo, {
        x,
        y,
        z,
        yaw: yaw - 0.06,
        yOffset: 1.18,
        forwardOffset: 0.44,
        pitchX: 0.14,
        rollZ: 0.16,
        mirrorX: 1,
        spinY: 0.6,
        baseScale: 1.56,
        scaleGrow: 0.16,
        duration: 0.2,
        followWeight: 0.55,
        opacity: 0.86,
        darkInterior: 0.0,
        edgeWidth: 0.48,
        fractureStrength: 0.25,
        edgeHex: 0xffffff,
        coreHex: 0x7ef7ff,
        innerHex: 0x2cd2e0,
      });
      this.spawnDirectionalShards(x, y, z, yaw, 12, 2.35, 2.25, 8.2, 1.28, 0.15);
      return;
    }

    if (step === 2) {
      // Step 2: Molten Amber-Gold Rising Diagonal Uppercut!
      const sweep = this.acquireSlash(false);
      this.activateSlash(sweep, this.finisherSlashGeo, {
        x,
        y,
        z,
        yaw: yaw + 0.16,
        yOffset: 1.34,
        forwardOffset: 0.44,
        pitchX: -0.36,
        rollZ: -0.78, // dramatic steeply angled rising uppercut!
        mirrorX: -1,
        spinY: -0.74,
        baseScale: 1.56,
        scaleGrow: 0.18,
        duration: 0.29,
        followWeight: 0.74,
        opacity: 0.98,
        darkInterior: 0.92,
        edgeWidth: 0.25,
        fractureStrength: 0.9,
        edgeHex: 0xfffbeb,
        coreHex: 0xf59e0b, // Blazing molten amber-gold!
        innerHex: 0x2a1408,
      });
      const rim = this.acquireSlash(true);
      this.activateSlash(rim, this.streakArcGeo, {
        x,
        y,
        z,
        yaw: yaw + 0.08,
        yOffset: 1.42,
        forwardOffset: 0.52,
        pitchX: -0.36,
        rollZ: -0.78,
        mirrorX: -1,
        spinY: -0.84,
        baseScale: 1.68,
        scaleGrow: 0.22,
        duration: 0.22,
        followWeight: 0.56,
        opacity: 0.9,
        darkInterior: 0.0,
        edgeWidth: 0.56,
        fractureStrength: 0.28,
        edgeHex: 0xffffff,
        coreHex: 0xfcd34d,
        innerHex: 0xd97706,
      });
      this.spawnDirectionalShards(x, y, z, yaw, 18, 2.5, 2.55, 9.4, 1.42, -0.68);
      return;
    }

    // Step 3: Grave Execution — Towering Crimson-Gold Vertical Overhead Fissure Slam!
    const verticalSlam = this.acquireSlash(false);
    this.activateSlash(verticalSlam, this.finisherSlashGeo, {
      x,
      y,
      z,
      yaw,
      yOffset: 1.56,
      forwardOffset: 0.58,
      pitchX: 0.34,
      rollZ: Math.PI * 0.48,
      mirrorX: 1,
      spinY: 0.08,
      baseScale: 1.66,
      scaleGrow: 0.22,
      duration: 0.36,
      followWeight: 0.35,
      opacity: 0.99,
      darkInterior: 0.96,
      edgeWidth: 0.3,
      fractureStrength: 0.95,
      edgeHex: 0xffffff,
      coreHex: 0xf43f5e, // Blazing crimson execution vertical fissure!
      innerHex: 0x2c0714,
    });

    const groundShock = this.acquireSlash(false);
    this.activateSlash(groundShock, this.crossSlashGeo, {
      x,
      y,
      z,
      yaw,
      yOffset: 0.24,
      forwardOffset: 0.78,
      pitchX: 0.04,
      rollZ: 0.0,
      mirrorX: 1,
      spinY: 0.22,
      baseScale: 1.72,
      scaleGrow: 0.28,
      duration: 0.34,
      followWeight: 0.16,
      opacity: 0.94,
      darkInterior: 0.88,
      edgeWidth: 0.28,
      fractureStrength: 0.92,
      edgeHex: 0xfffbeb,
      coreHex: 0xf59e0b, // Gold shock wave at impact base!
      innerHex: 0x261006,
    });

    const slamFlash = this.acquireSlash(true);
    this.activateSlash(slamFlash, this.streakArcGeo, {
      x,
      y,
      z,
      yaw,
      yOffset: 1.58,
      forwardOffset: 0.66,
      pitchX: 0.34,
      rollZ: Math.PI * 0.48,
      mirrorX: 1,
      spinY: 0.12,
      baseScale: 1.78,
      scaleGrow: 0.24,
      duration: 0.26,
      followWeight: 0.3,
      opacity: 0.96,
      darkInterior: 0.0,
      edgeWidth: 0.62,
      fractureStrength: 0.32,
      edgeHex: 0xffffff,
      coreHex: 0xfb7185,
      innerHex: 0xf59e0b,
    });

    this.spawnDirectionalShards(x, y, z, yaw, 28, 1.5, 2.9, 11.2, 1.62, 0.05);
  }

  /**
   * Rift Scythe chained weapon — distinct shader slash per step:
   * - Hit 1: Whipping Teal Chain Lash
   * - Hit 2: Full-wrap 360° Emerald-Cyan Double Tornado Sweep
   * - Hit 3: Void-Violet & Teal Overhead Guillotine Shatter Rend
   * - Dash-Strike: Low Severance Slide Crescent
   */
  public spawnRiftScytheSlash(
    x: number,
    y: number,
    z: number,
    yaw: number,
    step: ComboStep,
    isDashStrike = false
  ): void {
    if (isDashStrike) {
      const slide = this.acquireSlash(false);
      this.activateSlash(slide, this.crossSlashGeo, {
        x,
        y,
        z,
        yaw,
        yOffset: 0.92,
        forwardOffset: 0.56,
        pitchX: 0.08,
        rollZ: -0.22,
        mirrorX: -1,
        spinY: -0.85,
        baseScale: 1.38,
        scaleGrow: 0.22,
        duration: 0.22,
        followWeight: 0.65,
        opacity: 0.96,
        darkInterior: 0.72,
        edgeWidth: 0.3,
        fractureStrength: 0.75,
        edgeHex: 0xffffff,
        coreHex: 0x5eead4,
        innerHex: 0x043338,
      });
      this.spawnDirectionalShards(x, y, z, yaw, 14, 1.8, 2.2, 9.2, 1.15, -0.2);
      return;
    }

    if (step === 1) {
      // Hit 1: Forward whipping teal lash
      const whip = this.acquireSlash(false);
      this.activateSlash(whip, this.quickSlashGeo, {
        x,
        y,
        z,
        yaw: yaw - 0.1,
        yOffset: 1.16,
        forwardOffset: 0.46,
        pitchX: 0.14,
        rollZ: 0.28,
        mirrorX: 1,
        spinY: 0.64,
        baseScale: 1.32,
        scaleGrow: 0.16,
        duration: 0.22,
        followWeight: 0.72,
        opacity: 0.95,
        darkInterior: 0.68,
        edgeWidth: 0.26,
        fractureStrength: 0.55,
        edgeHex: 0xf0fdfa,
        coreHex: 0x2dd4bf,
        innerHex: 0x052e2b,
      });
      this.spawnDirectionalShards(x, y, z, yaw, 10, 1.6, 2.0, 7.6, 0.92, 0.28);
      return;
    }

    if (step === 2) {
      // Hit 2: Full 360° Emerald-Cyan Tornado Whirlwind!
      const ringA = this.acquireSlash(false);
      this.activateSlash(ringA, this.finisherSlashGeo, {
        x,
        y,
        z,
        yaw,
        yOffset: 1.15,
        forwardOffset: 0.08,
        pitchX: -0.08,
        rollZ: 0.14,
        mirrorX: -1,
        spinY: -2.2,
        baseScale: 1.48,
        scaleGrow: 0.16,
        duration: 0.28,
        followWeight: 0.85,
        opacity: 0.96,
        darkInterior: 0.78,
        edgeWidth: 0.28,
        fractureStrength: 0.74,
        edgeHex: 0xccfbf1,
        coreHex: 0x14b8a6,
        innerHex: 0x06353a,
      });
      const ringB = this.acquireSlash(true);
      this.activateSlash(ringB, this.crossSlashGeo, {
        x,
        y,
        z,
        yaw: yaw + Math.PI,
        yOffset: 1.36,
        forwardOffset: 0.08,
        pitchX: 0.12,
        rollZ: -0.18,
        mirrorX: -1,
        spinY: -2.4,
        baseScale: 1.56,
        scaleGrow: 0.18,
        duration: 0.26,
        followWeight: 0.85,
        opacity: 0.88,
        darkInterior: 0.1,
        edgeWidth: 0.46,
        fractureStrength: 0.42,
        edgeHex: 0xffffff,
        coreHex: 0x38e8f2,
        innerHex: 0x0d9488,
      });
      this.spawnDirectionalShards(x, y, z, yaw, 18, 2.2, 2.5, 8.8, 1.18, 0.0);
      return;
    }

    // Hit 3: Void-Violet & Teal Overhead Guillotine Shatter Rend!
    const rend = this.acquireSlash(false);
    this.activateSlash(rend, this.finisherSlashGeo, {
      x,
      y,
      z,
      yaw,
      yOffset: 1.46,
      forwardOffset: 0.5,
      pitchX: 0.26,
      rollZ: 1.24,
      mirrorX: 1,
      spinY: 0.28,
      baseScale: 1.58,
      scaleGrow: 0.2,
      duration: 0.32,
      followWeight: 0.48,
      opacity: 0.99,
      darkInterior: 0.94,
      edgeWidth: 0.28,
      fractureStrength: 0.92,
      edgeHex: 0xffffff,
      coreHex: 0xa855f7, // Vivid Void-Violet Guillotine!
      innerHex: 0x210d3b,
    });
    const tealCross = this.acquireSlash(false);
    this.activateSlash(tealCross, this.crossSlashGeo, {
      x,
      y,
      z,
      yaw: yaw + 0.1,
      yOffset: 1.18,
      forwardOffset: 0.56,
      pitchX: 0.12,
      rollZ: -0.42,
      mirrorX: -1,
      spinY: -0.55,
      baseScale: 1.52,
      scaleGrow: 0.22,
      duration: 0.28,
      followWeight: 0.42,
      opacity: 0.94,
      darkInterior: 0.8,
      edgeWidth: 0.28,
      fractureStrength: 0.82,
      edgeHex: 0xffffff,
      coreHex: 0x2dd4bf,
      innerHex: 0x052e2b,
    });
    this.spawnDirectionalShards(x, y, z, yaw, 24, 2.1, 2.6, 10.2, 1.45, 0.15);
  }

  /**
   * Phase Blade (Plasma Katana) — electric-violet & hot-white Iaido slashes:
   * - Hit 1: Blistering horizontal violet Iaido draw-cut
   * - Hit 2: Spinning magenta-violet double rising crescent
   * - Hit 3: Radiant violet-white X-Judgment finisher with cyan edge glint
   * - Dash-Strike: Razor-thin violet plasma Blink-Thrust
   */
  public spawnPhaseBladeSlash(
    x: number,
    y: number,
    z: number,
    yaw: number,
    step: ComboStep,
    isDashStrike = false
  ): void {
    if (isDashStrike) {
      const thrust = this.acquireSlash(false);
      this.activateSlash(thrust, this.quickSlashGeo, {
        x,
        y,
        z,
        yaw,
        yOffset: 1.12,
        forwardOffset: 0.62,
        pitchX: 0.04,
        rollZ: -0.06,
        mirrorX: 1,
        spinY: 0.42,
        baseScale: 1.38,
        scaleGrow: 0.24,
        duration: 0.2,
        followWeight: 0.65,
        opacity: 0.98,
        darkInterior: 0.78,
        edgeWidth: 0.32,
        fractureStrength: 0.76,
        edgeHex: 0xffffff,
        coreHex: 0xc084fc,
        innerHex: 0x200840,
      });
      this.spawnDirectionalShards(x, y, z, yaw, 14, 1.4, 2.2, 10.4, 1.18, 0.0);
      return;
    }

    if (step === 1) {
      const drawCut = this.acquireSlash(false);
      this.activateSlash(drawCut, this.crossSlashGeo, {
        x,
        y,
        z,
        yaw: yaw - 0.08,
        yOffset: 1.18,
        forwardOffset: 0.42,
        pitchX: 0.16,
        rollZ: -0.26,
        mirrorX: 1,
        spinY: 0.72,
        baseScale: 1.34,
        scaleGrow: 0.16,
        duration: 0.21,
        followWeight: 0.74,
        opacity: 0.97,
        darkInterior: 0.76,
        edgeWidth: 0.28,
        fractureStrength: 0.65,
        edgeHex: 0xfaf5ff,
        coreHex: 0xa855f7,
        innerHex: 0x220842,
      });
      const glint = this.acquireSlash(true);
      this.activateSlash(glint, this.streakArcGeo, {
        x,
        y,
        z,
        yaw: yaw - 0.04,
        yOffset: 1.2,
        forwardOffset: 0.48,
        pitchX: 0.16,
        rollZ: -0.26,
        mirrorX: 1,
        spinY: 0.85,
        baseScale: 1.44,
        scaleGrow: 0.18,
        duration: 0.16,
        followWeight: 0.56,
        opacity: 0.88,
        darkInterior: 0.0,
        edgeWidth: 0.52,
        fractureStrength: 0.24,
        edgeHex: 0xffffff,
        coreHex: 0xe879f9,
        innerHex: 0x9333ea,
      });
      this.spawnDirectionalShards(x, y, z, yaw, 12, 1.7, 2.1, 8.6, 1.0, -0.22);
      return;
    }

    if (step === 2) {
      const riseA = this.acquireSlash(false);
      this.activateSlash(riseA, this.finisherSlashGeo, {
        x,
        y,
        z,
        yaw: yaw + 0.12,
        yOffset: 1.26,
        forwardOffset: 0.36,
        pitchX: -0.24,
        rollZ: 0.44,
        mirrorX: -1,
        spinY: -1.45,
        baseScale: 1.42,
        scaleGrow: 0.18,
        duration: 0.25,
        followWeight: 0.78,
        opacity: 0.98,
        darkInterior: 0.82,
        edgeWidth: 0.28,
        fractureStrength: 0.78,
        edgeHex: 0xffffff,
        coreHex: 0xd946ef,
        innerHex: 0x2e084a,
      });
      const riseB = this.acquireSlash(true);
      this.activateSlash(riseB, this.streakArcGeo, {
        x,
        y,
        z,
        yaw: yaw - 0.1,
        yOffset: 1.38,
        forwardOffset: 0.44,
        pitchX: -0.18,
        rollZ: 0.32,
        mirrorX: -1,
        spinY: -1.7,
        baseScale: 1.54,
        scaleGrow: 0.2,
        duration: 0.2,
        followWeight: 0.62,
        opacity: 0.9,
        darkInterior: 0.0,
        edgeWidth: 0.54,
        fractureStrength: 0.3,
        edgeHex: 0xffffff,
        coreHex: 0xc084fc,
        innerHex: 0x7e22ce,
      });
      this.spawnDirectionalShards(x, y, z, yaw, 18, 2.0, 2.4, 9.6, 1.24, 0.38);
      return;
    }

    // Step 3: Phase Judgment — vertical violet katana rend + razor X-cross wave!
    const vertCut = this.acquireSlash(false);
    this.activateSlash(vertCut, this.finisherSlashGeo, {
      x,
      y,
      z,
      yaw,
      yOffset: 1.48,
      forwardOffset: 0.52,
      pitchX: 0.24,
      rollZ: 1.18,
      mirrorX: 1,
      spinY: 0.22,
      baseScale: 1.6,
      scaleGrow: 0.22,
      duration: 0.32,
      followWeight: 0.45,
      opacity: 0.99,
      darkInterior: 0.92,
      edgeWidth: 0.3,
      fractureStrength: 0.92,
      edgeHex: 0xffffff,
      coreHex: 0xa855f7,
      innerHex: 0x1b0636,
    });
    const crossCut = this.acquireSlash(false);
    this.activateSlash(crossCut, this.crossSlashGeo, {
      x,
      y,
      z,
      yaw: yaw + 0.08,
      yOffset: 1.18,
      forwardOffset: 0.58,
      pitchX: 0.1,
      rollZ: -0.44,
      mirrorX: -1,
      spinY: -0.6,
      baseScale: 1.56,
      scaleGrow: 0.24,
      duration: 0.28,
      followWeight: 0.4,
      opacity: 0.95,
      darkInterior: 0.78,
      edgeWidth: 0.28,
      fractureStrength: 0.84,
      edgeHex: 0xffffff,
      coreHex: 0x38e8f2,
      innerHex: 0x140b38,
    });
    this.spawnDirectionalShards(x, y, z, yaw, 24, 2.0, 2.6, 10.8, 1.48, 0.1);
  }

  /**
   * Resonance Staff (Arcane Gyro Polearm) — amethyst-magenta harmonic arcs:
   * - Hit 1: Wide amethyst harmonic sweep
   * - Hit 2: Full 360° gyroscopic magenta-indigo ring flourish
   * - Hit 3: Amethyst Nova downward slam + shockwave cross
   * - Dash-Strike: Kinetic Pulse Thrust
   */
  public spawnResonanceStaffSlash(
    x: number,
    y: number,
    z: number,
    yaw: number,
    step: ComboStep,
    isDashStrike = false
  ): void {
    if (isDashStrike) {
      const pulse = this.acquireSlash(false);
      this.activateSlash(pulse, this.crossSlashGeo, {
        x,
        y,
        z,
        yaw,
        yOffset: 1.1,
        forwardOffset: 0.58,
        pitchX: 0.06,
        rollZ: 0.08,
        mirrorX: 1,
        spinY: 0.52,
        baseScale: 1.42,
        scaleGrow: 0.24,
        duration: 0.22,
        followWeight: 0.62,
        opacity: 0.97,
        darkInterior: 0.76,
        edgeWidth: 0.3,
        fractureStrength: 0.78,
        edgeHex: 0xffffff,
        coreHex: 0xe879f9,
        innerHex: 0x200a44,
      });
      this.spawnDirectionalShards(x, y, z, yaw, 14, 1.6, 2.3, 9.6, 1.22, 0.0);
      return;
    }

    if (step === 1) {
      const sweep = this.acquireSlash(false);
      this.activateSlash(sweep, this.crossSlashGeo, {
        x,
        y,
        z,
        yaw: yaw - 0.1,
        yOffset: 1.18,
        forwardOffset: 0.44,
        pitchX: 0.12,
        rollZ: -0.2,
        mirrorX: 1,
        spinY: 0.62,
        baseScale: 1.4,
        scaleGrow: 0.18,
        duration: 0.24,
        followWeight: 0.72,
        opacity: 0.96,
        darkInterior: 0.74,
        edgeWidth: 0.28,
        fractureStrength: 0.66,
        edgeHex: 0xfaf5ff,
        coreHex: 0xc084fc,
        innerHex: 0x240b42,
      });
      this.spawnDirectionalShards(x, y, z, yaw, 12, 1.9, 2.2, 8.0, 1.08, -0.18);
      return;
    }

    if (step === 2) {
      const ringA = this.acquireSlash(false);
      this.activateSlash(ringA, this.finisherSlashGeo, {
        x,
        y,
        z,
        yaw,
        yOffset: 1.16,
        forwardOffset: 0.1,
        pitchX: -0.06,
        rollZ: 0.16,
        mirrorX: 1,
        spinY: 2.2,
        baseScale: 1.52,
        scaleGrow: 0.18,
        duration: 0.28,
        followWeight: 0.84,
        opacity: 0.97,
        darkInterior: 0.8,
        edgeWidth: 0.28,
        fractureStrength: 0.76,
        edgeHex: 0xffffff,
        coreHex: 0xe879f9,
        innerHex: 0x2d0a4e,
      });
      const ringB = this.acquireSlash(true);
      this.activateSlash(ringB, this.crossSlashGeo, {
        x,
        y,
        z,
        yaw: yaw + Math.PI,
        yOffset: 1.38,
        forwardOffset: 0.1,
        pitchX: 0.1,
        rollZ: -0.16,
        mirrorX: -1,
        spinY: 2.4,
        baseScale: 1.6,
        scaleGrow: 0.2,
        duration: 0.25,
        followWeight: 0.84,
        opacity: 0.88,
        darkInterior: 0.0,
        edgeWidth: 0.48,
        fractureStrength: 0.4,
        edgeHex: 0xffffff,
        coreHex: 0x818cf8,
        innerHex: 0x6d28d9,
      });
      this.spawnDirectionalShards(x, y, z, yaw, 18, 2.2, 2.5, 9.0, 1.24, 0.0);
      return;
    }

    // Step 3: Amethyst Nova Ground Slam!
    const slam = this.acquireSlash(false);
    this.activateSlash(slam, this.finisherSlashGeo, {
      x,
      y,
      z,
      yaw,
      yOffset: 1.48,
      forwardOffset: 0.56,
      pitchX: 0.28,
      rollZ: 1.34,
      mirrorX: 1,
      spinY: 0.14,
      baseScale: 1.64,
      scaleGrow: 0.24,
      duration: 0.34,
      followWeight: 0.4,
      opacity: 0.99,
      darkInterior: 0.94,
      edgeWidth: 0.3,
      fractureStrength: 0.94,
      edgeHex: 0xffffff,
      coreHex: 0xd946ef,
      innerHex: 0x2c0748,
    });
    const wave = this.acquireSlash(false);
    this.activateSlash(wave, this.crossSlashGeo, {
      x,
      y,
      z,
      yaw,
      yOffset: 0.28,
      forwardOffset: 0.72,
      pitchX: 0.04,
      rollZ: 0.0,
      mirrorX: 1,
      spinY: 0.32,
      baseScale: 1.72,
      scaleGrow: 0.28,
      duration: 0.32,
      followWeight: 0.18,
      opacity: 0.95,
      darkInterior: 0.84,
      edgeWidth: 0.28,
      fractureStrength: 0.9,
      edgeHex: 0xfaf5ff,
      coreHex: 0x818cf8,
      innerHex: 0x240b42,
    });
    this.spawnDirectionalShards(x, y, z, yaw, 26, 2.0, 2.8, 10.6, 1.54, 0.08);
  }

  /**
   * M8.4A: Updates the live directional ground corridor telegraph while charging Rupture.
   */
  public updateRuptureTelegraph(
    active: boolean,
    x: number,
    y: number,
    z: number,
    yaw: number,
    chargeRatio: number,
    range: number,
    halfWidth: number
  ): void {
    this.ruptureTelegraphMesh.visible = active;
    if (!active) return;
    this.ruptureTelegraphMesh.position.set(x, y + 0.075, z);
    this.ruptureTelegraphMesh.rotation.set(0, yaw, 0);
    this.ruptureTelegraphMesh.scale.set(halfWidth, 1, range);
    this.ruptureTelegraphMat.uniforms.uCharge.value = Math.max(0, Math.min(1, chargeRatio));
  }

  /**
   * M8.4A: Releases an erupting directional Rupture anomaly shockwave along the corridor.
   */
  public spawnRuptureShockwave(
    x: number,
    y: number,
    z: number,
    yaw: number,
    chargeRatio: number,
    range: number,
    halfWidth: number
  ): void {
    this.ruptureTelegraphMesh.visible = false;
    let slot = this.ruptureWaves[0];
    for (const w of this.ruptureWaves) {
      if (!w.active) {
        slot = w;
        break;
      }
      if (w.age > slot.age) slot = w;
    }

    const c = Math.max(0, Math.min(1, chargeRatio));
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.5 + c * 0.18;
    slot.originX = x;
    slot.originY = y;
    slot.originZ = z;
    slot.yaw = yaw;
    slot.range = range;
    slot.halfWidth = halfWidth;
    slot.chargeRatio = c;

    slot.corridorMesh.visible = true;
    slot.corridorMesh.position.set(x, y + 0.09, z);
    slot.corridorMesh.rotation.set(0, yaw, 0);
    slot.corridorMesh.scale.set(halfWidth * 1.06, 1, range);
    slot.corridorMat.uniforms.uProgress.value = 0;
    slot.corridorMat.uniforms.uCharge.value = c;

    slot.crestMesh.visible = true;
    slot.crestMesh.position.set(x, y + 0.85, z);
    slot.crestMesh.rotation.set(0.32, yaw, 0);
    slot.crestMesh.scale.set(halfWidth * 0.72, 1.15 + c * 0.45, 1.05 + c * 0.35);
    slot.crestMat.uniforms.uProgress.value = 0;
    slot.crestMat.uniforms.uOpacity.value = 0.96;
    slot.crestMat.uniforms.uDarkInterior.value = 0.78;
    slot.crestMat.uniforms.uEdgeWidth.value = 0.32;
    slot.crestMat.uniforms.uFractureStrength.value = 0.88;
    slot.crestMat.uniforms.uEdgeColor.value.setHex(0xffffff);
    slot.crestMat.uniforms.uCoreColor.value.setHex(0x38e8f2);
    slot.crestMat.uniforms.uInnerColor.value.setHex(0x052130);

    // Erupting forward obsidian-cyan crystal fragments along the corridor
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const shardTotal = Math.round(20 + c * 14);
    for (let i = 0; i < shardTotal; i++) {
      const dist = 0.8 + ((i + 0.5) / shardTotal) * (range * 0.88);
      const sx = x + fx * dist;
      const sz = z + fz * dist;
      this.spawnDirectionalShards(sx, y + 0.15, sz, yaw, 1, 0.95, 0.5 + halfWidth * 0.28, 7.5 + c * 4.5, 1.35 + c * 0.4, 0);
    }
  }

  public update(dt: number, anchorX?: number, anchorY?: number, anchorZ?: number): void {
    this.ruptureElapsed += dt;
    this.ruptureTelegraphMat.uniforms.uTime.value = this.ruptureElapsed;

    for (let i = 0; i < this.ruptureWaves.length; i++) {
      const w = this.ruptureWaves[i];
      if (!w.active) continue;
      w.age += dt;
      if (w.age >= w.maxAge) {
        w.active = false;
        w.corridorMesh.visible = false;
        w.crestMesh.visible = false;
        continue;
      }
      const t = w.age / w.maxAge;
      w.corridorMat.uniforms.uProgress.value = t;

      // Advance vertical shockwave crest briskly down the corridor
      const travel = Math.min(1, t / 0.58);
      const easeTravel = 1 - Math.pow(1 - travel, 2.4);
      const dist = 0.6 + easeTravel * (w.range - 0.8);
      const fx = -Math.sin(w.yaw);
      const fz = -Math.cos(w.yaw);
      w.crestMesh.position.set(
        w.originX + fx * dist,
        w.originY + 0.52 + (1 - easeTravel) * 0.45,
        w.originZ + fz * dist
      );
      w.crestMat.uniforms.uProgress.value = Math.min(1, t * 1.32);
      w.crestMat.uniforms.uOpacity.value = Math.max(0, 1 - Math.pow(t, 1.6));
    }

    const updatePool = (pool: SlashSlot[]) => {
      for (let i = 0; i < pool.length; i++) {
        const s = pool[i];
        if (!s.active) continue;
        s.age += dt;
        if (s.age >= s.maxAge) {
          s.active = false;
          s.mesh.visible = false;
          continue;
        }
        const t = s.age / s.maxAge;
        s.mat.uniforms.uProgress.value = t;
        this.applySlashTransform(
          s,
          anchorX ?? s.spawnX,
          anchorY ?? s.spawnY,
          anchorZ ?? s.spawnZ,
          t
        );
      }
    };

    updatePool(this.graphicPool);
    updatePool(this.additivePool);

    // Update pooled angular energy shards in-place (zero allocations)
    let shardDirty = false;
    for (let i = 0; i < SHARD_POOL_SIZE; i++) {
      const sh = this.shards[i];
      if (!sh.active) continue;
      shardDirty = true;
      sh.age += dt;
      if (sh.age >= sh.maxAge) {
        sh.active = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0.0001);
        this.dummy.updateMatrix();
        this.shardsMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      const damp = Math.exp(-sh.drag * dt);
      sh.vx *= damp;
      sh.vy *= damp;
      sh.vz *= damp;
      sh.px += sh.vx * dt;
      sh.py += sh.vy * dt;
      sh.pz += sh.vz * dt;

      const t = sh.age / sh.maxAge;
      // Snappy scale pop then crisp vanish (no slow lingering specks)
      const lifeEnv = t < 0.18 ? t / 0.18 : Math.pow(1 - (t - 0.18) / 0.82, 1.35);
      const sc = Math.max(0.001, sh.scale * lifeEnv);

      this.dummy.position.set(sh.px, sh.py, sh.pz);
      this.velDir.set(sh.vx, sh.vy, sh.vz);
      if (this.velDir.lengthSq() > 0.0004) {
        this.velDir.normalize();
        this.quatScratch.setFromUnitVectors(this.fwdVec, this.velDir);
        this.dummy.quaternion.copy(this.quatScratch);
      } else {
        this.dummy.rotation.set(sh.age * sh.spin, sh.age * 4.0, 0);
      }
      this.dummy.rotateZ(sh.age * sh.spin);
      this.dummy.scale.set(sc * 0.9, sc * 0.9, sc * 1.45);
      this.dummy.updateMatrix();
      this.shardsMesh.setMatrixAt(i, this.dummy.matrix);
    }

    if (shardDirty) {
      this.shardsMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public getActiveCounts(): { graphicSlashes: number; additiveStreaks: number; shards: number } {
    let graphicSlashes = 0;
    let additiveStreaks = 0;
    let shards = 0;
    for (const s of this.graphicPool) if (s.active) graphicSlashes++;
    for (const s of this.additivePool) if (s.active) additiveStreaks++;
    for (const sh of this.shards) if (sh.active) shards++;
    return { graphicSlashes, additiveStreaks, shards };
  }

  public dispose(): void {
    for (const s of this.graphicPool) {
      this.scene.remove(s.mesh);
      s.mat.dispose();
    }
    this.graphicPool.length = 0;

    for (const s of this.additivePool) {
      this.scene.remove(s.mesh);
      s.mat.dispose();
    }
    this.additivePool.length = 0;

    this.scene.remove(this.shardsMesh);
    this.shardsMesh.dispose();
    this.shardGeo.dispose();
    this.shardsMat.dispose();

    this.quickSlashGeo.dispose();
    this.crossSlashGeo.dispose();
    this.finisherSlashGeo.dispose();
    this.streakArcGeo.dispose();

    this.scene.remove(this.ruptureTelegraphMesh);
    this.ruptureTelegraphMat.dispose();
    for (const w of this.ruptureWaves) {
      this.scene.remove(w.corridorMesh);
      this.scene.remove(w.crestMesh);
      w.corridorMat.dispose();
      w.crestMat.dispose();
    }
    this.ruptureWaves.length = 0;
    this.ruptureCorridorGeo.dispose();
    this.ruptureCrestGeo.dispose();
  }
}
