/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Automated verification suite for the Electronics-101 Norton MNA Branch-Current Solver.
 */

import { solveWorkbenchCircuit } from '../engine/workbenchSolver';
import { WORKBENCH_PRESETS } from '../engine/workbenchPresets';
import { WorkbenchPartSpec } from '../engine/workbenchTypes';

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error(`❌ ASSERTION FAILED: ${msg}`);
    process.exit(1);
  }
}

console.log('=== Running Workbench Norton MNA Solver Test Suite ===');

// 1. Basic Open, Closed & Short Circuit Tests
const basicParts = (swClosed: boolean): WorkbenchPartSpec[] => [
  {
    id: 'cell_1',
    kind: 'battery_cell',
    title: 'AA 1.5V',
    calloutLabel: 'BATTERY',
    position: [0, 0, 0],
    schematicBox: { x: 20, y: 50, w: 15, h: 25 },
    emfVolts: 1.5,
    internalResistanceOhms: 0.15,
    terminals: [
      { id: 'cell_1_pos', partId: 'cell_1', label: '+', polarity: 'positive', localOffset: [0.5, 0, 0], schematicPos: [20, 35] },
      { id: 'cell_1_neg', partId: 'cell_1', label: '-', polarity: 'negative', localOffset: [-0.5, 0, 0], schematicPos: [20, 65] },
    ],
  },
  {
    id: 'sw_1',
    kind: 'knife_switch',
    title: 'Switch',
    calloutLabel: 'SWITCH',
    position: [1, 0, 0],
    schematicBox: { x: 50, y: 20, w: 20, h: 20 },
    isClosed: swClosed,
    terminals: [
      { id: 'sw_1_in', partId: 'sw_1', label: 'IN', polarity: 'neutral', localOffset: [-0.4, 0, 0], schematicPos: [40, 20] },
      { id: 'sw_1_out', partId: 'sw_1', label: 'OUT', polarity: 'neutral', localOffset: [0.4, 0, 0], schematicPos: [60, 20] },
    ],
  },
  {
    id: 'bulb_1',
    kind: 'light_bulb',
    title: 'Bulb',
    calloutLabel: 'BULB',
    position: [0, 0, -1],
    schematicBox: { x: 80, y: 50, w: 15, h: 25 },
    resistanceOhms: 5.0,
    ratedVolts: 1.5,
    terminals: [
      { id: 'bulb_1_a', partId: 'bulb_1', label: 'A', polarity: 'neutral', localOffset: [0.4, 0, 0], schematicPos: [80, 35] },
      { id: 'bulb_1_b', partId: 'bulb_1', label: 'B', polarity: 'neutral', localOffset: [-0.4, 0, 0], schematicPos: [80, 65] },
    ],
  },
];

const closedSol = solveWorkbenchCircuit(basicParts(true), WORKBENCH_PRESETS.basic_circuit_lab[0].wires);
assert(closedSol.isClosedLoop, 'Basic closed circuit should report isClosedLoop = true');
assert(!closedSol.isShortCircuit, 'Basic closed circuit should not be a short circuit');
assert(
  Math.abs(closedSol.totalLoadCurrentAmps - 0.288) < 0.02,
  `Expected ~0.288A basic loop current, got ${closedSol.totalLoadCurrentAmps}`
);

const openSol = solveWorkbenchCircuit(basicParts(false), WORKBENCH_PRESETS.basic_circuit_lab[0].wires);
assert(!openSol.isClosedLoop, 'Open switch should break loop');
assert(openSol.totalLoadCurrentAmps < 1e-6, 'Open switch should yield 0 load current');

const shortSol = solveWorkbenchCircuit(basicParts(true), WORKBENCH_PRESETS.basic_circuit_lab[2].wires);
assert(shortSol.isShortCircuit, 'Direct wire across cell should trigger isShortCircuit');
assert(
  shortSol.wireSolutions.w_short.absCurrentAmps > 8.0,
  `Expected ~8.82A short current, got ${shortSol.wireSolutions.w_short.absCurrentAmps}`
);

// 2. Parallel Current Splitting & Reversed Cell Circulating Fault
const parallelParts = (rev2: boolean): WorkbenchPartSpec[] => [
  {
    id: 'cell_1',
    kind: 'battery_cell',
    title: 'C1',
    calloutLabel: 'C1',
    position: [0, 0, 0],
    schematicBox: { x: 20, y: 50, w: 15, h: 25 },
    emfVolts: 1.5,
    internalResistanceOhms: 0.15,
    terminals: [
      { id: 'cell_1_pos', partId: 'cell_1', label: '+', polarity: 'positive', localOffset: [0.5, 0, 0], schematicPos: [20, 35] },
      { id: 'cell_1_neg', partId: 'cell_1', label: '-', polarity: 'negative', localOffset: [-0.5, 0, 0], schematicPos: [20, 65] },
    ],
  },
  {
    id: 'cell_2',
    kind: 'battery_cell',
    title: 'C2',
    calloutLabel: 'C2',
    position: [0, 0, 1],
    schematicBox: { x: 35, y: 50, w: 15, h: 25 },
    emfVolts: 1.5,
    internalResistanceOhms: 0.15,
    isReversed: rev2,
    terminals: [
      { id: 'cell_2_pos', partId: 'cell_2', label: '+', polarity: 'positive', localOffset: [0.5, 0, 0], schematicPos: [35, 35] },
      { id: 'cell_2_neg', partId: 'cell_2', label: '-', polarity: 'negative', localOffset: [-0.5, 0, 0], schematicPos: [35, 65] },
    ],
  },
  ...basicParts(true).slice(1),
];

const parSol = solveWorkbenchCircuit(parallelParts(false), WORKBENCH_PRESETS.parallel_lab[0].wires);
const iCell1 = parSol.partTelemetry.cell_1.currentAmps;
const iCell2 = parSol.partTelemetry.cell_2.currentAmps;
assert(iCell1 > 0.1 && iCell2 > 0.1, 'Both parallel cells must supply positive current');
assert(
  Math.abs(iCell1 + iCell2 - parSol.totalLoadCurrentAmps) < 1e-4,
  'KCL violation: I_cell1 + I_cell2 must equal I_load'
);

const parFaultSol = solveWorkbenchCircuit(parallelParts(true), WORKBENCH_PRESETS.parallel_lab[0].wires);
assert(parFaultSol.hasCirculatingFault, 'Reversed cell in parallel must trigger hasCirculatingFault');

// 3. Mixed 2S2P Symmetry Test
const mixedCellSpecs: WorkbenchPartSpec[] = [1, 2, 3, 4].map((idx) => ({
  id: `cell_${idx}`,
  kind: 'battery_cell',
  title: `C${idx}`,
  calloutLabel: `C${idx}`,
  position: [0, 0, idx] as [number, number, number],
  schematicBox: { x: 20, y: 20 * idx, w: 12, h: 16 },
  emfVolts: 1.5,
  internalResistanceOhms: 0.15,
  terminals: [
    {
      id: `cell_${idx}_pos`,
      partId: `cell_${idx}`,
      label: '+',
      polarity: 'positive',
      localOffset: [0.5, 0, 0] as [number, number, number],
      schematicPos: [25, 20] as [number, number],
    },
    {
      id: `cell_${idx}_neg`,
      partId: `cell_${idx}`,
      label: '-',
      polarity: 'negative',
      localOffset: [-0.5, 0, 0] as [number, number, number],
      schematicPos: [15, 20] as [number, number],
    },
  ],
}));

const mixedParts: WorkbenchPartSpec[] = [
  ...mixedCellSpecs,
  {
    id: 'bus_load',
    kind: 'busbar_load',
    title: 'Bus',
    calloutLabel: 'BUS',
    position: [2, 0, 0],
    schematicBox: { x: 80, y: 50, w: 15, h: 30 },
    resistanceOhms: 10.0,
    ratedVolts: 3.0,
    isClosed: true,
    terminals: [
      { id: 'bus_pos', partId: 'bus_load', label: '+', polarity: 'positive', localOffset: [-0.4, 0, 0], schematicPos: [80, 30] },
      { id: 'bus_neg', partId: 'bus_load', label: '-', polarity: 'negative', localOffset: [0.4, 0, 0], schematicPos: [80, 70] },
    ],
  },
];

const mixedSol = solveWorkbenchCircuit(mixedParts, WORKBENCH_PRESETS.mixed_lab[0].wires);
assert(
  Math.abs(mixedSol.terminalLoadVolts - 2.94) < 0.08,
  `Expected ~2.94V across 2S2P bus load, got ${mixedSol.terminalLoadVolts}`
);
assert(
  Math.abs(mixedSol.partTelemetry.cell_2.currentAmps - mixedSol.partTelemetry.cell_4.currentAmps) < 0.02,
  '2S2P strings A and B should share current symmetrically'
);

// 4. DC Motor Forward, Reverse & Stall Tests
const motorParts = (loadFactor: number): WorkbenchPartSpec[] => [
  {
    id: 'pack_1',
    kind: 'battery_pack',
    title: '2S2P',
    calloutLabel: 'PACK',
    position: [-1, 0, 0],
    schematicBox: { x: 20, y: 50, w: 18, h: 30 },
    emfVolts: 3.0,
    internalResistanceOhms: 0.15,
    terminals: [
      { id: 'pack_pos', partId: 'pack_1', label: '+', polarity: 'positive', localOffset: [0.6, 0, 0], schematicPos: [20, 30] },
      { id: 'pack_neg', partId: 'pack_1', label: '-', polarity: 'negative', localOffset: [-0.6, 0, 0], schematicPos: [20, 70] },
    ],
  },
  {
    id: 'motor_1',
    kind: 'dc_motor',
    title: 'Motor',
    calloutLabel: 'MOTOR',
    position: [1, 0, 0],
    schematicBox: { x: 80, y: 50, w: 20, h: 30 },
    resistanceOhms: 1.0,
    ratedVolts: 3.0,
    motorKv: 800,
    motorKt: 0.012,
    mechanicalLoadFactor: loadFactor,
    isClosed: true,
    terminals: [
      { id: 'motor_pos', partId: 'motor_1', label: 'M+', polarity: 'positive', localOffset: [-0.5, 0, -0.2], schematicPos: [80, 30] },
      { id: 'motor_neg', partId: 'motor_1', label: 'M-', polarity: 'negative', localOffset: [-0.5, 0, 0.2], schematicPos: [80, 70] },
    ],
  },
];

const fwdMotorSol = solveWorkbenchCircuit(motorParts(1.0), WORKBENCH_PRESETS.motor_test[0].wires);
assert(fwdMotorSol.partTelemetry.motor_1.rpm > 1400, `Expected forward RPM > 1400, got ${fwdMotorSol.partTelemetry.motor_1.rpm}`);

const revMotorSol = solveWorkbenchCircuit(motorParts(1.0), WORKBENCH_PRESETS.motor_test[1].wires);
assert(revMotorSol.partTelemetry.motor_1.rpm < -1400, `Expected reverse RPM < -1400, got ${revMotorSol.partTelemetry.motor_1.rpm}`);

console.log('✅ ALL WORKBENCH NORTON MNA SOLVER TESTS PASSED!');
