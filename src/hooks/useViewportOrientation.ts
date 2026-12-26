/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * useViewportOrientation — Reactive Portrait / Landscape & Touch Detector.
 * Designed with Codex + DeepSeek: uses visualViewport, resize, orientationchange,
 * and matchMedia('(pointer: coarse)') coalesced via requestAnimationFrame.
 */

import { useEffect, useState } from 'react';

export interface ViewportOrientation {
  orientation: 'portrait' | 'landscape';
  isLandscape: boolean;
  isCompactLandscape: boolean;
  isTouchDevice: boolean;
  width: number;
  height: number;
}

const DEFAULT_STATE: ViewportOrientation = {
  orientation: 'portrait',
  isLandscape: false,
  isCompactLandscape: false,
  isTouchDevice: false,
  width: 0,
  height: 0,
};

function readViewport(): ViewportOrientation {
  if (typeof window === 'undefined') return DEFAULT_STATE;

  const vv = window.visualViewport;
  const width = Math.round(vv?.width ?? window.innerWidth);
  const height = Math.round(vv?.height ?? window.innerHeight);
  const isLandscape = width > height;
  const isCompactLandscape = isLandscape && height <= 520;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouchPoints = (navigator.maxTouchPoints ?? 0) > 0;
  const isTouchDevice = coarsePointer || hasTouchPoints;

  return {
    orientation: isLandscape ? 'landscape' : 'portrait',
    isLandscape,
    isCompactLandscape,
    isTouchDevice,
    width,
    height,
  };
}

export function useViewportOrientation(): ViewportOrientation {
  const [viewport, setViewport] = useState<ViewportOrientation>(() => readViewport());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let rafId: number | null = null;
    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        setViewport(readViewport());
      });
    };

    scheduleUpdate();

    const vv = window.visualViewport;
    const mq = window.matchMedia?.('(pointer: coarse)');

    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.addEventListener('orientationchange', scheduleUpdate, { passive: true });
    vv?.addEventListener('resize', scheduleUpdate);
    mq?.addEventListener?.('change', scheduleUpdate);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('orientationchange', scheduleUpdate);
      vv?.removeEventListener('resize', scheduleUpdate);
      mq?.removeEventListener?.('change', scheduleUpdate);
    };
  }, []);

  return viewport;
}
