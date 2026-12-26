/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Mobile Fullscreen & Landscape Orientation Helpers for Scene 13 (Racing).
 * Gracefully no-ops on browsers that restrict Fullscreen or Orientation Lock (e.g., iOS Safari).
 */

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export async function enterRacingFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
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
    // Browser blocked or unsupported (e.g., iOS Safari) — safe to ignore
  }

  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: 'landscape' | 'portrait' | 'any') => Promise<void>;
    };
    if (orientation?.lock && window.innerWidth <= 1024) {
      await orientation.lock('landscape');
    }
  } catch {
    // Orientation lock unsupported on desktop or restricted browsers — safe to ignore
  }
}

export async function exitRacingFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  const doc = document as FullscreenDocument;

  try {
    const orientation = screen.orientation as ScreenOrientation & {
      unlock?: () => void;
    };
    orientation?.unlock?.();
  } catch {
    // Ignore
  }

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
}
