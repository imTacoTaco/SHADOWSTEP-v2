import * as THREE from 'three';

export interface CombatImpactVfxConfig {
  readonly fanBladePoolSize: number;
  readonly normalSparkCount: number;
  readonly finisherSparkCount: number;
  readonly fanImpactShardCount: number;
  readonly detonationShardCount: number;
  readonly normalFlashDuration: number;
  readonly finisherFlashDuration: number;
  readonly detonationDuration: number;
  readonly blinkResetDuration: number;
}

export const COMBAT_IMPACT_VFX_CONFIG: CombatImpactVfxConfig = {
  fanBladePoolSize: 9,
  normalSparkCount: 6,
  finisherSparkCount: 12,
  fanImpactShardCount: 7,
  detonationShardCount: 16,
  normalFlashDuration: 0.115,
  finisherFlashDuration: 0.165,
  detonationDuration: 0.24,
  blinkResetDuration: 0.28,
};

/**
 * Builds a razor-sharp angular throwing energy blade oriented along local +Y (matching engine.ts
 * `quaternion.setFromUnitVectors(upAxis, bladeDir)`), with wide faceted bevels so every Spectral Fan
 * projectile stays unmistakably crisp and readable in flight from the gameplay camera.
 */
export function createSpectralFanBladeGeometry(): THREE.BufferGeometry {
  // Asymmetric supernatural throwing dagger silhouette (sleek ~1.12m length, crisp faceted bevels)
  // UVs: u = radial distance from blade centerline (0 = core ridge, 1 = razor cutting edge), v = hilt(0) -> tip(1)
  const positions = new Float32Array([
    // 0: razor tip (+Y)
    0.0, 0.68, 0.0,
    // 1..4: upper shoulder diamond bevel
    0.135, 0.16, 0.0,
    0.0, 0.22, 0.048,
    -0.135, 0.16, 0.0,
    0.0, 0.22, -0.048,
    // 5..8: angular flared wing guard notches
    0.175, -0.15, 0.0,
    0.0, -0.10, 0.052,
    -0.175, -0.15, 0.0,
    0.0, -0.10, -0.052,
    // 9: sharp rear energy tail / tang (-Y)
    0.0, -0.44, 0.0,
  ]);

  const uvs = new Float32Array([
    0.85, 1.0,   // tip (white-hot)
    1.0, 0.62,   // right edge
    0.05, 0.64,  // front ridge
    1.0, 0.62,   // left edge
    0.05, 0.64,  // back ridge
    1.0, 0.30,   // right flare
    0.0, 0.32,   // front mid spine
    1.0, 0.30,   // left flare
    0.0, 0.32,   // back mid spine
    0.25, 0.0,   // rear tail
  ]);

  const indices = [
    // Upper tip pyramid
    0, 2, 1,
    0, 3, 2,
    0, 4, 3,
    0, 1, 4,
    // Mid faceted blade body
    1, 2, 6, 1, 6, 5,
    2, 3, 7, 2, 7, 6,
    3, 4, 8, 3, 8, 7,
    4, 1, 5, 4, 5, 8,
    // Lower tapered tang
    5, 6, 9,
    6, 7, 9,
    7, 8, 9,
    8, 5, 9,
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a crossed 3D tapered directional trail attached behind a Spectral Fan blade along local -Y
 * (y = 0 at blade body, y = -length at razor needle tail).
 */
export function createSpectralFanTrailGeometry(length = 1.25, maxHalfWidth = 0.095, segments = 10): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const addRibbon = (useZ: boolean) => {
    const base = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const u = i / segments; // 0 = blade head (y = -0.05), 1 = trailing razor point (y = -length)
      const hw = Math.max(0.002, maxHalfWidth * Math.pow(1 - u, 1.35));
      const y = -0.05 - u * length;
      if (useZ) {
        positions.push(0, y, -hw, 0, y, hw);
      } else {
        positions.push(-hw, y, 0, hw, y, 0);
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

  addRibbon(false);
  addRibbon(true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sharp asymmetric 4-point graphic impact cross star (crossed in XY & ZY so it reads crisply
 * from every camera angle without ever looking like a round glow sprite or sphere).
 */
export function createImpactCrossGeometry(longArm = 0.72, shortArm = 0.44, coreWidth = 0.095): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const addStarPlane = (rotateY: number) => {
    const cY = Math.cos(rotateY);
    const sY = Math.sin(rotateY);
    const pushV = (x: number, y: number, z: number, u: number, v: number) => {
      positions.push(x * cY + z * sY, y, -x * sY + z * cY);
      uvs.push(u, v);
    };

    const base = positions.length / 3;
    // Center hub (0)
    pushV(0, 0, 0, 0.0, 0.5);
    // 4 sharp diamond arms + 4 inner bevel corners
    const arms: Array<[number, number]> = [
      [longArm, 0.06],
      [coreWidth, coreWidth],
      [-0.04, shortArm],
      [-coreWidth, coreWidth],
      [-longArm * 0.92, -0.05],
      [-coreWidth, -coreWidth],
      [0.04, -shortArm],
      [coreWidth, -coreWidth],
    ];
    for (let i = 0; i < arms.length; i++) {
      const isTip = i % 2 === 0;
      pushV(arms[i][0], arms[i][1], 0, isTip ? 1.0 : 0.34, isTip ? 1.0 : 0.25);
    }
    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8;
      indices.push(base, base + 1 + i, base + 1 + next);
    }
  };

  addStarPlane(0);
  addStarPlane(Math.PI * 0.5);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a jagged 8-spike supernatural fracture burst star for Spectral Mark Detonation
 * (crossed XY + tilted plane so the obsidian/cyan/white spatial shatter reads dramatically in 3D).
 */
export function createDetonationStarGeometry(outerR = 1.25, innerR = 0.26): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const addBurst = (rotY: number, rotX: number) => {
    const m = new THREE.Matrix4().makeRotationY(rotY).multiply(new THREE.Matrix4().makeRotationX(rotX));
    const v = new THREE.Vector3();
    const base = positions.length / 3;

    positions.push(0, 0, 0);
    uvs.push(0, 0);

    const spikes = 8;
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i / (spikes * 2)) * Math.PI * 2;
      const isSpike = i % 2 === 0;
      const r = isSpike ? outerR * (i % 4 === 0 ? 1.08 : 0.78) : innerR * (i % 4 === 1 ? 0.85 : 1.12);
      v.set(Math.cos(ang) * r, Math.sin(ang) * r, isSpike ? 0.04 : -0.02).applyMatrix4(m);
      positions.push(v.x, v.y, v.z);
      uvs.push(isSpike ? 1.0 : 0.32, (i % 4) * 0.25);
    }

    const ringCount = spikes * 2;
    for (let i = 0; i < ringCount; i++) {
      const next = (i + 1) % ringCount;
      indices.push(base, base + 1 + i, base + 1 + next);
    }
  };

  addBurst(0, 0);
  addBurst(Math.PI * 0.42, 0.35);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a razor-tapered 3D crossed directional spark/streak needle along local +Z (0 = origin, 1 = forward tip).
 */
function createDirectionalSparkGeometry(length = 1.2, maxHalfWidth = 0.042, segments = 8): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const addPlane = (vertical: boolean) => {
    const base = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const env = Math.pow(u, 0.55) * Math.pow(1 - u, 0.48) * 2.05;
      const hw = Math.max(0.002, maxHalfWidth * Math.min(1, env));
      const z = u * length;
      if (vertical) {
        positions.push(0, -hw, z, 0, hw, z);
      } else {
        positions.push(-hw, 0, z, hw, 0, z);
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

  addPlane(false);
  addPlane(true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sharp 3-prong fan release arc in XZ pointing along local -Z for Spectral Fan hand launch.
 */
function createFanReleaseArcGeometry(innerR = 0.24, outerR = 0.88, spanRad = 1.05, segments = 12): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const angle = (u - 0.5) * spanRad;
    const taper = Math.sin(u * Math.PI);
    const rOut = innerR + (outerR - innerR) * (0.32 + Math.pow(taper, 0.6) * 0.68);
    const rIn = innerR + (outerR - innerR) * (0.20 * (1 - taper));
    const sx = Math.sin(angle);
    const cz = -Math.cos(angle);

    positions.push(sx * rIn, 0, cz * rIn);
    uvs.push(u, 0);
    positions.push(sx * rOut, 0, cz * rOut);
    uvs.push(u, 1);

    if (i < segments) {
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
 * Builds a segmented jagged 8-point angular shockwave ring in XZ for Mark Detonation & inward collapse
 * (never a smooth glowing magic circle).
 */
function createJaggedShockwaveGeometry(points = 8, innerR = 0.64, outerR = 1.0): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= points; i++) {
    const idx = i % points;
    const angle = (idx / points) * Math.PI * 2;
    const jagOut = idx % 2 === 0 ? 1.12 : 0.86;
    const jagIn = idx % 2 === 0 ? 0.92 : 1.04;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const u = i / points;

    positions.push(cosA * innerR * jagIn, 0, sinA * innerR * jagIn);
    uvs.push(u, 0);
    positions.push(cosA * outerR * jagOut, 0, sinA * outerR * jagOut);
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

function createAngularShardGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array([
    0.0, 0.0, 0.24,
    0.044, 0.018, 0.02,
    0.0, 0.038, -0.02,
    -0.044, 0.018, 0.02,
    0.0, -0.028, -0.02,
    0.0, 0.0, -0.15,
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

function createSpectralFanBladeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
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
      varying vec2 vUv;

      void main() {
        // vUv.x: 0 = deep cyan/obsidian spine, 1 = razor white cutting edge
        // vUv.y: 0 = rear tang, 1 = razor spear tip
        vec3 darkHilt = vec3(0.03, 0.14, 0.22);
        vec3 cyanCore = vec3(0.24, 0.90, 0.97);
        vec3 whiteEdge = vec3(0.97, 1.0, 1.0);

        float fracture = step(0.84, fract(vUv.y * 7.5 - uTime * 3.8 + vUv.x * 1.4));
        vec3 col = mix(darkHilt, cyanCore, smoothstep(0.06, 0.56, vUv.y));
        float edgeMask = smoothstep(0.56, 0.94, vUv.x);
        float tipHot = smoothstep(0.76, 1.0, vUv.y);
        col = mix(col, whiteEdge, clamp(edgeMask * 0.94 + tipHot * 0.9 + fracture * 0.55, 0.0, 1.0));

        gl_FragColor = vec4(col, 0.98);
      }
    `,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function createSpectralFanTrailMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        float u = vUv.x; // 0 = right behind blade, 1 = needle tip
        float v = abs(vUv.y - 0.5) * 2.0;

        vec3 deepCyan = vec3(0.04, 0.30, 0.42);
        vec3 brightCyan = vec3(0.28, 0.91, 0.97);
        vec3 whiteCore = vec3(0.97, 1.0, 1.0);

        float core = 1.0 - smoothstep(0.14, 0.44, v);
        vec3 col = mix(deepCyan, brightCyan, 1.0 - smoothstep(0.32, 0.84, v));
        col = mix(col, whiteCore, core * (1.0 - u * 0.72));

        float alpha = pow(1.0 - u, 1.25) * (1.0 - smoothstep(0.56, 0.96, v)) * 0.88;
        if (alpha < 0.03) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

function createImpactFlashMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 1 },
      uMode: { value: 0 }, // 0 = normal hit, 1 = finisher hit, 2 = detonation star fracture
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
      varying vec2 vUv;

      void main() {
        float p = clamp(uProgress, 0.0, 1.0);
        float r = vUv.x; // 0 = impact center, 1 = razor arm tip

        vec3 obsidian = vec3(0.015, 0.03, 0.065);
        vec3 deepCyan = vec3(0.05, 0.34, 0.46);
        vec3 brightCyan = vec3(0.29, 0.92, 0.98);
        vec3 whiteHot = vec3(0.98, 1.0, 1.0);

        vec3 col;
        if (uMode > 1.5) {
          // Mark Detonation: obsidian inner spatial fracture -> electric cyan mid -> razor white spikes
          col = mix(obsidian, brightCyan, smoothstep(0.18, 0.56, r));
          col = mix(col, whiteHot, smoothstep(0.54, 0.92, r) + (1.0 - smoothstep(0.0, 0.16, p)) * 0.5);
        } else if (uMode > 0.5) {
          // Finisher impact: crisp white core -> vibrant cyan -> deep cyan edge contrast
          col = mix(whiteHot, brightCyan, smoothstep(0.24, 0.68, r));
          col = mix(col, deepCyan, smoothstep(0.72, 1.0, r) * 0.55);
        } else {
          // Normal hit: razor white-hot center -> crisp cyan tips
          col = mix(whiteHot, brightCyan, smoothstep(0.32, 0.88, r));
        }

        // Fast snappy cutout fade (no lingering foggy halo)
        float alpha = (1.0 - smoothstep(0.35, 1.0, p)) * uOpacity;
        if (alpha < 0.03) discard;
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

function createDirectionalSparkMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 1 },
      uDeepColor: { value: new THREE.Color(0x062d3e) },
      uCoreColor: { value: new THREE.Color(0x45e8f5) },
      uEdgeColor: { value: new THREE.Color(0xf8ffff) },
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
      uniform vec3 uDeepColor;
      uniform vec3 uCoreColor;
      uniform vec3 uEdgeColor;
      varying vec2 vUv;

      void main() {
        float u = vUv.x;
        float v = abs(vUv.y - 0.5) * 2.0;
        float p = clamp(uProgress, 0.0, 1.0);

        float tailWipe = smoothstep(p * 0.92 - 0.12, p * 0.92 + 0.06, u);
        float whiteSpine = 1.0 - smoothstep(0.14, 0.42, v);
        vec3 col = mix(uDeepColor, uCoreColor, 1.0 - smoothstep(0.34, 0.82, v));
        col = mix(col, uEdgeColor, clamp(whiteSpine * 0.92 + smoothstep(0.68, 0.98, u) * 0.75, 0.0, 1.0));

        float edgeCut = 1.0 - smoothstep(0.58, 0.92, v);
        float life = 1.0 - smoothstep(0.52, 1.0, p);
        float alpha = tailWipe * edgeCut * life * uOpacity;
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

function createGraphicShockwaveMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 1 },
      uMode: { value: 0 }, // 0 = detonation outward shockwave, 1 = detonation inward collapse, 2 = fan release arc, 3 = blink reset confirm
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
      varying vec2 vUv;

      void main() {
        float p = clamp(uProgress, 0.0, 1.0);
        float v = vUv.y;

        vec3 obsidian = vec3(0.018, 0.04, 0.08);
        vec3 deepCyan = vec3(0.06, 0.38, 0.50);
        vec3 brightCyan = vec3(0.30, 0.92, 0.98);
        vec3 whiteHot = vec3(0.97, 1.0, 1.0);

        float segMask = 1.0;
        if (uMode < 1.5 || uMode > 2.5) {
          // Segmented angular graphic brackets (never a continuous generic circle)
          float segs = uMode > 2.5 ? 4.0 : 8.0;
          float seg = fract(vUv.x * segs);
          segMask = smoothstep(0.06, 0.16, seg) * (1.0 - smoothstep(0.74, 0.90, seg));
          if (segMask < 0.05) discard;
        } else {
          // Fan release arc: sharp 3-prong highlight notches matching the 3 thrown blades
          float prongs = smoothstep(0.18, 0.42, abs(sin(vUv.x * 3.1415926 * 3.0)));
          segMask = 0.55 + prongs * 0.45;
        }

        vec3 col;
        if (uMode < 0.5) {
          // Detonation shockwave: obsidian inner rim -> cyan body -> crisp white outer fracture edge
          col = mix(obsidian, brightCyan, smoothstep(0.16, 0.64, v));
          col = mix(col, whiteHot, smoothstep(0.68, 0.95, v));
        } else if (uMode < 1.5) {
          // Inward collapse: bright cyan -> obsidian pinch
          col = mix(whiteHot, brightCyan, smoothstep(0.15, 0.55, v));
          col = mix(col, obsidian, smoothstep(0.62, 0.95, v) * 0.72);
        } else {
          // Fan release / Blink reset confirm: deep cyan -> bright cyan -> razor white leading edge
          col = mix(deepCyan, brightCyan, smoothstep(0.12, 0.62, v));
          col = mix(col, whiteHot, smoothstep(0.68, 0.96, v));
        }

        float life = 1.0 - smoothstep(0.46, 1.0, p);
        float alpha = segMask * life * uOpacity * (1.0 - smoothstep(0.94, 1.0, v));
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

interface FanBladePoolSlot {
  inUse: boolean;
  group: THREE.Group;
  bladeMesh: THREE.Mesh;
  trailMesh: THREE.Mesh;
}

interface FlashSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
  delay: number;
  startScale: number;
  endScale: number;
  spinZ: number;
}

interface SparkStreakSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  baseScaleX: number;
  baseScaleZ: number;
}

interface ShockwaveSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
  delay: number;
  startScale: number;
  endScale: number;
  spinY: number;
  followPlayer: boolean;
  yOffset: number;
  riseSpeed: number;
}

interface ImpactShardSlot {
  active: boolean;
  age: number;
  maxAge: number;
  delay: number;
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
  gravity: number;
  scale: number;
  spin: number;
}

const FLASH_POOL_SIZE = 10;
const SPARK_STREAK_POOL_SIZE = 24;
const SHOCKWAVE_POOL_SIZE = 8;
const IMPACT_SHARD_POOL_SIZE = 72;

/**
 * 100% pre-allocated, zero-GC Stylized Urban Supernatural VFX manager for M7.5D.3:
 * - Pooled angular Spectral Fan projectiles with tapered trails + hand release effect + impact bursts
 * - Confirmed-hit melee impact flashes, directional angular sparks & energy fragments (Normal vs Finisher)
 * - Spectral Mark Detonation (inward collapse -> jagged obsidian/cyan/white fracture burst + graphic shockwave)
 * - Subtle on-protagonist confirmation pulse when lethal detonation resets Shadow Blink cooldown
 */
export class CombatImpactVfx {
  private readonly scene: THREE.Scene;

  // Shared pre-allocated geometries & projectile materials
  private readonly fanBladeGeo: THREE.BufferGeometry;
  private readonly fanTrailGeo: THREE.BufferGeometry;
  private readonly fanBladeMat: THREE.ShaderMaterial;
  private readonly fanTrailMat: THREE.ShaderMaterial;

  private readonly impactCrossGeo: THREE.BufferGeometry;
  private readonly detonationStarGeo: THREE.BufferGeometry;
  private readonly sparkStreakGeo: THREE.BufferGeometry;
  private readonly fanReleaseGeo: THREE.BufferGeometry;
  private readonly shockwaveGeo: THREE.BufferGeometry;
  private readonly shardGeo: THREE.BufferGeometry;

  // Fixed pools (zero per-frame allocations)
  private readonly fanBladePool: FanBladePoolSlot[] = [];
  private readonly flashes: FlashSlot[] = [];
  private flashCursor = 0;

  private readonly sparkStreaks: SparkStreakSlot[] = [];
  private sparkCursor = 0;

  private readonly shockwaves: ShockwaveSlot[] = [];
  private shockwaveCursor = 0;

  private readonly shardsMesh: THREE.InstancedMesh;
  private readonly shardsMat: THREE.MeshBasicMaterial;
  private readonly shards: ImpactShardSlot[] = [];
  private shardCursor = 0;

  private elapsed = 0;

  // Reusable zero-GC math scratch helpers
  private readonly dummy = new THREE.Object3D();
  private readonly colorScratch = new THREE.Color();
  private readonly dirScratch = new THREE.Vector3();
  private readonly fwdAxis = new THREE.Vector3(0, 0, 1);
  private readonly quatScratch = new THREE.Quaternion();

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    this.fanBladeGeo = createSpectralFanBladeGeometry();
    this.fanTrailGeo = createSpectralFanTrailGeometry(1.75, 0.125, 10);
    this.fanBladeMat = createSpectralFanBladeMaterial();
    this.fanTrailMat = createSpectralFanTrailMaterial();

    this.impactCrossGeo = createImpactCrossGeometry(0.76, 0.46, 0.092);
    this.detonationStarGeo = createDetonationStarGeometry(1.06, 0.24);
    this.sparkStreakGeo = createDirectionalSparkGeometry(1.22, 0.042, 8);
    this.fanReleaseGeo = createFanReleaseArcGeometry(0.24, 0.94, 1.12, 12);
    this.shockwaveGeo = createJaggedShockwaveGeometry(8, 0.62, 1.0);
    this.shardGeo = createAngularShardGeometry();

    // 1. Pre-allocate Spectral Fan projectile blade + tapered trail pool
    for (let i = 0; i < COMBAT_IMPACT_VFX_CONFIG.fanBladePoolSize; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const bladeMesh = new THREE.Mesh(this.fanBladeGeo, this.fanBladeMat);
      bladeMesh.frustumCulled = false;
      bladeMesh.renderOrder = 7;

      const trailMesh = new THREE.Mesh(this.fanTrailGeo, this.fanTrailMat);
      trailMesh.frustumCulled = false;
      trailMesh.renderOrder = 6;

      group.add(bladeMesh, trailMesh);
      this.scene.add(group);
      this.fanBladePool.push({ inUse: false, group, bladeMesh, trailMesh });
    }

    // 2. Pre-allocate impact cross / detonation fracture star pool
    for (let i = 0; i < FLASH_POOL_SIZE; i++) {
      const mat = createImpactFlashMaterial();
      const mesh = new THREE.Mesh(this.impactCrossGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 8;
      this.scene.add(mesh);
      this.flashes.push({
        active: false,
        mesh,
        mat,
        age: 0,
        maxAge: 0.12,
        delay: 0,
        startScale: 0.6,
        endScale: 1.2,
        spinZ: 0,
      });
    }

    // 3. Pre-allocate directional angular impact streak pool
    for (let i = 0; i < SPARK_STREAK_POOL_SIZE; i++) {
      const mat = createDirectionalSparkMaterial();
      const mesh = new THREE.Mesh(this.sparkStreakGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 7;
      this.scene.add(mesh);
      this.sparkStreaks.push({
        active: false,
        mesh,
        mat,
        age: 0,
        maxAge: 0.14,
        px: 0,
        py: 0,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        baseScaleX: 1,
        baseScaleZ: 1,
      });
    }

    // 4. Pre-allocate graphic shockwave / collapse / fan-release / blink-reset pool
    for (let i = 0; i < SHOCKWAVE_POOL_SIZE; i++) {
      const mat = createGraphicShockwaveMaterial();
      const mesh = new THREE.Mesh(this.shockwaveGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      this.scene.add(mesh);
      this.shockwaves.push({
        active: false,
        mesh,
        mat,
        age: 0,
        maxAge: 0.2,
        delay: 0,
        startScale: 0.4,
        endScale: 2.0,
        spinY: 0,
        followPlayer: false,
        yOffset: 0.06,
        riseSpeed: 0,
      });
    }

    // 5. Pre-allocate InstancedMesh angular shard pool (NormalBlending so obsidian-black, cyan & white all read crisply)
    this.shardsMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      toneMapped: false,
    });
    this.shardsMesh = new THREE.InstancedMesh(this.shardGeo, this.shardsMat, IMPACT_SHARD_POOL_SIZE);
    this.shardsMesh.frustumCulled = false;
    this.shardsMesh.renderOrder = 8;
    this.shardsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < IMPACT_SHARD_POOL_SIZE; i++) {
      this.shards.push({
        active: false,
        age: 0,
        maxAge: 0.18,
        delay: 0,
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
        drag: 6.5,
        gravity: -4.5,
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

  /**
   * Acquires a pooled Spectral Fan angular blade + tapered directional trail visual.
   */
  public acquireSpectralFanBlade(): THREE.Group {
    for (const slot of this.fanBladePool) {
      if (!slot.inUse) {
        slot.inUse = true;
        slot.group.visible = true;
        slot.group.scale.setScalar(1.0);
        return slot.group;
      }
    }
    // Wrap fallback if >9 blades somehow active simultaneously
    const fallback = this.fanBladePool[0];
    fallback.inUse = true;
    fallback.group.visible = true;
    fallback.group.scale.setScalar(1.0);
    return fallback.group;
  }

  /**
   * Releases a Spectral Fan blade back into the pool without detaching/allocating scene resources.
   */
  public releaseSpectralFanBlade(obj: THREE.Object3D): boolean {
    for (const slot of this.fanBladePool) {
      if (slot.group === obj) {
        slot.inUse = false;
        slot.group.visible = false;
        return true;
      }
    }
    return false;
  }

  private spawnFlash(params: {
    x: number;
    y: number;
    z: number;
    mode: 0 | 1 | 2;
    useDetonationGeo?: boolean;
    duration: number;
    delay?: number;
    startScale: number;
    endScale: number;
    rotX?: number;
    rotY?: number;
    rotZ?: number;
    spinZ?: number;
    opacity?: number;
  }): void {
    const slot = this.flashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % this.flashes.length;

    const targetGeo = params.useDetonationGeo ? this.detonationStarGeo : this.impactCrossGeo;
    if (slot.mesh.geometry !== targetGeo) {
      slot.mesh.geometry = targetGeo;
    }

    slot.active = true;
    slot.age = 0;
    slot.delay = params.delay ?? 0;
    slot.maxAge = params.duration;
    slot.startScale = params.startScale;
    slot.endScale = params.endScale;
    slot.spinZ = params.spinZ ?? 0;

    slot.mat.uniforms.uProgress.value = 0;
    slot.mat.uniforms.uOpacity.value = params.opacity ?? 0.96;
    slot.mat.uniforms.uMode.value = params.mode;

    slot.mesh.position.set(params.x, params.y, params.z);
    slot.mesh.rotation.set(params.rotX ?? 0, params.rotY ?? 0, params.rotZ ?? 0);
    slot.mesh.scale.setScalar(slot.startScale);
    slot.mesh.visible = slot.delay <= 0;
  }

  private spawnSparkStreak(params: {
    x: number;
    y: number;
    z: number;
    dirX: number;
    dirY: number;
    dirZ: number;
    speed: number;
    duration: number;
    scaleX?: number;
    scaleZ?: number;
    opacity?: number;
  }): void {
    const slot = this.sparkStreaks[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % this.sparkStreaks.length;

    const len = Math.hypot(params.dirX, params.dirY, params.dirZ) || 1;
    const nx = params.dirX / len;
    const ny = params.dirY / len;
    const nz = params.dirZ / len;

    slot.active = true;
    slot.age = 0;
    slot.maxAge = params.duration;
    slot.px = params.x;
    slot.py = params.y;
    slot.pz = params.z;
    slot.vx = nx * params.speed;
    slot.vy = ny * params.speed;
    slot.vz = nz * params.speed;
    slot.baseScaleX = params.scaleX ?? 1.0;
    slot.baseScaleZ = params.scaleZ ?? 1.0;

    slot.mat.uniforms.uProgress.value = 0;
    slot.mat.uniforms.uOpacity.value = params.opacity ?? 0.94;

    slot.mesh.visible = true;
    slot.mesh.position.set(slot.px, slot.py, slot.pz);
    this.dirScratch.set(nx, ny, nz);
    slot.mesh.quaternion.setFromUnitVectors(this.fwdAxis, this.dirScratch);
    slot.mesh.scale.set(slot.baseScaleX, slot.baseScaleX, slot.baseScaleZ);
  }

  private spawnShockwave(params: {
    x: number;
    y: number;
    z: number;
    mode: 0 | 1 | 2 | 3;
    useFanGeo?: boolean;
    duration: number;
    delay?: number;
    startScale: number;
    endScale: number;
    rotX?: number;
    rotY?: number;
    rotZ?: number;
    spinY?: number;
    opacity?: number;
    followPlayer?: boolean;
    yOffset?: number;
    riseSpeed?: number;
  }): void {
    const slot = this.shockwaves[this.shockwaveCursor];
    this.shockwaveCursor = (this.shockwaveCursor + 1) % this.shockwaves.length;

    const targetGeo = params.useFanGeo ? this.fanReleaseGeo : this.shockwaveGeo;
    if (slot.mesh.geometry !== targetGeo) {
      slot.mesh.geometry = targetGeo;
    }

    slot.active = true;
    slot.age = 0;
    slot.delay = params.delay ?? 0;
    slot.maxAge = params.duration;
    slot.startScale = params.startScale;
    slot.endScale = params.endScale;
    slot.spinY = params.spinY ?? 0;
    slot.followPlayer = params.followPlayer ?? false;
    slot.yOffset = params.yOffset ?? 0.06;
    slot.riseSpeed = params.riseSpeed ?? 0;

    slot.mat.uniforms.uProgress.value = 0;
    slot.mat.uniforms.uOpacity.value = params.opacity ?? 0.92;
    slot.mat.uniforms.uMode.value = params.mode;

    slot.mesh.position.set(params.x, params.y, params.z);
    slot.mesh.rotation.set(params.rotX ?? 0, params.rotY ?? 0, params.rotZ ?? 0);
    slot.mesh.scale.setScalar(slot.startScale);
    slot.mesh.visible = slot.delay <= 0;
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
    delay?: number;
    drag?: number;
    gravity?: number;
    inward?: boolean;
    targetX?: number;
    targetY?: number;
    targetZ?: number;
  }): void {
    const idx = this.shardCursor;
    this.shardCursor = (this.shardCursor + 1) % IMPACT_SHARD_POOL_SIZE;
    const sh = this.shards[idx];

    sh.active = true;
    sh.age = 0;
    sh.delay = params.delay ?? 0;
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
    sh.drag = params.drag ?? 6.8;
    sh.gravity = params.gravity ?? -4.5;
    sh.scale = params.scale;
    sh.spin = (idx % 2 === 0 ? 1 : -1) * (8.5 + (idx % 4) * 2.4);

    this.shardsMesh.setColorAt(idx, this.colorScratch.setHex(params.hex));
    if (this.shardsMesh.instanceColor) {
      this.shardsMesh.instanceColor.needsUpdate = true;
    }
  }

  /**
   * 1A. SPECTRAL FAN — Crisp graphic hand release effect matching the 3-blade fan arc.
   */
  public spawnSpectralFanRelease(x: number, y: number, z: number, dirX: number, dirZ: number): void {
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    const rx = -nz;
    const rz = nx;
    const yaw = Math.atan2(-nx, -nz);

    // Sharp forward-fan graphic arc right at protagonist's hands
    this.spawnShockwave({
      x: x + nx * 0.42,
      y: y + 1.30,
      z: z + nz * 0.42,
      mode: 2,
      useFanGeo: true,
      duration: 0.145,
      startScale: 0.65,
      endScale: 1.42,
      rotX: 0.08,
      rotY: yaw,
      rotZ: 0.04,
      opacity: 0.94,
    });

    // Crisp hand release flash cross
    this.spawnFlash({
      x: x + nx * 0.52,
      y: y + 1.30,
      z: z + nz * 0.52,
      mode: 0,
      duration: 0.095,
      startScale: 0.35,
      endScale: 0.85,
      rotY: yaw,
      rotZ: 0.35,
      opacity: 0.86,
    });

    // 5 small forward-snapping directional launch shards
    for (let i = 0; i < 5; i++) {
      const spread = (i - 2) * 0.24;
      const sx = nx * Math.cos(spread) + rx * Math.sin(spread);
      const sz = nz * Math.cos(spread) + rz * Math.sin(spread);
      this.spawnShard({
        px: x + sx * 0.55,
        py: y + 1.28 + ((i % 3) - 1) * 0.08,
        pz: z + sz * 0.55,
        vx: sx * (7.5 + (i % 2) * 2.2),
        vy: ((i % 3) - 1) * 0.8,
        vz: sz * (7.5 + (i % 2) * 2.2),
        maxAge: 0.13 + (i % 2) * 0.03,
        scale: 0.52 + (i % 2) * 0.15,
        hex: i % 2 === 0 ? 0xf7feff : 0x45e8f5,
        drag: 8.5,
        gravity: -1.5,
      });
    }
  }

  /**
   * 1B. SPECTRAL FAN — Small fragmented energy burst upon confirmed blade impact.
   */
  public spawnSpectralFanImpact(x: number, y: number, z: number, dirX: number, dirZ: number): void {
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    const rx = -nz;
    const rz = nx;
    const yaw = Math.atan2(-nx, -nz);

    // Crisp razor impact flash
    this.spawnFlash({
      x,
      y,
      z,
      mode: 0,
      duration: 0.11,
      startScale: 0.48,
      endScale: 1.05,
      rotY: yaw,
      rotZ: 0.55,
      spinZ: 3.5,
      opacity: 0.94,
    });

    // 2 directional deflection sparks
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      this.spawnSparkStreak({
        x,
        y,
        z,
        dirX: -nx * 0.65 + rx * side * 0.72,
        dirY: 0.25 * side,
        dirZ: -nz * 0.65 + rz * side * 0.72,
        speed: 8.5,
        duration: 0.125,
        scaleX: 0.85,
        scaleZ: 0.82,
      });
    }

    // Small fragmented cyan & off-white energy burst
    const count = COMBAT_IMPACT_VFX_CONFIG.fanImpactShardCount;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.3;
      const sx = -nx * 0.4 + (rx * Math.cos(ang) + nx * Math.sin(ang)) * 0.85;
      const sz = -nz * 0.4 + (rz * Math.cos(ang) + nz * Math.sin(ang)) * 0.85;
      const sy = ((i % 3) - 1) * 0.45 + 0.2;
      const spd = 4.8 + (i % 3) * 1.4;
      this.spawnShard({
        px: x,
        py: y,
        pz: z,
        vx: sx * spd,
        vy: sy * spd,
        vz: sz * spd,
        maxAge: 0.14 + (i % 3) * 0.025,
        scale: 0.58 + (i % 3) * 0.14,
        hex: i % 3 === 0 ? 0xf7feff : i % 3 === 1 ? 0x45e8f5 : 0x0a3b4e,
        drag: 7.4,
        gravity: -5.5,
      });
    }
  }

  /**
   * 2. COMBAT IMPACT VFX — Confirmed melee enemy hits.
   * - Normal hits (Step 1 & 2): short, sharp white & cyan impact flash, 3 directional angular sparks, 6 small fragments.
   * - Combo Finisher (Step 3): stronger graphic burst, 5 larger directional streaks, 12 distinct angular fragments.
   */
  public spawnMeleeImpact(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    isFinisher: boolean
  ): void {
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    const rx = -nz;
    const rz = nx;
    const yaw = Math.atan2(-nx, -nz);

    // 1. Sharp graphic white & cyan impact cross flash (stronger & layered on Finisher)
    this.spawnFlash({
      x,
      y,
      z,
      mode: isFinisher ? 1 : 0,
      duration: isFinisher
        ? COMBAT_IMPACT_VFX_CONFIG.finisherFlashDuration
        : COMBAT_IMPACT_VFX_CONFIG.normalFlashDuration,
      startScale: isFinisher ? 0.82 : 0.56,
      endScale: isFinisher ? 1.82 : 1.18,
      rotY: yaw + 0.22,
      rotZ: isFinisher ? -0.42 : 0.32,
      spinZ: isFinisher ? -4.8 : 3.2,
      opacity: 0.98,
    });

    if (isFinisher) {
      // Secondary diagonal graphic cross flash for stronger Finisher visual impact
      this.spawnFlash({
        x,
        y,
        z,
        mode: 1,
        duration: COMBAT_IMPACT_VFX_CONFIG.finisherFlashDuration * 0.85,
        startScale: 0.64,
        endScale: 1.48,
        rotX: 0.35,
        rotY: yaw - 0.55,
        rotZ: 0.65,
        spinZ: 5.5,
        opacity: 0.90,
      });
    }

    // 2. Directional angular spark streaks slicing cleanly through hit direction
    const streakCount = isFinisher ? 5 : 3;
    for (let i = 0; i < streakCount; i++) {
      const fan = (i - (streakCount - 1) * 0.5) * (isFinisher ? 0.52 : 0.58);
      const sx = nx * Math.cos(fan) + rx * Math.sin(fan);
      const sz = nz * Math.cos(fan) + rz * Math.sin(fan);
      const sy = ((i % 3) - 1) * (isFinisher ? 0.38 : 0.28) + 0.08;
      this.spawnSparkStreak({
        x: x - sx * 0.14,
        y: y - sy * 0.10,
        z: z - sz * 0.14,
        dirX: sx,
        dirY: sy,
        dirZ: sz,
        speed: isFinisher ? 11.5 + (i % 2) * 2.6 : 8.4 + (i % 2) * 1.8,
        duration: isFinisher ? 0.165 : 0.125,
        scaleX: isFinisher ? 1.18 : 0.86,
        scaleZ: isFinisher ? 1.42 : 0.94,
        opacity: 0.95,
      });
    }

    // 3. Directional angular energy fragments (distinct cyan/white + deep cyan contrast on Finisher)
    const shardCount = isFinisher
      ? COMBAT_IMPACT_VFX_CONFIG.finisherSparkCount
      : COMBAT_IMPACT_VFX_CONFIG.normalSparkCount;
    for (let i = 0; i < shardCount; i++) {
      const spread = ((i / Math.max(1, shardCount - 1)) - 0.5) * (isFinisher ? 2.4 : 1.7);
      const sx = nx * Math.cos(spread) + rx * Math.sin(spread);
      const sz = nz * Math.cos(spread) + rz * Math.sin(spread);
      const sy = ((i % 5) - 2) * 0.28 + 0.22;
      const spd = (isFinisher ? 7.2 : 5.2) + (i % 4) * 1.35;
      const hex = isFinisher
        ? i % 3 === 0
          ? 0xf8ffff
          : i % 3 === 1
          ? 0x45e8f5
          : 0x072434
        : i % 2 === 0
        ? 0xf7feff
        : 0x45e8f5;

      this.spawnShard({
        px: x + sx * 0.12,
        py: y + ((i % 3) - 1) * 0.12,
        pz: z + sz * 0.12,
        vx: sx * spd,
        vy: sy * spd,
        vz: sz * spd,
        maxAge: (isFinisher ? 0.18 : 0.135) + (i % 3) * 0.024,
        scale: (isFinisher ? 0.84 : 0.58) + (i % 3) * 0.16,
        hex,
        drag: isFinisher ? 6.4 : 7.6,
        gravity: -5.5,
      });
    }
  }

  /**
   * 4A. MARK DETONATION — Distinct multi-beat supernatural rupture separating detonations from melee impacts:
   * - Brief inward energy collapse (0..65ms)
   * - Sharp jagged cyan/off-white fracture burst + obsidian inner cleft (35..240ms)
   * - Short-lived jagged graphic shockwave (35..250ms)
   * - Angular obsidian-black, cyan & off-white crystal fragments bursting outward
   */
  public spawnMarkDetonation(x: number, y: number, z: number): void {
    const cy = y + 1.22;

    // Beat 1: Brief sharp inward angular energy collapse around enemy center
    this.spawnShockwave({
      x,
      y: cy,
      z,
      mode: 1,
      duration: 0.085,
      startScale: 1.48,
      endScale: 0.18,
      rotX: 0.32,
      rotZ: 0.22,
      spinY: 6.5,
      opacity: 0.94,
    });

    // 6 inward-pulling cyan shards snapping into the detonation core
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.2;
      const rad = 0.92 + (i % 2) * 0.24;
      const sx = x + Math.cos(ang) * rad;
      const sy = cy + ((i % 3) - 1) * 0.26;
      const sz = z + Math.sin(ang) * rad;
      this.spawnShard({
        px: sx,
        py: sy,
        pz: sz,
        vx: (x - sx) * 9.5,
        vy: (cy - sy) * 9.5,
        vz: (z - sz) * 9.5,
        maxAge: 0.078,
        scale: 0.62,
        hex: i % 2 === 0 ? 0x45e8f5 : 0xf7feff,
        inward: true,
        targetX: x,
        targetY: cy,
        targetZ: z,
        gravity: 0,
      });
    }

    // Beat 2: Sharp jagged cyan & off-white spatial fracture star burst (obsidian core cleft)
    this.spawnFlash({
      x,
      y: cy,
      z,
      mode: 2,
      useDetonationGeo: true,
      delay: 0.032,
      duration: COMBAT_IMPACT_VFX_CONFIG.detonationDuration,
      startScale: 0.30,
      endScale: 1.44,
      rotY: 0.35,
      rotZ: 0.18,
      spinZ: -2.4,
      opacity: 0.96,
    });

    // Short-lived jagged graphic ground shockwave
    this.spawnShockwave({
      x,
      y: y + 0.075,
      z,
      mode: 0,
      delay: 0.032,
      duration: 0.23,
      startScale: 0.35,
      endScale: 2.15,
      spinY: -2.2,
      opacity: 0.92,
    });

    // 6 radial razor fracture streaks exploding cleanly outward
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.26;
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      const dy = ((i % 3) - 1) * 0.35 + 0.12;
      this.spawnSparkStreak({
        x: x + dx * 0.18,
        y: cy,
        z: z + dz * 0.18,
        dirX: dx,
        dirY: dy,
        dirZ: dz,
        speed: 11.2 + (i % 2) * 2.2,
        duration: 0.18,
        scaleX: 1.22,
        scaleZ: 1.38,
        opacity: 0.96,
      });
    }

    // Angular obsidian-black, spectral cyan & off-white detonation fragments bursting outward
    const count = COMBAT_IMPACT_VFX_CONFIG.detonationShardCount;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (i % 3) * 0.16;
      const dx = Math.cos(ang);
      const dz = Math.sin(ang);
      const elev = ((i % 5) - 2) * 0.28 + 0.18;
      const spd = 7.4 + (i % 4) * 1.55;
      // Rich obsidian-black presence separating detonation visually from normal hits
      const hex = i % 3 === 0 ? 0x060b14 : i % 3 === 1 ? 0x48eaf6 : 0xf8ffff;

      this.spawnShard({
        px: x + dx * 0.22,
        py: cy + elev * 0.24,
        pz: z + dz * 0.22,
        vx: dx * spd,
        vy: elev * 5.2 + 0.9,
        vz: dz * spd,
        delay: 0.032,
        maxAge: 0.19 + (i % 4) * 0.028,
        scale: 0.88 + (i % 3) * 0.24,
        hex,
        drag: 6.2,
        gravity: -6.0,
      });
    }
  }

  /**
   * 4B. LETHAL BLINK COOLDOWN RESET — Brief, subtle graphic confirmation pulse on the protagonist.
   */
  public spawnBlinkResetConfirm(px: number, py: number, pz: number): void {
    // Tight ascending 4-corner cyan/white diamond pulse cleanly framing the protagonist
    this.spawnShockwave({
      x: px,
      y: py + 0.45,
      z: pz,
      mode: 3,
      duration: COMBAT_IMPACT_VFX_CONFIG.blinkResetDuration,
      startScale: 0.82,
      endScale: 0.48,
      spinY: 3.4,
      opacity: 0.86,
      followPlayer: true,
      yOffset: 0.45,
      riseSpeed: 3.6,
    });

    // 4 crisp upward-drifting confirmation motes around protagonist's silhouette
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      this.spawnShard({
        px: px + Math.cos(ang) * 0.48,
        py: py + 0.55 + (i % 2) * 0.22,
        pz: pz + Math.sin(ang) * 0.48,
        vx: Math.cos(ang) * 0.6,
        vy: 3.2 + (i % 2) * 0.6,
        vz: Math.sin(ang) * 0.6,
        maxAge: 0.24,
        scale: 0.48,
        hex: i % 2 === 0 ? 0xf8ffff : 0x45e8f5,
        drag: 3.5,
        gravity: 0,
      });
    }
  }

  public update(dt: number, anchorX?: number, anchorY?: number, anchorZ?: number): void {
    this.elapsed += dt;
    this.fanBladeMat.uniforms.uTime.value = this.elapsed;

    // 1. Update impact crosses & detonation fracture stars
    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      if (!f.active) continue;
      if (f.delay > 0) {
        f.delay -= dt;
        if (f.delay > 0) continue;
        f.mesh.visible = true;
      }
      f.age += dt;
      if (f.age >= f.maxAge) {
        f.active = false;
        f.mesh.visible = false;
        continue;
      }
      const t = f.age / f.maxAge;
      const ease = 1 - Math.pow(1 - t, 3);
      f.mat.uniforms.uProgress.value = t;
      f.mesh.scale.setScalar(f.startScale + (f.endScale - f.startScale) * ease);
      if (f.spinZ !== 0) {
        f.mesh.rotation.z += f.spinZ * dt;
      }
    }

    // 2. Update directional angular spark streaks
    for (let i = 0; i < this.sparkStreaks.length; i++) {
      const s = this.sparkStreaks[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const t = s.age / s.maxAge;
      const damp = Math.exp(-6.5 * dt);
      s.vx *= damp;
      s.vy *= damp;
      s.vz *= damp;
      s.px += s.vx * dt;
      s.py += s.vy * dt;
      s.pz += s.vz * dt;
      s.mat.uniforms.uProgress.value = t;
      s.mesh.position.set(s.px, s.py, s.pz);
      s.mesh.scale.set(
        s.baseScaleX * (1 - t * 0.45),
        s.baseScaleX * (1 - t * 0.45),
        s.baseScaleZ * (1 + t * 0.42)
      );
    }

    // 3. Update graphic shockwaves, collapses, fan release arcs & blink reset confirmation
    for (let i = 0; i < this.shockwaves.length; i++) {
      const w = this.shockwaves[i];
      if (!w.active) continue;
      if (w.delay > 0) {
        w.delay -= dt;
        if (w.delay > 0) continue;
        w.mesh.visible = true;
      }
      w.age += dt;
      if (w.age >= w.maxAge) {
        w.active = false;
        w.mesh.visible = false;
        continue;
      }
      const t = w.age / w.maxAge;
      const ease = 1 - Math.pow(1 - t, 3);
      w.mat.uniforms.uProgress.value = t;
      w.mesh.scale.setScalar(w.startScale + (w.endScale - w.startScale) * ease);
      if (w.spinY !== 0) {
        w.mesh.rotation.y += w.spinY * dt;
      }
      if (w.followPlayer && anchorX !== undefined && anchorY !== undefined && anchorZ !== undefined) {
        w.mesh.position.set(anchorX, anchorY + w.yOffset + w.age * w.riseSpeed, anchorZ);
      }
    }

    // 4. Update pooled InstancedMesh angular shards (zero allocations)
    let dirty = false;
    for (let i = 0; i < IMPACT_SHARD_POOL_SIZE; i++) {
      const sh = this.shards[i];
      if (!sh.active) continue;
      if (sh.delay > 0) {
        sh.delay -= dt;
        continue;
      }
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
        const pull = 1 - Math.exp(-15 * dt);
        sh.px += (sh.targetX - sh.px) * pull;
        sh.py += (sh.targetY - sh.py) * pull;
        sh.pz += (sh.targetZ - sh.pz) * pull;
      } else {
        const damp = Math.exp(-sh.drag * dt);
        sh.vx *= damp;
        sh.vy = sh.vy * damp + sh.gravity * dt;
        sh.vz *= damp;
        sh.px += sh.vx * dt;
        sh.py += sh.vy * dt;
        sh.pz += sh.vz * dt;
      }

      const env = t < 0.14 ? t / 0.14 : Math.pow(1 - (t - 0.14) / 0.86, 1.35);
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
      this.dummy.scale.set(sc * 0.82, sc * 0.82, sc * 1.48);
      this.dummy.updateMatrix();
      this.shardsMesh.setMatrixAt(i, this.dummy.matrix);
    }

    if (dirty) {
      this.shardsMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public getActiveCounts(): {
    fanBladesInUse: number;
    flashes: number;
    sparkStreaks: number;
    shockwaves: number;
    shards: number;
  } {
    let fanBladesInUse = 0;
    let flashes = 0;
    let sparkStreaks = 0;
    let shockwaves = 0;
    let shards = 0;
    for (const b of this.fanBladePool) if (b.inUse) fanBladesInUse++;
    for (const f of this.flashes) if (f.active) flashes++;
    for (const s of this.sparkStreaks) if (s.active) sparkStreaks++;
    for (const w of this.shockwaves) if (w.active) shockwaves++;
    for (const sh of this.shards) if (sh.active) shards++;
    return { fanBladesInUse, flashes, sparkStreaks, shockwaves, shards };
  }

  public dispose(): void {
    for (const b of this.fanBladePool) {
      this.scene.remove(b.group);
    }
    this.fanBladePool.length = 0;

    for (const f of this.flashes) {
      this.scene.remove(f.mesh);
      f.mat.dispose();
    }
    this.flashes.length = 0;

    for (const s of this.sparkStreaks) {
      this.scene.remove(s.mesh);
      s.mat.dispose();
    }
    this.sparkStreaks.length = 0;

    for (const w of this.shockwaves) {
      this.scene.remove(w.mesh);
      w.mat.dispose();
    }
    this.shockwaves.length = 0;

    this.scene.remove(this.shardsMesh);
    this.shardsMesh.dispose();
    this.shardsMat.dispose();

    this.fanBladeGeo.dispose();
    this.fanTrailGeo.dispose();
    this.fanBladeMat.dispose();
    this.fanTrailMat.dispose();
    this.impactCrossGeo.dispose();
    this.detonationStarGeo.dispose();
    this.sparkStreakGeo.dispose();
    this.fanReleaseGeo.dispose();
    this.shockwaveGeo.dispose();
    this.shardGeo.dispose();
  }
}
