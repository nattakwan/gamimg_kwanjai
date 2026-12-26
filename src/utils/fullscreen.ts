/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Mobile Fullscreen Helpers for Scene 13 (Racing).
 * Intentionally does NOT force `screen.orientation.lock('landscape')` so phones
 * rotate freely between portrait and landscape via `useViewportOrientation()`.
 */

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

type UnlockableOrientation = ScreenOrientation & {
  unlock?: () => void;
};

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export function unlockOrientationSafe(): void {
  if (typeof screen === 'undefined') return;
  try {
    const orientation = screen.orientation as UnlockableOrientation | undefined;
    orientation?.unlock?.();
  } catch {
    // Ignore on browsers without orientation unlock
  }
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
    // Browser blocked or unsupported (e.g., iOS Safari)
  }
}

export async function exitRacingFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  const doc = document as FullscreenDocument;

  unlockOrientationSafe();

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
