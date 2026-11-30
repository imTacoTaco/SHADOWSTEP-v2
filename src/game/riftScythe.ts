import * as THREE from 'three';

export interface RiftScytheVisual {
  group: THREE.Group;
  setExtension: (extensionRatio: number, sweepAngle?: number) => void;
  update: (dt: number, elapsed: number, attackIntensity: number) => void;
  dispose: () => void;
}

const CHAIN_SEGMENT_COUNT = 12;
const MAX_VISUAL_EXTENSION = 2.85;

/**
 * Builds the composite procedural 3D Rift Scythe:
 * - Obsidian haft + counterweight pommel seated in right hand
 * - Curved obsidian crescent scythe blade with glowing teal fracture inner edge
 * - 12-segment procedural spectral chain linking the hand anchor to the extended scythe head
 *   during Chain Lash, Crescent Sweep, Rift Reap, and Severance attacks.
 *
 * Local coordinates: +Z = weapon forward reach, ±Y = crescent blade plane, ±X = blade thickness.
 */
export function buildRiftScytheVisual(castShadow = true): RiftScytheVisual {
  const group = new THREE.Group();
  group.name = 'RiftScytheVisual';
  group.position.set(-0.022, 0.075, 0.015);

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

  const obsidianMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0d121b,
      metalness: 0.86,
      roughness: 0.25,
    })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x263242,
      metalness: 0.84,
      roughness: 0.28,
    })
  );
  const gripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x101318,
      metalness: 0.14,
      roughness: 0.88,
    })
  );
  const riftTealMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x14b8a6,
      emissiveIntensity: 1.8,
      metalness: 0.2,
      roughness: 0.16,
    })
  );
  const chainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x2dd4bf,
      emissiveIntensity: 2.1,
      metalness: 0.4,
      roughness: 0.2,
      transparent: true,
      opacity: 0.92,
    })
  );

  // 1. Hand-anchored grip haft (stays securely inside player's right hand even when head lashes out)
  const haftGroup = new THREE.Group();
  group.add(haftGroup);

  const gripShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.02, 0.022, 0.72, 10)),
    gripMat
  );
  gripShaft.rotation.x = Math.PI / 2;
  gripShaft.position.set(0, 0, -0.02);
  gripShaft.castShadow = castShadow;
  haftGroup.add(gripShaft);

  const collarGeo = trackGeo(new THREE.TorusGeometry(0.026, 0.006, 6, 12));
  for (const cz of [-0.32, -0.14, 0.12, 0.3]) {
    const collar = new THREE.Mesh(collarGeo, steelMat);
    collar.position.set(0, 0, cz);
    haftGroup.add(collar);
  }

  // Chain spool emitter at the front of the hand grip
  const spool = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.036, 0.03, 0.09, 8)),
    steelMat
  );
  spool.rotation.x = Math.PI / 2;
  spool.position.set(0, 0, 0.36);
  haftGroup.add(spool);

  const spoolCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.032, 0)), riftTealMat);
  spoolCore.position.set(0, 0, 0.41);
  haftGroup.add(spoolCore);

  // Counterweight pommel spike
  const pommel = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.15, 5)), obsidianMat);
  pommel.rotation.x = -Math.PI / 2;
  pommel.position.set(0, 0, -0.44);
  haftGroup.add(pommel);

  // 2. Extendable Scythe Head assembly (rides forward along +Z on the spectral chain)
  const headAssembly = new THREE.Group();
  headAssembly.position.set(0, 0, 0.96);
  group.add(headAssembly);

  // Upper shaft collar attached to head
  const upperShaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.021, 0.024, 0.62, 8)),
    obsidianMat
  );
  upperShaft.rotation.x = Math.PI / 2;
  upperShaft.position.set(0, 0, -0.28);
  upperShaft.castShadow = castShadow;
  headAssembly.add(upperShaft);

  // Heavy angular scythe socket housing
  const socket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.13, 0.22)), steelMat);
  socket.position.set(0, 0.015, 0.04);
  socket.castShadow = castShadow;
  headAssembly.add(socket);

  const socketCrystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.046, 0)), riftTealMat);
  socketCrystal.scale.set(0.75, 1.15, 1.35);
  socketCrystal.position.set(0, 0.02, 0.06);
  headAssembly.add(socketCrystal);

  // Back counterbalance pick-spike
  const backSpike = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.24, 4)), obsidianMat);
  backSpike.position.set(0, -0.14, 0.08);
  backSpike.rotation.x = Math.PI * 0.85;
  backSpike.castShadow = castShadow;
  headAssembly.add(backSpike);

  // Continuous sculpted obsidian crescent blade in the YZ plane (via +PI/2 Y-rotation: shape +X -> -Z, +Y -> +Y)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.14, 0.05);
  bladeShape.bezierCurveTo(-0.19, 0.28, -0.02, 0.58, 0.34, 0.67);
  bladeShape.bezierCurveTo(0.50, 0.70, 0.63, 0.64, 0.72, 0.51);
  bladeShape.bezierCurveTo(0.56, 0.56, 0.40, 0.56, 0.24, 0.49);
  bladeShape.bezierCurveTo(0.06, 0.41, -0.03, 0.24, -0.02, 0.06);
  bladeShape.closePath();

  const bladeGeo = trackGeo(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
      curveSegments: 16,
    })
  );
  const obsidianBlade = new THREE.Mesh(bladeGeo, obsidianMat);
  obsidianBlade.rotation.y = Math.PI / 2;
  obsidianBlade.position.set(-0.011, 0, 0);
  obsidianBlade.castShadow = castShadow;
  headAssembly.add(obsidianBlade);

  // Glowing concave rift-teal inner cutting edge tracing the inner crescent sweep
  const edgeShape = new THREE.Shape();
  edgeShape.moveTo(-0.02, 0.07);
  edgeShape.bezierCurveTo(-0.02, 0.25, 0.07, 0.42, 0.25, 0.50);
  edgeShape.bezierCurveTo(0.41, 0.57, 0.57, 0.57, 0.73, 0.505);
  edgeShape.bezierCurveTo(0.58, 0.525, 0.41, 0.52, 0.26, 0.445);
  edgeShape.bezierCurveTo(0.11, 0.37, 0.02, 0.22, 0.03, 0.07);
  edgeShape.closePath();

  const edgeGeo = trackGeo(
    new THREE.ExtrudeGeometry(edgeShape, {
      depth: 0.012,
      bevelEnabled: false,
      curveSegments: 16,
    })
  );
  const innerEdge = new THREE.Mesh(edgeGeo, riftTealMat);
  innerEdge.rotation.y = Math.PI / 2;
  innerEdge.position.set(-0.006, 0, 0);
  headAssembly.add(innerEdge);

  // Subtle dorsal steel spine accent near the socket root
  const spineRidge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.034, 0.22, 0.042)), steelMat);
  spineRidge.position.set(0, 0.19, 0.12);
  spineRidge.rotation.x = -0.26;
  spineRidge.castShadow = castShadow;
  headAssembly.add(spineRidge);

  // 3. 12-segment procedural animated spectral chain connecting spool (z=0.41) to headAssembly rear
  const chainLinkGeo = trackGeo(new THREE.TorusGeometry(0.032, 0.0085, 6, 10));
  const chainLinks: THREE.Mesh[] = [];
  for (let i = 0; i < CHAIN_SEGMENT_COUNT; i++) {
    const link = new THREE.Mesh(chainLinkGeo, chainMat);
    link.visible = false;
    group.add(link);
    chainLinks.push(link);
  }

  let targetExtension = 0;
  let currentExtension = 0;
  let targetSweepAngle = 0;
  let currentSweepAngle = 0;

  const setExtension = (extensionRatio: number, sweepAngle = 0): void => {
    targetExtension = Math.max(0, Math.min(1, extensionRatio));
    targetSweepAngle = sweepAngle;
  };

  const update = (dt: number, elapsed: number, attackIntensity: number): void => {
    const clampedIntensity = Math.max(0, Math.min(1, attackIntensity));
    const damp = 1 - Math.exp(-20 * Math.max(0.001, dt));
    currentExtension = THREE.MathUtils.lerp(currentExtension, targetExtension, damp);
    currentSweepAngle = THREE.MathUtils.lerp(currentSweepAngle, targetSweepAngle, damp);

    const extDist = currentExtension * MAX_VISUAL_EXTENSION;
    const headBaseZ = 0.96 + extDist;
    const lateralArc = Math.sin(currentSweepAngle) * extDist * 0.42;

    headAssembly.position.set(lateralArc, 0, headBaseZ);
    headAssembly.rotation.y = currentSweepAngle * 0.55;
    headAssembly.rotation.z = currentExtension * 0.35;

    const pulse = 0.85 + 0.15 * Math.sin(elapsed * 4.5);
    riftTealMat.emissiveIntensity = (1.65 + clampedIntensity * 1.45 + currentExtension * 1.2) * pulse;
    chainMat.emissiveIntensity = 1.85 + currentExtension * 1.5;

    const showChain = currentExtension > 0.04;
    const startZ = 0.42;
    const endZ = headBaseZ - 0.52;
    const spanZ = Math.max(0.08, endZ - startZ);

    for (let i = 0; i < CHAIN_SEGMENT_COUNT; i++) {
      const link = chainLinks[i];
      link.visible = showChain;
      if (!showChain) continue;
      const t = (i + 0.5) / CHAIN_SEGMENT_COUNT;
      const wave = Math.sin(t * Math.PI) * Math.sin(elapsed * 18 + t * 5.0) * 0.055 * currentExtension;
      const x = lateralArc * Math.pow(t, 1.35) + wave;
      const y = -Math.sin(t * Math.PI) * 0.06 * currentExtension;
      const z = startZ + spanZ * t;
      link.position.set(x, y, z);
      link.rotation.set(
        Math.PI * 0.5,
        i % 2 === 0 ? 0 : Math.PI * 0.5,
        currentSweepAngle * t * 0.5
      );
      const scale = 0.72 + currentExtension * 0.45;
      link.scale.setScalar(scale);
    }
  };

  const dispose = (): void => {
    for (const g of ownedGeos) g.dispose();
    for (const m of ownedMats) m.dispose();
    ownedGeos.length = 0;
    ownedMats.length = 0;
  };

  return { group, setExtension, update, dispose };
}
