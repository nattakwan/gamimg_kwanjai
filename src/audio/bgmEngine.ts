/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * BgmEngine — 100% Royalty-Free Procedural Web Audio BGM Synthesizer.
 * Zero external audio dependencies, zero copyright risk, zero CORS issues.
 *
 * Moods:
 * - 'lab'     : 96 BPM Chill Lo-Fi Electro (Cmaj7 - Am7 - Fmaj7 - G6) for menus, garage & circuit labs
 * - 'racing'  : 134 BPM Upbeat Synthwave Arcade (Dm - F - C - Am) for 3D e-bike racing
 * - 'victory' : 118 BPM Uplifting Fanfare (G - D - Em - C) for race results
 */

import { SceneId } from '../types/game';

export type BgmMood = 'lab' | 'racing' | 'victory';

interface BgmTrackData {
  bpm: number;
  chords: number[][]; // 4 bars x 3-4 MIDI notes
  bass: number[];     // 32 eighth-note steps (0 = rest)
  lead: number[];     // 32 eighth-note steps (0 = rest)
  kick: number[];     // 32 steps (0..1)
  snare: number[];    // 32 steps (0..1)
  hihat: number[];    // 32 steps (0..1)
  leadWave: OscillatorType;
  leadCutoffHz: number;
  padCutoffHz: number;
  bassCutoffHz: number;
}

const R = 0;

// Composed with DeepSeek V4 Pro & harmonized for warm, non-fatiguing gameplay loops
export const BGM_TRACKS: Record<BgmMood, BgmTrackData> = {
  lab: {
    bpm: 96,
    chords: [
      [48, 52, 55, 59], // Cmaj7
      [45, 48, 52, 55], // Am7
      [41, 45, 48, 52], // Fmaj7
      [43, 47, 50, 55], // G6
    ],
    bass: [
      36, R, 36, R, 36, R, 36, R,
      33, R, 33, R, 33, R, 40, R,
      29, R, 29, R, 29, R, 29, R,
      31, R, 31, R, 31, R, 38, R,
    ],
    lead: [
      64, R, 67, R, 71, R, 67, R,
      60, R, 64, R, 67, R, 64, R,
      57, R, 60, R, 64, R, 60, R,
      55, R, 59, R, 62, R, 59, R,
    ],
    kick:  [0.75,0,0,0, 0.5,0,0,0, 0.75,0,0,0, 0.5,0,0,0, 0.75,0,0,0, 0.5,0,0,0, 0.75,0,0,0, 0.5,0,0,0],
    snare: [0,0,0,0, 0,0,0,0.45, 0,0,0,0, 0,0,0,0.45, 0,0,0,0, 0,0,0,0.45, 0,0,0,0, 0,0,0,0.45],
    hihat: [0.22,0.14,0.28,0.14, 0.22,0.14,0.28,0.14, 0.22,0.14,0.28,0.14, 0.22,0.14,0.28,0.14, 0.22,0.14,0.28,0.14, 0.22,0.14,0.28,0.14, 0.22,0.14,0.28,0.14, 0.22,0.14,0.28,0.18],
    leadWave: 'triangle',
    leadCutoffHz: 2100,
    padCutoffHz: 950,
    bassCutoffHz: 420,
  },
  racing: {
    bpm: 134,
    chords: [
      [50, 53, 57, 62], // Dm
      [41, 45, 48, 53], // F
      [48, 52, 55, 60], // C
      [45, 48, 52, 57], // Am
    ],
    bass: [
      38, 38, R, 38, R, 38, 38, R,
      41, 41, R, 41, R, 41, 41, R,
      36, 36, R, 36, R, 36, 36, R,
      33, 33, R, 33, R, 33, 40, R,
    ],
    lead: [
      62, R, 65, 67, R, 65, 62, R,
      69, R, 67, 65, R, 62, 65, R,
      60, R, 64, 67, R, 64, 60, R,
      64, R, 62, 60, R, 57, 60, R,
    ],
    kick:  [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0.4, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0.5,0],
    snare: [0,0,0.85,0, 0,0,0.85,0, 0,0,0.85,0, 0,0,0.85,0, 0,0,0.85,0, 0,0,0.85,0, 0,0,0.85,0, 0,0,0.85,0.45],
    hihat: [0.35,0.2,0.45,0.2, 0.35,0.2,0.45,0.25, 0.35,0.2,0.45,0.2, 0.35,0.2,0.45,0.25, 0.35,0.2,0.45,0.2, 0.35,0.2,0.45,0.25, 0.35,0.2,0.45,0.2, 0.35,0.25,0.5,0.3],
    leadWave: 'sawtooth',
    leadCutoffHz: 2600,
    padCutoffHz: 1350,
    bassCutoffHz: 620,
  },
  victory: {
    bpm: 118,
    chords: [
      [43, 47, 50, 55], // G
      [45, 50, 54, 57], // D
      [40, 43, 47, 52], // Em
      [48, 52, 55, 60], // C
    ],
    bass: [
      31, R, 31, 38, 31, R, 38, R,
      38, R, 38, 45, 38, R, 45, R,
      28, R, 28, 35, 28, R, 35, R,
      36, R, 36, 43, 36, R, 43, R,
    ],
    lead: [
      67, R, 71, 74, R, 71, 67, R,
      66, R, 69, 74, R, 71, 69, R,
      64, R, 67, 71, R, 67, 64, R,
      67, R, 72, 71, R, 69, 67, R,
    ],
    kick:  [0.9,0,0,0, 0.7,0,0,0, 0.9,0,0,0, 0.7,0,0,0, 0.9,0,0,0, 0.7,0,0,0, 0.9,0,0,0, 0.7,0,0.4,0],
    snare: [0,0,0.6,0, 0,0,0.6,0, 0,0,0.6,0, 0,0,0.6,0, 0,0,0.6,0, 0,0,0.6,0, 0,0,0.6,0, 0,0,0.6,0.35],
    hihat: [0.3,0.18,0.38,0.18, 0.3,0.18,0.38,0.18, 0.3,0.18,0.38,0.18, 0.3,0.18,0.38,0.18, 0.3,0.18,0.38,0.18, 0.3,0.18,0.38,0.18, 0.3,0.18,0.38,0.18, 0.3,0.18,0.42,0.22],
    leadWave: 'triangle',
    leadCutoffHz: 2800,
    padCutoffHz: 1400,
    bassCutoffHz: 520,
  },
};

export function getBgmMoodForScene(scene: SceneId): BgmMood {
  if (scene === 'racing') return 'racing';
  if (scene === 'race_results') return 'victory';
  return 'lab';
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class BgmEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timerId: number | null = null;

  private enabled = true;
  private mood: BgmMood = 'lab';
  private step = 0;
  private nextNoteTime = 0;
  private isUnlockBound = false;
  private readonly targetVolume = 0.24;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;

      const master = ctx.createGain();
      master.gain.value = this.enabled ? this.targetVolume : 0;

      master.connect(compressor);
      compressor.connect(ctx.destination);

      // Preallocate 1-second white noise buffer once for snare/hihat
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.ctx = ctx;
      this.masterGain = master;
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  public bindAutoUnlock(): void {
    if (this.isUnlockBound || typeof window === 'undefined') return;
    this.isUnlockBound = true;

    const unlock = () => {
      if (!this.enabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          this.startScheduler();
        }).catch(() => {});
      } else {
        this.startScheduler();
      }
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0, now, 0.06);
      }
      this.stopScheduler();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const fadeInAndRun = () => {
      if (!this.ctx || !this.masterGain || !this.enabled) return;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.targetVolume, now, 0.08);
      this.startScheduler();
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(fadeInAndRun).catch(() => {
        // Will unlock on next user gesture via bindAutoUnlock()
      });
    } else {
      fadeInAndRun();
    }
  }

  public setMood(mood: BgmMood): void {
    if (this.mood === mood) return;
    this.mood = mood;
    this.step = 0;
    if (this.ctx && this.enabled && this.ctx.state === 'running') {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
    }
  }

  private startScheduler(): void {
    if (this.timerId !== null || !this.ctx || !this.enabled) return;
    if (this.ctx.state !== 'running') return;

    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.timerId = window.setInterval(() => this.schedulerTick(), 45);
  }

  private stopScheduler(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.masterGain || !this.enabled || this.ctx.state !== 'running') return;

    const track = BGM_TRACKS[this.mood];
    const stepDuration = 60 / track.bpm / 2; // eighth-note duration
    const lookahead = 0.14;

    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(track, this.step, this.nextNoteTime, stepDuration);
      this.nextNoteTime += stepDuration;
      this.step = (this.step + 1) % 32;
    }
  }

  private scheduleStep(track: BgmTrackData, stepIdx: number, time: number, stepDur: number): void {
    if (!this.ctx || !this.masterGain) return;

    // 1. Warm Chord Pad at start of each 8-step bar
    if (stepIdx % 8 === 0) {
      const chord = track.chords[Math.floor(stepIdx / 8) % track.chords.length];
      this.playPadChord(chord, time, stepDur * 7.8, track.padCutoffHz);
    }

    // 2. Bassline
    const bassNote = track.bass[stepIdx];
    if (bassNote > 0) {
      this.playBass(bassNote, time, stepDur * 0.85, track.bassCutoffHz);
    }

    // 3. Lead Melody
    const leadNote = track.lead[stepIdx];
    if (leadNote > 0) {
      this.playLead(leadNote, time, stepDur * 1.35, track.leadWave, track.leadCutoffHz);
    }

    // 4. Drums
    const kickVel = track.kick[stepIdx];
    if (kickVel > 0) this.playKick(time, kickVel);

    const snareVel = track.snare[stepIdx];
    if (snareVel > 0) this.playSnare(time, snareVel);

    const hatVel = track.hihat[stepIdx];
    if (hatVel > 0) this.playHiHat(time, hatVel);
  }

  private playPadChord(notes: number[], time: number, dur: number, cutoffHz: number): void {
    if (!this.ctx || !this.masterGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.11, time + 0.14);
    gain.gain.setValueAtTime(0.09, time + dur * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    filter.connect(gain);
    gain.connect(this.masterGain);

    for (const midi of notes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(midi), time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.03);
    }
  }

  private playBass(midi: number, time: number, dur: number, cutoffHz: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(midiToFreq(midi), time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, cutoffHz * 0.45), time + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.24, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playLead(
    midi: number,
    time: number,
    dur: number,
    wave: OscillatorType,
    cutoffHz: number
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(midiToFreq(midi), time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, time);

    const gain = this.ctx.createGain();
    const peak = wave === 'sawtooth' ? 0.11 : 0.16;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playKick(time: number, velocity: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32 * velocity, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  private playSnare(time: number, velocity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1850, time);
    filter.Q.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16 * velocity, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(time);
    src.stop(time + 0.12);
  }

  private playHiHat(time: number, velocity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7200, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.075 * velocity, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(time);
    src.stop(time + 0.05);
  }
}

export const bgmEngine = new BgmEngine();
