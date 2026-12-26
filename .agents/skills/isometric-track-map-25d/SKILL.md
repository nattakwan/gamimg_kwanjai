---
name: isometric-track-map-25d
description: >-
  Architecture and visual design system for 2.5D isometric SVG race track maps
  in Gaming Kwanjai (Scene 12 RacePrepScreen and future tracks). Use whenever
  creating, styling, or updating 2.5D isometric track previews, terrain islands,
  elevation profiles, slope/regen callout badges, or animated route paths.
---

# Isometric 2.5D Track Map Design System (v2 Premium Terrain)

## 1. Camera & Non-Clipping ViewBox Standard
- **ViewBox**: `0 0 640 428` (`preserveAspectRatio="xMidYMid meet"`), container `aspect-[640/428] max-h-[380px]`.
- **Projection**: True 2:1 dimetric/isometric projection (`originX = 320`, `originY = 212`):
  - `isoX = originX + (x - y) * cos(30°)`
  - `isoY = originY + (x + y) * sin(30°) - z * elevScale`
- **Depth Ordering (Painter's Algorithm)**:
  1. Rich sky gradient + soft sun halo + drifting clouds
  2. Soft ambient drop shadow beneath floating island
  3. **Rounded 2-Layer Extruded Island Skirt** (deep rock/soil base -> mid-stratum bevel -> grass/canyon overhanging lip)
  4. Top terrain surface + **3D Terrain Features** (turquoise lakes/rivers, terraced alpine hills, stepped canyon mesas, stadium berms)
  5. Back environment props (layered snow-capped peaks, shaded pines, canyon mesas, grandstands)
  6. Ground road shadow + elevated viaduct piers (for raised `z > 8` segments)
  7. Multi-layered road deck (dark curb -> red/white apex kerbs where applicable -> asphalt/gravel deck -> racing stripe -> glowing highlight zone -> animated energy dash)
  8. 3D START/FINISH gantry arches + animated racer marker (`<animateMotion>` keyed by `trackId`)
  9. Front environment props & crisp high-contrast Callout Badges (clamped `x ∈ [80, 560]`, `y ∈ [24, 392]`, offset `>= 75px` from flags)

## 2. Track Theme Palettes (4 Official Tracks)
- **`flat_sprint` (400m)**: Emerald meadow island with turquoise pond, sculpted stadium berm, 3D START/FINISH gantry arches, cyan-emerald boost chevrons.
- **`hill_climb` (600m)**: Alpine highland island with terraced hill mound rising under the uphill road, snow-capped peaks, viaduct piers, amber `+16%` & sky `-9%` zones.
- **`endurance_route` (1,200m, 3 Laps)**: Grand Prix park island with central turquoise lagoon, red-white apex kerbs, pit grandstand, purple `3 LAPS` energy flow.
- **`offroad_downhill` (800m)**: Stepped terracotta canyon mesa under the high `-22%` start, turquoise canyon stream, jump ramp, glowing emerald `KERS Regen` charge zone.

## 3. Animation & Performance Rules
- Pure CSS/SVG animations (`stroke-dashoffset` flow + keyed `<animateMotion>` racer marker + subtle cloud/flag motion) — zero React `setInterval` or heavy Canvas loops.
- Keep math pure and deterministic in `src/engine/trackMap25dMath.ts` and rendering in `src/components/race/TrackMap25D.tsx`.
