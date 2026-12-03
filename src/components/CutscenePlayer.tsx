import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  StoryAudioMood,
  StoryCameraMotion,
  StoryCutscenePayload,
  StoryParticleMood,
  StoryScene,
} from '../game/story';
import { STORY_FRAME_ASSETS } from './storyAssets';

interface CutscenePlayerProps {
  cutscene: StoryCutscenePayload;
  muted: boolean;
  masterVolume: number;
  finishLabel?: string;
  onComplete: (completedNormally: boolean) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  hue: 'cyan' | 'crimson' | 'violet' | 'amber' | 'silver';
  phase: number;
}

function computeKenBurnsTransform(motion: StoryCameraMotion, t: number): string {
  const eased = Math.max(0, Math.min(1, t));
  switch (motion) {
    case 'zoom_in': {
      const scale = 1.03 + eased * 0.11;
      const ty = -eased * 1.4;
      return `scale(${scale.toFixed(4)}) translate3d(0%, ${ty.toFixed(2)}%, 0)`;
    }
    case 'zoom_out': {
      const scale = 1.14 - eased * 0.1;
      const ty = -1.2 + eased * 1.2;
      return `scale(${scale.toFixed(4)}) translate3d(0%, ${ty.toFixed(2)}%, 0)`;
    }
    case 'pan_right': {
      const scale = 1.1;
      const tx = -2.8 + eased * 5.6;
      return `scale(${scale.toFixed(4)}) translate3d(${tx.toFixed(2)}%, -0.5%, 0)`;
    }
    case 'pan_left': {
      const scale = 1.1;
      const tx = 2.8 - eased * 5.6;
      return `scale(${scale.toFixed(4)}) translate3d(${tx.toFixed(2)}%, -0.5%, 0)`;
    }
    case 'drift_up': {
      const scale = 1.08 + eased * 0.05;
      const ty = 2.4 - eased * 4.8;
      return `scale(${scale.toFixed(4)}) translate3d(0%, ${ty.toFixed(2)}%, 0)`;
    }
  }
}

const MOOD_ROOT_HZ: Record<StoryAudioMood, [number, number, number]> = {
  rift: [55, 82.41, 164.81],
  tension: [49, 73.42, 138.59],
  sanctuary: [65.41, 98, 196],
  boss: [43.65, 65.41, 130.81],
  dawn: [73.42, 110, 220],
};

function createParticlePool(mood: StoryParticleMood, count: number): Particle[] {
  const pool: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const seed = (i * 9301 + 49297) % 233280;
    const r1 = seed / 233280;
    const r2 = ((seed * 7 + 13) % 233280) / 233280;
    const r3 = ((seed * 19 + 41) % 233280) / 233280;
    if (mood === 'rain') {
      pool.push({
        x: r1,
        y: r2,
        vx: -0.06 - r3 * 0.05,
        vy: 0.45 + r3 * 0.55,
        size: 10 + r3 * 18,
        alpha: 0.14 + r3 * 0.28,
        hue: i % 4 === 0 ? 'cyan' : 'silver',
        phase: r1 * Math.PI * 2,
      });
    } else if (mood === 'embers') {
      pool.push({
        x: r1,
        y: r2,
        vx: (r3 - 0.5) * 0.05,
        vy: -0.04 - r3 * 0.11,
        size: 1.5 + r3 * 3.2,
        alpha: 0.25 + r3 * 0.55,
        hue: i % 3 === 0 ? 'crimson' : 'cyan',
        phase: r2 * Math.PI * 2,
      });
    } else if (mood === 'ash') {
      pool.push({
        x: r1,
        y: r2,
        vx: (r3 - 0.5) * 0.03,
        vy: -0.015 - r3 * 0.035,
        size: 1.4 + r3 * 2.6,
        alpha: 0.18 + r3 * 0.36,
        hue: i % 2 === 0 ? 'violet' : 'silver',
        phase: r1 * Math.PI * 2,
      });
    } else if (mood === 'static') {
      pool.push({
        x: r1,
        y: r2,
        vx: (r3 - 0.5) * 0.14,
        vy: (r2 - 0.5) * 0.04,
        size: 16 + r3 * 42,
        alpha: 0.08 + r3 * 0.18,
        hue: i % 2 === 0 ? 'crimson' : 'cyan',
        phase: r3 * Math.PI * 2,
      });
    } else {
      // dawn
      pool.push({
        x: r1,
        y: r2,
        vx: -0.02,
        vy: 0.16 + r3 * 0.22,
        size: 6 + r3 * 12,
        alpha: 0.16 + r3 * 0.34,
        hue: i % 3 === 0 ? 'amber' : 'silver',
        phase: r1 * Math.PI * 2,
      });
    }
  }
  return pool;
}

function particleColor(hue: Particle['hue'], alpha: number): string {
  switch (hue) {
    case 'cyan':
      return `rgba(56, 232, 242, ${alpha.toFixed(3)})`;
    case 'crimson':
      return `rgba(244, 63, 94, ${alpha.toFixed(3)})`;
    case 'violet':
      return `rgba(192, 132, 252, ${alpha.toFixed(3)})`;
    case 'amber':
      return `rgba(251, 191, 36, ${alpha.toFixed(3)})`;
    default:
      return `rgba(226, 232, 240, ${alpha.toFixed(3)})`;
  }
}

export const CutscenePlayer: React.FC<CutscenePlayerProps> = ({
  cutscene,
  muted,
  masterVolume,
  finishLabel = 'Continue',
  onComplete,
}) => {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [sceneElapsed, setSceneElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [fadeOpacity, setFadeOpacity] = useState(1);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioGainRef = useRef<GainNode | null>(null);
  const audioOscsRef = useRef<OscillatorNode[]>([]);

  const scenes = cutscene.scenes;
  const currentScene: StoryScene = scenes[Math.min(sceneIndex, scenes.length - 1)];
  const currentImageSrc = STORY_FRAME_ASSETS[currentScene.frameKey];

  const sceneProgress = useMemo(() => {
    if (currentScene.durationSec <= 0) return 1;
    return Math.max(0, Math.min(1, sceneElapsed / currentScene.durationSec));
  }, [sceneElapsed, currentScene.durationSec]);

  // Typewriter subtitle reveal completes by ~68% of scene duration so viewer has reading time
  const visibleDialogue = useMemo(() => {
    const revealRatio = Math.min(1, sceneProgress / 0.68);
    const charCount = Math.max(1, Math.floor(currentScene.dialogue.length * revealRatio));
    return currentScene.dialogue.slice(0, charCount);
  }, [currentScene.dialogue, sceneProgress]);

  const stopSpeech = useCallback(() => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore speech synthesis errors on restricted platforms
    }
  }, []);

  const stopAudio = useCallback(() => {
    for (const osc of audioOscsRef.current) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Already stopped
      }
    }
    audioOscsRef.current = [];
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // Ignore close error
      }
      audioCtxRef.current = null;
      audioGainRef.current = null;
    }
  }, []);

  // Trigger subtle procedural cinematic underscore & scene chord stinger
  const playSceneUnderscore = useCallback(
    (mood: StoryAudioMood) => {
      if (muted || masterVolume <= 0.01) {
        stopAudio();
        return;
      }
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;

        let ctx = audioCtxRef.current;
        if (!ctx || ctx.state === 'closed') {
          ctx = new AudioCtx();
          audioCtxRef.current = ctx;
        }
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }

        // Stop previous scene voices cleanly
        for (const osc of audioOscsRef.current) {
          try {
            osc.stop();
            osc.disconnect();
          } catch {
            // Ignore
          }
        }
        audioOscsRef.current = [];

        const now = ctx.currentTime;
        const master = ctx.createGain();
        const targetVol = Math.max(0.01, Math.min(0.14, masterVolume * 0.1));
        master.gain.setValueAtTime(0.0001, now);
        master.gain.linearRampToValueAtTime(targetVol, now + 0.65);
        master.connect(ctx.destination);
        audioGainRef.current = master;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, now);
        filter.frequency.exponentialRampToValueAtTime(680, now + 2.4);
        filter.connect(master);

        const [f1, f2, f3] = MOOD_ROOT_HZ[mood];
        const freqs = [f1, f2, f3];
        const types: OscillatorType[] = ['sawtooth', 'triangle', 'sine'];
        const gains = [0.42, 0.34, 0.22];

        freqs.forEach((freq, i) => {
          if (!ctx) return;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = types[i];
          osc.frequency.setValueAtTime(freq, now);
          if (i === 0) osc.detune.setValueAtTime(-6, now);
          if (i === 1) osc.detune.setValueAtTime(5, now);
          g.gain.setValueAtTime(gains[i], now);
          osc.connect(g);
          g.connect(filter);
          osc.start(now);
          audioOscsRef.current.push(osc);
        });
      } catch {
        // Web Audio unavailable or blocked before gesture
      }
    },
    [muted, masterVolume, stopAudio]
  );

  // Sync audio & optional speech narration whenever scene changes
  useEffect(() => {
    particlesRef.current = createParticlePool(currentScene.particleMood, 68);
    setFadeOpacity(0);
    const fadeId = window.setTimeout(() => setFadeOpacity(1), 35);

    if (!paused) {
      playSceneUnderscore(currentScene.audioMood);
    }

    stopSpeech();
    if (voiceEnabled && !muted && !paused && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utter = new SpeechSynthesisUtterance(currentScene.dialogue);
        utter.rate = 0.96;
        utter.pitch = currentScene.speakerRole === 'sovereign' ? 0.72 : currentScene.speakerRole === 'walker' ? 0.88 : 1.02;
        utter.volume = Math.max(0.1, Math.min(1, masterVolume));
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore speech error
      }
    }

    return () => {
      window.clearTimeout(fadeId);
    };
  }, [
    sceneIndex,
    currentScene.audioMood,
    currentScene.particleMood,
    currentScene.dialogue,
    currentScene.speakerRole,
    voiceEnabled,
    muted,
    paused,
    masterVolume,
    playSceneUnderscore,
    stopSpeech,
  ]);

  // Cleanup audio and speech on unmount
  useEffect(() => {
    return () => {
      stopAudio();
      stopSpeech();
    };
  }, [stopAudio, stopSpeech]);

  // Mute / pause audio gain sync
  useEffect(() => {
    const ctx = audioCtxRef.current;
    const gain = audioGainRef.current;
    if (!ctx || !gain) return;
    const now = ctx.currentTime;
    const target = muted || paused ? 0.0001 : Math.max(0.01, Math.min(0.14, masterVolume * 0.1));
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.linearRampToValueAtTime(target, now + 0.15);
    } catch {
      // Ignore
    }
  }, [muted, paused, masterVolume]);

  const goToScene = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(scenes.length - 1, nextIndex));
      setSceneIndex(clamped);
      setSceneElapsed(0);
      setFinished(false);
    },
    [scenes.length]
  );

  const handleNext = useCallback(() => {
    if (sceneIndex + 1 < scenes.length) {
      goToScene(sceneIndex + 1);
    } else {
      stopAudio();
      stopSpeech();
      onComplete(true);
    }
  }, [sceneIndex, scenes.length, goToScene, stopAudio, stopSpeech, onComplete]);

  const handlePrev = useCallback(() => {
    if (sceneElapsed > 1.8) {
      setSceneElapsed(0);
      setFinished(false);
    } else if (sceneIndex > 0) {
      goToScene(sceneIndex - 1);
    }
  }, [sceneElapsed, sceneIndex, goToScene]);

  const handleReplay = useCallback(() => {
    setPaused(false);
    setFinished(false);
    setSceneIndex(0);
    setSceneElapsed(0);
  }, []);

  const handleSkip = useCallback(() => {
    stopAudio();
    stopSpeech();
    onComplete(false);
  }, [stopAudio, stopSpeech, onComplete]);

  // Main 60fps animation loop: advances timeline + renders live atmospheric particle canvas
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.06, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (!paused && !finished) {
        setSceneElapsed((prev) => {
          const next = prev + dt;
          if (next >= currentScene.durationSec) {
            if (sceneIndex + 1 < scenes.length) {
              setSceneIndex((idx) => Math.min(scenes.length - 1, idx + 1));
              return 0;
            }
            setFinished(true);
            return currentScene.durationSec;
          }
          return next;
        });
      }

      // Draw atmospheric particle overlay onto live HTML5 Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const targetW = Math.max(320, Math.floor(rect.width));
        const targetH = Math.max(180, Math.floor(rect.height));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, targetW, targetH);
          const mood = currentScene.particleMood;
          const tSec = now * 0.001;

          for (const p of particlesRef.current) {
            if (!paused) {
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              if (p.y > 1.06) p.y = -0.06;
              if (p.y < -0.06) p.y = 1.06;
              if (p.x > 1.06) p.x = -0.06;
              if (p.x < -0.06) p.x = 1.06;
            }

            const px = p.x * targetW;
            const py = p.y * targetH;
            const pulse = 0.72 + 0.28 * Math.sin(tSec * 2.4 + p.phase);

            if (mood === 'rain' || mood === 'dawn') {
              ctx.strokeStyle = particleColor(p.hue, p.alpha * pulse);
              ctx.lineWidth = mood === 'rain' ? 1.2 : 1.0;
              ctx.beginPath();
              ctx.moveTo(px, py);
              ctx.lineTo(px + p.vx * 26, py + p.size);
              ctx.stroke();
            } else if (mood === 'static') {
              ctx.fillStyle = particleColor(p.hue, p.alpha * pulse);
              ctx.fillRect(px, py, p.size, 1.5);
            } else {
              // embers / ash
              ctx.fillStyle = particleColor(p.hue, p.alpha * pulse);
              ctx.beginPath();
              ctx.arc(px, py, p.size, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [paused, finished, currentScene.durationSec, currentScene.particleMood, sceneIndex, scenes.length]);

  // Keyboard shortcuts: Space (play/pause or finish), Arrows (prev/next), Escape (skip/close)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handleSkip();
      } else if (e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        if (finished) {
          handleNext();
        } else {
          setPaused((p) => !p);
        }
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        handleNext();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [finished, handleNext, handlePrev, handleSkip]);

  const cameraTransform = computeKenBurnsTransform(currentScene.cameraMotion, sceneProgress);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Story cutscene: ${cutscene.title}`}
      data-testid="cutscene-player"
      data-cutscene-id={cutscene.id}
      data-scene-index={sceneIndex}
      data-paused={paused ? 'true' : 'false'}
      className="fixed inset-0 z-50 bg-[#05070d] flex flex-col justify-between select-none overflow-hidden"
    >
      {/* Top Cinema Letterbox Bar */}
      <div className="relative z-20 flex items-center justify-between px-6 sm:px-10 py-3.5 bg-[#05070d]/95 border-b border-[#1e2638]">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="font-mono-num text-[10px] font-bold tracking-[0.2em] uppercase px-2 py-0.5 border shrink-0"
            style={{
              color: cutscene.accentHex,
              borderColor: `${cutscene.accentHex}70`,
              backgroundColor: 'rgba(12, 18, 30, 0.9)',
            }}
          >
            {cutscene.actLabel}
          </span>
          <div className="min-w-0">
            <div className="font-display text-sm sm:text-base font-bold tracking-[0.14em] uppercase text-[#f8fafc] truncate">
              {cutscene.title}
            </div>
            <div className="text-[11px] font-mono-num tracking-[0.12em] uppercase text-[#94a3b8] truncate">
              {currentScene.timestampLabel}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            data-testid="cutscene-voice-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              setVoiceEnabled((v) => !v);
            }}
            className={`px-3 py-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase border transition-colors cursor-pointer ${
              voiceEnabled
                ? 'bg-[#122633] border-[#38e8f2] text-[#38e8f2]'
                : 'bg-[#0e1320] border-[#2d3748] text-[#94a3b8] hover:text-[#e2e8f0]'
            }`}
          >
            {voiceEnabled ? 'Voice On' : 'Voice Off'}
          </button>

          <button
            type="button"
            data-testid="cutscene-skip-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              handleSkip();
            }}
            className="px-4 py-1.5 bg-[#121622] hover:bg-[#1c2336] border border-[#334155] hover:border-[#38e8f2] text-xs font-semibold tracking-[0.16em] uppercase text-[#e2e8f0] hover:text-[#f8fafc] transition-colors cursor-pointer"
          >
            {finished ? finishLabel : 'Skip [Esc]'}
          </button>
        </div>
      </div>

      {/* Main Animated 16:9 Cinema Stage */}
      <div className="relative flex-1 w-full overflow-hidden bg-[#05070d]">
        {/* Animated Ken Burns Keyframe Image */}
        <img
          key={currentScene.id}
          src={currentImageSrc}
          alt={currentScene.headline}
          referrerPolicy="no-referrer"
          data-testid="cutscene-frame-img"
          className="absolute inset-0 w-full h-full object-cover will-change-transform transition-opacity duration-500"
          style={{
            opacity: fadeOpacity,
            transform: cameraTransform,
          }}
        />

        {/* Atmospheric Color Grade & Cinema Vignette */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at 50% 42%, transparent 40%, rgba(5, 7, 13, 0.62) 100%), linear-gradient(180deg, rgba(5, 7, 13, 0.42) 0%, transparent 22%, transparent 56%, rgba(5, 7, 13, 0.92) 100%)',
          }}
        />

        {/* Subtle Neo-Noir Scanline Film Texture */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-[0.07]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(255,255,255,0.6) 0px, rgba(255,255,255,0.6) 1px, transparent 1px, transparent 4px)',
          }}
        />

        {/* Live HTML5 Canvas Atmospheric Particle Layer (Rain / Rift Embers / Ash / Static) */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          data-testid="cutscene-fx-canvas"
          className="absolute inset-0 w-full h-full pointer-events-none"
        />

        {/* Scene Chapter Headline (Top-Left Stage Stamp) */}
        <div className="absolute top-6 left-6 sm:left-10 z-10 pointer-events-none">
          <div className="text-[10px] font-mono-num tracking-[0.22em] uppercase text-[#94a3b8] hud-text-shadow">
            SCENE {String(sceneIndex + 1).padStart(2, '0')} / {String(scenes.length).padStart(2, '0')}
          </div>
          <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-[0.16em] uppercase text-[#f8fafc] hud-text-shadow">
            {currentScene.headline}
          </h2>
        </div>

        {/* Subtitle & Speaker Dialogue Box (Lower Third) */}
        <div className="absolute inset-x-0 bottom-5 sm:bottom-8 z-10 px-6 sm:px-12 flex justify-center">
          <div
            data-testid="cutscene-dialogue-box"
            className="w-full max-w-3xl px-6 py-4"
            style={{
              backgroundColor: 'rgba(8, 11, 19, 0.88)',
              borderLeft: `3px solid ${currentScene.speakerAccent}`,
              borderTop: '1px solid rgba(148, 163, 184, 0.22)',
              borderRight: '1px solid rgba(148, 163, 184, 0.16)',
              borderBottom: '1px solid rgba(148, 163, 184, 0.16)',
              boxShadow: '0 18px 40px rgba(0, 0, 0, 0.72)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <span
                className="font-mono-num text-[11px] font-bold tracking-[0.18em] uppercase"
                style={{ color: currentScene.speakerAccent }}
              >
                {currentScene.speaker}
              </span>
              {paused && (
                <span className="font-mono-num text-[10px] tracking-[0.16em] uppercase text-[#fbbf24]">
                  PAUSED
                </span>
              )}
            </div>
            <p
              data-testid="cutscene-subtitle"
              className="mt-2 text-sm sm:text-base leading-relaxed text-[#f1f5f9] min-h-[3rem]"
            >
              {visibleDialogue}
              {visibleDialogue.length < currentScene.dialogue.length && (
                <span
                  aria-hidden="true"
                  className="inline-block w-1.5 h-4 ml-1 align-middle animate-pulse"
                  style={{ backgroundColor: currentScene.speakerAccent }}
                />
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Cinema Letterbox Transport Bar & Scene Scrubber */}
      <div className="relative z-20 px-6 sm:px-10 py-3.5 bg-[#05070d]/95 border-t border-[#1e2638] flex flex-col gap-3">
        {/* Multi-Scene Progress Scrubber */}
        <div className="flex items-center gap-1.5" role="group" aria-label="Scene timeline">
          {scenes.map((scene, idx) => {
            const fillPct =
              idx < sceneIndex ? 100 : idx === sceneIndex ? Math.round(sceneProgress * 100) : 0;
            return (
              <button
                key={scene.id}
                type="button"
                aria-label={`Jump to scene ${idx + 1}: ${scene.headline}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  goToScene(idx);
                }}
                className="flex-1 h-2 bg-[#161c2b] hover:bg-[#222c42] overflow-hidden cursor-pointer transition-colors"
              >
                <div
                  className="h-full"
                  style={{
                    width: `${fillPct}%`,
                    backgroundColor:
                      idx === sceneIndex ? cutscene.accentHex : 'rgba(56, 232, 242, 0.55)',
                  }}
                />
              </button>
            );
          })}
        </div>

        {/* Transport Controls Row */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="cutscene-prev-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                handlePrev();
              }}
              className="px-3 py-1.5 bg-[#101522] hover:bg-[#1a2234] border border-[#2d3748] text-xs font-medium tracking-[0.12em] uppercase text-[#cbd5e1] hover:text-[#f8fafc] transition-colors cursor-pointer"
            >
              Prev
            </button>

            <button
              type="button"
              data-testid="cutscene-playpause-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                if (finished) {
                  handleReplay();
                } else {
                  setPaused((p) => !p);
                }
              }}
              className="px-4 py-1.5 bg-[#12222d] hover:bg-[#193242] border border-[#38e8f2] text-xs font-semibold tracking-[0.14em] uppercase text-[#f8fafc] transition-colors cursor-pointer min-w-[92px]"
            >
              {finished ? 'Replay' : paused ? 'Play' : 'Pause'}
            </button>

            <button
              type="button"
              data-testid="cutscene-next-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                handleNext();
              }}
              className="px-3 py-1.5 bg-[#101522] hover:bg-[#1a2234] border border-[#2d3748] hover:border-[#38e8f2]/70 text-xs font-medium tracking-[0.12em] uppercase text-[#cbd5e1] hover:text-[#f8fafc] transition-colors cursor-pointer"
            >
              {sceneIndex + 1 < scenes.length ? 'Next Scene' : finishLabel}
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-3 text-[11px] font-mono-num text-[#64748b] tracking-wide">
            <span>SPACE Play/Pause</span>
            <span>·</span>
            <span>← / → Scene</span>
            <span>·</span>
            <span>ESC Close</span>
          </div>

          {finished && (
            <button
              type="button"
              data-testid="cutscene-finish-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                handleNext();
              }}
              className="px-5 py-1.5 bg-[#163140] hover:bg-[#1e4357] border border-[#38e8f2] text-xs font-semibold tracking-[0.16em] uppercase text-[#f8fafc] transition-colors cursor-pointer"
            >
              {finishLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
