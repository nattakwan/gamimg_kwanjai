---
name: racing-3d-environment
description: >-
  3D racing track environment design system for Gaming Kwanjai (Scene 13
  Racing3DRenderer). Use whenever designing or upgrading grandstands, animated
  spectators, mountains, clouds, sky gradients, or roadside nature props.
---

# 3D Racing Environment & Atmospheric Contrast Standard

## 1. Sky, Cloud & Mountain Color Separation (Zero Blending)
- **Never paint mountains the same pale white/grey as clouds.**
- **Clouds**: Bright warm sunlit white (`#fffdf8` top, `#dbeafe` soft underside) positioned high (`y >= 48m`) with gentle horizontal drift.
- **Mountains (Track-Themed Contrast)**:
  - `flat_sprint` / `endurance_route`: Rich alpine pine-green lower slopes (`#2d6a4f` / `#40916c`) transitioning to deep blue-slate ridges (`#3b5978`) — crisp silhouette against bright white clouds.
  - `hill_climb`: Deep emerald & cool indigo-slate highlands (`#1b4332` / `#334155`) with small sharp sunlit tips clearly darker/cooler than cloud puffs.
  - `offroad_downhill`: Warm terracotta & sienna canyon mesas (`#9a3412` / `#c2410c` / `#b45309`) contrasting sharply with pale sky & white clouds.

## 2. Modern Stadium Grandstands & Animated Spectators (60 FPS Mobile-Safe)
- **Grandstand Architecture**: Curved translucent/white tensioned canopy roof supported by angled white steel truss columns, tiered concrete/wood-accent seating decks, and glowing trackside LED ribbon boards.
- **Animated Spectators**: Stylized cute characters (rounded torso, head, cap/hair, cheering arms) animated with lightweight vertical wave bounce (`Math.sin(elapsedTime * 4.5 + phase)`) so the crowd feels alive without dropping mobile FPS.

## 3. TalesRunner Fairytale Forest Theme (`flat_sprint` & `endurance_route`)
- **Palette**: Warm cream stepping stones (`#F5F2C8`), vibrant emerald grass (`#22C55E`), autumn gold/orange trees (`#F97316`, `#EAB308`), olive-lime giant vines (`#5C8A1E`, `#7CB518`), dreamy pastel sky (`#93C5FD` → `#F472B6` → `#C084FC`).
- **Signature 3D Landmarks**:
  - **Giant Twisted Vine Arches**: `TubeGeometry` along arched `CatmullRomCurve3` spanning `ROAD_HALF_WIDTH + 3.0m` with lime leaf clusters (`shared` geometries for mobile 60 FPS).
  - **Trackside Storytelling**: Dual-tone emerald + autumn-gold trees, glowing yellow/orange wildflower tufts, glossy orange pumpkins, and tilted wooden storybook frame billboards.
  - **Fairytale Road (`flat_sprint`)**: Procedural `CanvasTexture` warm-cream stepping stones embedded in lush emerald grass.
  - **Atmosphere**: Pastel horizon sky + lightweight `THREE.Points` floating golden sparkle particles (`<= 140` points, zero per-frame allocations).


## 4. Sunward Golden-Hour Circuit & Universal Motorsport HUD Standard
- **Sunward Golden-Hour Decor (`endurance_route` only, `src/racing3d/sunwardCircuitDecor.ts`):**
  - **Atmosphere Palette:** Deep indigo zenith (`#1E1B4B`) → warm peach/lavender mid-sky (`#C084FC`) → golden-amber horizon (`#F59E0B`), high-contrast against dark blue-slate asphalt.
  - **Track Dressing:** Overhead triangular pennant bunting (orange/white/gold) every ~85m, ornate golden/cream sector arches with glowing sun emblem at 25%/50%/75% lap markers, and <= 8 drifting striped hot air balloons (shared geometries).
  - **Pure E-Bike Pedagogy (No Arcade Boost Pads or Energy Rings):** Do NOT add arcade road boost pads or floating energy rings that distort battery/motor physics outcomes.
- **Universal Motorsport Camera & HUD (All 4 Tracks):**
  - Smooth curve-responsive **Camera Banking/Roll** (`<= 4.5°`) and toggleable **Rear View** (`V`/`C` key or HUD button) across all 4 tracks.
  - Compact translucent **Circular Minimap** (top-right): circular loop for closed tracks (`flat_sprint`, `endurance_route`) and S-curve Start→Finish path for open point-to-point tracks (`hill_climb`, `offroad_downhill`), showing live player + 3 bot dots, plus contextual status pill (`SURGING` / `DRAFTING` / `REGEN` / `REAR VIEW`).
