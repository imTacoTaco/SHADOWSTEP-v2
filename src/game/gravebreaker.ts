import * as THREE from 'three';

export interface GravebreakerSpec {
  readonly totalLength: number;
  readonly bladeLength: number;
  readonly maxBladeHalfWidth: number;
  readonly guardZ: number;
  readonly tipZ: number;
  readonly particleCount: number;
  readonly palmOffsetRight: readonly [number, number, number];
}

export const GRAVEBREAKER_SPEC: GravebreakerSpec = {
  totalLength: 1.78,
  bladeLength: 1.28,
  maxBladeHalfWidth: 0.132,
  guardZ: 0.11,
  tipZ: 1.4,
  particleCount: 12,
  palmOffsetRight: [-0.026, 0.082, 0.02],
};

export interface GravebreakerVisual {
  group: THREE.Group;
  update: (dt: number, elapsed: number, attackIntensity: number, chargeRatio?: number) => void;
  dispose: () => void;
}

interface GreatswordStation {
  z: number;
  coreHalfW: number;
  edgeHalfW: number;
  spineHalfT: number;
  edgeHalfT: number;
}

/**
 * Heavy fractured obsidian greatsword profile:
 * Broad architectural ricasso, notched anomaly-break mid-waist, wide cleaving belly,
 * and brutal angular spear-chisel tip.
 * Local coordinates match SpectralDagger: +Z = blade tip, ±Y = broad width, ±X = thickness.
 */
const BLADE_STATIONS: readonly GreatswordStation[] = [
  { z: 0.125, coreHalfW: 0.068, edgeHalfW: 0.086, spineHalfT: 0.026, edgeHalfT: 0.008 },
  { z: 0.24, coreHalfW: 0.098, edgeHalfW: 0.122, spineHalfT: 0.027, edgeHalfT: 0.007 },
  { z: 0.34, coreHalfW: 0.072, edgeHalfW: 0.092, spineHalfT: 0.023, edgeHalfT: 0.0065 },
  { z: 0.47, coreHalfW: 0.106, edgeHalfW: 0.132, spineHalfT: 0.025, edgeHalfT: 0.0068 },
  { z: 0.78, coreHalfW: 0.096, edgeHalfW: 0.122, spineHalfT: 0.022, edgeHalfT: 0.006 },
  { z: 1.06, coreHalfW: 0.076, edgeHalfW: 0.098, spineHalfT: 0.018, edgeHalfT: 0.005 },
  { z: 1.26, coreHalfW: 0.036, edgeHalfW: 0.052, spineHalfT: 0.012, edgeHalfT: 0.0036 },
  { z: 1.37, coreHalfW: 0.004, edgeHalfW: 0.012, spineHalfT: 0.004, edgeHalfT: 0.0018 },
];

const BLADE_TIP_Z = 1.4;

function createGreatswordCoreGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const zMin = BLADE_STATIONS[0].z;
  const zMax = BLADE_STATIONS[BLADE_STATIONS.length - 1].z;
  const zSpan = Math.max(0.001, zMax - zMin);

  for (let i = 0; i < BLADE_STATIONS.length; i++) {
    const s = BLADE_STATIONS[i];
    const u = (s.z - zMin) / zSpan;

    positions.push(s.spineHalfT, 0, s.z);
    uvs.push(u, 0.0);

    positions.push(0, s.coreHalfW, s.z);
    uvs.push(u, 1.0);

    positions.push(-s.spineHalfT, 0, s.z);
    uvs.push(u, 0.0);

    positions.push(0, -s.coreHalfW, s.z);
    uvs.push(u, 1.0);
  }

  for (let i = 0; i < BLADE_STATIONS.length - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let side = 0; side < 4; side++) {
      const next = (side + 1) % 4;
      indices.push(a + side, a + next, b + next, a + side, b + next, b + side);
    }
  }
  indices.push(0, 3, 2, 0, 2, 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createGreatswordBevelGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const zMin = BLADE_STATIONS[0].z;
  const zSpan = Math.max(0.001, BLADE_TIP_Z - zMin);

  const addFlank = (signY: 1 | -1) => {
    const base = positions.length / 3;
    for (let i = 0; i < BLADE_STATIONS.length; i++) {
      const s = BLADE_STATIONS[i];
      const u = (s.z - zMin) / zSpan;
      const innerY = signY * Math.max(0.002, s.coreHalfW * 0.84);
      const outerY = signY * s.edgeHalfW;

      positions.push(s.edgeHalfT, innerY, s.z);
      uvs.push(u, 0.0);

      positions.push(0, outerY, s.z);
      uvs.push(u, 1.0);

      positions.push(-s.edgeHalfT, innerY, s.z);
      uvs.push(u, 0.0);
    }

    const tipIdx = positions.length / 3;
    positions.push(0, 0, BLADE_TIP_Z);
    uvs.push(1.0, 1.0);

    for (let i = 0; i < BLADE_STATIONS.length - 1; i++) {
      const a = base + i * 3;
      const b = base + (i + 1) * 3;
      if (signY === 1) {
        indices.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
        indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
      } else {
        indices.push(a + 1, a + 0, b + 0, a + 1, b + 0, b + 1);
        indices.push(a + 2, a + 1, b + 1, a + 2, b + 1, b + 2);
      }
    }

    const last = base + (BLADE_STATIONS.length - 1) * 3;
    if (signY === 1) {
      indices.push(last + 0, last + 1, tipIdx);
      indices.push(last + 1, last + 2, tipIdx);
    } else {
      indices.push(last + 1, last + 0, tipIdx);
      indices.push(last + 2, last + 1, tipIdx);
    }
  };

  addFlank(1);
  addFlank(-1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createGreatswordObsidianShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uCharge: { value: 0 },
      uObsidianColor: { value: new THREE.Color(0x0b0f17) },
      uSteelTint: { value: new THREE.Color(0x1f2b3a) },
      uCyanColor: { value: new THREE.Color(0x38e8f2) },
      uHotColor: { value: new THREE.Color(0xdcfdff) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uCharge;
      uniform vec3 uObsidianColor;
      uniform vec3 uSteelTint;
      uniform vec3 uCyanColor;
      uniform vec3 uHotColor;

      varying vec2 vUv;
      varying vec3 vNormalView;

      void main() {
        float u = vUv.x;
        float v = vUv.y;

        // Faceted obsidian base with cold steel sheen on angled planes
        float facet = clamp(abs(vNormalView.x) * 0.55 + max(0.0, vNormalView.y) * 0.45, 0.0, 1.0);
        vec3 baseCol = mix(uObsidianColor, uSteelTint, facet * 0.65);

        // Central fuller anomaly conduit running down the spine (v near 0)
        float spineChannel = 1.0 - smoothstep(0.08, 0.34, v);
        // Angular diagonal fracture seams across the obsidian blade
        float diag1 = abs(fract(u * 5.2 - v * 1.45) - 0.5) * 2.0;
        float diag2 = abs(fract(u * 3.1 + v * 1.1 + 0.35) - 0.5) * 2.0;
        float crackA = 1.0 - smoothstep(0.0, 0.085, diag1);
        float crackB = (1.0 - smoothstep(0.0, 0.065, diag2)) * smoothstep(0.18, 0.82, u);
        float cracks = clamp(crackA * 0.72 + crackB * 0.55, 0.0, 1.0) * smoothstep(0.06, 0.88, 1.0 - v * 0.55);

        // Energy surge traveling from crossguard to tip when charging Rupture or swinging
        float surgeWave = 0.55 + 0.45 * sin(u * 12.0 - uTime * (2.6 + uCharge * 8.5));
        float energyBoost = 0.42 + uIntensity * 0.75 + uCharge * 1.35;

        // Charge fill progresses up the blade length
        float chargeFill = uCharge > 0.01 ? (1.0 - smoothstep(uCharge - 0.08, uCharge + 0.06, u)) * uCharge : 0.0;

        float glowMask = clamp(spineChannel * (0.48 + surgeWave * 0.35) + cracks * 0.85 + chargeFill * 0.65, 0.0, 1.4);
        vec3 energyCol = mix(uCyanColor, uHotColor, clamp(uCharge * 0.65 + uIntensity * 0.35 + spineChannel * 0.22, 0.0, 1.0));
        vec3 finalCol = baseCol + energyCol * glowMask * energyBoost * 0.85;

        // Subtle rim specular glint along bevel shoulder
        float rim = pow(1.0 - abs(vNormalView.z), 2.4);
        finalCol += uCyanColor * rim * (0.18 + uCharge * 0.45);

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

function createGreatswordEdgeShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uCharge: { value: 0 },
      uEdgeMetal: { value: new THREE.Color(0x4a5b6e) },
      uCyanEdge: { value: new THREE.Color(0x38e8f2) },
      uRazorWhite: { value: new THREE.Color(0xeefeff) },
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
      uniform float uIntensity;
      uniform float uCharge;
      uniform vec3 uEdgeMetal;
      uniform vec3 uCyanEdge;
      uniform vec3 uRazorWhite;

      varying vec2 vUv;

      void main() {
        float u = vUv.x;
        float v = vUv.y;
        float pulse = 0.72 + 0.28 * sin(u * 10.0 - uTime * (3.0 + uCharge * 7.5));
        float razor = smoothstep(0.55, 1.0, v);
        vec3 col = mix(uEdgeMetal, uCyanEdge, razor * (0.55 + uIntensity * 0.35 + uCharge * 0.45) * pulse);
        col = mix(col, uRazorWhite, smoothstep(0.84, 1.0, v) * (0.42 + uIntensity * 0.38 + uCharge * 0.58));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

interface MoteSlot {
  mesh: THREE.Mesh;
  seed: number;
  baseZ: number;
  sideSign: number;
  speed: number;
}

/**
 * Builds the composite procedural 3D Gravebreaker heavy two-handed anomaly greatsword.
 * Zero external assets, zero per-frame allocations, complete deterministic disposal.
 */
export function buildGravebreakerVisual(castShadow = true): GravebreakerVisual {
  const group = new THREE.Group();
  group.name = 'GravebreakerGreatsword';
  group.position.set(
    GRAVEBREAKER_SPEC.palmOffsetRight[0],
    GRAVEBREAKER_SPEC.palmOffsetRight[1],
    GRAVEBREAKER_SPEC.palmOffsetRight[2]
  );

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };

  // Materials
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161b24,
      metalness: 0.84,
      roughness: 0.3,
    })
  );
  const gunmetalTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b3646,
      metalness: 0.86,
      roughness: 0.24,
    })
  );
  const gripWrapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x101319,
      metalness: 0.14,
      roughness: 0.88,
    })
  );
  const crystalCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38e8f2,
      emissive: 0x28d6e6,
      emissiveIntensity: 1.5,
      metalness: 0.15,
      roughness: 0.16,
    })
  );
  const bladeCoreMat = trackMat(createGreatswordObsidianShader());
  const bladeEdgeMat = trackMat(createGreatswordEdgeShader());

  // 1. Broad fractured obsidian blade core
  const bladeCoreMesh = new THREE.Mesh(trackGeo(createGreatswordCoreGeometry()), bladeCoreMat);
  bladeCoreMesh.castShadow = castShadow;
  group.add(bladeCoreMesh);

  // 2. Razor honed beveled cutting flanks
  const bladeEdgeMesh = new THREE.Mesh(trackGeo(createGreatswordBevelGeometry()), bladeEdgeMat);
  bladeEdgeMesh.castShadow = castShadow;
  group.add(bladeEdgeMesh);

  // 3. Recessed glowing central anomaly spine conduit bar
  const fullerBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.022, 0.86)), crystalCoreMat);
  fullerBar.position.set(0, 0, 0.62);
  group.add(fullerBar);

  // 4. Twin structural obsidian-titanium side collars bracing the ricasso
  const collarGeo = trackGeo(new THREE.BoxGeometry(0.062, 0.16, 0.14));
  const collar = new THREE.Mesh(collarGeo, darkMetalMat);
  collar.position.set(0, 0, 0.18);
  collar.castShadow = castShadow;
  group.add(collar);

  // 5. Heavy angular spiked crossguard (spanned along ±Y blade-width plane)
  const guardCore = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.068, 0.36, 0.062)),
    darkMetalMat
  );
  guardCore.position.set(0, 0, 0.1);
  guardCore.castShadow = castShadow;
  group.add(guardCore);

  // Forward-swept crossguard wing tips
  const wingGeo = trackGeo(new THREE.ConeGeometry(0.038, 0.16, 4));
  for (const sign of [1, -1]) {
    const wing = new THREE.Mesh(wingGeo, gunmetalTrimMat);
    wing.position.set(0, sign * 0.21, 0.135);
    wing.rotation.x = sign * 0.42;
    wing.rotation.z = sign === 1 ? 0 : Math.PI;
    wing.castShadow = castShadow;
    group.add(wing);
  }

  // Inset glowing anomaly crystal embedded at the heart of the crossguard
  const guardCrystal = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.044, 0)),
    crystalCoreMat
  );
  guardCrystal.scale.set(0.75, 1.1, 1.25);
  guardCrystal.position.set(0, 0, 0.105);
  group.add(guardCrystal);

  // 6. Extended two-handed wrapped hilt (z = -0.34 .. 0.07)
  const gripShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.022, 0.025, 0.41, 10)),
    gripWrapMat
  );
  gripShaft.rotation.x = Math.PI / 2;
  gripShaft.position.set(0, 0, -0.135);
  gripShaft.castShadow = castShadow;
  group.add(gripShaft);

  // Metallic grip rings marking upper & lower hand zones
  const ringGeo = trackGeo(new THREE.TorusGeometry(0.026, 0.0055, 6, 12));
  for (const rz of [0.04, -0.09, -0.22, -0.31]) {
    const ring = new THREE.Mesh(ringGeo, gunmetalTrimMat);
    ring.position.set(0, 0, rz);
    group.add(ring);
  }

  // 7. Heavy angular counterweight pommel
  const pommel = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.048, 0)),
    darkMetalMat
  );
  pommel.scale.set(0.8, 1.15, 1.35);
  pommel.position.set(0, 0, -0.365);
  pommel.castShadow = castShadow;
  group.add(pommel);

  const pommelAccent = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.024, 0.068, 0.03)),
    crystalCoreMat
  );
  pommelAccent.position.set(0, 0, -0.365);
  group.add(pommelAccent);

  // 8. Pooled drifting spectral cyan motes along the heavy blade spine
  const moteGeo = trackGeo(new THREE.OctahedronGeometry(0.015, 0));
  const moteMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7af4ff,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const motes: MoteSlot[] = [];
  for (let i = 0; i < GRAVEBREAKER_SPEC.particleCount; i++) {
    const mesh = new THREE.Mesh(moteGeo, moteMat);
    const seed = i * 1.6180339;
    const baseZ = 0.24 + (i / GRAVEBREAKER_SPEC.particleCount) * 1.08;
    const sideSign = i % 2 === 0 ? 1 : -1;
    mesh.position.set(sideSign * 0.03, 0, baseZ);
    group.add(mesh);
    motes.push({
      mesh,
      seed,
      baseZ,
      sideSign,
      speed: 0.7 + (i % 4) * 0.22,
    });
  }

  const update = (
    _dt: number,
    elapsed: number,
    attackIntensity: number,
    chargeRatio = 0
  ): void => {
    const clampedIntensity = Math.max(0, Math.min(1, attackIntensity));
    const clampedCharge = Math.max(0, Math.min(1, chargeRatio));

    bladeCoreMat.uniforms.uTime.value = elapsed;
    bladeCoreMat.uniforms.uIntensity.value = clampedIntensity;
    bladeCoreMat.uniforms.uCharge.value = clampedCharge;

    bladeEdgeMat.uniforms.uTime.value = elapsed;
    bladeEdgeMat.uniforms.uIntensity.value = clampedIntensity;
    bladeEdgeMat.uniforms.uCharge.value = clampedCharge;

    const pulse = 0.85 + 0.15 * Math.sin(elapsed * (3.2 + clampedCharge * 8.0));
    crystalCoreMat.emissiveIntensity = (1.35 + clampedIntensity * 1.15 + clampedCharge * 2.2) * pulse;
    moteMat.opacity = 0.36 + clampedIntensity * 0.34 + clampedCharge * 0.3;

    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const cycle = ((elapsed * (m.speed + clampedCharge * 1.4) + m.seed) % 1 + 1) % 1;
      const z = 0.2 + cycle * 1.16;
      const spread = 0.032 + Math.sin(cycle * Math.PI) * (0.048 + clampedCharge * 0.055);
      m.mesh.position.set(
        Math.sin(elapsed * 2.4 + m.seed) * 0.025,
        m.sideSign * spread,
        z
      );
      const sc = Math.sin(cycle * Math.PI) * (0.7 + clampedIntensity * 0.55 + clampedCharge * 0.85);
      m.mesh.scale.setScalar(Math.max(0.001, sc));
    }
  };

  const dispose = (): void => {
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    ownedGeos.length = 0;
    ownedMats.length = 0;
  };

  return { group, update, dispose };
}
