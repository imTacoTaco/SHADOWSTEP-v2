import * as THREE from 'three';
import { DARK_MYTHIC_INT } from './palette';
import { SpectralComboVfx, type ComboStep } from './spectralComboVfx';
import { MobilityVfx } from './mobilityVfx';
import { CombatImpactVfx } from './combatImpactVfx';
import {
  HadesSkillVfx,
  type DroppedCrystalVisualItem,
  type LodgedCrystalVisualItem,
} from './hadesSkillVfx';

interface ParticleSlot {
  active: boolean;
  age: number;
  maxAge: number;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  gravity: number;
}

interface SlashArcEffect {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  spinSpeed: number;
}

interface ExpandingRingEffect {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxRadius: number;
  spinSpeed: number;
}

interface BeamEffect {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

export interface ConduitTetherRenderItem {
  fromX: number;
  fromY: number;
  fromZ: number;
  toX: number;
  toY: number;
  toZ: number;
}

export interface SpatialZoneRenderItem {
  x: number;
  y: number;
  z: number;
  radius: number;
  progress: number;
}

export interface EnemyTelegraphRenderItem {
  x: number;
  y: number;
  z: number;
  radius: number;
  progress: number; // 0..1 across telegraph duration
  isHeavy?: boolean;
}

const MAX_PARTICLES = 180;
const MAX_TETHERS = 6;
const MAX_ARCHITECT_ZONES = 5;
const MAX_ENEMY_TELEGRAPHS = 10;

/**
 * Zero-GC pooled particle ring buffer & DARK MYTHIC combat VFX manager for SHADOWSTEP.
 * Visual readability rules:
 * - Assassin: sharp, tapered Spectral Cyan (#52D9E2) slash arcs & brief afterimages.
 * - Battlemage: crisp geometric Void Violet (#A06AE0) arcane hex-rings & restrained Phase Veil.
 * - Controlled short bursts and calibrated opacity preserve enemy silhouette visibility in multi-enemy fights.
 */
export class ShadowVfx {
  private scene: THREE.Scene;
  private particlesMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private cursor = 0;

  private slashes: SlashArcEffect[] = [];
  private rings: ExpandingRingEffect[] = [];
  private beams: BeamEffect[] = [];

  private phaseVeilGroup: THREE.Group;
  private phaseVeilShellMat: THREE.MeshBasicMaterial;
  private phaseVeilRingMat: THREE.MeshBasicMaterial;
  private phaseVeilRing: THREE.Mesh;

  // Event Horizon 3D gravity field (reused zero-alloc group)
  private eventHorizonGroup: THREE.Group;
  private ehOuterRing: THREE.Mesh;
  private ehInnerSwirl: THREE.Mesh;
  private ehCoreOrb: THREE.Mesh;
  private ehOuterMat: THREE.MeshBasicMaterial;
  private ehSwirlMat: THREE.MeshBasicMaterial;

  // Pooled Conduit ally tether beams & Architect spatial lattice rings
  private tetherMeshes: THREE.Mesh[] = [];
  private tetherGeo: THREE.CylinderGeometry;
  private tetherMat: THREE.MeshBasicMaterial;
  private spatialZoneMeshes: Array<{ group: THREE.Group; fillMat: THREE.MeshBasicMaterial; ringMat: THREE.MeshBasicMaterial }> = [];
  private enemyTelegraphMeshes: Array<{
    group: THREE.Group;
    fillMesh: THREE.Mesh;
    fillMat: THREE.MeshBasicMaterial;
    edgeMat: THREE.MeshBasicMaterial;
  }> = [];
  private aimReticleGroup: THREE.Group;
  private aimOuterMat: THREE.MeshBasicMaterial;
  private aimInnerMat: THREE.MeshBasicMaterial;
  private aimChevronMesh: THREE.Mesh;
  private aimChevronMat: THREE.MeshBasicMaterial;
  private beamGeo: THREE.CylinderGeometry;

  // Shared pre-allocated scratch helpers (zero GC in loop)
  private readonly dummy = new THREE.Object3D();
  private readonly colorScratch = new THREE.Color();
  private readonly vecScratchA = new THREE.Vector3();
  private readonly vecScratchB = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3(0, 1, 0);
  private readonly slashGeo: THREE.RingGeometry;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly hexRingGeo: THREE.RingGeometry;
  private readonly comboVfx: SpectralComboVfx;
  private readonly mobilityVfx: MobilityVfx;
  private readonly combatImpactVfx: CombatImpactVfx;
  private readonly hadesSkillVfx: HadesSkillVfx;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.comboVfx = new SpectralComboVfx(scene);
    this.mobilityVfx = new MobilityVfx(scene);
    this.combatImpactVfx = new CombatImpactVfx(scene);
    this.hadesSkillVfx = new HadesSkillVfx(scene);

    // Pooled instanced geometric shard particles (restrained opacity to avoid screen clutter)
    const pGeo = new THREE.OctahedronGeometry(0.095, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particlesMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particlesMesh.frustumCulled = false;
    this.particlesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        age: 0,
        maxAge: 0.26,
        px: 0,
        py: -999,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        gravity: 0,
      });
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.setScalar(0.0001);
      this.dummy.updateMatrix();
      this.particlesMesh.setMatrixAt(i, this.dummy.matrix);
      this.particlesMesh.setColorAt(i, this.colorScratch.setHex(DARK_MYTHIC_INT.spectralCyan));
    }
    this.particlesMesh.instanceMatrix.needsUpdate = true;
    if (this.particlesMesh.instanceColor) this.particlesMesh.instanceColor.needsUpdate = true;
    scene.add(this.particlesMesh);

    // Sharper, sleeker crescent blade arc (narrower radial band = crisper silhouette read)
    this.slashGeo = new THREE.RingGeometry(1.18, 1.98, 20, 1, -Math.PI * 0.4, Math.PI * 0.8);
    // Crisp thin outer shockwave ring + geometric 6-sided arcane sigil ring for Battlemage effects
    this.ringGeo = new THREE.RingGeometry(0.84, 1.0, 32);
    this.hexRingGeo = new THREE.RingGeometry(0.76, 0.88, 6);

    // Phase Veil geometric Void Violet ward (outer faceted cage + orbiting arcane hex ring)
    this.phaseVeilGroup = new THREE.Group();
    this.phaseVeilGroup.visible = false;
    this.phaseVeilShellMat = new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.voidViolet,
      transparent: true,
      opacity: 0,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shell = new THREE.Mesh(new THREE.OctahedronGeometry(1.14, 1), this.phaseVeilShellMat);
    this.phaseVeilGroup.add(shell);

    this.phaseVeilRingMat = new THREE.MeshBasicMaterial({
      color: DARK_MYTHIC_INT.voidVioletBright,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.phaseVeilRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.06, 6), this.phaseVeilRingMat);
    this.phaseVeilRing.rotation.x = Math.PI / 2;
    this.phaseVeilRing.position.y = -0.58;
    this.phaseVeilGroup.add(this.phaseVeilRing);
    scene.add(this.phaseVeilGroup);

    // Event Horizon 3D gravity pull field (ground radius ring + inward vortex + rift singularity)
    this.eventHorizonGroup = new THREE.Group();
    this.eventHorizonGroup.visible = false;
    this.ehOuterMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ehOuterRing = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.0, 32), this.ehOuterMat);
    this.ehOuterRing.rotation.x = -Math.PI / 2;
    this.ehOuterRing.position.y = 0.08;
    this.eventHorizonGroup.add(this.ehOuterRing);

    this.ehSwirlMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ehInnerSwirl = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.86, 6), this.ehSwirlMat);
    this.ehInnerSwirl.rotation.x = -Math.PI / 2;
    this.ehInnerSwirl.position.y = 0.11;
    this.eventHorizonGroup.add(this.ehInnerSwirl);

    this.ehCoreOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({
        color: 0x99f6e4,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.ehCoreOrb.position.y = 0.85;
    this.eventHorizonGroup.add(this.ehCoreOrb);
    scene.add(this.eventHorizonGroup);

    // Shared cylinder geometry for Nullshot piercing beams & Conduit ally tether links
    this.beamGeo = new THREE.CylinderGeometry(0.11, 0.11, 1, 8, 1, true);
    this.tetherGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 6, 1, true);
    this.tetherMat = new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < MAX_TETHERS; i++) {
      const m = new THREE.Mesh(this.tetherGeo, this.tetherMat);
      m.visible = false;
      scene.add(m);
      this.tetherMeshes.push(m);
    }

    // Pooled Architect spatial zone hazard rings
    const zoneFillGeo = new THREE.CircleGeometry(1, 24);
    const zoneEdgeGeo = new THREE.RingGeometry(0.86, 1.0, 24);
    for (let i = 0; i < MAX_ARCHITECT_ZONES; i++) {
      const zg = new THREE.Group();
      zg.visible = false;
      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xfda4af,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const fill = new THREE.Mesh(zoneFillGeo, fillMat);
      fill.rotation.x = -Math.PI / 2;
      fill.position.y = 0.07;
      const edge = new THREE.Mesh(zoneEdgeGeo, ringMat);
      edge.rotation.x = -Math.PI / 2;
      edge.position.y = 0.09;
      zg.add(fill, edge);
      scene.add(zg);
      this.spatialZoneMeshes.push({ group: zg, fillMat, ringMat });
    }

    // Pooled Hades-style enemy ground danger-zone telegraphs (outer ring + expanding inner fill + white dodge cue)
    const teleFillGeo = new THREE.CircleGeometry(1, 28);
    const teleEdgeGeo = new THREE.RingGeometry(0.88, 1.0, 28);
    for (let i = 0; i < MAX_ENEMY_TELEGRAPHS; i++) {
      const tg = new THREE.Group();
      tg.visible = false;
      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xff2e54,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const edgeMat = new THREE.MeshBasicMaterial({
        color: 0xff6b84,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const fillMesh = new THREE.Mesh(teleFillGeo, fillMat);
      fillMesh.rotation.x = -Math.PI / 2;
      fillMesh.position.y = 0.055;
      const edgeMesh = new THREE.Mesh(teleEdgeGeo, edgeMat);
      edgeMesh.rotation.x = -Math.PI / 2;
      edgeMesh.position.y = 0.068;
      tg.add(fillMesh, edgeMesh);
      scene.add(tg);
      this.enemyTelegraphMeshes.push({ group: tg, fillMesh, fillMat, edgeMat });
    }

    // 3D Floor Aim Reticle + Player Aim Chevron (Hades free-cursor isometric aiming)
    this.aimReticleGroup = new THREE.Group();
    this.aimReticleGroup.visible = false;
    this.aimOuterMat = new THREE.MeshBasicMaterial({
      color: 0x38f2ff,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const aimOuter = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.45, 24), this.aimOuterMat);
    aimOuter.rotation.x = -Math.PI / 2;
    aimOuter.position.y = 0.06;

    this.aimInnerMat = new THREE.MeshBasicMaterial({
      color: 0x99f6e4,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const aimInner = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.14, 4), this.aimInnerMat);
    aimInner.rotation.x = -Math.PI / 2;
    aimInner.position.y = 0.065;
    this.aimReticleGroup.add(aimOuter, aimInner);
    scene.add(this.aimReticleGroup);

    // Subtle directional chevron orbiting player feet toward aim direction
    const chevShape = new THREE.BufferGeometry();
    const chevVerts = new Float32Array([
      0, 0, 0.34,
      -0.22, 0, -0.14,
      0.22, 0, -0.14,
    ]);
    chevShape.setAttribute('position', new THREE.BufferAttribute(chevVerts, 3));
    this.aimChevronMat = new THREE.MeshBasicMaterial({
      color: 0x38f2ff,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.aimChevronMesh = new THREE.Mesh(chevShape, this.aimChevronMat);
    this.aimChevronMesh.visible = false;
    scene.add(this.aimChevronMesh);
  }

  public updateAimReticle(
    visible: boolean,
    aimX: number,
    floorY: number,
    aimZ: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    aimYaw: number,
    snappedOnEnemy: boolean,
    elapsed: number,
  ): void {
    this.aimReticleGroup.visible = visible;
    this.aimChevronMesh.visible = visible;
    if (!visible) return;

    this.aimReticleGroup.position.set(aimX, floorY, aimZ);
    const pulse = snappedOnEnemy ? 1.05 + Math.sin(elapsed * 18) * 0.12 : 0.96 + Math.sin(elapsed * 7) * 0.05;
    this.aimReticleGroup.scale.setScalar(pulse);
    this.aimReticleGroup.rotation.y = elapsed * (snappedOnEnemy ? 2.6 : 1.1);

    const outerHex = snappedOnEnemy ? 0xfbbf24 : 0x38f2ff;
    const innerHex = snappedOnEnemy ? 0xfef3c7 : 0xbef8ff;
    this.aimOuterMat.color.setHex(outerHex);
    this.aimOuterMat.opacity = snappedOnEnemy ? 0.92 : 0.72;
    this.aimInnerMat.color.setHex(innerHex);

    const chevDist = 1.05;
    this.aimChevronMesh.position.set(
      playerX + Math.sin(aimYaw) * chevDist,
      playerY + 0.075,
      playerZ + Math.cos(aimYaw) * chevDist,
    );
    this.aimChevronMesh.rotation.y = aimYaw;
    this.aimChevronMat.color.setHex(outerHex);
    this.aimChevronMat.opacity = snappedOnEnemy ? 0.85 : 0.58;
  }

  public syncEnemyTelegraphs(items: readonly EnemyTelegraphRenderItem[], elapsed: number): void {
    for (let i = 0; i < this.enemyTelegraphMeshes.length; i++) {
      const slot = this.enemyTelegraphMeshes[i];
      const item = items[i];
      if (!item) {
        slot.group.visible = false;
        continue;
      }
      slot.group.visible = true;
      slot.group.position.set(item.x, item.y, item.z);
      const r = Math.max(0.75, item.radius);
      slot.group.scale.set(r, 1, r);

      const p = Math.max(0, Math.min(1, item.progress));
      const fillScale = 0.16 + p * 0.84;
      slot.fillMesh.scale.set(fillScale, fillScale, 1);

      // Final 18% flashes bright white-amber ("DODGE NOW!" Hades cue)
      if (p >= 0.82) {
        const flash = 0.5 + 0.5 * Math.sin(elapsed * 42);
        slot.edgeMat.color.setHex(flash > 0.45 ? 0xffffff : 0xfef08a);
        slot.fillMat.color.setHex(0xff5a6e);
        slot.edgeMat.opacity = 0.95;
        slot.fillMat.opacity = 0.36 + flash * 0.14;
      } else {
        slot.edgeMat.color.setHex(item.isHeavy ? 0xf97316 : 0xff4d6d);
        slot.fillMat.color.setHex(item.isHeavy ? 0xea580c : 0xe11d48);
        slot.edgeMat.opacity = 0.62 + p * 0.28;
        slot.fillMat.opacity = 0.16 + p * 0.18;
      }
    }
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed = 5.2,
    scale = 0.9,
    gravity = -9.5
  ): void {
    // Clamp burst size to keep combat silhouettes readable during crowded fights
    const clampedCount = Math.min(count, 20);
    this.colorScratch.setHex(colorHex);
    for (let i = 0; i < clampedCount; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const p = this.particles[idx];
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.35) * Math.PI;
      const spd = speed * (0.45 + Math.random() * 0.78);
      p.active = true;
      p.age = 0;
      p.maxAge = 0.18 + Math.random() * 0.22;
      p.px = x + (Math.random() - 0.5) * 0.22;
      p.py = y + (Math.random() - 0.5) * 0.22;
      p.pz = z + (Math.random() - 0.5) * 0.22;
      p.vx = Math.cos(theta) * Math.cos(phi) * spd;
      p.vy = Math.sin(phi) * spd + 1.3;
      p.vz = Math.sin(theta) * Math.cos(phi) * spd;
      p.scale = scale * (0.62 + Math.random() * 0.65);
      p.gravity = gravity;
      this.particlesMesh.setColorAt(idx, this.colorScratch);
    }
    if (this.particlesMesh.instanceColor) {
      this.particlesMesh.instanceColor.needsUpdate = true;
    }
  }

  public spawnSlashArc(
    x: number,
    y: number,
    z: number,
    yaw: number,
    step: 1 | 2 | 3,
    colorHex: number = DARK_MYTHIC_INT.spectralCyan
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: step === 3 ? 0.78 : 0.64,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.slashGeo, mat);
    mesh.position.set(x, y + 1.15, z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw + Math.PI / 2;
    mesh.rotation.x = Math.PI / 2 + (step === 1 ? -0.34 : step === 2 ? 0.34 : 0.0);
    mesh.rotation.z = step === 2 ? Math.PI * 0.16 : -Math.PI * 0.16;
    const sc = step === 3 ? 1.34 : 1.04;
    mesh.scale.setScalar(sc);
    this.scene.add(mesh);

    this.slashes.push({
      mesh,
      mat,
      age: 0,
      maxAge: step === 3 ? 0.19 : 0.14,
      spinSpeed: step === 2 ? -6.2 : 6.2,
    });

    // Crisp twin X-slash cross-arc on Combo 3 finisher
    if (step === 3) {
      const mat2 = mat.clone();
      const mesh2 = new THREE.Mesh(this.slashGeo, mat2);
      mesh2.position.set(x, y + 1.18, z);
      mesh2.rotation.order = 'YXZ';
      mesh2.rotation.y = yaw + Math.PI / 2;
      mesh2.rotation.x = Math.PI / 2 - 0.5;
      mesh2.scale.setScalar(1.38);
      this.scene.add(mesh2);
      this.slashes.push({
        mesh: mesh2,
        mat: mat2,
        age: 0,
        maxAge: 0.2,
        spinSpeed: -6.8,
      });
    }
  }

  public spawnComboSlash(
    x: number,
    y: number,
    z: number,
    yaw: number,
    step: ComboStep,
    isDashStrike = false
  ): void {
    this.comboVfx.spawnComboSlash(x, y, z, yaw, step, isDashStrike);
    if (isDashStrike) {
      this.hadesSkillVfx.spawnPiercingLance(x, y, z, yaw, 0x67f5ff, 1.35);
    } else if (step === 3) {
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      this.hadesSkillVfx.spawnGroundSigilBurst(
        x + fwdX * 1.15,
        y,
        z + fwdZ * 1.15,
        3.6,
        0xf43f5e,
        0x38e8f2,
        0.34
      );
    }
  }

  public spawnGravebreakerSlash(
    x: number,
    y: number,
    z: number,
    yaw: number,
    step: ComboStep,
    isDashStrike = false
  ): void {
    this.comboVfx.spawnGravebreakerSlash(x, y, z, yaw, step, isDashStrike);
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    if (isDashStrike) {
      this.hadesSkillVfx.spawnPiercingLance(x, y, z, yaw, 0x7ef9ff, 1.55);
    } else if (step === 3) {
      this.hadesSkillVfx.spawnGroundSigilBurst(
        x + fwdX * 1.65,
        y,
        z + fwdZ * 1.65,
        4.8,
        0xf43f5e,
        0xf59e0b,
        0.44
      );
    }
  }

  public updateRuptureTelegraph(
    active: boolean,
    x: number,
    y: number,
    z: number,
    yaw: number,
    chargeRatio: number,
    range: number,
    halfWidth: number
  ): void {
    this.comboVfx.updateRuptureTelegraph(active, x, y, z, yaw, chargeRatio, range, halfWidth);
  }

  public spawnRuptureShockwave(
    x: number,
    y: number,
    z: number,
    yaw: number,
    chargeRatio: number,
    range: number,
    halfWidth: number
  ): void {
    this.comboVfx.spawnRuptureShockwave(x, y, z, yaw, chargeRatio, range, halfWidth);
  }

  public spawnShockwaveRing(
    x: number,
    y: number,
    z: number,
    maxRadius: number,
    colorHex: number,
    duration = 0.34,
    geometric = false
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y + 0.1, z);
    mesh.scale.setScalar(0.35);
    this.scene.add(mesh);
    this.rings.push({ mesh, mat, age: 0, maxAge: duration, maxRadius, spinSpeed: 0 });

    // Battlemage geometric arcane hex-sigil secondary ring
    if (geometric) {
      const hexMat = new THREE.MeshBasicMaterial({
        color: DARK_MYTHIC_INT.voidVioletBright,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const hexMesh = new THREE.Mesh(this.hexRingGeo, hexMat);
      hexMesh.rotation.x = -Math.PI / 2;
      hexMesh.position.set(x, y + 0.13, z);
      hexMesh.scale.setScalar(0.32);
      this.scene.add(hexMesh);
      this.rings.push({
        mesh: hexMesh,
        mat: hexMat,
        age: 0,
        maxAge: duration * 0.92,
        maxRadius: maxRadius * 0.88,
        spinSpeed: 2.8,
      });
    }
  }

  public spawnDashBurst(x: number, y: number, z: number, dirX: number, dirZ: number): void {
    this.mobilityVfx.spawnDashBurst(x, y, z, dirX, dirZ);
  }

  public emitActiveDashTrail(dt: number, x: number, y: number, z: number, dirX: number, dirZ: number): void {
    this.mobilityVfx.emitActiveDashTrail(dt, x, y, z, dirX, dirZ);
  }

  public spawnBlinkDeparture(x: number, y: number, z: number, yaw: number): void {
    this.mobilityVfx.spawnBlinkDeparture(x, y, z, yaw);
  }

  public spawnBlinkTransition(
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number
  ): void {
    this.mobilityVfx.spawnBlinkTransition(fromX, fromY, fromZ, toX, toY, toZ);
  }

  public spawnBlinkArrival(x: number, y: number, z: number, yaw: number): void {
    this.mobilityVfx.spawnBlinkArrival(x, y, z, yaw);
  }

  public acquireSpectralFanBlade(): THREE.Group {
    return this.combatImpactVfx.acquireSpectralFanBlade();
  }

  public releaseSpectralFanBlade(obj: THREE.Object3D): boolean {
    return this.combatImpactVfx.releaseSpectralFanBlade(obj);
  }

  public spawnSpectralFanRelease(x: number, y: number, z: number, dirX: number, dirZ: number): void {
    this.combatImpactVfx.spawnSpectralFanRelease(x, y, z, dirX, dirZ);
  }

  public spawnSpectralFanImpact(x: number, y: number, z: number, dirX: number, dirZ: number): void {
    this.combatImpactVfx.spawnSpectralFanImpact(x, y, z, dirX, dirZ);
  }

  public spawnMeleeImpact(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    isFinisher: boolean
  ): void {
    this.combatImpactVfx.spawnMeleeImpact(x, y, z, dirX, dirZ, isFinisher);
  }

  public spawnMarkDetonation(x: number, y: number, z: number): void {
    this.combatImpactVfx.spawnMarkDetonation(x, y, z);
  }

  public spawnBlinkResetConfirm(px: number, py: number, pz: number): void {
    this.combatImpactVfx.spawnBlinkResetConfirm(px, py, pz);
  }

  public updatePhaseVeil(activeRemaining: number, px: number, py: number, pz: number, elapsed: number): void {
    if (activeRemaining > 0) {
      this.phaseVeilGroup.visible = true;
      this.phaseVeilGroup.position.set(px, py + 1.08, pz);
      this.phaseVeilGroup.rotation.y = elapsed * 1.15;
      this.phaseVeilRing.rotation.z = -elapsed * 2.2;
      this.phaseVeilShellMat.opacity = Math.min(0.3, activeRemaining * 0.34);
      this.phaseVeilRingMat.opacity = Math.min(0.55, activeRemaining * 0.58);
    } else {
      this.phaseVeilGroup.visible = false;
    }
  }

  public spawnNullshotBeam(
    fromX: number,
    fromY: number,
    fromZ: number,
    toX: number,
    toY: number,
    toZ: number,
    colorHex = 0x7ef9ff
  ): void {
    this.vecScratchA.set(fromX, fromY, fromZ);
    this.vecScratchB.set(toX, toY, toZ);
    const len = Math.max(0.4, this.vecScratchA.distanceTo(this.vecScratchB));
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.beamGeo, mat);
    mesh.position.copy(this.vecScratchA).add(this.vecScratchB).multiplyScalar(0.5);
    mesh.scale.set(1.35, len, 1.35);
    this.vecScratchB.sub(this.vecScratchA).normalize();
    mesh.quaternion.setFromUnitVectors(this.upVec, this.vecScratchB);
    this.scene.add(mesh);
    this.beams.push({ mesh, mat, age: 0, maxAge: 0.24 });
  }

  public spawnRiftScytheArc(
    x: number,
    y: number,
    z: number,
    yaw: number,
    step: 1 | 2 | 3,
    isSeverance = false
  ): void {
    this.comboVfx.spawnRiftScytheSlash(x, y, z, yaw, step, isSeverance);
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    if (isSeverance) {
      this.hadesSkillVfx.spawnPiercingLance(x, y, z, yaw, 0x5eead4, 1.45);
      this.hadesSkillVfx.spawnGroundSigilBurst(x + fwdX * 1.1, y, z + fwdZ * 1.1, 3.6, 0x5eead4, 0x38e8f2, 0.3);
    } else if (step === 1) {
      this.hadesSkillVfx.spawnPiercingLance(x, y, z, yaw, 0x2dd4bf, 1.3);
    } else if (step === 2) {
      this.hadesSkillVfx.spawnGroundSigilBurst(x, y, z, 4.2, 0x14b8a6, 0x38e8f2, 0.34);
    } else if (step === 3) {
      this.hadesSkillVfx.spawnGroundSigilBurst(x + fwdX * 1.4, y, z + fwdZ * 1.4, 4.6, 0xa855f7, 0x2dd4bf, 0.38);
    }
  }

  public spawnPhaseBladeSlash(
    x: number,
    y: number,
    z: number,
    yaw: number,
    step: 1 | 2 | 3,
    isDashStrike = false
  ): void {
    this.comboVfx.spawnPhaseBladeSlash(x, y, z, yaw, step, isDashStrike);
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    if (isDashStrike) {
      this.hadesSkillVfx.spawnPiercingLance(x, y, z, yaw, 0xd8b4fe, 1.65);
    } else if (step === 3) {
      this.hadesSkillVfx.spawnGroundSigilBurst(
        x + fwdX * 1.45,
        y,
        z + fwdZ * 1.45,
        4.6,
        0xa855f7,
        0x38e8f2,
        0.38
      );
    }
  }

  public spawnResonanceStaffSlash(
    x: number,
    y: number,
    z: number,
    yaw: number,
    step: 1 | 2 | 3,
    isDashStrike = false
  ): void {
    this.comboVfx.spawnResonanceStaffSlash(x, y, z, yaw, step, isDashStrike);
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    if (isDashStrike) {
      this.hadesSkillVfx.spawnPiercingLance(x, y, z, yaw, 0xe879f9, 1.55);
      this.hadesSkillVfx.spawnGroundSigilBurst(x + fwdX * 1.15, y, z + fwdZ * 1.15, 3.8, 0xe879f9, 0x818cf8, 0.32);
    } else if (step === 2) {
      this.hadesSkillVfx.spawnGroundSigilBurst(x, y, z, 4.4, 0xc084fc, 0x818cf8, 0.34);
    } else if (step === 3) {
      this.hadesSkillVfx.spawnGroundSigilBurst(x + fwdX * 1.5, y, z + fwdZ * 1.5, 5.2, 0xd946ef, 0x38e8f2, 0.42);
    }
  }

  public acquireCastProjectile(): THREE.Group {
    return this.hadesSkillVfx.acquireCastProjectile();
  }

  public releaseCastProjectile(obj: THREE.Object3D): boolean {
    return this.hadesSkillVfx.releaseCastProjectile(obj);
  }

  public spawnPiercingLance(
    x: number,
    y: number,
    z: number,
    yaw: number,
    coreHex?: number,
    lengthScale?: number
  ): void {
    this.hadesSkillVfx.spawnPiercingLance(x, y, z, yaw, coreHex, lengthScale);
  }

  public spawnGroundSigilBurst(
    x: number,
    y: number,
    z: number,
    endRadius: number,
    primaryHex: number,
    secondaryHex: number,
    duration?: number
  ): void {
    this.hadesSkillVfx.spawnGroundSigilBurst(x, y, z, endRadius, primaryHex, secondaryHex, duration);
  }

  public spawnCallActivationBurst(x: number, y: number, z: number, isGreater: boolean): void {
    this.hadesSkillVfx.spawnCallActivationBurst(x, y, z, isGreater);
  }

  public spawnCallLightningBolt(x: number, y: number, z: number, isGreater: boolean): void {
    this.hadesSkillVfx.spawnCallLightningBolt(x, y, z, isGreater);
  }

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
    this.hadesSkillVfx.syncHadesSkillsVisuals(params);
  }

  public spawnFractureShatter(x: number, y: number, z: number, stacks: number): void {
    this.spawnBurst(x, y + 1.1, z, 10 + stacks * 4, 0x5eead4, 6.8, 1.05, -6);
    this.spawnShockwaveRing(x, y, z, 1.6 + stacks * 0.55, 0x2dd4bf, 0.26, true);
  }

  public syncEventHorizonField(
    active: boolean,
    x: number,
    y: number,
    z: number,
    radius: number,
    remainingRatio: number,
    elapsed: number
  ): void {
    this.eventHorizonGroup.visible = active;
    if (!active) return;
    this.eventHorizonGroup.position.set(x, y, z);
    this.ehOuterRing.scale.set(radius, radius, 1);
    const swirlPulse = 0.72 + Math.sin(elapsed * 8.0) * 0.14;
    this.ehInnerSwirl.scale.set(radius * swirlPulse, radius * swirlPulse, 1);
    this.ehInnerSwirl.rotation.z = elapsed * 4.2;
    this.ehCoreOrb.rotation.y = elapsed * 3.8;
    this.ehCoreOrb.rotation.x = elapsed * 2.4;
    this.ehCoreOrb.scale.setScalar(0.85 + Math.sin(elapsed * 9.0) * 0.2);
    const fade = Math.min(1, remainingRatio * 3.5);
    this.ehOuterMat.opacity = 0.72 * fade;
    this.ehSwirlMat.opacity = 0.44 * fade;
  }

  public syncConduitTethers(links: readonly ConduitTetherRenderItem[]): void {
    for (let i = 0; i < MAX_TETHERS; i++) {
      const m = this.tetherMeshes[i];
      if (i >= links.length) {
        m.visible = false;
        continue;
      }
      const l = links[i];
      this.vecScratchA.set(l.fromX, l.fromY, l.fromZ);
      this.vecScratchB.set(l.toX, l.toY, l.toZ);
      const len = this.vecScratchA.distanceTo(this.vecScratchB);
      if (len < 0.1) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.copy(this.vecScratchA).add(this.vecScratchB).multiplyScalar(0.5);
      m.scale.set(1, len, 1);
      this.vecScratchB.sub(this.vecScratchA).normalize();
      m.quaternion.setFromUnitVectors(this.upVec, this.vecScratchB);
    }
  }

  public syncArchitectZones(zones: readonly SpatialZoneRenderItem[], elapsed: number): void {
    for (let i = 0; i < MAX_ARCHITECT_ZONES; i++) {
      const item = this.spatialZoneMeshes[i];
      if (i >= zones.length) {
        item.group.visible = false;
        continue;
      }
      const z = zones[i];
      item.group.visible = true;
      item.group.position.set(z.x, z.y, z.z);
      item.group.scale.set(z.radius, 1, z.radius);
      const p = Math.max(0, Math.min(1, z.progress));
      item.fillMat.opacity = 0.14 + p * 0.34;
      item.ringMat.opacity = 0.55 + Math.sin(elapsed * 16) * 0.18 + p * 0.25;
    }
  }

  public update(
    dt: number,
    anchorX?: number,
    anchorY?: number,
    anchorZ?: number,
    cameraX?: number,
    cameraZ?: number
  ): void {
    this.comboVfx.update(dt, anchorX, anchorY, anchorZ);
    this.mobilityVfx.update(dt, cameraX, cameraZ);
    this.combatImpactVfx.update(dt, anchorX, anchorY, anchorZ);
    this.hadesSkillVfx.update(dt);

    // Update pooled particles in-place (zero allocations)
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.dummy.position.set(0, -999, 0);
        this.dummy.scale.setScalar(0.0001);
        this.dummy.updateMatrix();
        this.particlesMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vy += p.gravity * dt;
      p.px += p.vx * dt;
      p.py += p.vy * dt;
      p.pz += p.vz * dt;
      const life = 1 - p.age / p.maxAge;
      this.dummy.position.set(p.px, p.py, p.pz);
      this.dummy.rotation.set(p.age * 8, p.age * 6, 0);
      this.dummy.scale.setScalar(Math.max(0.01, p.scale * life));
      this.dummy.updateMatrix();
      this.particlesMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (dirty) {
      this.particlesMesh.instanceMatrix.needsUpdate = true;
    }

    // Update slash arcs
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.scene.remove(s.mesh);
        s.mat.dispose();
        this.slashes.splice(i, 1);
      } else {
        const t = s.age / s.maxAge;
        s.mesh.rotation.z += s.spinSpeed * dt;
        s.mat.opacity = (1 - t) * 0.74;
      }
    }

    // Update expanding rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.scene.remove(r.mesh);
        r.mat.dispose();
        this.rings.splice(i, 1);
      } else {
        const t = r.age / r.maxAge;
        const ease = 1 - Math.pow(1 - t, 3);
        r.mesh.scale.setScalar(0.35 + ease * r.maxRadius);
        if (r.spinSpeed !== 0) {
          r.mesh.rotation.z += r.spinSpeed * dt;
        }
        r.mat.opacity = (1 - t) * 0.72;
      }
    }

    // Update Nullshot / rail beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.age += dt;
      if (b.age >= b.maxAge) {
        this.scene.remove(b.mesh);
        b.mat.dispose();
        this.beams.splice(i, 1);
      } else {
        const t = b.age / b.maxAge;
        b.mat.opacity = (1 - t) * 0.92;
        const width = Math.max(0.15, (1 - t) * 1.35);
        b.mesh.scale.x = width;
        b.mesh.scale.z = width;
      }
    }
  }

  public dispose(): void {
    this.comboVfx.dispose();
    this.mobilityVfx.dispose();
    this.combatImpactVfx.dispose();
    this.hadesSkillVfx.dispose();
    this.particlesMesh.geometry.dispose();
    (this.particlesMesh.material as THREE.Material).dispose();
    this.slashGeo.dispose();
    this.ringGeo.dispose();
    this.hexRingGeo.dispose();
    this.beamGeo.dispose();
    this.tetherGeo.dispose();
    this.tetherMat.dispose();
    this.tetherMeshes.forEach((m) => this.scene.remove(m));
    this.tetherMeshes.length = 0;
    this.spatialZoneMeshes.forEach((z) => {
      this.scene.remove(z.group);
      z.fillMat.dispose();
      z.ringMat.dispose();
    });
    this.spatialZoneMeshes.length = 0;
    this.enemyTelegraphMeshes.forEach((t) => {
      this.scene.remove(t.group);
      t.fillMat.dispose();
      t.edgeMat.dispose();
    });
    this.enemyTelegraphMeshes.length = 0;
    this.scene.remove(this.aimReticleGroup);
    this.aimReticleGroup.traverse((ch) => {
      const m = ch as THREE.Mesh;
      if (m.isMesh && m.geometry) m.geometry.dispose();
    });
    this.aimOuterMat.dispose();
    this.aimInnerMat.dispose();
    this.scene.remove(this.aimChevronMesh);
    this.aimChevronMesh.geometry.dispose();
    this.aimChevronMat.dispose();
    this.scene.remove(this.eventHorizonGroup);
    this.eventHorizonGroup.traverse((ch) => {
      const m = ch as THREE.Mesh;
      if (m.isMesh && m.geometry) m.geometry.dispose();
      if (m.isMesh && m.material && !Array.isArray(m.material)) m.material.dispose();
    });
    this.beams.forEach((b) => {
      this.scene.remove(b.mesh);
      b.mat.dispose();
    });
    this.beams.length = 0;
    this.phaseVeilGroup.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.isMesh && m.geometry) m.geometry.dispose();
    });
    this.phaseVeilShellMat.dispose();
    this.phaseVeilRingMat.dispose();
    this.slashes.forEach((s) => {
      this.scene.remove(s.mesh);
      s.mat.dispose();
    });
    this.slashes.length = 0;
    this.rings.forEach((r) => {
      this.scene.remove(r.mesh);
      r.mat.dispose();
    });
    this.rings.length = 0;
  }
}
