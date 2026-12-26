/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Custom 8-Cell Series (S) × Parallel (P) Battery Pack Builder Engine
 * Follows `.agents/skills/battery-pedagogy-model/SKILL.md` (Codex verified).
 */

import type { MotorVoltageRating } from '../types/game';

export const CELL_NOMINAL_V = 3.0;
export const CELL_CAPACITY_MAH = 2000;
export const CELL_INTERNAL_R_OHM = 0.045;
export const MAX_PACK_CELLS = 8;

export type PackCompatibility = 'match' | 'undervoltage' | 'overvoltage';

export interface CustomBatteryPackResult {
  readonly series: number;
  readonly parallel: number;
  readonly totalCells: number;
  readonly nominalVoltage: number;
  readonly capacityMah: number;
  readonly energyWh: number;
  readonly internalResistanceOhm: number;
  readonly loadCurrentA: number;
  readonly loadedVoltageV: number;
  readonly voltageSagV: number;
  readonly heatLossW: number;
  readonly cRate: number;
  readonly code: string;
  readonly topologyLabelTh: string;
  readonly compatibility: PackCompatibility;
  readonly statusTh: string;
}

const DEFAULT_LOAD_CURRENT: Record<MotorVoltageRating, number> = {
  6: 3.5,
  12: 4.2,
  24: 6.8,
};

function sanitizePositiveInt(val: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(1, Math.floor(val));
}

export function getMaxParallelForSeries(series: number): number {
  const s = Math.min(MAX_PACK_CELLS, sanitizePositiveInt(series, 1));
  return Math.max(1, Math.floor(MAX_PACK_CELLS / s));
}

export function computeCustomBatteryPack(
  rawSeries: number,
  rawParallel: number,
  motorRatedV: MotorVoltageRating,
  loadCurrentA?: number
): CustomBatteryPackResult {
  const series = Math.min(MAX_PACK_CELLS, sanitizePositiveInt(rawSeries, 1));
  const maxP = getMaxParallelForSeries(series);
  const parallel = Math.min(maxP, sanitizePositiveInt(rawParallel, 1));
  const totalCells = series * parallel;

  const nominalVoltage = Number((series * CELL_NOMINAL_V).toFixed(1));
  const capacityMah = parallel * CELL_CAPACITY_MAH;
  const energyWh = Number(((nominalVoltage * capacityMah) / 1000).toFixed(1));
  const internalResistanceOhm = Number(((series / parallel) * CELL_INTERNAL_R_OHM).toFixed(3));

  const currentA =
    loadCurrentA !== undefined && Number.isFinite(loadCurrentA) && loadCurrentA >= 0
      ? loadCurrentA
      : DEFAULT_LOAD_CURRENT[motorRatedV] ?? 4.2;

  const voltageSagV = Number((currentA * internalResistanceOhm).toFixed(2));
  const loadedVoltageV = Number(Math.max(0, nominalVoltage - voltageSagV).toFixed(2));
  const heatLossW = Number((currentA * currentA * internalResistanceOhm).toFixed(2));
  const cRate = Number((currentA / (capacityMah / 1000)).toFixed(2));

  const code = `${series}S ${parallel}P`;
  const topologyLabelTh =
    series === 1 && parallel === 1
      ? 'เซลล์เดี่ยว (1S 1P)'
      : parallel === 1
      ? `ต่ออนุกรมล้วน (${series} ก้อนเรียงต่อกัน)`
      : series === 1
      ? `ต่อขนานล้วน (${parallel} แถวขนาน)`
      : `ต่อวงจรผสม (อนุกรม ${series} × ขนาน ${parallel})`;

  const ratio = nominalVoltage / motorRatedV;
  let compatibility: PackCompatibility = 'match';
  let statusTh = `แรงดันตรงพิกัดมอเตอร์ ${motorRatedV}V (100% ปลอดภัย พร้อมแข่ง!)`;

  if (ratio > 1.1) {
    compatibility = 'overvoltage';
    statusTh = `อันตราย! แรงดัน ${nominalVoltage}V เกินพิกัดมอเตอร์ ${motorRatedV}V (>110%) เสี่ยงมอเตอร์ไหม้`;
  } else if (ratio < 0.85) {
    compatibility = 'undervoltage';
    statusTh = `แรงดันต่ำกว่าพิกัด (${nominalVoltage}V < ${motorRatedV}V) — ขี่ได้แต่แรงบิดและรอบตก`;
  }

  return {
    series,
    parallel,
    totalCells,
    nominalVoltage,
    capacityMah,
    energyWh,
    internalResistanceOhm,
    loadCurrentA: currentA,
    loadedVoltageV,
    voltageSagV,
    heatLossW,
    cRate,
    code,
    topologyLabelTh,
    compatibility,
    statusTh,
  };
}
