/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Unified Deterministic Newtonian & Electromechanical E-Bike Physics Engine
 * Designed by ChatGPT/Codex (Lead Architect):
 * - Fixed 120 Hz substep integrator (`FIXED_PHYSICS_DT = 1 / 120`) shared by Player & AI Bots
 * - Real effective mass & reflected rotor inertia (`F = m_eff * a`):
 *   • 6V Eco (200W): lightest (`m_eff = 76.5 kg`) + high gear reduction -> fastest 0–20 km/h & 0–15 m launch
 *   • 12V Sport (450W): balanced (`m_eff = 80.5 kg`) -> strong all-around pace & 1,200 m endurance
 *   • 24V Monster (800W): heavy (`m_eff = 88.5 kg`) + soft current ramp -> heavier launch, highest top speed & +16% climb torque
 */

import type { MotorVoltageRating } from '../types/game';

export const FIXED_PHYSICS_DT = 1 / 120;

const GRAVITY = 9.81;
const AIR_DENSITY = 1.225;
const CDA = 0.34;
const CRR = 0.004;
const RIDER_PLUS_FRAME_KG = 71.0; // 62 kg rider + 9 kg frame

export interface MotorPhysicsSpec {
  readonly ratedVoltage: MotorVoltageRating;
  readonly ratedPowerW: number;
  readonly motorMassKg: number;
  readonly reflectedInertiaKg: number;
  readonly noLoadSpeedMps: number;
  readonly launchForceC: number;
  readonly speedForceGainB: number;
  readonly backEmfK: number;
  readonly copperLossLambda: number;
  readonly softRampBuildSec: number;
  readonly softRampExtraForceN: number;
}

export const MOTOR_PHYSICS_SPECS: Record<MotorVoltageRating, MotorPhysicsSpec> = {
  6: {
    ratedVoltage: 6,
    ratedPowerW: 200,
    motorMassKg: 2.0,
    reflectedInertiaKg: 0.5,
    noLoadSpeedMps: 9.8, // ~35.3 km/h
    launchForceC: 135,   // High gear reduction -> fastest 0-20 km/h launch!
    speedForceGainB: 0,
    backEmfK: 8,
    copperLossLambda: 0.008,
    softRampBuildSec: 0,
    softRampExtraForceN: 0,
  },
  12: {
    ratedVoltage: 12,
    ratedPowerW: 450,
    motorMassKg: 5.0,
    reflectedInertiaKg: 1.5,
    noLoadSpeedMps: 11.4, // ~41.0 km/h
    launchForceC: 48,
    speedForceGainB: 48,
    backEmfK: 5,
    copperLossLambda: 0.014,
    softRampBuildSec: 0,
    softRampExtraForceN: 0,
  },
  24: {
    ratedVoltage: 24,
    ratedPowerW: 800,
    motorMassKg: 11.0,
    reflectedInertiaKg: 3.5,
    noLoadSpeedMps: 13.5, // ~48.6 km/h
    launchForceC: 24,    // Heavy rotor + tall gearing -> slower initial 0-15m launch
    speedForceGainB: 60,
    backEmfK: 5,
    copperLossLambda: 0.036,
    softRampBuildSec: 3.5,
    softRampExtraForceN: 125,
  },
};

export interface EbikeConfig {
  readonly motorRatedVoltage: MotorVoltageRating;
  readonly nominalPackV: number;
  readonly totalCapacityMah: number;
  readonly internalResistanceOhm: number;
  /** Extra battery pack mass beyond standard 8-cell 3.0 kg pack (0 for all standard 8-cell packs) */
  readonly packMassKg?: number;
}

export interface EbikeDynamicState {
  z: number;
  speedMps: number;
  batteryRemainingMah: number;
  driveSeconds: number;
  totalRegeneratedMah: number;
  downhillSavedWh: number;
  hasBatteryExhausted: boolean;
}

export interface EbikeControlInput {
  /** W / ArrowUp / Mobile Drive button held */
  readonly drive: boolean;
  /** Space / Mobile Sprint boost held */
  readonly sprint: boolean;
  /** S / ArrowDown / Mobile Brake held */
  readonly brake: boolean;
  /** E / Mobile Motor Assist toggled ON */
  readonly motorEnabled: boolean;
  /** 0..1 motor throttle scalar (1.0 for player, < 1.0 for calibrated AI bots) */
  readonly throttle?: number;
}

export interface EbikeStepTelemetry {
  readonly humanPowerW: number;
  readonly motorMechPowerW: number;
  readonly motorElecPowerW: number;
  readonly motorCurrentA: number;
  readonly loadedVoltageV: number;
  readonly regenPowerW: number;
  readonly regenCurrentA: number;
  readonly isRegenActive: boolean;
  readonly accelerationMps2: number;
  readonly physicalMassKg: number;
  readonly effectiveMassKg: number;
}

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

/**
 * Single-source-of-truth track slope profile (% grade, e.g. +16 = +16% uphill, -22 = -22% downhill).
 */
export function getTrackSlopePercent(trackId: string, z: number): number {
  if (trackId === 'offroad_downhill') {
    if (z < 65) return -4;
    if (z < 180) return -20;
    if (z < 280) return -22;
    if (z < 380) return 8;
    if (z < 460) return -16;
    if (z < 600) return -9;
    if (z < 720) return -3;
    return 0;
  }
  if (trackId === 'hill_climb') {
    if (z < 100) return 5;
    if (z < 250) return 14;
    if (z < 360) return -9;
    if (z < 510) return 16;
    return -2;
  }
  if (trackId === 'endurance_route') {
    return Math.sin((z / 90) * Math.PI) * 4.5;
  }
  return 0; // flat_sprint
}

/**
 * Compressed classroom race energy time-scale so an 8-cell pack (starting at 50% = 24 Wh)
 * demonstrates real 1P vs 2P/4P capacity depletion across a 1–2 minute race.
 */
export function getTrackEnergyDrainScale(trackId: string): number {
  if (trackId === 'endurance_route') return 2.15;
  if (trackId === 'hill_climb') return 0.90;
  if (trackId === 'offroad_downhill') return 0.65;
  return 0.85;
}

/**
 * Advances one e-bike (Player or AI Bot) by `dt` seconds (recommended `FIXED_PHYSICS_DT = 1/120`).
 * Mutates `state` in place and returns instantaneous electrical & mechanical telemetry.
 */
export function stepEbikePhysics(
  state: EbikeDynamicState,
  config: EbikeConfig,
  input: EbikeControlInput,
  trackId: string,
  dt: number
): EbikeStepTelemetry {
  const motorSpec = MOTOR_PHYSICS_SPECS[config.motorRatedVoltage] ?? MOTOR_PHYSICS_SPECS[12];
  const packMassKg = config.packMassKg ?? 3.0;
  const physicalMassKg = RIDER_PLUS_FRAME_KG + packMassKg + motorSpec.motorMassKg;
  const effectiveMassKg = physicalMassKg + motorSpec.reflectedInertiaKg;

  const slopePct = getTrackSlopePercent(trackId, state.z);
  const grade = slopePct / 100;
  const theta = Math.atan(grade);

  const v = Math.max(0, state.speedMps);
  const safeV = Math.max(v, 0.35);

  // Brake overrides drive and sprint
  const isBraking = input.brake;
  const isDriving = input.drive && !isBraking;
  const isSprinting = input.sprint && !isBraking;

  // Voltage matching (undervoltage reduces both Kv no-load speed and peak power)
  const safeNominalV = Math.max(1.5, config.nominalPackV);
  const voltageRatio = Math.min(1.0, safeNominalV / motorSpec.ratedVoltage);
  const effRatedPowerW = motorSpec.ratedPowerW * Math.pow(voltageRatio, 1.85);
  const effNoLoadSpeedMps = Math.max(2.5, motorSpec.noLoadSpeedMps * voltageRatio);

  // Track uninterrupted powered drive time for 24V Monster soft controller/rotor ramp
  const hasCharge = state.batteryRemainingMah > 2;
  if (!hasCharge && !state.hasBatteryExhausted) {
    state.hasBatteryExhausted = true;
  }

  const motorActiveNow = input.motorEnabled && isDriving && hasCharge;
  if (motorActiveNow) {
    state.driveSeconds += dt;
  } else {
    state.driveSeconds = 0;
  }

  // 1. Electric Motor Force (Torque curve + Power hyperbola + Linear Back-EMF)
  let Fmotor = 0;
  let motorMechPowerW = 0;
  let motorElecPowerW = 0;
  let motorCurrentA = 0;
  let loadedVoltageV = safeNominalV;

  if (motorActiveNow) {
    const throttle = clamp01(input.throttle ?? 1.0);
    const speedRamp = clamp01((v - 3.5) / 2.0);
    const softRamp =
      motorSpec.softRampExtraForceN > 0
        ? motorSpec.softRampExtraForceN * clamp01((state.driveSeconds - motorSpec.softRampBuildSec) / 1.0)
        : 0;

    const Ftorque = (motorSpec.launchForceC + motorSpec.speedForceGainB * speedRamp + softRamp) * voltageRatio;
    const Fpower = effRatedPowerW / Math.max(v, 0.8);
    const Femf =
      ((motorSpec.backEmfK * effRatedPowerW) / effNoLoadSpeedMps) *
      Math.max(0, 1 - v / effNoLoadSpeedMps);

    const requestedForce = throttle * Math.min(Ftorque, Fpower, Femf);

    // Electrical consumption & final-tick partial energy clamping
    const mechW = requestedForce * v;
    const copperW = motorSpec.copperLossLambda * requestedForce * requestedForce;
    const rawElecW = requestedForce > 0 ? (mechW + copperW) / 0.90 : 0;

    const soc = clamp01(state.batteryRemainingMah / Math.max(1, config.totalCapacityMah));
    const openCircuitV = safeNominalV * (0.94 + 0.06 * soc);
    const estCurrentA = rawElecW / Math.max(1.5, openCircuitV);
    // Internal resistance voltage sag & extra I^2*R pack heating on 1P packs
    const sagV = Math.min(openCircuitV * 0.35, estCurrentA * config.internalResistanceOhm * 0.12);
    loadedVoltageV = Math.max(1.2, openCircuitV - sagV);
    const packLossW = estCurrentA * sagV;

    const totalElecW = rawElecW + packLossW;
    const drainScale = getTrackEnergyDrainScale(trackId);
    // Peukert high-C-rate penalty: 1P strings (R_int = 0.35Ω) suffer higher per-cell C-rate capacity loss than 2P/4P
    const peukertFactor = 1.0 + Math.max(0, config.internalResistanceOhm - 0.12) * 1.35;
    const requestedMah = ((totalElecW / safeNominalV) * 1000 * dt * drainScale * peukertFactor) / 3600;

    const fraction = requestedMah > 0 ? Math.min(1, state.batteryRemainingMah / requestedMah) : 1;
    Fmotor = requestedForce * fraction;
    motorMechPowerW = Fmotor * v;
    motorElecPowerW = totalElecW * fraction;
    motorCurrentA = motorElecPowerW / Math.max(1.2, loadedVoltageV);

    state.batteryRemainingMah = Math.max(0, state.batteryRemainingMah - requestedMah * fraction);
    if (state.batteryRemainingMah < 1e-4) {
      state.batteryRemainingMah = 0;
      state.hasBatteryExhausted = true;
    }
  }

  // 2. Human Pedaling & Standing Sprint Force
  // W/ArrowUp = 165 W normal pedaling; Space adds +155 W standing sprint (or 220 W solo burst if pressed alone)
  let humanDriveW = 0;
  if (isDriving && isSprinting) {
    humanDriveW = 320;
  } else if (isDriving) {
    humanDriveW = 165;
  } else if (isSprinting) {
    humanDriveW = 240;
  }
  const Fhuman = humanDriveW > 0 ? Math.min(175, humanDriveW / Math.max(safeV, 1.4)) : 0;

  // 3. Resistive Forces & KERS Regenerative Braking (uses part of Fbrake — no double-braking)
  const Fdrag = 0.5 * AIR_DENSITY * CDA * v * v;
  // Bekker-Wong loose-gravel sinkage & bulldozing resistance on MX Offroad Downhill (DeepSeek V4 Pro)
  let effectiveCrr = CRR;
  if (trackId === 'offroad_downhill') {
    const excessMassKg = Math.max(0, physicalMassKg - 76.0);
    effectiveCrr = 0.012 + 0.00125 * excessMassKg * excessMassKg * (1 + 0.05 * v);
    // Loose gravel rear-tire traction limit (excessive heavy-motor torque wheelspins)
    if (Fmotor > 58) {
      Fmotor = 58 + (Fmotor - 58) * 0.25;
    }
  }
  const Froll = effectiveCrr * physicalMassKg * GRAVITY * Math.cos(theta);
  const Fgravity = physicalMassKg * GRAVITY * Math.sin(theta);
  const Fbrake = isBraking ? 220 : 0;

  let regenPowerW = 0;
  let regenCurrentA = 0;
  let isRegenActive = false;
  if (isBraking && v >= 1.2) {
    const slopeBonus = slopePct < -3 ? 1.25 : 0.85;
    regenPowerW = Math.min(210, Math.round(0.52 * Fbrake * v * slopeBonus));
    regenCurrentA = regenPowerW / safeNominalV;
    const rechargeMah = (regenCurrentA * 1000 * dt * 0.85) / 3600;
    state.batteryRemainingMah = Math.min(config.totalCapacityMah, state.batteryRemainingMah + rechargeMah);
    state.totalRegeneratedMah += rechargeMah;
    isRegenActive = regenPowerW > 5;
  }

  if (slopePct < 0 && !motorActiveNow && v > 2.5) {
    state.downhillSavedWh += (motorSpec.ratedPowerW * 0.35 * dt) / 3600;
  }

  // 4. Newtonian Acceleration & Integration
  const netForceN = Fhuman + Fmotor - Fdrag - Froll - Fgravity - Fbrake;
  const accelerationMps2 = netForceN / effectiveMassKg;

  state.speedMps = Math.max(0, v + accelerationMps2 * dt);
  state.z += state.speedMps * dt;

  return {
    humanPowerW: Math.round(humanDriveW),
    motorMechPowerW: Math.round(motorMechPowerW),
    motorElecPowerW: Math.round(motorElecPowerW),
    motorCurrentA: Number(motorCurrentA.toFixed(2)),
    loadedVoltageV: Number(loadedVoltageV.toFixed(2)),
    regenPowerW,
    regenCurrentA: Number(regenCurrentA.toFixed(2)),
    isRegenActive,
    accelerationMps2,
    physicalMassKg,
    effectiveMassKg,
  };
}
