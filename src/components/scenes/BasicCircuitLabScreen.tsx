/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Scene 6 — LAB 1: Basic Open & Closed Circuit (Electronics-101 3D Isometric Workbench).
 */

import React, { useMemo, useState } from 'react';
import { useGameState } from '../../context/GameStateContext';
import { validateBasicCircuit } from '../../engine/circuitSimulator';
import { WORKBENCH_PRESETS } from '../../engine/workbenchPresets';
import { solveWorkbenchCircuit } from '../../engine/workbenchSolver';
import {
  WorkbenchChartConfig,
  WorkbenchMathFormulaCard,
  WorkbenchPartSpec,
  WorkbenchPreset,
} from '../../engine/workbenchTypes';
import { CircuitComponent } from '../../types/game';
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

export const BasicCircuitLabScreen: React.FC = () => {
  const { goToScene, completeMission } = useGameState();
  const presets = WORKBENCH_PRESETS.basic_circuit_lab;

  const [isSwitchClosed, setIsSwitchClosed] = useState<boolean>(true);
  const [isBatteryReversed, setIsBatteryReversed] = useState<boolean>(false);
  const [selectedPartId, setSelectedPartId] = useState<string | null>('sw_1');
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

  const parts = useMemo<WorkbenchPartSpec[]>(
    () => [
      {
        id: 'cell_1',
        kind: 'battery_cell',
        title: 'ถ่าน AA 1.5 V (แหล่งจ่ายไฟ)',
        subtitle: 'ดันกระแสไฟฟ้าออกจากขั้ว + วนรอบวงจรแล้วไหลกลับเข้าขั้ว − (ความต้านทานภายใน 0.15 Ω)',
        calloutLabel: 'BATTERY · 1.5V',
        position: [-0.85, 0, 0.85],
        rotationY: 0,
        schematicBox: { x: 18, y: 54, w: 18, h: 30 },
        emfVolts: 1.5,
        internalResistanceOhms: 0.15,
        capacityMah: 2000,
        isReversed: isBatteryReversed,
        terminals: [
          {
            id: 'cell_1_pos',
            partId: 'cell_1',
            label: '+',
            polarity: 'positive',
            localOffset: [0.68, 0.08, 0],
            schematicPos: [18, 36],
          },
          {
            id: 'cell_1_neg',
            partId: 'cell_1',
            label: '-',
            polarity: 'negative',
            localOffset: [-0.68, 0.08, 0],
            schematicPos: [18, 72],
          },
        ],
      },
      {
        id: 'sw_1',
        kind: 'knife_switch',
        title: 'สวิตช์ใบมีด (Knife Switch)',
        subtitle: 'ช่องว่างที่เปิด-ปิดได้: คลิกเพื่อยกใบมีดขึ้นตัดวงจร หรือสับลงเพื่อให้กระแสไหลผ่าน',
        calloutLabel: 'SWITCH',
        position: [1.25, 0, 0.55],
        rotationY: -0.35,
        schematicBox: { x: 52, y: 24, w: 22, h: 22 },
        isClosed: isSwitchClosed,
        terminals: [
          {
            id: 'sw_1_in',
            partId: 'sw_1',
            label: 'IN',
            polarity: 'neutral',
            localOffset: [-0.52, 0.12, 0],
            schematicPos: [41, 24],
          },
          {
            id: 'sw_1_out',
            partId: 'sw_1',
            label: 'OUT',
            polarity: 'neutral',
            localOffset: [0.52, 0.12, 0],
            schematicPos: [63, 24],
          },
        ],
      },
      {
        id: 'bulb_1',
        kind: 'light_bulb',
        title: 'หลอดไฟไส้ทังสเตน (5.0 Ω)',
        subtitle: 'กระแสไหลผ่านไส้หลอดบางๆ จนร้อนเปล่งแสงสีทอง สว่างเฉพาะเมื่อวงจรปิดสมบูรณ์',
        calloutLabel: 'BULB',
        position: [0.15, 0, -0.95],
        rotationY: 0,
        schematicBox: { x: 84, y: 54, w: 18, h: 26 },
        resistanceOhms: 5.0,
        ratedVolts: 1.5,
        terminals: [
          {
            id: 'bulb_1_a',
            partId: 'bulb_1',
            label: 'A',
            polarity: 'neutral',
            localOffset: [0.44, 0.14, 0],
            schematicPos: [84, 38],
          },
          {
            id: 'bulb_1_b',
            partId: 'bulb_1',
            label: 'B',
            polarity: 'neutral',
            localOffset: [-0.44, 0.14, 0],
            schematicPos: [84, 70],
          },
        ],
      },
    ],
    [isBatteryReversed, isSwitchClosed]
  );

  const solution = useMemo(() => solveWorkbenchCircuit(parts, wires), [parts, wires]);

  // Preserve 100% compatibility with existing BasicCircuitValidation
  const legacyComponents = useMemo<CircuitComponent[]>(
    () => [
      {
        id: 'cell_1',
        type: 'battery_cell',
        name: 'เซลล์ AA 1.5V',
        x: 0,
        y: 0,
        terminals: [
          { id: 'cell_1_pos', componentId: 'cell_1', label: '+', polarity: 'positive', x: 0, y: 0 },
          { id: 'cell_1_neg', componentId: 'cell_1', label: '-', polarity: 'negative', x: 0, y: 0 },
        ],
        properties: { voltage: 1.5, capacityMah: 2000, isReversed: isBatteryReversed },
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
        properties: { isClosed: isSwitchClosed },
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
        properties: { resistance: 5.0, ratedVoltage: 1.5 },
      },
    ],
    [isBatteryReversed, isSwitchClosed]
  );

  const validation = useMemo(
    () => validateBasicCircuit(legacyComponents, wires),
    [legacyComponents, wires]
  );

  const testPoints = useMemo<TestPoint[]>(() => {
    const nv = solution.nodeVoltages;
    const gnd = nv.cell_1_neg ?? 0;
    return [
      { id: 'cell_1_pos', name: 'ขั้วบวกถ่าน (+)', voltagePotential: (nv.cell_1_pos ?? 0) - gnd },
      { id: 'sw_1_in', name: 'สวิตช์ขาเข้า (IN)', voltagePotential: (nv.sw_1_in ?? 0) - gnd },
      { id: 'sw_1_out', name: 'สวิตช์ขาออก (OUT)', voltagePotential: (nv.sw_1_out ?? 0) - gnd },
      { id: 'bulb_1_a', name: 'ขั้วหลอดไฟ A', voltagePotential: (nv.bulb_1_a ?? 0) - gnd },
      { id: 'cell_1_neg', name: 'ขั้วลบถ่าน (-) กราวด์', voltagePotential: 0, isGround: true },
    ];
  }, [solution.nodeVoltages]);

  const mathCards = useMemo<WorkbenchMathFormulaCard[]>(() => {
    const iMa = Math.round(solution.totalLoadCurrentAmps * 1000);
    const vBulb = solution.terminalLoadVolts;
    const pMw = Math.round(solution.totalPowerWatts * 1000);
    return [
      {
        label: 'กฎของโอห์ม (Ohm’s Law — กระแสในวงรอบปิด)',
        equation: 'I = V ÷ (R_bulb + R_int)',
        substituted: solution.isClosedLoop
          ? `I = 1.50 V ÷ (5.0 + 0.19) Ω =`
          : `วงจรเปิด (R → ∞) → I =`,
        resultHighlight: solution.isShortCircuit
          ? '8.82 A (ลัดวงจร!)'
          : `${iMa} mA`,
        note: 'กระแสไหลเท่ากันทุกจุดในวงรอบเดี่ยว เมื่อยกสวิตช์ขึ้น กระแสจะเป็น 0 mA ทันที',
      },
      {
        label: 'กำลังไฟฟ้าที่หลอดไฟ (Electrical Power)',
        equation: 'P = V_bulb × I',
        substituted: `P = ${vBulb.toFixed(2)} V × ${(solution.totalLoadCurrentAmps).toFixed(3)} A =`,
        resultHighlight: `${pMw} mW`,
      },
    ];
  }, [solution]);

  const chart = useMemo<WorkbenchChartConfig>(() => {
    const iMa = Math.round(solution.totalLoadCurrentAmps * 1000);
    const vLoad = solution.terminalLoadVolts;
    return {
      title: 'CURRENT AGAINST VOLTAGE (I–V)',
      subtitle: `${vLoad.toFixed(2)} V → ${iMa} mA`,
      xLabel: 'แรงดัน (V)',
      yLabel: 'mA',
      xDomain: [0, 3.0],
      yDomain: [0, 600],
      series: [
        {
          id: 'r5',
          label: 'โหลด R = 5.0 Ω',
          color: '#1A9E8F',
          points: [
            { x: 0, y: 0 },
            { x: 1.5, y: 300 },
            { x: 3.0, y: 600 },
          ],
        },
      ],
      operatingPoint: {
        x: vLoad,
        y: iMa,
        label: `${iMa} mA`,
      },
    };
  }, [solution]);

  const applyPreset = (preset: WorkbenchPreset) => {
    playBenchClickTone(580, 'sine', 0.08);
    if (preset.partOverrides?.cell_1?.isReversed !== undefined) {
      setIsBatteryReversed(preset.partOverrides.cell_1.isReversed);
    }
    if (preset.partOverrides?.sw_1?.isClosed !== undefined) {
      setIsSwitchClosed(preset.partOverrides.sw_1.isClosed);
    }
    setWiresWithPreset(preset.wires, preset.id);
  };

  const handleCommitMission = () => {
    if (!validation.isSuccess) {
      playBenchClickTone(220, 'sawtooth', 0.2);
      setSaveToast(validation.statusMessage);
      setTimeout(() => setSaveToast(null), 3200);
      return;
    }
    playBenchClickTone(880, 'sine', 0.22);
    completeMission('m1', 3, 100);
    completeMission('mission_1', 3, 100);
    setShowCelebration(true);
  };

  return (
    <ElectronicsWorkbenchShell
      labId="basic_circuit_lab"
      labBadge="LAB 1 · BASICS"
      labTitle="วงจรเปิดและวงจรปิด (Open & Closed Circuits)"
      overviewHeadline="กระแสไฟฟ้าต้องการวงรอบที่ปิดสมบูรณ์"
      overviewSummary="กระแสไฟฟ้าจะไหลได้ก็ต่อเมื่อมีทางเดินครบรอบ: ออกจากขั้ว + ของถ่าน ผ่านสวิตช์และไส้หลอดไฟ แล้ววนกลับเข้าขั้ว − หากสวิตช์เปิดอยู่เพียงจุดเดียว กระแสจะหยุดไหลทุกจุดทันที"
      overviewTakeaways={[
        'ไหลออกจากขั้ว + วนผ่านโหลด แล้วกลับเข้าขั้ว − เสมอ',
        'คลิกที่สวิตช์ใบมีดบนโต๊ะ 3D หรือบนผังวงจร 2D เพื่อเปิด-ปิดวงจร',
        'ห้ามต่อสายลัดจาก + ไป − โดยไม่ผ่านหลอดไฟ เพราะจะเกิดไฟฟ้าลัดวงจรและถ่านร้อนจัด!',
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
      commitButtonLabel="บันทึกผ่านด่าน & ไป LAB 2"
      saveToast={saveToast}
      onSelectPreset={applyPreset}
      onSelectPart={setSelectedPartId}
      onToggleSwitchPart={() => {
        playBenchClickTone(660, 'triangle', 0.07);
        setIsSwitchClosed((v) => !v);
      }}
      onToggleReversePart={() => {
        playBenchClickTone(480, 'sine', 0.08);
        setIsBatteryReversed((v) => !v);
      }}
      onTerminalClick={handleTerminalClick}
      onRemoveWire={handleRemoveWire}
      onUndoWire={handleUndoWire}
      onClearWires={handleClearWires}
      onResetDefault={() => applyPreset(presets[0])}
      onCommitMission={handleCommitMission}
      onOpenHint={() => setShowHint(true)}
    >
      <WorkbenchHintModal
        isOpen={showHint}
        title="คำแนะนำจากหุ่นยนต์ VOLT (LAB 1)"
        message="ต่อสายให้เป็นวงรอบเดียว: ขั้วบวกถ่าน (+) → สวิตช์ขาเข้า (IN) → สวิตช์ขาออก (OUT) → ขั้วหลอดไฟ A และจากขั้วหลอดไฟ B → ขั้วลบถ่าน (−)"
        hint={validation.hint}
        onClose={() => setShowHint(false)}
      />

      <WorkbenchCelebrationModal
        isOpen={showCelebration}
        badge="MISSION 1 COMPLETE"
        title="สร้างวงจรปิดพื้นฐานสำเร็จ!"
        summary="เยี่ยมมาก! คุณเข้าใจหลักการไหลครบรอบของกระแสไฟฟ้าและการทำงานของสวิตช์ใบมีดแล้ว พร้อมไปเพิ่มแรงดันเป็น 3.0V ด้วยการต่ออนุกรมใน LAB 2 กันต่อเลย"
        metrics={[
          { label: 'แรงดันโหลด', value: `${solution.terminalLoadVolts.toFixed(2)} V` },
          { label: 'กระแสไหล', value: `${Math.round(solution.totalLoadCurrentAmps * 1000)} mA` },
          { label: 'กำลังไฟ', value: `${Math.round(solution.totalPowerWatts * 1000)} mW` },
        ]}
        nextLabel="ไปต่อ LAB 2: วงจรอนุกรม"
        onNext={() => goToScene('series_lab')}
        onStay={() => setShowCelebration(false)}
      />
    </ElectronicsWorkbenchShell>
  );
};
