import * as THREE from 'three';

export interface PhaseBladeVisual {
  readonly group: THREE.Group;
  update: (dt: number, elapsed: number, attackIntensity?: number) => void;
  dispose: () => void;
}

export interface VoidBowVisual {
  readonly group: THREE.Group;
  setDrawRatio: (ratio: number) => void;
  update: (dt: number, elapsed: number, firingGlow?: number) => void;
  dispose: () => void;
}

export interface ResonanceStaffVisual {
  readonly group: THREE.Group;
  update: (dt: number, elapsed: number, castIntensity?: number) => void;
  dispose: () => void;
}

function createEnergyShaderMaterial(
  coreHex: number,
  midHex: number,
  edgeHex: number,
  flowSpeed = 5.5
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBoost: { value: 0 },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uMidColor: { value: new THREE.Color(midHex) },
      uEdgeColor: { value: new THREE.Color(edgeHex) },
      uFlowSpeed: { value: flowSpeed },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoost;
      uniform vec3 uCoreColor;
      uniform vec3 uMidColor;
      uniform vec3 uEdgeColor;
      uniform float uFlowSpeed;
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewDir))), 1.75);
        float pulseA = sin(vLocalPos.y * 22.0 - uTime * uFlowSpeed) * 0.5 + 0.5;
        float pulseB = sin(vLocalPos.y * 44.0 + vLocalPos.x * 26.0 - uTime * (uFlowSpeed * 1.65)) * 0.5 + 0.5;
        float vein = smoothstep(0.55, 0.94, pulseA * 0.6 + pulseB * 0.4);

        vec3 col = mix(uCoreColor, uMidColor, clamp(0.45 + vein * 0.55, 0.0, 1.0));
        col = mix(col, uEdgeColor, clamp(fresnel * 0.85 + vein * 0.35 + uBoost * 0.4, 0.0, 1.0));
        col *= (1.18 + uBoost * 0.52);

        gl_FragColor = vec4(col, 0.96);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function createDarkMetalMaterial(colorHex = 0x1d222c, roughness = 0.28, metalness = 0.86): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness,
    metalness,
  });
}

function createBrushedAlloyMaterial(colorHex = 0xa8b8cc, roughness = 0.22, metalness = 0.82): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness,
    metalness,
  });
}

function createCelOutlineMesh(geo: THREE.BufferGeometry, thickness = 1.055): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x090b10,
    side: THREE.BackSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(thickness);
  return mesh;
}

// ============================================================================
// 1. PHASE BLADE — Sleek Futuristic Violet Plasma Katana / Odachi
// Reference sheet: Dark wrapped katana hilt, compact angular obsidian tsuba,
// gracefully curved obsidian dorsal spine + blazing electric-violet plasma blade
// with white-hot razor edge and floating phase motes.
// ============================================================================
export function buildPhaseBladeVisual(castShadow = true): PhaseBladeVisual {
  const group = new THREE.Group();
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

  // Seated naturally in right-hand palm socket: +Y blade exits thumb (+Z), +X cutting edge faces knuckles (+Y)
  const weaponBody = new THREE.Group();
  weaponBody.position.set(-0.015, 0.068, 0.012);
  weaponBody.rotation.set(Math.PI * 0.5, Math.PI * 0.5, 0);
  group.add(weaponBody);

  const obsidianMat = trackMat(createDarkMetalMaterial(0x161922, 0.3, 0.88));
  const gripMat = trackMat(createDarkMetalMaterial(0x232634, 0.72, 0.22));
  const silverMat = trackMat(createBrushedAlloyMaterial(0xbecae0, 0.2, 0.88));
  const violetGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      toneMapped: false,
    })
  );
  const plasmaMat = trackMat(createEnergyShaderMaterial(0x581c87, 0xa855f7, 0xfaf5ff, 7.2));
  const edgeAuraMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe879f9,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    })
  );

  // 1. Katana Tsuka (oval ergonomic grip with diamond-ring wraps & beveled pommel)
  const gripGeo = trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.30, 8));
  gripGeo.scale(1.18, 1.0, 0.82);
  const gripMesh = new THREE.Mesh(gripGeo, gripMat);
  gripMesh.position.y = -0.04;
  gripMesh.castShadow = castShadow;
  weaponBody.add(gripMesh);

  for (let i = 0; i < 6; i++) {
    const ringGeo = trackGeo(new THREE.TorusGeometry(0.0165, 0.0032, 6, 12));
    ringGeo.scale(1.15, 0.84, 1.0);
    const ring = new THREE.Mesh(ringGeo, i % 2 === 0 ? obsidianMat : silverMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.14;
    ring.position.y = -0.15 + i * 0.045;
    weaponBody.add(ring);
  }

  // Techwear Pommel (Kashira) with subtle violet power cell
  const pommelGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.015, 0.042, 6));
  const pommel = new THREE.Mesh(pommelGeo, obsidianMat);
  pommel.position.y = -0.205;
  weaponBody.add(pommel);

  const pommelGlowGeo = trackGeo(new THREE.OctahedronGeometry(0.012, 0));
  const pommelGlow = new THREE.Mesh(pommelGlowGeo, violetGlowMat);
  pommelGlow.position.y = -0.23;
  weaponBody.add(pommelGlow);

  // 2. Angular Sci-Fi Tsuba (Handguard) with silver chamfer & violet vents
  const tsubaShape = new THREE.Shape();
  tsubaShape.moveTo(-0.056, -0.022);
  tsubaShape.lineTo(0.062, -0.022);
  tsubaShape.lineTo(0.072, 0.0);
  tsubaShape.lineTo(0.052, 0.024);
  tsubaShape.lineTo(-0.048, 0.024);
  tsubaShape.lineTo(-0.066, 0.0);
  tsubaShape.closePath();

  const tsubaGeo = trackGeo(
    new THREE.ExtrudeGeometry(tsubaShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    })
  );
  tsubaGeo.center();
  tsubaGeo.rotateX(Math.PI * 0.5);
  const tsuba = new THREE.Mesh(tsubaGeo, obsidianMat);
  tsuba.position.y = 0.116;
  tsuba.castShadow = castShadow;
  weaponBody.add(tsuba);

  const habakiGeo = trackGeo(new THREE.BoxGeometry(0.042, 0.058, 0.024));
  const habaki = new THREE.Mesh(habakiGeo, silverMat);
  habaki.position.set(0.002, 0.148, 0);
  weaponBody.add(habaki);

  // Violet emitter notch on habaki
  const emitterCoreGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.036, 0.028));
  const emitterCore = new THREE.Mesh(emitterCoreGeo, violetGlowMat);
  emitterCore.position.set(0.012, 0.15, 0);
  weaponBody.add(emitterCore);

  // 3. Curved Obsidian Dorsal Spine (Mune) — sleek subtle katana sori curvature
  const spineShape = new THREE.Shape();
  spineShape.moveTo(-0.018, 0.16);
  spineShape.quadraticCurveTo(-0.026, 0.62, -0.012, 1.08);
  spineShape.lineTo(0.002, 1.18);
  spineShape.lineTo(0.006, 1.07);
  spineShape.quadraticCurveTo(-0.004, 0.62, 0.002, 0.16);
  spineShape.closePath();

  const spineGeo = trackGeo(
    new THREE.ExtrudeGeometry(spineShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.0025,
      bevelSegments: 2,
    })
  );
  spineGeo.translate(0, 0, -0.006);
  const spineMesh = new THREE.Mesh(spineGeo, obsidianMat);
  spineMesh.castShadow = castShadow;
  weaponBody.add(spineMesh);

  // 4. Blazing Electric-Violet Plasma Cutting Blade (Ha)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.0, 0.165);
  bladeShape.quadraticCurveTo(-0.006, 0.62, 0.005, 1.08);
  bladeShape.lineTo(0.026, 1.24); // Razor katana kissaki tip!
  bladeShape.quadraticCurveTo(0.044, 1.11, 0.038, 0.96);
  bladeShape.quadraticCurveTo(0.028, 0.58, 0.034, 0.165);
  bladeShape.closePath();

  const bladeGeo = trackGeo(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.007,
      bevelEnabled: true,
      bevelThickness: 0.0025,
      bevelSize: 0.002,
      bevelSegments: 2,
    })
  );
  bladeGeo.translate(0, 0, -0.0035);
  const bladeMesh = new THREE.Mesh(bladeGeo, plasmaMat);
  weaponBody.add(bladeMesh);

  // Razor white-violet outer plasma halo
  const auraMesh = new THREE.Mesh(bladeGeo, edgeAuraMat);
  auraMesh.scale.set(1.22, 1.02, 2.2);
  auraMesh.position.x = 0.004;
  weaponBody.add(auraMesh);

  // Crisp hot-white razor filament along the cutting edge
  const edgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.035, 0.17, 0),
    new THREE.Vector3(0.030, 0.56, 0),
    new THREE.Vector3(0.040, 0.98, 0),
    new THREE.Vector3(0.026, 1.24, 0),
  ]);
  const edgeTubeGeo = trackGeo(new THREE.TubeGeometry(edgeCurve, 20, 0.0048, 5, false));
  const whiteEdgeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    })
  );
  const edgeTube = new THREE.Mesh(edgeTubeGeo, whiteEdgeMat);
  weaponBody.add(edgeTube);

  // 5. Orbiting Phase Spark Motes along blade length
  const moteGeo = trackGeo(new THREE.OctahedronGeometry(0.011, 0));
  const motes: Array<{ mesh: THREE.Mesh; phase: number; yBase: number }> = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(moteGeo, i % 2 === 0 ? whiteEdgeMat : violetGlowMat);
    weaponBody.add(m);
    motes.push({ mesh: m, phase: i * 1.35, yBase: 0.28 + i * 0.2 });
  }

  return {
    group,
    update: (_dt, elapsed, attackIntensity = 0) => {
      plasmaMat.uniforms.uTime.value = elapsed;
      plasmaMat.uniforms.uBoost.value = attackIntensity;
      edgeAuraMat.opacity = 0.34 + Math.sin(elapsed * 9.0) * 0.08 + attackIntensity * 0.35;
      for (let i = 0; i < motes.length; i++) {
        const mt = motes[i];
        const t = ((elapsed * (1.2 + attackIntensity * 1.6) + mt.phase) % 1.0);
        const y = 0.22 + t * 0.98;
        const swirl = elapsed * 4.5 + mt.phase * 2.0;
        mt.mesh.position.set(0.02 + Math.cos(swirl) * 0.032, y, Math.sin(swirl) * 0.028);
        const sc = Math.sin(t * Math.PI) * (0.75 + attackIntensity * 0.55);
        mt.mesh.scale.setScalar(Math.max(0.001, sc));
        mt.mesh.rotation.y = swirl;
      }
    },
    dispose: () => {
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
    },
  };
}

// ============================================================================
// 2. VOID BOW — High-Tech Angular Silver/Cyan Recurve Energy Bow + Void Arrow
// Reference sheet: Sleek metallic silver & obsidian recurve limbs with cyan
// energy conduits, glowing cyan-violet holographic bowstring, and a crackling
// violet void-energy arrow nocked at center.
// ============================================================================
export function buildVoidBowVisual(castShadow = true): VoidBowVisual {
  const group = new THREE.Group();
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

  // Left-hand archer grip orientation: +Y upper limb -> hand +Z (thumb up), +Z arrow aim -> hand +Y (fingers forward)
  const bowRoot = new THREE.Group();
  bowRoot.position.set(0.018, 0.072, 0.016);
  bowRoot.rotation.set(Math.PI * 0.5, Math.PI, 0);
  group.add(bowRoot);

  const silverMat = trackMat(createBrushedAlloyMaterial(0xcbd5e1, 0.22, 0.85));
  const darkAlloyMat = trackMat(createDarkMetalMaterial(0x1b202b, 0.32, 0.86));
  const cyanPlasmaMat = trackMat(createEnergyShaderMaterial(0x0284c7, 0x38e8f2, 0xe0faff, 6.2));
  const violetArrowMat = trackMat(createEnergyShaderMaterial(0x6d28d9, 0xc084fc, 0xffffff, 8.5));
  const stringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x67f5ff,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const violetSparkMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xd946ef,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );

  // 1. Sculpted Central Tactical Riser Grip
  const riserGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.28, 0.056));
  const riser = new THREE.Mesh(riserGeo, darkAlloyMat);
  riser.castShadow = castShadow;
  bowRoot.add(riser);

  // Arrow rest + luminous cyan sight bracket
  const restGeo = trackGeo(new THREE.BoxGeometry(0.048, 0.04, 0.095));
  const rest = new THREE.Mesh(restGeo, silverMat);
  rest.position.set(0, 0.045, 0.032);
  bowRoot.add(rest);

  const sightRingGeo = trackGeo(new THREE.TorusGeometry(0.032, 0.0045, 6, 16));
  const sightRing = new THREE.Mesh(sightRingGeo, cyanPlasmaMat);
  sightRing.position.set(0.026, 0.05, 0.068);
  bowRoot.add(sightRing);

  // 2. Sculpted Recurve Upper & Lower Limbs (mirrored ExtrudeGeometry)
  const limbShape = new THREE.Shape();
  limbShape.moveTo(0.0, 0.11);
  limbShape.lineTo(0.058, 0.14);
  limbShape.quadraticCurveTo(0.095, 0.34, 0.015, 0.56);
  limbShape.quadraticCurveTo(-0.045, 0.68, -0.145, 0.72); // crisp recurve tip sweeping back!
  limbShape.lineTo(-0.165, 0.685);
  limbShape.quadraticCurveTo(-0.068, 0.62, -0.025, 0.51);
  limbShape.quadraticCurveTo(0.038, 0.34, 0.012, 0.14);
  limbShape.closePath();

  const limbGeo = trackGeo(
    new THREE.ExtrudeGeometry(limbShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 2,
    })
  );
  limbGeo.translate(0, 0, -0.013);
  // Rotate so limb curves in Y-Z plane (forward is +Z, up is +Y)
  limbGeo.rotateY(-Math.PI * 0.5);

  const energyStripShape = new THREE.Shape();
  energyStripShape.moveTo(0.026, 0.16);
  energyStripShape.quadraticCurveTo(0.072, 0.34, 0.002, 0.55);
  energyStripShape.lineTo(-0.14, 0.705);
  energyStripShape.lineTo(-0.148, 0.692);
  energyStripShape.lineTo(-0.012, 0.54);
  energyStripShape.quadraticCurveTo(0.052, 0.34, 0.016, 0.16);
  energyStripShape.closePath();

  const energyStripGeo = trackGeo(
    new THREE.ExtrudeGeometry(energyStripShape, {
      depth: 0.032,
      bevelEnabled: false,
    })
  );
  energyStripGeo.translate(0, 0, -0.016);
  energyStripGeo.rotateY(-Math.PI * 0.5);

  for (const sign of [1, -1] as const) {
    const limbGrp = new THREE.Group();
    limbGrp.scale.y = sign;

    const metalLimb = new THREE.Mesh(limbGeo, silverMat);
    metalLimb.castShadow = castShadow;
    limbGrp.add(metalLimb);

    const outline = createCelOutlineMesh(limbGeo, 1.045);
    ownedMats.push(outline.material as THREE.Material);
    limbGrp.add(outline);

    const cyanVein = new THREE.Mesh(energyStripGeo, cyanPlasmaMat);
    limbGrp.add(cyanVein);

    // Dark armored knee plate midway along limb
    const guardGeo = trackGeo(new THREE.BoxGeometry(0.044, 0.12, 0.068));
    const guard = new THREE.Mesh(guardGeo, darkAlloyMat);
    guard.position.set(0, 0.29, 0.052);
    guard.rotation.x = -0.22;
    limbGrp.add(guard);

    // Glowing cyan energy emitter crystal at limb tip
    const tipCrystalGeo = trackGeo(new THREE.OctahedronGeometry(0.026, 0));
    tipCrystalGeo.scale(0.8, 1.5, 0.8);
    const tipCrystal = new THREE.Mesh(tipCrystalGeo, cyanPlasmaMat);
    tipCrystal.position.set(0, 0.70, -0.155);
    limbGrp.add(tipCrystal);

    bowRoot.add(limbGrp);
  }

  // 3. Dynamic Holographic Bowstring (2 segments meeting at nock point so pulling draws a realistic V!)
  const stringSegGeo = trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 1.0, 6));
  const upperString = new THREE.Mesh(stringSegGeo, stringMat);
  const lowerString = new THREE.Mesh(stringSegGeo, stringMat);
  bowRoot.add(upperString, lowerString);

  // 4. Crackling Violet Void-Energy Arrow (moves backward smoothly with drawRatio!)
  const arrowGroup = new THREE.Group();
  bowRoot.add(arrowGroup);

  const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.76, 6));
  shaftGeo.rotateX(Math.PI * 0.5);
  const shaft = new THREE.Mesh(shaftGeo, violetArrowMat);
  shaft.position.set(0, 0.045, 0.22);
  arrowGroup.add(shaft);

  // Razor crystal broadhead tip
  const headGeo = trackGeo(new THREE.ConeGeometry(0.026, 0.14, 4));
  headGeo.rotateX(Math.PI * 0.5);
  const head = new THREE.Mesh(headGeo, violetArrowMat);
  head.position.set(0, 0.045, 0.64);
  arrowGroup.add(head);

  // Holographic fletching vanes (3 fins)
  const vaneGeo = trackGeo(new THREE.BoxGeometry(0.004, 0.042, 0.11));
  for (let i = 0; i < 3; i++) {
    const vane = new THREE.Mesh(vaneGeo, violetSparkMat);
    const ang = (i / 3) * Math.PI * 2;
    vane.position.set(Math.sin(ang) * 0.02, 0.045 + Math.cos(ang) * 0.02, -0.11);
    vane.rotation.z = -ang;
    arrowGroup.add(vane);
  }

  // Orbiting violet energy sparks around the nocked arrowhead
  const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.016, 0));
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(sparkGeo, i % 2 === 0 ? violetSparkMat : stringMat);
    arrowGroup.add(sp);
    sparks.push(sp);
  }

  let drawRatio = 0.18;
  const _topTip = new THREE.Vector3(0, 0.70, -0.155);
  const _botTip = new THREE.Vector3(0, -0.70, -0.155);
  const _nock = new THREE.Vector3(0, 0.045, -0.16);
  const _mid = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);

  const syncStringAndArrow = () => {
    const pullZ = -0.16 - drawRatio * 0.34;
    _nock.set(0, 0.045, pullZ);

    // Upper string segment
    _mid.copy(_topTip).add(_nock).multiplyScalar(0.5);
    _dir.copy(_nock).sub(_topTip);
    const lenTop = _dir.length();
    upperString.position.copy(_mid);
    upperString.scale.set(1, lenTop, 1);
    upperString.quaternion.setFromUnitVectors(_up, _dir.normalize());

    // Lower string segment
    _mid.copy(_botTip).add(_nock).multiplyScalar(0.5);
    _dir.copy(_nock).sub(_botTip);
    const lenBot = _dir.length();
    lowerString.position.copy(_mid);
    lowerString.scale.set(1, lenBot, 1);
    lowerString.quaternion.setFromUnitVectors(_up, _dir.normalize());

    // Slide arrow smoothly with draw
    arrowGroup.position.z = pullZ + 0.16;
  };
  syncStringAndArrow();

  return {
    group,
    setDrawRatio: (ratio: number) => {
      drawRatio = Math.max(0, Math.min(1, ratio));
      syncStringAndArrow();
    },
    update: (_dt, elapsed, firingGlow = 0) => {
      cyanPlasmaMat.uniforms.uTime.value = elapsed;
      cyanPlasmaMat.uniforms.uBoost.value = drawRatio * 0.7 + firingGlow;
      violetArrowMat.uniforms.uTime.value = elapsed;
      violetArrowMat.uniforms.uBoost.value = drawRatio * 0.9 + firingGlow;
      stringMat.opacity = 0.78 + drawRatio * 0.22;

      for (let i = 0; i < sparks.length; i++) {
        const ang = elapsed * (5.2 + drawRatio * 6.0) + i * (Math.PI * 0.5);
        const r = 0.055 + (1 - drawRatio) * 0.025;
        sparks[i].position.set(
          Math.cos(ang) * r,
          0.045 + Math.sin(ang) * r,
          0.32 + Math.sin(elapsed * 7 + i) * 0.14
        );
        sparks[i].rotation.y = ang;
        sparks[i].scale.setScalar(0.7 + drawRatio * 0.65);
      }
    },
    dispose: () => {
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
    },
  };
}

// ============================================================================
// 3. RESONANCE STAFF — Urban-Arcane Titanium Staff with Gyroscopic Violet Halo
// Reference sheet: Long dark-titanium segmented shaft with glowing amethyst bands,
// crowned by counter-rotating concentric gyroscopic rings orbiting a blazing
// amethyst-violet energy crystal core with crackling sparks.
// ============================================================================
export function buildResonanceStaffVisual(castShadow = true): ResonanceStaffVisual {
  const group = new THREE.Group();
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

  const staffRoot = new THREE.Group();
  staffRoot.position.set(-0.015, 0.068, 0.014);
  staffRoot.rotation.set(Math.PI * 0.5, 0, -0.06);
  group.add(staffRoot);

  const titaniumMat = trackMat(createDarkMetalMaterial(0x1f2532, 0.26, 0.88));
  const silverTrimMat = trackMat(createBrushedAlloyMaterial(0xcbd5e1, 0.2, 0.88));
  const gripMat = trackMat(createDarkMetalMaterial(0x14171f, 0.78, 0.18));
  const amethystMat = trackMat(createEnergyShaderMaterial(0x581c87, 0xb855f7, 0xfdf4ff, 6.4));
  const magentaGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe879f9,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const coreWhiteMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    })
  );

  // 1. Sleek Segmented Polearm Shaft (extends both below hand and tall above hand)
  const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.018, 1.56, 10));
  const shaft = new THREE.Mesh(shaftGeo, titaniumMat);
  shaft.position.y = 0.24;
  shaft.castShadow = castShadow;
  staffRoot.add(shaft);

  // Wrapped hand-grip collar around y = 0
  const gripGeo = trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.34, 10));
  const grip = new THREE.Mesh(gripGeo, gripMat);
  grip.position.y = 0.02;
  staffRoot.add(grip);

  // Metallic accent collars + violet rune bands along shaft
  const collarYs = [-0.46, -0.15, 0.20, 0.54, 0.86];
  for (let i = 0; i < collarYs.length; i++) {
    const colGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.042, 8));
    const col = new THREE.Mesh(colGeo, i % 2 === 0 ? silverTrimMat : titaniumMat);
    col.position.y = collarYs[i];
    staffRoot.add(col);

    const runeGeo = trackGeo(new THREE.TorusGeometry(0.025, 0.004, 6, 14));
    const rune = new THREE.Mesh(runeGeo, amethystMat);
    rune.rotation.x = Math.PI * 0.5;
    rune.position.y = collarYs[i];
    staffRoot.add(rune);
  }

  // Bottom counterweight spear ferrule
  const ferruleGeo = trackGeo(new THREE.ConeGeometry(0.024, 0.14, 6));
  ferruleGeo.rotateX(Math.PI);
  const ferrule = new THREE.Mesh(ferruleGeo, silverTrimMat);
  ferrule.position.y = -0.60;
  staffRoot.add(ferrule);

  // 2. Sculpted Emitter Cradle Neck (forks upward around the gyroscopic halo)
  const cradleBaseGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.024, 0.11, 8));
  const cradleBase = new THREE.Mesh(cradleBaseGeo, silverTrimMat);
  cradleBase.position.y = 1.02;
  staffRoot.add(cradleBase);

  for (const side of [-1, 1] as const) {
    const prongGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.16, 0.028));
    const prong = new THREE.Mesh(prongGeo, titaniumMat);
    prong.position.set(side * 0.068, 1.11, 0);
    prong.rotation.z = side * -0.42;
    prong.castShadow = castShadow;
    staffRoot.add(prong);

    const prongTipGeo = trackGeo(new THREE.OctahedronGeometry(0.018, 0));
    const prongTip = new THREE.Mesh(prongTipGeo, amethystMat);
    prongTip.position.set(side * 0.105, 1.18, 0);
    staffRoot.add(prongTip);
  }

  // 3. Iconic Floating Concentric Gyroscopic Ring Halo + Pulsing Amethyst Core!
  const haloAnchor = new THREE.Group();
  haloAnchor.position.set(0, 1.32, 0);
  staffRoot.add(haloAnchor);

  // Outer notched silver-titanium & violet ring
  const outerRingGroup = new THREE.Group();
  const outerTorusGeo = trackGeo(new THREE.TorusGeometry(0.22, 0.018, 10, 28));
  const outerRing = new THREE.Mesh(outerTorusGeo, silverTrimMat);
  outerRing.castShadow = castShadow;
  outerRingGroup.add(outerRing);

  const outerGlowGeo = trackGeo(new THREE.TorusGeometry(0.22, 0.009, 8, 28));
  const outerGlow = new THREE.Mesh(outerGlowGeo, amethystMat);
  outerGlow.scale.setScalar(1.06);
  outerRingGroup.add(outerGlow);

  // 4 cardinal arcane fins protruding from outer ring (matching reference silhouette!)
  const finGeo = trackGeo(new THREE.ConeGeometry(0.026, 0.095, 4));
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, i % 2 === 0 ? silverTrimMat : amethystMat);
    fin.position.set(Math.cos(ang) * 0.265, Math.sin(ang) * 0.265, 0);
    fin.rotation.z = ang - Math.PI * 0.5;
    outerRingGroup.add(fin);
  }
  haloAnchor.add(outerRingGroup);

  // Inner counter-rotating luminous electric-violet ring
  const innerRingGroup = new THREE.Group();
  const innerTorusGeo = trackGeo(new THREE.TorusGeometry(0.145, 0.013, 8, 24));
  const innerRing = new THREE.Mesh(innerTorusGeo, amethystMat);
  innerRingGroup.add(innerRing);

  const innerHaloGeo = trackGeo(new THREE.TorusGeometry(0.145, 0.022, 6, 20));
  const innerHalo = new THREE.Mesh(innerHaloGeo, magentaGlowMat);
  innerRingGroup.add(innerHalo);
  haloAnchor.add(innerRingGroup);

  // Pulsing central faceted Amethyst Core Crystal + White-Hot Heart
  const coreGeo = trackGeo(new THREE.OctahedronGeometry(0.072, 1));
  const coreMesh = new THREE.Mesh(coreGeo, amethystMat);
  haloAnchor.add(coreMesh);

  const heartGeo = trackGeo(new THREE.OctahedronGeometry(0.036, 0));
  const heartMesh = new THREE.Mesh(heartGeo, coreWhiteMat);
  haloAnchor.add(heartMesh);

  // Orbiting crackling violet sparks around the halo
  const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.015, 0));
  const sparks: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(sparkGeo, i % 2 === 0 ? magentaGlowMat : coreWhiteMat);
    haloAnchor.add(sp);
    sparks.push(sp);
  }

  return {
    group,
    update: (_dt, elapsed, castIntensity = 0) => {
      amethystMat.uniforms.uTime.value = elapsed;
      amethystMat.uniforms.uBoost.value = castIntensity;

      const speed = 1.0 + castIntensity * 2.8;
      outerRingGroup.rotation.z = elapsed * 1.15 * speed;
      outerRingGroup.rotation.y = Math.sin(elapsed * 1.4) * 0.28;

      innerRingGroup.rotation.z = -elapsed * 2.4 * speed;
      innerRingGroup.rotation.x = Math.cos(elapsed * 2.1) * 0.55;
      innerRingGroup.rotation.y = elapsed * 1.6 * speed;

      const coreScale = 1.0 + Math.sin(elapsed * 7.5) * 0.09 + castIntensity * 0.28;
      coreMesh.scale.setScalar(coreScale);
      coreMesh.rotation.y = elapsed * 2.8;
      coreMesh.rotation.x = elapsed * 1.6;
      heartMesh.rotation.y = -elapsed * 4.2;

      for (let i = 0; i < sparks.length; i++) {
        const ang = elapsed * (3.6 + castIntensity * 4.2) + (i / sparks.length) * Math.PI * 2;
        const r = 0.25 + Math.sin(elapsed * 5 + i * 1.7) * 0.045;
        sparks[i].position.set(
          Math.cos(ang) * r,
          Math.sin(ang) * r,
          Math.sin(ang * 2.0 + elapsed * 3) * 0.08
        );
        sparks[i].rotation.z = ang;
        sparks[i].scale.setScalar(0.65 + Math.sin(elapsed * 9 + i) * 0.25 + castIntensity * 0.45);
      }
    },
    dispose: () => {
      ownedGeos.forEach((g) => g.dispose());
      ownedMats.forEach((m) => m.dispose());
    },
  };
}
