---
name: mobile-first-game-ui
description: >-
  Mobile-first responsive design system for Gaming Kwanjai supporting both
  portrait and landscape smartphone play across all 15 scenes (menus, 3D
  character creator, 3D circuit labs, bike garage, race prep, and 3D racing).
  Use whenever building or adjusting layouts, headers, touch controls, modals,
  or 3D/SVG viewports for mobile devices.
---

# Mobile-First Game UI Standard (Portrait & Landscape)

## 1. Viewport, Safe-Area & Touch Foundation
- **`index.html`**: `viewport-fit=cover`, `maximum-scale=1.0, user-scalable=no`, `mobile-web-app-capable`, `apple-mobile-web-app-capable`, & `theme-color`.
- **Dynamic Viewport Height**: Always use `min-h-[100dvh]` / `h-[100dvh]` (or `.mobile-screen`) instead of `100vh` so mobile browser address bars never clip bottom controls.
- **Safe-Area Padding**: Respect `env(safe-area-inset-top/bottom/left/right)` on fixed headers, bottom action bars, and racing touch pads (crucial in landscape notch/home-indicator zones).
- **Touch Ergonomics**:
  - Minimum tap target: `44px × 44px` (`min-h-[44px] min-w-[44px]`) for kid-friendly thumbs.
  - Apply `touch-action: manipulation` globally on interactive buttons and `touch-action: none` on 3D canvases / racing pedals so rapid tapping or holding never triggers zoom, scroll, or text selection.
  - Zero horizontal overflow (`overflow-x-hidden` + `min-w-0` on flex/grid children).

## 2. Orientation Breakpoints (Portrait vs. Compact Landscape)
- **Portrait (`< 640px` width)**:
  - Single-column stacked cards, compact top `GameHeader` (hide non-essential subtitles, keep Back + BGM + Mute + Scene pill), sticky bottom primary CTA where helpful.
  - 3D Racing (Scene 13): compact top telemetry bar, large thumb controls anchored at bottom-left (Steer/Lean) & bottom-right (Throttle / Brake-Regen / Boost).
  - 3D Circuit Labs (Scenes 6–10): 3D workbench canvas on top (`h-[42dvh] min-h-[240px]`), tabbed inspector below.
- **Compact Landscape (`max-height: 520px` & `orientation: landscape`)**:
  - Ultra-slim header (`.landscape-slim-header`), side-by-side 2-column layouts for 3D viewers & labs so kids don't have to scroll vertically to see both the 3D scene and controls.
  - 3D Racing (Scene 13): full-bleed `100dvh` canvas, translucent compact top HUD strip, ergonomic left/right thumb pads inset from safe-area edges.
