import * as THREE from 'three';

/**
 * Normalizes bone names because Three.js GLTFLoader sanitizes Blender Rigify dots
 * (e.g., `DEF-spine.003` -> `DEF-spine003`, `DEF-hand.R` -> `DEF-handR`).
 */
export function normalizeBoneName(name: string): string {
  return name.replace(/[.:]/g, '');
}

/**
 * Looks up a bone index in a THREE.Skeleton regardless of GLTFLoader dot sanitization.
 */
function boneIndex(skeleton: THREE.Skeleton, name: string): number {
  const target = normalizeBoneName(name);
  const idx = skeleton.bones.findIndex((b) => normalizeBoneName(b.name) === target);
  return idx >= 0 ? idx : 0;
}

interface SkinnedRingSpec {
  y: number;
  zOffset: number;
  rx: number;
  rzFront: number;
  rzBack: number;
  /** Angle range in radians around Y; 0 = +Z (front), PI = -Z (back) */
  startAngle: number;
  endAngle: number;
  foldAmp: number;
  foldFreq: number;
  mode: 'torso' | 'hips' | 'legs';
  spineWeights: Array<[string, number]>;
  leftLegBone?: string;
  rightLegBone?: string;
  legBlend?: number;
}

/**
 * Generates a continuous, cloth-folded THREE.SkinnedMesh garment in UAL bind-pose space (+Z forward, Y up)
 * weighted directly onto the 53-bone UAL skeleton so cloaks, coats, and sashes deform smoothly with every clip.
 */
function buildSkinnedClothSurface(
  skeleton: THREE.Skeleton,
  rings: SkinnedRingSpec[],
  radialSegs: number,
  material: THREE.Material,
  uvScaleU = 1.6,
  uvScaleV = 1.6
): THREE.SkinnedMesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  const stride = radialSegs + 1;

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const vCoord = (r / Math.max(1, rings.length - 1)) * uvScaleV;

    for (let s = 0; s <= radialSegs; s++) {
      const frac = s / radialSegs;
      const theta = ring.startAngle + (ring.endAngle - ring.startAngle) * frac;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const ripple = Math.sin(theta * ring.foldFreq + r * 0.35) * ring.foldAmp;
      const rz = cosT >= 0 ? ring.rzFront : ring.rzBack;

      const x = sinT * (ring.rx + ripple);
      const z = ring.zOffset + cosT * (rz + ripple);
      const y = ring.y;

      positions.push(x, y, z);
      uvs.push(frac * uvScaleU, vCoord);

      const bIds = [0, 0, 0, 0];
      const bWts = [0, 0, 0, 0];

      if (ring.mode === 'legs' && ring.leftLegBone && ring.rightLegBone) {
        const hipsIdx = boneIndex(skeleton, 'DEF-hips');
        const lIdx = boneIndex(skeleton, ring.leftLegBone);
        const rIdx = boneIndex(skeleton, ring.rightLegBone);
        const legShare = ring.legBlend ?? 0.72;
        const sideT = THREE.MathUtils.clamp((sinT + 0.35) / 0.7, 0, 1);
        const lWeight = legShare * sideT;
        const rWeight = legShare * (1 - sideT);
        const hWeight = Math.max(0, 1 - lWeight - rWeight);
        bIds[0] = hipsIdx;
        bWts[0] = hWeight;
        bIds[1] = lIdx;
        bWts[1] = lWeight;
        bIds[2] = rIdx;
        bWts[2] = rWeight;
      } else {
        let sum = 0;
        for (let k = 0; k < Math.min(4, ring.spineWeights.length); k++) {
          bIds[k] = boneIndex(skeleton, ring.spineWeights[k][0]);
          bWts[k] = ring.spineWeights[k][1];
          sum += bWts[k];
        }
        if (sum > 0) {
          for (let k = 0; k < 4; k++) bWts[k] /= sum;
        } else {
          bIds[0] = boneIndex(skeleton, 'DEF-spine.002');
          bWts[0] = 1;
        }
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

  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Builds a sleek, tightly tailored dark-fantasy draped hood in DEF-head local space
 * (UAL head bounds: x ±0.087, y -0.008..+0.260, z -0.126..+0.113, facing +Z).
 */
export function buildSculptedHood(
  clothMat: THREE.Material,
  trimMat: THREE.Material,
  style: 'assassin' | 'mage',
  castShadow: boolean
): THREE.Group {
  const group = new THREE.Group();
  const isMage = style === 'mage';

  const slices = [
    { z: isMage ? 0.122 : 0.118, y: 0.132, rx: isMage ? 0.106 : 0.098, ryTop: isMage ? 0.136 : 0.124, ryBot: 0.145, pointY: isMage ? 0.022 : 0.028, fold: 0.004 },
    { z: 0.082, y: 0.138, rx: isMage ? 0.116 : 0.108, ryTop: isMage ? 0.140 : 0.128, ryBot: 0.148, pointY: isMage ? 0.016 : 0.022, fold: 0.006 },
    { z: 0.020, y: 0.142, rx: isMage ? 0.122 : 0.112, ryTop: isMage ? 0.138 : 0.128, ryBot: 0.142, pointY: isMage ? 0.012 : 0.016, fold: 0.007 },
    { z: -0.058, y: 0.138, rx: isMage ? 0.116 : 0.106, ryTop: isMage ? 0.128 : 0.120, ryBot: 0.138, pointY: isMage ? 0.012 : 0.015, fold: 0.007 },
    { z: -0.132, y: 0.124, rx: isMage ? 0.100 : 0.088, ryTop: isMage ? 0.105 : 0.098, ryBot: 0.125, pointY: isMage ? 0.012 : 0.016, fold: 0.005 },
    { z: -0.192, y: 0.104, rx: isMage ? 0.070 : 0.056, ryTop: isMage ? 0.072 : 0.064, ryBot: 0.088, pointY: isMage ? 0.010 : 0.014, fold: 0.003 },
    { z: isMage ? -0.232 : -0.248, y: isMage ? 0.086 : 0.082, rx: 0.016, ryTop: 0.016, ryBot: 0.018, pointY: 0.004, fold: 0.0 },
  ];

  const radialSegs = 22;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = radialSegs + 1;

  const startA = -Math.PI * 0.82;
  const endA = Math.PI * 0.82;

  for (let i = 0; i < slices.length; i++) {
    const sl = slices[i];
    const v = i / (slices.length - 1);
    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const a = startA + (endA - startA) * u;
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const crownPinch = Math.pow(Math.max(0, cosA), 5) * sl.pointY;
      const ripple = Math.sin(a * 5 + i * 0.65) * sl.fold;

      const x = sinA * (sl.rx + ripple);
      const ry = cosA >= 0 ? sl.ryTop : sl.ryBot;
      const y = sl.y + cosA * (ry + ripple * 0.4) + crownPinch;
      const browSweep = i === 0 ? Math.pow(Math.max(0, cosA), 2) * (isMage ? 0.018 : 0.024) : 0;
      const z = sl.z + browSweep;

      positions.push(x, y, z);
      uvs.push(u * 1.4, v * 1.5);
    }
  }

  for (let i = 0; i < slices.length - 1; i++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = i * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const hoodGeo = new THREE.BufferGeometry();
  hoodGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  hoodGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hoodGeo.setIndex(indices);
  hoodGeo.computeVertexNormals();

  const hoodMesh = new THREE.Mesh(hoodGeo, clothMat);
  hoodMesh.castShadow = castShadow;
  hoodMesh.receiveShadow = true;
  group.add(hoodMesh);

  // Subtle dark-metal stitched hood rim along the brow opening
  const archPts: THREE.Vector3[] = [];
  const sl0 = slices[0];
  for (let s = 0; s <= 18; s++) {
    const a = startA + (endA - startA) * (s / 18);
    const cosA = Math.cos(a);
    const ry = cosA >= 0 ? sl0.ryTop : sl0.ryBot;
    const crownPinch = Math.pow(Math.max(0, cosA), 5) * sl0.pointY;
    const browSweep = Math.pow(Math.max(0, cosA), 2) * (isMage ? 0.018 : 0.024);
    archPts.push(
      new THREE.Vector3(
        Math.sin(a) * (sl0.rx + 0.002),
        sl0.y + cosA * (ry + 0.002) + crownPinch,
        sl0.z + browSweep + 0.002
      )
    );
  }
  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const trimPipe = new THREE.Mesh(
    new THREE.TubeGeometry(archCurve, 20, isMage ? 0.007 : 0.005, 6, false),
    trimMat
  );
  group.add(trimPipe);

  return group;
}

/**
 * Builds a recessed dark-fantasy angular mask sitting cleanly inside the shadowed hood opening.
 */
export function buildSculptedMask(
  armorMat: THREE.Material,
  trimMat: THREE.Material,
  runeMat: THREE.Material,
  style: 'assassin' | 'mage'
): THREE.Group {
  const group = new THREE.Group();
  const isMage = style === 'mage';

  // Recessed angular faceplate hugged tightly to the UAL skull (x ±0.072, z ~ +0.095..+0.114)
  const faceShape = new THREE.Shape();
  faceShape.moveTo(0, 0.205);
  faceShape.lineTo(0.068, 0.168);
  faceShape.lineTo(0.072, 0.096);
  faceShape.lineTo(0.048, 0.032);
  faceShape.lineTo(0, 0.012);
  faceShape.lineTo(-0.048, 0.032);
  faceShape.lineTo(-0.072, 0.096);
  faceShape.lineTo(-0.068, 0.168);
  faceShape.closePath();

  const maskGeo = new THREE.ExtrudeGeometry(faceShape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.007,
    bevelSegments: 2,
  });

  const pos = maskGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const curveBack = -(x * x) * 4.8 - Math.abs(y - 0.12) * 0.06;
    pos.setZ(i, z + 0.092 + curveBack);
  }
  maskGeo.computeVertexNormals();

  const faceplate = new THREE.Mesh(maskGeo, isMage ? trimMat : armorMat);
  group.add(faceplate);

  // Subtle metallic nasal bridge ridge
  const ridgeShape = new THREE.Shape();
  ridgeShape.moveTo(0, 0.185);
  ridgeShape.lineTo(0.011, 0.122);
  ridgeShape.lineTo(0, 0.032);
  ridgeShape.lineTo(-0.011, 0.122);
  ridgeShape.closePath();
  const ridgeGeo = new THREE.ExtrudeGeometry(ridgeShape, {
    depth: 0.01,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.002,
    bevelSegments: 1,
  });
  const ridge = new THREE.Mesh(ridgeGeo, trimMat);
  ridge.position.z = 0.109;
  group.add(ridge);

  // Restrained, narrow glowing ocular slits tucked cleanly inside the hood shadow
  for (const side of [-1, 1]) {
    const eyeShape = new THREE.Shape();
    eyeShape.moveTo(0, 0);
    eyeShape.lineTo(side * 0.026, 0.007);
    eyeShape.lineTo(side * 0.021, 0.0);
    eyeShape.lineTo(0, -0.004);
    eyeShape.closePath();
    const eyeGeo = new THREE.ExtrudeGeometry(eyeShape, { depth: 0.004, bevelEnabled: false });
    const eye = new THREE.Mesh(eyeGeo, runeMat);
    eye.position.set(side * 0.014, 0.132, 0.112);
    eye.rotation.y = side * -0.28;
    group.add(eye);
  }

  if (isMage) {
    // Battlemage ceremonial gothic brow diadem peeking cleanly under the hood arch
    const crestShape = new THREE.Shape();
    crestShape.moveTo(-0.068, 0.182);
    crestShape.lineTo(-0.042, 0.236);
    crestShape.lineTo(-0.018, 0.210);
    crestShape.lineTo(0, 0.256);
    crestShape.lineTo(0.018, 0.210);
    crestShape.lineTo(0.042, 0.236);
    crestShape.lineTo(0.068, 0.182);
    crestShape.lineTo(0.048, 0.172);
    crestShape.lineTo(0, 0.188);
    crestShape.lineTo(-0.048, 0.172);
    crestShape.closePath();

    const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
      depth: 0.009,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.002,
      bevelSegments: 1,
    });
    const cPos = crestGeo.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      const x = cPos.getX(i);
      const z = cPos.getZ(i);
      cPos.setZ(i, z + 0.106 - x * x * 4.2);
    }
    crestGeo.computeVertexNormals();
    const crest = new THREE.Mesh(crestGeo, trimMat);
    group.add(crest);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.011, 0), runeMat);
    gem.scale.set(0.7, 1.35, 0.45);
    gem.position.set(0, 0.205, 0.12);
    group.add(gem);
  }

  return group;
}

/**
 * Builds the Assassin's skinned cowl-scarf, dark stitched leather belt, and twin split swallowtail coattails
 * weighted onto the 53-bone UAL skeleton (using dot-normalized bone indices!).
 */
export function buildAssassinSkinnedGarments(
  skeleton: THREE.Skeleton,
  clothMat: THREE.Material,
  leatherMat: THREE.Material,
  castShadow: boolean
): THREE.SkinnedMesh[] {
  const meshes: THREE.SkinnedMesh[] = [];

  // 1. Draped Assassin neck scarf & shoulder wrap smoothly transitioning into hood
  const scarf = buildSkinnedClothSurface(
    skeleton,
    [
      {
        y: 1.54,
        zOffset: -0.015,
        rx: 0.128,
        rzFront: 0.118,
        rzBack: 0.132,
        startAngle: -Math.PI,
        endAngle: Math.PI,
        foldAmp: 0.005,
        foldFreq: 6,
        mode: 'torso',
        spineWeights: [['DEF-neck', 0.65], ['DEF-spine.003', 0.35]],
      },
      {
        y: 1.44,
        zOffset: -0.02,
        rx: 0.215,
        rzFront: 0.146,
        rzBack: 0.172,
        startAngle: -Math.PI,
        endAngle: Math.PI,
        foldAmp: 0.009,
        foldFreq: 7,
        mode: 'torso',
        spineWeights: [['DEF-spine.003', 0.85], ['DEF-neck', 0.15]],
      },
      {
        y: 1.33,
        zOffset: -0.025,
        rx: 0.195,
        rzFront: 0.138,
        rzBack: 0.17,
        startAngle: -Math.PI,
        endAngle: Math.PI,
        foldAmp: 0.007,
        foldFreq: 6,
        mode: 'torso',
        spineWeights: [['DEF-spine.003', 0.68], ['DEF-spine.002', 0.32]],
      },
    ],
    22,
    clothMat,
    2.0,
    0.65
  );
  scarf.castShadow = castShadow;
  scarf.receiveShadow = true;
  meshes.push(scarf);

  // 2. Twin split Assassin swallowtail shadow-tails weighted to hips + left/right thighs & shins
  const buildSwallowtail = (side: -1 | 1) => {
    const aStart = side > 0 ? Math.PI * 0.44 : -Math.PI * 0.96;
    const aEnd = side > 0 ? Math.PI * 0.96 : -Math.PI * 0.44;
    const legBone = side > 0 ? 'DEF-thigh.L' : 'DEF-thigh.R';
    const shinBone = side > 0 ? 'DEF-shin.L' : 'DEF-shin.R';

    const tail = buildSkinnedClothSurface(
      skeleton,
      [
        {
          y: 1.03,
          zOffset: -0.01,
          rx: 0.18,
          rzFront: 0.142,
          rzBack: 0.14,
          startAngle: aStart,
          endAngle: aEnd,
          foldAmp: 0.005,
          foldFreq: 6,
          mode: 'hips',
          spineWeights: [['DEF-hips', 0.85], ['DEF-spine.001', 0.15]],
        },
        {
          y: 0.84,
          zOffset: -0.024,
          rx: 0.198,
          rzFront: 0.145,
          rzBack: 0.162,
          startAngle: aStart + side * 0.04,
          endAngle: aEnd - side * 0.02,
          foldAmp: 0.01,
          foldFreq: 7,
          mode: 'torso',
          spineWeights: [['DEF-hips', 0.48], [legBone, 0.52]],
        },
        {
          y: 0.62,
          zOffset: -0.048,
          rx: 0.208,
          rzFront: 0.135,
          rzBack: 0.19,
          startAngle: aStart + side * 0.12,
          endAngle: aEnd - side * 0.06,
          foldAmp: 0.013,
          foldFreq: 8,
          mode: 'torso',
          spineWeights: [[legBone, 0.72], ['DEF-hips', 0.28]],
        },
        {
          y: 0.36,
          zOffset: -0.078,
          rx: 0.175,
          rzFront: 0.105,
          rzBack: 0.208,
          startAngle: aStart + side * 0.26,
          endAngle: aEnd - side * 0.16,
          foldAmp: 0.01,
          foldFreq: 6,
          mode: 'torso',
          spineWeights: [[legBone, 0.55], [shinBone, 0.45]],
        },
      ],
      10,
      clothMat,
      0.85,
      1.5
    );
    tail.castShadow = castShadow;
    tail.receiveShadow = true;
    return tail;
  };
  meshes.push(buildSwallowtail(-1), buildSwallowtail(1));

  // 3. Dark stitched leather utility belt / kidney sash (replaces shiny silver cylinder!)
  const leatherBelt = buildSkinnedClothSurface(
    skeleton,
    [
      {
        y: 1.09,
        zOffset: -0.005,
        rx: 0.162,
        rzFront: 0.138,
        rzBack: 0.122,
        startAngle: -Math.PI,
        endAngle: Math.PI,
        foldAmp: 0.002,
        foldFreq: 4,
        mode: 'hips',
        spineWeights: [['DEF-spine.001', 0.65], ['DEF-hips', 0.35]],
      },
      {
        y: 0.99,
        zOffset: -0.005,
        rx: 0.178,
        rzFront: 0.144,
        rzBack: 0.134,
        startAngle: -Math.PI,
        endAngle: Math.PI,
        foldAmp: 0.002,
        foldFreq: 4,
        mode: 'hips',
        spineWeights: [['DEF-hips', 0.85], ['DEF-spine.001', 0.15]],
      },
    ],
    18,
    leatherMat,
    2.2,
    0.45
  );
  meshes.push(leatherBelt);

  return meshes;
}

/**
 * Builds the Battlemage's signature layered dark-fantasy silhouette:
 * 1. Full-length pleated open-front armored battle-coat (smoothly weighted to spine, hips, thighs, shins!)
 * 2. Broad layered gothic shoulder mantle & structured high arcane collar
 * 3. Dark quilted leather waist corset + muted woven violet-silver embroidered hem border (zero z-fighting!)
 */
export function buildMageSkinnedGarments(
  skeleton: THREE.Skeleton,
  clothMat: THREE.Material,
  underclothMat: THREE.Material,
  embroideryMat: THREE.Material,
  castShadow: boolean
): THREE.SkinnedMesh[] {
  const meshes: THREE.SkinnedMesh[] = [];

  const coatOpen = 0.28;
  // 1. Full-length pleated open-front battlemage battle-coat (stops cleanly at y=0.23, hem border extends below it!)
  const coat = buildSkinnedClothSurface(
    skeleton,
    [
      {
        y: 1.41,
        zOffset: -0.015,
        rx: 0.204,
        rzFront: 0.148,
        rzBack: 0.174,
        startAngle: coatOpen * 0.65,
        endAngle: Math.PI * 2 - coatOpen * 0.65,
        foldAmp: 0.005,
        foldFreq: 8,
        mode: 'torso',
        spineWeights: [['DEF-spine.003', 0.85], ['DEF-spine.002', 0.15]],
      },
      {
        y: 1.24,
        zOffset: -0.01,
        rx: 0.184,
        rzFront: 0.146,
        rzBack: 0.166,
        startAngle: coatOpen * 0.6,
        endAngle: Math.PI * 2 - coatOpen * 0.6,
        foldAmp: 0.006,
        foldFreq: 8,
        mode: 'torso',
        spineWeights: [['DEF-spine.002', 0.78], ['DEF-spine.003', 0.22]],
      },
      {
        y: 1.07,
        zOffset: -0.005,
        rx: 0.166,
        rzFront: 0.142,
        rzBack: 0.138,
        startAngle: coatOpen * 0.7,
        endAngle: Math.PI * 2 - coatOpen * 0.7,
        foldAmp: 0.007,
        foldFreq: 9,
        mode: 'hips',
        spineWeights: [['DEF-spine.001', 0.55], ['DEF-hips', 0.45]],
      },
      {
        y: 0.90,
        zOffset: -0.012,
        rx: 0.206,
        rzFront: 0.155,
        rzBack: 0.168,
        startAngle: coatOpen * 0.9,
        endAngle: Math.PI * 2 - coatOpen * 0.9,
        foldAmp: 0.012,
        foldFreq: 10,
        mode: 'legs',
        spineWeights: [['DEF-hips', 1.0]],
        leftLegBone: 'DEF-thigh.L',
        rightLegBone: 'DEF-thigh.R',
        legBlend: 0.42,
      },
      {
        y: 0.65,
        zOffset: -0.025,
        rx: 0.252,
        rzFront: 0.184,
        rzBack: 0.222,
        startAngle: coatOpen * 1.15,
        endAngle: Math.PI * 2 - coatOpen * 1.15,
        foldAmp: 0.018,
        foldFreq: 10,
        mode: 'legs',
        spineWeights: [['DEF-hips', 1.0]],
        leftLegBone: 'DEF-thigh.L',
        rightLegBone: 'DEF-thigh.R',
        legBlend: 0.68,
      },
      {
        y: 0.42,
        zOffset: -0.042,
        rx: 0.29,
        rzFront: 0.21,
        rzBack: 0.268,
        startAngle: coatOpen * 1.35,
        endAngle: Math.PI * 2 - coatOpen * 1.35,
        foldAmp: 0.022,
        foldFreq: 10,
        mode: 'legs',
        spineWeights: [['DEF-hips', 1.0]],
        leftLegBone: 'DEF-shin.L',
        rightLegBone: 'DEF-shin.R',
        legBlend: 0.74,
      },
      {
        y: 0.24,
        zOffset: -0.056,
        rx: 0.318,
        rzFront: 0.23,
        rzBack: 0.30,
        startAngle: coatOpen * 1.48,
        endAngle: Math.PI * 2 - coatOpen * 1.48,
        foldAmp: 0.024,
        foldFreq: 10,
        mode: 'legs',
        spineWeights: [['DEF-hips', 1.0]],
        leftLegBone: 'DEF-shin.L',
        rightLegBone: 'DEF-shin.R',
        legBlend: 0.8,
      },
    ],
    26,
    clothMat,
    2.4,
    2.2
  );
  coat.castShadow = castShadow;
  coat.receiveShadow = true;
  meshes.push(coat);

  // 2. Continuous embroidered violet-silver hem skirt band directly continuing from y=0.24 down to y=0.205 (ZERO overlap / z-fighting!)
  const hemTrim = buildSkinnedClothSurface(
    skeleton,
    [
      {
        y: 0.24,
        zOffset: -0.056,
        rx: 0.318,
        rzFront: 0.23,
        rzBack: 0.30,
        startAngle: coatOpen * 1.48,
        endAngle: Math.PI * 2 - coatOpen * 1.48,
        foldAmp: 0.024,
        foldFreq: 10,
        mode: 'legs',
        spineWeights: [['DEF-hips', 1.0]],
        leftLegBone: 'DEF-shin.L',
        rightLegBone: 'DEF-shin.R',
        legBlend: 0.8,
      },
      {
        y: 0.205,
        zOffset: -0.059,
        rx: 0.324,
        rzFront: 0.234,
        rzBack: 0.306,
        startAngle: coatOpen * 1.5,
        endAngle: Math.PI * 2 - coatOpen * 1.5,
        foldAmp: 0.025,
        foldFreq: 10,
        mode: 'legs',
        spineWeights: [['DEF-hips', 1.0]],
        leftLegBone: 'DEF-shin.L',
        rightLegBone: 'DEF-shin.R',
        legBlend: 0.82,
      },
    ],
    26,
    embroideryMat,
    2.4,
    0.2
  );
  meshes.push(hemTrim);

  // 3. Broad layered Battlemage Shoulder Mantle & Structured Gothic Collar
  const mantle = buildSkinnedClothSurface(
    skeleton,
    [
      {
        y: 1.59,
        zOffset: -0.032,
        rx: 0.165,
        rzFront: 0.12,
        rzBack: 0.155,
        startAngle: 0.48,
        endAngle: Math.PI * 2 - 0.48,
        foldAmp: 0.004,
        foldFreq: 6,
        mode: 'torso',
        spineWeights: [['DEF-neck', 0.42], ['DEF-spine.003', 0.58]],
      },
      {
        y: 1.48,
        zOffset: -0.024,
        rx: 0.232,
        rzFront: 0.164,
        rzBack: 0.19,
        startAngle: 0.24,
        endAngle: Math.PI * 2 - 0.24,
        foldAmp: 0.008,
        foldFreq: 8,
        mode: 'torso',
        spineWeights: [['DEF-spine.003', 0.9], ['DEF-neck', 0.1]],
      },
      {
        y: 1.36,
        zOffset: -0.032,
        rx: 0.315,
        rzFront: 0.188,
        rzBack: 0.235,
        startAngle: 0.34,
        endAngle: Math.PI * 2 - 0.34,
        foldAmp: 0.014,
        foldFreq: 9,
        mode: 'torso',
        spineWeights: [['DEF-spine.003', 0.8], ['DEF-spine.002', 0.2]],
      },
      {
        y: 1.21,
        zOffset: -0.052,
        rx: 0.33,
        rzFront: 0.175,
        rzBack: 0.262,
        startAngle: 0.58,
        endAngle: Math.PI * 2 - 0.58,
        foldAmp: 0.018,
        foldFreq: 9,
        mode: 'torso',
        spineWeights: [['DEF-spine.002', 0.68], ['DEF-spine.003', 0.32]],
      },
      {
        y: 1.05,
        zOffset: -0.08,
        rx: 0.27,
        rzFront: 0.12,
        rzBack: 0.28,
        startAngle: 1.15,
        endAngle: Math.PI * 2 - 1.15,
        foldAmp: 0.02,
        foldFreq: 8,
        mode: 'torso',
        spineWeights: [['DEF-spine.002', 0.55], ['DEF-spine.001', 0.45]],
      },
    ],
    24,
    clothMat,
    2.2,
    1.1
  );
  mantle.castShadow = castShadow;
  mantle.receiveShadow = true;
  meshes.push(mantle);

  // 4. Dark quilted leather battlemage waist sash/corset (replaces bright chrome cylinder!)
  const corset = buildSkinnedClothSurface(
    skeleton,
    [
      {
        y: 1.14,
        zOffset: -0.005,
        rx: 0.172,
        rzFront: 0.15,
        rzBack: 0.145,
        startAngle: -Math.PI,
        endAngle: Math.PI,
        foldAmp: 0.002,
        foldFreq: 6,
        mode: 'torso',
        spineWeights: [['DEF-spine.001', 0.72], ['DEF-spine.002', 0.28]],
      },
      {
        y: 1.01,
        zOffset: -0.006,
        rx: 0.188,
        rzFront: 0.156,
        rzBack: 0.152,
        startAngle: -Math.PI,
        endAngle: Math.PI,
        foldAmp: 0.002,
        foldFreq: 6,
        mode: 'hips',
        spineWeights: [['DEF-hips', 0.72], ['DEF-spine.001', 0.28]],
      },
    ],
    20,
    underclothMat,
    2.2,
    0.55
  );
  corset.receiveShadow = true;
  meshes.push(corset);

  return meshes;
}

/**
 * Attaches sculpted dark-fantasy Assassin layered graphite armor, asymmetric pauldrons,
 * forearm vambraces, dorsal spine rune-guard, hip belt buckle & scabbards, and shin greaves.
 */
export function attachAssassinArmorPieces(
  findBone: (name: string) => THREE.Bone | null,
  armorMat: THREE.Material,
  leatherMat: THREE.Material,
  trimMat: THREE.Material,
  runeMat: THREE.Material,
  castShadow: boolean
): void {
  const spine3 = findBone('DEF-spine.003');
  const hips = findBone('DEF-hips');
  const upperArmL = findBone('DEF-upper_arm.L');
  const upperArmR = findBone('DEF-upper_arm.R');
  const forearmL = findBone('DEF-forearm.L');
  const forearmR = findBone('DEF-forearm.R');
  const shinL = findBone('DEF-shin.L');
  const shinR = findBone('DEF-shin.R');

  // 1. Dorsal armored spine-plate + subtle cyan rune spine (crisp 3rd-person visual anchor!)
  if (spine3) {
    const dorsalPlateShape = new THREE.Shape();
    dorsalPlateShape.moveTo(0, 0.145);
    dorsalPlateShape.lineTo(0.12, 0.095);
    dorsalPlateShape.lineTo(0.088, -0.085);
    dorsalPlateShape.lineTo(0, -0.155);
    dorsalPlateShape.lineTo(-0.088, -0.085);
    dorsalPlateShape.lineTo(-0.12, 0.095);
    dorsalPlateShape.closePath();

    const plateGeo = new THREE.ExtrudeGeometry(dorsalPlateShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    const dorsalPlate = new THREE.Mesh(plateGeo, armorMat);
    dorsalPlate.position.set(0, 0.025, -0.175);
    dorsalPlate.castShadow = castShadow;
    spine3.add(dorsalPlate);

    const spineRune = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.21, 0.014), runeMat);
    spineRune.position.set(0, 0.018, -0.188);
    spine3.add(spineRune);

    const dorsalDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), runeMat);
    dorsalDiamond.scale.set(0.78, 1.35, 0.35);
    dorsalDiamond.position.set(0, 0.08, -0.19);
    spine3.add(dorsalDiamond);

    // Sculpted layered chest cuirass (+Z front)
    const chestPlate = new THREE.Mesh(plateGeo, armorMat);
    chestPlate.scale.set(1.06, 0.94, 0.9);
    chestPlate.position.set(0, 0.015, 0.116);
    spine3.add(chestPlate);

    const chestRune = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.15, 0.012), runeMat);
    chestRune.position.set(0, 0.025, 0.146);
    spine3.add(chestRune);
  }

  // 2. Layered Asymmetric Assassin Pauldrons (bold tiered left shoulder guard, sleek right guard)
  const buildLayeredPauldron = (isLeft: boolean) => {
    const g = new THREE.Group();
    // In UAL upperArm local space: +Y goes along arm; top-of-shoulder is -X on Left, +X on Right
    const upDir = isLeft ? -1 : 1;
    const layers = isLeft ? 3 : 2;
    for (let i = 0; i < layers; i++) {
      const r = 0.088 - i * 0.007;
      const geo = new THREE.CylinderGeometry(r * 0.85, r * 1.15, 0.088, 10, 1, false, -Math.PI * 0.65, Math.PI * 1.3);
      const plate = new THREE.Mesh(geo, i === 0 ? armorMat : trimMat);
      plate.position.set(upDir * (0.032 - i * 0.005), 0.03 + i * 0.056, 0);
      plate.rotation.y = isLeft ? -Math.PI / 2 : Math.PI / 2;
      plate.rotation.z = upDir * (0.2 + i * 0.06);
      plate.castShadow = castShadow;
      g.add(plate);
    }
    const runeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.1, 0.012), runeMat);
    runeTrim.position.set(upDir * 0.092, 0.06, -0.015);
    g.add(runeTrim);
    return g;
  };
  if (upperArmL) upperArmL.add(buildLayeredPauldron(true));
  if (upperArmR) upperArmR.add(buildLayeredPauldron(false));

  // 3. Sculpted tapered forearm vambraces with inlaid cyan rune strip
  const buildVambrace = (isLeft: boolean) => {
    const g = new THREE.Group();
    const outDir = isLeft ? -1 : 1;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.064, 0.2, 10), armorMat);
    cuff.position.set(0, 0.145, 0);
    cuff.castShadow = castShadow;
    g.add(cuff);
    const guardRidge = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.175, 0.022), trimMat);
    guardRidge.position.set(outDir * 0.055, 0.145, -0.014);
    g.add(guardRidge);
    const runeLine = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.135, 0.009), runeMat);
    runeLine.position.set(outDir * 0.064, 0.145, -0.014);
    g.add(runeLine);
    return g;
  };
  if (forearmL) forearmL.add(buildVambrace(true));
  if (forearmR) forearmR.add(buildVambrace(false));

  // 4. Sculpted front belt buckle, angled hip tassets & twin crossed dagger sheaths on lower back
  if (hips) {
    const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), trimMat);
    buckle.scale.set(1.2, 0.9, 0.45);
    buckle.position.set(0, 0.105, 0.142);
    hips.add(buckle);

    for (const side of [-1, 1]) {
      const tassetShape = new THREE.Shape();
      tassetShape.moveTo(-0.048, 0);
      tassetShape.lineTo(0.048, 0);
      tassetShape.lineTo(0.062, -0.22);
      tassetShape.lineTo(0, -0.27);
      tassetShape.lineTo(-0.062, -0.22);
      tassetShape.closePath();
      const tGeo = new THREE.ExtrudeGeometry(tassetShape, {
        depth: 0.014,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 1,
      });
      const tasset = new THREE.Mesh(tGeo, armorMat);
      tasset.position.set(side * 0.185, 0.06, -0.01);
      tasset.rotation.y = side * (Math.PI / 2);
      tasset.rotation.x = 0.12;
      tasset.castShadow = castShadow;
      hips.add(tasset);

      const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.01, 0.34, 6), leatherMat);
      sheath.position.set(side * 0.04, 0.08, -0.145);
      sheath.rotation.z = side * 0.92;
      sheath.rotation.x = 0.08;
      hips.add(sheath);
    }
  }

  // 5. Tapered armored shin greaves & sculpted knee cops
  const buildGreave = () => {
    const g = new THREE.Group();
    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.074, 0.31, 9), armorMat);
    greave.position.set(0, 0.21, 0);
    greave.castShadow = castShadow;
    g.add(greave);
    const kneeCop = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 1), trimMat);
    kneeCop.scale.set(0.92, 1.15, 0.65);
    kneeCop.position.set(0, 0.035, -0.056);
    g.add(kneeCop);
    return g;
  };
  if (shinL) shinL.add(buildGreave());
  if (shinR) shinR.add(buildGreave());
}

/**
 * Attaches sculpted Battlemage dorsal Arcane Conduit Crest, flanged gothic pauldrons,
 * ornate runic gauntlets, waist clasp, and restrained orbiting violet casting rings around the hands.
 */
export function attachMageArmorPieces(
  findBone: (name: string) => THREE.Bone | null,
  armorMat: THREE.Material,
  trimMat: THREE.Material,
  runeMat: THREE.Material,
  castShadow: boolean
): THREE.Group[] {
  const spine3 = findBone('DEF-spine.003');
  const hips = findBone('DEF-hips');
  const upperArmL = findBone('DEF-upper_arm.L');
  const upperArmR = findBone('DEF-upper_arm.R');
  const forearmL = findBone('DEF-forearm.L');
  const forearmR = findBone('DEF-forearm.R');
  const handL = findBone('DEF-hand.L');
  const handR = findBone('DEF-hand.R');

  // 1. Dorsal Arcane Conduit Spine Crest (clear, regal third-person battlemage focal anchor!)
  if (spine3) {
    const crestShape = new THREE.Shape();
    crestShape.moveTo(0, 0.16);
    crestShape.lineTo(0.105, 0.09);
    crestShape.lineTo(0.058, -0.02);
    crestShape.lineTo(0.082, -0.12);
    crestShape.lineTo(0, -0.18);
    crestShape.lineTo(-0.082, -0.12);
    crestShape.lineTo(-0.058, -0.02);
    crestShape.lineTo(-0.105, 0.09);
    crestShape.closePath();

    const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
    const backCrest = new THREE.Mesh(crestGeo, trimMat);
    backCrest.position.set(0, 0.03, -0.242);
    backCrest.castShadow = castShadow;
    spine3.add(backCrest);

    const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.034, 0), runeMat);
    coreCrystal.scale.set(0.75, 1.45, 0.45);
    coreCrystal.position.set(0, 0.03, -0.26);
    spine3.add(coreCrystal);

    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.007, 6, 18), runeMat);
    haloRing.position.set(0, 0.03, -0.256);
    spine3.add(haloRing);

    // Front armored gorget & violet rune brooch
    const frontCrest = new THREE.Mesh(crestGeo, armorMat);
    frontCrest.scale.set(0.92, 0.84, 0.85);
    frontCrest.position.set(0, 0.02, 0.145);
    spine3.add(frontCrest);

    const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), runeMat);
    chestGem.scale.set(0.8, 1.25, 0.45);
    chestGem.position.set(0, 0.04, 0.168);
    spine3.add(chestGem);
  }

  if (hips) {
    const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), trimMat);
    clasp.scale.set(1.15, 1.25, 0.45);
    clasp.position.set(0, 0.11, 0.155);
    hips.add(clasp);

    const claspGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), runeMat);
    claspGem.scale.set(0.75, 1.2, 0.45);
    claspGem.position.set(0, 0.11, 0.174);
    hips.add(claspGem);
  }

  // 2. Symmetric Flanged Gothic Battlemage Pauldrons
  const buildMagePauldron = (isLeft: boolean) => {
    const g = new THREE.Group();
    const upDir = isLeft ? -1 : 1;
    const mainPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.084, 0.122, 0.14, 10, 1, false, -Math.PI * 0.72, Math.PI * 1.44),
      armorMat
    );
    mainPlate.position.set(upDir * 0.038, 0.055, 0);
    mainPlate.rotation.y = isLeft ? -Math.PI / 2 : Math.PI / 2;
    mainPlate.rotation.z = upDir * 0.22;
    mainPlate.castShadow = castShadow;
    g.add(mainPlate);

    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.095, 0.045);
    finShape.lineTo(0.145, 0.012);
    finShape.lineTo(0.04, -0.06);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.01,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 1,
    });
    const fin = new THREE.Mesh(finGeo, trimMat);
    fin.position.set(upDir * 0.11, 0.02, -0.005);
    fin.rotation.z = isLeft ? Math.PI * 0.85 : 0.15;
    g.add(fin);

    const runeArc = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.007, 6, 14, Math.PI), runeMat);
    runeArc.position.set(upDir * 0.045, 0.06, 0);
    runeArc.rotation.y = isLeft ? -Math.PI / 2 : Math.PI / 2;
    g.add(runeArc);
    return g;
  };
  if (upperArmL) upperArmL.add(buildMagePauldron(true));
  if (upperArmR) upperArmR.add(buildMagePauldron(false));

  // 3. Ornate Battlemage Runic Gauntlets
  const buildRunicGauntlet = () => {
    const g = new THREE.Group();
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.074, 0.21, 10), armorMat);
    cuff.position.set(0, 0.145, 0);
    cuff.castShadow = castShadow;
    g.add(cuff);
    const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.008, 6, 16), trimMat);
    band1.rotation.x = Math.PI / 2;
    band1.position.set(0, 0.08, 0);
    g.add(band1);
    const runeBand = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.007, 6, 16), runeMat);
    runeBand.rotation.x = Math.PI / 2;
    runeBand.position.set(0, 0.21, 0);
    g.add(runeBand);
    return g;
  };
  if (forearmL) forearmL.add(buildRunicGauntlet());
  if (forearmR) forearmR.add(buildRunicGauntlet());

  // 4. Restrained Arcane Casting Wrist-Focuses encircling DEF-handL/R
  const focuses: THREE.Group[] = [];
  const buildArcaneWristFocus = () => {
    const focus = new THREE.Group();
    const outerSigil = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.008, 6, 22), runeMat);
    focus.add(outerSigil);
    const hexSeal = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.006, 6, 6), trimMat);
    focus.add(hexSeal);
    // Align circle perpendicular to the hand (+Y axis points along fingers)
    focus.rotation.x = Math.PI / 2;
    focus.position.set(0, 0.048, 0);
    return focus;
  };

  if (handL) {
    const fl = buildArcaneWristFocus();
    handL.add(fl);
    focuses.push(fl);
  }
  if (handR) {
    const fr = buildArcaneWristFocus();
    handR.add(fr);
    focuses.push(fr);
  }

  return focuses;
}
