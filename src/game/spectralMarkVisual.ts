import * as THREE from 'three';

/**
 * Builds a distinctive 4-piece fragmented angular diamond sigil in XY (with sharp air gaps between wedges)
 * for the Spectral Mark overhead crest — unmistakably distinct from targeting circles & warm enemy telegraphs.
 */
export function createFragmentedMarkDiamondGeometry(outerR = 0.25, innerR = 0.10): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // 4 separate angular crystal wedges (top, right, bottom, left) with crisp gaps between quadrants
  const quadrantAngles = [Math.PI * 0.5, 0, -Math.PI * 0.5, Math.PI];
  const spread = 0.44; // half-angle in radians (~25 deg) leaving sharp dark splits between wedges

  for (let q = 0; q < 4; q++) {
    const baseA = quadrantAngles[q];
    const isVert = q % 2 === 0;
    const tipR = isVert ? outerR * 1.28 : outerR * 0.96;
    const sideR = outerR * 0.68;
    const inR = innerR * (isVert ? 1.12 : 0.92);

    const base = positions.length / 3;
    const c0 = Math.cos(baseA);
    const s0 = Math.sin(baseA);
    const cL = Math.cos(baseA + spread);
    const sL = Math.sin(baseA + spread);
    const cR = Math.cos(baseA - spread);
    const sR = Math.sin(baseA - spread);

    // 4 vertices forming a razor diamond-chevron shard: inner apex, left wing, outer spear tip, right wing
    positions.push(
      c0 * inR, s0 * inR, 0.015,
      cL * sideR, sL * sideR, 0.0,
      c0 * tipR, s0 * tipR, 0.025,
      cR * sideR, sR * sideR, 0.0
    );
    uvs.push(
      0.5, 0.0,
      0.0, 0.55,
      0.5, 1.0,
      1.0, 0.55
    );

    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds 4 angular lock-on fracture corner brackets arranged in XZ around a marked enemy's torso/feet.
 * Strictly segmented angular chevrons (never a solid circle like targeting rings or AoE telegraphs).
 */
export function createMarkBracketGeometry(radius = 0.66, thickness = 0.075, arcHalfRad = 0.34): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let c = 0; c < 4; c++) {
    // Placed at 45°, 135°, 225°, 315° for an aggressive tactical diamond-frame silhouette
    const centerA = (c * Math.PI) / 2 + Math.PI / 4;
    const angles = [centerA - arcHalfRad, centerA, centerA + arcHalfRad];
    const base = positions.length / 3;

    for (let j = 0; j < 3; j++) {
      const a = angles[j];
      // Slight corner protrusion at midpoint makes each bracket a sharp angular chevron
      const cornerPush = j === 1 ? 1.12 : 0.96;
      const rIn = (radius - thickness * (j === 1 ? 0.9 : 0.35)) * cornerPush;
      const rOut = (radius + thickness * (j === 1 ? 0.65 : 0.15)) * cornerPush;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const u = j / 2;

      positions.push(cosA * rIn, 0, sinA * rIn);
      uvs.push(u, 0);
      positions.push(cosA * rOut, 0, sinA * rOut);
      uvs.push(u, 1);
    }

    // Two quad segments per chevron bracket
    indices.push(
      base + 0, base + 1, base + 3, base + 0, base + 3, base + 2,
      base + 2, base + 3, base + 5, base + 2, base + 5, base + 4
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a small faceted angular crystal core shard (for the dark-obsidian inner diamond & orbiting fracture motes).
 */
function createMarkShardGeometry(radius = 0.075, height = 0.16): THREE.BufferGeometry {
  const positions = new Float32Array([
    0, height, 0,
    radius, 0, 0,
    0, 0, radius,
    -radius, 0, 0,
    0, 0, -radius,
    0, -height, 0,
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

function createSpectralMarkShaderMaterial(mode: 'crest' | 'bracket'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMode: { value: mode === 'crest' ? 0.0 : 1.0 },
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
      uniform float uMode;
      varying vec2 vUv;

      void main() {
        vec3 obsidian = vec3(0.02, 0.06, 0.11);
        vec3 deepCyan = vec3(0.05, 0.36, 0.48);
        vec3 brightCyan = vec3(0.28, 0.91, 0.97);
        vec3 razorWhite = vec3(0.96, 1.0, 1.0);

        // Subtle animated graphic energy fracture line scanning cleanly across the symbol
        float scan = fract(vUv.y * 2.4 - uTime * 1.45);
        float fracturePulse = smoothstep(0.76, 0.88, scan) * (1.0 - smoothstep(0.88, 0.98, scan));

        vec3 col;
        float alpha;
        if (uMode < 0.5) {
          // Overhead fragmented diamond crest: dark inner cleft -> spectral cyan -> crisp off-white tips & outer rim
          float edge = abs(vUv.x - 0.5) * 2.0;
          float tip = smoothstep(0.62, 0.98, vUv.y);
          float innerDark = 1.0 - smoothstep(0.0, 0.28, vUv.y);
          col = mix(deepCyan, brightCyan, smoothstep(0.18, 0.72, vUv.y));
          col = mix(col, obsidian, innerDark * 0.72);
          col = mix(col, razorWhite, clamp(tip * 0.92 + smoothstep(0.68, 0.96, edge) * 0.72 + fracturePulse * 0.75, 0.0, 1.0));
          alpha = 0.95;
        } else {
          // Torso & floor angular lock-on brackets: crisp cyan bevel with razor white outer corner & pulse
          float cornerFocus = 1.0 - abs(vUv.x - 0.5) * 2.0;
          float outerRim = smoothstep(0.58, 0.94, vUv.y);
          col = mix(deepCyan, brightCyan, smoothstep(0.12, 0.62, vUv.y));
          col = mix(col, razorWhite, clamp(outerRim * 0.82 * (0.45 + cornerFocus * 0.55) + fracturePulse * 0.65, 0.0, 1.0));
          alpha = (0.76 + cornerFocus * 0.22) * (0.86 + sin(uTime * 5.2) * 0.10);
        }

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

export interface SpectralMarkVisual {
  readonly group: THREE.Group;
  update: (elapsed: number, visible: boolean) => void;
  dispose: () => void;
}

/**
 * Builds the redesigned M7.5D.3 Spectral Mark indicator attached to an enemy rig:
 * - Overhead 4-piece fragmented cyan/white geometric diamond sigil + obsidian core + orbiting fracture shards
 * - Torso-level 4-corner angular lock-on fracture brackets (tilted diamond energy lock)
 * - Ground-level 4-corner segmented angular chevrons (distinct from solid targeting circle & warm telegraphs)
 */
export function buildSpectralMarkVisual(scale: number): SpectralMarkVisual {
  const group = new THREE.Group();
  group.visible = false;

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const crestGeo = createFragmentedMarkDiamondGeometry(0.28 * scale, 0.11 * scale);
  const crestMat = createSpectralMarkShaderMaterial('crest');
  const coreGeo = createMarkShardGeometry(0.068 * scale, 0.14 * scale);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0x06101c,
    toneMapped: false,
  });
  const shardGeo = createMarkShardGeometry(0.036 * scale, 0.095 * scale);
  const shardMat = new THREE.MeshBasicMaterial({
    color: 0xf4feff,
    toneMapped: false,
  });

  const torsoBracketGeo = createMarkBracketGeometry(0.66 * scale, 0.078 * scale, 0.32);
  const floorBracketGeo = createMarkBracketGeometry(0.86 * scale, 0.082 * scale, 0.29);
  const bracketMat = createSpectralMarkShaderMaterial('bracket');

  ownedGeos.push(crestGeo, coreGeo, shardGeo, torsoBracketGeo, floorBracketGeo);
  ownedMats.push(crestMat, coreMat, shardMat, bracketMat);

  // 1. Overhead fragmented geometric crest (crossed pair so it reads sharply from any camera yaw!)
  const crestGroup = new THREE.Group();
  crestGroup.position.y = 2.18 * scale;

  const crestFront = new THREE.Mesh(crestGeo, crestMat);
  const crestCross = new THREE.Mesh(crestGeo, crestMat);
  crestCross.rotation.y = Math.PI * 0.5;
  const crestCore = new THREE.Mesh(coreGeo, coreMat);
  crestGroup.add(crestFront, crestCross, crestCore);

  // 2 small animated energy fracture shards orbiting the overhead sigil
  const orbitShardA = new THREE.Mesh(shardGeo, shardMat);
  const orbitShardB = new THREE.Mesh(shardGeo, shardMat);
  crestGroup.add(orbitShardA, orbitShardB);
  group.add(crestGroup);

  // 2. Torso-level angular fracture brackets framing the marked enemy's center of mass
  const torsoBrackets = new THREE.Mesh(torsoBracketGeo, bracketMat);
  torsoBrackets.position.y = 1.24 * scale;
  torsoBrackets.rotation.x = 0.26;
  group.add(torsoBrackets);

  // 3. Ground-level 4-corner segmented angular chevrons (never a continuous circle)
  const floorBrackets = new THREE.Mesh(floorBracketGeo, bracketMat);
  floorBrackets.position.y = 0.065;
  group.add(floorBrackets);

  const baseCrestY = 2.18 * scale;
  const orbitRadius = 0.36 * scale;

  const update = (elapsed: number, visible: boolean) => {
    group.visible = visible;
    if (!visible) return;

    crestMat.uniforms.uTime.value = elapsed;
    bracketMat.uniforms.uTime.value = elapsed;

    // Crisp rhythmic float + counter-rotation for immediate silhouette recognition
    const pulse = 1.0 + Math.sin(elapsed * 6.0) * 0.06;
    crestGroup.position.y = baseCrestY + Math.sin(elapsed * 4.8) * 0.065;
    crestGroup.rotation.y = elapsed * 2.1;
    crestFront.scale.setScalar(pulse);
    crestCross.scale.setScalar(pulse);
    crestCore.rotation.y = -elapsed * 3.6;

    const a1 = elapsed * 3.8;
    const a2 = a1 + Math.PI;
    orbitShardA.position.set(Math.cos(a1) * orbitRadius, Math.sin(a1 * 1.4) * 0.08, Math.sin(a1) * orbitRadius);
    orbitShardA.rotation.set(a1, a1 * 0.7, 0.35);
    orbitShardB.position.set(Math.cos(a2) * orbitRadius, Math.cos(a2 * 1.4) * 0.08, Math.sin(a2) * orbitRadius);
    orbitShardB.rotation.set(-a2, a2 * 0.7, -0.35);

    // Subtle breathing lock-on fracture brackets around torso and ground
    const lockBreath = 0.96 + Math.sin(elapsed * 5.2) * 0.05;
    torsoBrackets.rotation.y = -elapsed * 1.85;
    torsoBrackets.rotation.z = Math.sin(elapsed * 2.4) * 0.16;
    torsoBrackets.scale.setScalar(lockBreath);

    floorBrackets.rotation.y = elapsed * 1.25;
    floorBrackets.scale.setScalar(0.98 + Math.sin(elapsed * 4.4) * 0.04);
  };

  const dispose = () => {
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
  };

  return { group, update, dispose };
}
