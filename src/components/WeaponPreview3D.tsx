import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildGravebreakerVisual, type GravebreakerVisual } from '../game/gravebreaker';
import {
  buildPhaseBladeVisual,
  buildResonanceStaffVisual,
  buildVoidBowVisual,
  type PhaseBladeVisual,
  type ResonanceStaffVisual,
  type VoidBowVisual,
} from '../game/referenceWeapons';
import { buildRiftScytheVisual, type RiftScytheVisual } from '../game/riftScythe';
import { buildSpectralDaggerVisual, type SpectralDaggerVisual } from '../game/spectralDagger';
import type { WeaponId } from '../game/types';
import {
  buildVoidReapersDisplayPair,
  type VoidReaperPistolVisual,
} from '../game/voidReapers';

interface WeaponPreview3DProps {
  weaponId: WeaponId;
  locked: boolean;
}

const WeaponFallbackSilhouette: React.FC<{ weaponId: WeaponId }> = ({ weaponId }) => (
  <div className="w-full h-full flex items-center justify-center">
    {weaponId === 'gravebreaker' ? (
      <svg viewBox="0 0 280 120" className="w-64 h-28 opacity-90" aria-hidden="true">
        <defs>
          <linearGradient id="gbFallbackBlade" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#141c28" />
            <stop offset="55%" stopColor="#263547" />
            <stop offset="100%" stopColor="#38e8f2" />
          </linearGradient>
        </defs>
        <rect x="22" y="55" width="54" height="10" fill="#18202c" stroke="#475569" strokeWidth="1" />
        <polygon points="16,60 24,52 24,68" fill="#38e8f2" />
        <polygon points="74,34 86,44 86,76 74,86 68,60" fill="#1e293b" stroke="#38e8f2" strokeWidth="1.2" />
        <polygon
          points="86,44 226,42 262,60 226,78 86,76"
          fill="url(#gbFallbackBlade)"
          stroke="#7cecf4"
          strokeWidth="1.2"
        />
        <line x1="92" y1="60" x2="232" y2="60" stroke="#38e8f2" strokeWidth="2.4" />
      </svg>
    ) : weaponId === 'void_reapers' ? (
      <svg viewBox="0 0 260 120" className="w-60 h-28 opacity-90" aria-hidden="true">
        <path
          d="M42 46 H132 L140 54 H102 L94 84 H74 L80 62 H42 Z"
          fill="#1b2435"
          stroke="#38e8f2"
          strokeWidth="1.5"
        />
        <line x1="56" y1="51" x2="124" y2="51" stroke="#7cecf4" strokeWidth="2" />
        <path
          d="M118 34 H212 L220 42 H182 L174 74 H154 L160 50 H118 Z"
          fill="#121c2c"
          stroke="#7cecf4"
          strokeWidth="1.4"
        />
        <line x1="132" y1="39" x2="204" y2="39" stroke="#38e8f2" strokeWidth="2" />
      </svg>
    ) : weaponId === 'rift_scythe' ? (
      <svg viewBox="0 0 280 120" className="w-64 h-28 opacity-90" aria-hidden="true">
        <line x1="40" y1="98" x2="204" y2="28" stroke="#2a3548" strokeWidth="5" />
        <line x1="40" y1="98" x2="204" y2="28" stroke="#2dd4bf" strokeWidth="1.4" strokeDasharray="8 5" />
        <path
          d="M196 26 C228 18, 250 40, 236 74 C224 52, 206 44, 182 40 Z"
          fill="#172434"
          stroke="#2dd4bf"
          strokeWidth="1.6"
        />
        <circle cx="198" cy="30" r="5" fill="#2dd4bf" />
      </svg>
    ) : weaponId === 'phase_blade' ? (
      <svg viewBox="0 0 280 120" className="w-64 h-28 opacity-90" aria-hidden="true">
        <line x1="30" y1="86" x2="72" y2="70" stroke="#1e293b" strokeWidth="7" strokeLinecap="round" />
        <line x1="68" y1="54" x2="80" y2="82" stroke="#c084fc" strokeWidth="3.2" />
        <path d="M74 68 Q165 44 252 24" stroke="#a855f7" strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M74 68 Q165 44 252 24" stroke="#ffffff" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </svg>
    ) : weaponId === 'void_bow' ? (
      <svg viewBox="0 0 240 120" className="w-56 h-28 opacity-90" aria-hidden="true">
        <path d="M84 16 C148 30, 148 90, 84 104" stroke="#cbd5e1" strokeWidth="4.5" fill="none" />
        <path d="M84 16 C142 32, 142 88, 84 104" stroke="#38bdf8" strokeWidth="1.8" fill="none" />
        <line x1="84" y1="16" x2="62" y2="60" stroke="#a855f7" strokeWidth="1.6" />
        <line x1="84" y1="104" x2="62" y2="60" stroke="#a855f7" strokeWidth="1.6" />
        <line x1="62" y1="60" x2="188" y2="60" stroke="#c084fc" strokeWidth="2.5" />
        <polygon points="188,60 174,53 177,60 174,67" fill="#f5d0fe" />
      </svg>
    ) : weaponId === 'resonance_staff' ? (
      <svg viewBox="0 0 280 120" className="w-64 h-28 opacity-90" aria-hidden="true">
        <line x1="42" y1="98" x2="182" y2="42" stroke="#334155" strokeWidth="5.5" strokeLinecap="round" />
        <circle cx="204" cy="34" r="22" stroke="#a855f7" strokeWidth="3" fill="none" />
        <circle cx="204" cy="34" r="13" stroke="#e879f9" strokeWidth="2" fill="none" />
        <circle cx="204" cy="34" r="6" fill="#f5d0fe" />
      </svg>
    ) : (
      <svg viewBox="0 0 240 120" className="w-56 h-28 opacity-90" aria-hidden="true">
        <path d="M52 94 L166 20 L178 24 L68 100 Z" fill="#1e293b" stroke="#38e8f2" strokeWidth="1.4" />
        <path d="M188 94 L74 20 L62 24 L172 100 Z" fill="#122130" stroke="#7cecf4" strokeWidth="1.4" />
        <polygon points="120,46 130,60 120,74 110,60" fill="#38e8f2" />
      </svg>
    )}
  </div>
);

/**
 * Lightweight 3D weapon turntable preview for The Armory.
 * Uses the real procedural 3D weapon builders (Spectral Daggers, Gravebreaker,
 * Void Reapers, Rift Scythe) with software-WebGL pacing, drag-to-inspect rotation,
 * and full unmount disposal.
 */
export const WeaponPreview3D: React.FC<WeaponPreview3DProps> = ({ weaponId, locked }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const weaponIdRef = useRef<WeaponId>(weaponId);
  const lockedRef = useRef<boolean>(locked);
  const [fallbackMode, setFallbackMode] = useState(false);

  weaponIdRef.current = weaponId;
  lockedRef.current = locked;

  const swapWeaponFnRef = useRef<((nextId: WeaponId) => void) | null>(null);

  useEffect(() => {
    swapWeaponFnRef.current?.(weaponId);
  }, [weaponId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!gl) {
        setFallbackMode(true);
        return;
      }
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      const rendererName = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
      const isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa/i.test(rendererName);
      // Immediately release temporary probe context to stay well under browser context limits
      gl.getExtension('WEBGL_lose_context')?.loseContext();

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'default',
      });
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.domElement.className = 'w-full h-full block select-none';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 20);
      camera.position.set(0, 0.34, 3.05);
      camera.lookAt(0, 0.04, 0);

      // Subtle PMREM studio reflection for obsidian-metallic facets
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.65;

      // Restrained dark-studio 3-point lighting
      const hemiLight = new THREE.HemisphereLight(0xb8e6f0, 0x101420, 0.72);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xeefaff, 1.55);
      keyLight.position.set(2.4, 3.2, 2.8);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x38e8f2, 1.25);
      rimLight.position.set(-2.6, 1.4, -2.2);
      scene.add(rimLight);

      const underFill = new THREE.PointLight(0x28c6d8, 0.65, 5.5, 1.8);
      underFill.position.set(0, -1.0, 0.8);
      scene.add(underFill);

      // Minimal obsidian pedestal ring grounding the weapon visually
      const ringGeo = new THREE.RingGeometry(0.68, 0.73, 48);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38e8f2,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
      });
      const baseRing = new THREE.Mesh(ringGeo, ringMat);
      baseRing.position.set(0, -0.58, 0);
      scene.add(baseRing);

      const turntable = new THREE.Group();
      scene.add(turntable);

      let activeDaggers: [SpectralDaggerVisual, SpectralDaggerVisual] | null = null;
      let activePhaseBlade: PhaseBladeVisual | null = null;
      let activeVoidBow: VoidBowVisual | null = null;
      let activeResonanceStaff: ResonanceStaffVisual | null = null;
      let activeGravebreaker: GravebreakerVisual | null = null;
      let activeVoidReapers: {
        group: THREE.Group;
        update: (dt: number, elapsed: number, heatRatio?: number) => void;
        dispose: () => void;
      } | null = null;
      let activeRiftScythe: RiftScytheVisual | null = null;
      let stageRoot: THREE.Group | null = null;

      const clearActiveWeapon = () => {
        if (stageRoot) {
          turntable.remove(stageRoot);
          stageRoot = null;
        }
        if (activeDaggers) {
          activeDaggers[0].dispose();
          activeDaggers[1].dispose();
          activeDaggers = null;
        }
        if (activePhaseBlade) {
          activePhaseBlade.dispose();
          activePhaseBlade = null;
        }
        if (activeVoidBow) {
          activeVoidBow.dispose();
          activeVoidBow = null;
        }
        if (activeResonanceStaff) {
          activeResonanceStaff.dispose();
          activeResonanceStaff = null;
        }
        if (activeGravebreaker) {
          activeGravebreaker.dispose();
          activeGravebreaker = null;
        }
        if (activeVoidReapers) {
          activeVoidReapers.dispose();
          activeVoidReapers = null;
        }
        if (activeRiftScythe) {
          activeRiftScythe.dispose();
          activeRiftScythe = null;
        }
      };

      const mountWeapon = (id: WeaponId) => {
        clearActiveWeapon();
        const root = new THREE.Group();
        if (id === 'phase_blade') {
          const pb = buildPhaseBladeVisual(false);
          pb.group.position.set(0, 0, -0.44);
          const holder = new THREE.Group();
          holder.add(pb.group);
          holder.rotation.set(0.22, Math.PI / 2 - 0.14, 0.24);
          holder.scale.setScalar(1.26);
          root.add(holder);
          activePhaseBlade = pb;
        } else if (id === 'void_bow') {
          const bow = buildVoidBowVisual(false);
          bow.setDrawRatio(0.45);
          bow.group.position.set(0, -0.02, 0.04);
          const holder = new THREE.Group();
          holder.add(bow.group);
          holder.rotation.set(0.12, Math.PI / 2 - 0.22, 0.12);
          holder.scale.setScalar(1.36);
          root.add(holder);
          activeVoidBow = bow;
        } else if (id === 'resonance_staff') {
          const staff = buildResonanceStaffVisual(false);
          staff.group.position.set(0, -0.04, -0.34);
          const holder = new THREE.Group();
          holder.add(staff.group);
          holder.rotation.set(0.2, Math.PI / 2 - 0.18, 0.26);
          holder.scale.setScalar(1.06);
          root.add(holder);
          activeResonanceStaff = staff;
        } else if (id === 'gravebreaker') {
          const gb = buildGravebreakerVisual(false);
          gb.group.position.set(0, 0, -0.52);
          const holder = new THREE.Group();
          holder.add(gb.group);
          holder.rotation.set(0.24, Math.PI / 2 - 0.14, 0.24);
          holder.scale.setScalar(0.92);
          root.add(holder);
          activeGravebreaker = gb;
        } else if (id === 'void_reapers') {
          const pair = buildVoidReapersDisplayPair();
          const holder = new THREE.Group();
          holder.add(pair.group);
          holder.position.set(0, 0.02, 0);
          holder.rotation.set(0.14, Math.PI / 2 - 0.32, 0.08);
          holder.scale.setScalar(1.42);
          root.add(holder);
          activeVoidReapers = pair;
        } else if (id === 'rift_scythe') {
          const scythe = buildRiftScytheVisual(false);
          scythe.setExtension(0.42);
          scythe.group.position.set(0, -0.04, -0.58);
          const holder = new THREE.Group();
          holder.add(scythe.group);
          holder.rotation.set(0.18, Math.PI / 2 - 0.18, 0.28);
          holder.scale.setScalar(0.84);
          root.add(holder);
          activeRiftScythe = scythe;
        } else {
          const right = buildSpectralDaggerVisual('right', false);
          const left = buildSpectralDaggerVisual('left', false);
          right.group.position.set(0, 0, -0.24);
          left.group.position.set(0, 0, -0.24);

          const rightHolder = new THREE.Group();
          rightHolder.add(right.group);
          rightHolder.position.set(-0.22, 0.04, 0.06);
          rightHolder.rotation.set(-0.28, Math.PI / 2 - 0.42, 0.46);
          rightHolder.scale.setScalar(1.38);

          const leftHolder = new THREE.Group();
          leftHolder.add(left.group);
          leftHolder.position.set(0.22, -0.02, -0.06);
          leftHolder.rotation.set(0.26, -Math.PI / 2 + 0.42, -0.46);
          leftHolder.scale.setScalar(1.38);

          root.add(rightHolder, leftHolder);
          activeDaggers = [right, left];
        }
        stageRoot = root;
        turntable.add(root);
      };

      const resize = () => {
        if (!renderer) return;
        const w = Math.max(120, container.clientWidth);
        const h = Math.max(120, container.clientHeight);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };

      let yaw = -0.22;
      let pitch = 0.06;
      let dragging = false;
      let lastX = 0;
      let lastY = 0;
      let elapsed = 0;
      let lastFrameTs = performance.now();

      const renderFrame = (dt: number) => {
        if (!renderer) return;
        elapsed += dt;
        if (!dragging) {
          yaw += dt * 0.34;
        }
        turntable.rotation.y = yaw;
        turntable.rotation.x = pitch;
        turntable.position.y = Math.sin(elapsed * 1.45) * 0.032;

        const intensity = lockedRef.current ? 0.16 : 0.56;
        if (activeDaggers) {
          activeDaggers[0].update(dt, elapsed, intensity);
          activeDaggers[1].update(dt, elapsed, intensity);
        }
        if (activePhaseBlade) {
          activePhaseBlade.update(dt, elapsed, intensity);
        }
        if (activeVoidBow) {
          const bowDraw = lockedRef.current ? 0.22 : 0.42 + Math.sin(elapsed * 1.9) * 0.22;
          activeVoidBow.setDrawRatio(Math.max(0.15, bowDraw));
          activeVoidBow.update(dt, elapsed, intensity);
        }
        if (activeResonanceStaff) {
          activeResonanceStaff.update(dt, elapsed, intensity);
        }
        if (activeGravebreaker) {
          const chargeShimmer = lockedRef.current ? 0.04 : 0.2 + Math.sin(elapsed * 1.8) * 0.1;
          activeGravebreaker.update(dt, elapsed, intensity, Math.max(0, chargeShimmer));
        }
        if (activeVoidReapers) {
          const heatPreview = lockedRef.current ? 0.08 : 0.25 + Math.sin(elapsed * 1.6) * 0.15;
          activeVoidReapers.update(dt, elapsed, Math.max(0, heatPreview));
        }
        if (activeRiftScythe) {
          const ext = lockedRef.current ? 0.18 : 0.35 + Math.sin(elapsed * 1.3) * 0.2;
          activeRiftScythe.setExtension(Math.max(0.1, ext));
          activeRiftScythe.update(dt, elapsed, intensity);
        }

        const ringColor =
          weaponIdRef.current === 'phase_blade' || weaponIdRef.current === 'resonance_staff'
            ? 0xa855f7
            : weaponIdRef.current === 'void_bow'
            ? 0x818cf8
            : weaponIdRef.current === 'rift_scythe'
            ? 0x2dd4bf
            : 0x38e8f2;
        ringMat.color.setHex(ringColor);
        ringMat.opacity = lockedRef.current ? 0.12 : 0.28;
        renderer.render(scene, camera);
      };

      mountWeapon(weaponIdRef.current);
      resize();
      renderFrame(0.016);

      swapWeaponFnRef.current = (nextId: WeaponId) => {
        yaw = -0.22;
        pitch = 0.06;
        mountWeapon(nextId);
        renderFrame(0.016);
      };

      const onPointerDown = (e: PointerEvent) => {
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        renderer?.domElement.setPointerCapture?.(e.pointerId);
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        yaw += dx * 0.01;
        pitch = Math.max(-0.45, Math.min(0.45, pitch + dy * 0.006));
        if (isSoftwareGl) {
          renderFrame(0.016);
        }
      };
      const onPointerUp = (e: PointerEvent) => {
        dragging = false;
        renderer?.domElement.releasePointerCapture?.(e.pointerId);
      };
      const onContextLost = (e: Event) => {
        e.preventDefault();
        setFallbackMode(true);
      };

      const dom = renderer.domElement;
      dom.addEventListener('pointerdown', onPointerDown);
      dom.addEventListener('pointermove', onPointerMove);
      dom.addEventListener('pointerup', onPointerUp);
      dom.addEventListener('pointercancel', onPointerUp);
      dom.addEventListener('webglcontextlost', onContextLost);

      const ro = new ResizeObserver(() => {
        resize();
        renderFrame(0.001);
      });
      ro.observe(container);

      let rafId = 0;
      let timeoutId = 0;
      let disposed = false;

      const scheduleAfterDraw = (fn: () => void) => {
        if (disposed) return;
        const ctx = renderer?.getContext();
        if (ctx && 'fenceSync' in ctx) {
          const gl2 = ctx as WebGL2RenderingContext;
          const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (sync) {
            gl2.flush();
            const poll = () => {
              if (disposed) {
                gl2.deleteSync(sync);
                return;
              }
              const status = gl2.clientWaitSync(sync, 0, 0);
              if (status === gl2.TIMEOUT_EXPIRED) {
                timeoutId = window.setTimeout(poll, 24);
              } else {
                gl2.deleteSync(sync);
                timeoutId = window.setTimeout(fn, 140);
              }
            };
            timeoutId = window.setTimeout(poll, 24);
            return;
          }
        }
        timeoutId = window.setTimeout(fn, 200);
      };

      if (isSoftwareGl) {
        const softwareStep = () => {
          if (disposed) return;
          if (!document.hidden && !dragging) {
            renderFrame(0.12);
          }
          scheduleAfterDraw(softwareStep);
        };
        scheduleAfterDraw(softwareStep);
      } else {
        const tick = (now: number) => {
          if (disposed) return;
          const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTs) / 1000));
          lastFrameTs = now;
          renderFrame(dt);
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      }

      return () => {
        disposed = true;
        swapWeaponFnRef.current = null;
        if (rafId) cancelAnimationFrame(rafId);
        if (timeoutId) window.clearTimeout(timeoutId);
        ro.disconnect();
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointermove', onPointerMove);
        dom.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('pointercancel', onPointerUp);
        dom.removeEventListener('webglcontextlost', onContextLost);
        clearActiveWeapon();
        ringGeo.dispose();
        ringMat.dispose();
        envRT.dispose();
        roomEnv.dispose();
        pmrem.dispose();
        renderer?.dispose();
        if (dom.parentNode === container) {
          container.removeChild(dom);
        }
      };
    } catch {
      renderer?.dispose();
      setFallbackMode(true);
      return;
    }
  }, []);

  return (
    <div
      data-testid="armory-weapon-preview"
      data-weapon={weaponId}
      className="relative w-full h-[164px] sm:h-[174px] overflow-hidden cursor-grab active:cursor-grabbing"
      style={{
        background:
          'radial-gradient(ellipse at 50% 45%, rgba(22, 52, 66, 0.42) 0%, rgba(12, 16, 25, 0.96) 74%)',
        border: '1px solid rgba(56, 232, 242, 0.2)',
      }}
    >
      {/* Subtle architectural measurement ticks */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-[#38e8f2]/55"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-[#38e8f2]/55"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l border-[#38e8f2]/55"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-[#38e8f2]/55"
      />

      {fallbackMode ? (
        <WeaponFallbackSilhouette weaponId={weaponId} />
      ) : (
        <div ref={mountRef} className="w-full h-full" />
      )}

      <div className="pointer-events-none absolute bottom-3.5 right-4 text-[10px] tracking-[0.14em] uppercase text-[#7a89a0]">
        Drag to Inspect
      </div>

      {locked && (
        <div className="pointer-events-none absolute top-3.5 left-4 flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#94a3b8]">
          <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 text-[#94a3b8]" fill="none" aria-hidden="true">
            <rect x="3" y="7" width="10" height="7" stroke="currentColor" strokeWidth="1.4" />
            <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          <span>Locked Arsenal Pattern</span>
        </div>
      )}
    </div>
  );
};
