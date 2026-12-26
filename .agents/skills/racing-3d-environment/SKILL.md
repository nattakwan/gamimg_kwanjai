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
