/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Right-hand 4-Tab Inspector Card (`OVERVIEW` | `COMPONENTS` | `CIRCUIT` | `MATHS`)
 * modeled directly after https://electronics-101-six.vercel.app/.
 */

import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Undo2,
  Trash2,
  RotateCw,
  Gauge,
} from 'lucide-react';
import { CircuitWire } from '../../types/game';
import {
  WorkbenchMathFormulaCard,
  WorkbenchPartSpec,
  WorkbenchPreset,
  WorkbenchSolution,
} from '../../engine/workbenchTypes';
import { CircuitSchematic2D } from './CircuitSchematic2D';

export type InspectorTabId = 'overview' | 'components' | 'circuit' | 'maths';

interface WorkbenchInspectorProps {
  overviewHeadline: string;
  overviewSummary: string;
  overviewTakeaways: string[];
  statusMessage: string;
  alertType: 'normal' | 'warning' | 'danger' | 'success';
  parts: WorkbenchPartSpec[];
  wires: CircuitWire[];
  solution: WorkbenchSolution;
  presets: WorkbenchPreset[];
  activePresetId: string | null;
  selectedPartId: string | null;
  mathCards: WorkbenchMathFormulaCard[];
  canUndo: boolean;
  onSelectPreset: (preset: WorkbenchPreset) => void;
  onSelectPart: (partId: string) => void;
  onToggleSwitchPart: (partId: string) => void;
  onToggleReversePart?: (partId: string) => void;
  onUndoWire: () => void;
  onClearWires: () => void;
  onResetDefault: () => void;
  onToggleMultimeter?: () => void;
  showMultimeter?: boolean;
  /** Optional scene-specific extra control slot inside CIRCUIT tab (e.g. chemistry/pack/load controls) */
  extraCircuitControls?: React.ReactNode;
}

export const WorkbenchInspector: React.FC<WorkbenchInspectorProps> = ({
  overviewHeadline,
  overviewSummary,
  overviewTakeaways,
  statusMessage,
  alertType,
  parts,
  wires,
  solution,
  presets,
  activePresetId,
  selectedPartId,
  mathCards,
  canUndo,
  onSelectPreset,
  onSelectPart,
  onToggleSwitchPart,
  onToggleReversePart,
  onUndoWire,
  onClearWires,
  onResetDefault,
  onToggleMultimeter,
  showMultimeter,
  extraCircuitControls,
}) => {
  const [tab, setTab] = useState<InspectorTabId>('circuit');

  const selectedPart =
    parts.find((p) => p.id === selectedPartId) || parts[0] || null;
  const selectedTelem = selectedPart
    ? solution.partTelemetry[selectedPart.id]
    : undefined;

  const tabs: Array<{ id: InspectorTabId; label: string }> = [
    { id: 'overview', label: 'OVERVIEW' },
    { id: 'components', label: 'COMPONENTS' },
    { id: 'circuit', label: 'CIRCUIT' },
    { id: 'maths', label: 'MATHS' },
  ];

  return (
    <aside className="w-full lg:w-[375px] xl:w-[395px] shrink-0 bg-[#FAF7F0] border-l border-[#DFD7C6] text-[#1B2438] flex flex-col overflow-hidden">
      {/* 4-Tab Header Bar */}
      <div className="grid grid-cols-4 border-b border-[#DFD7C6] bg-[#F3ECE0] px-2 pt-2">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`pb-2 pt-1 text-[11px] font-extrabold tracking-wider transition-colors border-b-2 cursor-pointer ${
                active
                  ? 'border-[#1B2438] text-[#1B2438]'
                  : 'border-transparent text-[#717A8C] hover:text-[#1B2438]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Tab Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {/* Live Circuit Diagnostic Banner */}
        <div
          className={`rounded-xl px-3 py-2 text-xs border flex items-start gap-2 ${
            alertType === 'danger'
              ? 'bg-[#FDECEC] border-[#E04F3E]/50 text-[#991B1B]'
              : alertType === 'success'
              ? 'bg-[#E6F7F5] border-[#1A9E8F]/50 text-[#0F5E54]'
              : alertType === 'warning'
              ? 'bg-[#FEF3C7] border-[#F59E0B]/50 text-[#92400E]'
              : 'bg-[#F2ECE1] border-[#D8D0C0] text-[#334155]'
          }`}
        >
          {alertType === 'danger' || alertType === 'warning' ? (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#E04F3E]" />
          ) : (
            <CheckCircle2
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                alertType === 'success' ? 'text-[#1A9E8F]' : 'text-[#64748B]'
              }`}
            />
          )}
          <span className="leading-snug font-semibold">{statusMessage}</span>
        </div>

        {/* TAB 1: OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-3">
            <h2 className="text-base font-black tracking-tight text-[#1B2438] uppercase">
              {overviewHeadline}
            </h2>
            <p className="text-xs leading-relaxed text-[#475569]">{overviewSummary}</p>

            <div className="space-y-2 pt-1">
              {overviewTakeaways.map((item, i) => (
                <div
                  key={i}
                  className="bg-white/80 border border-[#E2DAC8] rounded-xl px-3 py-2 text-xs font-semibold text-[#1B2438] flex items-start gap-2"
                >
                  <span className="w-5 h-5 rounded-full bg-[#E6F7F5] text-[#1A9E8F] font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: COMPONENTS */}
        {tab === 'components' && (
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              อุปกรณ์บนโต๊ะทดลองนี้ ({parts.length} ชิ้น)
            </div>
            {parts.map((p) => {
              const telem = solution.partTelemetry[p.id];
              const isSel = selectedPart?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelectPart(p.id);
                    setTab('circuit');
                  }}
                  className={`w-full text-left rounded-xl p-3 border transition-all cursor-pointer ${
                    isSel
                      ? 'bg-[#E6F7F5] border-[#1A9E8F]'
                      : 'bg-white/85 border-[#E2DAC8] hover:border-[#1A9E8F]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#1B2438]">{p.title}</span>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#1B2438] text-[#FAF7F0]">
                      {telem?.readoutPill ?? '-'}
                    </span>
                  </div>
                  {p.subtitle && (
                    <p className="text-[11px] text-[#5C6475] mt-1 leading-snug">{p.subtitle}</p>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 3: CIRCUIT (Default active — Presets + 2D Schematic + Selected Part Controls) */}
        {tab === 'circuit' && (
          <div className="space-y-3">
            {/* Quick Topology Preset Pills (Electronics 101 Lesson 4 & 5 style) */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
                  โหมดวงจรเปรียบเทียบ (Presets)
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!canUndo}
                    onClick={onUndoWire}
                    title="ย้อนกลับสายล่าสุด"
                    className="px-2 py-0.5 rounded-md border border-[#D8D0C0] text-[10px] font-bold flex items-center gap-1 disabled:opacity-40 hover:bg-[#EAE3D2] cursor-pointer"
                  >
                    <Undo2 className="w-3 h-3" /> ย้อน
                  </button>
                  <button
                    type="button"
                    onClick={onClearWires}
                    title="ถอดสายทั้งหมดเพื่อต่อเอง"
                    className="px-2 py-0.5 rounded-md border border-[#D8D0C0] text-[10px] font-bold flex items-center gap-1 hover:bg-[#EAE3D2] cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> ล้างสาย
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {presets.map((pr) => {
                  const isActive = activePresetId === pr.id;
                  return (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => onSelectPreset(pr)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                        isActive
                          ? pr.badge === 'fault'
                            ? 'bg-[#E04F3E] text-white border-[#E04F3E]'
                            : 'bg-[#1B2438] text-white border-[#1B2438]'
                          : 'bg-white text-[#1B2438] border-[#D8D0C0] hover:border-[#1A9E8F]'
                      }`}
                    >
                      {pr.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive 2D Vector Schematic */}
            <CircuitSchematic2D
              parts={parts}
              wires={wires}
              solution={solution}
              selectedPartId={selectedPart?.id ?? null}
              onSelectPart={onSelectPart}
              onToggleSwitchPart={onToggleSwitchPart}
              onResetDefault={onResetDefault}
            />

            {/* Selected Part Inspector Control Box (Pale-Teal Electronics-101 Box) */}
            {selectedPart && (
              <div className="bg-[#EAF6F4] border border-[#B5E2DC] rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wide text-[#0F5E54]">
                    {selectedPart.title}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-[#1A9E8F]">
                    {selectedTelem?.readoutPill ?? ''}
                  </span>
                </div>

                {selectedPart.subtitle && (
                  <p className="text-[11px] text-[#335C57] leading-snug">
                    {selectedPart.subtitle}
                  </p>
                )}

                {/* Knife Switch Toggle */}
                {selectedPart.kind === 'knife_switch' && (
                  <div className="pt-1 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1B2438]">
                      สถานะใบมีดสวิตช์:
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleSwitchPart(selectedPart.id)}
                      className={`px-3 py-1 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
                        selectedPart.isClosed !== false
                          ? 'bg-[#1A9E8F] text-white'
                          : 'bg-[#CBD5E1] text-[#1E293B]'
                      }`}
                    >
                      {selectedPart.isClosed !== false
                        ? '● สับลง (Switch Closed)'
                        : '○ ยกขึ้น (Switch Open)'}
                    </button>
                  </div>
                )}

                {/* Battery Polarity Flip Toggle */}
                {selectedPart.kind === 'battery_cell' && onToggleReversePart && (
                  <div className="pt-1 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1B2438]">การวางขั้วถ่าน (+/-):</span>
                    <button
                      type="button"
                      onClick={() => onToggleReversePart(selectedPart.id)}
                      className={`px-3 py-1 rounded-full text-xs font-extrabold flex items-center gap-1 transition-colors cursor-pointer ${
                        selectedPart.isReversed
                          ? 'bg-[#E04F3E] text-white'
                          : 'bg-white border border-[#1A9E8F] text-[#0F5E54]'
                      }`}
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      {selectedPart.isReversed ? 'กลับขั้วอยู่ (-/+)' : 'ขั้วปกติ (+/-)'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Extra Lab-Specific Controls (e.g., Chemistry/BMS in Mixed Lab, Pack/Load in Motor Test) */}
            {extraCircuitControls}

            {/* Optional Digital Multimeter Launcher */}
            {onToggleMultimeter && (
              <button
                type="button"
                onClick={onToggleMultimeter}
                className={`w-full py-2 px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  showMultimeter
                    ? 'bg-[#1B2438] text-[#FFD84D] border-[#1B2438]'
                    : 'bg-white hover:bg-[#EFE9DA] text-[#1B2438] border-[#D8D0C0]'
                }`}
              >
                <Gauge className="w-4 h-4" />
                {showMultimeter ? 'ซ่อนดิจิทัลมัลติมิเตอร์ (DMM)' : 'เปิดดิจิทัลมัลติมิเตอร์วัดแรงดันจุดต่างๆ'}
              </button>
            )}
          </div>
        )}

        {/* TAB 4: MATHS (Live Substituted Equations) */}
        {tab === 'maths' && (
          <div className="space-y-2.5">
            <h2 className="text-sm font-black uppercase tracking-wide text-[#1B2438]">
              สมการคำนวณสด (Live Maths)
            </h2>
            {mathCards.map((mc, idx) => (
              <div
                key={idx}
                className="bg-white/90 border border-[#E2DAC8] rounded-xl p-3 space-y-1.5"
              >
                <div className="text-[11px] font-bold text-[#5C6475]">{mc.label}</div>
                <div className="font-mono text-xs bg-[#F5EFE2] border border-[#E5DEC9] rounded-lg px-2.5 py-1.5 text-[#1B2438] flex flex-wrap items-center justify-between gap-1">
                  <span>{mc.substituted}</span>
                  <span className="font-extrabold text-[#1A9E8F]">{mc.resultHighlight}</span>
                </div>
                {mc.note && (
                  <div className="text-[11px] text-[#64748B] leading-snug">{mc.note}</div>
                )}
              </div>
            ))}

            <div className="bg-[#F2ECE1] border border-[#DFD7C6] rounded-xl p-2.5 text-[11px] text-[#475569] leading-relaxed">
              <b>ทิศทางการไหลของกระแส:</b> จุดสีเหลืองบนสายไฟแสดง <i>กระแสสมมติ (Conventional Current)</i> ไหลออกจากขั้ว <b>+</b> ผ่านโหลดแล้ววนกลับเข้าขั้ว <b>−</b> (ส่วนอิเล็กตรอนจริงในเส้นลวดจะเคลื่อนที่สวนทางจาก − ไป +)
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
