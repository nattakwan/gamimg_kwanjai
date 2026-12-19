/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Unified types for the Electronics-101-style 3D Isometric Workbench (Scenes 6–10).
 */

import { CircuitWire, SceneId } from '../types/game';

export type WorkbenchLabId =
  | 'basic_circuit_lab'
  | 'series_lab'
  | 'parallel_lab'
  | 'mixed_lab'
  | 'motor_test';

export type WorkbenchPartKind =
  | 'battery_cell'
  | 'battery_pack'
  | 'knife_switch'
  | 'light_bulb'
  | 'dc_motor'
  | 'busbar_load';

export interface WorkbenchTerminalSpec {
  id: string;
  partId: string;
  label: string;
  polarity: 'positive' | 'negative' | 'neutral';
  /** Local 3D offset relative to the part group origin (meters on isometric bench) */
  localOffset: [number, number, number];
  /** Normalized 2D schematic coordinate [0..100, 0..100] */
  schematicPos: [number, number];
}

export interface WorkbenchPartSpec {
  id: string;
  kind: WorkbenchPartKind;
  title: string;
  subtitle?: string;
  /** Callout pill label floating above 3D part (e.g. 'BATTERY', 'SWITCH', 'BULB', 'MOTOR') */
  calloutLabel: string;
  /** World 3D position [x, y, z] on the workbench plane (y = 0 is bench top) */
  position: [number, number, number];
  rotationY?: number;
  /** Normalized 2D schematic center [0..100, 0..100] */
  schematicBox: { x: number; y: number; w: number; h: number };
  terminals: WorkbenchTerminalSpec[];

  // Electrical properties
  emfVolts?: number;
  internalResistanceOhms?: number;
  capacityMah?: number;
  isReversed?: boolean;
  isClosed?: boolean;
  resistanceOhms?: number;
  ratedVolts?: number;

  // Motor specific properties
  motorKv?: number;
  motorKt?: number;
  mechanicalLoadFactor?: number; // 0.2 .. 2.2
  packCode?: string;
}

export interface WorkbenchWireSolution {
  wireId: string;
  fromTerminalId: string;
  toTerminalId: string;
  /** Signed current in Amps (+ means flowing from `fromTerminalId` -> `toTerminalId`) */
  currentAmps: number;
  absCurrentAmps: number;
  direction: 1 | -1 | 0;
  isShortPath: boolean;
}

export interface WorkbenchPartTelemetry {
  partId: string;
  voltageDrop: number;
  currentAmps: number;
  powerWatts: number;
  /** Thermal rise above ambient (0..100+ °C equivalent visual intensity 0..1) */
  thermalRatio: number;
  /** Normalized brightness for bulbs (0..1.5) */
  brightness: number;
  /** Rotational speed for DC motor (RPM, signed for reverse polarity) */
  rpm: number;
  torqueNm: number;
  backEmfVolts: number;
  isStalled: boolean;
  isOvervoltage: boolean;
  readoutPill: string;
}

export interface WorkbenchSolution {
  nodeVoltages: Record<string, number>;
  wireSolutions: Record<string, WorkbenchWireSolution>;
  partTelemetry: Record<string, WorkbenchPartTelemetry>;
  sourceEmfVolts: number;
  terminalLoadVolts: number;
  totalLoadCurrentAmps: number;
  equivalentLoadOhms: number;
  totalPowerWatts: number;
  isClosedLoop: boolean;
  isShortCircuit: boolean;
  hasCirculatingFault: boolean;
}

export interface WorkbenchPreset {
  id: string;
  label: string;
  badge?: 'target' | 'fault' | 'normal';
  description: string;
  wires: CircuitWire[];
  partOverrides?: Record<
    string,
    {
      isClosed?: boolean;
      isReversed?: boolean;
      mechanicalLoadFactor?: number;
      selectedPackId?: string;
    }
  >;
}

export interface WorkbenchMathFormulaCard {
  label: string;
  equation: string;
  substituted: string;
  resultHighlight: string;
  note?: string;
}

export interface WorkbenchChartPoint {
  x: number;
  y: number;
}

export interface WorkbenchChartSeries {
  id: string;
  label: string;
  color: string;
  dashed?: boolean;
  points: WorkbenchChartPoint[];
}

export interface WorkbenchChartConfig {
  title: string;
  subtitle: string;
  xLabel: string;
  yLabel: string;
  xDomain: [number, number];
  yDomain: [number, number];
  series: WorkbenchChartSeries[];
  operatingPoint?: {
    x: number;
    y: number;
    label: string;
  };
}

export interface LabStripItem {
  sceneId: SceneId;
  labNumber: number;
  shortTitle: string;
  subtitle: string;
  missionIds: string[];
}
