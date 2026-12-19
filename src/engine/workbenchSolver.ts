/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Resistive Nodal Analysis (Norton-Equivalent MNA) real-time circuit solver
 * for the Electronics-101 3D Isometric Workbench (Scenes 6–10).
 */

import { CircuitWire } from '../types/game';
import {
  WorkbenchPartSpec,
  WorkbenchPartTelemetry,
  WorkbenchSolution,
  WorkbenchWireSolution,
} from './workbenchTypes';

const R_WIRE_OHMS = 0.02;
const R_SWITCH_CLOSED_OHMS = 0.005;
const SHORT_CURRENT_THRESHOLD_AMPS = 2.8;

function formatCurrentReadout(amps: number): string {
  const absA = Math.abs(amps);
  if (absA < 0.001) return 'off';
  if (absA < 1.0) return `${Math.round(absA * 1000)} mA`;
  return `${absA.toFixed(2)} A`;
}

/**
 * Gaussian elimination with partial pivoting and tiny diagonal regularization.
 */
export function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  if (n === 0) return [];

  const M = A.map((row) => row.slice());
  const rhs = b.slice();
  const x = new Array<number>(n).fill(0);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }

    if (pivotRow !== col) {
      const tmpRow = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmpRow;
      const tmpB = rhs[col];
      rhs[col] = rhs[pivotRow];
      rhs[pivotRow] = tmpB;
    }

    if (Math.abs(M[col][col]) < 1e-11) {
      M[col][col] = 1e-9;
    }

    const pivot = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / pivot;
      if (factor === 0) continue;
      for (let c = col; c < n; c++) {
        M[r][c] -= factor * M[col][c];
      }
      rhs[r] -= factor * rhs[col];
    }
  }

  for (let i = n - 1; i >= 0; i--) {
    let sum = rhs[i];
    for (let j = i + 1; j < n; j++) {
      sum -= M[i][j] * x[j];
    }
    x[i] = sum / M[i][i];
  }

  return x;
}

interface ActiveBranch {
  a: string;
  b: string;
  g: number;
  emfFromBToA: number; // +E means node `a` is higher potential than `b` by E
}

function runNodalSolve(
  allTerminals: string[],
  branches: ActiveBranch[],
  preferredGroundIds: string[]
): Record<string, number> {
  const indexMap = new Map<string, number>();
  allTerminals.forEach((tid, idx) => indexMap.set(tid, idx));
  const n = allTerminals.length;
  if (n === 0) return {};

  // Build connected components via BFS so every floating island gets one 0V reference node
  const adj = new Map<string, string[]>();
  for (const tid of allTerminals) adj.set(tid, []);
  for (const br of branches) {
    if (adj.has(br.a) && adj.has(br.b)) {
      adj.get(br.a)!.push(br.b);
      adj.get(br.b)!.push(br.a);
    }
  }

  const visited = new Set<string>();
  const groundNodes = new Set<string>();

  for (const startId of allTerminals) {
    if (visited.has(startId)) continue;
    const island: string[] = [];
    const queue = [startId];
    visited.add(startId);
    while (queue.length > 0) {
      const u = queue.shift()!;
      island.push(u);
      for (const v of adj.get(u) || []) {
        if (!visited.has(v)) {
          visited.add(v);
          queue.push(v);
        }
      }
    }

    const chosenGround =
      preferredGroundIds.find((gid) => island.includes(gid)) || island[0];
    groundNodes.add(chosenGround);
  }

  const G: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const rhs: number[] = new Array<number>(n).fill(0);

  for (const br of branches) {
    const ia = indexMap.get(br.a);
    const ib = indexMap.get(br.b);
    if (ia === undefined || ib === undefined || ia === ib) continue;

    G[ia][ia] += br.g;
    G[ib][ib] += br.g;
    G[ia][ib] -= br.g;
    G[ib][ia] -= br.g;

    if (br.emfFromBToA !== 0) {
      const inj = br.g * br.emfFromBToA;
      rhs[ia] += inj;
      rhs[ib] -= inj;
    }
  }

  // Enforce V = 0 at each island's ground reference node
  for (const gid of groundNodes) {
    const ig = indexMap.get(gid);
    if (ig === undefined) continue;
    for (let c = 0; c < n; c++) {
      G[ig][c] = 0;
    }
    G[ig][ig] = 1;
    rhs[ig] = 0;
  }

  const vArr = solveLinearSystem(G, rhs);
  const result: Record<string, number> = {};
  allTerminals.forEach((tid, idx) => {
    result[tid] = Math.abs(vArr[idx]) < 1e-9 ? 0 : vArr[idx];
  });
  return result;
}

/**
 * Solves node voltages, per-wire signed branch currents, load brightness/RPM, and thermal faults.
 */
export function solveWorkbenchCircuit(
  parts: WorkbenchPartSpec[],
  wires: CircuitWire[]
): WorkbenchSolution {
  const allTerminals: string[] = [];
  const preferredGrounds: string[] = [];

  for (const p of parts) {
    for (const t of p.terminals) {
      allTerminals.push(t.id);
      if (t.polarity === 'negative' || t.id.endsWith('_neg')) {
        preferredGrounds.push(t.id);
      }
    }
  }

  const buildBaseBranches = (motorBackEmfMap: Record<string, number>): ActiveBranch[] => {
    const list: ActiveBranch[] = [];

    for (const w of wires) {
      list.push({
        a: w.fromTerminalId,
        b: w.toTerminalId,
        g: 1 / R_WIRE_OHMS,
        emfFromBToA: 0,
      });
    }

    for (const p of parts) {
      if (p.kind === 'battery_cell' || p.kind === 'battery_pack') {
        const pos = p.terminals.find((t) => t.polarity === 'positive') || p.terminals[0];
        const neg = p.terminals.find((t) => t.polarity === 'negative') || p.terminals[1];
        if (!pos || !neg) continue;
        const rInt = Math.max(0.02, p.internalResistanceOhms ?? 0.15);
        const baseEmf = p.emfVolts ?? 1.5;
        const signedEmf = p.isReversed ? -baseEmf : baseEmf;
        list.push({
          a: pos.id,
          b: neg.id,
          g: 1 / rInt,
          emfFromBToA: signedEmf,
        });
      } else if (p.kind === 'knife_switch') {
        if (p.isClosed ?? true) {
          const t0 = p.terminals[0];
          const t1 = p.terminals[1];
          if (t0 && t1) {
            list.push({
              a: t0.id,
              b: t1.id,
              g: 1 / R_SWITCH_CLOSED_OHMS,
              emfFromBToA: 0,
            });
          }
        }
      } else if (p.kind === 'light_bulb' || p.kind === 'busbar_load') {
        // busbar_load can optionally be switched open via isClosed === false
        if (p.kind === 'busbar_load' && p.isClosed === false) continue;
        const t0 = p.terminals[0];
        const t1 = p.terminals[1];
        const rLoad = Math.max(0.2, p.resistanceOhms ?? 5.0);
        if (t0 && t1) {
          list.push({
            a: t0.id,
            b: t1.id,
            g: 1 / rLoad,
            emfFromBToA: 0,
          });
        }
      } else if (p.kind === 'dc_motor') {
        if (p.isClosed === false) continue;
        const pos = p.terminals.find((t) => t.polarity === 'positive') || p.terminals[0];
        const neg = p.terminals.find((t) => t.polarity === 'negative') || p.terminals[1];
        const rWinding = Math.max(0.2, p.resistanceOhms ?? 1.0);
        if (pos && neg) {
          list.push({
            a: pos.id,
            b: neg.id,
            g: 1 / rWinding,
            emfFromBToA: motorBackEmfMap[p.id] ?? 0,
          });
        }
      }
    }

    return list;
  };

  // Pass 1: Solve resistive network (motor locked-rotor R_w)
  let nodeVoltages = runNodalSolve(allTerminals, buildBaseBranches({}), preferredGrounds);

  // Pass 2: If a DC motor is energized, compute coupled back-EMF & re-solve so wire currents reflect running back-EMF
  const motorParts = parts.filter((p) => p.kind === 'dc_motor');
  const motorStateCache: Record<
    string,
    { rpm: number; backEmf: number; torqueNm: number; isStalled: boolean; isOvervoltage: boolean }
  > = {};

  if (motorParts.length > 0) {
    const backEmfMap: Record<string, number> = {};
    let needsPass2 = false;

    for (const mp of motorParts) {
      const pos = mp.terminals.find((t) => t.polarity === 'positive') || mp.terminals[0];
      const neg = mp.terminals.find((t) => t.polarity === 'negative') || mp.terminals[1];
      const vLocked = (nodeVoltages[pos.id] ?? 0) - (nodeVoltages[neg.id] ?? 0);
      const rW = Math.max(0.2, mp.resistanceOhms ?? 1.0);
      const iStall = Math.abs(vLocked) / rW;

      const ratedV = mp.ratedVolts ?? 3.0;
      const kv = mp.motorKv ?? 800; // RPM / V
      const kt = mp.motorKt ?? 0.012; // Nm / A
      const loadFactor = mp.mechanicalLoadFactor ?? 1.0;

      // Estimate open-circuit voltage across motor to evaluate true steady-state operating point
      // Required torque under mechanical load:
      const reqTorque = 0.0075 * loadFactor;
      const reqCurrent = reqTorque / kt; // ~0.625A at 1.0x load

      if (iStall < 0.01 || mp.isClosed === false) {
        motorStateCache[mp.id] = {
          rpm: 0,
          backEmf: 0,
          torqueNm: 0,
          isStalled: false,
          isOvervoltage: false,
        };
        continue;
      }

      // Approximate source R_th from total internal resistance of active source packs/cells
      const activeSources = parts.filter(
        (s) => s.kind === 'battery_pack' || s.kind === 'battery_cell'
      );
      const rSourceEst =
        activeSources.length > 0
          ? activeSources[0].internalResistanceOhms ?? 0.15
          : 0.15;
      const vTheveninMag = iStall * (rW + rSourceEst + 0.04);
      const isOvervoltage = vTheveninMag > ratedV * 1.55;

      if (isOvervoltage) {
        motorStateCache[mp.id] = {
          rpm: 0,
          backEmf: Math.sign(vLocked) * vTheveninMag,
          torqueNm: 0,
          isStalled: false,
          isOvervoltage: true,
        };
        backEmfMap[mp.id] = Math.sign(vLocked) * vTheveninMag;
        needsPass2 = true;
      } else if (reqCurrent >= iStall * 0.96) {
        // Stalled under heavy brake load
        motorStateCache[mp.id] = {
          rpm: 0,
          backEmf: 0,
          torqueNm: iStall * kt,
          isStalled: true,
          isOvervoltage: false,
        };
      } else {
        const eMag = Math.max(0, vTheveninMag - reqCurrent * (rW + rSourceEst + 0.04));
        const signedBackEmf = Math.sign(vLocked) * eMag;
        const rpm = Math.round(signedBackEmf * kv);
        motorStateCache[mp.id] = {
          rpm,
          backEmf: signedBackEmf,
          torqueNm: reqTorque,
          isStalled: false,
          isOvervoltage: false,
        };
        backEmfMap[mp.id] = signedBackEmf;
        needsPass2 = true;
      }
    }

    if (needsPass2) {
      nodeVoltages = runNodalSolve(allTerminals, buildBaseBranches(backEmfMap), preferredGrounds);
    }
  }

  // Compute per-wire branch currents
  const wireSolutions: Record<string, WorkbenchWireSolution> = {};
  let maxWireCurrent = 0;

  for (const w of wires) {
    const va = nodeVoltages[w.fromTerminalId] ?? 0;
    const vb = nodeVoltages[w.toTerminalId] ?? 0;
    const iAmps = (va - vb) / R_WIRE_OHMS;
    const absI = Math.abs(iAmps);
    if (absI > maxWireCurrent) maxWireCurrent = absI;
    const isShortPath = absI >= SHORT_CURRENT_THRESHOLD_AMPS;

    wireSolutions[w.id] = {
      wireId: w.id,
      fromTerminalId: w.fromTerminalId,
      toTerminalId: w.toTerminalId,
      currentAmps: iAmps,
      absCurrentAmps: absI,
      direction: absI < 0.001 ? 0 : iAmps > 0 ? 1 : -1,
      isShortPath,
    };
  }

  // Compute per-part telemetry
  const partTelemetry: Record<string, WorkbenchPartTelemetry> = {};
  let totalLoadCurrentAmps = 0;
  let terminalLoadVolts = 0;
  let totalPowerWatts = 0;
  let sourceEmfVolts = 0;
  let isShortCircuit = maxWireCurrent >= SHORT_CURRENT_THRESHOLD_AMPS;
  let hasCirculatingFault = false;

  for (const p of parts) {
    if (p.kind === 'battery_cell' || p.kind === 'battery_pack') {
      const pos = p.terminals.find((t) => t.polarity === 'positive') || p.terminals[0];
      const neg = p.terminals.find((t) => t.polarity === 'negative') || p.terminals[1];
      const vp = nodeVoltages[pos.id] ?? 0;
      const vn = nodeVoltages[neg.id] ?? 0;
      const vTerm = vp - vn;
      const rInt = Math.max(0.02, p.internalResistanceOhms ?? 0.15);
      const baseEmf = p.emfVolts ?? 1.5;
      const signedEmf = p.isReversed ? -baseEmf : baseEmf;
      // Current leaving pos terminal into external circuit
      const iCell = (signedEmf - vTerm) / rInt;
      const absI = Math.abs(iCell);
      const internalHeatW = iCell * iCell * rInt;
      const thermalRatio = Math.min(1, internalHeatW / 2.2);

      if (absI >= SHORT_CURRENT_THRESHOLD_AMPS) {
        isShortCircuit = true;
      }
      if (p.isReversed && absI > 0.25) {
        hasCirculatingFault = true;
      }
      sourceEmfVolts = Math.max(sourceEmfVolts, Math.abs(vTerm), baseEmf);

      partTelemetry[p.id] = {
        partId: p.id,
        voltageDrop: vTerm,
        currentAmps: iCell,
        powerWatts: vTerm * iCell,
        thermalRatio,
        brightness: 0,
        rpm: 0,
        torqueNm: 0,
        backEmfVolts: 0,
        isStalled: false,
        isOvervoltage: false,
        readoutPill:
          thermalRatio > 0.45
            ? `${formatCurrentReadout(absI)} · ร้อน!`
            : `${vTerm.toFixed(2)} V`,
      };
    } else if (p.kind === 'knife_switch') {
      const t0 = p.terminals[0];
      const t1 = p.terminals[1];
      const v0 = nodeVoltages[t0.id] ?? 0;
      const v1 = nodeVoltages[t1.id] ?? 0;
      const isClosed = p.isClosed ?? true;
      const iSw = isClosed ? (v0 - v1) / R_SWITCH_CLOSED_OHMS : 0;

      partTelemetry[p.id] = {
        partId: p.id,
        voltageDrop: v0 - v1,
        currentAmps: iSw,
        powerWatts: 0,
        thermalRatio: 0,
        brightness: 0,
        rpm: 0,
        torqueNm: 0,
        backEmfVolts: 0,
        isStalled: false,
        isOvervoltage: false,
        readoutPill: isClosed ? 'CLOSED (ปิดวงจร)' : 'OPEN (เปิดวงจร)',
      };
    } else if (p.kind === 'light_bulb' || p.kind === 'busbar_load') {
      const t0 = p.terminals[0];
      const t1 = p.terminals[1];
      const v0 = nodeVoltages[t0.id] ?? 0;
      const v1 = nodeVoltages[t1.id] ?? 0;
      const rLoad = Math.max(0.2, p.resistanceOhms ?? 5.0);
      const isActive = p.kind !== 'busbar_load' || p.isClosed !== false;
      const vDrop = isActive ? Math.abs(v0 - v1) : 0;
      const iLoad = isActive ? vDrop / rLoad : 0;
      const pWatts = vDrop * iLoad;
      const ratedV = p.ratedVolts ?? 1.5;
      const ratedPower = (ratedV * ratedV) / rLoad;
      const brightness = Math.min(1.5, ratedPower > 0 ? pWatts / ratedPower : 0);

      totalLoadCurrentAmps += iLoad;
      terminalLoadVolts = Math.max(terminalLoadVolts, vDrop);
      totalPowerWatts += pWatts;

      partTelemetry[p.id] = {
        partId: p.id,
        voltageDrop: vDrop,
        currentAmps: iLoad,
        powerWatts: pWatts,
        thermalRatio: brightness > 1.35 ? 0.65 : 0,
        brightness,
        rpm: 0,
        torqueNm: 0,
        backEmfVolts: 0,
        isStalled: false,
        isOvervoltage: vDrop > ratedV * 1.45,
        readoutPill: iLoad >= 0.002 ? formatCurrentReadout(iLoad) : 'off',
      };
    } else if (p.kind === 'dc_motor') {
      const pos = p.terminals.find((t) => t.polarity === 'positive') || p.terminals[0];
      const neg = p.terminals.find((t) => t.polarity === 'negative') || p.terminals[1];
      const vp = nodeVoltages[pos.id] ?? 0;
      const vn = nodeVoltages[neg.id] ?? 0;
      const vTerm = vp - vn;
      const rW = Math.max(0.2, p.resistanceOhms ?? 1.0);
      const mState = motorStateCache[p.id] || {
        rpm: 0,
        backEmf: 0,
        torqueNm: 0,
        isStalled: false,
        isOvervoltage: false,
      };
      const iMotor =
        p.isClosed === false || mState.isOvervoltage
          ? 0
          : (vTerm - mState.backEmf) / rW;
      const absI = Math.abs(iMotor);
      const pWatts = Math.abs(vTerm * iMotor);

      totalLoadCurrentAmps += absI;
      terminalLoadVolts = Math.max(terminalLoadVolts, Math.abs(vTerm));
      totalPowerWatts += pWatts;

      partTelemetry[p.id] = {
        partId: p.id,
        voltageDrop: vTerm,
        currentAmps: iMotor,
        powerWatts: pWatts,
        thermalRatio: mState.isStalled ? 0.85 : Math.min(0.6, (absI * absI * rW) / 4.0),
        brightness: 0,
        rpm: mState.rpm,
        torqueNm: mState.torqueNm,
        backEmfVolts: mState.backEmf,
        isStalled: mState.isStalled,
        isOvervoltage: mState.isOvervoltage,
        readoutPill: mState.isOvervoltage
          ? 'OVERVOLT!'
          : mState.isStalled
          ? `STALL · ${absI.toFixed(2)} A`
          : Math.abs(mState.rpm) > 5
          ? `${Math.abs(mState.rpm)} RPM`
          : 'off',
      };
    }
  }

  const isClosedLoop = totalLoadCurrentAmps >= 0.002;
  const equivalentLoadOhms =
    totalLoadCurrentAmps > 1e-4 ? terminalLoadVolts / totalLoadCurrentAmps : Infinity;

  return {
    nodeVoltages,
    wireSolutions,
    partTelemetry,
    sourceEmfVolts,
    terminalLoadVolts,
    totalLoadCurrentAmps,
    equivalentLoadOhms,
    totalPowerWatts,
    isClosedLoop,
    isShortCircuit,
    hasCirculatingFault,
  };
}
