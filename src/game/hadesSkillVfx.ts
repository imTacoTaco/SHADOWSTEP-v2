import * as THREE from 'three';

export interface LodgedCrystalVisualItem {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly count: number;
  readonly radius: number;
}

export interface DroppedCrystalVisualItem {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly age: number;
}

interface CastProjectileSlot {
  inUse: boolean;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
}

interface MachLanceSlot {
  active: boolean;
  group: THREE.Group;
  coneMesh: THREE.Mesh;
  coneMat: THREE.ShaderMaterial;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  dirX: number;
  dirZ: number;
  baseLen: number;
}

interface LightningBoltSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

interface GroundBurstSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
  startRadius: number;
  endRadius: number;
  spinY: number;
}

const CAST_PROJECTILE_POOL = 5;
const LODGED_CRYSTAL_POOL = 8;
const DROPPED_CRYSTAL_POOL = 6;
const MACH_LANCE_POOL = 4;
const LIGHTNING_BOLT_POOL = 8;
const GROUND_BURST_POOL = 6;

function createCrystalShardGeo(): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(0.24, 0);
  geo.scale(0.68, 1.48, 0.68);
  return geo;
}

function createSkyPillarShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uPrimaryColor: { value: new THREE.Color(0xf43f5e) },
      uSecondaryColor: { value: new THREE.Color(0x38e8f2) },
      uIntensity: { value: 1.0 },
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
      uniform float uProgress;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        float p = clamp(uProgress, 0.0, 1.0);
        // Spiral ascending energy ribbons along the sky-piercing beam
        float helixA = sin((vUv.x * 6.28318 * 3.0) + vUv.y * 14.0 - uTime * 22.0);
        float helixB = sin((vUv.x * 6.28318 * 5.0) - vUv.y * 20.0 - uTime * 30.0);
        float streaks = smoothstep(0.15, 0.85, helixA * 0.55 + helixB * 0.45 + 0.35);

        float verticalFade = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
        float lifeFade = (1.0 - smoothstep(0.28, 1.0, p));

        vec3 col = mix(uPrimaryColor, uSecondaryColor, smoothstep(0.25, 0.78, helixA * 0.5 + 0.5));
        col = mix(col, vec3(1.0, 0.99, 1.0), streaks * 0.62);

        float alpha = (0.34 + streaks * 0.66) * verticalFade * lifeFade * uIntensity;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

function createGroundSigilShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uPrimaryColor: { value: new THREE.Color(0xf43f5e) },
      uSecondaryColor: { value: new THREE.Color(0x38e8f2) },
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
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      varying vec2 vUv;

      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        if (r > 1.0) discard;
        float ang = atan(c.y, c.x);
        float p = clamp(uProgress, 0.0, 1.0);

        // Crisp expanding outer shock ring + 12 jagged radial fracture spokes
        float outerBand = smoothstep(0.62, 0.84, r) * (1.0 - smoothstep(0.92, 1.0, r));
        float innerBand = smoothstep(0.32, 0.44, r) * (1.0 - smoothstep(0.50, 0.62, r));
        float spokes = smoothstep(0.58, 0.92, abs(cos(ang * 6.0 + p * 3.0))) * smoothstep(0.25, 0.9, r);

        float pattern = clamp(outerBand * 1.15 + innerBand * 0.6 + spokes * 0.55, 0.0, 1.0);
        float life = 1.0 - smoothstep(0.32, 1.0, p);

        vec3 col = mix(uPrimaryColor, uSecondaryColor, smoothstep(0.45, 0.92, r));
        col = mix(col, vec3(1.0), smoothstep(0.78, 0.94, r) * 0.72);

        float alpha = pattern * life * 0.92;
        if (alpha < 0.025) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

function createMachLanceMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uCoreColor: { value: new THREE.Color(0x67f5ff) },
      uEdgeColor: { value: new THREE.Color(0xffffff) },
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
      uniform vec3 uCoreColor;
      uniform vec3 uEdgeColor;
      varying vec2 vUv;

      void main() {
        float p = clamp(uProgress, 0.0, 1.0);
        // vUv.y: 0 = cone base behind, 1 = razor spear tip ahead
        float tipGlow = smoothstep(0.45, 1.0, vUv.y);
        float stripe = 0.65 + 0.35 * sin(vUv.x * 6.28318 * 6.0);
        float tailFade = smoothstep(0.0, 0.24, vUv.y);
        float life = 1.0 - smoothstep(0.34, 1.0, p);
        vec3 col = mix(uCoreColor, uEdgeColor, tipGlow * 0.85);
        float alpha = tailFade * stripe * life * 0.94;
        if (alpha < 0.03) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

function createJaggedLightningGeometry(): THREE.BufferGeometry {
  const segments = 9;
  const positions: number[] = [];
  const indices: number[] = [];
  const offsets = [0, 0.22, -0.18, 0.28, -0.24, 0.16, -0.26, 0.18, -0.1, 0];
  const halfW = 0.11;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const y = t; // 0 = impact at enemy, 1 = storm sky above
    const jx = offsets[i] ?? 0;
    const jz = (offsets[(i + 3) % offsets.length] ?? 0) * 0.7;
    const w = halfW * (1.15 - t * 0.45);
    positions.push(jx - w, y, jz, jx + w, y, jz);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 100% pre-allocated, zero-GC 3D VFX system for:
 * 1) Hades Cast (orbiting ammo crystals on hero, flying Rift Crystal lances, lodged Boiling Blood crystals, dropped crystal beacons)
 * 2) Hades Call (sky-piercing vertical energy pillar, expanding shockwave sigil dome, orbiting giant phantom blades, jagged lightning bolts)
 * 3) Distinct Per-Hit Weapon Signatures (piercing Mach lances & shockwave impact rings)
 */
export class HadesSkillVfx {
  private readonly scene: THREE.Scene;

  // Shared geometries & materials
  private readonly crystalGeo: THREE.BufferGeometry;
  private readonly crystalRingGeo: THREE.RingGeometry;
  private readonly beaconGeo: THREE.CylinderGeometry;
  private readonly machConeGeo: THREE.ConeGeometry;
  private readonly machRingGeo: THREE.RingGeometry;
  private readonly groundPlaneGeo: THREE.PlaneGeometry;
  private readonly skyPillarGeo: THREE.CylinderGeometry;
  private readonly skyInnerGeo: THREE.CylinderGeometry;
  private readonly callDomeGeo: THREE.SphereGeometry;
  private readonly orbitBladeGeo: THREE.ConeGeometry;
  private readonly lightningGeo: THREE.BufferGeometry;

  private readonly crystalCoreMat: THREE.MeshBasicMaterial;
  private readonly crystalAccentMat: THREE.MeshBasicMaterial;
  private readonly beaconMat: THREE.MeshBasicMaterial;
  private readonly lodgedRingMat: THREE.MeshBasicMaterial;

  // 1. Orbiting Cast ammo crystals behind the player
  private readonly heroAmmoCrystals: THREE.Mesh[] = [];

  // 2. Pooled flying Rift Crystal projectiles
  private readonly castProjectiles: CastProjectileSlot[] = [];

  // 3. Pooled lodged Boiling Blood crystals & ground rings on enemies
  private readonly lodgedGroups: Array<{ group: THREE.Group; crystal: THREE.Mesh; ring: THREE.Mesh }> = [];

  // 4. Pooled dropped floor Rift Crystals with tall beacons
  private readonly droppedGroups: Array<{ group: THREE.Group; crystal: THREE.Mesh; beacon: THREE.Mesh; ring: THREE.Mesh }> = [];

  // 5. Epic Hades Call Sky Beam, Shockwave Dome & Orbiting Phantom Blades
  private readonly callPillarGroup: THREE.Group;
  private readonly callOuterPillar: THREE.Mesh;
  private readonly callInnerPillar: THREE.Mesh;
  private readonly callDomeMesh: THREE.Mesh;
  private readonly callOuterMat: THREE.ShaderMaterial;
  private readonly callInnerMat: THREE.MeshBasicMaterial;
  private readonly callDomeMat: THREE.MeshBasicMaterial;
  private callBurstActive = false;
  private callBurstAge = 0;
  private callBurstMaxAge = 0.85;
  private callBurstIsGreater = false;

  private readonly callOrbitGroup: THREE.Group;
  private readonly callOrbitBlades: THREE.Mesh[] = [];
  private readonly callOrbitRing: THREE.Mesh;
  private readonly callOrbitMat: THREE.MeshBasicMaterial;

  // 6. Pooled sky-to-enemy jagged lightning bolts
  private readonly lightningBolts: LightningBoltSlot[] = [];
  private lightningCursor = 0;

  // 7. Pooled Piercing Mach Lances (Dash-Strikes / Chain Whip / Twin Nova)
  private readonly machLances: MachLanceSlot[] = [];
  private machCursor = 0;

  // 8. Pooled Ground Impact Sigil Bursts (Hit 3 Finishers / Call / Cast Detonations)
  private readonly groundBursts: GroundBurstSlot[] = [];
  private groundBurstCursor = 0;

  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    this.crystalGeo = createCrystalShardGeo();
    this.crystalRingGeo = new THREE.RingGeometry(0.45, 0.62, 16);
    this.beaconGeo = new THREE.CylinderGeometry(0.05, 0.24, 3.8, 8, 1, true);
    this.machConeGeo = new THREE.ConeGeometry(0.62, 2.8, 12, 1, true);
    this.machConeGeo.translate(0, 1.4, 0);
    this.machConeGeo.rotateX(Math.PI * 0.5); // Tip points along +Z
    this.machRingGeo = new THREE.RingGeometry(0.42, 0.66, 20);
    this.groundPlaneGeo = new THREE.PlaneGeometry(2, 2);
    this.groundPlaneGeo.rotateX(-Math.PI * 0.5);
    this.skyPillarGeo = new THREE.CylinderGeometry(1.45, 1.15, 22, 18, 1, true);
    this.skyPillarGeo.translate(0, 11, 0);
    this.skyInnerGeo = new THREE.CylinderGeometry(0.46, 0.42, 22, 12, 1, true);
    this.skyInnerGeo.translate(0, 11, 0);
    this.callDomeGeo = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    this.orbitBladeGeo = new THREE.ConeGeometry(0.24, 1.65, 4);
    this.orbitBladeGeo.rotateX(Math.PI * 0.5);
    this.lightningGeo = createJaggedLightningGeometry();

    this.crystalCoreMat = new THREE.MeshBasicMaterial({
      color: 0xff3b6b,
      transparent: true,
      opacity: 0.96,
      toneMapped: false,
    });
    this.crystalAccentMat = new THREE.MeshBasicMaterial({
      color: 0x67f5ff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.beaconMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.lodgedRingMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    // 1. Hero orbiting Cast ammo crystals (3 sleek glowing diamond pips tucked behind waist)
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(this.crystalGeo, this.crystalCoreMat);
      m.scale.setScalar(0.25);
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 7;
      this.scene.add(m);
      this.heroAmmoCrystals.push(m);
    }

    // 2. Pooled flying Rift Crystal projectiles
    for (let i = 0; i < CAST_PROJECTILE_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const coreMesh = new THREE.Mesh(this.crystalGeo, this.crystalCoreMat);
      coreMesh.scale.set(1.15, 1.55, 1.15);
      coreMesh.rotation.x = Math.PI * 0.5;
      coreMesh.renderOrder = 8;

      const ringMesh = new THREE.Mesh(this.crystalRingGeo, this.crystalAccentMat);
      ringMesh.scale.setScalar(1.05);
      ringMesh.renderOrder = 7;

      const tailMesh = new THREE.Mesh(this.machConeGeo, this.crystalAccentMat);
      tailMesh.scale.set(0.52, 0.52, -0.68);
      tailMesh.renderOrder = 6;

      group.add(coreMesh, ringMesh, tailMesh);
      this.scene.add(group);
      this.castProjectiles.push({ inUse: false, group, coreMesh, ringMesh });
    }

    // 3. Pooled lodged crystals + Boiling Blood vulnerability rings
    for (let i = 0; i < LODGED_CRYSTAL_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const crystal = new THREE.Mesh(this.crystalGeo, this.crystalCoreMat);
      crystal.scale.setScalar(0.95);
      crystal.position.y = 1.65;
      crystal.renderOrder = 8;

      const ring = new THREE.Mesh(this.crystalRingGeo, this.lodgedRingMat);
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.y = 0.08;
      ring.renderOrder = 5;

      group.add(crystal, ring);
      this.scene.add(group);
      this.lodgedGroups.push({ group, crystal, ring });
    }

    // 4. Pooled dropped floor Rift Crystals with tall ruby beacon pillars
    for (let i = 0; i < DROPPED_CRYSTAL_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const crystal = new THREE.Mesh(this.crystalGeo, this.crystalCoreMat);
      crystal.position.y = 0.62;
      crystal.scale.setScalar(0.95);
      crystal.renderOrder = 8;

      const beacon = new THREE.Mesh(this.beaconGeo, this.beaconMat);
      beacon.position.y = 1.9;
      beacon.renderOrder = 6;

      const ring = new THREE.Mesh(this.crystalRingGeo, this.crystalAccentMat);
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.y = 0.08;
      ring.scale.setScalar(1.45);
      ring.renderOrder = 5;

      group.add(crystal, beacon, ring);
      this.scene.add(group);
      this.droppedGroups.push({ group, crystal, beacon, ring });
    }

    // 5. Epic Hades Call Sky Pillar & Shockwave Dome
    this.callPillarGroup = new THREE.Group();
    this.callPillarGroup.visible = false;
    this.callOuterMat = createSkyPillarShaderMaterial();
    this.callOuterPillar = new THREE.Mesh(this.skyPillarGeo, this.callOuterMat);
    this.callOuterPillar.frustumCulled = false;
    this.callOuterPillar.renderOrder = 9;

    this.callInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.callInnerPillar = new THREE.Mesh(this.skyInnerGeo, this.callInnerMat);
    this.callInnerPillar.frustumCulled = false;
    this.callInnerPillar.renderOrder = 10;

    this.callDomeMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.52,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.callDomeMesh = new THREE.Mesh(this.callDomeGeo, this.callDomeMat);
    this.callDomeMesh.frustumCulled = false;
    this.callDomeMesh.renderOrder = 8;

    this.callPillarGroup.add(this.callOuterPillar, this.callInnerPillar, this.callDomeMesh);
    this.scene.add(this.callPillarGroup);

    // Active Call Orbiting Giant Phantom Blades
    this.callOrbitGroup = new THREE.Group();
    this.callOrbitGroup.visible = false;
    this.callOrbitMat = new THREE.MeshBasicMaterial({
      color: 0x38e8f2,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(this.orbitBladeGeo, this.callOrbitMat);
      blade.frustumCulled = false;
      blade.renderOrder = 8;
      this.callOrbitGroup.add(blade);
      this.callOrbitBlades.push(blade);
    }
    this.callOrbitRing = new THREE.Mesh(this.crystalRingGeo, this.callOrbitMat);
    this.callOrbitRing.rotation.x = -Math.PI * 0.5;
    this.callOrbitRing.position.y = 0.1;
    this.callOrbitRing.scale.setScalar(3.4);
    this.callOrbitGroup.add(this.callOrbitRing);
    this.scene.add(this.callOrbitGroup);

    // 6. Pooled sky-to-enemy jagged lightning bolts
    for (let i = 0; i < LIGHTNING_BOLT_POOL; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x7ef9ff,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.lightningGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 10;
      this.scene.add(mesh);
      this.lightningBolts.push({ active: false, mesh, mat, age: 0, maxAge: 0.22 });
    }

    // 7. Pooled Piercing Mach Lances (Dash-Strikes / Whip / Twin Nova)
    for (let i = 0; i < MACH_LANCE_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const coneMat = createMachLanceMaterial();
      const coneMesh = new THREE.Mesh(this.machConeGeo, coneMat);
      coneMesh.frustumCulled = false;
      coneMesh.renderOrder = 8;

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x67f5ff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const ringA = new THREE.Mesh(this.machRingGeo, ringMat);
      const ringB = new THREE.Mesh(this.machRingGeo, ringMat);
      ringA.position.z = 0.55;
      ringB.position.z = 1.25;
      ringA.renderOrder = 8;
      ringB.renderOrder = 8;

      group.add(coneMesh, ringA, ringB);
      this.scene.add(group);
      this.machLances.push({
        active: false,
        group,
        coneMesh,
        coneMat,
        ringA,
        ringB,
        ringMat,
        age: 0,
        maxAge: 0.22,
        dirX: 0,
        dirZ: -1,
        baseLen: 1,
      });
    }

    // 8. Pooled Ground Impact Sigil Bursts
    for (let i = 0; i < GROUND_BURST_POOL; i++) {
      const mat = createGroundSigilShaderMaterial();
      const mesh = new THREE.Mesh(this.groundPlaneGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      this.scene.add(mesh);
      this.groundBursts.push({
        active: false,
        mesh,
        mat,
        age: 0,
        maxAge: 0.42,
        startRadius: 0.8,
        endRadius: 4.5,
        spinY: 1.5,
      });
    }
  }

  public acquireCastProjectile(): THREE.Group {
    for (const slot of this.castProjectiles) {
      if (!slot.inUse) {
        slot.inUse = true;
        slot.group.visible = true;
        return slot.group;
      }
    }
    const fallback = this.castProjectiles[0];
    fallback.inUse = true;
    fallback.group.visible = true;
    return fallback.group;
  }

  public releaseCastProjectile(obj: THREE.Object3D): boolean {
    for (const slot of this.castProjectiles) {
      if (slot.group === obj) {
        slot.inUse = false;
        slot.group.visible = false;
        return true;
      }
    }
    return false;
  }

  /**
   * Spawns a dramatic piercing Mach lance cone + dual supersonic shock rings along the attack vector
   * (Dash-Strikes, Rift Scythe Whip, Void Reapers Shot 3).
   */
  public spawnPiercingLance(
    x: number,
    y: number,
    z: number,
    yaw: number,
    coreHex = 0x67f5ff,
    lengthScale = 1.25
  ): void {
    const slot = this.machLances[this.machCursor];
    this.machCursor = (this.machCursor + 1) % this.machLances.length;
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);

    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.21;
    slot.dirX = fwdX;
    slot.dirZ = fwdZ;
    slot.baseLen = lengthScale;

    slot.coneMat.uniforms.uProgress.value = 0;
    slot.coneMat.uniforms.uCoreColor.value.setHex(coreHex);
    slot.ringMat.color.setHex(coreHex);
    slot.ringMat.opacity = 0.92;

    slot.group.visible = true;
    slot.group.position.set(x + fwdX * 0.45, y + 1.2, z + fwdZ * 0.45);
    slot.group.rotation.set(0, Math.atan2(fwdX, fwdZ), 0);
    slot.coneMesh.scale.set(0.95, 0.95, lengthScale);
    slot.ringA.scale.setScalar(0.5);
    slot.ringB.scale.setScalar(0.35);
  }

  /**
   * Spawns a jagged radial ground sigil shockwave burst (Hit 3 finishers, Cast detonations, Hades Call!).
   */
  public spawnGroundSigilBurst(
    x: number,
    y: number,
    z: number,
    endRadius: number,
    primaryHex: number,
    secondaryHex: number,
    duration = 0.36
  ): void {
    const slot = this.groundBursts[this.groundBurstCursor];
    this.groundBurstCursor = (this.groundBurstCursor + 1) % this.groundBursts.length;

    slot.active = true;
    slot.age = 0;
    slot.maxAge = duration;
    slot.startRadius = Math.max(0.55, endRadius * 0.22);
    slot.endRadius = endRadius;
    slot.spinY = 2.4;

    slot.mat.uniforms.uProgress.value = 0;
    slot.mat.uniforms.uPrimaryColor.value.setHex(primaryHex);
    slot.mat.uniforms.uSecondaryColor.value.setHex(secondaryHex);

    slot.mesh.visible = true;
    slot.mesh.position.set(x, y + 0.09, z);
    slot.mesh.rotation.y = this.elapsed * 2.1;
    slot.mesh.scale.setScalar(slot.startRadius);
  }

  /**
   * Triggers the EPIC Sky-Piercing Energy Beam + Expanding Shockwave Dome + Ground Sigil on Hades Call!
   */
  public spawnCallActivationBurst(x: number, y: number, z: number, isGreater: boolean): void {
    this.callBurstActive = true;
    this.callBurstAge = 0;
    this.callBurstMaxAge = isGreater ? 1.15 : 0.72;
    this.callBurstIsGreater = isGreater;

    this.callPillarGroup.visible = true;
    this.callPillarGroup.position.set(x, y, z);

    this.callOuterMat.uniforms.uProgress.value = 0;
    this.callOuterMat.uniforms.uPrimaryColor.value.setHex(isGreater ? 0xf43f5e : 0x38e8f2);
    this.callOuterMat.uniforms.uSecondaryColor.value.setHex(isGreater ? 0x38e8f2 : 0xa855f7);
    this.callOuterMat.uniforms.uIntensity.value = isGreater ? 1.25 : 0.95;

    this.callDomeMat.color.setHex(isGreater ? 0xf43f5e : 0x38e8f2);
    this.callDomeMesh.scale.setScalar(0.6);

    // Massive layered ground rune shockwaves
    this.spawnGroundSigilBurst(
      x,
      y,
      z,
      isGreater ? 9.6 : 6.2,
      isGreater ? 0xf43f5e : 0x38e8f2,
      isGreater ? 0x38e8f2 : 0xa855f7,
      isGreater ? 0.72 : 0.48
    );
    if (isGreater) {
      this.spawnGroundSigilBurst(x, y + 0.04, z, 6.4, 0xffffff, 0xf43f5e, 0.52);
    }
  }

  /**
   * Snaps a jagged 3D lightning bolt straight from the storm sky onto an enemy hit by Hades Call!
   */
  public spawnCallLightningBolt(x: number, y: number, z: number, isGreater: boolean): void {
    const slot = this.lightningBolts[this.lightningCursor];
    this.lightningCursor = (this.lightningCursor + 1) % this.lightningBolts.length;

    slot.active = true;
    slot.age = 0;
    slot.maxAge = isGreater ? 0.26 : 0.2;
    slot.mat.color.setHex(isGreater ? 0xfb7185 : 0x7ef9ff);
    slot.mat.opacity = 0.98;

    slot.mesh.visible = true;
    slot.mesh.position.set(x, y + 0.15, z);
    slot.mesh.rotation.y = this.elapsed * 9.0 + this.lightningCursor * 1.4;
    slot.mesh.scale.set(isGreater ? 1.55 : 1.15, isGreater ? 15.5 : 12.0, isGreater ? 1.55 : 1.15);

    this.spawnGroundSigilBurst(
      x,
      y,
      z,
      isGreater ? 2.8 : 2.1,
      isGreater ? 0xf43f5e : 0x38e8f2,
      0xffffff,
      0.24
    );
  }

  /**
   * Synchronizes orbiting hero Cast crystals, lodged Boiling Blood enemy crystals, dropped crystal beacons,
   * and active Call orbiting phantom blades cleanly each frame (zero allocations).
   */
  public syncHadesSkillsVisuals(params: {
    showHeroCrystals: boolean;
    availableCrystals: number;
    playerX: number;
    playerY: number;
    playerZ: number;
    playerYaw: number;
    lodged: readonly LodgedCrystalVisualItem[];
    dropped: readonly DroppedCrystalVisualItem[];
    callActive: boolean;
    callIsGreater: boolean;
    callRemainingRatio: number;
  }): void {
    const {
      showHeroCrystals,
      availableCrystals,
      playerX,
      playerY,
      playerZ,
      playerYaw,
      lodged,
      dropped,
      callActive,
      callIsGreater,
      callRemainingRatio,
    } = params;

    // 1. Hero back-orbiting Rift Crystal ammo pips
    const backX = Math.sin(playerYaw);
    const backZ = Math.cos(playerYaw);
    const rightX = Math.cos(playerYaw);
    const rightZ = -Math.sin(playerYaw);

    for (let i = 0; i < this.heroAmmoCrystals.length; i++) {
      const m = this.heroAmmoCrystals[i];
      const active = showHeroCrystals && i < availableCrystals;
      m.visible = active;
      if (!active) continue;

      const spread = (i - 1) * 0.26;
      const bob = Math.sin(this.elapsed * 4.2 + i * 2.1) * 0.045;
      m.position.set(
        playerX + backX * 0.44 + rightX * spread,
        playerY + 1.06 + (i === 1 ? 0.07 : 0) + bob,
        playerZ + backZ * 0.44 + rightZ * spread
      );
      m.rotation.y = this.elapsed * 2.6 + i * 1.1;
      m.rotation.z = Math.sin(this.elapsed * 2.4 + i) * 0.18;
    }

    // 2. Lodged Boiling Blood crystals on enemies
    for (let i = 0; i < this.lodgedGroups.length; i++) {
      const slot = this.lodgedGroups[i];
      if (i >= lodged.length) {
        slot.group.visible = false;
        continue;
      }
      const item = lodged[i];
      slot.group.visible = true;
      slot.group.position.set(item.x, item.y, item.z);
      slot.crystal.position.y = 1.85 + Math.sin(this.elapsed * 6.5 + i) * 0.1;
      slot.crystal.rotation.y = this.elapsed * 4.8;
      slot.crystal.scale.setScalar(0.88 + Math.min(2, item.count - 1) * 0.24);
      const ringScale = Math.max(1.2, item.radius * 2.15) * (1 + Math.sin(this.elapsed * 8.0) * 0.06);
      slot.ring.scale.setScalar(ringScale);
      slot.ring.rotation.z = this.elapsed * 2.4;
    }

    // 3. Dropped Rift Crystals on the arena floor
    for (let i = 0; i < this.droppedGroups.length; i++) {
      const slot = this.droppedGroups[i];
      if (i >= dropped.length) {
        slot.group.visible = false;
        continue;
      }
      const item = dropped[i];
      slot.group.visible = true;
      slot.group.position.set(item.x, item.y, item.z);
      slot.crystal.position.y = 0.56 + Math.sin(this.elapsed * 5.2 + i) * 0.14;
      slot.crystal.rotation.y = this.elapsed * 4.4;
      const pulse = 0.85 + Math.sin(this.elapsed * 7.5 + i) * 0.2;
      slot.beacon.scale.set(pulse, 1, pulse);
      slot.ring.scale.setScalar(1.3 + Math.sin(this.elapsed * 6.0) * 0.18);
      slot.ring.rotation.z = -this.elapsed * 3.0;
    }

    // 4. Active Hades Call orbiting giant spectral blades
    this.callOrbitGroup.visible = callActive;
    if (callActive) {
      this.callOrbitGroup.position.set(playerX, playerY, playerZ);
      this.callOrbitMat.color.setHex(callIsGreater ? 0xf43f5e : 0x38e8f2);
      this.callOrbitMat.opacity = 0.72 + Math.min(0.26, callRemainingRatio * 0.35);

      const orbitRadius = callIsGreater ? 2.45 : 1.95;
      const spinSpeed = callIsGreater ? 7.8 : 5.4;
      for (let i = 0; i < this.callOrbitBlades.length; i++) {
        const blade = this.callOrbitBlades[i];
        const ang = this.elapsed * spinSpeed + (i / this.callOrbitBlades.length) * Math.PI * 2;
        blade.position.set(
          Math.cos(ang) * orbitRadius,
          1.12 + Math.sin(this.elapsed * 5 + i) * 0.22,
          Math.sin(ang) * orbitRadius
        );
        blade.rotation.set(0, -ang, 0);
        const s = callIsGreater ? 1.32 : 0.96;
        blade.scale.set(s, s, s);
      }
      this.callOrbitRing.scale.setScalar((callIsGreater ? 4.4 : 3.3) * (0.94 + Math.sin(this.elapsed * 12) * 0.08));
      this.callOrbitRing.rotation.z = this.elapsed * 4.5;
    }
  }

  public update(dt: number): void {
    this.elapsed += dt;
    this.callOuterMat.uniforms.uTime.value = this.elapsed;

    // Spin active cast projectiles smoothly
    for (const slot of this.castProjectiles) {
      if (!slot.inUse) continue;
      slot.coreMesh.rotation.z += dt * 11.0;
      slot.ringMesh.rotation.z -= dt * 8.0;
    }

    // Step Call activation sky-piercing beam & shockwave dome
    if (this.callBurstActive) {
      this.callBurstAge += dt;
      if (this.callBurstAge >= this.callBurstMaxAge) {
        this.callBurstActive = false;
        this.callPillarGroup.visible = false;
      } else {
        const p = this.callBurstAge / this.callBurstMaxAge;
        const easeOut = 1 - Math.pow(1 - p, 3);
        this.callOuterMat.uniforms.uProgress.value = p;
        const beamRadius = (this.callBurstIsGreater ? 1.55 : 1.05) * (0.55 + Math.sin(Math.min(1, p * 2.2) * Math.PI * 0.5) * 0.75) * (1 - p * 0.45);
        this.callOuterPillar.scale.set(beamRadius, 1, beamRadius);
        this.callInnerPillar.scale.set(beamRadius * 0.8, 1, beamRadius * 0.8);
        this.callInnerMat.opacity = (1 - Math.min(1, p * 1.4)) * 0.95;

        const maxDome = this.callBurstIsGreater ? 8.8 : 5.4;
        this.callDomeMesh.scale.setScalar(0.8 + easeOut * maxDome);
        this.callDomeMat.opacity = (1 - p) * (this.callBurstIsGreater ? 0.56 : 0.42);
      }
    }

    // Step jagged sky lightning bolts
    for (const b of this.lightningBolts) {
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.maxAge) {
        b.active = false;
        b.mesh.visible = false;
      } else {
        const p = b.age / b.maxAge;
        b.mat.opacity = (1 - p) * 0.98;
        b.mesh.rotation.y += dt * 14.0;
      }
    }

    // Step piercing Mach lances
    for (const l of this.machLances) {
      if (!l.active) continue;
      l.age += dt;
      if (l.age >= l.maxAge) {
        l.active = false;
        l.group.visible = false;
      } else {
        const p = l.age / l.maxAge;
        const ease = 1 - Math.pow(1 - p, 2.5);
        l.coneMat.uniforms.uProgress.value = p;
        l.coneMesh.scale.set(0.85 + ease * 0.45, 0.85 + ease * 0.45, l.baseLen * (0.75 + ease * 0.65));
        l.ringA.scale.setScalar(0.55 + ease * 1.35);
        l.ringB.scale.setScalar(0.35 + ease * 1.1);
        l.ringA.position.z = 0.45 + ease * 1.1;
        l.ringB.position.z = 1.05 + ease * 1.65;
        l.ringMat.opacity = (1 - p) * 0.86;
      }
    }

    // Step ground sigil bursts
    for (const g of this.groundBursts) {
      if (!g.active) continue;
      g.age += dt;
      if (g.age >= g.maxAge) {
        g.active = false;
        g.mesh.visible = false;
      } else {
        const p = g.age / g.maxAge;
        const ease = 1 - Math.pow(1 - p, 2.6);
        g.mat.uniforms.uProgress.value = p;
        g.mesh.scale.setScalar(g.startRadius + (g.endRadius - g.startRadius) * ease);
        g.mesh.rotation.y += g.spinY * dt;
      }
    }
  }

  public dispose(): void {
    this.heroAmmoCrystals.forEach((m) => this.scene.remove(m));
    this.castProjectiles.forEach((s) => this.scene.remove(s.group));
    this.lodgedGroups.forEach((s) => this.scene.remove(s.group));
    this.droppedGroups.forEach((s) => this.scene.remove(s.group));
    this.scene.remove(this.callPillarGroup);
    this.scene.remove(this.callOrbitGroup);
    this.lightningBolts.forEach((b) => {
      this.scene.remove(b.mesh);
      b.mat.dispose();
    });
    this.machLances.forEach((l) => {
      this.scene.remove(l.group);
      l.coneMat.dispose();
      l.ringMat.dispose();
    });
    this.groundBursts.forEach((g) => {
      this.scene.remove(g.mesh);
      g.mat.dispose();
    });

    this.crystalGeo.dispose();
    this.crystalRingGeo.dispose();
    this.beaconGeo.dispose();
    this.machConeGeo.dispose();
    this.machRingGeo.dispose();
    this.groundPlaneGeo.dispose();
    this.skyPillarGeo.dispose();
    this.skyInnerGeo.dispose();
    this.callDomeGeo.dispose();
    this.orbitBladeGeo.dispose();
    this.lightningGeo.dispose();

    this.crystalCoreMat.dispose();
    this.crystalAccentMat.dispose();
    this.beaconMat.dispose();
    this.lodgedRingMat.dispose();
    this.callOuterMat.dispose();
    this.callInnerMat.dispose();
    this.callDomeMat.dispose();
    this.callOrbitMat.dispose();
  }
}
