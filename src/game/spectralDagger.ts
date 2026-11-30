import * as THREE from 'three';
import { loadCachedGlb } from './glbAssetLoader';

export interface SpectralDaggerSpec {
  readonly totalLength: number;
  readonly bladeLength: number;
  readonly maxBladeHalfWidth: number;
  readonly emitterZ: number;
  readonly tipZ: number;
  readonly particlesPerDagger: number;
  readonly palmOffsetRight: readonly [number, number, number];
  readonly palmOffsetLeft: readonly [number, number, number];
}

export const SPECTRAL_DAGGER_SPEC: SpectralDaggerSpec = {
  totalLength: 0.785,
  bladeLength: 0.525,
  maxBladeHalfWidth: 0.062,
  emitterZ: 0.11,
  tipZ: 0.635,
  particlesPerDagger: 7,
  // Exact UAL DEF-hand palm socket offset (preserved 1:1 from existing rig)
  palmOffsetRight: [-0.022, 0.074, 0.014],
  palmOffsetLeft: [0.022, 0.074, 0.014],
};

export interface SpectralDaggerVisual {
  group: THREE.Group;
  update: (dt: number, elapsed: number, attackIntensity: number) => void;
  dispose: () => void;
}

interface BladeProfileStation {
  z: number;
  coreHalfW: number;
  edgeHalfW: number;
  spineHalfT: number;
  edgeHalfT: number;
}

/**
 * Angular supernatural blade profile inspired by the approved SHADOWSTEP concept sheet:
 * flared angular guard shoulders, recessed tech-crystal notch, wide graphic cutting cheek,
 * and long crisp spear-tanto taper to a sharp point.
 * Local space: +Z = blade tip, ±Y = cutting edges, ±X = blade thickness.
 */
const BLADE_STATIONS: readonly BladeProfileStation[] = [
  { z: 0.112, coreHalfW: 0.022, edgeHalfW: 0.026, spineHalfT: 0.015, edgeHalfT: 0.005 },
  { z: 0.168, coreHalfW: 0.052, edgeHalfW: 0.061, spineHalfT: 0.015, edgeHalfT: 0.004 },
  { z: 0.205, coreHalfW: 0.036, edgeHalfW: 0.043, spineHalfT: 0.013, edgeHalfT: 0.0038 },
  { z: 0.258, coreHalfW: 0.051, edgeHalfW: 0.060, spineHalfT: 0.014, edgeHalfT: 0.0038 },
  { z: 0.375, coreHalfW: 0.042, edgeHalfW: 0.050, spineHalfT: 0.012, edgeHalfT: 0.0032 },
  { z: 0.505, coreHalfW: 0.027, edgeHalfW: 0.034, spineHalfT: 0.009, edgeHalfT: 0.0025 },
  { z: 0.595, coreHalfW: 0.009, edgeHalfW: 0.014, spineHalfT: 0.005, edgeHalfT: 0.0018 },
  { z: 0.622, coreHalfW: 0.0, edgeHalfW: 0.004, spineHalfT: 0.0015, edgeHalfT: 0.001 },
];

const BLADE_TIP_Z = 0.635;

/**
 * Builds the faceted 3D diamond-cross-section supernatural blade core BufferGeometry.
 * UV.x = normalized blade length [0..1] from emitter to tip.
 * UV.y = normalized distance from central spine [0..1] toward cutting edges.
 */
export function createSpectralBladeCoreGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const zMin = BLADE_STATIONS[0].z;
  const zMax = BLADE_STATIONS[BLADE_STATIONS.length - 1].z;
  const zSpan = Math.max(0.001, zMax - zMin);

  // Each station emits a 4-vertex diamond ring: [+X spine, +Y edge, -X spine, -Y edge]
  for (let i = 0; i < BLADE_STATIONS.length; i++) {
    const s = BLADE_STATIONS[i];
    const u = (s.z - zMin) / zSpan;

    // 0: +X ridge
    positions.push(s.spineHalfT, 0, s.z);
    uvs.push(u, 0.0);

    // 1: +Y upper bevel
    positions.push(0, s.coreHalfW, s.z);
    uvs.push(u, 1.0);

    // 2: -X ridge
    positions.push(-s.spineHalfT, 0, s.z);
    uvs.push(u, 0.0);

    // 3: -Y lower bevel
    positions.push(0, -s.coreHalfW, s.z);
    uvs.push(u, 1.0);
  }

  for (let i = 0; i < BLADE_STATIONS.length - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let side = 0; side < 4; side++) {
      const next = (side + 1) % 4;
      const a0 = a + side;
      const a1 = a + next;
      const b0 = b + side;
      const b1 = b + next;
      indices.push(a0, a1, b1, a0, b1, b0);
    }
  }

  // Cap rear root
  indices.push(0, 3, 2, 0, 2, 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the razor-sharp off-white cutting edge mantle wrapping both outer flanks
 * (+Y and -Y) and converging to the needle blade tip at +Z.
 * UV.x = normalized blade progress [0..1], UV.y = [0 inner seam .. 1 razor cutting edge].
 */
export function createSpectralBladeEdgeGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const zMin = BLADE_STATIONS[0].z;
  const zSpan = Math.max(0.001, BLADE_TIP_Z - zMin);

  const addFlankRibbon = (signY: 1 | -1) => {
    const baseVertex = positions.length / 3;
    for (let i = 0; i < BLADE_STATIONS.length; i++) {
      const s = BLADE_STATIONS[i];
      const u = (s.z - zMin) / zSpan;
      const innerY = signY * Math.max(0.001, s.coreHalfW * 0.88);
      const outerY = signY * s.edgeHalfW;

      // 0: +X inner join
      positions.push(s.edgeHalfT, innerY, s.z);
      uvs.push(u, 0.0);

      // 1: razor outer edge
      positions.push(0, outerY, s.z);
      uvs.push(u, 1.0);

      // 2: -X inner join
      positions.push(-s.edgeHalfT, innerY, s.z);
      uvs.push(u, 0.0);
    }

    // Needle tip apex
    const tipIdx = positions.length / 3;
    positions.push(0, 0, BLADE_TIP_Z);
    uvs.push(1.0, 1.0);

    for (let i = 0; i < BLADE_STATIONS.length - 1; i++) {
      const a = baseVertex + i * 3;
      const b = baseVertex + (i + 1) * 3;
      if (signY === 1) {
        indices.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
        indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
      } else {
        indices.push(a + 0, b + 1, a + 1, a + 0, b + 0, b + 1);
        indices.push(a + 1, b + 2, a + 2, a + 1, b + 1, b + 2);
      }
    }

    const last = baseVertex + (BLADE_STATIONS.length - 1) * 3;
    if (signY === 1) {
      indices.push(last + 0, last + 1, tipIdx);
      indices.push(last + 1, last + 2, tipIdx);
    } else {
      indices.push(last + 0, tipIdx, last + 1);
      indices.push(last + 1, tipIdx, last + 2);
    }
  };

  addFlankRibbon(1);
  addFlankRibbon(-1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSpectralCoreMaterial(
  timeUniform: { value: number },
  attackUniform: { value: number }
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uAttack: attackUniform,
      uDeepColor: { value: new THREE.Color(0x0b4b5c) },
      uCoreColor: { value: new THREE.Color(0x2fdde9) },
      uHotColor: { value: new THREE.Color(0xcffcff) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAttack;
      uniform vec3 uDeepColor;
      uniform vec3 uCoreColor;
      uniform vec3 uHotColor;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      // Crisp angular fracture ridge pattern (deterministic, no texture dependency)
      float angularCrack(vec2 p, float slope, float freq, float phase) {
        float w = p.x * freq + p.y * slope + phase;
        float zig = abs(fract(w) - 0.5) * 2.0;
        float kink = sin(p.x * 19.0 + phase * 2.1) * 0.14;
        return 1.0 - smoothstep(0.0, 0.11, abs(zig - 0.45 + kink));
      }

      void main() {
        float u = vUv.x;
        float v = vUv.y;

        // Faceted depth gradient: rich darker cyan spine -> bright spectral cyan bevels
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.8);
        vec3 baseCol = mix(uDeepColor, uCoreColor, smoothstep(0.08, 0.85, v) * 0.82 + 0.18);

        // Emitter energy surge near the guard and intensifying toward blade point
        float tipBoost = smoothstep(0.55, 1.0, u) * 0.42;
        float emitterPulse = exp(-u * 5.5) * (0.28 + 0.12 * sin(uTime * 4.5));
        baseCol = mix(baseCol, uHotColor, clamp(tipBoost + emitterPulse + fresnel * 0.28, 0.0, 0.72));

        // Subtle internal energy fractures running crisply along the blade core
        float drift = uTime * 0.45;
        float crackA = angularCrack(vec2(u, v), 1.85, 4.2, -drift);
        float crackB = angularCrack(vec2(u + 0.17, 1.0 - v), -2.15, 5.6, drift * 0.75 + 1.3);
        float crackMask = clamp(crackA * 0.85 + crackB * 0.65, 0.0, 1.0);
        // Dark crisp hairline fault adjacent to bright fracture vein for graphic ZZZ contrast
        float darkFault = angularCrack(vec2(u + 0.028, v + 0.02), 1.85, 4.2, -drift);
        baseCol = mix(baseCol, uDeepColor * 0.48, darkFault * 0.45 * (1.0 - crackMask));

        float fractureGlow = crackMask * (0.52 + 0.18 * sin(uTime * 6.0 + u * 12.0) + uAttack * 0.45);
        vec3 col = mix(baseCol, uHotColor, clamp(fractureGlow, 0.0, 0.92));

        // Subtle bright rim along outer core edge + restrained attack flash
        col += uCoreColor * (0.14 + uAttack * 0.34);
        col = mix(col, uHotColor, smoothstep(0.84, 1.0, v) * 0.48);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.FrontSide,
    toneMapped: true,
  });
}

function createSpectralEdgeMaterial(attackUniform: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uAttack: attackUniform,
      uInnerCyan: { value: new THREE.Color(0x52e6f2) },
      uEdgeWhite: { value: new THREE.Color(0xf6feff) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uAttack;
      uniform vec3 uInnerCyan;
      uniform vec3 uEdgeWhite;
      varying vec2 vUv;

      void main() {
        // Razor-crisp off-white cutting edge fading cleanly into spectral cyan at the bevel seam
        float edgeBand = smoothstep(0.18, 0.72, vUv.y);
        vec3 col = mix(uInnerCyan, uEdgeWhite, edgeBand);
        col *= (1.05 + uAttack * 0.35);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
}

interface BladeParticleSeed {
  phase: number;
  speed: number;
  sideSign: number;
  radialOffset: number;
  xOffset: number;
  baseScale: number;
  isWhite: boolean;
}

const _pDummy = new THREE.Object3D();
const _pColor = new THREE.Color();

const DAGGER_GLB_PRINCIPAL_ANGLE_RAD = (45.23 * Math.PI) / 180;
const DAGGER_GLB_SCALE = 0.58;
const DAGGER_GLB_GRIP_RAW = new THREE.Vector3(
  0.1673 + 0.22 * Math.cos(DAGGER_GLB_PRINCIPAL_ANGLE_RAD),
  0.6338 + 0.22 * Math.sin(DAGGER_GLB_PRINCIPAL_ANGLE_RAD),
  -0.0025
);

/**
 * Pure alignment helper for `public/models/spectral_dagger.glb`:
 * Centers the cylindrical grip at (0, 0, 0), rotates the diagonal +45.23 deg mesh so
 * blade tip points along +Z, pommel along -Z, broad blade edges along +-Y, and thickness
 * along +-X, and scales total length to ~0.79m matching SPECTRAL_DAGGER_SPEC.
 */
export function alignSpectralDaggerGlb(
  clonedScene: THREE.Object3D,
  castShadow: boolean
): { pivot: THREE.Group; materials: THREE.MeshStandardMaterial[] } {
  const cosT = Math.cos(DAGGER_GLB_PRINCIPAL_ANGLE_RAD);
  const sinT = Math.sin(DAGGER_GLB_PRINCIPAL_ANGLE_RAD);
  const srcTip = new THREE.Vector3(-cosT, -sinT, 0).normalize();
  const srcWidth = new THREE.Vector3(-sinT, cosT, 0).normalize();
  const srcThick = new THREE.Vector3().crossVectors(srcWidth, srcTip).normalize();

  const rotMat = new THREE.Matrix4().makeBasis(srcThick, srcWidth, srcTip).transpose();
  const pivot = new THREE.Group();
  pivot.name = 'SpectralDaggerGlbPivot';
  pivot.scale.setScalar(DAGGER_GLB_SCALE);
  pivot.quaternion.setFromRotationMatrix(rotMat);

  clonedScene.position.copy(DAGGER_GLB_GRIP_RAW).negate();

  const materials: THREE.MeshStandardMaterial[] = [];
  clonedScene.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    mesh.userData.sharedGlb = true;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    const rawList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const clonedList = rawList.map((rawMat) => {
      if (!rawMat) return rawMat;
      const mat = rawMat.clone();
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.envMapIntensity = 0.85;
        mat.needsUpdate = true;
        materials.push(mat);
      }
      return mat;
    });
    mesh.material = Array.isArray(mesh.material) ? clonedList : clonedList[0];
  });

  pivot.add(clonedScene);
  return { pivot, materials };
}

/**
 * Builds one redesigned Spectral Dagger mounted in exact DEF-hand local space:
 * - Uses the custom 3D `models/spectral_dagger.glb` model aligned to the closed palm grip
 *   (synchronously when `customGlbScene` is passed, or loaded asynchronously in browser)
 * - Falls back seamlessly to the multi-part procedural dagger mesh if GLB is unavailable
 * - Retains 7 restrained angular crystal micro-particles drifting tightly along the blade (InstancedMesh, zero GC)
 */
export function buildSpectralDaggerVisual(
  side: 'left' | 'right',
  castShadow: boolean,
  customGlbScene?: THREE.Object3D | null
): SpectralDaggerVisual {
  const disposables: Array<{ dispose: () => void }> = [];
  const wrapper = new THREE.Group();
  wrapper.name = side === 'right' ? 'SpectralDaggerRight' : 'SpectralDaggerLeft';

  // Preserve exact verified DEF-hand palm socket position & slight natural wrist cant
  const offset =
    side === 'right' ? SPECTRAL_DAGGER_SPEC.palmOffsetRight : SPECTRAL_DAGGER_SPEC.palmOffsetLeft;
  wrapper.position.set(offset[0], offset[1], offset[2]);

  const daggerBody = new THREE.Group();
  daggerBody.rotation.z = side === 'right' ? -0.1 : 0.1;
  wrapper.add(daggerBody);

  const proceduralGroup = new THREE.Group();
  proceduralGroup.name = 'SpectralDaggerProceduralFallback';
  daggerBody.add(proceduralGroup);

  const glbMaterials: THREE.MeshStandardMaterial[] = [];
  let disposed = false;

  const attachCustomGlb = (sourceScene: THREE.Object3D) => {
    if (disposed) return;
    const cloned = sourceScene.clone(true);
    const { pivot, materials } = alignSpectralDaggerGlb(cloned, castShadow);
    for (const m of materials) {
      glbMaterials.push(m);
      disposables.push(m);
    }
    proceduralGroup.visible = false;
    daggerBody.add(pivot);
  };

  if (customGlbScene) {
    attachCustomGlb(customGlbScene);
  } else if (typeof window !== 'undefined') {
    loadCachedGlb('models/spectral_dagger.glb')
      .then((gltf) => {
        if (!disposed) {
          attachCustomGlb(gltf.scene);
        }
      })
      .catch((err) => {
        console.warn('Custom spectral_dagger.glb unavailable, keeping procedural dagger:', err);
      });
  }

  // Shared mutable uniforms (zero per-frame allocations)
  const timeUniform = { value: side === 'right' ? 0 : 1.9 };
  const attackUniform = { value: 0 };

  // === 1. PHYSICAL METALLIC HANDLE & MECHANICAL GUARD MATERIALS ===
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x181d26,
    roughness: 0.42,
    metalness: 0.78,
  });
  const gripRubberMat = new THREE.MeshStandardMaterial({
    color: 0x101319,
    roughness: 0.84,
    metalness: 0.16,
  });
  const machinedAccentMat = new THREE.MeshStandardMaterial({
    color: 0x5c697a,
    roughness: 0.24,
    metalness: 0.9,
  });
  const emitterNodeMat = new THREE.MeshBasicMaterial({
    color: 0x7ef5ff,
  });
  const bladeCoreMat = createSpectralCoreMaterial(timeUniform, attackUniform);
  const bladeEdgeMat = createSpectralEdgeMaterial(attackUniform);
  disposables.push(
    darkMetalMat,
    gripRubberMat,
    machinedAccentMat,
    emitterNodeMat,
    bladeCoreMat,
    bladeEdgeMat
  );

  // === 2. HANDLE, GRIP RINGS & ANGULAR POMMEL (-Z = butt, 0 = palm center) ===
  const gripGeo = new THREE.CylinderGeometry(0.017, 0.019, 0.20, 8);
  gripGeo.rotateX(Math.PI / 2);
  disposables.push(gripGeo);
  const gripMesh = new THREE.Mesh(gripGeo, gripRubberMat);
  gripMesh.position.z = -0.02;
  gripMesh.castShadow = castShadow;
  proceduralGroup.add(gripMesh);

  // Machined metallic grip bands for tactical mechanical detail
  const bandGeo = new THREE.CylinderGeometry(0.0205, 0.0205, 0.014, 8);
  bandGeo.rotateX(Math.PI / 2);
  disposables.push(bandGeo);
  for (const bz of [-0.082, -0.036, 0.01, 0.052]) {
    const band = new THREE.Mesh(bandGeo, darkMetalMat);
    band.position.z = bz;
    proceduralGroup.add(band);
  }

  // Faceted angular pommel cap + subtle cyan power core pin
  const pommelGeo = new THREE.CylinderGeometry(0.024, 0.016, 0.038, 6);
  pommelGeo.rotateX(Math.PI / 2);
  const pommelPinGeo = new THREE.OctahedronGeometry(0.011, 0);
  disposables.push(pommelGeo, pommelPinGeo);
  const pommel = new THREE.Mesh(pommelGeo, darkMetalMat);
  pommel.position.z = -0.128;
  proceduralGroup.add(pommel);

  const pommelPin = new THREE.Mesh(pommelPinGeo, emitterNodeMat);
  pommelPin.scale.set(0.85, 0.85, 1.3);
  pommelPin.position.z = -0.148;
  proceduralGroup.add(pommelPin);

  // === 3. MECHANICAL CROSSGUARD & EMITTER HOUSING ===
  const housingGeo = new THREE.BoxGeometry(0.044, 0.072, 0.052);
  const guardWingGeo = new THREE.BoxGeometry(0.024, 0.072, 0.026);
  const guardTrimGeo = new THREE.BoxGeometry(0.028, 0.052, 0.012);
  const prongGeo = new THREE.BoxGeometry(0.014, 0.024, 0.125);
  const ventGeo = new THREE.BoxGeometry(0.047, 0.012, 0.026);
  disposables.push(housingGeo, guardWingGeo, guardTrimGeo, prongGeo, ventGeo);

  const housing = new THREE.Mesh(housingGeo, darkMetalMat);
  housing.position.set(0, 0, 0.095);
  housing.castShadow = castShadow;
  proceduralGroup.add(housing);

  // Subtle glowing cyan emitter vents along the sides of the guard housing
  const emitterVent = new THREE.Mesh(ventGeo, emitterNodeMat);
  emitterVent.position.set(0, 0, 0.104);
  proceduralGroup.add(emitterVent);

  // Swept angular upper & lower crossguard wings with brushed titanium bevel plates
  for (const sgn of [-1, 1]) {
    const wing = new THREE.Mesh(guardWingGeo, darkMetalMat);
    wing.position.set(0, sgn * 0.056, 0.108);
    wing.rotation.x = sgn * -0.42;
    wing.castShadow = castShadow;
    proceduralGroup.add(wing);

    const trim = new THREE.Mesh(guardTrimGeo, machinedAccentMat);
    trim.position.set(0, sgn * 0.054, 0.116);
    trim.rotation.x = sgn * -0.42;
    proceduralGroup.add(trim);
  }

  // Twin dark-metal spine clamp prongs gripping the supernatural energy blade root
  for (const sx of [-1, 1]) {
    const prong = new THREE.Mesh(prongGeo, darkMetalMat);
    prong.position.set(sx * 0.016, 0, 0.162);
    proceduralGroup.add(prong);
  }

  // Machined metallic spine bridge rivet
  const bridgeGeo = new THREE.BoxGeometry(0.042, 0.016, 0.028);
  disposables.push(bridgeGeo);
  const bridge = new THREE.Mesh(bridgeGeo, machinedAccentMat);
  bridge.position.set(0, 0, 0.132);
  proceduralGroup.add(bridge);

  // === 4. ANGULAR SUPERNATURAL BLADE CORE + RAZOR OFF-WHITE CUTTING EDGES ===
  const bladeCoreGeo = createSpectralBladeCoreGeometry();
  const bladeEdgeGeo = createSpectralBladeEdgeGeometry();
  disposables.push(bladeCoreGeo, bladeEdgeGeo);

  const bladeCoreMesh = new THREE.Mesh(bladeCoreGeo, bladeCoreMat);
  bladeCoreMesh.castShadow = false;
  proceduralGroup.add(bladeCoreMesh);

  const bladeEdgeMesh = new THREE.Mesh(bladeEdgeGeo, bladeEdgeMat);
  bladeEdgeMesh.castShadow = false;
  proceduralGroup.add(bladeEdgeMesh);

  // === 5. RESTRAINED BLADE ENERGY PARTICLES (7 POOLED ANGULAR SHARDS PER DAGGER) ===
  const particleCount = SPECTRAL_DAGGER_SPEC.particlesPerDagger;
  const shardGeo = new THREE.OctahedronGeometry(0.012, 0);
  const shardMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(shardGeo, shardMat);

  const particlesMesh = new THREE.InstancedMesh(shardGeo, shardMat, particleCount);
  particlesMesh.frustumCulled = false;
  particlesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const seeds: BladeParticleSeed[] = [];
  const sideOffset = side === 'right' ? 0.0 : 0.47;
  for (let i = 0; i < particleCount; i++) {
    const isWhite = i % 3 === 0;
    seeds.push({
      phase: (i / particleCount + sideOffset) % 1,
      speed: 0.42 + (i % 3) * 0.14,
      sideSign: i % 2 === 0 ? 1 : -1,
      radialOffset: 0.024 + (i % 3) * 0.016,
      xOffset: ((i % 5) - 2) * 0.008,
      baseScale: isWhite ? 0.82 : 0.96,
      isWhite,
    });
    _pColor.setHex(isWhite ? 0xf2feff : 0x45e4f0);
    particlesMesh.setColorAt(i, _pColor);
  }
  if (particlesMesh.instanceColor) particlesMesh.instanceColor.needsUpdate = true;
  daggerBody.add(particlesMesh);

  let smoothAttack = 0;

  const update = (dt: number, elapsed: number, attackIntensity: number) => {
    const damp = dt > 0 ? 1 - Math.exp(-18 * dt) : 1;
    smoothAttack += (attackIntensity - smoothAttack) * damp;
    timeUniform.value = elapsed + (side === 'right' ? 0 : 1.7);
    attackUniform.value = smoothAttack;

    // Subtle spectral cyan energy gleam on the custom 3D dagger during slash combos
    for (let i = 0; i < glbMaterials.length; i++) {
      const m = glbMaterials[i];
      m.emissive.setRGB(0.02 * smoothAttack, 0.18 * smoothAttack, 0.24 * smoothAttack);
    }

    // Update 7 restrained angular crystal motes drifting tightly along the blade length (zero GC)
    const speedBoost = 1 + smoothAttack * 0.9;
    for (let i = 0; i < particleCount; i++) {
      const s = seeds[i];
      const t = (s.phase + elapsed * s.speed * speedBoost) % 1;
      const z = 0.15 + t * 0.47;
      // Taper lateral drift tightly to follow blade contour toward tip
      const bladeContour = (1 - t * 0.72) * 0.044;
      const flutter = Math.sin(elapsed * 5.2 + i * 2.3) * 0.009;
      const y = s.sideSign * (bladeContour + s.radialOffset * t) + flutter;
      const x = s.xOffset + Math.cos(elapsed * 4.1 + i * 1.7) * 0.008;

      // Crisp fade-in near emitter, quick vanish past blade tip
      const env = Math.sin(t * Math.PI);
      const sc = Math.max(0.001, s.baseScale * env * (0.85 + smoothAttack * 0.35));

      _pDummy.position.set(x, y, z);
      _pDummy.rotation.set(elapsed * 2.2 + i, elapsed * 3.1 + i, t * Math.PI);
      _pDummy.scale.set(sc * 0.65, sc * 0.65, sc * 1.75);
      _pDummy.updateMatrix();
      particlesMesh.setMatrixAt(i, _pDummy.matrix);
    }
    particlesMesh.instanceMatrix.needsUpdate = true;
  };

  // Initialize particle matrices immediately so frame 0 is clean
  update(0, 0, 0);

  const dispose = () => {
    disposed = true;
    for (const d of disposables) {
      d.dispose();
    }
    disposables.length = 0;
    glbMaterials.length = 0;
  };

  return { group: wrapper, update, dispose };
}
