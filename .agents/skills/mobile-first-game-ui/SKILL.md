---
name: mobile-first-game-ui
description: >-
  Mobile-first responsive design system for Gaming Kwanjai supporting both
  portrait and landscape smartphone play across all 15 scenes (menus, 3D
  character creator, 3D circuit labs, bike garage, race prep, and 3D racing).
  Use whenever building or adjusting layouts, headers, touch controls, modals,
  or 3D/SVG viewports for mobile devices.
---

# Mobile-First Game UI Standard (v2 Auto-Orientation & Floating Touch)

## 1. Viewport, Safe-Area & Touch Foundation
- **`index.html`**: `viewport-fit=cover`, `maximum-scale=1.0, user-scalable=no`, `mobile-web-app-capable`, `apple-mobile-web-app-capable`, & `theme-color`.
- **Dynamic Viewport Height**: Always use `min-h-dvh-screen` / `h-dvh-screen` (`100dvh` with `100vh` fallback) instead of `100vh`.
- **Safe-Area Padding**: Respect `env(safe-area-inset-top/bottom/left/right)` on fixed headers, bottom action bars, and floating touch pads.
- **No Forced Orientation Lock**: Never call `screen.orientation.lock('landscape')`. Let devices rotate naturally and reactively adapt layout via `src/hooks/useViewportOrientation.ts` (`orientation: 'portrait' | 'landscape'`, `isTouchDevice`, `isCompactLandscape`).

## 2. Floating Translucent Touch Controls (Scene 13 Racing)
- **Full-Bleed 3D Canvas**: Always keep the 3D racing canvas `100dvh` full-bleed with zero opaque bottom cockpit bar.
- **Mobile / Touch (`isTouchDevice`)**: Float minimal translucent circular/pill thumb controls (`pointer-events-none` overlay container, `pointer-events-auto` buttons, `backdrop-blur-md`, `bg-slate-900/55`, `min-h-[54px]`) at bottom-left (`◀` `▶` steering) and bottom-right (`🛑 Brake/Regen`, `⚡ Motor`, `🚴 Sprint`), auto-sizing for portrait vs. landscape.
- **Desktop (`!isTouchDevice`)**: Hide touch buttons by default and show a slim translucent keyboard hint pill (`A/D เลี้ยว • Space ปั่น • E มอเตอร์ • S เบรก`) with a quick toggle button to reveal on-screen controls if desired.
- **Multi-Touch Safety**: Use `touch-action: none`, `onTouchCancel`, and `onMouseLeave` so held inputs never stick during simultaneous steering + pedaling or orientation changes.

## 3. 2-Tier Desktop vs. Mobile Auto-Detection & Thai-Safe Keyboard Controls
- **2-Tier Input Mode (`inputMode: 'desktop' | 'touch'`)**:
  1. Initial hardware check: `matchMedia('(pointer: coarse) and (hover: none)')` (never rely on `navigator.maxTouchPoints > 0`, which misclassifies touch-screen Windows laptops as mobile).
  2. Runtime auto-switch: switch to `'desktop'` immediately on trusted driving `keydown` (`KeyW/A/S/D`, `Arrow*`, `KeyE`, `Space`) and to `'touch'` on trusted `touchstart`.
- **Thai/English-Safe Keyboard Binding (`event.code`)**:
  - Always bind game controls via physical `event.code` (`KeyW`/`ArrowUp` = forward drive, `KeyS`/`ArrowDown` = brake/KERS, `KeyA`/`ArrowLeft` = steer left, `KeyD`/`ArrowRight` = steer right, `KeyE` = toggle motor assist, `Space` = sprint boost) so controls work identically whether the OS keyboard is in Thai or English.
