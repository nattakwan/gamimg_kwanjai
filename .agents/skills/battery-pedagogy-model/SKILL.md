---
name: battery-pedagogy-model
description: >-
  Unified 8-cell battery engineering & pedagogy model for Gaming Kwanjai
  (Scenes 4–15). Use whenever building or modifying battery pack builders,
  Series/Parallel/Mixed calculators, internal resistance / voltage sag meters,
  motor compatibility checks, or post-race electrical diagnostics.
---

# Battery Engineering & Pedagogy Model (8-Cell Quota)

## 1. Cell & Pack Topology Formulas (S × P ≤ 8)
- **Standard Classroom Cell**: `3.0 V` nominal, `2,000 mAh` capacity, `R_cell = 0.045 Ω`.
- **Nominal Voltage**: `V_nom = S × 3.0 V` (Series adds voltage).
- **Pack Capacity**: `C_pack = P × 2,000 mAh` (Parallel adds capacity).
- **Total Stored Energy**: `E_wh = (V_nom × C_pack) / 1000 = (S × P) × 6.0 Wh` (for 8 cells = `48 Wh`).
- **Internal Resistance**: `R_int = (S / P) × R_cell` (Series increases resistance; Parallel divides it!).
- **Voltage Sag Under Load**: `V_load = V_oc - I × R_int`, with internal heat loss `P_loss = I² × R_int`.

## 2. Motor Compatibility & Safety Guardrails
- **Match (`0.85 ≤ V_nom / V_motor ≤ 1.10`)**: 100% safe & optimal power delivery.
- **Undervoltage (`V_nom < 0.85 × V_motor`)**: Safe but weak (`n_0 ∝ V`, `P ∝ V^1.85`) — allowed to race so students experience low torque/speed firsthand.
- **Overvoltage (`V_nom > 1.10 × V_motor`)**: Danger! Blocks race entry with clear Thai explanation (risk of motor coil overheating / burn-out).

## 3. SVG Battery Pack Schematic Layout (`BatteryPackSvg.tsx`)
- **Serpentine U-Turn Series Wrap (`S > 4` and `P = 1`)**:
  - Limit horizontal cells per row to `4` so the SVG viewBox stays compact (`~680px` wide) and cells never shrink.
  - Row 1 flows left-to-right (`#1 → #2 → #3 → #4`, `−` on left, `+` on right).
  - A short copper **U-Turn series busbar** on the right connects Row 1's last cell (`+`) down into Row 2's first cell (`−`, horizontally flipped so Row 2 flows right-to-left `#5 → #6 → #7 → #8` with `+` exiting cleanly to the `+ V_out` terminal!).
