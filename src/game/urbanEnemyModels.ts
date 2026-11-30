import * as THREE from 'three';

export interface UrbanEnemyVisuals {
  readonly flashMaterials: THREE.MeshStandardMaterial[];
  readonly update: (dt: number, elapsed: number, moveIntensity: number, attacking: boolean) => void;
  readonly dispose: () => void;
}

export type UrbanEnemyArchetype = 'hollow' | 'warden' | 'fractured' | 'fractured_boss';

function createCelOutline(geo: THREE.BufferGeometry, scale: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.scale.setScalar(scale);
  return m;
}

/**
 * Generates an off-white streetwear hoodie fabric texture with subtle urban fold shading
 * and a crisp crimson collar/chest emblem matching The Hollow in the reference sheet.
 */
function createHollowHoodieTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base off-white / pale concrete-gray fleece
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#e3e7ee');
  grad.addColorStop(0.55, '#cfd5df');
  grad.addColorStop(1, '#aeb6c4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle cel-style fabric fold shadows & urban weathering grime along lower hem
  ctx.strokeStyle = 'rgba(42, 48, 62, 0.24)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 12; i++) {
    const x = 32 + i * 42;
    ctx.beginPath();
    ctx.moveTo(x, 60 + (i % 3) * 30);
    ctx.quadraticCurveTo(x + (i % 2 === 0 ? 18 : -16), 250, x + 6, 460);
    ctx.stroke();
  }

  // Dark soot / ink splatter along bottom edge
  const soot = ctx.createLinearGradient(0, 390, 0, 512);
  soot.addColorStop(0, 'rgba(18, 22, 30, 0)');
  soot.addColorStop(1, 'rgba(14, 17, 24, 0.55)');
  ctx.fillStyle = soot;
  ctx.fillRect(0, 390, 512, 122);

  // Subtle crimson-red urban emblem on chest center (front faces UV x=0.5)
  ctx.save();
  ctx.translate(256, 178);
  ctx.strokeStyle = '#d92842';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-22, 14);
  ctx.lineTo(0, -18);
  ctx.lineTo(22, 14);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#d92842';
  ctx.fillRect(-26, 22, 52, 6);
  ctx.restore();

  // Kangaroo pocket seam line
  ctx.strokeStyle = 'rgba(30, 36, 48, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(164, 300, 184, 110);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates The Warden's matte-black tactical plate carrier texture with the
 * signature white triangular "A" hazard insignia & tactical stencil markings.
 */
function createWardenChestTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b1f27';
  ctx.fillRect(0, 0, 512, 512);

  // Beveled armor plate seams & MOLLE webbing horizontal strips
  ctx.fillStyle = '#13161d';
  for (let y = 310; y < 445; y += 26) {
    ctx.fillRect(88, y, 336, 14);
  }
  ctx.strokeStyle = '#323a48';
  ctx.lineWidth = 5;
  ctx.strokeRect(72, 62, 368, 396);

  // Diagonal chest armor bevel lines
  ctx.beginPath();
  ctx.moveTo(72, 150);
  ctx.lineTo(150, 72);
  ctx.moveTo(440, 150);
  ctx.lineTo(362, 72);
  ctx.stroke();

  // Signature White Triangular "A" Hazard Emblem (exact match to reference!)
  ctx.save();
  ctx.translate(256, 205);
  ctx.strokeStyle = '#e5e9f0';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.lineTo(62, 46);
  ctx.lineTo(-62, 46);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#e5e9f0';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('A', 0, 10);

  // Small crimson warning dash under triangle
  ctx.fillStyle = '#ff2744';
  ctx.fillRect(-38, 60, 76, 9);
  ctx.restore();

  // Tactical serial markings
  ctx.fillStyle = '#9aa6ba';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('SEC-B2 // ENFORCER', 165, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates The Fractured's cracked porcelain-white carapace texture AND matching
 * electric-cyan glowing fissure emissive map.
 */
function createFracturedCarapaceTextures(): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const albedo = document.createElement('canvas');
  albedo.width = 512;
  albedo.height = 512;
  const ctxA = albedo.getContext('2d')!;

  const emissive = document.createElement('canvas');
  emissive.width = 512;
  emissive.height = 512;
  const ctxE = emissive.getContext('2d')!;

  // Pale porcelain-white / cold alabaster base with muscular shadow contours
  const bg = ctxA.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#eef3f8');
  bg.addColorStop(0.5, '#d5dde8');
  bg.addColorStop(1, '#4b5568'); // darkens toward obsidian lower torso
  ctxA.fillStyle = bg;
  ctxA.fillRect(0, 0, 512, 512);

  ctxE.fillStyle = '#000000';
  ctxE.fillRect(0, 0, 512, 512);

  // Subtle dark obsidian shoulder & side plates
  ctxA.fillStyle = '#181d26';
  ctxA.fillRect(0, 380, 512, 132);

  // Jagged dimensional cracks spider-webbing out from chest rift core!
  const cracks: Array<Array<[number, number]>> = [
    [[256, 210], [242, 150], [268, 95], [250, 32]],
    [[256, 210], [278, 280], [248, 355], [264, 450]],
    [[256, 210], [190, 188], [132, 148], [62, 112]],
    [[256, 210], [326, 182], [388, 138], [456, 108]],
    [[256, 210], [198, 256], [136, 294], [82, 342]],
    [[256, 210], [318, 258], [382, 304], [442, 356]],
    [[242, 150], [184, 118], [148, 66]],
    [[268, 95], [332, 78], [382, 42]],
  ];

  // Dark fracture trench on albedo
  ctxA.lineCap = 'round';
  ctxA.lineJoin = 'round';
  for (const path of cracks) {
    ctxA.strokeStyle = '#0c121c';
    ctxA.lineWidth = 11;
    ctxA.beginPath();
    path.forEach(([x, y], idx) => (idx === 0 ? ctxA.moveTo(x, y) : ctxA.lineTo(x, y)));
    ctxA.stroke();

    ctxA.strokeStyle = '#38e8f2';
    ctxA.lineWidth = 5;
    ctxA.stroke();

    // Emissive cyan lightning glow
    ctxE.strokeStyle = '#00d4ff';
    ctxE.lineWidth = 12;
    ctxE.beginPath();
    path.forEach(([x, y], idx) => (idx === 0 ? ctxE.moveTo(x, y) : ctxE.lineTo(x, y)));
    ctxE.stroke();

    ctxE.strokeStyle = '#d8ffff';
    ctxE.lineWidth = 4;
    ctxE.stroke();
  }

  // Central glowing chest dimensional core
  const rad = ctxE.createRadialGradient(256, 210, 4, 256, 210, 48);
  rad.addColorStop(0, '#ffffff');
  rad.addColorStop(0.45, '#38e8f2');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  ctxE.fillStyle = rad;
  ctxE.beginPath();
  ctxE.arc(256, 210, 48, 0, Math.PI * 2);
  ctxE.fill();

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(emissive);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = 4;

  return { map, emissiveMap };
}

/**
 * Builds master-class cel-shaded + ink-outlined urban anomaly enemy models matching
 * Shadowstep's reference sheet (`THE HOLLOW`, `THE WARDEN`, `THE FRACTURED`, `FRACTURED PRIME`)
 * directly onto the 53-bone UAL humanoid skeleton.
 */
export function buildUrbanEnemyModel(params: {
  archetype: UrbanEnemyArchetype;
  clonedScene: THREE.Object3D;
  findBone: (rootObj: THREE.Object3D, name: string) => THREE.Bone | null;
  castShadow: boolean;
}): {
  visuals: UrbanEnemyVisuals;
  swordMount: THREE.Group | null;
  offhandMount: THREE.Group | null;
} {
  const { archetype, clonedScene, findBone, castShadow } = params;
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTextures: THREE.Texture[] = [];
  const flashMaterials: THREE.MeshStandardMaterial[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    if (m instanceof THREE.MeshStandardMaterial) {
      flashMaterials.push(m);
    }
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    ownedTextures.push(t);
    return t;
  };

  const inkOutlineMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x07090e,
      side: THREE.BackSide,
    })
  );

  const headBone = findBone(clonedScene, 'DEF-head');
  const hipsBone = findBone(clonedScene, 'DEF-hips');
  const chestBone = findBone(clonedScene, 'DEF-spine.003') || findBone(clonedScene, 'DEF-spine.002');
  const shoulderL = findBone(clonedScene, 'DEF-shoulder.L') || findBone(clonedScene, 'DEF-upper_arm.L');
  const shoulderR = findBone(clonedScene, 'DEF-shoulder.R') || findBone(clonedScene, 'DEF-upper_arm.R');
  const upperArmL = findBone(clonedScene, 'DEF-upper_arm.L');
  const upperArmR = findBone(clonedScene, 'DEF-upper_arm.R');
  const forearmL = findBone(clonedScene, 'DEF-forearm.L');
  const forearmR = findBone(clonedScene, 'DEF-forearm.R');
  const shinL = findBone(clonedScene, 'DEF-shin.L');
  const shinR = findBone(clonedScene, 'DEF-shin.R');
  const rightHandBone = findBone(clonedScene, 'DEF-hand.R');
  const leftHandBone = findBone(clonedScene, 'DEF-hand.L');

  let swordMount: THREE.Group | null = null;
  let offhandMount: THREE.Group | null = null;
  const animatedOrbiters: Array<{
    obj: THREE.Object3D;
    basePos: THREE.Vector3;
    phase: number;
    radius: number;
    speed: number;
    axis: 'y' | 'z' | 'bob';
  }> = [];

  // ===========================================================================
  // 1. THE HOLLOW (BASIC) — Oversized Off-White Hoodie, Void Face w/ 3 Slashes,
  //    Dark Cargo Pants, Clawed Shadow Hands, Drifting Ink Shards & Smoke Wisps
  // ===========================================================================
  if (archetype === 'hollow') {
    const hoodieTex = trackTex(createHollowHoodieTexture());
    const hoodieMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: hoodieTex,
        color: 0xe6eaf2,
        roughness: 0.84,
        metalness: 0.04,
      })
    );
    const hoodieInsideMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10131b,
        roughness: 0.94,
        metalness: 0.04,
        side: THREE.DoubleSide,
      })
    );
    const darkPantsMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1d212b,
        roughness: 0.82,
        metalness: 0.1,
      })
    );
    const shadowInkMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x090b10,
        roughness: 0.55,
        metalness: 0.25,
      })
    );
    const slashEyeMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xa5e8ff,
        toneMapped: false,
      })
    );
    const slashVioletMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x9b8cff,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    const crimsonTagMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd92842,
        roughness: 0.5,
        metalness: 0.1,
      })
    );

    // Style base mannequin limbs cleanly so thighs/calves look like charcoal cargo pants
    clonedScene.traverse((ch) => {
      if ((ch as THREE.SkinnedMesh).isSkinnedMesh) {
        const sm = ch as THREE.SkinnedMesh;
        sm.material = darkPantsMat;
      }
    });

    // Deep sculpted streetwear hood + pitch-black void face + 3 vertical glowing slash-eyes
    if (headBone) {
      const hoodOuterGeo = trackGeo(new THREE.SphereGeometry(0.185, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.82));
      hoodOuterGeo.scale(1.06, 1.15, 1.24);
      const hoodOuter = new THREE.Mesh(hoodOuterGeo, hoodieMat);
      hoodOuter.position.set(0, 0.125, -0.025);
      hoodOuter.rotation.x = -0.18;
      hoodOuter.castShadow = castShadow;
      headBone.add(hoodOuter);
      const hoodOutline = createCelOutline(hoodOuterGeo, 1.045, inkOutlineMat);
      hoodOutline.position.copy(hoodOuter.position);
      hoodOutline.rotation.copy(hoodOuter.rotation);
      headBone.add(hoodOutline);

      // Draped hood brow overhang casting dramatic shadow over void face
      const hoodBrimGeo = trackGeo(new THREE.TorusGeometry(0.145, 0.036, 8, 18, Math.PI * 1.28));
      const hoodBrim = new THREE.Mesh(hoodBrimGeo, hoodieMat);
      hoodBrim.position.set(0, 0.115, 0.105);
      hoodBrim.rotation.set(0.22, 0, -Math.PI * 0.14);
      headBone.add(hoodBrim);

      // Pitch-black void cavity head
      const voidFaceGeo = trackGeo(new THREE.SphereGeometry(0.128, 14, 12));
      voidFaceGeo.scale(0.92, 1.05, 0.96);
      const voidFace = new THREE.Mesh(voidFaceGeo, hoodieInsideMat);
      voidFace.position.set(0, 0.105, 0.02);
      headBone.add(voidFace);

      // Iconic 3 Glowing Vertical Pale-Blue/Violet Eye-Slash Streaks (exact match to reference!)
      const slashSpecs = [
        { x: -0.042, y: 0.118, h: 0.082, tilt: 0.14, w: 0.011 },
        { x: -0.012, y: 0.102, h: 0.095, tilt: 0.08, w: 0.013 },
        { x: 0.036, y: 0.114, h: 0.072, tilt: -0.1, w: 0.011 },
      ];
      for (const s of slashSpecs) {
        const sGeo = trackGeo(new THREE.OctahedronGeometry(1, 0));
        sGeo.scale(s.w, s.h * 0.55, 0.014);
        const sMesh = new THREE.Mesh(sGeo, slashEyeMat);
        sMesh.position.set(s.x, s.y, 0.142);
        sMesh.rotation.z = s.tilt;
        headBone.add(sMesh);

        const glowMesh = new THREE.Mesh(sGeo, slashVioletMat);
        glowMesh.position.set(s.x, s.y, 0.144);
        glowMesh.rotation.z = s.tilt;
        glowMesh.scale.set(1.65, 1.22, 1.2);
        headBone.add(glowMesh);
      }
    }

    // Oversized draped streetwear hoodie torso + layered hem + dangling drawstrings
    if (chestBone) {
      const torsoGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.255, 0.42, 14));
      torsoGeo.scale(1.08, 1.0, 0.84);
      const torso = new THREE.Mesh(torsoGeo, hoodieMat);
      torso.position.set(0, 0.04, 0.008);
      torso.castShadow = castShadow;
      chestBone.add(torso);
      const torsoOutline = createCelOutline(torsoGeo, 1.045, inkOutlineMat);
      torsoOutline.position.copy(torso.position);
      chestBone.add(torsoOutline);

      // Sculpted draped cowl collar folding smoothly under hood
      const cowlGeo = trackGeo(new THREE.TorusGeometry(0.165, 0.048, 8, 16));
      const cowl = new THREE.Mesh(cowlGeo, hoodieMat);
      cowl.rotation.x = Math.PI * 0.5 + 0.18;
      cowl.position.set(0, 0.22, 0.01);
      chestBone.add(cowl);

      // Red shoulder/chest streetwear accent tab
      const redTagGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.045, 0.025));
      const redTag = new THREE.Mesh(redTagGeo, crimsonTagMat);
      redTag.position.set(0.11, 0.14, 0.18);
      redTag.rotation.z = -0.22;
      chestBone.add(redTag);

      // Orbiting dark shadow ink shards & wispy tendrils erupting around Hollow
      const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.058, 0));
      shardGeo.scale(0.45, 1.9, 0.35);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const sh = new THREE.Mesh(shardGeo, i % 3 === 0 ? slashVioletMat : shadowInkMat);
        const bp = new THREE.Vector3(Math.cos(ang) * 0.44, 0.14 + (i % 3) * 0.12, Math.sin(ang) * 0.36 - 0.12);
        sh.position.copy(bp);
        sh.rotation.set(0.3 * i, ang, 0.45);
        chestBone.add(sh);
        animatedOrbiters.push({ obj: sh, basePos: bp, phase: i * 1.1, radius: 0.06, speed: 3.1, axis: 'bob' });
      }
    }

    // Baggy off-white hoodie sleeves on upper arms & forearms
    const addSleeve = (bone: THREE.Bone | null, rTop: number, rBot: number, len: number, addTag: boolean) => {
      if (!bone) return;
      const g = trackGeo(new THREE.CylinderGeometry(rTop, rBot, len, 10));
      const m = new THREE.Mesh(g, hoodieMat);
      m.position.set(0, len * 0.46, 0);
      m.castShadow = castShadow;
      bone.add(m);
      const out = createCelOutline(g, 1.06, inkOutlineMat);
      out.position.copy(m.position);
      bone.add(out);
      if (addTag) {
        const tag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.025, 0.07, 0.07)), crimsonTagMat);
        tag.position.set(rTop * 0.95, len * 0.38, 0);
        bone.add(tag);
      }
    };
    addSleeve(upperArmL, 0.092, 0.082, 0.28, false);
    addSleeve(upperArmR, 0.092, 0.082, 0.28, true);
    addSleeve(forearmL, 0.084, 0.068, 0.25, false);
    addSleeve(forearmR, 0.084, 0.068, 0.25, false);

    if (hipsBone) {
      const hemGeo = trackGeo(new THREE.CylinderGeometry(0.245, 0.265, 0.18, 12));
      hemGeo.scale(1.06, 1, 0.85);
      const hem = new THREE.Mesh(hemGeo, hoodieMat);
      hem.position.set(0, 0.04, 0);
      hipsBone.add(hem);
    }

    // Clawed smoky dark-ink hands + jagged spectral shadow claws
    const buildShadowClawHand = (side: -1 | 1): THREE.Group => {
      const grp = new THREE.Group();
      grp.position.set(side * -0.01, 0.06, 0.015);
      const palm = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.052, 1)), shadowInkMat);
      palm.scale.set(0.9, 1.1, 0.7);
      grp.add(palm);

      const clawGeo = trackGeo(new THREE.ConeGeometry(0.014, 0.24, 4));
      for (let c = 0; c < 4; c++) {
        const spread = (c - 1.5) * 0.024;
        const claw = new THREE.Mesh(clawGeo, c === 1 || c === 2 ? shadowInkMat : slashVioletMat);
        claw.position.set(spread, 0.14 + (c === 1 || c === 2 ? 0.03 : 0), 0.025);
        claw.rotation.x = 0.28;
        claw.rotation.z = -spread * 4.5;
        grp.add(claw);
      }
      return grp;
    };
    if (rightHandBone) {
      const rClaw = buildShadowClawHand(1);
      rightHandBone.add(rClaw);
      swordMount = rClaw;
    }
    if (leftHandBone) {
      const lClaw = buildShadowClawHand(-1);
      leftHandBone.add(lClaw);
      offhandMount = lClaw;
    }
  }

  // ===========================================================================
  // 2. THE WARDEN (ELITE) — Matte-Black Heavy Tactical Riot Armor, Ballistic
  //    Helmet w/ Crimson Visor & Collar Glow, White "A" Chest Plate, Blazing
  //    Crimson Forearm Conduits & Heavy Riot Cleaver
  // ===========================================================================
  else if (archetype === 'warden') {
    const chestTex = trackTex(createWardenChestTexture());
    const armorBlackMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b2029,
        roughness: 0.36,
        metalness: 0.72,
      })
    );
    const chestPlateMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: chestTex,
        color: 0xffffff,
        roughness: 0.38,
        metalness: 0.62,
      })
    );
    const underSuitMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x12151c,
        roughness: 0.78,
        metalness: 0.22,
      })
    );
    const trimGunmetalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x394252,
        roughness: 0.32,
        metalness: 0.82,
      })
    );
    const crimsonEmissiveMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff2244,
        emissive: new THREE.Color(0xff183c),
        emissiveIntensity: 2.35,
        roughness: 0.22,
        metalness: 0.15,
        toneMapped: false,
      })
    );
    const crimsonCoreMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff3b5c,
        toneMapped: false,
      })
    );

    clonedScene.traverse((ch) => {
      if ((ch as THREE.SkinnedMesh).isSkinnedMesh) {
        (ch as THREE.SkinnedMesh).material = underSuitMat;
      }
    });

    // Rounded Tactical Ballistic Riot Helmet + Dual Crimson Visor Optics + Respirator
    if (headBone) {
      const helmetGeo = trackGeo(new THREE.SphereGeometry(0.148, 16, 14));
      helmetGeo.scale(1.04, 1.08, 1.14);
      const helmet = new THREE.Mesh(helmetGeo, armorBlackMat);
      helmet.position.set(0, 0.12, -0.005);
      helmet.castShadow = castShadow;
      headBone.add(helmet);
      const hOut = createCelOutline(helmetGeo, 1.05, inkOutlineMat);
      hOut.position.copy(helmet.position);
      headBone.add(hOut);

      // Brow ridge & top tactical comms rail
      const browGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.042, 0.12));
      const brow = new THREE.Mesh(browGeo, trimGunmetalMat);
      brow.position.set(0, 0.152, 0.11);
      brow.rotation.x = 0.18;
      headBone.add(brow);

      // Recessed matte visor shield + blazing twin crimson optics
      const visorPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.056, 0.05)), underSuitMat);
      visorPlate.position.set(0, 0.112, 0.132);
      headBone.add(visorPlate);

      for (const side of [-1, 1] as const) {
        const optic = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.058, 0.022, 0.028)), crimsonCoreMat);
        optic.position.set(side * 0.048, 0.112, 0.152);
        optic.rotation.z = side * -0.14;
        headBone.add(optic);
      }

      // Heavy angled chin respirator mask
      const jaw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.145, 0.072, 0.11)), trimGunmetalMat);
      jaw.position.set(0, 0.048, 0.105);
      headBone.add(jaw);
    }

    // Bulky Heavy Tactical Plate Carrier w/ White "A" Hazard Emblem + Glowing Crimson Collar Rim!
    if (chestBone) {
      const carrierGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.37, 0.30));
      const carrier = new THREE.Mesh(carrierGeo, armorBlackMat);
      carrier.position.set(0, 0.08, 0.01);
      carrier.castShadow = castShadow;
      chestBone.add(carrier);
      const cOut = createCelOutline(carrierGeo, 1.04, inkOutlineMat);
      cOut.position.copy(carrier.position);
      chestBone.add(cOut);

      // Front textured ballistic plate displaying crisp white "A" triangle emblem
      const frontPlateGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.32, 0.036));
      const frontPlate = new THREE.Mesh(frontPlateGeo, chestPlateMat);
      frontPlate.position.set(0, 0.09, 0.155);
      chestBone.add(frontPlate);

      // Armored high collar gorget + iconic glowing crimson neck rim light behind helmet!
      const gorgetGeo = trackGeo(new THREE.CylinderGeometry(0.185, 0.24, 0.115, 10));
      const gorget = new THREE.Mesh(gorgetGeo, trimGunmetalMat);
      gorget.position.set(0, 0.255, -0.005);
      chestBone.add(gorget);

      const collarGlowGeo = trackGeo(new THREE.TorusGeometry(0.178, 0.02, 8, 18, Math.PI * 1.4));
      const collarGlow = new THREE.Mesh(collarGlowGeo, crimsonCoreMat);
      collarGlow.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.8);
      collarGlow.position.set(0, 0.295, -0.02);
      chestBone.add(collarGlow);

      // Heavy reactor power pack on back with crimson vertical vent cells
      const pack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.31, 0.16)), trimGunmetalMat);
      pack.position.set(0, 0.09, -0.19);
      pack.castShadow = castShadow;
      chestBone.add(pack);
      for (const sx of [-0.065, 0.065]) {
        const cell = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.21, 0.035)), crimsonEmissiveMat);
        cell.position.set(sx, 0.09, -0.268);
        chestBone.add(cell);
      }
    }

    // Massive Layered Tactical Shoulder Pauldrons w/ Crimson Edge Conduits
    const addWardenPauldron = (bone: THREE.Bone | null, side: -1 | 1) => {
      if (!bone) return;
      const pGeo = trackGeo(new THREE.BoxGeometry(0.21, 0.19, 0.24));
      const plate = new THREE.Mesh(pGeo, armorBlackMat);
      plate.position.set(side * 0.105, 0.065, 0);
      plate.rotation.z = side * -0.26;
      plate.castShadow = castShadow;
      bone.add(plate);
      const pOut = createCelOutline(pGeo, 1.05, inkOutlineMat);
      pOut.position.copy(plate.position);
      pOut.rotation.copy(plate.rotation);
      bone.add(pOut);

      const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.15, 0.255)), crimsonEmissiveMat);
      trim.position.set(side * 0.195, 0.058, 0);
      trim.rotation.z = side * -0.26;
      bone.add(trim);
    };
    addWardenPauldron(shoulderL, -1);
    addWardenPauldron(shoulderR, 1);

    // Blazing Crimson Energy-Veined Armored Forearm Gauntlets (signature reference detail!)
    const addWardenGauntlet = (bone: THREE.Bone | null, side: -1 | 1) => {
      if (!bone) return;
      const gauntGeo = trackGeo(new THREE.CylinderGeometry(0.092, 0.082, 0.27, 8));
      const gaunt = new THREE.Mesh(gauntGeo, armorBlackMat);
      gaunt.position.set(0, 0.135, 0);
      gaunt.castShadow = castShadow;
      bone.add(gaunt);

      // Glowing crimson armor plates wrapping outer forearm
      const plateGlowGeo = trackGeo(new THREE.BoxGeometry(0.048, 0.22, 0.11));
      const plateGlow = new THREE.Mesh(plateGlowGeo, crimsonEmissiveMat);
      plateGlow.position.set(side * 0.072, 0.135, 0.02);
      bone.add(plateGlow);

      const bandGeo = trackGeo(new THREE.TorusGeometry(0.092, 0.012, 6, 12));
      const band = new THREE.Mesh(bandGeo, crimsonCoreMat);
      band.rotation.x = Math.PI * 0.5;
      band.position.set(0, 0.21, 0);
      bone.add(band);
    };
    addWardenGauntlet(forearmL, -1);
    addWardenGauntlet(forearmR, 1);

    // Heavy Tactical Utility Belt + Pouches + Armored Knee Greaves
    if (hipsBone) {
      const belt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.095, 0.29)), trimGunmetalMat);
      belt.position.set(0, 0.015, 0);
      hipsBone.add(belt);
      for (const sx of [-0.15, -0.05, 0.05, 0.15]) {
        const pouch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.095, 0.07)), armorBlackMat);
        pouch.position.set(sx, -0.005, 0.155);
        hipsBone.add(pouch);
      }
    }
    for (const shin of [shinL, shinR]) {
      if (!shin) continue;
      const greave = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.082, 0.32, 8)), armorBlackMat);
      greave.position.set(0, 0.16, 0.01);
      shin.add(greave);
      const knee = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.095, 0.065)), trimGunmetalMat);
      knee.position.set(0, 0.04, 0.085);
      shin.add(knee);
    }

    // Heavy Crimson-Edged Industrial Riot Cleaver
    if (rightHandBone) {
      const cleaver = new THREE.Group();
      cleaver.position.set(-0.02, 0.075, 0.02);
      const bladeGrp = new THREE.Group();
      bladeGrp.rotation.set(Math.PI * 0.5, 0, -0.06);

      const hilt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.36, 8)), trimGunmetalMat);
      hilt.position.y = -0.04;
      bladeGrp.add(hilt);

      const guard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.25, 0.055, 0.065)), armorBlackMat);
      guard.position.y = 0.13;
      bladeGrp.add(guard);

      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(-0.055, 0.15);
      bladeShape.lineTo(0.068, 0.15);
      bladeShape.lineTo(0.085, 1.18);
      bladeShape.lineTo(0.025, 1.38);
      bladeShape.lineTo(-0.055, 1.24);
      bladeShape.closePath();

      const bladeGeo = trackGeo(
        new THREE.ExtrudeGeometry(bladeShape, {
          depth: 0.026,
          bevelEnabled: true,
          bevelThickness: 0.005,
          bevelSize: 0.004,
          bevelSegments: 2,
        })
      );
      bladeGeo.translate(0, 0, -0.013);
      const spine = new THREE.Mesh(bladeGeo, armorBlackMat);
      spine.castShadow = castShadow;
      bladeGrp.add(spine);

      const crimsonEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 1.12, 0.036)), crimsonCoreMat);
      crimsonEdge.position.set(0.072, 0.74, 0);
      bladeGrp.add(crimsonEdge);

      cleaver.add(bladeGrp);
      rightHandBone.add(cleaver);
      swordMount = cleaver;
    }
  }

  // ===========================================================================
  // 3. THE FRACTURED (ANOMALY) & FRACTURED PRIME (BOSS) — Cracked Porcelain-White
  //    Carapace w/ Electric-Cyan Dimensional Fissures, Faceted Horned Mask,
  //    Obsidian Lower Limbs, Elongated Shadow-Blade Forearms, Erupting Back Shards
  // ===========================================================================
  else {
    const isBoss = archetype === 'fractured_boss';
    const { map: carapaceMap, emissiveMap: carapaceEmissive } = createFracturedCarapaceTextures();
    trackTex(carapaceMap);
    trackTex(carapaceEmissive);

    const porcelainMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: carapaceMap,
        emissive: new THREE.Color(0x38e8f2),
        emissiveMap: carapaceEmissive,
        emissiveIntensity: isBoss ? 2.4 : 1.9,
        roughness: 0.34,
        metalness: 0.18,
      })
    );
    const plainPorcelainMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdce4ef,
        roughness: 0.36,
        metalness: 0.15,
      })
    );
    const obsidianMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10141c,
        roughness: 0.28,
        metalness: 0.78,
      })
    );
    const cyanCoreMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: isBoss ? 0x7ef9ff : 0x38e8f2,
        toneMapped: false,
      })
    );

    // Dark obsidian legs/joints contrast cleanly against porcelain-white upper armor
    clonedScene.traverse((ch) => {
      if ((ch as THREE.SkinnedMesh).isSkinnedMesh) {
        (ch as THREE.SkinnedMesh).material = obsidianMat;
      }
    });

    // Faceted Horned Porcelain Mask w/ Glowing Cyan Fissures & Eye Slits
    if (headBone) {
      const headGeo = trackGeo(new THREE.OctahedronGeometry(0.138, 1));
      headGeo.scale(0.88, 1.18, 1.02);
      const headShell = new THREE.Mesh(headGeo, plainPorcelainMat);
      headShell.position.set(0, 0.118, 0);
      headShell.castShadow = castShadow;
      headBone.add(headShell);
      const hOut = createCelOutline(headGeo, 1.055, inkOutlineMat);
      hOut.position.copy(headShell.position);
      headBone.add(hOut);

      // Sharp swept-back twin horned crown ridges (signature Fractured head silhouette!)
      const hornGeo = trackGeo(new THREE.ConeGeometry(0.026, 0.14, 4));
      for (const side of [-1, 1] as const) {
        const horn = new THREE.Mesh(hornGeo, plainPorcelainMat);
        horn.position.set(side * 0.068, 0.245, -0.02);
        horn.rotation.set(-0.35, 0, side * -0.28);
        headBone.add(horn);

        // Glowing electric-cyan eye slit
        const eye = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.016, 0.025)), cyanCoreMat);
        eye.position.set(side * 0.042, 0.12, 0.125);
        eye.rotation.z = side * 0.24;
        headBone.add(eye);
      }

      // Vertical jagged glowing cyan fissure down center of mask
      const maskCrack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.15, 0.025)), cyanCoreMat);
      maskCrack.position.set(0, 0.118, 0.128);
      headBone.add(maskCrack);

      if (isBoss) {
        // Towering Boss Fracture Crown (orbiting obsidian & cyan spires)
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          const spire = new THREE.Mesh(
            trackGeo(new THREE.OctahedronGeometry(0.044, 0)),
            i % 2 === 0 ? cyanCoreMat : obsidianMat
          );
          spire.scale.set(0.6, 2.6, 0.6);
          spire.position.set(Math.sin(ang) * 0.24, 0.34, Math.cos(ang) * 0.24);
          spire.rotation.z = -Math.sin(ang) * 0.32;
          headBone.add(spire);
        }
      }
    }

    // Cracked Porcelain Athletic Chest Carapace + Swirling Back Obsidian-Cyan Crystal Wings/Tendrils!
    if (chestBone) {
      const torsoGeo = trackGeo(new THREE.CylinderGeometry(0.21, 0.15, 0.38, 12));
      torsoGeo.scale(1.12, 1.0, 0.8);
      const torso = new THREE.Mesh(torsoGeo, porcelainMat);
      torso.position.set(0, 0.075, 0);
      torso.castShadow = castShadow;
      chestBone.add(torso);
      const tOut = createCelOutline(torsoGeo, 1.045, inkOutlineMat);
      tOut.position.copy(torso.position);
      chestBone.add(tOut);

      // Glowing dimensional heart fissure protruding slightly on sternum
      const riftHeart = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.068, 0)), cyanCoreMat);
      riftHeart.scale.set(0.58, 1.75, 0.42);
      riftHeart.position.set(0, 0.095, 0.155);
      chestBone.add(riftHeart);

      // Dramatic Back-Erupting Floating Jagged Obsidian & Cyan Blade Tendrils (exact match to reference!)
      const backWingGroup = new THREE.Group();
      backWingGroup.position.set(0, 0.16, -0.14);
      chestBone.add(backWingGroup);

      const bladeCount = isBoss ? 10 : 8;
      const wingShardGeo = trackGeo(new THREE.ConeGeometry(0.055, 0.56, 4));
      for (let i = 0; i < bladeCount; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const tier = Math.floor(i / 2);
        const isCyan = i % 3 === 1;
        const shard = new THREE.Mesh(wingShardGeo, isCyan ? cyanCoreMat : obsidianMat);
        const bp = new THREE.Vector3(
          side * (0.28 + tier * 0.16),
          0.26 - tier * 0.11,
          -0.08 - tier * 0.06
        );
        shard.position.copy(bp);
        shard.rotation.set(-0.35 - tier * 0.12, 0, side * (-0.75 - tier * 0.25));
        shard.scale.set(isCyan ? 0.65 : 1.0, isBoss ? 1.32 : 1.05, 0.55);
        backWingGroup.add(shard);
        animatedOrbiters.push({
          obj: shard,
          basePos: bp,
          phase: i * 0.85,
          radius: 0.055,
          speed: 3.8 + tier * 0.4,
          axis: 'bob',
        });
      }
    }

    // Porcelain upper-arm armor transitioning to obsidian clawed shadow-blade forearms!
    for (const [ua, side] of [
      [upperArmL, -1],
      [upperArmR, 1],
    ] as const) {
      if (!ua) continue;
      const armor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.082, 0.068, 0.28, 8)), plainPorcelainMat);
      armor.position.set(0, 0.13, 0);
      armor.castShadow = castShadow;
      ua.add(armor);
      const crack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.22, 0.09)), cyanCoreMat);
      crack.position.set(side * 0.055, 0.13, 0.01);
      ua.add(crack);
    }

    // Elongated jagged shadow-blade forearms/claws (signature Fractured weapon silhouette!)
    const addBladeForearm = (bone: THREE.Bone | null, side: -1 | 1) => {
      if (!bone) return;
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(-0.045, 0.0);
      bladeShape.lineTo(0.048, 0.0);
      bladeShape.lineTo(0.062, 0.34);
      bladeShape.lineTo(0.015, 0.72); // Dramatic jagged obsidian claw-blade extending past wrist!
      bladeShape.lineTo(-0.032, 0.42);
      bladeShape.closePath();

      const bGeo = trackGeo(
        new THREE.ExtrudeGeometry(bladeShape, {
          depth: 0.032,
          bevelEnabled: true,
          bevelThickness: 0.006,
          bevelSize: 0.005,
          bevelSegments: 2,
        })
      );
      bGeo.translate(0, 0, -0.016);
      const mesh = new THREE.Mesh(bGeo, obsidianMat);
      mesh.position.set(side * 0.015, 0.02, 0);
      mesh.castShadow = castShadow;
      bone.add(mesh);

      const cyanEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.56, 0.038)), cyanCoreMat);
      cyanEdge.position.set(side * 0.046, 0.32, 0);
      bone.add(cyanEdge);
    };
    addBladeForearm(forearmL, -1);
    addBladeForearm(forearmR, 1);

    if (rightHandBone) {
      if (isBoss) {
        const sword = new THREE.Group();
        sword.position.set(-0.02, 0.075, 0.02);
        const bladeGrp = new THREE.Group();
        bladeGrp.rotation.set(Math.PI * 0.5, 0, -0.06);
        const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.115, 1.48, 0.028)), obsidianMat);
        blade.position.y = 0.86;
        blade.castShadow = castShadow;
        bladeGrp.add(blade);
        const coreEdge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 1.44, 0.038)), cyanCoreMat);
        coreEdge.position.y = 0.88;
        bladeGrp.add(coreEdge);
        const tip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.085, 0.32, 4)), cyanCoreMat);
        tip.position.y = 1.72;
        tip.rotation.y = Math.PI * 0.25;
        bladeGrp.add(tip);
        sword.add(bladeGrp);
        rightHandBone.add(sword);
        swordMount = sword;
      } else {
        const focus = new THREE.Group();
        focus.position.set(-0.02, 0.14, 0.08);
        const crystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.095, 0)), cyanCoreMat);
        crystal.scale.set(0.68, 1.65, 0.68);
        focus.add(crystal);
        rightHandBone.add(focus);
        swordMount = focus;
        animatedOrbiters.push({
          obj: crystal,
          basePos: crystal.position.clone(),
          phase: 0,
          radius: 0.02,
          speed: 4.5,
          axis: 'y',
        });
      }
    }
    if (leftHandBone) {
      const orbGrp = new THREE.Group();
      orbGrp.position.set(0.02, 0.12, 0.06);
      const orb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.068, 0)), cyanCoreMat);
      orbGrp.add(orb);
      leftHandBone.add(orbGrp);
      offhandMount = orbGrp;
    }
  }

  return {
    swordMount,
    offhandMount,
    visuals: {
      flashMaterials,
      update: (_dt, elapsed, _moveIntensity, attacking) => {
        const boost = attacking ? 1.8 : 1.0;
        for (let i = 0; i < animatedOrbiters.length; i++) {
          const item = animatedOrbiters[i];
          if (item.axis === 'y') {
            item.obj.rotation.y = elapsed * item.speed * boost + item.phase;
          } else {
            item.obj.position.y =
              item.basePos.y + Math.sin(elapsed * item.speed * boost + item.phase) * item.radius;
            item.obj.position.x =
              item.basePos.x + Math.cos(elapsed * item.speed * 0.7 + item.phase) * item.radius * 0.5;
          }
        }
      },
      dispose: () => {
        ownedGeos.forEach((g) => g.dispose());
        ownedMats.forEach((m) => m.dispose());
        ownedTextures.forEach((t) => t.dispose());
      },
    },
  };
}
