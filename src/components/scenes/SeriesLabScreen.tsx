/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Scene 7 — LAB 2: Series Battery Cells 2S (3.0V) on the Electronics-101 3D Workbench.
 */

import React, { useMemo, useState } from 'react';
import { useGameState } from '../../context/GameStateContext';
import { validateSeriesCircuit } from '../../engine/circuitSimulator';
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

export const SeriesLabScreen: React.FC = () => {
  const { goToScene, completeMission } = useGameState();
  const presets = WORKBENCH_PRESETS.series_lab;

  const [isSwitchClosed, setIsSwitchClosed] = useState<boolean>(true);
  const [c1Reversed, setC1Reversed] = useState<boolean>(false);
  const [c2Reversed, setC2Reversed] = useState<boolean>(false);
  const [selectedPartId, setSelectedPartId] = useState<string | null>('cell_2');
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
        title: 'ถ่าน AA ก้อนที่ 1 (1.5 V)',
        subtitle: 'เซลล์ต้นทาง: ต่อขั้ว + ของก้อนที่ 1 เข้ากับขั้ว − ของก้อนที่ 2 เพื่อเสริมแรงดันเป็นสองเท่า',
        calloutLabel: 'CELL 1 · 1.5V',
        position: [-1.45, 0, 0.95],
        schematicBox: { x: 18, y: 70, w: 18, h: 24 },
        emfVolts: 1.5,
        internalResistanceOhms: 0.15,
        capacityMah: 2000,
        isReversed: c1Reversed,
        terminals: [
          {
            id: 'cell_1_pos',
            partId: 'cell_1',
            label: '+',
            polarity: 'positive',
            localOffset: [0.68, 0.08, 0],
            schematicPos: [18, 57],
          },
          {
            id: 'cell_1_neg',
            partId: 'cell_1',
            label: '-',
            polarity: 'negative',
            localOffset: [-0.68, 0.08, 0],
            schematicPos: [18, 83],
          },
        ],
      },
      {
        id: 'cell_2',
        kind: 'battery_cell',
        title: 'ถ่าน AA ก้อนที่ 2 (1.5 V)',
        subtitle: 'เซลล์เสริมแรงดัน: หากวางกลับขั้ว แรงดัน +1.5V จะหักล้างกับ −1.5V จนเหลือ 0V!',
        calloutLabel: 'CELL 2 · 1.5V',
        position: [0.45, 0, 0.95],
        schematicBox: { x: 18, y: 36, w: 18, h: 24 },
        emfVolts: 1.5,
        internalResistanceOhms: 0.15,
        capacityMah: 2000,
        isReversed: c2Reversed,
        terminals: [
          {
            id: 'cell_2_pos',
            partId: 'cell_2',
            label: '+',
            polarity: 'positive',
            localOffset: [0.68, 0.08, 0],
            schematicPos: [18, 23],
          },
          {
            id: 'cell_2_neg',
            partId: 'cell_2',
            label: '-',
            polarity: 'negative',
            localOffset: [-0.68, 0.08, 0],
            schematicPos: [18, 49],
          },
        ],
      },
      {
        id: 'sw_1',
        kind: 'knife_switch',
        title: 'สวิตช์ใบมีด (Knife Switch)',
        subtitle: 'เปิด-ปิดกระแสจากชุดแบตเตอรี่อนุกรม 3.0 V',
        calloutLabel: 'SWITCH',
        position: [1.35, 0, -0.35],
        rotationY: -0.45,
        schematicBox: { x: 52, y: 23, w: 22, h: 20 },
        isClosed: isSwitchClosed,
        terminals: [
          {
            id: 'sw_1_in',
            partId: 'sw_1',
            label: 'IN',
            polarity: 'neutral',
            localOffset: [-0.52, 0.12, 0],
            schematicPos: [41, 23],
          },
          {
            id: 'sw_1_out',
            partId: 'sw_1',
            label: 'OUT',
            polarity: 'neutral',
            localOffset: [0.52, 0.12, 0],
            schematicPos: [63, 23],
          },
        ],
      },
      {
        id: 'bulb_1',
        kind: 'light_bulb',
        title: 'หลอดไฟพิกัด 3.0 V (10.0 Ω)',
        subtitle: 'ต้องการแรงดัน 3.0 V จึงจะสว่างเต็มพิกัด (หากจ่ายแค่ 1.5 V จะสว่างเพียง ~25% ของกำลังปกติ)',
        calloutLabel: 'BULB · 3V',
        position: [-0.45, 0, -0.95],
        schematicBox: { x: 84, y: 53, w: 18, h: 28 },
        resistanceOhms: 10.0,
        ratedVolts: 3.0,
        terminals: [
          {
            id: 'bulb_1_a',
            partId: 'bulb_1',
            label: 'A',
            polarity: 'neutral',
            localOffset: [0.44, 0.14, 0],
            schematicPos: [84, 37],
          },
          {
            id: 'bulb_1_b',
            partId: 'bulb_1',
            label: 'B',
            polarity: 'neutral',
            localOffset: [-0.44, 0.14, 0],
            schematicPos: [84, 69],
          },
        ],
      },
    ],
    [c1Reversed, c2Reversed, isSwitchClosed]
  );

  const solution = useMemo(() => solveWorkbenchCircuit(parts, wires), [parts, wires]);

  const legacyComponents = useMemo<CircuitComponent[]>(
    () => [
      {
        id: 'cell_1',
        type: 'battery_cell',
        name: 'ถ่าน AA ก้อนที่ 1',
        x: 0,
        y: 0,
        terminals: [
          { id: 'cell_1_pos', componentId: 'cell_1', label: '+', polarity: 'positive', x: 0, y: 0 },
          { id: 'cell_1_neg', componentId: 'cell_1', label: '-', polarity: 'negative', x: 0, y: 0 },
        ],
        properties: { voltage: 1.5, capacityMah: 2000, isReversed: c1Reversed },
      },
      {
        id: 'cell_2',
        type: 'battery_cell',
        name: 'ถ่าน AA ก้อนที่ 2',
        x: 0,
        y: 0,
        terminals: [
          { id: 'cell_2_pos', componentId: 'cell_2', label: '+', polarity: 'positive', x: 0, y: 0 },
          { id: 'cell_2_neg', componentId: 'cell_2', label: '-', polarity: 'negative', x: 0, y: 0 },
        ],
        properties: { voltage: 1.5, capacityMah: 2000, isReversed: c2Reversed },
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
        name: 'หลอดไฟ 3.0V',
        x: 0,
        y: 0,
        terminals: [
          { id: 'bulb_1_a', componentId: 'bulb_1', label: 'A', polarity: 'neutral', x: 0, y: 0 },
          { id: 'bulb_1_b', componentId: 'bulb_1', label: 'B', polarity: 'neutral', x: 0, y: 0 },
        ],
        properties: { resistance: 10.0, ratedVoltage: 3.0 },
      },
    ],
    [c1Reversed, c2Reversed, isSwitchClosed]
  );

  const validation = useMemo(
    () => validateSeriesCircuit(legacyComponents, wires),
    [legacyComponents, wires]
  );

  const testPoints = useMemo<TestPoint[]>(() => {
    const nv = solution.nodeVoltages;
    const gnd = nv.cell_1_neg ?? 0;
    return [
      { id: 'cell_1_neg', name: 'ขั้วลบก้อน 1 (-) กราวด์ 0V', voltagePotential: 0, isGround: true },
      { id: 'cell_1_pos', name: 'จุดเชื่อมระหว่างก้อน 1 (+) กับก้อน 2 (-)', voltagePotential: (nv.cell_1_pos ?? 0) - gnd },
      { id: 'cell_2_pos', name: 'ขั้วบวกรวมก้อน 2 (+)', voltagePotential: (nv.cell_2_pos ?? 0) - gnd },
      { id: 'bulb_1_a', name: 'ขั้วหลอดไฟ A', voltagePotential: (nv.bulb_1_a ?? 0) - gnd },
    ];
  }, [solution.nodeVoltages]);

  const mathCards = useMemo<WorkbenchMathFormulaCard[]>(() => {
    const v1 = c1Reversed ? -1.5 : 1.5;
    const v2 = c2Reversed ? -1.5 : 1.5;
    const vSum = v1 + v2;
    const iMa = Math.round(solution.totalLoadCurrentAmps * 1000);
    const runtimeH =
      solution.totalLoadCurrentAmps > 0.01
        ? (2.0 / solution.totalLoadCurrentAmps).toFixed(1)
        : '∞';
    return [
      {
        label: 'แรงดันรวมวงจรอนุกรม (Series Voltage Sum)',
        equation: 'V_total = V₁ + V₂',
        substituted: `V_total = (${v1.toFixed(1)} V) + (${v2.toFixed(1)} V) =`,
        resultHighlight: `${vSum.toFixed(1)} V`,
        note: 'ความจุยังคงเท่ากับเซลล์เดี่ยว (2,000 mAh) แต่ความต้านทานภายในเพิ่มเป็น 0.15 + 0.15 = 0.30 Ω',
      },
      {
        label: 'กระแสโหลด & ระยะเวลาใช้งาน (Runtime)',
        equation: 'I = V_load ÷ 10 Ω , T = 2.0 Ah ÷ I',
        substituted: `${solution.terminalLoadVolts.toFixed(2)} V ÷ 10 Ω → ${iMa} mA`,
        resultHighlight: `ใช้งานได้ ~${runtimeH} ชม.`,
      },
    ];
  }, [c1Reversed, c2Reversed, solution]);

  const chart = useMemo<WorkbenchChartConfig>(() => {
    const vNow = solution.terminalLoadVolts;
    const runtimeNow =
      solution.totalLoadCurrentAmps > 0.01 ? 2.0 / solution.totalLoadCurrentAmps : 0;
    return {
      title: 'VOLTAGE VS RUNTIME (2S vs 1S)',
      subtitle: `${vNow.toFixed(2)} V · ความจุ 2,000 mAh`,
      xLabel: 'ชั่วโมง (h)',
      yLabel: 'V',
      xDomain: [0, 16],
      yDomain: [0, 3.5],
      series: [
        {
          id: '2s',
          label: 'อนุกรม 2S (3.0V)',
          color: '#1A9E8F',
          points: [
            { x: 0, y: 2.91 },
            { x: 6.2, y: 2.75 },
            { x: 6.8, y: 0.2 },
          ],
        },
        {
          id: '1s',
          label: 'ก้อนเดียว 1S (1.5V)',
          color: '#94A3B8',
          dashed: true,
          points: [
            { x: 0, y: 1.48 },
            { x: 12.8, y: 1.38 },
            { x: 13.6, y: 0.2 },
          ],
        },
      ],
      operatingPoint:
        vNow > 0.05
          ? { x: Math.min(15.5, runtimeNow), y: vNow, label: `${vNow.toFixed(2)}V` }
          : undefined,
    };
  }, [solution]);

  const applyPreset = (preset: WorkbenchPreset) => {
    playBenchClickTone(580, 'sine', 0.08);
    if (preset.partOverrides?.cell_1?.isReversed !== undefined) {
      setC1Reversed(preset.partOverrides.cell_1.isReversed);
    }
    if (preset.partOverrides?.cell_2?.isReversed !== undefined) {
      setC2Reversed(preset.partOverrides.cell_2.isReversed);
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
    completeMission('m2', 3, 100);
    completeMission('mission_2', 3, 100);
    setShowCelebration(true);
  };

  return (
    <ElectronicsWorkbenchShell
      labId="series_lab"
      labBadge="LAB 2 · SERIES (2S)"
      labTitle="การต่อเซลล์แบตเตอรี่แบบอนุกรม (เพิ่มแรงดันเป็น 3.0 V)"
      overviewHeadline="ต่อหัวชนท้าย (+ ชน −) เพื่อบวกแรงดันไฟฟ้าเพิ่ม"
      overviewSummary="เมื่อต้องการแรงดันสูงขึ้นเพื่อขับมอเตอร์จักรยานไฟฟ้าให้หมุนเร็วขึ้น เราจะนำถ่านมาต่ออนุกรมกัน แรงดันของแต่ละก้อนจะบวกทบกัน (1.5V + 1.5V = 3.0V) ในขณะที่กระแสไหลผ่านทุกก้อนเท่ากัน"
      overviewTakeaways={[
        'เชื่อมขั้ว + ของก้อนที่ 1 เข้ากับขั้ว − ของก้อนที่ 2 (หัวต่อท้าย)',
        'แรงดันรวมเพิ่มเป็น 3.0 V แต่ความจุ (mAh) เท่ากับก้อนเดียวคือ 2,000 mAh',
        'ระวังการใส่ถ่านกลับขั้ว! หากกลับขั้ว 1 ก้อน แรงดันจะหักล้างกันเหลือ 0 V ทันที',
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
      commitButtonLabel="บันทึกผ่านด่าน & ไป LAB 3"
      saveToast={saveToast}
      onSelectPreset={applyPreset}
      onSelectPart={setSelectedPartId}
      onToggleSwitchPart={() => {
        playBenchClickTone(660, 'triangle', 0.07);
        setIsSwitchClosed((v) => !v);
      }}
      onToggleReversePart={(partId) => {
        playBenchClickTone(480, 'sine', 0.08);
        if (partId === 'cell_1') setC1Reversed((v) => !v);
        if (partId === 'cell_2') setC2Reversed((v) => !v);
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
        title="คำแนะนำจากหุ่นยนต์ VOLT (LAB 2: อนุกรม)"
        message="ต่อขั้วบวกก้อนที่ 1 (cell_1_pos) เข้าขั้วลบก้อนที่ 2 (cell_2_neg) จากนั้นลากจากขั้วบวกก้อนที่ 2 ไปสวิตช์ → หลอดไฟ → กลับมาขั้วลบก้อนที่ 1"
        hint={validation.hint}
        onClose={() => setShowHint(false)}
      />

      <WorkbenchCelebrationModal
        isOpen={showCelebration}
        badge="MISSION 2 COMPLETE"
        title="ต่อแบตเตอรี่อนุกรม 2S (3.0V) สำเร็จ!"
        summary="ยอดเยี่ยม! ตอนนี้คุณเพิ่มแรงดันไฟฟ้าเป็น 3.0V ได้แล้ว ขั้นตอนต่อไปใน LAB 3 เราจะเรียนรู้วิธีต่อแบบขนานเพื่อเพิ่มความจุ (mAh) ให้ปั่นได้ไกลขึ้น 2 เท่า!"
        metrics={[
          { label: 'แรงดันรวม', value: `${solution.terminalLoadVolts.toFixed(2)} V` },
          { label: 'กระแสโหลด', value: `${Math.round(solution.totalLoadCurrentAmps * 1000)} mA` },
          { label: 'ความจุแพ็ก', value: '2,000 mAh' },
        ]}
        nextLabel="ไปต่อ LAB 3: วงจรขนาน"
        onNext={() => goToScene('parallel_lab')}
        onStay={() => setShowCelebration(false)}
      />
    </ElectronicsWorkbenchShell>
  );
};
