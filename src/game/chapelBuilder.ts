import * as THREE from 'three';
import {
  ADVENTURE_CHECKPOINTS,
  ADVENTURE_DISCOVERIES,
  ANCIENT_SEALS,
} from './adventure';
import type { ChapelMaterialLibrary } from './materials';
import { DARK_MYTHIC_INT } from './palette';
import {
  CHAPEL_PILLARS,
  CHAPEL_WALLS,
  SANCTUARY_GATE_POS,
  SANCTUM_BARRIER_Z,
} from './physics';
import type { CheckpointId, ColliderBox, DiscoveryId, SealId } from './types';

export interface ChapelVisualState {
  activatedSeals: Record<SealId, boolean>;
  barrierUnlocked: boolean;
  finalGateOpen: boolean;
  discoveries: Record<DiscoveryId, boolean>;
  activeCheckpoint: CheckpointId;
  playerZ: number;
}

export interface ChapelEnvironment {
  group: THREE.Group;
  gatePortalMesh: THREE.Mesh;
  gatePortalMat: THREE.MeshBasicMaterial;
  gateLight: THREE.PointLight;
  ashPoints: THREE.Points;
  update: (dt: number, elapsed: number, state: ChapelVisualState) => void;
  dispose: () => void;
}

/**
 * Creates a monumental gothic pointed arch rib via ExtrudeGeometry with bevels.
 */
function createPointedArchGeometry(
  spanWidth: number,
  springHeight: number,
  apexHeight: number,
  thickness: number,
  depth: number
): THREE.ExtrudeGeometry {
  const half = spanWidth / 2;
  const shape = new THREE.Shape();

  shape.moveTo(-half - thickness, 0);
  shape.lineTo(-half - thickness, springHeight);
  shape.quadraticCurveTo(
    -half - thickness * 0.3,
    apexHeight * 0.86,
    0,
    apexHeight + thickness * 0.85
  );
  shape.quadraticCurveTo(
    half + thickness * 0.3,
    apexHeight * 0.86,
    half + thickness,
    springHeight
  );
  shape.lineTo(half + thickness, 0);

  shape.lineTo(half, 0);
  shape.lineTo(half, springHeight);
  shape.quadraticCurveTo(half * 0.86, apexHeight * 0.82, 0, apexHeight);
  shape.quadraticCurveTo(-half * 0.86, apexHeight * 0.82, -half, springHeight);
  shape.lineTo(-half, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/**
 * Creates a composite gothic fluted pier with LatheGeometry base plinth, fluted shaft,
 * vertical stone ribs, tarnished iron binding collar, and weathered capital or jagged fracture.
 */
function createMonumentalPier(
  radius: number,
  height: number,
  mats: ChapelMaterialLibrary,
  castShadow: boolean,
  fractured: boolean,
  corrupted: boolean,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const pier = new THREE.Group();
  const shaftMat = corrupted ? mats.corruptedStone : mats.carvedStone;

  const plinthPoints = [
    new THREE.Vector2(radius * 1.24, 0),
    new THREE.Vector2(radius * 1.24, 0.55),
    new THREE.Vector2(radius * 1.08, 0.72),
    new THREE.Vector2(radius * 1.08, 1.15),
    new THREE.Vector2(radius * 0.96, 1.38),
  ];
  const plinthGeo = new THREE.LatheGeometry(plinthPoints, 10);
  disposables.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, mats.weatheredTrim);
  plinth.castShadow = castShadow;
  plinth.receiveShadow = true;
  pier.add(plinth);

  const shaftHeight = Math.max(2, height - 1.38);
  const shaftGeo = new THREE.CylinderGeometry(radius * 0.88, radius * 0.94, shaftHeight, 10);
  disposables.push(shaftGeo);
  const shaft = new THREE.Mesh(shaftGeo, shaftMat);
  shaft.position.y = 1.38 + shaftHeight / 2;
  shaft.castShadow = castShadow;
  shaft.receiveShadow = true;
  pier.add(shaft);

  const ribGeo = new THREE.CylinderGeometry(radius * 0.2, radius * 0.22, shaftHeight * 0.94, 6);
  disposables.push(ribGeo);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const rib = new THREE.Mesh(ribGeo, mats.weatheredTrim);
    rib.position.set(
      Math.cos(ang) * radius * 0.82,
      1.38 + shaftHeight * 0.47,
      Math.sin(ang) * radius * 0.82
    );
    pier.add(rib);
  }

  const bandGeo = new THREE.CylinderGeometry(radius * 0.97, radius * 0.97, 0.28, 10);
  disposables.push(bandGeo);
  const ironBand = new THREE.Mesh(bandGeo, mats.tarnishedIron);
  ironBand.position.y = Math.min(height - 0.8, 5.2);
  pier.add(ironBand);

  if (fractured) {
    const shardGeo = new THREE.ConeGeometry(radius * 0.46, 1.85, 5);
    disposables.push(shardGeo);
    for (let s = 0; s < 3; s++) {
      const ang = s * 2.1;
      const shard = new THREE.Mesh(shardGeo, shaftMat);
      shard.position.set(
        Math.cos(ang) * radius * 0.32,
        height + 0.32,
        Math.sin(ang) * radius * 0.32
      );
      shard.scale.set(1, 0.85 + s * 0.24, 1);
      shard.rotation.set(0.15, ang, 0.12);
      pier.add(shard);
    }
  } else {
    const capGeo = new THREE.CylinderGeometry(radius * 1.28, radius * 0.9, 1.05, 8);
    disposables.push(capGeo);
    const capital = new THREE.Mesh(capGeo, mats.weatheredTrim);
    capital.position.y = height - 0.3;
    pier.add(capital);
  }

  return pier;
}

/**
 * Composite 7-part weathered broken gothic statue (stepped plinth, draped robe,
 * fractured torso, hooded/headless shoulders, broken sword) for environmental storytelling.
 */
function createBrokenStatue(
  mats: ChapelMaterialLibrary,
  castShadow: boolean,
  disposables: Array<{ dispose: () => void }>,
  intactHead = false
): THREE.Group {
  const g = new THREE.Group();

  const plinthGeo = new THREE.BoxGeometry(1.75, 0.72, 1.75);
  const capGeo = new THREE.BoxGeometry(1.45, 0.22, 1.45);
  const robeGeo = new THREE.CylinderGeometry(0.42, 0.62, 1.95, 8);
  const torsoGeo = new THREE.CylinderGeometry(0.54, 0.4, 0.95, 7);
  const mantleGeo = new THREE.ConeGeometry(0.68, 0.75, 7);
  const bladeGeo = new THREE.BoxGeometry(0.12, 1.55, 0.24);
  disposables.push(plinthGeo, capGeo, robeGeo, torsoGeo, mantleGeo, bladeGeo);

  const plinth = new THREE.Mesh(plinthGeo, mats.weatheredTrim);
  plinth.position.y = 0.36;
  plinth.receiveShadow = true;
  plinth.castShadow = castShadow;
  g.add(plinth);

  const cap = new THREE.Mesh(capGeo, mats.carvedStone);
  cap.position.y = 0.82;
  g.add(cap);

  const robe = new THREE.Mesh(robeGeo, mats.statueStone);
  robe.position.y = 1.88;
  robe.castShadow = castShadow;
  g.add(robe);

  const torso = new THREE.Mesh(torsoGeo, mats.statueStone);
  torso.position.y = 3.2;
  torso.rotation.z = 0.06;
  g.add(torso);

  const mantle = new THREE.Mesh(mantleGeo, mats.weatheredTrim);
  mantle.position.y = 3.55;
  mantle.rotation.z = -0.05;
  g.add(mantle);

  if (intactHead) {
    const hoodGeo = new THREE.ConeGeometry(0.32, 0.62, 6);
    disposables.push(hoodGeo);
    const hood = new THREE.Mesh(hoodGeo, mats.statueStone);
    hood.position.set(0, 4.02, 0.04);
    hood.rotation.x = 0.16;
    g.add(hood);
  } else {
    // Fractured neck stump
    const stumpGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.24, 6);
    disposables.push(stumpGeo);
    const stump = new THREE.Mesh(stumpGeo, mats.statueStone);
    stump.position.y = 3.74;
    stump.rotation.set(0.22, 0.4, -0.18);
    g.add(stump);
  }

  // Grounded stone broadsword held diagonally
  const blade = new THREE.Mesh(bladeGeo, mats.tarnishedIron);
  blade.position.set(0.26, 2.05, 0.44);
  blade.rotation.set(0.08, 0, -0.14);
  g.add(blade);

  return g;
}

/**
 * Dominant Dark Mythic landmark for The Forsaken Entrance:
 * A colossal (~13.5m) weathered Ancient Bone & tarnished-iron Broken Guardian Statue
 * towering over the ruined east portico edge, featuring a stepped cyclopean plinth,
 * sweeping gothic stone cloak, fractured broad paladin chest & asymmetric pauldrons,
 * tilted shattered crowned helm, and a monumental broken greatsword thrust into the masonry.
 */
function createColossalGuardianStatue(
  mats: ChapelMaterialLibrary,
  castShadow: boolean,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'ColossalBrokenGuardian';

  // 1. Stepped monumental pedestal & abyssal foundation pier
  const subPlinthGeo = new THREE.BoxGeometry(5.6, 4.6, 5.6);
  const plinthGeo = new THREE.BoxGeometry(4.6, 1.4, 4.6);
  const plinthTrimGeo = new THREE.BoxGeometry(4.95, 0.34, 4.95);
  disposables.push(subPlinthGeo, plinthGeo, plinthTrimGeo);

  const subPlinth = new THREE.Mesh(subPlinthGeo, mats.carvedStone);
  subPlinth.position.y = -1.7;
  subPlinth.receiveShadow = true;
  g.add(subPlinth);

  const plinth = new THREE.Mesh(plinthGeo, mats.weatheredTrim);
  plinth.position.y = 1.25;
  plinth.castShadow = castShadow;
  plinth.receiveShadow = true;
  g.add(plinth);

  const plinthTrim = new THREE.Mesh(plinthTrimGeo, mats.tarnishedIron);
  plinthTrim.position.y = 2.02;
  g.add(plinthTrim);

  // 2. Sculpted fluted lower robe & draped stone mantle (LatheGeometry silhouette)
  const robeProfile = [
    new THREE.Vector2(1.88, 0.0),
    new THREE.Vector2(1.72, 1.2),
    new THREE.Vector2(1.42, 3.1),
    new THREE.Vector2(1.18, 4.8),
    new THREE.Vector2(1.46, 5.8),
  ];
  const robeGeo = new THREE.LatheGeometry(robeProfile, 9);
  disposables.push(robeGeo);
  const robe = new THREE.Mesh(robeGeo, mats.statueStone);
  robe.position.y = 2.15;
  robe.castShadow = castShadow;
  robe.receiveShadow = true;
  g.add(robe);

  // 3. Broad gothic armored cuirass & sweeping cape wings
  const torsoShape = new THREE.Shape();
  torsoShape.moveTo(-1.35, 0);
  torsoShape.lineTo(-1.82, 2.35);
  torsoShape.lineTo(-0.78, 3.15);
  torsoShape.lineTo(0.78, 3.15);
  torsoShape.lineTo(1.82, 2.35);
  torsoShape.lineTo(1.35, 0);
  torsoShape.closePath();
  const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
    depth: 1.55,
    bevelEnabled: true,
    bevelThickness: 0.24,
    bevelSize: 0.2,
    bevelSegments: 2,
  });
  torsoGeo.translate(0, 0, -0.775);
  disposables.push(torsoGeo);
  const torso = new THREE.Mesh(torsoGeo, mats.statueStone);
  torso.position.set(0, 7.2, 0.08);
  torso.rotation.z = -0.055;
  torso.castShadow = castShadow;
  torso.receiveShadow = true;
  g.add(torso);

  // Iron chest strap & weathered gothic breastplate ridge
  const breastRidgeGeo = new THREE.BoxGeometry(0.42, 2.65, 1.98);
  disposables.push(breastRidgeGeo);
  const breastRidge = new THREE.Mesh(breastRidgeGeo, mats.tarnishedIron);
  breastRidge.position.set(0.06, 8.75, 0.14);
  breastRidge.rotation.z = -0.055;
  g.add(breastRidge);

  // 4. Asymmetric monumental pauldrons (intact left cathedral shoulder, sheared right shoulder!)
  const pauldronGeo = new THREE.CylinderGeometry(0.65, 1.24, 1.85, 8);
  const spikeGeo = new THREE.ConeGeometry(0.32, 1.35, 5);
  disposables.push(pauldronGeo, spikeGeo);

  const leftPauldron = new THREE.Mesh(pauldronGeo, mats.weatheredTrim);
  leftPauldron.position.set(-2.1, 9.65, 0.05);
  leftPauldron.rotation.z = 0.42;
  leftPauldron.castShadow = castShadow;
  g.add(leftPauldron);

  const leftFin = new THREE.Mesh(spikeGeo, mats.tarnishedIron);
  leftFin.position.set(-2.62, 10.65, 0.05);
  leftFin.rotation.z = 0.56;
  g.add(leftFin);

  // Fractured right shoulder stump showing violent ruin
  const rightStump = new THREE.Mesh(pauldronGeo, mats.carvedStone);
  rightStump.scale.set(0.82, 0.52, 0.85);
  rightStump.position.set(1.88, 9.42, -0.05);
  rightStump.rotation.set(0.18, 0.3, -0.58);
  g.add(rightStump);

  // 5. Tilted hooded/crowned gothic guardian helm with weathered iron halo-crest
  const helmGeo = new THREE.CylinderGeometry(0.58, 0.72, 1.48, 7);
  const crownGeo = new THREE.TorusGeometry(1.42, 0.14, 6, 18, Math.PI * 1.18);
  disposables.push(helmGeo, crownGeo);

  const helm = new THREE.Mesh(helmGeo, mats.statueStone);
  helm.position.set(-0.18, 11.15, 0.18);
  helm.rotation.set(0.18, -0.14, -0.12);
  helm.castShadow = castShadow;
  g.add(helm);

  // Broken gothic iron halo arc behind the guardian's shoulders (unmistakable mythic silhouette!)
  const brokenHalo = new THREE.Mesh(crownGeo, mats.tarnishedIron);
  brokenHalo.position.set(-0.12, 11.2, -0.62);
  brokenHalo.rotation.z = -0.22;
  g.add(brokenHalo);

  // Radial halo iron tines (asymmetric: 2 snapped off)
  const tineGeo = new THREE.ConeGeometry(0.12, 0.85, 4);
  disposables.push(tineGeo);
  [-1.15, -0.68, -0.2, 0.28, 0.78].forEach((ang, idx) => {
    const tine = new THREE.Mesh(tineGeo, mats.tarnishedIron);
    const len = idx === 2 ? 1.25 : 0.85;
    tine.scale.set(1, len, 1);
    tine.position.set(
      -0.12 + Math.sin(ang) * 1.88,
      11.2 + Math.cos(ang) * 1.88,
      -0.62
    );
    tine.rotation.z = -ang;
    g.add(tine);
  });

  // 6. Sweeping rear stone cloak wings anchoring the massive triangular silhouette
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(1.7, 1.2);
  wingShape.lineTo(1.35, 6.2);
  wingShape.lineTo(0, 7.6);
  wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 1,
  });
  disposables.push(wingGeo);

  const leftCloak = new THREE.Mesh(wingGeo, mats.carvedStone);
  leftCloak.position.set(-0.85, 2.3, -1.08);
  leftCloak.rotation.y = Math.PI + 0.28;
  leftCloak.rotation.z = 0.08;
  g.add(leftCloak);

  const rightCloak = new THREE.Mesh(wingGeo, mats.carvedStone);
  rightCloak.scale.set(1, 0.72, 1);
  rightCloak.position.set(0.85, 2.3, -1.08);
  rightCloak.rotation.y = -0.24;
  g.add(rightCloak);

  // 7. Colossal broken tarnished-iron greatsword anchored diagonally in front of the guardian
  const bladeGeo = new THREE.BoxGeometry(0.62, 6.6, 0.2);
  const crossguardGeo = new THREE.BoxGeometry(2.45, 0.34, 0.42);
  const pommelGeo = new THREE.OctahedronGeometry(0.32, 0);
  disposables.push(bladeGeo, crossguardGeo, pommelGeo);

  const swordGroup = new THREE.Group();
  swordGroup.position.set(-0.35, 5.2, 1.38);
  swordGroup.rotation.set(0.08, 0.12, 0.14);

  const blade = new THREE.Mesh(bladeGeo, mats.tarnishedIron);
  blade.castShadow = castShadow;
  swordGroup.add(blade);

  const crossguard = new THREE.Mesh(crossguardGeo, mats.weatheredTrim);
  crossguard.position.y = 3.25;
  swordGroup.add(crossguard);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.35, 6), mats.carvedStone);
  disposables.push(grip.geometry);
  grip.position.y = 4.05;
  swordGroup.add(grip);

  const pommel = new THREE.Mesh(pommelGeo, mats.tarnishedIron);
  pommel.position.y = 4.82;
  swordGroup.add(pommel);

  // Subtle restrained Ember Gold vow-seal embedded in the greatsword fuller
  const vowSealGeo = new THREE.OctahedronGeometry(0.16, 0);
  disposables.push(vowSealGeo);
  const vowSeal = new THREE.Mesh(vowSealGeo, mats.warmEmber);
  vowSeal.scale.set(0.75, 1.5, 0.55);
  vowSeal.position.set(0, 3.25, 0.24);
  swordGroup.add(vowSeal);

  g.add(swordGroup);
  return g;
}

/**
 * Sculpted architectural gothic perimeter wall for The Forsaken Entrance:
 * replaces flat rectangular boxes with stepped ruined masonry bays, recessed blind-arch
 * pilasters, Ancient Bone base plinths, and an intentional asymmetric breach on the east
 * portico wall framing the Colossal Broken Guardian Statue over the abyss.
 */
function buildForsakenEntranceWall(
  w: ColliderBox,
  mats: ChapelMaterialLibrary,
  castShadow: boolean,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const g = new THREE.Group();
  const width = w.maxX - w.minX;
  const depth = w.maxZ - w.minZ;
  const cx = (w.minX + w.maxX) / 2;
  const cz = (w.minZ + w.maxZ) / 2;
  const alongZ = depth >= width;
  const span = alongZ ? depth : width;
  const thickness = alongZ ? width : depth;

  // Continuous carved lower ashlar plinth anchoring the wall to the flagstone floor
  const plinthGeo = new THREE.BoxGeometry(
    alongZ ? thickness + 0.28 : span + 0.16,
    1.15,
    alongZ ? span + 0.16 : thickness + 0.28
  );
  disposables.push(plinthGeo);
  const plinth = new THREE.Mesh(plinthGeo, mats.weatheredTrim);
  plinth.position.set(cx, w.minY + 0.575, cz);
  plinth.receiveShadow = true;
  plinth.castShadow = castShadow;
  g.add(plinth);

  // Divide long walls into stepped gothic bays with varied ruined heights (zero boxy uniform rectangles!)
  const bayCount = Math.max(2, Math.round(span / 4.2));
  const bayLen = span / bayCount;
  const isEastPortico = w.id === 'wall_portico_e';

  for (let i = 0; i < bayCount; i++) {
    const t = (i + 0.5) / bayCount - 0.5;
    const offset = t * span;
    const bx = alongZ ? cx : cx + offset;
    const bz = alongZ ? cz + offset : cz;

    // Asymmetric ruined skyline profile; east portico dips cleanly toward north to showcase the Colossal Guardian!
    let bayHeight = 6.2 + ((i * 7) % 3) * 0.95;
    if (isEastPortico) {
      if (bz < 41.5 && bz > 32.5) {
        bayHeight = 2.65 + (i % 2) * 0.55; // Breached ruined wall opening vista to the Colossal Guardian!
      } else if (bz <= 32.5) {
        bayHeight = 4.4;
      } else {
        bayHeight = 6.8 - (i % 2) * 0.9;
      }
    } else if (w.id === 'wall_south') {
      bayHeight = i === Math.floor(bayCount / 2) ? 8.8 : 6.6;
    } else if (w.id.startsWith('wall_narthex')) {
      bayHeight = 5.4 + (i % 2) * 1.45;
    }

    const wallGeo = new THREE.BoxGeometry(
      alongZ ? thickness : bayLen - 0.08,
      bayHeight,
      alongZ ? bayLen - 0.08 : thickness
    );
    const capGeo = new THREE.BoxGeometry(
      alongZ ? thickness + 0.26 : bayLen + 0.04,
      0.28,
      alongZ ? bayLen + 0.04 : thickness + 0.26
    );
    disposables.push(wallGeo, capGeo);

    const wallMesh = new THREE.Mesh(wallGeo, mats.carvedStone);
    wallMesh.position.set(bx, w.minY + bayHeight / 2, bz);
    wallMesh.receiveShadow = true;
    wallMesh.castShadow = castShadow;
    g.add(wallMesh);

    const capMesh = new THREE.Mesh(capGeo, mats.weatheredTrim);
    capMesh.position.set(bx, w.minY + bayHeight + 0.14, bz);
    g.add(capMesh);

    // Tall gothic engaged pilaster pier at bay joints (creates crisp vertical rhythm & shadow relief!)
    if (i < bayCount) {
      const jointPos = -span / 2 + i * bayLen;
      const px = alongZ ? cx : cx + jointPos;
      const pz = alongZ ? cz + jointPos : cz;
      const pilasterH = Math.min(8.6, bayHeight + 1.15);
      const pilGeo = new THREE.BoxGeometry(
        alongZ ? thickness + 0.52 : 0.68,
        pilasterH,
        alongZ ? 0.68 : thickness + 0.52
      );
      const finialGeo = new THREE.ConeGeometry(0.42, 0.92, 4);
      disposables.push(pilGeo, finialGeo);

      const pil = new THREE.Mesh(pilGeo, mats.weatheredTrim);
      pil.position.set(px, w.minY + pilasterH / 2, pz);
      pil.castShadow = castShadow;
      pil.receiveShadow = true;
      g.add(pil);

      if (pilasterH > 4.2) {
        const finial = new THREE.Mesh(finialGeo, mats.tarnishedIron);
        finial.position.set(px, w.minY + pilasterH + 0.46, pz);
        finial.rotation.y = Math.PI / 4;
        g.add(finial);
      }
    }

    // Recessed gothic blind-arch band on taller bays
    if (bayHeight >= 5.2) {
      const archBandGeo = new THREE.BoxGeometry(
        alongZ ? thickness + 0.24 : bayLen * 0.72,
        0.26,
        alongZ ? bayLen * 0.72 : thickness + 0.24
      );
      disposables.push(archBandGeo);
      const archBand = new THREE.Mesh(archBandGeo, mats.tarnishedIron);
      archBand.position.set(bx, w.minY + 3.6, bz);
      g.add(archBand);
    }
  }

  return g;
}

/**
 * External gothic flying buttress bracing outer ruined walls over the black abyss.
 */
function createFlyingButtress(
  mats: ChapelMaterialLibrary,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const g = new THREE.Group();
  const pierGeo = new THREE.BoxGeometry(1.5, 11.5, 1.8);
  const strutGeo = new THREE.BoxGeometry(4.2, 0.85, 0.95);
  const pinnacleGeo = new THREE.ConeGeometry(0.95, 2.4, 4);
  disposables.push(pierGeo, strutGeo, pinnacleGeo);

  const outerPier = new THREE.Mesh(pierGeo, mats.carvedStone);
  outerPier.position.set(3.2, 3.2, 0);
  g.add(outerPier);

  const pinnacle = new THREE.Mesh(pinnacleGeo, mats.weatheredTrim);
  pinnacle.position.set(3.2, 10.1, 0);
  pinnacle.rotation.y = Math.PI / 4;
  g.add(pinnacle);

  const upperStrut = new THREE.Mesh(strutGeo, mats.weatheredTrim);
  upperStrut.position.set(1.5, 6.8, 0);
  upperStrut.rotation.z = -0.42;
  g.add(upperStrut);

  const lowerStrut = new THREE.Mesh(strutGeo, mats.carvedStone);
  lowerStrut.position.set(1.5, 3.6, 0);
  lowerStrut.rotation.z = -0.36;
  g.add(lowerStrut);

  return g;
}

/**
 * Creates a sculpted 6-part Dark Mythic gothic brazier (octagonal stepped plinth,
 * stone shaft, 3 forged iron collar prongs, riveted iron chalice bowl, glowing ember core).
 */
function createStoneBrazier(
  mats: ChapelMaterialLibrary,
  emberMat: THREE.Material,
  sharedGeos: {
    plinth: THREE.CylinderGeometry;
    base: THREE.CylinderGeometry;
    bowl: THREE.CylinderGeometry;
    prong: THREE.BoxGeometry;
    ember: THREE.OctahedronGeometry;
  }
): THREE.Group {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(sharedGeos.plinth, mats.carvedStone);
  plinth.position.y = 0.14;
  plinth.receiveShadow = true;
  g.add(plinth);

  const base = new THREE.Mesh(sharedGeos.base, mats.weatheredTrim);
  base.position.y = 0.56;
  base.receiveShadow = true;
  g.add(base);

  const bowl = new THREE.Mesh(sharedGeos.bowl, mats.tarnishedIron);
  bowl.position.y = 1.12;
  g.add(bowl);

  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const prong = new THREE.Mesh(sharedGeos.prong, mats.tarnishedIron);
    prong.position.set(Math.cos(ang) * 0.48, 1.18, Math.sin(ang) * 0.48);
    prong.rotation.y = -ang;
    prong.rotation.z = -0.26;
    g.add(prong);
  }

  const ember = new THREE.Mesh(sharedGeos.ember, emberMat);
  ember.scale.set(1.15, 0.72, 1.15);
  ember.position.y = 1.32;
  g.add(ember);
  return g;
}

/**
 * Builds the continuous 4-region monumental dark-fantasy environment: THE BROKEN CHAPEL.
 * Regions (South -> North):
 *   1. The Forsaken Entrance  (Z: +55 .. +10.5)
 *   2. The Shattered Cloister (Z: +10.5 .. -17.8)
 *   3. The Hollow Sanctum     (Z: -17.8 .. -61.0)
 *   4. The Abyssal Gate       (Z: -61.0 .. -107.0)
 */
export function buildBrokenChapel(
  mats: ChapelMaterialLibrary,
  castShadow: boolean
): ChapelEnvironment {
  const group = new THREE.Group();
  group.name = 'TheBrokenChapel';

  const disposables: Array<{ dispose: () => void }> = [];

  // Shared prop geometries (reused across all regions for low memory & draw overhead)
  const brazierGeos = {
    plinth: new THREE.CylinderGeometry(0.56, 0.68, 0.28, 8),
    base: new THREE.CylinderGeometry(0.36, 0.5, 0.72, 6),
    bowl: new THREE.CylinderGeometry(0.58, 0.3, 0.36, 8),
    prong: new THREE.BoxGeometry(0.08, 0.56, 0.1),
    ember: new THREE.OctahedronGeometry(0.27, 1),
  };
  disposables.push(
    brazierGeos.plinth,
    brazierGeos.base,
    brazierGeos.bowl,
    brazierGeos.prong,
    brazierGeos.ember
  );

  // === 1. FLOOR SLABS & TAPERED ABYSSAL UNDERCROFTS ACROSS ALL 4 REGIONS ===
  const addFloorSlab = (
    w: number,
    d: number,
    thickness: number,
    x: number,
    topY: number,
    z: number,
    mat: THREE.Material,
    withUndercroft = true
  ) => {
    const geo = new THREE.BoxGeometry(w, thickness, d);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, topY - thickness / 2, z);
    mesh.receiveShadow = true;
    group.add(mesh);

    if (withUndercroft) {
      const rockGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.54, 15, 7);
      disposables.push(rockGeo);
      const rock = new THREE.Mesh(rockGeo, mats.abyssRock);
      rock.rotation.x = Math.PI;
      rock.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
      rock.position.set(x, topY - thickness - 7.3, z);
      group.add(rock);
    }
  };

  // Region 1: Forsaken Entrance Forecourt, West Ossuary Alcove, Inner Narthex, Nave Bridge
  addFloorSlab(19.6, 24.4, 1.5, 0, 0, 42.6, mats.floorStone);
  addFloorSlab(7.6, 9.6, 1.4, -12.8, 0, 38.0, mats.darkSlate);
  addFloorSlab(16.6, 12.2, 1.4, 0, 0, 25.4, mats.floorStone);
  addFloorSlab(10.6, 11.2, 1.3, 0, 0, 15.0, mats.floorStone);

  // Region 2: Shattered Cloister Arena + East Reliquary Bridge & Balcony
  addFloorSlab(33.8, 26.8, 1.6, 0, 0, -2.5, mats.floorStone);
  addFloorSlab(3.8, 4.8, 0.9, 17.6, 1.6, -4.9, mats.weatheredTrim, false);
  addFloorSlab(7.0, 11.0, 1.5, 22.1, 1.6, -4.9, mats.darkSlate);

  // Region 3: Sanctuary Threshold Dais, Sanctum Bridge, Hollow Sanctum, West Scriptorium
  addFloorSlab(21.6, 7.6, 2.2, 0, 1.2, -21.0, mats.darkSlate);
  addFloorSlab(11.4, 6.8, 1.8, 0, 1.2, -27.2, mats.darkSlate, false);
  addFloorSlab(37.6, 32.0, 2.2, 0, 1.2, -45.2, mats.corruptedStone);
  addFloorSlab(6.8, 9.4, 1.8, -21.4, 1.2, -49.0, mats.darkSlate);

  // Region 4: Abyssal Causeway & Monumental Abyssal Gate Arena
  addFloorSlab(10.2, 7.6, 1.6, 0, 1.2, -63.8, mats.corruptedStone, false);
  addFloorSlab(34.4, 33.8, 2.4, 0, 2.4, -90.4, mats.corruptedStone);

  // Region 2 Centerpiece: Recessed Gothic Rune Crossing Circle
  const centerCircleGeo = new THREE.CylinderGeometry(6.6, 6.8, 0.05, 32);
  disposables.push(centerCircleGeo);
  const centerCircle = new THREE.Mesh(centerCircleGeo, mats.darkSlate);
  centerCircle.position.set(0, 0.025, -2.8);
  centerCircle.receiveShadow = true;
  group.add(centerCircle);

  const outerRuneRingMat = new THREE.MeshBasicMaterial({
    color: DARK_MYTHIC_INT.spectralCyan,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
  });
  disposables.push(outerRuneRingMat);
  const runeRingGeo = new THREE.RingGeometry(6.15, 6.32, 48);
  disposables.push(runeRingGeo);
  const runeRing = new THREE.Mesh(runeRingGeo, outerRuneRingMat);
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.set(0, 0.06, -2.8);
  group.add(runeRing);

  // Region 1 Forsaken Entrance Layered Stone Causeway Runner (textured slate + Ancient Bone curbs + transverse thresholds)
  const runnerGeo = new THREE.BoxGeometry(3.0, 0.04, 34.0);
  const runnerCurbGeo = new THREE.BoxGeometry(0.24, 0.065, 34.0);
  const thresholdBarGeo = new THREE.BoxGeometry(3.6, 0.06, 0.62);
  disposables.push(runnerGeo, runnerCurbGeo, thresholdBarGeo);
  const runner = new THREE.Mesh(runnerGeo, mats.darkSlate);
  runner.position.set(0, 0.02, 34.0);
  runner.receiveShadow = true;
  group.add(runner);
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(runnerCurbGeo, mats.weatheredTrim);
    curb.position.set(side * 1.62, 0.032, 34.0);
    curb.receiveShadow = true;
    group.add(curb);
  }
  [48.5, 42.5, 36.5, 31.0, 23.5].forEach((tz) => {
    const bar = new THREE.Mesh(thresholdBarGeo, mats.weatheredTrim);
    bar.position.set(0, 0.03, tz);
    bar.receiveShadow = true;
    group.add(bar);
  });
  // Subtle Spectral Cyan carved geometric threshold compass at Narthex entry (Z = 31.0)
  const thresholdRuneGeo = new THREE.RingGeometry(1.15, 1.32, 6);
  const thresholdRuneMat = new THREE.MeshBasicMaterial({
    color: DARK_MYTHIC_INT.spectralCyan,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
  });
  disposables.push(thresholdRuneGeo, thresholdRuneMat);
  const thresholdRune = new THREE.Mesh(thresholdRuneGeo, thresholdRuneMat);
  thresholdRune.rotation.x = -Math.PI / 2;
  thresholdRune.position.set(0, 0.055, 31.0);
  group.add(thresholdRune);

  // Region 4 Abyssal Gate Arena Concentric Ritual Ring (reads Exemplar space clearly!)
  const gateArenaRingGeo = new THREE.RingGeometry(9.6, 9.95, 48);
  const gateArenaRingMat = new THREE.MeshBasicMaterial({
    color: DARK_MYTHIC_INT.spectralCyan,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
  });
  disposables.push(gateArenaRingGeo, gateArenaRingMat);
  const gateArenaRing = new THREE.Mesh(gateArenaRingGeo, gateArenaRingMat);
  gateArenaRing.rotation.x = -Math.PI / 2;
  gateArenaRing.position.set(0, 2.44, -90.5);
  group.add(gateArenaRing);

  // === 2. STAIRCASES, RAMPS & ELEVATED CLOISTER WALKWAYS ===
  // Sanctuary Wide Carved Stone Steps (Z = -14.0 to -17.8, ascending y=0 -> 1.2)
  for (let i = 0; i < 6; i++) {
    const t = (i + 1) / 6;
    const h = 1.2 * t;
    const stepGeo = new THREE.BoxGeometry(12.6, h, 0.72);
    disposables.push(stepGeo);
    const step = new THREE.Mesh(stepGeo, mats.weatheredTrim);
    step.position.set(0, h / 2, -14.2 - i * 0.64);
    step.receiveShadow = true;
    step.castShadow = castShadow;
    group.add(step);
  }

  // Abyssal Causeway Grand Ceremonial Steps (Z = -67.0 to -74.5, ascending y=1.2 -> 2.4)
  for (let i = 0; i < 8; i++) {
    const t = (i + 1) / 8;
    const h = 1.2 * t;
    const stepGeo = new THREE.BoxGeometry(10.0, h + 1.2, 1.02);
    disposables.push(stepGeo);
    const step = new THREE.Mesh(stepGeo, mats.weatheredTrim);
    step.position.set(0, (h + 1.2) / 2, -67.4 - i * 0.94);
    step.receiveShadow = true;
    step.castShadow = castShadow;
    group.add(step);
  }

  // Region 2 West & East Elevated Side Galleries (y=1.6) + BOTH South & North Stone Ramps
  for (const side of [-1, 1]) {
    const galleryGeo = new THREE.BoxGeometry(5.1, 1.6, 14.6);
    const galleryTopGeo = new THREE.BoxGeometry(5.2, 0.08, 14.7);
    disposables.push(galleryGeo, galleryTopGeo);
    const gallery = new THREE.Mesh(galleryGeo, mats.carvedStone);
    gallery.position.set(side * 13.9, 0.8, -3.7);
    gallery.receiveShadow = true;
    gallery.castShadow = castShadow;
    group.add(gallery);

    const galleryTop = new THREE.Mesh(galleryTopGeo, mats.weatheredTrim);
    galleryTop.position.set(side * 13.9, 1.59, -3.7);
    galleryTop.receiveShadow = true;
    group.add(galleryTop);

    // South ramp (Z=7.6 -> 3.4)
    for (let s = 0; s < 7; s++) {
      const rt = (s + 1) / 7;
      const sh = 1.6 * rt;
      const sGeo = new THREE.BoxGeometry(3.8, sh, 0.68);
      disposables.push(sGeo);
      const sMesh = new THREE.Mesh(sGeo, mats.weatheredTrim);
      sMesh.position.set(side * 13.9, sh / 2, 7.6 - s * 0.64);
      sMesh.receiveShadow = true;
      group.add(sMesh);
    }

    // North descent ramp (Z=-14.6 -> -10.8) so verticality forms a smooth continuous loop!
    for (let s = 0; s < 7; s++) {
      const rt = (s + 1) / 7;
      const sh = 1.6 * rt;
      const sGeo = new THREE.BoxGeometry(3.8, sh, 0.64);
      disposables.push(sGeo);
      const sMesh = new THREE.Mesh(sGeo, mats.weatheredTrim);
      sMesh.position.set(side * 13.9, sh / 2, -14.6 + s * 0.58);
      sMesh.receiveShadow = true;
      group.add(sMesh);
    }
  }

  // === 3. MONUMENTAL FLUTED GOTHIC PIERS (MATCHING PHYSICS COLLIDERS 1:1) ===
  CHAPEL_PILLARS.forEach((p, idx) => {
    const isCorrupted = p.z < -28;
    const isFractured =
      idx === 2 || idx === 5 || idx === 10 || idx === 13 || idx === 15 || idx === 18 || idx === 21 || idx === 22;
    const height = isFractured ? 10.8 + (idx % 3) * 1.5 : isCorrupted ? 18.2 : 16.5;
    const pier = createMonumentalPier(
      p.radius,
      height,
      mats,
      castShadow,
      isFractured,
      isCorrupted,
      disposables
    );
    pier.position.set(p.x, p.minY, p.z);
    group.add(pier);
  });

  // === 4. TOWERING POINTED GOTHIC RIBBED ARCHES & FLYING BUTTRESSES ===
  const entryArchGeo = createPointedArchGeometry(13.4, 9.4, 17.4, 1.12, 1.45);
  const naveArchGeo = createPointedArchGeometry(12.2, 9.2, 16.8, 1.05, 1.35);
  const crossingArchGeo = createPointedArchGeometry(17.2, 10.6, 19.6, 1.25, 1.55);
  const sanctumArchGeo = createPointedArchGeometry(18.0, 11.4, 21.0, 1.3, 1.6);
  const causewayArchGeo = createPointedArchGeometry(10.0, 7.6, 13.8, 0.9, 1.15);
  const alcoveArchGeo = createPointedArchGeometry(6.4, 4.4, 7.6, 0.65, 0.95);
  disposables.push(
    entryArchGeo,
    naveArchGeo,
    crossingArchGeo,
    sanctumArchGeo,
    causewayArchGeo,
    alcoveArchGeo
  );

  // Region 1 Forsaken Entrance Arches + Asymmetric Broken Ribbed Vaulting overhead
  [52.5, 45.0, 34.5].forEach((zPos, idx) => {
    const arch = new THREE.Mesh(entryArchGeo, idx === 1 ? mats.weatheredTrim : mats.carvedStone);
    arch.position.set(0, 0, zPos);
    // Subtle asymmetric tilt on the shattered middle portico arch for mythic ruin character
    if (idx === 1) arch.rotation.z = -0.028;
    arch.castShadow = castShadow;
    arch.receiveShadow = true;
    group.add(arch);
  });
  // Diagonal gothic ribbed ceiling cross-struts spanning Portico Bay 1 (Z=45..52.5) and half-collapsed Bay 2 (Z=34.5..45)
  const vaultRibGeo = new THREE.BoxGeometry(0.54, 0.72, 13.8);
  const bossGeo = new THREE.OctahedronGeometry(0.76, 0);
  disposables.push(vaultRibGeo, bossGeo);
  for (const diag of [-1, 1]) {
    const rib = new THREE.Mesh(vaultRibGeo, mats.weatheredTrim);
    rib.position.set(0, 14.8, 48.75);
    rib.rotation.y = diag * 0.56;
    group.add(rib);
  }
  const boss = new THREE.Mesh(bossGeo, mats.tarnishedIron);
  boss.position.set(0, 14.55, 48.75);
  group.add(boss);
  // Half-broken vault rib over Bay 2 (asymmetric sky gap letting cold moonlight pour in!)
  const brokenRibGeo = new THREE.BoxGeometry(0.54, 0.72, 7.6);
  disposables.push(brokenRibGeo);
  const brokenRib = new THREE.Mesh(brokenRibGeo, mats.weatheredTrim);
  brokenRib.position.set(-2.6, 14.2, 39.6);
  brokenRib.rotation.set(0.14, 0.52, -0.18);
  group.add(brokenRib);

  [22.0, 14.5].forEach((zPos, i) => {
    const arch = new THREE.Mesh(naveArchGeo, mats.carvedStone);
    arch.position.set(0, 0, zPos);
    if (i === 1) arch.scale.set(0.84, 0.92, 1);
    arch.castShadow = castShadow;
    arch.receiveShadow = true;
    group.add(arch);
  });
  // West Ossuary Alcove Entrance Arch
  const ossuaryArch = new THREE.Mesh(alcoveArchGeo, mats.weatheredTrim);
  ossuaryArch.position.set(-9.8, 0, 37.9);
  ossuaryArch.rotation.y = Math.PI / 2;
  group.add(ossuaryArch);

  // Region 2 Shattered Cloister Ribbed Arches
  [6.8, -2.8, -12.0].forEach((zPos, idx) => {
    const arch = new THREE.Mesh(crossingArchGeo, mats.carvedStone);
    arch.position.set(0, 0, zPos);
    if (idx === 1) arch.scale.set(1.06, 1.0, 1.0);
    arch.castShadow = castShadow;
    arch.receiveShadow = true;
    group.add(arch);
  });
  // East Reliquary Bridge Archway
  const reliquaryArch = new THREE.Mesh(alcoveArchGeo, mats.weatheredTrim);
  reliquaryArch.position.set(16.9, 1.6, -4.9);
  reliquaryArch.rotation.y = Math.PI / 2;
  reliquaryArch.scale.set(0.75, 0.85, 1);
  group.add(reliquaryArch);

  // Region 3 Threshold & Hollow Sanctum Vaulted Arches
  [-21.5, -27.2].forEach((zPos, i) => {
    const arch = new THREE.Mesh(causewayArchGeo, mats.corruptedStone);
    arch.position.set(0, 1.2, zPos);
    if (i === 0) arch.scale.set(1.32, 1.1, 1);
    group.add(arch);
  });
  [-36.5, -45.5, -54.5].forEach((zPos) => {
    const arch = new THREE.Mesh(sanctumArchGeo, mats.corruptedStone);
    arch.position.set(0, 1.2, zPos);
    arch.castShadow = castShadow;
    arch.receiveShadow = true;
    group.add(arch);
  });
  // West Scriptorium Nook Archway
  const scriptoriumArch = new THREE.Mesh(alcoveArchGeo, mats.weatheredTrim);
  scriptoriumArch.position.set(-18.8, 1.2, -49.1);
  scriptoriumArch.rotation.y = Math.PI / 2;
  group.add(scriptoriumArch);

  // Region 4 Abyssal Causeway Leaning Ruined Ribs (dramatic framing of the final gate!)
  [-64.5, -70.5].forEach((zPos, idx) => {
    const arch = new THREE.Mesh(causewayArchGeo, mats.corruptedStone);
    arch.position.set(0, idx === 0 ? 1.2 : 1.85, zPos);
    arch.rotation.z = idx === 0 ? 0.045 : -0.05;
    group.add(arch);
  });
  // Gate Arena Monumental Flanking Ribs
  [-81.5, -97.5].forEach((zPos) => {
    const arch = new THREE.Mesh(sanctumArchGeo, mats.corruptedStone);
    arch.position.set(0, 2.4, zPos);
    arch.scale.set(1.26, 1.12, 1.05);
    group.add(arch);
  });

  // Flying Buttresses bracing outer chapel walls over the black abyss
  const buttressPlacements: Array<[number, number, number, number]> = [
    [-10.4, 0, 48.0, Math.PI],
    [10.4, 0, 48.0, 0],
    [-10.4, 0, 32.5, Math.PI],
    [10.4, 0, 32.5, 0],
    [-17.4, 0, 4.0, Math.PI],
    [17.4, 0, 4.0, 0],
    [-17.4, 0, -10.0, Math.PI],
    [17.4, 0, -10.0, 0],
    [-19.2, 1.2, -37.0, Math.PI],
    [19.2, 1.2, -37.0, 0],
    [19.2, 1.2, -54.0, 0],
  ];
  buttressPlacements.forEach(([bx, by, bz, rotY]) => {
    const b = createFlyingButtress(mats, disposables);
    b.position.set(bx, by, bz);
    b.rotation.y = rotY;
    group.add(b);
  });

  // === 5. RUINED PERIMETER MASONRY WALLS, PARAPETS & NORTHERN APSE ROSE WINDOW ===
  CHAPEL_WALLS.forEach((w) => {
    if (w.id.startsWith('gallery_base') || w.id === 'sanctum_central_altar') return;
    const width = w.maxX - w.minX;
    const height = w.maxY - w.minY;
    const depth = w.maxZ - w.minZ;
    const cx = (w.minX + w.maxX) / 2;
    const cz = (w.minZ + w.maxZ) / 2;
    const isCorrupted = cz < -28;
    const wallMat = isCorrupted ? mats.corruptedStone : mats.carvedStone;

    if (w.id.startsWith('parapet_')) {
      const wallGeo = new THREE.BoxGeometry(width, height * 0.72, depth);
      disposables.push(wallGeo);
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.position.set(cx, w.minY + height * 0.36, cz);
      wall.receiveShadow = true;
      group.add(wall);

      // Carved crenellation caps along parapet length
      const isAlongZ = depth >= width;
      const span = isAlongZ ? depth : width;
      const capCount = Math.max(2, Math.floor(span / 2.6));
      const capGeo = new THREE.BoxGeometry(
        isAlongZ ? width * 1.15 : 0.95,
        0.38,
        isAlongZ ? 0.95 : depth * 1.15
      );
      disposables.push(capGeo);
      for (let i = 0; i < capCount; i++) {
        const frac = capCount > 1 ? i / (capCount - 1) - 0.5 : 0;
        const cap = new THREE.Mesh(capGeo, mats.weatheredTrim);
        cap.position.set(
          cx + (isAlongZ ? 0 : frac * (span - 1.2)),
          w.minY + height * 0.84,
          cz + (isAlongZ ? frac * (span - 1.2) : 0)
        );
        group.add(cap);
      }
      return;
    }

    if (w.id === 'wall_apse_n') {
      // Monumental Northern Abyssal Apse & Shattered Grand Rose Window Crest
      const apseBaseGeo = new THREE.BoxGeometry(width, 6.2, depth);
      const spireGeo = new THREE.BoxGeometry(5.2, 19.5, depth * 1.2);
      const roseRingGeo = new THREE.TorusGeometry(5.4, 0.46, 8, 28);
      const innerRoseGeo = new THREE.TorusGeometry(2.5, 0.24, 6, 20);
      const spokeGeo = new THREE.BoxGeometry(0.18, 10.6, 0.26);
      disposables.push(apseBaseGeo, spireGeo, roseRingGeo, innerRoseGeo, spokeGeo);

      const apseBase = new THREE.Mesh(apseBaseGeo, mats.corruptedStone);
      apseBase.position.set(cx, w.minY + 3.1, cz);
      apseBase.receiveShadow = true;
      group.add(apseBase);

      for (const side of [-1, 1]) {
        const spire = new THREE.Mesh(spireGeo, mats.corruptedStone);
        spire.position.set(side * 12.2, w.minY + 9.75, cz);
        group.add(spire);
      }

      const roseRing = new THREE.Mesh(roseRingGeo, mats.weatheredTrim);
      roseRing.position.set(0, w.minY + 14.8, cz);
      group.add(roseRing);

      const innerRose = new THREE.Mesh(innerRoseGeo, mats.tarnishedIron);
      innerRose.position.set(0, w.minY + 14.8, cz);
      group.add(innerRose);

      for (let spoke = 0; spoke < 8; spoke++) {
        const bar = new THREE.Mesh(spokeGeo, mats.tarnishedIron);
        bar.position.set(0, w.minY + 14.8, cz);
        bar.rotation.z = (spoke / 8) * Math.PI;
        group.add(bar);
      }
      return;
    }

    // Region 1 Forsaken Entrance walls use sculpted stepped gothic bays & pilasters (zero flat boxy slabs)
    if (
      w.id === 'wall_south' ||
      w.id.startsWith('wall_portico_') ||
      w.id.startsWith('wall_narthex_')
    ) {
      group.add(buildForsakenEntranceWall(w, mats, castShadow, disposables));
      return;
    }

    const wallHeight = Math.min(height, 7.8);
    const wallGeo = new THREE.BoxGeometry(width, wallHeight, depth);
    const corniceGeo = new THREE.BoxGeometry(width + 0.24, 0.32, depth + 0.24);
    disposables.push(wallGeo, corniceGeo);

    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.set(cx, w.minY + wallHeight / 2, cz);
    wall.receiveShadow = true;
    wall.castShadow = castShadow;
    group.add(wall);

    const cornice = new THREE.Mesh(corniceGeo, mats.weatheredTrim);
    cornice.position.set(cx, w.minY + wallHeight + 0.14, cz);
    group.add(cornice);
  });

  // === 6. DOMINANT FORSAKEN ENTRANCE LANDMARK, BROKEN STATUES & HOLLOW SANCTUM ALTAR ===
  // Colossal Broken Guardian Statue towering outside the breached east portico parapet (zero collider conflict!)
  const colossalGuardian = createColossalGuardianStatue(mats, castShadow, disposables);
  colossalGuardian.position.set(11.6, 0, 31.2);
  colossalGuardian.rotation.y = -Math.PI * 0.3;
  group.add(colossalGuardian);

  // Shattered leaning stone greatsword blade shard & fallen pauldron fragment outside east portico breach
  const fallenBladeGeo = new THREE.BoxGeometry(0.68, 4.4, 0.22);
  const fallenStoneGeo = new THREE.DodecahedronGeometry(1.15, 0);
  disposables.push(fallenBladeGeo, fallenStoneGeo);
  const fallenBlade = new THREE.Mesh(fallenBladeGeo, mats.tarnishedIron);
  fallenBlade.position.set(10.8, 1.5, 37.2);
  fallenBlade.rotation.set(0.32, -0.45, 0.62);
  group.add(fallenBlade);
  const fallenCrown = new THREE.Mesh(fallenStoneGeo, mats.statueStone);
  fallenCrown.scale.set(1.25, 0.72, 1.05);
  fallenCrown.position.set(11.4, 0.6, 38.6);
  fallenCrown.rotation.set(0.25, 0.8, -0.18);
  group.add(fallenCrown);

  const statueSpecs: Array<[number, number, number, number, boolean]> = [
    [-7.6, 0, 49.0, Math.PI * 0.35, false],
    [7.6, 0, 49.0, -Math.PI * 0.35, true],
    [-14.8, 0, 35.4, Math.PI * 0.25, false],
    [-8.4, 1.2, -19.2, Math.PI * 0.22, false],
    [8.4, 1.2, -19.2, -Math.PI * 0.22, false],
    [23.8, 1.6, -8.5, -Math.PI * 0.65, true],
  ];
  statueSpecs.forEach(([sx, sy, sz, rotY, intact]) => {
    const st = createBrokenStatue(mats, castShadow, disposables, intact);
    st.position.set(sx, sy, sz);
    st.rotation.y = rotY;
    group.add(st);
  });

  // Central Shattered Ritual Altar in Region 3 (Hollow Sanctum at (0, 1.2, -44.8))
  const altarGroup = new THREE.Group();
  altarGroup.position.set(0, 1.2, -44.8);
  const altarBaseGeo = new THREE.BoxGeometry(4.3, 0.36, 3.1);
  const altarBodyGeo = new THREE.BoxGeometry(3.4, 1.05, 2.2);
  const altarSlabGeo = new THREE.BoxGeometry(3.9, 0.24, 2.55);
  const altarCrackGeo = new THREE.BoxGeometry(2.8, 0.08, 0.22);
  const altarCrystalGeo = new THREE.OctahedronGeometry(0.48, 0);
  disposables.push(altarBaseGeo, altarBodyGeo, altarSlabGeo, altarCrackGeo, altarCrystalGeo);

  const altarBase = new THREE.Mesh(altarBaseGeo, mats.weatheredTrim);
  altarBase.position.y = 0.18;
  altarGroup.add(altarBase);
  const altarBody = new THREE.Mesh(altarBodyGeo, mats.corruptedStone);
  altarBody.position.y = 0.88;
  altarBody.castShadow = castShadow;
  altarGroup.add(altarBody);
  const altarSlab = new THREE.Mesh(altarSlabGeo, mats.darkSlate);
  altarSlab.position.y = 1.48;
  altarSlab.rotation.z = 0.03;
  altarGroup.add(altarSlab);
  const altarCrack = new THREE.Mesh(altarCrackGeo, mats.violetEmber);
  altarCrack.position.set(0, 1.61, 0);
  altarCrack.rotation.y = 0.18;
  altarGroup.add(altarCrack);
  const altarCrystal = new THREE.Mesh(altarCrystalGeo, mats.violetEmber);
  altarCrystal.position.set(0, 2.55, 0);
  altarGroup.add(altarCrystal);

  // Violet ritual inscription circle around the central altar
  const sanctumRuneGeo = new THREE.RingGeometry(5.6, 5.9, 36);
  const sanctumRuneMat = new THREE.MeshBasicMaterial({
    color: DARK_MYTHIC_INT.voidViolet,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
  });
  disposables.push(sanctumRuneGeo, sanctumRuneMat);
  const sanctumRune = new THREE.Mesh(sanctumRuneGeo, sanctumRuneMat);
  sanctumRune.rotation.x = -Math.PI / 2;
  sanctumRune.position.y = 0.05;
  altarGroup.add(sanctumRune);
  group.add(altarGroup);

  // === 7. THREE ANCIENT SEALS, FLOOR CONDUITS & VIOLET SANCTUM BARRIER (REGION 3 PUZZLE) ===
  interface SealVisual {
    id: SealId;
    crystal: THREE.Mesh;
    beacon: THREE.Mesh;
    crystalMat: THREE.MeshStandardMaterial;
    beaconMat: THREE.MeshBasicMaterial;
    conduitMat: THREE.MeshBasicMaterial;
    lockRuneMat: THREE.MeshBasicMaterial;
    baseY: number;
  }

  const sealPlinthGeo = new THREE.CylinderGeometry(0.95, 1.18, 0.55, 6);
  const sealMonolithGeo = new THREE.BoxGeometry(0.88, 2.35, 0.88);
  const sealCrystalGeo = new THREE.OctahedronGeometry(0.46, 0);
  const sealRingGeo = new THREE.RingGeometry(1.1, 1.32, 24);
  const sealBeaconGeo = new THREE.CylinderGeometry(0.18, 0.42, 9.5, 10, 1, true);
  const lockRuneGeo = new THREE.OctahedronGeometry(0.48, 0);
  disposables.push(
    sealPlinthGeo,
    sealMonolithGeo,
    sealCrystalGeo,
    sealRingGeo,
    sealBeaconGeo,
    lockRuneGeo
  );

  const sealVisuals: SealVisual[] = ANCIENT_SEALS.map((seal, idx) => {
    const sg = new THREE.Group();
    sg.position.set(seal.position.x, seal.position.y, seal.position.z);

    const plinth = new THREE.Mesh(sealPlinthGeo, mats.weatheredTrim);
    plinth.position.y = 0.275;
    plinth.receiveShadow = true;
    sg.add(plinth);

    const monolith = new THREE.Mesh(sealMonolithGeo, mats.darkSlate);
    monolith.position.y = 1.68;
    monolith.castShadow = castShadow;
    sg.add(monolith);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: DARK_MYTHIC_INT.voidVioletBright,
      emissive: DARK_MYTHIC_INT.voidViolet,
      emissiveIntensity: 1.9,
      roughness: 0.24,
      metalness: 0.16,
    });
    disposables.push(crystalMat);
    const crystal = new THREE.Mesh(sealCrystalGeo, crystalMat);
    crystal.position.y = 3.35;
    sg.add(crystal);

    const ringMat = new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.voidViolet,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
    });
    disposables.push(ringMat);
    const ring = new THREE.Mesh(sealRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    sg.add(ring);

    const beaconMat = new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.voidViolet,
      transparent: true,
      opacity: 0.19,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(beaconMat);
    const beacon = new THREE.Mesh(sealBeaconGeo, beaconMat);
    beacon.position.y = 5.4;
    sg.add(beacon);

    group.add(sg);

    // Glowing floor energy conduit connecting this Seal straight to the Northern Sanctum Barrier!
    const targetX = (idx - 1) * 2.2;
    const targetZ = SANCTUM_BARRIER_Z + 0.5;
    const dx = targetX - seal.position.x;
    const dz = targetZ - seal.position.z;
    const length = Math.hypot(dx, dz);
    const conduitGeo = new THREE.PlaneGeometry(0.28, length);
    const conduitMat = new THREE.MeshBasicMaterial({
      color: 0x6b21a8,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    disposables.push(conduitGeo, conduitMat);
    const conduit = new THREE.Mesh(conduitGeo, conduitMat);
    conduit.rotation.x = -Math.PI / 2;
    conduit.rotation.z = -Math.atan2(dx, dz);
    conduit.position.set(
      (seal.position.x + targetX) / 2,
      seal.position.y + 0.045,
      (seal.position.z + targetZ) / 2
    );
    group.add(conduit);

    // 1 of 3 Barrier Lock Runes mounted prominently above the Northern Sanctum Barrier Archway!
    const lockRuneMat = new THREE.MeshBasicMaterial({
      color: 0x7e22ce,
      transparent: true,
      opacity: 0.85,
    });
    disposables.push(lockRuneMat);
    const lockRune = new THREE.Mesh(lockRuneGeo, lockRuneMat);
    lockRune.position.set((idx - 1) * 2.1, 8.15, SANCTUM_BARRIER_Z + 0.35);
    group.add(lockRune);

    return {
      id: seal.id,
      crystal,
      beacon,
      crystalMat,
      beaconMat,
      conduitMat,
      lockRuneMat,
      baseY: 3.35,
    };
  });

  // Northern Sanctum Barrier Archway & Animated Violet Arcane Barrier Curtain
  const barrierArchGeo = createPointedArchGeometry(10.6, 6.4, 11.2, 0.95, 1.3);
  const barrierPlaneGeo = new THREE.PlaneGeometry(10.2, 7.6);
  const barrierMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.62 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float wave = 0.5 + 0.5 * sin(vUv.y * 22.0 - uTime * 3.4 + sin(vUv.x * 10.0) * 1.2);
        float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float vFade = smoothstep(1.0, 0.2, vUv.y);
        vec3 col = mix(vec3(0.48, 0.14, 0.85), vec3(0.82, 0.52, 1.0), wave * 0.65);
        float alpha = (0.34 + wave * 0.36) * edge * vFade * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(barrierArchGeo, barrierPlaneGeo, barrierMat);

  const barrierArch = new THREE.Mesh(barrierArchGeo, mats.corruptedStone);
  barrierArch.position.set(0, 1.2, SANCTUM_BARRIER_Z);
  group.add(barrierArch);

  const barrierMesh = new THREE.Mesh(barrierPlaneGeo, barrierMat);
  barrierMesh.position.set(0, 1.2 + 3.8, SANCTUM_BARRIER_Z);
  group.add(barrierMesh);

  // === 8. OPTIONAL DISCOVERY LORE SHRINES & CHECKPOINT WAYSTONES ===
  interface DiscoveryVisual {
    id: DiscoveryId;
    orb: THREE.Mesh;
    orbMat: THREE.MeshStandardMaterial;
  }
  const shrineBaseGeo = new THREE.CylinderGeometry(0.68, 0.86, 1.05, 6);
  const shrineOrbGeo = new THREE.OctahedronGeometry(0.32, 1);
  const waystoneGeo = new THREE.CylinderGeometry(0.28, 0.52, 2.2, 6);
  disposables.push(shrineBaseGeo, shrineOrbGeo, waystoneGeo);

  const discoveryVisuals: DiscoveryVisual[] = ADVENTURE_DISCOVERIES.map((d) => {
    const dg = new THREE.Group();
    dg.position.set(d.position.x, d.position.y, d.position.z);

    const base = new THREE.Mesh(shrineBaseGeo, mats.statueStone);
    base.position.y = 0.525;
    base.receiveShadow = true;
    dg.add(base);

    const orbMat = new THREE.MeshStandardMaterial({
      color: DARK_MYTHIC_INT.emberGoldBright,
      emissive: DARK_MYTHIC_INT.emberGold,
      emissiveIntensity: 1.75,
      roughness: 0.24,
      metalness: 0.14,
    });
    disposables.push(orbMat);
    const orb = new THREE.Mesh(shrineOrbGeo, orbMat);
    orb.position.y = 1.65;
    dg.add(orb);

    group.add(dg);
    return { id: d.id, orb, orbMat };
  });

  // Checkpoint Waystones at Cloister Threshold & Abyssal Causeway
  interface WaystoneVisual {
    id: CheckpointId;
    gemMat: THREE.MeshStandardMaterial;
    gem: THREE.Mesh;
  }
  const waystoneVisuals: WaystoneVisual[] = (['cp_cloister', 'cp_sanctum_gate'] as CheckpointId[]).map(
    (cpId) => {
      const cp = ADVENTURE_CHECKPOINTS[cpId];
      const wg = new THREE.Group();
      wg.position.set(cp.spawnPos.x - 3.6, cp.spawnPos.y, cp.spawnPos.z);

      const stone = new THREE.Mesh(waystoneGeo, mats.weatheredTrim);
      stone.position.y = 1.1;
      wg.add(stone);

      const gemMat = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        emissive: 0x0f172a,
        emissiveIntensity: 0.5,
        roughness: 0.25,
        metalness: 0.2,
      });
      disposables.push(gemMat);
      const gem = new THREE.Mesh(shrineOrbGeo, gemMat);
      gem.position.y = 2.65;
      wg.add(gem);

      group.add(wg);
      return { id: cpId, gemMat, gem };
    }
  );

  // === 9. MONUMENTAL ABYSSAL GATE WITH ANIMATED OPENING DOORS (REGION 4 FINALE) ===
  const gateFrameGeo = createPointedArchGeometry(7.2, 6.2, 10.6, 0.85, 1.15);
  const gateDoorGeo = new THREE.BoxGeometry(3.55, 7.2, 0.42);
  const gateBraceGeo = new THREE.BoxGeometry(3.45, 0.28, 0.52);
  const gatePortalGeo = new THREE.PlaneGeometry(6.8, 9.6);
  disposables.push(gateFrameGeo, gateDoorGeo, gateBraceGeo, gatePortalGeo);

  const gateFrame = new THREE.Mesh(gateFrameGeo, mats.weatheredTrim);
  gateFrame.position.set(SANCTUARY_GATE_POS.x, SANCTUARY_GATE_POS.y, SANCTUARY_GATE_POS.z - 0.6);
  group.add(gateFrame);

  // Twin Colossal Pivoting Gate Doors (swing outward into the abyssal rift when Exemplar falls!)
  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(
    SANCTUARY_GATE_POS.x - 3.55,
    SANCTUARY_GATE_POS.y,
    SANCTUARY_GATE_POS.z - 0.45
  );
  const leftDoor = new THREE.Mesh(gateDoorGeo, mats.darkSlate);
  leftDoor.position.set(1.775, 3.6, 0);
  leftDoorPivot.add(leftDoor);
  [1.4, 3.6, 5.8].forEach((by) => {
    const brace = new THREE.Mesh(gateBraceGeo, mats.tarnishedIron);
    brace.position.set(1.775, by, 0);
    leftDoorPivot.add(brace);
  });
  group.add(leftDoorPivot);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(
    SANCTUARY_GATE_POS.x + 3.55,
    SANCTUARY_GATE_POS.y,
    SANCTUARY_GATE_POS.z - 0.45
  );
  const rightDoor = new THREE.Mesh(gateDoorGeo, mats.darkSlate);
  rightDoor.position.set(-1.775, 3.6, 0);
  rightDoorPivot.add(rightDoor);
  [1.4, 3.6, 5.8].forEach((by) => {
    const brace = new THREE.Mesh(gateBraceGeo, mats.tarnishedIron);
    brace.position.set(-1.775, by, 0);
    rightDoorPivot.add(brace);
  });
  group.add(rightDoorPivot);

  const gatePortalMat = new THREE.MeshBasicMaterial({
    color: 0x3b0764,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(gatePortalMat);
  const gatePortalMesh = new THREE.Mesh(gatePortalGeo, gatePortalMat);
  gatePortalMesh.position.set(
    SANCTUARY_GATE_POS.x,
    SANCTUARY_GATE_POS.y + 4.8,
    SANCTUARY_GATE_POS.z - 0.85
  );
  group.add(gatePortalMesh);

  // Within strict PointLight budget (2 unshadowed accent lights inside chapelBuilder!)
  const gateLight = new THREE.PointLight(DARK_MYTHIC_INT.spectralCyan, 1.6, 28, 1.7);
  gateLight.position.set(
    SANCTUARY_GATE_POS.x,
    SANCTUARY_GATE_POS.y + 4.5,
    SANCTUARY_GATE_POS.z + 2.2
  );
  group.add(gateLight);

  // Warm Ember Gold (#D39A56) brazier wash contrasting with cool moonlight in the Forsaken Entrance
  const regionalLight = new THREE.PointLight(DARK_MYTHIC_INT.emberGold, 2.8, 30, 1.55);
  regionalLight.position.set(1.8, 4.4, 41.0);
  group.add(regionalLight);

  // === 10. REGIONAL STONE BRAZIERS (WARM AMBER -> COLD CYAN -> RITUAL VIOLET -> CYAN/VIOLET) ===
  const brazierPlacements: Array<[number, number, number, 'warm' | 'cyan' | 'violet']> = [
    // Region 1: Warm restrained embers welcoming the traveler into the ruin
    [-5.8, 0, 49.5, 'warm'],
    [5.8, 0, 49.5, 'warm'],
    [-5.8, 0, 38.5, 'warm'],
    [5.8, 0, 38.5, 'warm'],
    [-4.1, 0, 18.8, 'cyan'],
    [4.1, 0, 18.8, 'cyan'],
    // Region 2: Cold cyan spectral braziers in the Shattered Cloister
    [-6.6, 0, 8.8, 'cyan'],
    [6.6, 0, 8.8, 'cyan'],
    [-6.2, 0, -13.6, 'cyan'],
    [6.2, 0, -13.6, 'cyan'],
    // Region 3: Violet abyssal braziers marking deepening corruption in the Hollow Sanctum
    [-4.4, 1.2, -26.8, 'violet'],
    [4.4, 1.2, -26.8, 'violet'],
    [-12.5, 1.2, -33.0, 'violet'],
    [12.5, 1.2, -33.0, 'violet'],
    [-12.5, 1.2, -57.5, 'violet'],
    [12.5, 1.2, -57.5, 'violet'],
    // Region 4: Cyan & violet twin flames lining the Abyssal Causeway & Gate Arena
    [-3.8, 1.2, -64.5, 'cyan'],
    [3.8, 1.2, -64.5, 'cyan'],
    [-8.5, 2.4, -77.5, 'violet'],
    [8.5, 2.4, -77.5, 'violet'],
    [-7.5, 2.4, -101.5, 'cyan'],
    [7.5, 2.4, -101.5, 'cyan'],
  ];
  brazierPlacements.forEach(([bx, by, bz, kind]) => {
    const mat =
      kind === 'warm'
        ? mats.warmEmber
        : kind === 'violet'
        ? mats.violetEmber
        : mats.brazierEmber;
    const b = createStoneBrazier(mats, mat, brazierGeos);
    b.position.set(bx, by, bz);
    group.add(b);
  });

  // === 11. VOLUMETRIC-STYLE COLD MOONLIGHT SHAFTS THROUGH CRACKED VAULTS ===
  const beamShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x88c7d8) },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vFresnel;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vec3 v = normalize(-mvPos.xyz);
        vFresnel = abs(dot(n, v));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vUv;
      varying float vFresnel;
      void main() {
        float verticalFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float edgeFade = pow(vFresnel, 1.45);
        float shimmer = 0.88 + 0.12 * sin(uTime * 0.6 + vUv.y * 5.0);
        float alpha = verticalFade * edgeFade * 0.16 * shimmer;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(beamShaderMat);

  const shaftSpecs: Array<[number, number, number, number]> = [
    [1.6, 10.2, 43.0, 2.1],
    [-2.0, 9.8, 28.0, 1.9],
    [-1.2, 9.5, 14.8, 1.8],
    [2.5, 10.5, 1.0, 2.4],
    [-2.8, 10.5, -7.2, 2.3],
    [0.0, 11.5, -44.8, 2.7],
    [0.0, 13.0, -92.0, 3.2],
  ];
  shaftSpecs.forEach(([sx, sy, sz, rad]) => {
    const cylGeo = new THREE.CylinderGeometry(rad * 0.55, rad * 1.45, 23, 12, 1, true);
    disposables.push(cylGeo);
    const beam = new THREE.Mesh(cylGeo, beamShaderMat);
    beam.position.set(sx, sy, sz);
    beam.rotation.z = -0.28;
    beam.rotation.x = 0.16;
    group.add(beam);
  });

  // === 12. DISTANT FLOATING MONOLITHS & RUINED SPIRES IN THE BLACK ABYSS ===
  const spireGeo = new THREE.BoxGeometry(1, 1, 1);
  disposables.push(spireGeo);
  const distantSpireData: Array<[number, number, number, number, number, number]> = [
    [-28, -4, 42, 4.8, 30, 4.8],
    [30, -2, 36, 5.2, 34, 5.2],
    [-34, 2, -6, 6.2, 38, 6.2],
    [38, 0, -10, 5.5, 34, 5.5],
    [-38, 4, -44, 6.5, 42, 6.5],
    [40, 2, -48, 5.8, 38, 5.8],
    [-32, 5, -86, 6.4, 44, 6.4],
    [34, 4, -90, 6.2, 42, 6.2],
    [0, 10, -132, 12.0, 58, 7.5],
  ];
  distantSpireData.forEach(([x, y, z, sx, sy, sz], i) => {
    const mesh = new THREE.Mesh(spireGeo, mats.abyssRock);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.y = i * 0.42;
    group.add(mesh);
  });

  // === 13. INSTANCED FALLEN MASONRY RUBBLE & SUSPENDED ABYSSAL FRAGMENTS ===
  const rubbleCount = 86;
  const rubbleGeo = new THREE.DodecahedronGeometry(0.45, 0);
  disposables.push(rubbleGeo);
  const rubbleMesh = new THREE.InstancedMesh(rubbleGeo, mats.carvedStone, rubbleCount);
  rubbleMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const rubbleTint = new THREE.Color();

  const anchors: Array<[number, number, number]> = [
    [-8.2, 0, 51.0], [8.2, 0, 49.5], [-8.4, 0, 32.5], [8.4, 0, 33.5],
    [-14.5, 0, 40.8], [-6.6, 0, 20.6], [6.5, 0, 21.0],
    [-9.5, 0, 7.8], [9.5, 0, 7.4], [-10.5, 0, -2.2], [10.4, 0, -3.5],
    [-9.4, 0, -12.8], [9.4, 0, -12.6], [23.8, 1.6, -1.2],
    [-8.8, 1.2, -22.2], [8.8, 1.2, -22.0],
    [-16.8, 1.2, -32.2], [16.8, 1.2, -32.6], [-16.6, 1.2, -57.2], [16.8, 1.2, -57.8],
    [-22.8, 1.2, -46.2], [-14.2, 2.4, -77.0], [14.2, 2.4, -77.5],
    [-14.5, 2.4, -103.5], [14.5, 2.4, -103.5],
  ];
  for (let i = 0; i < rubbleCount; i++) {
    const anchor = anchors[i % anchors.length];
    const seed = (i * 1.6180339) % 1;
    const ang = i * 2.39996;
    const dist = 0.55 + seed * 1.15;
    const sx = 0.55 + ((i * 7) % 10) * 0.09;
    const sy = 0.32 + ((i * 5) % 10) * 0.06;
    const sz = 0.55 + ((i * 3) % 10) * 0.08;
    dummy.position.set(
      anchor[0] + Math.cos(ang) * dist,
      anchor[1] + sy * 0.25,
      anchor[2] + Math.sin(ang) * dist
    );
    dummy.rotation.set(seed * 1.2, ang, seed * 0.8);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rubbleMesh.setMatrixAt(i, dummy.matrix);
    const shade = 0.72 + seed * 0.28;
    rubbleTint.setRGB(shade, shade * 0.98, shade * 0.96);
    rubbleMesh.setColorAt(i, rubbleTint);
  }
  rubbleMesh.instanceMatrix.needsUpdate = true;
  if (rubbleMesh.instanceColor) rubbleMesh.instanceColor.needsUpdate = true;
  rubbleMesh.computeBoundingSphere();
  group.add(rubbleMesh);

  // Suspended floating architectural fragments over Hollow Sanctum & Abyssal Gate (InstancedMesh!)
  const floatCount = 32;
  const floatGeo = new THREE.BoxGeometry(1.4, 0.85, 1.1);
  disposables.push(floatGeo);
  const floatMesh = new THREE.InstancedMesh(floatGeo, mats.corruptedStone, floatCount);
  floatMesh.frustumCulled = false;
  const floatBases: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; phase: number }> = [];
  for (let i = 0; i < floatCount; i++) {
    const inGate = i >= 18;
    const side = i % 2 === 0 ? -1 : 1;
    const t = ((i * 37) % 100) / 100;
    const x = inGate ? side * (11.0 + t * 12.0) : side * (6.5 + t * 10.5);
    const y = inGate ? 8.0 + (i % 5) * 2.2 : 8.5 + (i % 4) * 2.1;
    const z = inGate ? -66.0 - t * 38.0 : -32.0 - t * 28.0;
    floatBases.push({
      x,
      y,
      z,
      sx: 0.75 + (i % 4) * 0.35,
      sy: 0.65 + (i % 3) * 0.28,
      sz: 0.7 + ((i + 1) % 4) * 0.32,
      phase: i * 0.71,
    });
  }
  group.add(floatMesh);

  // === 14. DRIFTING CATHEDRAL ASH & SUPERNATURAL MOTES ===
  const ashCount = 240;
  const ashPositions = new Float32Array(ashCount * 3);
  const ashSpeeds = new Float32Array(ashCount);
  for (let i = 0; i < ashCount; i++) {
    ashPositions[i * 3] = (Math.random() - 0.5) * 40;
    ashPositions[i * 3 + 1] = 0.5 + Math.random() * 15;
    ashPositions[i * 3 + 2] = -108 + Math.random() * 164;
    ashSpeeds[i] = 0.24 + Math.random() * 0.52;
  }
  const ashGeo = new THREE.BufferGeometry();
  ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPositions, 3));
  disposables.push(ashGeo);
  const ashMat = new THREE.PointsMaterial({
    color: 0xcbd5e1,
    size: 0.14,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(ashMat);
  const ashPoints = new THREE.Points(ashGeo, ashMat);
  group.add(ashPoints);

  let gateDoorAngle = 0;
  let barrierOpacity = 0.62;

  const update = (dt: number, elapsed: number, state: ChapelVisualState) => {
    beamShaderMat.uniforms.uTime.value = elapsed;
    barrierMat.uniforms.uTime.value = elapsed;

    // Gentle brazier ember pulses
    mats.brazierEmber.emissiveIntensity = 1.6 + Math.sin(elapsed * 3.8) * 0.32;
    mats.warmEmber.emissiveIntensity = 1.65 + Math.sin(elapsed * 4.4 + 0.8) * 0.28;
    mats.violetEmber.emissiveIntensity = 1.75 + Math.sin(elapsed * 3.1 + 1.5) * 0.35;

    // Central Sanctum Altar floating crystal
    altarCrystal.rotation.y = elapsed * 0.85;
    altarCrystal.position.y = 2.55 + Math.sin(elapsed * 1.9) * 0.16;

    // Three Ancient Seals, Floor Conduits & Barrier Lock Runes
    for (let i = 0; i < sealVisuals.length; i++) {
      const sv = sealVisuals[i];
      const active = state.activatedSeals[sv.id];
      sv.crystal.rotation.y = elapsed * (active ? 2.1 : 0.75) + i;
      sv.crystal.position.y = sv.baseY + Math.sin(elapsed * (active ? 3.2 : 1.6) + i) * 0.14;
      if (active) {
        sv.crystalMat.color.setHex(DARK_MYTHIC_INT.spectralCyanBright);
        sv.crystalMat.emissive.setHex(DARK_MYTHIC_INT.spectralCyan);
        sv.crystalMat.emissiveIntensity = 2.35 + Math.sin(elapsed * 4.0) * 0.3;
        sv.beaconMat.color.setHex(DARK_MYTHIC_INT.spectralCyan);
        sv.beaconMat.opacity = 0.26 + Math.sin(elapsed * 3.2) * 0.05;
        sv.conduitMat.color.setHex(DARK_MYTHIC_INT.spectralCyan);
        sv.conduitMat.opacity = 0.68;
        sv.lockRuneMat.color.setHex(DARK_MYTHIC_INT.spectralCyanBright);
      } else {
        sv.crystalMat.color.setHex(DARK_MYTHIC_INT.voidVioletBright);
        sv.crystalMat.emissive.setHex(DARK_MYTHIC_INT.voidViolet);
        sv.crystalMat.emissiveIntensity = 1.7 + Math.sin(elapsed * 2.4 + i) * 0.25;
        sv.beaconMat.color.setHex(DARK_MYTHIC_INT.voidViolet);
        sv.beaconMat.opacity = 0.16 + Math.sin(elapsed * 2.0 + i) * 0.04;
        sv.conduitMat.color.setHex(DARK_MYTHIC_INT.voidVioletDeep);
        sv.conduitMat.opacity = 0.28;
        sv.lockRuneMat.color.setHex(DARK_MYTHIC_INT.voidVioletDeep);
      }
    }

    // Smoothly dissolve Sanctum Barrier when all 3 seals are lit
    const targetBarrierOp = state.barrierUnlocked ? 0 : 0.64;
    barrierOpacity += (targetBarrierOp - barrierOpacity) * (1 - Math.exp(-5.0 * dt));
    barrierMat.uniforms.uOpacity.value = barrierOpacity;
    barrierMesh.visible = barrierOpacity > 0.02;

    // Optional Discovery Shrines pulse softly until inspected
    for (let i = 0; i < discoveryVisuals.length; i++) {
      const dv = discoveryVisuals[i];
      const found = state.discoveries[dv.id];
      dv.orb.rotation.y = elapsed * 1.1 + i;
      dv.orb.position.y = 1.65 + Math.sin(elapsed * 2.2 + i) * 0.1;
      dv.orbMat.emissiveIntensity = found ? 0.55 : 1.75 + Math.sin(elapsed * 3.0 + i) * 0.3;
    }

    // Checkpoint Waystones glow Spectral Cyan once reached
    const cpOrder: CheckpointId[] = ['cp_entrance', 'cp_cloister', 'cp_sanctum_gate'];
    const reachedIdx = cpOrder.indexOf(state.activeCheckpoint);
    for (let i = 0; i < waystoneVisuals.length; i++) {
      const wv = waystoneVisuals[i];
      const lit = cpOrder.indexOf(wv.id) <= reachedIdx;
      wv.gem.rotation.y = elapsed * (lit ? 1.8 : 0.5);
      wv.gemMat.color.setHex(lit ? DARK_MYTHIC_INT.spectralCyanBright : DARK_MYTHIC_INT.ironSlateLight);
      wv.gemMat.emissive.setHex(lit ? DARK_MYTHIC_INT.spectralCyan : DARK_MYTHIC_INT.obsidian);
      wv.gemMat.emissiveIntensity = lit ? 1.95 : 0.35;
    }

    // Regional ambient point light smoothly follows active chapel region within budget
    if (state.playerZ >= 12) {
      regionalLight.color.setHex(DARK_MYTHIC_INT.emberGold);
      regionalLight.position.set(1.8, 4.4, 41.0);
      regionalLight.intensity = 2.8;
    } else if (state.playerZ >= -22) {
      regionalLight.color.setHex(DARK_MYTHIC_INT.spectralCyan);
      regionalLight.position.set(0, 4.0, -3.0);
      regionalLight.intensity = 2.2;
    } else if (state.playerZ >= -62) {
      regionalLight.color.setHex(DARK_MYTHIC_INT.voidViolet);
      regionalLight.position.set(0, 5.2, -44.8);
      regionalLight.intensity = 2.8;
    } else {
      regionalLight.color.setHex(DARK_MYTHIC_INT.spectralCyan);
      regionalLight.position.set(0, 5.5, -88.0);
      regionalLight.intensity = 2.5;
    }

    // Monumental Abyssal Gate animated twin stone doors & energy rift
    const targetDoorAngle = state.finalGateOpen ? 1.24 : 0;
    gateDoorAngle += (targetDoorAngle - gateDoorAngle) * (1 - Math.exp(-2.6 * dt));
    leftDoorPivot.rotation.y = -gateDoorAngle;
    rightDoorPivot.rotation.y = gateDoorAngle;

    if (state.finalGateOpen) {
      gatePortalMat.color.setHex(DARK_MYTHIC_INT.spectralCyan);
      gatePortalMat.opacity = 0.48 + Math.sin(elapsed * 3.8) * 0.1;
      gateLight.color.setHex(DARK_MYTHIC_INT.spectralCyan);
      gateLight.intensity = 4.4 + Math.sin(elapsed * 3.0) * 0.75;
    } else {
      gatePortalMat.color.setHex(DARK_MYTHIC_INT.voidVioletDeep);
      gatePortalMat.opacity = 0.18 + Math.sin(elapsed * 1.6) * 0.04;
      gateLight.color.setHex(DARK_MYTHIC_INT.voidViolet);
      gateLight.intensity = 1.85;
    }

    // Slowly bob suspended abyssal stone shards in Region 3 & 4
    for (let i = 0; i < floatCount; i++) {
      const fb = floatBases[i];
      dummy.position.set(fb.x, fb.y + Math.sin(elapsed * 0.75 + fb.phase) * 0.38, fb.z);
      dummy.rotation.set(
        Math.sin(elapsed * 0.25 + fb.phase) * 0.18,
        fb.phase + elapsed * 0.12,
        Math.cos(elapsed * 0.22 + fb.phase) * 0.15
      );
      dummy.scale.set(fb.sx, fb.sy, fb.sz);
      dummy.updateMatrix();
      floatMesh.setMatrixAt(i, dummy.matrix);
    }
    floatMesh.instanceMatrix.needsUpdate = true;

    // Drift ash motes gently upward
    const posAttr = ashGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < ashCount; i++) {
      arr[i * 3] += Math.sin(elapsed * 0.5 + i) * 0.18 * dt;
      arr[i * 3 + 1] += ashSpeeds[i] * dt;
      if (arr[i * 3 + 1] > 16) {
        arr[i * 3 + 1] = 0.4;
      }
    }
    posAttr.needsUpdate = true;
  };

  return {
    group,
    gatePortalMesh,
    gatePortalMat,
    gateLight,
    ashPoints,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
