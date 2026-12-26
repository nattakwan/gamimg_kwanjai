/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * useViewportOrientation — Reactive Portrait / Landscape & 2-Tier Desktop vs. Touch Detector.
 * Designed by ChatGPT/Codex (Lead Architect):
 * 1. Hardware check: `matchMedia('(pointer: coarse) and (hover: none)')` (prevents Windows touch
 *    laptops with primary fine mouse/trackpad from being misclassified as mobile phones).
 * 2. Runtime auto-switch: switches immediately to `'desktop'` on physical driving `keydown`
 *    (`KeyW/A/S/D`, `Arrow*`, `KeyE`, `Space`) and to `'touch'` on physical `touchstart`.
 */

import { useEffect, useState } from 'react';

export type InputMode = 'desktop' | 'touch';

export interface ViewportOrientation {
  orientation: 'portrait' | 'landscape';
  isLandscape: boolean;
  isCompactLandscape: boolean;
  /** True when active input mode is touch (smartphone/tablet or active finger touch) */
  isTouchDevice: boolean;
  inputMode: InputMode;
  width: number;
  height: number;
}

const DRIVING_KEY_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyE',
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

function detectInitialInputMode(): InputMode {
  if (typeof window === 'undefined') return 'desktop';
  const isCoarseNoHover =
    window.matchMedia?.('(pointer: coarse) and (hover: none)').matches ?? false;
  return isCoarseNoHover ? 'touch' : 'desktop';
}

function readDimensions(inputMode: InputMode): ViewportOrientation {
  if (typeof window === 'undefined') {
    return {
      orientation: 'portrait',
      isLandscape: false,
      isCompactLandscape: false,
      isTouchDevice: false,
      inputMode: 'desktop',
      width: 0,
      height: 0,
    };
  }

  const vv = window.visualViewport;
  const width = Math.round(vv?.width ?? window.innerWidth);
  const height = Math.round(vv?.height ?? window.innerHeight);
  const isLandscape = width > height;
  const isCompactLandscape = isLandscape && height <= 520;

  return {
    orientation: isLandscape ? 'landscape' : 'portrait',
    isLandscape,
    isCompactLandscape,
    isTouchDevice: inputMode === 'touch',
    inputMode,
    width,
    height,
  };
}

export function useViewportOrientation(): ViewportOrientation {
  const [inputMode, setInputMode] = useState<InputMode>(() => detectInitialInputMode());
  const [viewport, setViewport] = useState<ViewportOrientation>(() =>
    readDimensions(detectInitialInputMode())
  );

  // Tier 2: Dynamic runtime input-mode switching (Keyboard -> desktop, Touch -> touch)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isTrusted && DRIVING_KEY_CODES.has(event.code)) {
        setInputMode('desktop');
      }
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.isTrusted) {
        setInputMode('touch');
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('touchstart', onTouchStart, true);
    };
  }, []);

  // Viewport resize & orientation tracking (preserves active inputMode across rotations)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let rafId: number | null = null;
    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        setViewport(readDimensions(inputMode));
      });
    };

    scheduleUpdate();

    const vv = window.visualViewport;
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.addEventListener('orientationchange', scheduleUpdate, { passive: true });
    vv?.addEventListener('resize', scheduleUpdate);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('orientationchange', scheduleUpdate);
      vv?.removeEventListener('resize', scheduleUpdate);
    };
  }, [inputMode]);

  return viewport;
}
