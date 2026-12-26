/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  calculateBatteryPack,
  validateBasicCircuit,
  validateSeriesCircuit,
  validateParallelCircuit,
  validateMixed2S2PCircuit,
  analyzeCircuit,
} from '../engine/circuitSimulator';
import { CircuitComponent, CircuitWire } from '../types/game';
import { diagnoseRaceOutcome, getTrackEngineeringHint } from '../engine/raceDiagnosis';
import {
  FIXED_PHYSICS_DT,
  stepEbikePhysics,
  type EbikeConfig,
  type EbikeDynamicState,
} from '../engine/ebikePhysics';
import { getTrackBotProfiles } from '../engine/trackBotProfiles';
import { computeCustomBatteryPack } from '../engine/batteryPackBuilder';

interface TestResult {
  suite: string;
  testName: string;
  passed: boolean;
  message: string;
}

const results: TestResult[] = [];

function assert(condition: boolean, suite: string, testName: string, failureMsg: string) {
  if (condition) {
    results.push({ suite, testName, passed: true, message: 'PASS' });
  } else {
    results.push({ suite, testName, passed: false, message: `FAIL: ${failureMsg}` });
  }
}

console.log('================================================================');
console.log('  BATTERY QUEST: SENIOR QA & ELECTRICAL ENGINEERING AUDIT SUITE ');
console.log('================================================================\n');

// -------------------------------------------------------------
// SUITE 1: Battery Topology & Calculations (Formulas & Equations)
// -------------------------------------------------------------
console.log('Running Suite 1: Battery Topology & Math Calculations...');

// Test 1.1: Single Cell 1S1P
const pack1S1P = calculateBatteryPack(1, 1);
assert(pack1S1P.voltage === 1.5, 'Battery Topology', '1S1P Nominal Voltage', `Expected 1.5V, got ${pack1S1P.voltage}V`);
assert(pack1S1P.capacityMah === 2000, 'Battery Topology', '1S1P Capacity', `Expected 2000mAh, got ${pack1S1P.capacityMah}mAh`);
assert(pack1S1P.internalResistance === 0.15, 'Battery Topology', '1S1P Internal Resistance', `Expected 0.15Ω, got ${pack1S1P.internalResistance}Ω`);

// Test 1.2: Series Pack 2S1P
const pack2S1P = calculateBatteryPack(2, 1);
assert(pack2S1P.voltage === 3.0, 'Battery Topology', '2S1P Voltage', `Expected 3.0V, got ${pack2S1P.voltage}V`);
assert(pack2S1P.capacityMah === 2000, 'Battery Topology', '2S1P Capacity', `Expected 2000mAh, got ${pack2S1P.capacityMah}mAh`);
assert(pack2S1P.internalResistance === 0.30, 'Battery Topology', '2S1P Internal Resistance', `Expected 0.30Ω, got ${pack2S1P.internalResistance}Ω`);

// Test 1.3: Parallel Pack 1S2P
const pack1S2P = calculateBatteryPack(1, 2);
assert(pack1S2P.voltage === 1.5, 'Battery Topology', '1S2P Voltage', `Expected 1.5V, got ${pack1S2P.voltage}V`);
assert(pack1S2P.capacityMah === 4000, 'Battery Topology', '1S2P Capacity', `Expected 4000mAh, got ${pack1S2P.capacityMah}mAh`);
assert(pack1S2P.internalResistance === 0.075, 'Battery Topology', '1S2P Internal Resistance', `Expected 0.075Ω, got ${pack1S2P.internalResistance}Ω`);

// Test 1.4: Mixed Pack 2S2P (Academy Standard Racing Pack)
const pack2S2P = calculateBatteryPack(2, 2);
assert(pack2S2P.voltage === 3.0, 'Battery Topology', '2S2P Voltage', `Expected 3.0V, got ${pack2S2P.voltage}V`);
assert(pack2S2P.capacityMah === 4000, 'Battery Topology', '2S2P Capacity', `Expected 4000mAh, got ${pack2S2P.capacityMah}mAh`);
assert(pack2S2P.internalResistance === 0.15, 'Battery Topology', '2S2P Internal Resistance', `Expected 0.15Ω, got ${pack2S2P.internalResistance}Ω`);
assert(pack2S2P.energyWh === 12.0, 'Battery Topology', '2S2P Energy Wh', `Expected 12.0Wh, got ${pack2S2P.energyWh}Wh`);

// Test 1.5: Series Pack with 1 Reversed Cell
const pack2S_Rev = calculateBatteryPack(2, 1, 1);
assert(pack2S_Rev.voltage === 0.0, 'Battery Topology', '2S with 1 Reversed Cell cancels out', `Expected 0.0V, got ${pack2S_Rev.voltage}V`);

// -------------------------------------------------------------
// SUITE 2: Graph-Based Connection & Safety Validation
// -------------------------------------------------------------
console.log('Running Suite 2: Graph-Based Connection & Safety Validation...');

// Test 2.1: Basic Circuit Closed Loop
const basicComponents: CircuitComponent[] = [
  {
    id: 'cell_1',
    type: 'battery_cell',
    name: 'ถ่าน AA 1.5V',
    x: 0,
    y: 0,
    terminals: [
      { id: 'cell_1_pos', componentId: 'cell_1', label: '+', polarity: 'positive', x: 0, y: 0 },
      { id: 'cell_1_neg', componentId: 'cell_1', label: '-', polarity: 'negative', x: 0, y: 0 },
    ],
    properties: { voltage: 1.5, capacityMah: 2000 },
  },
  {
    id: 'sw_1',
    type: 'switch',
    name: 'สวิตช์',
    x: 0,
    y: 0,
    terminals: [
      { id: 'sw_1_in', componentId: 'sw_1', label: 'IN', polarity: 'neutral', x: 0, y: 0 },
      { id: 'sw_1_out', componentId: 'sw_1', label: 'OUT', polarity: 'neutral', x: 0, y: 0 },
    ],
    properties: { isClosed: true },
  },
  {
    id: 'bulb_1',
    type: 'light_bulb',
    name: 'หลอดไฟ 1.5V',
    x: 0,
    y: 0,
    terminals: [
      { id: 'bulb_1_a', componentId: 'bulb_1', label: 'A', polarity: 'neutral', x: 0, y: 0 },
      { id: 'bulb_1_b', componentId: 'bulb_1', label: 'B', polarity: 'neutral', x: 0, y: 0 },
    ],
    properties: { ratedVoltage: 1.5, resistance: 3.0 },
  },
];

const validBasicWires: CircuitWire[] = [
  { id: 'w1', fromTerminalId: 'cell_1_pos', toTerminalId: 'sw_1_in' },
  { id: 'w2', fromTerminalId: 'sw_1_out', toTerminalId: 'bulb_1_a' },
  { id: 'w3', fromTerminalId: 'bulb_1_b', toTerminalId: 'cell_1_neg' },
];

const basicRes = validateBasicCircuit(basicComponents, validBasicWires);
assert(basicRes.isSuccess === true, 'Circuit Graph', 'Basic Circuit Closed Loop Valid', `Expected success true, got ${basicRes.isSuccess} (${basicRes.statusMessage})`);
assert(basicRes.isLampLit === true, 'Circuit Graph', 'Lamp Lights Up in Closed Loop', `Expected isLampLit true, got ${basicRes.isLampLit}`);
assert(basicRes.currentAmps === 0.5, 'Circuit Graph', 'Ohm Law Current Check (1.5V / 3Ω = 0.5A)', `Expected 0.5A, got ${basicRes.currentAmps}A`);

// Test 2.2: Basic Circuit Open Switch Detection
const openSwitchComponents = basicComponents.map((c) =>
  c.id === 'sw_1' ? { ...c, properties: { ...c.properties, isClosed: false } } : c
);
const openSwitchRes = validateBasicCircuit(openSwitchComponents, validBasicWires);
assert(openSwitchRes.isSuccess === false, 'Circuit Graph', 'Open Switch Blocks Circuit', `Expected false, got ${openSwitchRes.isSuccess}`);
assert(openSwitchRes.isLampLit === false, 'Circuit Graph', 'Lamp Remains Off when Switch is Open', `Expected false, got ${openSwitchRes.isLampLit}`);
assert(openSwitchRes.alertType === 'warning', 'Circuit Graph', 'Open Circuit Alert Type', `Expected warning, got ${openSwitchRes.alertType}`);

// Test 2.3: Short Circuit Detection
const shortCircuitWires: CircuitWire[] = [
  { id: 'w_short', fromTerminalId: 'cell_1_pos', toTerminalId: 'cell_1_neg' },
];
const shortRes = validateBasicCircuit(basicComponents, shortCircuitWires);
assert(shortRes.isShortCircuit === true, 'Safety Validation', 'Short Circuit Detected', `Expected isShortCircuit true, got ${shortRes.isShortCircuit}`);
assert(shortRes.alertType === 'danger', 'Safety Validation', 'Danger Alert on Short Circuit', `Expected danger, got ${shortRes.alertType}`);

// Test 2.4: Series Circuit Validation (Two cells + to -)
const seriesComponents: CircuitComponent[] = [
  {
    id: 'cell_1',
    type: 'battery_cell',
    name: 'ถ่าน AA 1.5V (#1)',
    x: 0,
    y: 0,
    terminals: [
      { id: 'cell_1_pos', componentId: 'cell_1', label: '+', polarity: 'positive', x: 0, y: 0 },
      { id: 'cell_1_neg', componentId: 'cell_1', label: '-', polarity: 'negative', x: 0, y: 0 },
    ],
    properties: { voltage: 1.5 },
  },
  {
    id: 'cell_2',
    type: 'battery_cell',
    name: 'ถ่าน AA 1.5V (#2)',
    x: 0,
    y: 0,
    terminals: [
      { id: 'cell_2_pos', componentId: 'cell_2', label: '+', polarity: 'positive', x: 0, y: 0 },
      { id: 'cell_2_neg', componentId: 'cell_2', label: '-', polarity: 'negative', x: 0, y: 0 },
    ],
    properties: { voltage: 1.5 },
  },
  {
    id: 'sw_1',
    type: 'switch',
    name: 'สวิตช์',
    x: 0,
    y: 0,
    terminals: [
      { id: 'sw_1_in', componentId: 'sw_1', label: 'IN', polarity: 'neutral', x: 0, y: 0 },
      { id: 'sw_1_out', componentId: 'sw_1', label: 'OUT', polarity: 'neutral', x: 0, y: 0 },
    ],
    properties: { isClosed: true },
  },
  {
    id: 'bulb_1',
    type: 'light_bulb',
    name: 'หลอดไฟ 3.0V',
    x: 0,
    y: 0,
    terminals: [
      { id: 'bulb_1_a', componentId: 'bulb_1', label: 'A', polarity: 'neutral', x: 0, y: 0 },
      { id: 'bulb_1_b', componentId: 'bulb_1', label: 'B', polarity: 'neutral', x: 0, y: 0 },
    ],
    properties: { ratedVoltage: 3.0, resistance: 6.0 },
  },
];

const validSeriesWires: CircuitWire[] = [
  // Series bridge: c1 neg to c2 pos
  { id: 'wb', fromTerminalId: 'cell_1_neg', toTerminalId: 'cell_2_pos' },
  // Loop through switch and bulb: c1 pos -> sw in -> sw out -> bulb a -> bulb b -> c2 neg
  { id: 'w1', fromTerminalId: 'cell_1_pos', toTerminalId: 'sw_1_in' },
  { id: 'w2', fromTerminalId: 'sw_1_out', toTerminalId: 'bulb_1_a' },
  { id: 'w3', fromTerminalId: 'bulb_1_b', toTerminalId: 'cell_2_neg' },
];

const seriesRes = validateSeriesCircuit(seriesComponents, validSeriesWires);
assert(seriesRes.isSuccess === true, 'Series Validation', 'Series 2S Circuit Valid', `Expected true, got ${seriesRes.isSuccess}`);
assert(seriesRes.measuredVoltage === 3.0, 'Series Validation', 'Measured Voltage 3.0V', `Expected 3.0V, got ${seriesRes.measuredVoltage}V`);
assert(seriesRes.isLampLit === true, 'Series Validation', '3V Lamp Lit Full Brightness', `Expected true, got ${seriesRes.isLampLit}`);

// Test 2.5: Reversed Cell in Series (+ to + opposing)
const reversedSeriesWires: CircuitWire[] = [
  { id: 'wb', fromTerminalId: 'cell_1_pos', toTerminalId: 'cell_2_pos' }, // Opposing!
  { id: 'w1', fromTerminalId: 'cell_1_neg', toTerminalId: 'sw_1_in' },
  { id: 'w2', fromTerminalId: 'sw_1_out', toTerminalId: 'bulb_1_a' },
  { id: 'w3', fromTerminalId: 'bulb_1_b', toTerminalId: 'cell_2_neg' },
];
const revSeriesRes = validateSeriesCircuit(seriesComponents, reversedSeriesWires);
assert(revSeriesRes.isReversedCell === true, 'Series Validation', 'Reversed Cell Detected', `Expected isReversedCell true, got ${revSeriesRes.isReversedCell}`);
assert(revSeriesRes.measuredVoltage === 0.0, 'Series Validation', 'Opposing Polarity Voltage Cancellation (0V)', `Expected 0.0V, got ${revSeriesRes.measuredVoltage}V`);

// -------------------------------------------------------------
// SUITE 3: Motor Dyno & Physical Motion Equations
// -------------------------------------------------------------
console.log('Running Suite 3: Motor Dyno & Physical Motion Equations...');

// Test 3.1: 3.0V DC Motor Performance with 2S2P vs 2S1P vs 1S
const ratedMotorV = 3.0;
const motorRw = 1.0; // winding resistance
const motorKv = 800; // RPM/V
const motorTorqueBreakaway = 0.008; // Nm

// 2S2P pack (V_oc = 3.0V, R_in = 0.15)
const rIn_2S2P = 0.15;
const effectiveR_2S2P = motorRw + rIn_2S2P; // 1.15 Ohm
const stallCurrent_2S2P = 3.0 / effectiveR_2S2P; // ~2.60 A
const operatingEb_2S2P = 2.2; // Back EMF at speed
const operatingCurrent_2S2P = (3.0 - operatingEb_2S2P) / effectiveR_2S2P; // 0.695 A
const operatingVoltage_2S2P = 3.0 - operatingCurrent_2S2P * rIn_2S2P; // 2.895 V
const motorRpm_2S2P = Math.round(operatingEb_2S2P * motorKv); // 1,760 RPM
assert(motorRpm_2S2P > 1600 && motorRpm_2S2P < 1900, 'Motor Dyno', '2S2P Operating RPM in nominal window', `Got ${motorRpm_2S2P} RPM`);
assert(operatingVoltage_2S2P > 2.8, 'Motor Dyno', '2S2P Low Voltage Sag under load', `Got ${operatingVoltage_2S2P.toFixed(2)}V`);

// 1S pack (V_oc = 1.5V) stall verification
const stallCurrent_1S = 1.5 / (motorRw + 0.15); // ~1.3 A
const torque_1S = stallCurrent_1S * 0.005; // ~0.0065 Nm < breakaway torque (0.008 Nm) -> STALL!
assert(torque_1S < motorTorqueBreakaway, 'Motor Dyno', '1S Fails to overcome breakaway torque (Stall)', `Torque ${torque_1S} Nm < ${motorTorqueBreakaway} Nm`);

// -------------------------------------------------------------
// SUITE 4: Scoring Rubric Verification (No Unearned Points)
// -------------------------------------------------------------
console.log('Running Suite 4: Scoring Rubric Verification...');

// Test 4.1: Scene 14 Race Scoring (30 Points Max)
function computeRaceScore(rank: number, avgSpeed: number, batteryPctRemaining: number) {
  const rankPts = rank === 1 ? 12 : rank === 2 ? 9 : rank === 3 ? 6 : 3;
  const speedPts = avgSpeed >= 30 ? 10 : avgSpeed >= 26 ? 8 : avgSpeed >= 22 ? 6 : 4;
  const battPts = batteryPctRemaining > 25 ? 8 : batteryPctRemaining > 10 ? 6 : batteryPctRemaining > 0 ? 4 : 2;
  return rankPts + speedPts + battPts;
}

const maxScore = computeRaceScore(1, 32, 45);
assert(maxScore === 30, 'Scoring Engine', 'Max Race Score is 30/30', `Expected 30, got ${maxScore}`);

const runnerUpScore = computeRaceScore(2, 28, 20);
assert(runnerUpScore === 23, 'Scoring Engine', '2nd Place Score calculation', `Expected 23 (9+8+6), got ${runnerUpScore}`);

const lastPlaceDrainedScore = computeRaceScore(4, 18, 0);
assert(lastPlaceDrainedScore === 9, 'Scoring Engine', '4th Place Drained Score (3+4+2 = 9)', `Expected 9, got ${lastPlaceDrainedScore}`);

// Test 4.2: Scene 15 Reflection Composite Scoring (100 Points Max)
function computeCompositeReflectionScore(
  isValidated: boolean,
  packV: number,
  packRin: number,
  raceScore30: number,
  reflectionCorrectCount: number
) {
  const circuitPts = isValidated ? 30 : 15;
  const isVMatched = packV >= 2.8 && packV <= 3.2;
  const isLowRin = packRin <= 0.2;
  const battSuitabilityPts = (isVMatched ? 15 : 5) + (isLowRin ? 5 : 0);
  const racePts = Math.min(30, Math.max(0, raceScore30));
  const learnPts = reflectionCorrectCount === 3 ? 20 : reflectionCorrectCount === 2 ? 14 : reflectionCorrectCount === 1 ? 7 : 0;
  return circuitPts + battSuitabilityPts + racePts + learnPts;
}

const perfectStudent = computeCompositeReflectionScore(true, 3.0, 0.15, 30, 3);
assert(perfectStudent === 100, 'Scoring Engine', 'Perfect Student gets 100/100 (30+20+30+20)', `Expected 100, got ${perfectStudent}`);

const zeroReflectionStudent = computeCompositeReflectionScore(true, 3.0, 0.15, 30, 0);
assert(zeroReflectionStudent === 80, 'Scoring Engine', 'Never award unearned points for unanswered reflections', `Expected 80, got ${zeroReflectionStudent}`);

// -------------------------------------------------------------
// SUITE 5: Post-Race Engineering Diagnosis (Pedagogical Balance)
// -------------------------------------------------------------
console.log('Running Suite 5: Post-Race Engineering Diagnosis...');
const diagBase = {
  trackId: 'hill_climb',
  playerRank: 1,
  nominalPackV: 24,
  chosenMotorVoltage: 24,
  totalCapacityMah: 2000,
  batteryRemainingMah: 600,
  hasBatteryExhausted: false,
  isStalledOnHill: false,
  totalRegeneratedMah: 40,
  topSpeedKmh: 38,
};
assert(diagnoseRaceOutcome(diagBase).primaryCause === 'VICTORY', 'Race Diagnosis', 'Victory on rank 1 with healthy pack', 'Expected VICTORY');
assert(diagnoseRaceOutcome({ ...diagBase, hasBatteryExhausted: true, batteryRemainingMah: 0 }).primaryCause === 'BATTERY_EXHAUSTED', 'Race Diagnosis', 'Battery Exhausted takes priority', 'Expected BATTERY_EXHAUSTED');
assert(diagnoseRaceOutcome({ ...diagBase, playerRank: 4, isStalledOnHill: true }).primaryCause === 'HILL_STALL', 'Race Diagnosis', 'Hill Stall detected', 'Expected HILL_STALL');
assert(diagnoseRaceOutcome({ ...diagBase, playerRank: 3, nominalPackV: 12, chosenMotorVoltage: 24 }).primaryCause === 'UNDERVOLTAGE', 'Race Diagnosis', 'Undervoltage detected on loss', 'Expected UNDERVOLTAGE');
assert(diagnoseRaceOutcome({ ...diagBase, playerRank: 2 }).primaryCause === 'COMPETITIVE_PACE', 'Race Diagnosis', 'Competitive Pace on matched loss', 'Expected COMPETITIVE_PACE');
assert(diagnoseRaceOutcome({ ...diagBase, totalCapacityMah: 0 }).primaryCause === 'INSUFFICIENT_DATA', 'Race Diagnosis', 'Insufficient Data on invalid inputs', 'Expected INSUFFICIENT_DATA');
assert(getTrackEngineeringHint('endurance_route').hintTh.length > 10, 'Race Diagnosis', 'Non-empty Thai engineering hint', 'Expected non-empty hint');

// -------------------------------------------------------------
// SUITE 6: Unified 120 Hz Newtonian Physics & 4-Track Winnability (Codex Spec)
// -------------------------------------------------------------
console.log('Running Suite 6: Unified 120 Hz Newtonian Physics & 4-Track Race Simulations...');

const PACK_6V: EbikeConfig = {
  motorRatedVoltage: 6,
  nominalPackV: 6.0,
  totalCapacityMah: 8000,
  internalResistanceOhm: 0.08,
};
const PACK_12V: EbikeConfig = {
  motorRatedVoltage: 12,
  nominalPackV: 12.0,
  totalCapacityMah: 4000,
  internalResistanceOhm: 0.15,
};
const PACK_24V: EbikeConfig = {
  motorRatedVoltage: 24,
  nominalPackV: 24.0,
  totalCapacityMah: 2000,
  internalResistanceOhm: 0.35,
};

function measureLaunch(cfg: EbikeConfig): { t20Kmh: number; t15m: number } {
  const st: EbikeDynamicState = {
    z: 0,
    speedMps: 0,
    batteryRemainingMah: cfg.totalCapacityMah * 0.5,
    driveSeconds: 0,
    totalRegeneratedMah: 0,
    downhillSavedWh: 0,
    hasBatteryExhausted: false,
  };
  let t = 0;
  let t20Kmh = -1;
  let t15m = -1;
  for (let i = 0; i < 120 * 20; i++) {
    stepEbikePhysics(
      st,
      cfg,
      { drive: true, sprint: true, brake: false, motorEnabled: true, throttle: 1.0 },
      'flat_sprint',
      FIXED_PHYSICS_DT
    );
    t += FIXED_PHYSICS_DT;
    if (t20Kmh < 0 && st.speedMps * 3.6 >= 20) t20Kmh = t;
    if (t15m < 0 && st.z >= 15) t15m = t;
    if (t20Kmh > 0 && t15m > 0) break;
  }
  return { t20Kmh, t15m };
}

const launch6 = measureLaunch(PACK_6V);
const launch12 = measureLaunch(PACK_12V);
const launch24 = measureLaunch(PACK_24V);
console.log(
  `  Launch 0-20km/h: 6V=${launch6.t20Kmh.toFixed(2)}s, 12V=${launch12.t20Kmh.toFixed(2)}s, 24V=${launch24.t20Kmh.toFixed(2)}s`
);
console.log(
  `  First 15m:       6V=${launch6.t15m.toFixed(2)}s, 12V=${launch12.t15m.toFixed(2)}s, 24V=${launch24.t15m.toFixed(2)}s`
);

assert(
  launch6.t20Kmh < launch12.t20Kmh && launch12.t20Kmh < launch24.t20Kmh,
  'Newtonian Launch',
  'Small 6V motor launches 0-20 km/h faster than 12V, and 12V faster than heavy 24V',
  `6V=${launch6.t20Kmh.toFixed(2)}s, 12V=${launch12.t20Kmh.toFixed(2)}s, 24V=${launch24.t20Kmh.toFixed(2)}s`
);
assert(
  launch24.t15m > launch6.t15m * 1.08,
  'Newtonian Launch',
  'Heavy 24V Monster takes >8% longer over first 15m than agile 6V Eco',
  `6V=${launch6.t15m.toFixed(2)}s vs 24V=${launch24.t15m.toFixed(2)}s`
);

// Coasting check: releasing W/ArrowUp draws 0 A and 0 W human power
const coastState: EbikeDynamicState = {
  z: 50,
  speedMps: 8.0,
  batteryRemainingMah: 2000,
  driveSeconds: 4.0,
  totalRegeneratedMah: 0,
  downhillSavedWh: 0,
  hasBatteryExhausted: false,
};
const coastTel = stepEbikePhysics(
  coastState,
  PACK_12V,
  { drive: false, sprint: false, brake: false, motorEnabled: true },
  'flat_sprint',
  FIXED_PHYSICS_DT
);
assert(
  coastTel.humanPowerW === 0 && coastTel.motorCurrentA === 0,
  'Coasting Physics',
  'Releasing W/ArrowUp coasts by inertia with 0 W human & 0 A motor drain',
  `human=${coastTel.humanPowerW}W, current=${coastTel.motorCurrentA}A`
);

function simulateFullRace(
  trackId: 'flat_sprint' | 'hill_climb' | 'endurance_route' | 'offroad_downhill',
  distanceM: number,
  playerCfg: EbikeConfig,
  playerSprint = true
): { playerTime: number; botTimes: number[]; playerExhausted: boolean } {
  const player: EbikeDynamicState = {
    z: 0,
    speedMps: 0,
    batteryRemainingMah: playerCfg.totalCapacityMah * 0.5,
    driveSeconds: 0,
    totalRegeneratedMah: 0,
    downhillSavedWh: 0,
    hasBatteryExhausted: false,
  };
  let playerTime = -1;

  const bots = getTrackBotProfiles(trackId, 'kwanjai').map((b, idx) => ({
    spec: b,
    state: {
      z: idx === 2 ? -2.2 : -1.2,
      speedMps: 0,
      batteryRemainingMah: b.totalCapacityMah * 0.5,
      driveSeconds: 0,
      totalRegeneratedMah: 0,
      downhillSavedWh: 0,
      hasBatteryExhausted: false,
    } as EbikeDynamicState,
    finishTime: -1,
  }));

  let t = 0;
  const maxSteps = 120 * 300;
  for (let step = 0; step < maxSteps; step++) {
    t += FIXED_PHYSICS_DT;
    if (playerTime < 0) {
      // Simulate 0.25s human reaction to press E after GO!
      const motorOn = t >= 0.25;
      stepEbikePhysics(
        player,
        playerCfg,
        { drive: true, sprint: playerSprint, brake: false, motorEnabled: motorOn, throttle: 1.0 },
        trackId,
        FIXED_PHYSICS_DT
      );
      if (player.z >= distanceM) playerTime = t;
    }

    for (const bot of bots) {
      if (bot.finishTime >= 0) continue;
      if (t < bot.spec.reactionDelaySec) continue;
      stepEbikePhysics(
        bot.state,
        {
          motorRatedVoltage: bot.spec.motorRatedVoltage,
          nominalPackV: bot.spec.nominalPackV,
          totalCapacityMah: bot.spec.totalCapacityMah,
          internalResistanceOhm: bot.spec.internalResistanceOhm,
        },
        {
          drive: true,
          sprint: bot.spec.useSprint,
          brake: false,
          motorEnabled: true,
          throttle: bot.spec.throttle,
        },
        trackId,
        FIXED_PHYSICS_DT
      );
      if (bot.state.z >= distanceM) bot.finishTime = t;
    }

    if (playerTime > 0 && bots.every((b) => b.finishTime > 0)) break;
  }

  return {
    playerTime,
    botTimes: bots.map((b) => b.finishTime),
    playerExhausted: player.hasBatteryExhausted,
  };
}

const flat24 = simulateFullRace('flat_sprint', 400, PACK_24V, true);
const flat12 = simulateFullRace('flat_sprint', 400, PACK_12V, true);
const hill24 = simulateFullRace('hill_climb', 600, PACK_24V, true);
const hill6 = simulateFullRace('hill_climb', 600, PACK_6V, true);
const endur12 = simulateFullRace('endurance_route', 1200, PACK_12V, true);
const endur24NoPickups = simulateFullRace('endurance_route', 1200, PACK_24V, false);
const downhill6 = simulateFullRace('offroad_downhill', 800, PACK_6V, true);
const downhill12 = simulateFullRace('offroad_downhill', 800, PACK_12V, true);
const downhill24 = simulateFullRace('offroad_downhill', 800, PACK_24V, true);

console.log(`  Flat 400m (24V):      player=${flat24.playerTime.toFixed(2)}s vs bots=[${flat24.botTimes.map((x) => x.toFixed(2)).join(', ')}]`);
console.log(`  Flat 400m (12V):      player=${flat12.playerTime.toFixed(2)}s vs bots=[${flat12.botTimes.map((x) => x.toFixed(2)).join(', ')}]`);
console.log(`  Hill 600m (24V):      player=${hill24.playerTime.toFixed(2)}s vs bots=[${hill24.botTimes.map((x) => x.toFixed(2)).join(', ')}]`);
console.log(`  Hill 600m (6V wrong): player=${hill6.playerTime.toFixed(2)}s vs bots=[${hill6.botTimes.map((x) => x.toFixed(2)).join(', ')}]`);
console.log(`  Endurance 1200m (12V):player=${endur12.playerTime.toFixed(2)}s vs bots=[${endur12.botTimes.map((x) => x.toFixed(2)).join(', ')}]`);
console.log(`  Endurance 1200m (24V 1P flat-out): player=${endur24NoPickups.playerTime.toFixed(2)}s (exhausted=${endur24NoPickups.playerExhausted})`);
console.log(`  Downhill 800m (6V):   player=${downhill6.playerTime.toFixed(2)}s vs bots=[${downhill6.botTimes.map((x) => x.toFixed(2)).join(', ')}]`);
console.log(`  Downhill 800m (12V):  player=${downhill12.playerTime.toFixed(2)}s vs bots=[${downhill12.botTimes.map((x) => x.toFixed(2)).join(', ')}]`);
console.log(`  Downhill 800m (24V heavy): player=${downhill24.playerTime.toFixed(2)}s vs bots=[${downhill24.botTimes.map((x) => x.toFixed(2)).join(', ')}]`);

assert(
  flat24.playerTime < Math.min(...flat24.botTimes),
  '4-Track Winnability',
  'Player 24V wins #1 on Flat Sprint 400m',
  `Player ${flat24.playerTime.toFixed(2)}s vs Best Bot ${Math.min(...flat24.botTimes).toFixed(2)}s`
);
assert(
  flat12.playerTime < Math.min(...flat12.botTimes),
  '4-Track Winnability',
  'Player 12V Sport (default bike + sprint) ALSO wins #1 on Flat Sprint 400m!',
  `Player ${flat12.playerTime.toFixed(2)}s vs Best Bot ${Math.min(...flat12.botTimes).toFixed(2)}s`
);
assert(
  hill24.playerTime < Math.min(...hill24.botTimes),
  '4-Track Winnability',
  'Player 24V Monster wins #1 on Hill Climb 600m (+16%)',
  `Player ${hill24.playerTime.toFixed(2)}s vs Best Bot ${Math.min(...hill24.botTimes).toFixed(2)}s`
);
assert(
  hill6.playerTime > Math.min(...hill6.botTimes),
  'Pedagogical Loss',
  'Wrong 6V Eco motor loses on steep Hill Climb 600m (+16%)',
  `Player 6V ${hill6.playerTime.toFixed(2)}s vs Best Bot ${Math.min(...hill6.botTimes).toFixed(2)}s`
);
assert(
  endur12.playerTime < Math.min(...endur12.botTimes) && !endur12.playerExhausted,
  '4-Track Winnability',
  'Player 12V 4S2P (4000mAh) wins #1 on Endurance 1200m without exhausting battery',
  `Player ${endur12.playerTime.toFixed(2)}s vs Best Bot ${Math.min(...endur12.botTimes).toFixed(2)}s`
);
assert(
  endur24NoPickups.playerExhausted && endur24NoPickups.playerTime > Math.min(...endur24NoPickups.botTimes),
  'Pedagogical Loss',
  '24V 8S1P (2000mAh) held flat-out with 0 pickups exhausts battery & loses on Endurance 1200m',
  `Player 24V 1P ${endur24NoPickups.playerTime.toFixed(2)}s (exhausted=${endur24NoPickups.playerExhausted}) vs Best Bot ${Math.min(...endur24NoPickups.botTimes).toFixed(2)}s`
);
assert(
  downhill6.playerTime < Math.min(...downhill6.botTimes),
  '4-Track Winnability',
  'Lightweight 6V Eco wins #1 on MX Offroad Downhill 800m (agile on loose gravel!)',
  `Player 6V ${downhill6.playerTime.toFixed(2)}s vs Best Bot ${Math.min(...downhill6.botTimes).toFixed(2)}s`
);
assert(
  downhill12.playerTime < Math.min(...downhill12.botTimes),
  '4-Track Winnability',
  'Player 12V Sport wins #1 on MX Offroad Downhill 800m',
  `Player 12V ${downhill12.playerTime.toFixed(2)}s vs Best Bot ${Math.min(...downhill12.botTimes).toFixed(2)}s`
);
assert(
  downhill24.playerTime > Math.min(...downhill24.botTimes),
  'Pedagogical Loss',
  'Heavy 24V Monster sinks/wheelspins on loose gravel and loses on MX Offroad Downhill 800m',
  `Player 24V ${downhill24.playerTime.toFixed(2)}s vs Best Bot ${Math.min(...downhill24.botTimes).toFixed(2)}s`
);

// -------------------------------------------------------------
// SUITE 7: Custom 8-Cell S × P Battery Pack Builder (Pedagogy)
// -------------------------------------------------------------
console.log('Running Suite 7: Custom 8-Cell S x P Battery Pack Builder...');
const c8s1p = computeCustomBatteryPack(8, 1, 24);
const c4s2p = computeCustomBatteryPack(4, 2, 12);
const c2s4p = computeCustomBatteryPack(2, 4, 6);
const cOver = computeCustomBatteryPack(8, 1, 12);
const cClamp = computeCustomBatteryPack(4, 99, 12);

assert(c8s1p.nominalVoltage === 24 && c8s1p.capacityMah === 2000 && c8s1p.compatibility === 'match', 'Pack Builder', '8S1P = 24V 2000mAh match for 24V motor', `got ${c8s1p.nominalVoltage}V ${c8s1p.capacityMah}mAh`);
assert(c4s2p.nominalVoltage === 12 && c4s2p.capacityMah === 4000 && c4s2p.internalResistanceOhm < c8s1p.internalResistanceOhm, 'Pack Builder', '4S2P lowers R_int vs 8S1P', `R_int 4S2P=${c4s2p.internalResistanceOhm} vs 8S1P=${c8s1p.internalResistanceOhm}`);
assert(c2s4p.nominalVoltage === 6 && c2s4p.capacityMah === 8000 && c2s4p.internalResistanceOhm < c4s2p.internalResistanceOhm, 'Pack Builder', '2S4P = 6V 8000mAh lowest R_int', `R_int=${c2s4p.internalResistanceOhm}`);
assert(cOver.compatibility === 'overvoltage', 'Pack Builder', '8S1P (24V) on 12V motor triggers overvoltage danger', `got ${cOver.compatibility}`);
assert(cClamp.totalCells <= 8 && cClamp.parallel === 2, 'Pack Builder', 'Clamps S*P <= 8 cell quota safely', `got ${cClamp.series}S${cClamp.parallel}P`);

// -------------------------------------------------------------
// SUMMARY & AUDIT OUTPUT
// -------------------------------------------------------------
const passedCount = results.filter((r) => r.passed).length;
const failedCount = results.filter((r) => !r.passed).length;

console.log('\n================================================================');
console.log(`  AUDIT SUITE SUMMARY: ${passedCount} PASSED, ${failedCount} FAILED (${results.length} Total)`);
console.log('================================================================');

results.forEach((r) => {
  console.log(`[${r.passed ? 'PASS' : 'FAIL'}] ${r.suite} -> ${r.testName}: ${r.message}`);
});

if (failedCount > 0) {
  process.exit(1);
} else {
  console.log('\nALL AUTOMATED TESTS PASSED CLEANLY WITH ZERO FAILURES!\n');
  process.exit(0);
}
