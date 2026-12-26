---
trigger: always_on
description: AI model delegation rules between DeepSeek V4 Pro, DeepSeek Flash, Gemini, and ChatGPT/Codex (gpt-6.3-astra)
---

# AI Model Delegation Rules for Gaming Kwanjai

Always follow these principles when distributing or recommending work among models:

1. **DeepSeek V4 Pro (3D Math, Spatial Coordinates, Kinematics & Deep Logic)**:
   - Three.js procedural 3D modeling (vertices, X/Y/Z coordinates, pivots, splines)
   - Kinematics & two-bone inverse kinematics (joint calculation, pedaling legs, steering arms, character rigs)
   - Physics & battery equations (aerodynamics, rolling resistance, slope resistance, motor torque curve, pack series/parallel circuits)
   - Opponent AI pacing & strategy engine
   - High-complexity bug analysis, memory leaks & WebGL buffer optimization

2. **DeepSeek V4.1 Flash (Medium — Fast Coding, Routine Development & Tab Autocomplete)**:
   - Real-time tab autocomplete and inline suggestions (Continue / Roo Code)
   - TypeScript interfaces, types, configs, constants
   - Material properties (`roughness`, `metalness`, `shininess`), color palettes, Tailwind CSS styling
   - Helper/utility math converters, time formatters, unit tests

3. **Gemini (Lead Orchestrator, Vision, UI & Large Context — Antigravity App & IDE)**:
   - Selected directly in Antigravity App / Antigravity IDE
   - UI mockup and reference image/browser analysis (Multimodal Vision)
   - Multi-file codebase overview, final integration, build/test verification & architectural summarization
   - Fast React/Tailwind frontend layout design & modals

4. **ChatGPT / Codex (`gpt-6.3-astra` via `multi-ai-bridge`)**:
   - System & simulation architecture design (state contracts, nodal solver design, modular decomposition)
   - Read-only architectural & Three.js/React lifecycle code review (`codex_review`) and staged edits (`codex_edit` with user local approval)
   - Note: Always pass `workspace` (not `workspace_dir`), include self-contained context in prompts, and instruct `codex_review` not to run blocked shell commands in the Windows read-only sandbox so calls return reliably without timing out.

5. **Single-Machine Local Development (Home Workstation Only)**:
   - All development, testing, and debugging are executed exclusively on `e:\gittest\gamimg_kwanjai`.
   - University/OneDrive cross-location sync is discontinued as per user direction. No mandatory OneDrive sync is required before closing tasks.

6. **3D Character Face & Visual Verification Guardrails**:
   - Whenever changing procedural head geometry (`createAnimeHeadGeometry` or radius changes), re-verify eye, brow, and mouth Z-offsets in a live browser screenshot so features never sink inside the head mesh.
   - For Three.js `TorusGeometry(..., Math.PI * arc)` smile mouths on `+Z`-facing heads, use `rotation.z` around `Math.PI * 1.11`–`Math.PI * 1.15` (smile `∪`, not `Math.PI * 0.15` which renders a frown `∩`).
   - Always preserve verified `Racing3DRenderer.ts` Two-Bone IK anchors (`+Z` forward, `+Y` up, Left=`+X`, Right=`-X`, `PEDAL_Q = 0.18`, `leftPedal/rightPedal.getWorldPosition()` tracking) when updating outfits or proportions.

7. **Blender-to-GLB Character Pipeline (Ember Standard)**:
   - For high-quality 3D characters, build on the sculpted Blender rig (`Model_bike3d/Ember-cyclist.blend` & `scripts/export_ember.py` pattern) using **Codex (`gpt-6.3-astra`) + DeepSeek V4 Pro** (no Claude unless requested), exporting 3 assets: `public/models/<name>-standing.glb`, `public/models/<name>-rider.glb` (bone-aligned vertex-colored parts), and `public/models/<name>-preview.png`.
   - Use smooth `NURBS` curves (not `POLY`) for anime hair strands, continuous knee-matched limb tapers (`r_knee = 0.158` + `0.160` overlap sphere) when replacing legs/pants, and never assign one mesh to two bone vertex groups (avoids duplicated rider geometry).
   - Always visually inspect BOTH front & back Blender renders (`<name>-preview.png` & `<name>-preview-back.png`) plus live Scene 3 / Scene 13 browser screenshots before marking completion.

8. **Mandatory AI Role Confirmation (Ask Every Time)**:
   - Before executing ANY task (including small visual tweaks, Blender edits, or UI adjustments), ALWAYS ask the user first via `ask_question` which AI(s) should handle which role (e.g., Gemini only, DeepSeek V4 Pro, ChatGPT/Codex, or a combination) unless the user explicitly specified the AI assignment in that same message.

9. **Pedagogical Race Balance & Unified Newtonian E-Bike Physics**:
   - Drive BOTH player and AI bots through the single deterministic solver (`src/engine/ebikePhysics.ts`, fixed `1/120 s` substep) — never separate ad-hoc bot speed formulas.
   - Model real mass & reflected rotor inertia (`F = m_eff * a`): **6V Eco** (`m_eff = 76.5 kg`, high gear reduction -> fastest `0–20 km/h` & `0–15 m` launch, low top speed), **12V Sport** (`m_eff = 80.5 kg`, balanced pace & endurance), **24V Monster** (`m_eff = 88.5 kg` + soft current ramp -> heavier initial launch, highest top speed & `+16%` hill-climb torque, highest battery drain).
   - Never spoil the exact winning battery preset in `RacePrepScreen`; verify with deterministic unit tests in `audit-suite.test.ts` that matched setups + active motor (`KeyE`) win #1 across all 4 tracks while mismatched setups genuinely lose.

10. **Wheel-to-Ground Contact & Spring-Damper Suspension Standard**:
   - Always anchor bike roots so the lowest point of both tires (`wheelCenterY - tireOuterRadius`) sits flush on the road surface (`y = roadY`, zero floating gap) and project a dark contact shadow (`y = roadY + 0.015`) directly under both wheels.
   - When compressing front/rear suspension, move the **sprung chassis/rider group downward** (`-compression`) rather than lifting the wheels off the ground; keep wheel hubs planted on `roadY` unless genuinely airborne over a jump ramp.
   - Drive chassis heave, brake dive, and terrain vibration via a damped spring-damper (`k`, `c`, `dt`-clamped) scaled by speed and track surface roughness (smooth asphalt vs. MX offroad gravel), with subtle speed-damped chase-camera micro-shake.
   - **Heroic Bike Scale & Chase-Camera Framing**: Scale racing cyclists uniformly (`BIKE_SCALE = 1.20`) and multiply the tire grounding offset by `BIKE_SCALE` (`+0.028 * 1.20 = +0.0336m`) so tires stay flush at `0.000m` clearance. Keep chase-camera `BASE_FOV = 60°` and cap high-speed + boost FOV at `<= 68°` (`MAX_FOV_KICK = 6°`, boost `+2°`) with tighter follow distance (`CAM_DIST = 3.55m`, `CAM_HEIGHT = 1.75m`, `CAM_LOOK_UP = 0.72m`) so the bike never shrinks at top speed on smartphones.


