/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * BgmEngine — Seamless Looping MP3 Background Music Engine.
 * Plays `/audio/bgm-main.mp3` across all scenes with smooth fade-in/fade-out,
 * mood-based volume balancing, autoplay unlock, and tab-visibility pause/resume.
 */

import { SceneId } from '../types/game';

export type BgmMood = 'lab' | 'racing' | 'victory';

const BGM_SRC = '/audio/bgm-main.mp3';

const MOOD_VOLUME: Record<BgmMood, number> = {
  lab: 0.26,
  racing: 0.38,
  victory: 0.32,
};

export function getBgmMoodForScene(scene: SceneId): BgmMood {
  if (scene === 'racing') return 'racing';
  if (scene === 'race_results') return 'victory';
  return 'lab';
}

class BgmEngine {
  private audio: HTMLAudioElement | null = null;
  private fadeTimer: number | null = null;
  private enabled = true;
  private mood: BgmMood = 'lab';
  private isUnlockBound = false;
  private isVisibilityBound = false;

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audio) {
      const el = new Audio(BGM_SRC);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      this.audio = el;
      this.bindVisibilityHandler();
    }
    return this.audio;
  }

  private getTargetVolume(): number {
    return MOOD_VOLUME[this.mood];
  }

  private clearFade(): void {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private fadeTo(target: number, durationMs: number, onComplete?: () => void): void {
    const audio = this.audio;
    if (!audio || typeof window === 'undefined') return;

    this.clearFade();
    const clampedTarget = Math.max(0, Math.min(1, target));
    const startVol = audio.volume;
    const diff = clampedTarget - startVol;

    if (Math.abs(diff) < 0.005 || durationMs <= 0) {
      audio.volume = clampedTarget;
      onComplete?.();
      return;
    }

    const stepMs = 30;
    const totalSteps = Math.max(1, Math.round(durationMs / stepMs));
    let currentStep = 0;

    this.fadeTimer = window.setInterval(() => {
      currentStep += 1;
      const progress = Math.min(1, currentStep / totalSteps);
      audio.volume = Math.max(0, Math.min(1, startVol + diff * progress));
      if (progress >= 1) {
        this.clearFade();
        onComplete?.();
      }
    }, stepMs);
  }

  private bindVisibilityHandler(): void {
    if (this.isVisibilityBound || typeof document === 'undefined') return;
    this.isVisibilityBound = true;

    document.addEventListener('visibilitychange', () => {
      const audio = this.audio;
      if (!audio) return;
      if (document.hidden) {
        if (!audio.paused) {
          audio.pause();
        }
      } else if (this.enabled) {
        audio.play().catch(() => {});
      }
    });
  }

  private tryPlayWithFade(durationMs = 450): void {
    const audio = this.ensureAudio();
    if (!audio || !this.enabled) return;

    if (audio.paused) {
      const playPromise = audio.play();
      if (playPromise) {
        playPromise
          .then(() => {
            if (this.enabled) {
              this.fadeTo(this.getTargetVolume(), durationMs);
            }
          })
          .catch(() => {
            // Browser blocked autoplay; will unlock on first user interaction via bindAutoUnlock()
          });
      }
    } else {
      this.fadeTo(this.getTargetVolume(), durationMs);
    }
  }

  public bindAutoUnlock(): void {
    if (this.isUnlockBound || typeof window === 'undefined') return;
    this.isUnlockBound = true;

    const unlock = () => {
      if (this.enabled) {
        this.tryPlayWithFade(500);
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
    const audio = this.ensureAudio();
    if (!audio) return;

    if (!enabled) {
      this.fadeTo(0, 220, () => {
        if (!this.enabled && this.audio) {
          this.audio.pause();
        }
      });
      return;
    }

    this.tryPlayWithFade(350);
  }

  public setMood(mood: BgmMood): void {
    if (this.mood === mood) return;
    this.mood = mood;
    if (this.enabled && this.audio && !this.audio.paused) {
      this.fadeTo(this.getTargetVolume(), 400);
    }
  }
}

export const bgmEngine = new BgmEngine();
