/**
 * Layered, spatialized Web Audio API sound engine for SHADOWSTEP.
 *
 * Asset provenance (all 43 .ogg files in /public/audio/ are CC0-1.0, see /public/audio/ATTRIBUTION.md):
 * - Kenney RPG Audio Pack (CC0-1.0): blade slices/draws/chop, cloth rustles, grit footsteps, chapel creaks, UI metal clicks
 * - Kenney Impact Sounds Pack (CC0-1.0): concrete/stone footsteps, light/heavy metal & plate impacts, heavy punch, crystal impacts, stone shatter, heavy chapel bells
 *
 * Clearly labeled procedural Web Audio layers:
 * - Continuous Chapel Ambience: low-passed cathedral abyssal sub-drone + softly modulated gothic wind through arches
 * - Supernatural / Arcane Sweetening: restrained pitch-swept harmonics layered underneath CC0 impacts for Shadow Blink,
 *   Spectral Mark, Arcane Bolt, Void Nova, Phase Veil, Form Shift, and Enemy Telegraphs
 * - Safe decode fallback: filtered transient fallbacks if a sample is still decoding on first frame
 */

import type { EnemyArchetype } from './types';

export interface AudioVec3 {
  x: number;
  y: number;
  z: number;
}

export interface AudioVolumeSettings {
  master: number;
  sfx: number;
  ambience: number;
  muted: boolean;
}

export type FootstepCadence = 'walk' | 'run' | 'sprint';

const AUDIO_FILES = {
  footstep_stone_0: '/audio/footstep_stone_0.ogg',
  footstep_stone_1: '/audio/footstep_stone_1.ogg',
  footstep_stone_2: '/audio/footstep_stone_2.ogg',
  footstep_stone_3: '/audio/footstep_stone_3.ogg',
  footstep_stone_4: '/audio/footstep_stone_4.ogg',
  footstep_grit_0: '/audio/footstep_grit_0.ogg',
  footstep_grit_1: '/audio/footstep_grit_1.ogg',
  footstep_grit_2: '/audio/footstep_grit_2.ogg',
  cloth_0: '/audio/cloth_0.ogg',
  cloth_1: '/audio/cloth_1.ogg',
  cloth_2: '/audio/cloth_2.ogg',
  cloth_3: '/audio/cloth_3.ogg',
  blade_slice_0: '/audio/blade_slice_0.ogg',
  blade_slice_1: '/audio/blade_slice_1.ogg',
  blade_draw_0: '/audio/blade_draw_0.ogg',
  blade_draw_1: '/audio/blade_draw_1.ogg',
  blade_draw_2: '/audio/blade_draw_2.ogg',
  blade_chop: '/audio/blade_chop.ogg',
  impact_metal_light_0: '/audio/impact_metal_light_0.ogg',
  impact_metal_light_1: '/audio/impact_metal_light_1.ogg',
  impact_metal_light_2: '/audio/impact_metal_light_2.ogg',
  impact_metal_heavy_0: '/audio/impact_metal_heavy_0.ogg',
  impact_metal_heavy_1: '/audio/impact_metal_heavy_1.ogg',
  impact_plate_med_0: '/audio/impact_plate_med_0.ogg',
  impact_plate_med_1: '/audio/impact_plate_med_1.ogg',
  impact_plate_heavy_0: '/audio/impact_plate_heavy_0.ogg',
  impact_plate_heavy_1: '/audio/impact_plate_heavy_1.ogg',
  impact_punch_heavy_0: '/audio/impact_punch_heavy_0.ogg',
  impact_punch_heavy_1: '/audio/impact_punch_heavy_1.ogg',
  impact_crystal_light_0: '/audio/impact_crystal_light_0.ogg',
  impact_crystal_light_1: '/audio/impact_crystal_light_1.ogg',
  impact_crystal_med_0: '/audio/impact_crystal_med_0.ogg',
  impact_crystal_heavy_0: '/audio/impact_crystal_heavy_0.ogg',
  impact_crystal_heavy_1: '/audio/impact_crystal_heavy_1.ogg',
  stone_shatter_0: '/audio/stone_shatter_0.ogg',
  stone_shatter_1: '/audio/stone_shatter_1.ogg',
  chapel_bell_0: '/audio/chapel_bell_0.ogg',
  chapel_bell_1: '/audio/chapel_bell_1.ogg',
  chapel_bell_2: '/audio/chapel_bell_2.ogg',
  chapel_creak_0: '/audio/chapel_creak_0.ogg',
  chapel_creak_1: '/audio/chapel_creak_1.ogg',
  ui_click: '/audio/ui_click.ogg',
  ui_confirm: '/audio/ui_confirm.ogg',
} as const;

type SampleId = keyof typeof AUDIO_FILES;

const STONE_STEPS: readonly SampleId[] = [
  'footstep_stone_0',
  'footstep_stone_1',
  'footstep_stone_2',
  'footstep_stone_3',
  'footstep_stone_4',
];
const GRIT_STEPS: readonly SampleId[] = ['footstep_grit_0', 'footstep_grit_1', 'footstep_grit_2'];
const CLOTHS: readonly SampleId[] = ['cloth_0', 'cloth_1', 'cloth_2', 'cloth_3'];
const BLADE_SLICES: readonly SampleId[] = ['blade_slice_0', 'blade_slice_1'];
const BLADE_DRAWS: readonly SampleId[] = ['blade_draw_0', 'blade_draw_1', 'blade_draw_2'];
const METAL_LIGHT: readonly SampleId[] = [
  'impact_metal_light_0',
  'impact_metal_light_1',
  'impact_metal_light_2',
];
const METAL_HEAVY: readonly SampleId[] = ['impact_metal_heavy_0', 'impact_metal_heavy_1'];
const PLATE_MED: readonly SampleId[] = ['impact_plate_med_0', 'impact_plate_med_1'];
const PLATE_HEAVY: readonly SampleId[] = ['impact_plate_heavy_0', 'impact_plate_heavy_1'];
const PUNCH_HEAVY: readonly SampleId[] = ['impact_punch_heavy_0', 'impact_punch_heavy_1'];
const CRYSTAL_LIGHT: readonly SampleId[] = ['impact_crystal_light_0', 'impact_crystal_light_1'];
const CRYSTAL_HEAVY: readonly SampleId[] = ['impact_crystal_heavy_0', 'impact_crystal_heavy_1'];
const STONE_SHATTER: readonly SampleId[] = ['stone_shatter_0', 'stone_shatter_1'];
const CHAPEL_BELLS: readonly SampleId[] = ['chapel_bell_0', 'chapel_bell_1', 'chapel_bell_2'];
const CHAPEL_CREAKS: readonly SampleId[] = ['chapel_creak_0', 'chapel_creak_1'];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export class ShadowAudio {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private buffers = new Map<SampleId, AudioBuffer>();
  private loadingStarted = false;
  private ambienceStarted = false;

  // Independent bus volumes
  private masterVolume = 0.85;
  private sfxVolume = 0.9;
  private ambienceVolume = 0.65;
  private muted = false;
  private paused = false;

  // Anti-spam cooldown tracking & ambient scheduler
  private lastPlayedMs = new Map<string, number>();
  private lastPickIdx = new Map<string, number>();
  private activeVoices = 0;
  private readonly maxVoices = 26;
  private nextAmbientEventTimer = 6.5;
  private windFilterNode: BiquadFilterNode | null = null;
  private windElapsed = 0;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();

      // Master bus limiter/compressor prevents clipping during overlapping AoE / multi-enemy impacts
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -12;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.16;
      this.compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
      this.masterGain.connect(this.compressor);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = 0.0;
      this.ambienceGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2.4);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.loadingStarted) {
      this.loadingStarted = true;
      void this.preloadAllSamples();
    }
    if (!this.ambienceStarted && this.ctx && this.ambienceGain) {
      this.startAmbience();
    }
  }

  private async preloadAllSamples(): Promise<void> {
    if (!this.ctx) return;
    const entries = Object.entries(AUDIO_FILES) as Array<[SampleId, string]>;
    await Promise.all(
      entries.map(async ([id, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          if (!this.ctx) return;
          const decoded = await this.ctx.decodeAudioData(arr);
          this.buffers.set(id, decoded);
        } catch {
          // Graceful fallback layers remain available if decode fails in constrained environments
        }
      })
    );
  }

  // === VOLUME & MIXER CONTROLS ===

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncBusGains(0.035);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = clamp01(vol);
    this.syncBusGains(0.03);
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = clamp01(vol);
    this.syncBusGains(0.03);
  }

  public setAmbienceVolume(vol: number): void {
    this.ambienceVolume = clamp01(vol);
    this.syncBusGains(0.05);
  }

  public getVolumes(): AudioVolumeSettings {
    return {
      master: this.masterVolume,
      sfx: this.sfxVolume,
      ambience: this.ambienceVolume,
      muted: this.muted,
    };
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.syncBusGains(0.12);
  }

  private syncBusGains(timeConstant: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, timeConstant);
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, timeConstant);
    }
    if (this.ambienceGain) {
      const targetAmb = this.paused ? this.ambienceVolume * 0.18 : this.ambienceVolume * 0.42;
      this.ambienceGain.gain.setTargetAtTime(targetAmb, now, timeConstant);
    }
  }

  // === 3D SPATIAL LISTENER SYNC ===

  public updateListener(pos: AudioVec3, forward: AudioVec3, up: AudioVec3): void {
    if (!this.ctx) return;
    const listener = this.ctx.listener;
    const now = this.ctx.currentTime;
    if (listener.positionX) {
      listener.positionX.setTargetAtTime(pos.x, now, 0.02);
      listener.positionY.setTargetAtTime(pos.y, now, 0.02);
      listener.positionZ.setTargetAtTime(pos.z, now, 0.02);
      listener.forwardX.setTargetAtTime(forward.x, now, 0.02);
      listener.forwardY.setTargetAtTime(forward.y, now, 0.02);
      listener.forwardZ.setTargetAtTime(forward.z, now, 0.02);
      listener.upX.setTargetAtTime(up.x, now, 0.02);
      listener.upY.setTargetAtTime(up.y, now, 0.02);
      listener.upZ.setTargetAtTime(up.z, now, 0.02);
    } else if (typeof listener.setPosition === 'function') {
      listener.setPosition(pos.x, pos.y, pos.z);
      listener.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  // === CONTINUOUS CHAPEL ATMOSPHERE & PERIODIC RESONANCE ===

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Soft pink-ish filtered noise for natural hollow gothic wind
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 1.9));
    }
    return buffer;
  }

  /**
   * Procedural continuous atmospheric bed (labeled in public/audio/ATTRIBUTION.md):
   * - Subtle cathedral abyssal sub-drone (F#1 / C#2)
   * - Hollow wind sweeping through the broken arches
   */
  private startAmbience(): void {
    if (!this.ctx || !this.ambienceGain || !this.noiseBuffer) return;
    this.ambienceStarted = true;

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 46.25; // F#1

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 69.3; // C#2 fifth

    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 148;

    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.22;

    osc1.connect(droneFilter);
    osc2.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(this.ambienceGain);
    osc1.start();
    osc2.start();

    // Soft gothic wind bed
    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 260;
    windFilter.Q.value = 2.4;
    this.windFilterNode = windFilter;

    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.24;

    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.ambienceGain);
    wind.start();

    this.syncBusGains(0.9);
  }

  /**
   * Modulates ambient wind breathing and schedules subtle distant CC0 chapel bells / stone creaks
   * positioned around the ruined sanctuary perimeter.
   */
  public updateAmbience(dt: number, anchorPos?: AudioVec3): void {
    if (!this.ctx || !this.ambienceGain || this.muted || this.paused) return;
    this.windElapsed += dt;

    if (this.windFilterNode) {
      const targetFreq = 230 + Math.sin(this.windElapsed * 0.23) * 70 + Math.sin(this.windElapsed * 0.61) * 28;
      this.windFilterNode.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.25);
    }

    this.nextAmbientEventTimer -= dt;
    if (this.nextAmbientEventTimer <= 0) {
      this.nextAmbientEventTimer = 10 + Math.random() * 9;
      const angle = Math.random() * Math.PI * 2;
      const dist = 14 + Math.random() * 14;
      const pos: AudioVec3 = {
        x: (anchorPos?.x ?? 0) + Math.cos(angle) * dist,
        y: (anchorPos?.y ?? 2) + 4 + Math.random() * 5,
        z: (anchorPos?.z ?? 0) + Math.sin(angle) * dist,
      };
      if (Math.random() < 0.55) {
        // Distant solemn cathedral bell resonance (CC0 sample pitched down + low-passed)
        this.playSample(this.pickRandom('amb_bell', CHAPEL_BELLS), {
          gain: 0.14,
          rate: this.jitter(0.56, 0.08),
          bus: 'ambience',
          pos,
          lowpassHz: 920,
        });
      } else {
        // Ancient limestone & timber groan across the abyss
        this.playSample(this.pickRandom('amb_creak', CHAPEL_CREAKS), {
          gain: 0.13,
          rate: this.jitter(0.76, 0.12),
          bus: 'ambience',
          pos,
          lowpassHz: 1100,
        });
      }
    }
  }

  // === CORE SAMPLE & SYNTH LAYER HELPERS ===

  private canTrigger(key: string, minIntervalMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayedMs.get(key) ?? 0;
    if (now - prev < minIntervalMs) return false;
    this.lastPlayedMs.set(key, now);
    return true;
  }

  private jitter(base: number, pct = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  private pickRandom(groupKey: string, list: readonly SampleId[]): SampleId {
    if (list.length === 1) return list[0];
    const prevIdx = this.lastPickIdx.get(groupKey) ?? -1;
    let idx = Math.floor(Math.random() * list.length);
    if (idx === prevIdx) {
      idx = (idx + 1) % list.length;
    }
    this.lastPickIdx.set(groupKey, idx);
    return list[idx];
  }

  private createDestination(bus: 'sfx' | 'ambience', pos?: AudioVec3): AudioNode | null {
    if (!this.ctx) return null;
    const busNode = bus === 'ambience' ? this.ambienceGain : this.sfxGain;
    if (!busNode) return null;
    if (!pos) return busNode;

    const panner = this.ctx.createPanner();
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = 3.5;
    panner.maxDistance = 46;
    panner.rolloffFactor = 1.2;
    panner.positionX.value = pos.x;
    panner.positionY.value = pos.y;
    panner.positionZ.value = pos.z;
    panner.connect(busNode);
    return panner;
  }

  private playSample(
    id: SampleId,
    opts: {
      gain?: number;
      rate?: number;
      delay?: number;
      bus?: 'sfx' | 'ambience';
      pos?: AudioVec3;
      lowpassHz?: number;
      highpassHz?: number;
    } = {}
  ): boolean {
    if (!this.ctx || this.muted || this.activeVoices >= this.maxVoices) return false;
    const buffer = this.buffers.get(id);
    if (!buffer) return false;

    const dest = this.createDestination(opts.bus ?? 'sfx', opts.pos);
    if (!dest) return false;

    const now = this.ctx.currentTime + (opts.delay ?? 0);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = Math.max(0.25, Math.min(2.6, opts.rate ?? 1.0));

    const g = this.ctx.createGain();
    g.gain.value = opts.gain ?? 0.5;

    let head: AudioNode = src;
    if (opts.highpassHz) {
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = opts.highpassHz;
      head.connect(hp);
      head = hp;
    }
    if (opts.lowpassHz) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = opts.lowpassHz;
      head.connect(lp);
      head = lp;
    }

    head.connect(g);
    g.connect(dest);

    this.activeVoices += 1;
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
    src.start(now);
    return true;
  }

  /**
   * Procedural sub/harmonic sweetening helper (layered gently beneath CC0 samples).
   */
  private playToneLayer(opts: {
    type: OscillatorType;
    startFreq: number;
    endFreq: number;
    duration: number;
    gain: number;
    delay?: number;
    lowpassHz?: number;
    pos?: AudioVec3;
  }): void {
    if (!this.ctx || this.muted || this.activeVoices >= this.maxVoices) return;
    const dest = this.createDestination('sfx', opts.pos);
    if (!dest) return;

    const now = this.ctx.currentTime + (opts.delay ?? 0);
    const osc = this.ctx.createOscillator();
    osc.type = opts.type;
    osc.frequency.setValueAtTime(Math.max(20, opts.startFreq), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + opts.duration);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(opts.gain, now + Math.min(0.015, opts.duration * 0.25));
    g.gain.exponentialRampToValueAtTime(0.001, now + opts.duration);

    if (opts.lowpassHz) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = opts.lowpassHz;
      osc.connect(lp);
      lp.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(dest);

    this.activeVoices += 1;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
    osc.start(now);
    osc.stop(now + opts.duration + 0.02);
  }

  private playFilteredNoiseLayer(opts: {
    startFreq: number;
    endFreq: number;
    q: number;
    duration: number;
    gain: number;
    delay?: number;
    pos?: AudioVec3;
  }): void {
    if (!this.ctx || !this.noiseBuffer || this.muted || this.activeVoices >= this.maxVoices) return;
    const dest = this.createDestination('sfx', opts.pos);
    if (!dest) return;

    const now = this.ctx.currentTime + (opts.delay ?? 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(opts.startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.endFreq), now + opts.duration);
    filter.Q.value = opts.q;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(opts.gain, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.001, now + opts.duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);

    this.activeVoices += 1;
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
    src.start(now, Math.random() * 1.1, opts.duration + 0.03);
  }

  // === 1 & 2. STONE FOOTSTEPS (WALK / RUN / SPRINT) & JUMP / LAND ===

  public playFootstep(cadence: FootstepCadence = 'run', foot: 'left' | 'right' = 'left'): void {
    if (!this.ctx || this.muted) return;
    const minGap = cadence === 'sprint' ? 140 : cadence === 'run' ? 180 : 240;
    if (!this.canTrigger('footstep', minGap)) return;

    const footPitchBias = foot === 'left' ? 0.97 : 1.03;
    const stoneGain = cadence === 'sprint' ? 0.34 : cadence === 'run' ? 0.25 : 0.16;
    const stoneRate =
      (cadence === 'sprint' ? 1.16 : cadence === 'run' ? 1.03 : 0.92) * footPitchBias;

    const playedStone = this.playSample(this.pickRandom('stone_step', STONE_STEPS), {
      gain: this.jitter(stoneGain, 0.1),
      rate: this.jitter(stoneRate, 0.06),
      highpassHz: 110,
      lowpassHz: cadence === 'sprint' ? 4200 : 3200,
    });

    // Subtle limestone dust/grit texture layered under boot contact
    this.playSample(this.pickRandom('grit_step', GRIT_STEPS), {
      gain: cadence === 'sprint' ? 0.13 : 0.08,
      rate: this.jitter(stoneRate * 1.05, 0.08),
      highpassHz: 600,
    });

    // Subtle stone heel weight
    this.playToneLayer({
      type: 'sine',
      startFreq: this.jitter(cadence === 'sprint' ? 105 : 88, 0.08),
      endFreq: 42,
      duration: 0.055,
      gain: cadence === 'sprint' ? 0.08 : 0.045,
    });

    if (!playedStone) {
      this.playFilteredNoiseLayer({
        startFreq: cadence === 'sprint' ? 980 : 720,
        endFreq: 380,
        q: 1.6,
        duration: 0.065,
        gain: 0.1,
      });
    }
  }

  public playJump(): void {
    if (!this.ctx || this.muted || !this.canTrigger('jump', 120)) return;
    this.playSample(this.pickRandom('cloth', CLOTHS), {
      gain: 0.24,
      rate: this.jitter(1.18, 0.08),
      highpassHz: 240,
    });
    this.playSample(this.pickRandom('stone_step', STONE_STEPS), {
      gain: 0.18,
      rate: this.jitter(1.22, 0.07),
      highpassHz: 280,
    });
  }

  public playLand(intensity = 1.0): void {
    if (!this.ctx || this.muted || !this.canTrigger('land', 120)) return;
    const clamped = Math.max(0.5, Math.min(1.4, intensity));
    this.playSample(this.pickRandom('stone_step', STONE_STEPS), {
      gain: 0.36 * clamped,
      rate: this.jitter(0.84, 0.06),
      lowpassHz: 2600,
    });
    this.playSample(this.pickRandom('cloth', CLOTHS), {
      gain: 0.22 * clamped,
      rate: this.jitter(0.92, 0.08),
    });
    this.playToneLayer({
      type: 'triangle',
      startFreq: 118,
      endFreq: 36,
      duration: 0.12,
      gain: 0.2 * clamped,
    });
  }

  // === 3. DASH / ROLL MOVEMENT ===

  public playDash(isMage = false): void {
    if (!this.ctx || this.muted || !this.canTrigger('dash', 90)) return;
    this.playSample(this.pickRandom('cloth', CLOTHS), {
      gain: 0.38,
      rate: this.jitter(isMage ? 1.08 : 1.28, 0.08),
    });
    this.playFilteredNoiseLayer({
      startFreq: isMage ? 1350 : 1750,
      endFreq: 320,
      q: 1.5,
      duration: 0.18,
      gain: 0.2,
    });
    // Subtle spectral breeze accent
    this.playToneLayer({
      type: 'sine',
      startFreq: isMage ? 420 : 540,
      endFreq: isMage ? 210 : 250,
      duration: 0.14,
      gain: 0.06,
    });
  }

  // === 4. ASSASSIN DAGGER SWINGS (CLEAN AIR WHOOSH — DISTINCT FROM HITS) ===

  public playDaggerSwing(step: 1 | 2 | 3, isDashStrike = false): void {
    if (!this.ctx || this.muted || !this.canTrigger('swing', 40)) return;

    if (isDashStrike) {
      // Crisp supersonic piercing thrust whistle
      this.playSample('blade_slice_1', {
        gain: 0.42,
        rate: this.jitter(1.58, 0.05),
        highpassHz: 480,
      });
      this.playToneLayer({
        type: 'sine',
        startFreq: 1180,
        endFreq: 420,
        duration: 0.14,
        gain: 0.14,
      });
      this.playFilteredNoiseLayer({
        startFreq: 3100,
        endFreq: 720,
        q: 2.8,
        duration: 0.16,
        gain: 0.2,
      });
      return;
    }

    const sliceId = step === 2 ? 'blade_slice_1' : 'blade_slice_0';
    const rate = step === 1 ? 1.18 : step === 2 ? 1.38 : 0.84;
    const gain = step === 3 ? 0.48 : 0.35;

    const played = this.playSample(sliceId, {
      gain: this.jitter(gain, 0.06),
      rate: this.jitter(rate, 0.05),
      highpassHz: step === 3 ? 180 : 360,
    });

    if (step === 2) {
      // Spinning vortex whoosh harmonic
      this.playToneLayer({
        type: 'triangle',
        startFreq: 520,
        endFreq: 860,
        duration: 0.14,
        gain: 0.11,
      });
    } else if (step === 3) {
      // Heavy X-Scissor execution bass-drop + twin steel ring
      this.playSample(this.pickRandom('blade_draw', BLADE_DRAWS), {
        gain: 0.28,
        rate: this.jitter(0.88, 0.06),
        delay: 0.02,
      });
      this.playToneLayer({
        type: 'triangle',
        startFreq: 195,
        endFreq: 44,
        duration: 0.22,
        gain: 0.24,
      });
      this.playFilteredNoiseLayer({
        startFreq: 2600,
        endFreq: 380,
        q: 2.0,
        duration: 0.23,
        gain: 0.2,
      });
    } else if (!played) {
      this.playFilteredNoiseLayer({
        startFreq: 1850,
        endFreq: 560,
        q: 2.4,
        duration: 0.13,
        gain: 0.17,
      });
    }
  }

  // === 5. DAGGER HITS (CONTACT-SYNCHRONIZED SHARP IMPACT + SUBTLE WEIGHT) ===

  public playDaggerHit(step: 1 | 2 | 3, pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('dagger_hit', 35)) return;
    const heavy = step === 3;

    // Sharp forged-steel contact transient
    this.playSample(
      heavy ? this.pickRandom('m_heavy', METAL_HEAVY) : this.pickRandom('m_light', METAL_LIGHT),
      {
        gain: heavy ? 0.46 : 0.34,
        rate: this.jitter(step === 2 ? 1.14 : step === 1 ? 1.04 : 0.94, 0.07),
        pos,
        highpassHz: 260,
      }
    );

    // Armored stone/iron plate body
    this.playSample(
      heavy ? this.pickRandom('p_heavy', PLATE_HEAVY) : this.pickRandom('p_med', PLATE_MED),
      {
        gain: heavy ? 0.4 : 0.24,
        rate: this.jitter(heavy ? 0.92 : 1.08, 0.07),
        pos,
      }
    );

    if (heavy) {
      this.playSample('blade_chop', {
        gain: 0.36,
        rate: this.jitter(0.95, 0.06),
        pos,
      });
    }

    // Subtle low-frequency impact weight (tight & punchy, never muddy)
    this.playToneLayer({
      type: 'triangle',
      startFreq: heavy ? 175 : 145,
      endFreq: heavy ? 36 : 48,
      duration: heavy ? 0.18 : 0.1,
      gain: heavy ? 0.32 : 0.16,
      pos,
    });
  }

  // === 5B. GRAVEBREAKER HEAVY GREATSWORD SWINGS, IMPACTS & RUPTURE ===

  public playGreatswordSwing(step: 1 | 2 | 3, isDashStrike = false): void {
    if (!this.ctx || this.muted || !this.canTrigger('gb_swing', 70)) return;
    const isExecution = step === 3;
    const rate = isDashStrike ? 0.72 : step === 1 ? 0.64 : step === 2 ? 0.6 : 0.52;
    const gain = isExecution ? 0.56 : 0.44;

    this.playSample(step === 2 ? 'blade_slice_1' : 'blade_slice_0', {
      gain: this.jitter(gain, 0.05),
      rate: this.jitter(rate, 0.04),
      lowpassHz: isExecution ? 1850 : 2300,
    });

    // Deep air-cleaving whoosh giving the heavy blade tangible weight
    this.playFilteredNoiseLayer({
      startFreq: isExecution ? 1180 : 1420,
      endFreq: 210,
      q: 1.7,
      duration: isExecution ? 0.34 : 0.25,
      gain: isExecution ? 0.28 : 0.2,
    });

    this.playToneLayer({
      type: 'triangle',
      startFreq: isExecution ? 148 : 126,
      endFreq: 42,
      duration: isExecution ? 0.26 : 0.18,
      gain: isExecution ? 0.2 : 0.13,
    });
  }

  public playGreatswordHit(step: 1 | 2 | 3, pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('gb_hit', 45)) return;
    const isExecution = step === 3;

    this.playSample(this.pickRandom('m_heavy', METAL_HEAVY), {
      gain: isExecution ? 0.58 : 0.46,
      rate: this.jitter(isExecution ? 0.76 : 0.86, 0.05),
      pos,
      lowpassHz: 3200,
    });
    this.playSample(this.pickRandom('p_heavy', PLATE_HEAVY), {
      gain: isExecution ? 0.54 : 0.38,
      rate: this.jitter(isExecution ? 0.72 : 0.84, 0.05),
      pos,
    });
    this.playSample('blade_chop', {
      gain: isExecution ? 0.48 : 0.34,
      rate: this.jitter(isExecution ? 0.74 : 0.86, 0.05),
      pos,
    });

    // Heavy low-end crunch & resonance
    this.playToneLayer({
      type: 'triangle',
      startFreq: isExecution ? 132 : 118,
      endFreq: isExecution ? 26 : 34,
      duration: isExecution ? 0.28 : 0.19,
      gain: isExecution ? 0.44 : 0.3,
      pos,
    });
  }

  public playRuptureChargeStart(): void {
    if (!this.ctx || this.muted || !this.canTrigger('rupture_charge', 140)) return;
    this.playSample(this.pickRandom('blade_draw', BLADE_DRAWS), {
      gain: 0.28,
      rate: this.jitter(0.68, 0.04),
      lowpassHz: 2100,
    });
    // Rising resonant spectral hum
    this.playToneLayer({
      type: 'sine',
      startFreq: 96,
      endFreq: 245,
      duration: 0.48,
      gain: 0.14,
    });
    this.playToneLayer({
      type: 'triangle',
      startFreq: 192,
      endFreq: 390,
      duration: 0.44,
      gain: 0.07,
    });
  }

  public playRuptureRelease(chargeRatio: number, pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('rupture_release', 100)) return;
    const c = Math.max(0, Math.min(1, chargeRatio));

    this.playSample(this.pickRandom('p_heavy', PLATE_HEAVY), {
      gain: 0.52 + c * 0.16,
      rate: this.jitter(0.64 - c * 0.08, 0.04),
      pos,
    });
    this.playSample(this.pickRandom('m_heavy', METAL_HEAVY), {
      gain: 0.46 + c * 0.14,
      rate: this.jitter(0.72, 0.04),
      pos,
    });
    // Directional ground-fracture sub-bass + anomaly tear sweep
    this.playToneLayer({
      type: 'triangle',
      startFreq: 145 + c * 45,
      endFreq: 24,
      duration: 0.34 + c * 0.14,
      gain: 0.42 + c * 0.14,
      pos,
    });
    this.playFilteredNoiseLayer({
      startFreq: 1800 + c * 900,
      endFreq: 190,
      q: 1.9,
      duration: 0.36 + c * 0.14,
      gain: 0.28 + c * 0.12,
      pos,
    });
    this.playToneLayer({
      type: 'sine',
      startFreq: 480 + c * 180,
      endFreq: 140,
      duration: 0.28 + c * 0.1,
      gain: 0.12 + c * 0.06,
      pos,
    });
  }

  // === 6. SPECTRAL DAGGER THROW & MARK CONFIRMATION ===

  public playSpectralThrow(): void {
    if (!this.ctx || this.muted || !this.canTrigger('throw', 60)) return;
    this.playSample(this.pickRandom('blade_draw', BLADE_DRAWS), {
      gain: 0.36,
      rate: this.jitter(1.24, 0.06),
      highpassHz: 420,
    });
    this.playSample(this.pickRandom('blade_slice', BLADE_SLICES), {
      gain: 0.24,
      rate: this.jitter(1.42, 0.06),
    });
    // Spectral cyan projectile zip sweetening
    this.playToneLayer({
      type: 'sine',
      startFreq: 1120,
      endFreq: 420,
      duration: 0.13,
      gain: 0.09,
    });
  }

  public playMarkApplied(pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('mark', 50)) return;
    // Crystalline impact snap at target
    this.playSample('impact_crystal_med_0', {
      gain: 0.38,
      rate: this.jitter(1.18, 0.06),
      pos,
    });
    // Crisp cyan fifth chime confirming Spectral Mark lock
    this.playToneLayer({
      type: 'sine',
      startFreq: 880,
      endFreq: 886,
      duration: 0.26,
      gain: 0.12,
      pos,
    });
    this.playToneLayer({
      type: 'sine',
      startFreq: 1318.5,
      endFreq: 1326,
      duration: 0.32,
      gain: 0.11,
      delay: 0.035,
      pos,
    });
  }

  // === 7. SHADOW BLINK TWO-STAGE DEPARTURE & ARRIVAL ===

  public playShadowBlinkDeparture(pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('blink_dep', 80)) return;
    this.playSample(this.pickRandom('cloth', CLOTHS), {
      gain: 0.36,
      rate: 1.48,
      pos,
    });
    this.playSample(this.pickRandom('crystal_l', CRYSTAL_LIGHT), {
      gain: 0.28,
      rate: 1.35,
      pos,
    });
    // Vacuum fold inward
    this.playToneLayer({
      type: 'sine',
      startFreq: 290,
      endFreq: 68,
      duration: 0.12,
      gain: 0.24,
      pos,
    });
    this.playFilteredNoiseLayer({
      startFreq: 680,
      endFreq: 2600,
      q: 2.0,
      duration: 0.09,
      gain: 0.18,
      pos,
    });
  }

  public playShadowBlinkArrival(pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('blink_arr', 80)) return;
    // Explosive crystalline & steel arrival slash
    this.playSample(this.pickRandom('c_heavy', CRYSTAL_HEAVY), {
      gain: 0.42,
      rate: this.jitter(1.06, 0.06),
      pos,
    });
    this.playSample(this.pickRandom('m_heavy', METAL_HEAVY), {
      gain: 0.42,
      rate: this.jitter(1.04, 0.06),
      pos,
    });
    this.playSample('blade_chop', {
      gain: 0.34,
      rate: 1.05,
      pos,
    });
    // Deep arrival sub shock + spectral shimmer rise
    this.playToneLayer({
      type: 'sine',
      startFreq: 210,
      endFreq: 36,
      duration: 0.24,
      gain: 0.34,
      pos,
    });
    this.playToneLayer({
      type: 'triangle',
      startFreq: 660,
      endFreq: 1480,
      duration: 0.16,
      gain: 0.11,
      pos,
    });
  }

  public playBlinkRefresh(): void {
    if (!this.ctx || this.muted || !this.canTrigger('blink_ref', 120)) return;
    this.playSample(this.pickRandom('crystal_l', CRYSTAL_LIGHT), {
      gain: 0.3,
      rate: 1.25,
    });
    [587.33, 880, 1174.66].forEach((freq, idx) => {
      this.playToneLayer({
        type: 'sine',
        startFreq: freq,
        endFreq: freq * 1.01,
        duration: 0.32,
        gain: 0.11,
        delay: idx * 0.045,
      });
    });
  }

  // === 8. BATTLEMAGE SPELL AUDIO (CHARGE, RELEASE, IMPACT, VEIL) ===

  public playMageBoltCast(): void {
    if (!this.ctx || this.muted || !this.canTrigger('mage_bolt', 55)) return;
    this.playSample(this.pickRandom('crystal_l', CRYSTAL_LIGHT), {
      gain: 0.24,
      rate: this.jitter(1.18, 0.08),
      highpassHz: 480,
    });
    this.playSample(this.pickRandom('cloth', CLOTHS), {
      gain: 0.16,
      rate: this.jitter(1.3, 0.08),
    });
    this.playToneLayer({
      type: 'sine',
      startFreq: this.jitter(760, 0.07),
      endFreq: 280,
      duration: 0.14,
      gain: 0.15,
    });
    this.playToneLayer({
      type: 'triangle',
      startFreq: this.jitter(1140, 0.06),
      endFreq: 520,
      duration: 0.11,
      gain: 0.06,
    });
  }

  public playMageBoltImpact(pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('mage_bolt_hit', 40)) return;
    this.playSample('impact_crystal_med_0', {
      gain: 0.36,
      rate: this.jitter(0.96, 0.08),
      pos,
    });
    this.playSample(this.pickRandom('p_med', PLATE_MED), {
      gain: 0.22,
      rate: this.jitter(1.12, 0.08),
      pos,
    });
    this.playToneLayer({
      type: 'triangle',
      startFreq: 310,
      endFreq: 95,
      duration: 0.13,
      gain: 0.16,
      pos,
    });
  }

  public playMageNovaDetonate(pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('mage_nova', 120)) return;
    // Brief resonant charge swell leading straight into crystalline/stone detonation
    this.playSample(this.pickRandom('c_heavy', CRYSTAL_HEAVY), {
      gain: 0.48,
      rate: 0.84,
      pos,
    });
    this.playSample(this.pickRandom('shatter', STONE_SHATTER), {
      gain: 0.34,
      rate: 0.88,
      pos,
    });
    this.playToneLayer({
      type: 'sawtooth',
      startFreq: 220,
      endFreq: 34,
      duration: 0.42,
      gain: 0.28,
      lowpassHz: 960,
      pos,
    });
    this.playToneLayer({
      type: 'sine',
      startFreq: 520,
      endFreq: 180,
      duration: 0.34,
      gain: 0.14,
      pos,
    });
  }

  public playMageVeilCast(): void {
    if (!this.ctx || this.muted || !this.canTrigger('mage_veil', 120)) return;
    this.playSample(this.pickRandom('cloth', CLOTHS), {
      gain: 0.34,
      rate: 0.92,
    });
    this.playSample(this.pickRandom('crystal_l', CRYSTAL_LIGHT), {
      gain: 0.28,
      rate: 0.88,
    });
    // Protective arcane harmonic shimmer
    this.playToneLayer({
      type: 'triangle',
      startFreq: 330,
      endFreq: 495,
      duration: 0.28,
      gain: 0.12,
    });
    this.playToneLayer({
      type: 'sine',
      startFreq: 495,
      endFreq: 660,
      duration: 0.34,
      gain: 0.09,
      delay: 0.04,
    });
  }

  public playFormShift(toMage: boolean): void {
    if (!this.ctx || this.muted || !this.canTrigger('form_shift', 80)) return;
    this.playSample(this.pickRandom('cloth', CLOTHS), {
      gain: 0.32,
      rate: toMage ? 0.95 : 1.18,
    });
    if (toMage) {
      this.playSample(this.pickRandom('crystal_l', CRYSTAL_LIGHT), {
        gain: 0.26,
        rate: 0.96,
      });
    } else {
      this.playSample(this.pickRandom('blade_draw', BLADE_DRAWS), {
        gain: 0.34,
        rate: 1.08,
      });
    }
    this.playToneLayer({
      type: 'triangle',
      startFreq: toMage ? 310 : 560,
      endFreq: toMage ? 620 : 370,
      duration: 0.19,
      gain: 0.13,
    });
  }

  // === 9. ENEMY ATTACKS, TELEGRAPHS, HITS & DEATHS (3D SPATIALIZED) ===

  public playEnemyTelegraph(archetype: EnemyArchetype = 'warden', pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger(`tele_${archetype}`, 120)) return;
    if (archetype === 'warden') {
      this.playSample(this.pickRandom('amb_bell', CHAPEL_BELLS), {
        gain: 0.24,
        rate: this.jitter(0.68, 0.05),
        pos,
        lowpassHz: 1100,
      });
    } else if (archetype === 'lancer') {
      this.playSample(this.pickRandom('blade_draw', BLADE_DRAWS), {
        gain: 0.32,
        rate: this.jitter(0.84, 0.06),
        pos,
      });
    } else {
      this.playSample(this.pickRandom('crystal_l', CRYSTAL_LIGHT), {
        gain: 0.25,
        rate: this.jitter(0.74, 0.06),
        pos,
      });
    }

    this.playToneLayer({
      type: 'sawtooth',
      startFreq: archetype === 'cantor' ? 210 : 145,
      endFreq: archetype === 'cantor' ? 420 : 310,
      duration: 0.42,
      gain: 0.09,
      lowpassHz: 680,
      pos,
    });
  }

  public playEnemyAttack(archetype: EnemyArchetype, pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger(`e_atk_${archetype}`, 80)) return;
    if (archetype === 'warden') {
      // Heavy stone greatsword slam
      this.playSample('blade_chop', { gain: 0.46, rate: 0.78, pos });
      this.playSample(this.pickRandom('shatter', STONE_SHATTER), { gain: 0.34, rate: 0.85, pos });
      this.playToneLayer({
        type: 'triangle',
        startFreq: 135,
        endFreq: 34,
        duration: 0.24,
        gain: 0.28,
        pos,
      });
    } else if (archetype === 'lancer') {
      // High-velocity halberd charge thrust
      this.playSample(this.pickRandom('blade_slice', BLADE_SLICES), { gain: 0.44, rate: 0.86, pos });
      this.playSample(this.pickRandom('m_heavy', METAL_HEAVY), { gain: 0.28, rate: 1.12, pos });
    } else {
      // Cantor abyssal orb release
      this.playSample('impact_crystal_med_0', { gain: 0.3, rate: 0.82, pos });
      this.playToneLayer({
        type: 'sine',
        startFreq: 620,
        endFreq: 210,
        duration: 0.18,
        gain: 0.14,
        pos,
      });
    }
  }

  public playHitImpact(heavy = false, pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('hit_generic', 35)) return;
    this.playSample(
      heavy ? this.pickRandom('p_heavy', PLATE_HEAVY) : this.pickRandom('p_med', PLATE_MED),
      {
        gain: heavy ? 0.44 : 0.3,
        rate: this.jitter(heavy ? 0.9 : 1.05, 0.07),
        pos,
      }
    );
    this.playSample(this.pickRandom('punch', PUNCH_HEAVY), {
      gain: heavy ? 0.34 : 0.22,
      rate: this.jitter(heavy ? 0.88 : 1.05, 0.07),
      pos,
    });
    this.playToneLayer({
      type: 'triangle',
      startFreq: heavy ? 165 : 135,
      endFreq: 38,
      duration: heavy ? 0.18 : 0.11,
      gain: heavy ? 0.26 : 0.15,
      pos,
    });
  }

  public playEnemyDeath(pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('e_death', 80)) return;
    this.playSample(this.pickRandom('shatter', STONE_SHATTER), {
      gain: 0.5,
      rate: this.jitter(0.84, 0.07),
      pos,
    });
    this.playSample(this.pickRandom('p_heavy', PLATE_HEAVY), {
      gain: 0.4,
      rate: this.jitter(0.76, 0.06),
      delay: 0.04,
      pos,
    });
    this.playToneLayer({
      type: 'triangle',
      startFreq: 132,
      endFreq: 28,
      duration: 0.42,
      gain: 0.3,
      pos,
    });
  }

  public playPlayerHurt(): void {
    if (!this.ctx || this.muted || !this.canTrigger('p_hurt', 100)) return;
    this.playSample(this.pickRandom('punch', PUNCH_HEAVY), {
      gain: 0.48,
      rate: this.jitter(0.86, 0.06),
    });
    this.playSample(this.pickRandom('p_heavy', PLATE_HEAVY), {
      gain: 0.34,
      rate: 0.82,
    });
    this.playToneLayer({
      type: 'sawtooth',
      startFreq: 145,
      endFreq: 42,
      duration: 0.24,
      gain: 0.24,
      lowpassHz: 420,
    });
  }

  public playVictoryChime(): void {
    if (!this.ctx || this.muted || !this.canTrigger('victory', 300)) return;
    this.playSample('chapel_bell_0', {
      gain: 0.36,
      rate: 0.78,
      lowpassHz: 2200,
    });
    [293.66, 440.0, 587.33, 739.99].forEach((freq, idx) => {
      this.playToneLayer({
        type: 'triangle',
        startFreq: freq,
        endFreq: freq,
        duration: 1.3,
        gain: 0.1,
        delay: idx * 0.11,
      });
    });
  }

  // === 11. MINIMAL, TASTEFUL UI FEEDBACK ===

  public playUiClick(): void {
    this.unlock();
    if (!this.ctx || this.muted || !this.canTrigger('ui_click', 45)) return;
    const played = this.playSample('ui_click', {
      gain: 0.2,
      rate: this.jitter(1.06, 0.04),
      highpassHz: 320,
      lowpassHz: 3200,
    });
    if (!played) {
      this.playToneLayer({
        type: 'sine',
        startFreq: 520,
        endFreq: 380,
        duration: 0.045,
        gain: 0.06,
      });
    }
  }

  public playUiConfirm(): void {
    this.unlock();
    if (!this.ctx || this.muted || !this.canTrigger('ui_confirm', 65)) return;
    const played = this.playSample('ui_confirm', {
      gain: 0.26,
      rate: 0.96,
      lowpassHz: 2800,
    });
    if (!played) {
      this.playToneLayer({
        type: 'triangle',
        startFreq: 440,
        endFreq: 660,
        duration: 0.12,
        gain: 0.08,
      });
    }
  }

  // === M8.4B VOID REAPERS & RIFT SCYTHE + M8.5B HUB + M9.2 SHIELD AUDIO ===

  public playVoidReaperShot(heatRatio = 0): void {
    if (!this.ctx || this.muted || !this.canTrigger('vr_shot', 55)) return;
    const pitchBoost = 1 + heatRatio * 0.26;
    this.playSample(this.pickRandom('m_light', METAL_LIGHT), {
      gain: 0.26,
      rate: this.jitter(1.45 * pitchBoost, 0.06),
      highpassHz: 520,
    });
    this.playToneLayer({
      type: 'sawtooth',
      startFreq: this.jitter(680 * pitchBoost, 0.05),
      endFreq: 165,
      duration: 0.09,
      gain: 0.14,
      lowpassHz: 1850,
    });
    this.playFilteredNoiseLayer({
      startFreq: 2400,
      endFreq: 520,
      q: 1.8,
      duration: 0.075,
      gain: 0.16,
    });
  }

  public playNullshotCharge(): void {
    if (!this.ctx || this.muted || !this.canTrigger('vr_null_chg', 140)) return;
    this.playToneLayer({
      type: 'sine',
      startFreq: 240,
      endFreq: 960,
      duration: 0.34,
      gain: 0.12,
    });
    this.playToneLayer({
      type: 'triangle',
      startFreq: 480,
      endFreq: 1420,
      duration: 0.3,
      gain: 0.07,
    });
  }

  public playNullshotFire(): void {
    if (!this.ctx || this.muted || !this.canTrigger('vr_null_fire', 110)) return;
    this.playSample(this.pickRandom('c_heavy', CRYSTAL_HEAVY), {
      gain: 0.44,
      rate: 1.12,
    });
    this.playToneLayer({
      type: 'sawtooth',
      startFreq: 1120,
      endFreq: 72,
      duration: 0.28,
      gain: 0.26,
      lowpassHz: 2400,
    });
    this.playFilteredNoiseLayer({
      startFreq: 3200,
      endFreq: 340,
      q: 1.4,
      duration: 0.24,
      gain: 0.24,
    });
  }

  public playOverheatVent(): void {
    if (!this.ctx || this.muted || !this.canTrigger('vr_overheat', 280)) return;
    this.playFilteredNoiseLayer({
      startFreq: 2900,
      endFreq: 480,
      q: 2.2,
      duration: 0.48,
      gain: 0.24,
    });
    this.playToneLayer({
      type: 'sawtooth',
      startFreq: 420,
      endFreq: 140,
      duration: 0.36,
      gain: 0.11,
      lowpassHz: 880,
    });
  }

  public playRiftScytheSwing(step: 1 | 2 | 3): void {
    if (!this.ctx || this.muted || !this.canTrigger('rs_swing', 60)) return;
    this.playSample(this.pickRandom('blade_draw', BLADE_DRAWS), {
      gain: step === 3 ? 0.42 : 0.32,
      rate: this.jitter(step === 1 ? 0.94 : step === 2 ? 0.86 : 0.78, 0.05),
    });
    this.playFilteredNoiseLayer({
      startFreq: step === 3 ? 1900 : 1550,
      endFreq: 280,
      q: 2.0,
      duration: step === 3 ? 0.28 : 0.2,
      gain: 0.2,
    });
    this.playToneLayer({
      type: 'sine',
      startFreq: step === 3 ? 520 : 380,
      endFreq: 140,
      duration: 0.2,
      gain: 0.09,
    });
  }

  public playFractureShatter(pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('rs_shatter', 60)) return;
    this.playSample(this.pickRandom('c_heavy', CRYSTAL_HEAVY), {
      gain: 0.44,
      rate: this.jitter(1.18, 0.07),
      pos,
    });
    this.playToneLayer({
      type: 'triangle',
      startFreq: 920,
      endFreq: 240,
      duration: 0.24,
      gain: 0.18,
      pos,
    });
  }

  public playEventHorizonCast(pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('rs_eh', 160)) return;
    this.playSample(this.pickRandom('c_heavy', CRYSTAL_HEAVY), {
      gain: 0.38,
      rate: 0.72,
      pos,
    });
    this.playToneLayer({
      type: 'sine',
      startFreq: 240,
      endFreq: 54,
      duration: 0.55,
      gain: 0.26,
      pos,
    });
    this.playToneLayer({
      type: 'triangle',
      startFreq: 640,
      endFreq: 310,
      duration: 0.45,
      gain: 0.11,
      pos,
    });
  }

  public playShieldDeflect(pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('shield_deflect', 65)) return;
    this.playSample(this.pickRandom('m_heavy', METAL_HEAVY), {
      gain: 0.42,
      rate: this.jitter(0.76, 0.05),
      pos,
    });
    this.playToneLayer({
      type: 'triangle',
      startFreq: 340,
      endFreq: 180,
      duration: 0.14,
      gain: 0.12,
      pos,
    });
  }

  public playHubStationChime(): void {
    this.unlock();
    if (!this.ctx || this.muted || !this.canTrigger('hub_chime', 100)) return;
    this.playToneLayer({
      type: 'sine',
      startFreq: 523.25,
      endFreq: 783.99,
      duration: 0.22,
      gain: 0.09,
    });
  }

  public playDepartureRiftSurge(): void {
    this.unlock();
    if (!this.ctx || this.muted || !this.canTrigger('hub_depart', 300)) return;
    this.playSample('chapel_bell_0', {
      gain: 0.34,
      rate: 0.62,
      lowpassHz: 1800,
    });
    this.playToneLayer({
      type: 'sine',
      startFreq: 88,
      endFreq: 310,
      duration: 0.78,
      gain: 0.22,
    });
    this.playFilteredNoiseLayer({
      startFreq: 420,
      endFreq: 2400,
      q: 1.8,
      duration: 0.72,
      gain: 0.18,
    });
  }

  public playHadesCastThrow(): void {
    if (!this.ctx || this.muted || !this.canTrigger('hades_cast', 65)) return;
    this.playSample(this.pickRandom('crystal_l', CRYSTAL_LIGHT), {
      gain: 0.38,
      rate: this.jitter(1.26, 0.06),
    });
    this.playToneLayer({
      type: 'sine',
      startFreq: 980,
      endFreq: 340,
      duration: 0.16,
      gain: 0.18,
    });
    this.playToneLayer({
      type: 'triangle',
      startFreq: 1480,
      endFreq: 640,
      duration: 0.13,
      gain: 0.1,
    });
  }

  public playHadesCastLodge(pos?: AudioVec3): void {
    if (!this.ctx || this.muted || !this.canTrigger('hades_cast_lodge', 45)) return;
    this.playSample(this.pickRandom('c_heavy', CRYSTAL_HEAVY), {
      gain: 0.46,
      rate: this.jitter(1.12, 0.06),
      pos,
    });
    this.playToneLayer({
      type: 'triangle',
      startFreq: 240,
      endFreq: 52,
      duration: 0.2,
      gain: 0.28,
      pos,
    });
    this.playToneLayer({
      type: 'sine',
      startFreq: 740,
      endFreq: 1110,
      duration: 0.22,
      gain: 0.13,
      pos,
    });
  }

  public playHadesCastPickup(): void {
    if (!this.ctx || this.muted || !this.canTrigger('hades_cast_pickup', 55)) return;
    this.playSample(this.pickRandom('crystal_l', CRYSTAL_LIGHT), {
      gain: 0.3,
      rate: 1.48,
    });
    this.playToneLayer({
      type: 'sine',
      startFreq: 660,
      endFreq: 1320,
      duration: 0.18,
      gain: 0.14,
    });
  }

  public playHadesCallActivate(isGreater: boolean): void {
    if (!this.ctx || this.muted || !this.canTrigger('hades_call', 200)) return;
    this.playSample('chapel_bell_0', {
      gain: isGreater ? 0.56 : 0.4,
      rate: isGreater ? 0.62 : 0.82,
    });
    this.playSample(this.pickRandom('c_heavy', CRYSTAL_HEAVY), {
      gain: isGreater ? 0.54 : 0.4,
      rate: isGreater ? 0.72 : 0.9,
    });
    this.playSample(this.pickRandom('shatter', STONE_SHATTER), {
      gain: isGreater ? 0.48 : 0.32,
      rate: 0.78,
    });
    // Massive cinematic bass drop + epic ascending power fifth chord!
    this.playToneLayer({
      type: 'sawtooth',
      startFreq: isGreater ? 180 : 145,
      endFreq: 28,
      duration: isGreater ? 0.85 : 0.48,
      gain: isGreater ? 0.42 : 0.3,
      lowpassHz: 620,
    });
    const chord = isGreater ? [220, 329.63, 440, 659.25, 880] : [293.66, 440, 587.33];
    chord.forEach((freq, idx) => {
      this.playToneLayer({
        type: 'triangle',
        startFreq: freq,
        endFreq: freq * 1.02,
        duration: isGreater ? 0.95 : 0.52,
        gain: isGreater ? 0.13 : 0.1,
        delay: idx * 0.032,
      });
    });
    this.playFilteredNoiseLayer({
      startFreq: 380,
      endFreq: 3200,
      q: 1.5,
      duration: isGreater ? 0.68 : 0.36,
      gain: isGreater ? 0.28 : 0.2,
    });
  }

  public playHadesCallBolt(pos?: AudioVec3, isGreater = false): void {
    if (!this.ctx || this.muted || !this.canTrigger('hades_call_bolt', 55)) return;
    this.playSample(this.pickRandom('m_heavy', METAL_HEAVY), {
      gain: isGreater ? 0.42 : 0.32,
      rate: this.jitter(1.24, 0.08),
      pos,
      highpassHz: 320,
    });
    this.playToneLayer({
      type: 'sawtooth',
      startFreq: isGreater ? 1420 : 1120,
      endFreq: 180,
      duration: 0.15,
      gain: isGreater ? 0.18 : 0.13,
      lowpassHz: 1900,
      pos,
    });
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.compressor = null;
      this.masterGain = null;
      this.sfxGain = null;
      this.ambienceGain = null;
      this.windFilterNode = null;
    }
  }
}
