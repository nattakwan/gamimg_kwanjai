/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Interactive 2D Vector Circuit Schematic synced 1:1 with the 3D Isometric Workbench
 * (inspired by Electronics 101's CIRCUIT tab).
 */

import React, { useState } from 'react';
import { Maximize2, RotateCcw, X } from 'lucide-react';
import { CircuitWire } from '../../types/game';
import { WorkbenchPartSpec, WorkbenchSolution } from '../../engine/workbenchTypes';

interface CircuitSchematic2DProps {
  parts: WorkbenchPartSpec[];
  wires: CircuitWire[];
  solution: WorkbenchSolution;
  selectedPartId: string | null;
  onSelectPart: (partId: string) => void;
  onToggleSwitchPart: (partId: string) => void;
  onResetDefault: () => void;
}

export const CircuitSchematic2D: React.FC<CircuitSchematic2DProps> = ({
  parts,
  wires,
  solution,
  selectedPartId,
  onSelectPart,
  onToggleSwitchPart,
  onResetDefault,
}) => {
  const [expanded, setExpanded] = useState(false);

  // Map terminal ID -> 2D schematic coordinate [0..260, 0..155]
  const termPos = new Map<string, [number, number]>();
  for (const p of parts) {
    for (const t of p.terminals) {
      termPos.set(t.id, [
        (t.schematicPos[0] / 100) * 260,
        (t.schematicPos[1] / 100) * 155,
      ]);
    }
  }

  const renderSvg = (large = false) => (
    <svg
      viewBox="0 0 260 155"
      className={`w-full ${large ? 'h-80' : 'h-40'} select-none`}
    >
      {/* 1. Schematic Wires & Live Current Arrows */}
      {wires.map((w) => {
        const a = termPos.get(w.fromTerminalId);
        const b = termPos.get(w.toTerminalId);
        if (!a || !b) return null;

        const wSol = solution.wireSolutions[w.id];
        const isShort = wSol?.isShortPath ?? false;
        const hasFlow = (wSol?.absCurrentAmps ?? 0) >= 0.002;
        const dir = wSol?.direction ?? 0;

        // Clean orthogonal L-bend or straight segment
        const midX = (a[0] + b[0]) * 0.5;
        const midY = (a[1] + b[1]) * 0.5;
        const useStraight = Math.abs(a[0] - b[0]) < 8 || Math.abs(a[1] - b[1]) < 8;
        const pathD = useStraight
          ? `M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`
          : `M ${a[0]} ${a[1]} L ${a[0]} ${b[1]} L ${b[0]} ${b[1]}`;

        const arrowX = useStraight ? midX : (a[0] + b[0]) * 0.5;
        const arrowY = useStraight ? midY : b[1];
        const dx = dir >= 0 ? b[0] - a[0] : a[0] - b[0];
        const dy = dir >= 0 ? b[1] - a[1] : a[1] - b[1];
        const ang = (Math.atan2(useStraight ? dy : 0, dx || 1) * 180) / Math.PI;

        return (
          <g key={w.id}>
            <path
              d={pathD}
              fill="none"
              stroke={isShort ? '#E04F3E' : '#1B2438'}
              strokeWidth={isShort ? 2.6 : 1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {hasFlow && (
              <g transform={`translate(${arrowX}, ${arrowY}) rotate(${ang})`}>
                <path
                  d="M -3.5 -3 L 3.5 0 L -3.5 3"
                  fill="none"
                  stroke={isShort ? '#E04F3E' : '#1A9E8F'}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}
            {isShort && (
              <text
                x={midX + 6}
                y={midY}
                fill="#E04F3E"
                fontSize="8.5"
                fontWeight="800"
                fontFamily="monospace"
              >
                short!
              </text>
            )}
          </g>
        );
      })}

      {/* 2. Interactive Component Symbols */}
      {parts.map((p) => {
        const cx = (p.schematicBox.x / 100) * 260;
        const cy = (p.schematicBox.y / 100) * 155;
        const bw = (p.schematicBox.w / 100) * 260;
        const bh = (p.schematicBox.h / 100) * 155;
        const isSel = selectedPartId === p.id;
        const telem = solution.partTelemetry[p.id];

        return (
          <g
            key={p.id}
            onClick={() => {
              onSelectPart(p.id);
              if (p.kind === 'knife_switch') onToggleSwitchPart(p.id);
            }}
            className="cursor-pointer"
          >
            {/* Teal clickable bounding box (Electronics 101 signature) */}
            <rect
              x={cx - bw / 2}
              y={cy - bh / 2}
              width={bw}
              height={bh}
              rx={6}
              fill={isSel ? 'rgba(26, 158, 143, 0.16)' : 'rgba(26, 158, 143, 0.04)'}
              stroke="#1A9E8F"
              strokeWidth={isSel ? 1.6 : 1.1}
              strokeDasharray={isSel ? undefined : '3 2.5'}
            />

            {/* Battery Symbol */}
            {(p.kind === 'battery_cell' || p.kind === 'battery_pack') && (
              <g transform={`translate(${cx}, ${cy})`}>
                {(telem?.thermalRatio ?? 0) > 0.4 && (
                  <circle r={13} fill="rgba(224, 79, 62, 0.22)" />
                )}
                {/* Long + plate & thick short - plate */}
                <line
                  x1={-8}
                  y1={p.isReversed ? 4 : -4}
                  x2={8}
                  y2={p.isReversed ? 4 : -4}
                  stroke="#1B2438"
                  strokeWidth="1.7"
                />
                <line
                  x1={-4.5}
                  y1={p.isReversed ? -4 : 4}
                  x2={4.5}
                  y2={p.isReversed ? -4 : 4}
                  stroke="#1B2438"
                  strokeWidth="3.0"
                />
                <text
                  x={10}
                  y={p.isReversed ? 7 : -4}
                  fill="#E04F3E"
                  fontSize="7.5"
                  fontWeight="800"
                >
                  +
                </text>
                <text
                  x={-13}
                  y={3}
                  textAnchor="end"
                  fill="#1B2438"
                  fontSize="7.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {(p.emfVolts ?? 1.5).toFixed(1)}V
                </text>
              </g>
            )}

            {/* Switch Symbol */}
            {p.kind === 'knife_switch' && (
              <g transform={`translate(${cx}, ${cy})`}>
                <circle cx={-9} cy={0} r={2.2} fill="#FAF7F0" stroke="#1B2438" strokeWidth="1.5" />
                <circle cx={9} cy={0} r={2.2} fill="#FAF7F0" stroke="#1B2438" strokeWidth="1.5" />
                <line
                  x1={-7}
                  y1={0}
                  x2={p.isClosed !== false ? 7 : 5}
                  y2={p.isClosed !== false ? 0 : -8}
                  stroke="#1B2438"
                  strokeWidth="2.0"
                  strokeLinecap="round"
                />
                <text
                  x={0}
                  y={13}
                  textAnchor="middle"
                  fill="#1A9E8F"
                  fontSize="7"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {p.isClosed !== false ? 'closed' : 'open'}
                </text>
              </g>
            )}

            {/* Bulb / Busbar Load Symbol with Proportional Golden Glow Circle */}
            {(p.kind === 'light_bulb' || p.kind === 'busbar_load') && (
              <g transform={`translate(${cx}, ${cy})`}>
                {(telem?.brightness ?? 0) > 0.02 && (
                  <circle
                    r={8 + Math.min(1.3, telem!.brightness) * 8}
                    fill="#FFD84D"
                    opacity={Math.min(0.85, 0.25 + telem!.brightness * 0.5)}
                  />
                )}
                <circle
                  r={8.5}
                  fill={(telem?.brightness ?? 0) > 0.02 ? '#FFF3B0' : '#FAF7F0'}
                  stroke="#1B2438"
                  strokeWidth="1.7"
                />
                <line x1={-5.5} y1={-5.5} x2={5.5} y2={5.5} stroke="#1B2438" strokeWidth="1.5" />
                <line x1={-5.5} y1={5.5} x2={5.5} y2={-5.5} stroke="#1B2438" strokeWidth="1.5" />
                <text
                  x={12}
                  y={3}
                  fill="#1B2438"
                  fontSize="7.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {telem?.readoutPill ?? 'bulb'}
                </text>
              </g>
            )}

            {/* DC Motor Symbol */}
            {p.kind === 'dc_motor' && (
              <g transform={`translate(${cx}, ${cy})`}>
                {Math.abs(telem?.rpm ?? 0) > 10 && (
                  <circle r={14} fill="rgba(26, 158, 143, 0.18)" />
                )}
                <circle r={10} fill="#FAF7F0" stroke="#1B2438" strokeWidth="1.8" />
                <text
                  x={0}
                  y={3.2}
                  textAnchor="middle"
                  fill="#1B2438"
                  fontSize="9.5"
                  fontWeight="900"
                  fontFamily="sans-serif"
                >
                  M
                </text>
                <text
                  x={0}
                  y={19}
                  textAnchor="middle"
                  fill="#1A9E8F"
                  fontSize="7.2"
                  fontFamily="monospace"
                  fontWeight="800"
                >
                  {telem?.readoutPill ?? '0 RPM'}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Live top-left total current annotation */}
      <text
        x={10}
        y={13}
        fill={solution.isShortCircuit ? '#E04F3E' : '#1A9E8F'}
        fontSize="8"
        fontFamily="monospace"
        fontWeight="800"
      >
        {solution.isShortCircuit
          ? `⚡ ลัดวงจร! ${(
              Math.max(
                ...Object.values(solution.wireSolutions).map((w) => w.absCurrentAmps),
                0
              )
            ).toFixed(2)} A`
          : solution.totalLoadCurrentAmps >= 0.002
          ? `I = ${
              solution.totalLoadCurrentAmps < 1
                ? `${Math.round(solution.totalLoadCurrentAmps * 1000)} mA`
                : `${solution.totalLoadCurrentAmps.toFixed(2)} A`
            }`
          : 'กระแส = 0 mA (วงจรเปิด)'}
      </text>
    </svg>
  );

  return (
    <div className="bg-[#FAF7F0] border border-[#DFD7C6] rounded-xl p-2.5">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[11px] text-[#5C6475] font-medium">
          คลิกกรอบประสีเขียวเพื่อเลือกหรือสับอุปกรณ์
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            title="ขยายผังวงจรให้ใหญ่ขึ้น"
            className="p-1 rounded-lg border border-[#DFD7C6] hover:bg-[#EFE9DA] text-[#1B2438] cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetDefault}
            title="คืนค่าวงจรเริ่มต้น"
            className="p-1 rounded-lg border border-[#DFD7C6] hover:bg-[#EFE9DA] text-[#1B2438] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {renderSvg(false)}

      {expanded && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF7F0] border-2 border-[#D8D0C0] rounded-2xl max-w-xl w-full p-5 shadow-2xl text-[#1B2438]">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-extrabold text-base tracking-tight">ผังวงจรไฟฟ้า (2D Schematic)</h3>
                <p className="text-xs text-[#5C6475]">ซิงก์แบบ Real-time กับโต๊ะทดลอง 3D</p>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="p-1.5 rounded-xl bg-[#EAE3D2] hover:bg-[#DFD6C3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderSvg(true)}
          </div>
        </div>
      )}
    </div>
  );
};
