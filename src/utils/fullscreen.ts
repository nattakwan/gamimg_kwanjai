/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Mobile Fullscreen & Landscape Orientation Helpers for Scene 13 (Racing).
 * Uses a monotonic token to invalidate stale entry requests and safely unlocks
 * orientation both before and after exiting fullscreen (Codex + DeepSeek reviewed).
 */

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'portrait' | 'any') => Promise<void>;
  unlock?: () => void;
};

let fullscreenToken = 0;

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export function unlockOrientationSafe(): void {
  if (typeof screen === 'undefined') return;
  try {
    const orientation = screen.orientation as LockableOrientation | undefined;
    orientation?.unlock?.();
  } catch {
    // Ignore on browsers without orientation unlock (e.g., iOS Safari)
  }
}

export async function enterRacingFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  const myToken = ++fullscreenToken;
  const el = document.documentElement as FullscreenElement;

  try {
    if (!isFullscreenActive()) {
      if (el.requestFullscreen) {
        await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      }
    }
  } catch {
    // Browser blocked or unsupported (e.g., iOS Safari)
  }

  // Abort orientation lock if exitRacingFullscreen() was called while awaiting
  if (myToken !== fullscreenToken) return;

  try {
    const orientation = screen.orientation as LockableOrientation | undefined;
    if (orientation?.lock && window.innerWidth <= 1024) {
      await orientation.lock('landscape');
    }
  } catch {
    // Orientation lock unsupported on desktop or restricted browsers
  }
}

export async function exitRacingFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  // Invalidate any in-flight enterRacingFullscreen() so it cannot re-lock landscape
  fullscreenToken += 1;

  const doc = document as FullscreenDocument;

  // 1. Unlock orientation before exiting fullscreen
  unlockOrientationSafe();

  // 2. Exit fullscreen if active
  try {
    if (isFullscreenActive()) {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      }
    }
  } catch {
    // Ignore
  }

  // 3. Unlock orientation again after fullscreen exit (Android Chrome persistence safety)
  unlockOrientationSafe();
}
