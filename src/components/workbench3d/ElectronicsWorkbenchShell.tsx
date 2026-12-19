/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ElectronicsWorkbenchShell — Complete 5-Zone Interactive 3D Lab Shell for Scenes 6–10
 * combining the Three.js Isometric Workbench, Camera Pill Toolbar, Floating Live XY Chart,
 * 4-Tab Right Inspector, Digital Multimeter Drawer, and Bottom Lab 1–5 Carousel Strip.
 */

import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Map,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { useGameState } from '../../context/GameStateContext';
import { CircuitWire } from '../../types/game';
import { LAB_STRIP_ITEMS } from '../../engine/workbenchPresets';
import {
  WorkbenchChartConfig,
  WorkbenchLabId,
  WorkbenchMathFormulaCard,
  WorkbenchPartSpec,
  WorkbenchPreset,
  WorkbenchSolution,
} from '../../engine/workbenchTypes';
import { DigitalMultimeter, TestPoint } from '../common/DigitalMultimeter';
import { CameraToolbar, WorkbenchViewSettings } from './CameraToolbar';
import { LiveXYChart } from './LiveXYChart';
import { WorkbenchCameraHandle, WorkbenchCanvas } from './WorkbenchCanvas';
import { WorkbenchInspector } from './WorkbenchInspector';

interface ElectronicsWorkbenchShellProps {
  labId: WorkbenchLabId;
  labBadge: string;
  labTitle: string;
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
  activeTerminalId: string | null;
  mathCards: WorkbenchMathFormulaCard[];
  chart: WorkbenchChartConfig;
  testPoints?: TestPoint[];
  canUndo: boolean;
  isMissionGoalMet: boolean;
  commitButtonLabel: string;
  saveToast?: string | null;
  onSelectPreset: (preset: WorkbenchPreset) => void;
  onSelectPart: (partId: string) => void;
  onToggleSwitchPart: (partId: string) => void;
  onToggleReversePart?: (partId: string) => void;
  onTerminalClick: (terminalId: string) => void;
  onRemoveWire: (wireId: string) => void;
  onUndoWire: () => void;
  onClearWires: () => void;
  onResetDefault: () => void;
  onCommitMission: () => void;
  onOpenHint?: () => void;
  extraCircuitControls?: React.ReactNode;
  children?: React.ReactNode; // Modals (Celebration / Hint / Compare)
}

export const ElectronicsWorkbenchShell: React.FC<ElectronicsWorkbenchShellProps> = ({
  labId,
  labBadge,
  labTitle,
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
  activeTerminalId,
  mathCards,
  chart,
  testPoints,
  canUndo,
  isMissionGoalMet,
  commitButtonLabel,
  saveToast,
  onSelectPreset,
  onSelectPart,
  onToggleSwitchPart,
  onToggleReversePart,
  onTerminalClick,
  onRemoveWire,
  onUndoWire,
  onClearWires,
  onResetDefault,
  onCommitMission,
  onOpenHint,
  extraCircuitControls,
  children,
}) => {
  const { state, goToScene } = useGameState();
  const camRef = useRef<WorkbenchCameraHandle | null>(null);
  const [showMultimeter, setShowMultimeter] = useState(false);
  const [viewSettings, setViewSettings] = useState<WorkbenchViewSettings>({
    showCallouts: true,
    showCurrent: true,
    showGrid: true,
    turntable: false,
  });

  const currentIdx = LAB_STRIP_ITEMS.findIndex((i) => i.sceneId === labId);
  const prevItem = currentIdx > 0 ? LAB_STRIP_ITEMS[currentIdx - 1] : null;
  const nextItem =
    currentIdx >= 0 && currentIdx < LAB_STRIP_ITEMS.length - 1
      ? LAB_STRIP_ITEMS[currentIdx + 1]
      : null;

  const isLabCompleted = (item: (typeof LAB_STRIP_ITEMS)[number]) =>
    state.missions.some(
      (m) => m.isCompleted && (m.targetScene === item.sceneId || item.missionIds.includes(m.id))
    );

  const completedLabsCount = LAB_STRIP_ITEMS.filter(isLabCompleted).length;

  return (
    <div className="flex-1 flex flex-col bg-[#F5EFE2] text-[#1B2438] min-h-[calc(100vh-56px)] overflow-hidden">
      {/* Top Sub-Header Strip (Electronics-101 Title & Progress Bar) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#FAF7F0] border-b border-[#DFD7C6]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => goToScene('mission_map')}
            className="px-2.5 py-1 rounded-lg bg-[#EFE9DA] hover:bg-[#E4DCC8] text-xs font-bold text-[#1B2438] flex items-center gap-1 cursor-pointer"
          >
            <Map className="w-3.5 h-3.5 text-[#1A9E8F]" />
            <span>แผนที่ภารกิจ</span>
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-md bg-[#1B2438] text-[#FFD84D]">
                {labBadge}
              </span>
              <h1 className="text-sm sm:text-base font-black tracking-tight text-[#1B2438]">
                {labTitle}
              </h1>
            </div>
          </div>
        </div>

        {/* Right Progress Pill + Hint + Commit Mission CTA */}
        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-xl bg-[#F2ECE1] border border-[#DFD7C6] text-xs">
            <span className="font-extrabold text-[#5C6475]">LABS</span>
            <div className="w-16 h-2 rounded-full bg-[#DFD7C6] overflow-hidden">
              <div
                className="h-full bg-[#1A9E8F] transition-all"
                style={{ width: `${(completedLabsCount / LAB_STRIP_ITEMS.length) * 100}%` }}
              />
            </div>
            <span className="font-mono font-extrabold text-[#1B2438]">
              {completedLabsCount}/{LAB_STRIP_ITEMS.length}
            </span>
          </div>

          {onOpenHint && (
            <button
              type="button"
              onClick={onOpenHint}
              className="px-2.5 py-1.5 rounded-xl border border-[#D8D0C0] bg-white hover:bg-[#EFE9DA] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#1A9E8F]" />
              <span className="hidden sm:inline">คำใบ้ VOLT</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCommitMission}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer ${
              isMissionGoalMet
                ? 'bg-[#1A9E8F] hover:bg-[#158578] text-white shadow-[#1A9E8F]/30 ring-2 ring-[#1A9E8F]/30'
                : 'bg-[#1B2438] hover:bg-[#2A3652] text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{commitButtonLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Split Body: Center 3D Isometric Workbench + Right 4-Tab Inspector */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 relative">
        {/* Center 3D Workbench Region */}
        <div className="relative flex-1 min-h-[380px] lg:min-h-0">
          <WorkbenchCanvas
            ref={camRef}
            parts={parts}
            wires={wires}
            solution={solution}
            selectedPartId={selectedPartId}
            activeTerminalId={activeTerminalId}
            viewSettings={viewSettings}
            onSelectPart={onSelectPart}
            onToggleSwitchPart={onToggleSwitchPart}
            onTerminalClick={onTerminalClick}
            onRemoveWire={onRemoveWire}
          />

          {/* Micro Controls Legend Top-Left */}
          <div className="pointer-events-none absolute top-3 left-3 z-10 hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF7F0]/85 backdrop-blur-xs border border-[#D8D0C0] text-[11px] text-[#5C6475] font-medium">
            <span>คลิกขั้วทองเหลืองเพื่อต่อสาย · คลิกสวิตช์เพื่อเปิด/ปิด · Q/E หมุน · R รีเซ็ตมุมกล้อง</span>
          </div>

          {/* Save Toast */}
          {saveToast && (
            <div className="absolute top-12 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-[#1B2438] text-[#FAF7F0] text-xs font-bold shadow-xl border border-[#1A9E8F]">
              {saveToast}
            </div>
          )}

          {/* Optional Digital Multimeter Modal */}
          {showMultimeter && testPoints && testPoints.length > 0 && (
            <DigitalMultimeter
              testPoints={testPoints}
              isOpen={showMultimeter}
              onClose={() => setShowMultimeter(false)}
              circuitIsClosed={solution.isClosedLoop}
            />
          )}

          {/* Floating Bottom-Right Live XY Chart */}
          <LiveXYChart chart={chart} />

          {/* Floating Bottom-Center Camera Toolbar */}
          <CameraToolbar
            onRotateLeft={() => camRef.current?.rotateLeft()}
            onRotateRight={() => camRef.current?.rotateRight()}
            onZoomOut={() => camRef.current?.zoomOut()}
            onZoomIn={() => camRef.current?.zoomIn()}
            onResetView={() => camRef.current?.resetView()}
            onTopView={() => camRef.current?.topView()}
            viewSettings={viewSettings}
            onChangeViewSettings={setViewSettings}
          />
        </div>

        {/* Right 4-Tab Inspector */}
        <WorkbenchInspector
          overviewHeadline={overviewHeadline}
          overviewSummary={overviewSummary}
          overviewTakeaways={overviewTakeaways}
          statusMessage={statusMessage}
          alertType={alertType}
          parts={parts}
          wires={wires}
          solution={solution}
          presets={presets}
          activePresetId={activePresetId}
          selectedPartId={selectedPartId}
          mathCards={mathCards}
          canUndo={canUndo}
          onSelectPreset={onSelectPreset}
          onSelectPart={onSelectPart}
          onToggleSwitchPart={onToggleSwitchPart}
          onToggleReversePart={onToggleReversePart}
          onUndoWire={onUndoWire}
          onClearWires={onClearWires}
          onResetDefault={onResetDefault}
          onToggleMultimeter={
            testPoints && testPoints.length > 0
              ? () => setShowMultimeter((s) => !s)
              : undefined
          }
          showMultimeter={showMultimeter}
          extraCircuitControls={extraCircuitControls}
        />
      </div>

      {/* Bottom Horizontal Lab 1–5 Lesson Strip (Electronics 101 style) */}
      <div className="bg-[#FAF7F0] border-t border-[#DFD7C6] px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 flex-1">
          {LAB_STRIP_ITEMS.map((item) => {
            const isCurrent = item.sceneId === labId;
            const isDone = isLabCompleted(item);
            return (
              <button
                key={item.sceneId}
                type="button"
                onClick={() => goToScene(item.sceneId)}
                className={`relative shrink-0 px-3 py-1.5 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                  isCurrent
                    ? 'bg-white border-2 border-[#1A9E8F] shadow-xs'
                    : 'bg-[#F3ECE0]/80 border-[#DFD7C6] hover:bg-white'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs font-black ${
                    isCurrent
                      ? 'bg-[#1A9E8F] text-white'
                      : isDone
                      ? 'bg-[#E6F7F5] text-[#0F5E54]'
                      : 'bg-[#E5DEC9] text-[#5C6475]'
                  }`}
                >
                  {isDone ? <Check className="w-4 h-4" /> : item.labNumber}
                </div>
                <div>
                  <div className="text-xs font-extrabold text-[#1B2438] leading-tight">
                    {item.shortTitle}
                  </div>
                  <div className="text-[10px] text-[#64748B] font-medium leading-tight">
                    {item.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Prev / Next Lesson Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!prevItem}
            onClick={() => prevItem && goToScene(prevItem.sceneId)}
            title="บทเรียนก่อนหน้า"
            className="p-2 rounded-xl border border-[#D8D0C0] bg-white hover:bg-[#EFE9DA] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              nextItem ? goToScene(nextItem.sceneId) : goToScene('bike_garage')
            }
            title={nextItem ? 'บทเรียนถัดไป' : 'ไปโรงเก็บจักรยานแข่ง'}
            className="p-2 rounded-xl bg-[#1B2438] hover:bg-[#2B3856] text-white cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {children}
    </div>
  );
};
