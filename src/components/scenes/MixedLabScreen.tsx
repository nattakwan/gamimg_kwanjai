/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Scene 9 — LAB 4: Mixed Series-Parallel 2S2P Battery Pack on the Electronics-101 3D Workbench.
 */

import React, { useMemo, useState } from 'react';
import { Cpu, ShieldCheck } from 'lucide-react';
import { useGameState } from '../../context/GameStateContext';
import { validateMixed2S2PCircuit } from '../../engine/circuitSimulator';
import { WORKBENCH_PRESETS } from '../../engine/workbenchPresets';
import { solveWorkbenchCircuit } from '../../engine/workbenchSolver';
import {
  WorkbenchChartConfig,
  WorkbenchMathFormulaCard,
  WorkbenchPartSpec,
  WorkbenchPreset,
} from '../../engine/workbenchTypes';
import {
  BATTERY_CHEMISTRIES,
  CellType,
  CircuitComponent,
} from '../../types/game';
import { TestPoint } from '../common/DigitalMultimeter';
import { ElectronicsWorkbenchShell } from '../workbench3d/ElectronicsWorkbenchShell';
import {
  WorkbenchCelebrationModal,
  WorkbenchHintModal,
} from '../workbench3d/WorkbenchModals';
import {
  playBenchClickTone,
  useWorkbenchWiring,
} from '../workbench3d/useWorkbenchWiring';

export const MixedLabScreen: React.FC = () => {
  const { goToScene, updateBatteryPack, completeMission } = useGameState();
  const presets = WORKBENCH_PRESETS.mixed_lab;

  const [c1Rev, setC1Rev] = useState(false);
  const [c2Rev, setC2Rev] = useState(false);
  const [c3Rev, setC3Rev] = useState(false);
  const [c4Rev, setC4Rev] = useState(false);
  const [isBusLoadClosed, setIsBusLoadClosed] = useState(true);

  const [selectedChemistry, setSelectedChemistry] = useState<CellType>('AA_1_5V');
  const [hasBms, setHasBms] = useState(true);
  const [fuseRating, setFuseRating] = useState(10);

  const [selectedPartId, setSelectedPartId] = useState<string | null>('bus_load');
  const [showHint, setShowHint] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const {
    wires,
    activeTerminalId,
    activePresetId,
    canUndo,
    setWiresWithPreset,
    handleTerminalClick,
    handleRemoveWire,
    handleUndoWire,
    handleClearWires,
  } = useWorkbenchWiring(presets[0].wires, presets[0].id);

  const chem = BATTERY_CHEMISTRIES[selectedChemistry];
  const cellV = chem.nominalVoltage;
  const cellCap = chem.capacityMah;
  const cellR = chem.internalResistance;

  const parts = useMemo<WorkbenchPartSpec[]>(
    () => [
      {
        id: 'cell_1',
        kind: 'battery_cell',
        title: `สตริง A · ก้อนที่ 1 (${cellV.toFixed(1)}V)`,
        subtitle: 'ต้นทางสตริงบน: ต่อขั้ว + เข้าขั้ว − ของก้อนที่ 2 เพื่อเป็นชุดอนุกรม A',
        calloutLabel: `A1 · ${cellV}V`,
        position: [-1.55, 0, -0.35],
        schematicBox: { x: 18, y: 30, w: 15, h: 20 },
        emfVolts: cellV,
        internalResistanceOhms: cellR,
        capacityMah: cellCap,
        isReversed: c1Rev,
        terminals: [
          {
            id: 'cell_1_pos',
            partId: 'cell_1',
            label: '+',
            polarity: 'positive',
            localOffset: [0.68, 0.08, 0],
            schematicPos: [25, 30],
          },
          {
            id: 'cell_1_neg',
            partId: 'cell_1',
            label: '-',
            polarity: 'negative',
            localOffset: [-0.68, 0.08, 0],
            schematicPos: [11, 30],
          },
        ],
      },
      {
        id: 'cell_2',
        kind: 'battery_cell',
        title: `สตริง A · ก้อนที่ 2 (${cellV.toFixed(1)}V)`,
        subtitle: 'ปลายทางสตริงบน: ยกระดับแรงดันรวมสตริง A เป็น 2 เท่า',
        calloutLabel: `A2 · ${cellV}V`,
        position: [0.15, 0, -0.35],
        schematicBox: { x: 46, y: 30, w: 15, h: 20 },
        emfVolts: cellV,
        internalResistanceOhms: cellR,
        capacityMah: cellCap,
        isReversed: c2Rev,
        terminals: [
          {
            id: 'cell_2_pos',
            partId: 'cell_2',
            label: '+',
            polarity: 'positive',
            localOffset: [0.68, 0.08, 0],
            schematicPos: [53, 30],
          },
          {
            id: 'cell_2_neg',
            partId: 'cell_2',
            label: '-',
            polarity: 'negative',
            localOffset: [-0.68, 0.08, 0],
            schematicPos: [39, 30],
          },
        ],
      },
      {
        id: 'cell_3',
        kind: 'battery_cell',
        title: `สตริง B · ก้อนที่ 3 (${cellV.toFixed(1)}V)`,
        subtitle: 'ต้นทางสตริงล่าง: ต่อขั้ว + เข้าขั้ว − ของก้อนที่ 4 เพื่อเป็นชุดอนุกรม B',
        calloutLabel: `B1 · ${cellV}V`,
        position: [-1.55, 0, 0.75],
        schematicBox: { x: 18, y: 68, w: 15, h: 20 },
        emfVolts: cellV,
        internalResistanceOhms: cellR,
        capacityMah: cellCap,
        isReversed: c3Rev,
        terminals: [
          {
            id: 'cell_3_pos',
            partId: 'cell_3',
            label: '+',
            polarity: 'positive',
            localOffset: [0.68, 0.08, 0],
            schematicPos: [25, 68],
          },
          {
            id: 'cell_3_neg',
            partId: 'cell_3',
            label: '-',
            polarity: 'negative',
            localOffset: [-0.68, 0.08, 0],
            schematicPos: [11, 68],
          },
        ],
      },
      {
        id: 'cell_4',
        kind: 'battery_cell',
        title: `สตริง B · ก้อนที่ 4 (${cellV.toFixed(1)}V)`,
        subtitle: 'ปลายทางสตริงล่าง: นำขั้ว + ไปขนานกับก้อน 2 เข้าบัสบาร์เอาต์พุต',
        calloutLabel: `B2 · ${cellV}V`,
        position: [0.15, 0, 0.75],
        schematicBox: { x: 46, y: 68, w: 15, h: 20 },
        emfVolts: cellV,
        internalResistanceOhms: cellR,
        capacityMah: cellCap,
        isReversed: c4Rev,
        terminals: [
          {
            id: 'cell_4_pos',
            partId: 'cell_4',
            label: '+',
            polarity: 'positive',
            localOffset: [0.68, 0.08, 0],
            schematicPos: [53, 68],
          },
          {
            id: 'cell_4_neg',
            partId: 'cell_4',
            label: '-',
            polarity: 'negative',
            localOffset: [-0.68, 0.08, 0],
            schematicPos: [39, 68],
          },
        ],
      },
      {
        id: 'bus_load',
        kind: 'busbar_load',
        title: `บัสบาร์เอาต์พุต & หลอดทดสอบแพ็ก (${(cellV * 2).toFixed(1)}V)`,
        subtitle: 'รวมพลังงานจากสตริง A และ B (สังเกตจุดกระแสจาก 2 สตริงไหลมารวมกันจ่ายโหลด!)',
        calloutLabel: 'PACK OUTPUT',
        position: [1.85, 0, 0.2],
        rotationY: Math.PI / 2,
        schematicBox: { x: 84, y: 49, w: 18, h: 34 },
        resistanceOhms: 10.0,
        ratedVolts: cellV * 2,
        isClosed: isBusLoadClosed,
        terminals: [
          {
            id: 'bus_pos',
            partId: 'bus_load',
            label: 'BUS +',
            polarity: 'positive',
            localOffset: [-0.44, 0.14, 0],
            schematicPos: [84, 30],
          },
          {
            id: 'bus_neg',
            partId: 'bus_load',
            label: 'BUS −',
            polarity: 'negative',
            localOffset: [0.44, 0.14, 0],
            schematicPos: [84, 68],
          },
        ],
      },
    ],
    [cellV, cellR, cellCap, c1Rev, c2Rev, c3Rev, c4Rev, isBusLoadClosed]
  );

  const solution = useMemo(() => solveWorkbenchCircuit(parts, wires), [parts, wires]);

  const legacyComponents = useMemo<CircuitComponent[]>(
    () => [
      {
        id: 'cell_1',
        type: 'battery_cell',
        name: 'ก้อน 1 (A)',
        x: 0,
        y: 0,
        terminals: [
          { id: 'cell_1_pos', componentId: 'cell_1', label: '+', polarity: 'positive', x: 0, y: 0 },
          { id: 'cell_1_neg', componentId: 'cell_1', label: '-', polarity: 'negative', x: 0, y: 0 },
        ],
        properties: { voltage: cellV, capacityMah: cellCap, isReversed: c1Rev },
      },
      {
        id: 'cell_2',
        type: 'battery_cell',
        name: 'ก้อน 2 (A)',
        x: 0,
        y: 0,
        terminals: [
          { id: 'cell_2_pos', componentId: 'cell_2', label: '+', polarity: 'positive', x: 0, y: 0 },
          { id: 'cell_2_neg', componentId: 'cell_2', label: '-', polarity: 'negative', x: 0, y: 0 },
        ],
        properties: { voltage: cellV, capacityMah: cellCap, isReversed: c2Rev },
      },
      {
        id: 'cell_3',
        type: 'battery_cell',
        name: 'ก้อน 3 (B)',
        x: 0,
        y: 0,
        terminals: [
          { id: 'cell_3_pos', componentId: 'cell_3', label: '+', polarity: 'positive', x: 0, y: 0 },
          { id: 'cell_3_neg', componentId: 'cell_3', label: '-', polarity: 'negative', x: 0, y: 0 },
        ],
        properties: { voltage: cellV, capacityMah: cellCap, isReversed: c3Rev },
      },
      {
        id: 'cell_4',
        type: 'battery_cell',
        name: 'ก้อน 4 (B)',
        x: 0,
        y: 0,
        terminals: [
          { id: 'cell_4_pos', componentId: 'cell_4', label: '+', polarity: 'positive', x: 0, y: 0 },
          { id: 'cell_4_neg', componentId: 'cell_4', label: '-', polarity: 'negative', x: 0, y: 0 },
        ],
        properties: { voltage: cellV, capacityMah: cellCap, isReversed: c4Rev },
      },
    ],
    [cellV, cellCap, c1Rev, c2Rev, c3Rev, c4Rev]
  );

  const validation = useMemo(
    () => validateMixed2S2PCircuit(legacyComponents, wires),
    [legacyComponents, wires]
  );

  const testPoints = useMemo<TestPoint[]>(() => {
    const nv = solution.nodeVoltages;
    const gnd = nv.bus_neg ?? nv.cell_1_neg ?? 0;
    return [
      { id: 'bus_neg', name: 'บัสบาร์ขั้วลบ (-) กราวด์ 0V', voltagePotential: 0, isGround: true },
      { id: 'cell_1_pos', name: 'จุดกลางสตริง A (A1+)', voltagePotential: (nv.cell_1_pos ?? 0) - gnd },
      { id: 'cell_2_pos', name: 'ปลายสตริง A (A2+)', voltagePotential: (nv.cell_2_pos ?? 0) - gnd },
      { id: 'cell_3_pos', name: 'จุดกลางสตริง B (B1+)', voltagePotential: (nv.cell_3_pos ?? 0) - gnd },
      { id: 'cell_4_pos', name: 'ปลายสตริง B (B2+)', voltagePotential: (nv.cell_4_pos ?? 0) - gnd },
      { id: 'bus_pos', name: 'บัสบาร์เอาต์พุตบวก (BUS +)', voltagePotential: (nv.bus_pos ?? 0) - gnd },
    ];
  }, [solution.nodeVoltages]);

  const packV = cellV * 2;
  const packCap = cellCap * 2;
  const energyWh = (packV * packCap) / 1000;

  const mathCards = useMemo<WorkbenchMathFormulaCard[]>(() => {
    const iStrA = Math.round(Math.abs(solution.partTelemetry.cell_2?.currentAmps ?? 0) * 1000);
    const iStrB = Math.round(Math.abs(solution.partTelemetry.cell_4?.currentAmps ?? 0) * 1000);
    const iOut = Math.round(solution.totalLoadCurrentAmps * 1000);
    return [
      {
        label: 'สมการแพ็กแบตเตอรี่ผสม 2S2P (แรงดัน & ความจุ)',
        equation: 'V_pack = 2 × V_cell , C_pack = 2 × C_cell',
        substituted: `2 × ${cellV.toFixed(1)}V | 2 × ${cellCap}mAh =`,
        resultHighlight: `${packV.toFixed(1)} V · ${packCap.toLocaleString()} mAh`,
        note: `พลังงานรวม E = V × Ah = ${energyWh.toFixed(1)} Wh, ความต้านทานภายในรวม R_int = (2 × ${cellR}) ÷ 2 = ${cellR.toFixed(3)} Ω`,
      },
      {
        label: 'การรวมกระแสจาก 2 สตริงอนุกรม (String A + String B)',
        equation: 'I_bus = I_stringA + I_stringB',
        substituted: `${iStrA} mA + ${iStrB} mA =`,
        resultHighlight: `${iOut} mA`,
      },
    ];
  }, [cellV, cellCap, cellR, packV, packCap, energyWh, solution]);

  const chart = useMemo<WorkbenchChartConfig>(() => {
    return {
      title: 'PACK ENERGY COMPARISON (2S2P vs 2S1P)',
      subtitle: `${packV.toFixed(1)} V · ${packCap.toLocaleString()} mAh (${energyWh.toFixed(1)} Wh)`,
      xLabel: 'ความจุจ่ายไฟ (Ah)',
      yLabel: 'V',
      xDomain: [0, (packCap / 1000) * 1.15],
      yDomain: [0, packV * 1.2],
      series: [
        {
          id: '2s2p',
          label: `ผสม 2S2P (${packV.toFixed(1)}V)`,
          color: '#1A9E8F',
          points: [
            { x: 0, y: packV },
            { x: (packCap / 1000) * 0.9, y: packV * 0.93 },
            { x: packCap / 1000, y: packV * 0.65 },
          ],
        },
        {
          id: '2s1p',
          label: 'อนุกรมเดี่ยว 2S1P',
          color: '#94A3B8',
          dashed: true,
          points: [
            { x: 0, y: packV },
            { x: (cellCap / 1000) * 0.9, y: packV * 0.9 },
            { x: cellCap / 1000, y: packV * 0.6 },
          ],
        },
      ],
      operatingPoint: validation.isSuccess
        ? {
            x: (packCap / 1000) * 0.5,
            y: solution.terminalLoadVolts || packV * 0.96,
            label: '2S2P',
          }
        : undefined,
    };
  }, [packV, packCap, cellCap, energyWh, validation.isSuccess, solution.terminalLoadVolts]);

  const applyPreset = (preset: WorkbenchPreset) => {
    playBenchClickTone(580, 'sine', 0.08);
    const ov = preset.partOverrides;
    if (ov?.cell_1?.isReversed !== undefined) setC1Rev(ov.cell_1.isReversed);
    if (ov?.cell_2?.isReversed !== undefined) setC2Rev(ov.cell_2.isReversed);
    if (ov?.cell_3?.isReversed !== undefined) setC3Rev(ov.cell_3.isReversed);
    if (ov?.cell_4?.isReversed !== undefined) setC4Rev(ov.cell_4.isReversed);
    if (ov?.bus_load?.isClosed !== undefined) setIsBusLoadClosed(ov.bus_load.isClosed);
    setWiresWithPreset(preset.wires, preset.id);
  };

  const handleCommitMission = () => {
    if (!validation.isSuccess) {
      playBenchClickTone(220, 'sawtooth', 0.2);
      setSaveToast(validation.statusMessage);
      setTimeout(() => setSaveToast(null), 3200);
      return;
    }

    playBenchClickTone(880, 'sine', 0.25);
    updateBatteryPack({
      id: `pack_mixed_${selectedChemistry}`,
      name: `${chem.name.split('(')[0].trim()} (2S2P ${packV.toFixed(1)}V ${packCap}mAh)`,
      configType: 'mixed_series_parallel',
      seriesCount: 2,
      parallelCount: 2,
      totalCells: 4,
      nominalVoltage: packV,
      nominalCapacityMah: packCap,
      totalVoltage: packV,
      totalCapacityMah: packCap,
      internalResistance: cellR,
      isValidated: true,
      notes: `เซลล์ ${chem.name} พร้อมระบบ BMS และฟิวส์ ${fuseRating}A`,
      cellType: selectedChemistry,
      hasBms,
      fuseRatingAmps: fuseRating,
      isBalanced: true,
    });
    completeMission('m4', 3, 100);
    completeMission('mission_4', 3, 100);
    setShowCelebration(true);
  };

  const extraControls = (
    <div className="bg-white/85 border border-[#E2DAC8] rounded-xl p-3 space-y-2.5 text-xs">
      <div className="font-extrabold text-[#1B2438] flex items-center gap-1.5">
        <Cpu className="w-3.5 h-3.5 text-[#1A9E8F]" />
        <span>ตั้งค่าเคมีเซลล์ & ระบบความปลอดภัยแพ็ก</span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {(['AA_1_5V', 'LiFePO4_3_2V', 'LiIon_3_7V', 'LeadAcid_2_0V'] as CellType[]).map((ct) => {
          const info = BATTERY_CHEMISTRIES[ct];
          const active = selectedChemistry === ct;
          return (
            <button
              key={ct}
              type="button"
              onClick={() => {
                playBenchClickTone(520, 'sine', 0.06);
                setSelectedChemistry(ct);
              }}
              className={`px-2 py-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                active
                  ? 'bg-[#1B2438] text-white border-[#1B2438]'
                  : 'bg-[#FAF7F0] text-[#1B2438] border-[#D8D0C0] hover:border-[#1A9E8F]'
              }`}
            >
              <div className="font-extrabold text-[11px] leading-tight">
                {ct.replace('_', ' ').split(' ')[0]} ({info.nominalVoltage}V)
              </div>
              <div className="text-[10px] opacity-80 font-mono">{info.capacityMah} mAh</div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-1 border-t border-[#EAE3D2]">
        <label className="flex items-center gap-1.5 font-bold cursor-pointer">
          <input
            type="checkbox"
            checked={hasBms}
            onChange={(e) => setHasBms(e.target.checked)}
            className="accent-[#1A9E8F]"
          />
          <ShieldCheck className="w-3.5 h-3.5 text-[#1A9E8F]" />
          <span>ติดตั้งบอร์ด BMS</span>
        </label>

        <div className="flex items-center gap-1">
          <span className="text-[11px] text-[#5C6475] font-semibold">ฟิวส์:</span>
          {[5, 10, 15].map((amp) => (
            <button
              key={amp}
              type="button"
              onClick={() => setFuseRating(amp)}
              className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold cursor-pointer ${
                fuseRating === amp
                  ? 'bg-[#1A9E8F] text-white'
                  : 'bg-[#EFE9DA] text-[#1B2438]'
              }`}
            >
              {amp}A
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <ElectronicsWorkbenchShell
      labId="mixed_lab"
      labBadge="LAB 4 · MIXED PACK (2S2P)"
      labTitle="การประกอบแพ็กแบตเตอรี่แบบผสม 2S2P (เพิ่มทั้งแรงดันและความจุ)"
      overviewHeadline="รวมพลังอนุกรม + ขนาน เพื่อแพ็กแบตเตอรี่จักรยานแข่ง"
      overviewSummary="รถจักรยานไฟฟ้าต้องการทั้งแรงดันสูง (เพื่อให้มอเตอร์ทำความเร็วได้ดี) และความจุสูง (เพื่อให้วิ่งได้จนจบการแข่งขัน) เราจึงต่อถ่านอนุกรมกัน 2 สตริง (สตริงละ 2 ก้อน) แล้วนำทั้ง 2 สตริงมาขนานเข้าบัสบาร์เดียวกัน!"
      overviewTakeaways={[
        'สตริง A (ก้อน 1 → 2) และสตริง B (ก้อน 3 → 4) ต่ออนุกรมกันให้ได้แรงดัน 2 เท่า',
        'นำขั้วบวกปลายสตริงมารวมที่ BUS + และขั้วลบต้นสตริงมารวมที่ BUS −',
        'ความต้านทานภายในสุทธิเท่ากับเซลล์เดี่ยว ช่วยลดแรงดันตกคร่อมตอนเร่งมอเตอร์!',
      ]}
      statusMessage={validation.statusMessage}
      alertType={validation.alertType}
      parts={parts}
      wires={wires}
      solution={solution}
      presets={presets}
      activePresetId={activePresetId}
      selectedPartId={selectedPartId}
      activeTerminalId={activeTerminalId}
      mathCards={mathCards}
      chart={chart}
      testPoints={testPoints}
      canUndo={canUndo}
      isMissionGoalMet={validation.isSuccess}
      commitButtonLabel="บันทึกแพ็ก 2S2P & ไป LAB 5"
      saveToast={saveToast}
      onSelectPreset={applyPreset}
      onSelectPart={setSelectedPartId}
      onToggleSwitchPart={() => setIsBusLoadClosed((v) => !v)}
      onToggleReversePart={(partId) => {
        playBenchClickTone(480, 'sine', 0.08);
        if (partId === 'cell_1') setC1Rev((v) => !v);
        if (partId === 'cell_2') setC2Rev((v) => !v);
        if (partId === 'cell_3') setC3Rev((v) => !v);
        if (partId === 'cell_4') setC4Rev((v) => !v);
      }}
      onTerminalClick={handleTerminalClick}
      onRemoveWire={handleRemoveWire}
      onUndoWire={handleUndoWire}
      onClearWires={handleClearWires}
      onResetDefault={() => applyPreset(presets[0])}
      onCommitMission={handleCommitMission}
      onOpenHint={() => setShowHint(true)}
      extraCircuitControls={extraControls}
    >
      <WorkbenchHintModal
        isOpen={showHint}
        title="คำแนะนำจากหุ่นยนต์ VOLT (LAB 4: แพ็กผสม 2S2P)"
        message="1) อนุกรมสตริง A: cell_1_pos → cell_2_neg | 2) อนุกรมสตริง B: cell_3_pos → cell_4_neg | 3) ขนานขั้วบวก cell_2_pos ↔ cell_4_pos → bus_pos | 4) ขนานขั้วลบ cell_1_neg ↔ cell_3_neg → bus_neg"
        hint={validation.hint}
        onClose={() => setShowHint(false)}
      />

      <WorkbenchCelebrationModal
        isOpen={showCelebration}
        badge="MISSION 4 COMPLETE"
        title="บันทึกแพ็กแบตเตอรี่ 2S2P เข้าคลังสำเร็จ!"
        summary="เยี่ยมยอด! แพ็กแบตเตอรี่ 2S2P ของคุณพร้อมแล้ว ด่านสุดท้ายในห้องแล็บ (LAB 5) เราจะนำแพ็กนี้ไปต่อขับมอเตอร์กระแสตรงบนแท่น Dyno เพื่อวัดรอบ RPM และแรงบิดจริง!"
        metrics={[
          { label: 'แรงดันแพ็ก', value: `${packV.toFixed(1)} V` },
          { label: 'ความจุแพ็ก', value: `${packCap.toLocaleString()} mAh` },
          { label: 'พลังงานรวม', value: `${energyWh.toFixed(1)} Wh` },
        ]}
        nextLabel="ไปต่อ LAB 5: ทดสอบมอเตอร์"
        onNext={() => goToScene('motor_test')}
        onStay={() => setShowCelebration(false)}
      />
    </ElectronicsWorkbenchShell>
  );
};
