---
name: electronics-workbench-sim
description: >-
  Architecture and implementation guide for Electronics-101-style interactive 3D isometric
  circuit labs in Gaming Kwanjai (Scenes 6–10). Use whenever creating, adding lessons/components to,
  or debugging the Three.js isometric circuit workbench, per-wire current dash animations,
  Norton MNA electrical solver, synchronized 2D SVG schematic, or 4-tab inspector UI.
---

# Electronics-101 Interactive 3D Workbench Guide

Follow these architectural invariants when building or modifying interactive circuit simulation scenes (`src/engine/workbench*` and `src/components/workbench3d/*`).

## 1. Visual & Layout Standard (5-Zone Electronics-101 Shell)
- **Workbench Canvas (`#F5EFE2` parchment)**: Orthographic isometric Three.js view with toggleable diamond floor grid, soft drop shadows, and `#1B2438` inverted-hull (`THREE.BackSide`) toon outlines on 3D components and `TubeGeometry` wires.
- **Interactive Overlays**:
  - Floating white callout pills (`BATTERY`, `SWITCH`, `BULB`, `MOTOR`) and dark-navy (`#1B2438`) live readout badges (`300 mA`, `off`, `RPM`) positioned via ref-driven 3D-to-2D projection (never trigger React state updates per animation frame).
  - Concentric `#1A9E8F` teal floor selection ring on the selected component; radial `#E04F3E` red-orange thermal floor halo on overheated/shorted cells.
  - Bottom-center camera pill bar (`Q`/`E` rotate, `−`/`+` zoom, `R` reset isometric, `T` top-down) + bottom-right foldable `LiveXYChart`.
- **4-Tab Right Inspector**: `OVERVIEW` | `COMPONENTS` | `CIRCUIT` (interactive 2D SVG schematic synced 1:1 with 3D selection + parameter controls + topology preset pills) | `MATHS` (live substituted formulas).
- **Bottom Lab Strip**: Horizontal cards for Labs 1–5 with teal completion checkmarks and Mission Commit CTA.

## 2. Electrical Solver Contract (`solveWorkbenchCircuit`)
- Solve real-time branch currents using **Resistive Nodal Analysis with Norton-Equivalent Sources**:
  - Distinct wire branch: `R_wire = 0.02 Ω` (`I = (V_A - V_B) / 0.02`) so parallel and `2S2P` branches split and recombine accurately.
  - AA Cell: signed `E = ±1.5 V` (negated when `isReversed`) with `R_int = 0.15 Ω`.
  - Switch: `0.005 Ω` closed, omitted when open.
  - DC Motor: winding resistance `R_w` + back-EMF `E_bemf = rpm / Kv`.
- Ground one node per connected island and solve `G · v = b` with pivoted elimination.
- Keep legacy `validate*Circuit` functions in `src/engine/circuitSimulator.ts` intact for mission star validation and `GameStateContext` progression (`completeMission`, `updateBatteryPack`, `updateBikeSetup`).

## 3. 60 FPS WebGL & Lifecycle Checklist
1. Render all flowing `#FFD84D` current dashes in a single `THREE.InstancedMesh`; scale speed & linear density by `|I_wire|`, direction by `sign(I_wire)`, and set instance scale to `0` when `|I_wire| < 0.002 A`.
2. Use invisible enlarged raycast hit-proxies for terminal posts and switches so touch/mouse clicks register effortlessly.
3. On unmount or lab switch, cancel `requestAnimationFrame`, disconnect `ResizeObserver`, remove pointer/keyboard listeners, and dispose all owned geometries, materials, textures, and renderers.
4. Verification before completion:
   - `npx tsx src/tests/workbench-solver.test.ts`
   - `npx tsx src/tests/audit-suite.test.ts`
   - `npm run lint` and `npm run build`
