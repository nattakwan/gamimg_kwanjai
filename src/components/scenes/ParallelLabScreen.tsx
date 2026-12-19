/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Scene 8 — LAB 3: Parallel Battery Cells 1S2P (1.5V, 4000mAh) on the Electronics-101 3D Workbench.
 */

import React, { useMemo, useState } from 'react';
import { useGameState } from '../../context/GameStateContext';
import { validateParallelCircuit } from '../../engine/circuitSimulator';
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

export const ParallelLabScreen: React.FC = () => {
  const { goToScene, completeMission } = useGameState();
  const presets = WORKBENCH_PRESETS.parallel_lab;

  const [isSwitchClosed, setIsSwitchClosed] = useState<boolean>(true);
  const [c1Reversed, setC1Reversed] = useState<boolean>(false);
  const [c2Reversed, setC2Reversed] = useState<boolean>(false);
  const [selectedPartId, setSelectedPartId] = useState<string | null>('cell_1');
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
        title: 'ถ่าน AA ก้อนที่ 1 (สาขา A · 2000 mAh)',
        subtitle: 'ช่วยจ่ายกระแสครึ่งหนึ่งของโหลด (I/2) ร่วมกับก้อนที่ 2 ทำให้ถ่านคลายประจุช้าลง 2 เท่า',
        calloutLabel: 'CELL 1 · 1.5V',
        position: [-1.15, 0, 0.35],
        schematicBox: { x: 18, y: 46, w: 15, h: 28 },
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
            schematicPos: [18, 30],
          },
          {
            id: 'cell_1_neg',
            partId: 'cell_1',
            label: '-',
            polarity: 'negative',
            localOffset: [-0.68, 0.08, 0],
            schematicPos: [18, 62],
          },
        ],
      },
      {
        id: 'cell_2',
        kind: 'battery_cell',
        title: 'ถ่าน AA ก้อนที่ 2 (สาขา B · 2000 mAh)',
        subtitle: 'ต่อขนานขั้ว + ชน + และ − ชน − (ห้ามกลับขั้วเด็ดขาด เพราะจะเกิดกระแสไหลวนภายในรุนแรง!)',
        calloutLabel: 'CELL 2 · 1.5V',
        position: [-1.15, 0, 1.25],
        schematicBox: { x: 36, y: 46, w: 15, h: 28 },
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
            schematicPos: [36, 30],
          },
          {
            id: 'cell_2_neg',
            partId: 'cell_2',
            label: '-',
            polarity: 'negative',
            localOffset: [-0.68, 0.08, 0],
            schematicPos: [36, 62],
          },
        ],
      },
      {
        id: 'sw_1',
        kind: 'knife_switch',
        title: 'สวิตช์ใบมีด (Knife Switch)',
        subtitle: 'ควบคุมกระแสรวมหลังจากจุดรวมทางแยกขนาน (Y-junction)',
        calloutLabel: 'SWITCH',
        position: [1.15, 0, 0.65],
        rotationY: -0.3,
        schematicBox: { x: 60, y: 22, w: 20, h: 20 },
        isClosed: isSwitchClosed,
        terminals: [
          {
            id: 'sw_1_in',
            partId: 'sw_1',
            label: 'IN',
            polarity: 'neutral',
            localOffset: [-0.52, 0.12, 0],
            schematicPos: [50, 22],
          },
          {
            id: 'sw_1_out',
            partId: 'sw_1',
            label: 'OUT',
            polarity: 'neutral',
            localOffset: [0.52, 0.12, 0],
            schematicPos: [70, 22],
          },
        ],
      },
      {
        id: 'bulb_1',
        kind: 'light_bulb',
        title: 'หลอดไฟ 1.5 V (3.0 Ω)',
        subtitle: 'รับกระแสรวมจากถ่านทั้งสองก้อนที่ไหลมารวมกัน สังเกตจุดกระแสสีเหลืองแยก/รวมที่ขั้วขนาน!',
        calloutLabel: 'BULB · 1.5V',
        position: [0.45, 0, -0.95],
        schematicBox: { x: 85, y: 48, w: 18, h: 28 },
        resistanceOhms: 3.0,
        ratedVolts: 1.5,
        terminals: [
          {
            id: 'bulb_1_a',
            partId: 'bulb_1',
            label: 'A',
            polarity: 'neutral',
            localOffset: [0.44, 0.14, 0],
            schematicPos: [85, 32],
          },
          {
            id: 'bulb_1_b',
            partId: 'bulb_1',
            label: 'B',
            polarity: 'neutral',
            localOffset: [-0.44, 0.14, 0],
            schematicPos: [85, 64],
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
        name: 'สวิตช์ควบคุม',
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
        properties: { resistance: 3.0, ratedVoltage: 1.5 },
      },
    ],
    [c1Reversed, c2Reversed, isSwitchClosed]
  );

  const validation = useMemo(
    () => validateParallelCircuit(legacyComponents, wires),
    [legacyComponents, wires]
  );

  const testPoints = useMemo<TestPoint[]>(() => {
    const nv = solution.nodeVoltages;
    const gnd = nv.cell_1_neg ?? 0;
    return [
      { id: 'cell_1_neg', name: 'บัสลบร่วม (-) กราวด์ 0V', voltagePotential: 0, isGround: true },
      { id: 'cell_1_pos', name: 'ขั้วบวกก้อน 1 (+)', voltagePotential: (nv.cell_1_pos ?? 0) - gnd },
      { id: 'cell_2_pos', name: 'ขั้วบวกก้อน 2 (+)', voltagePotential: (nv.cell_2_pos ?? 0) - gnd },
      { id: 'bulb_1_a', name: 'ขั้วหลอดไฟ A', voltagePotential: (nv.bulb_1_a ?? 0) - gnd },
    ];
  }, [solution.nodeVoltages]);

  const mathCards = useMemo<WorkbenchMathFormulaCard[]>(() => {
    const i1 = Math.round(Math.abs(solution.partTelemetry.cell_1?.currentAmps ?? 0) * 1000);
    const i2 = Math.round(Math.abs(solution.partTelemetry.cell_2?.currentAmps ?? 0) * 1000);
    const iLoad = Math.round(solution.totalLoadCurrentAmps * 1000);
    const capTotal = validation.isSuccess ? 4000 : 2000;
    return [
      {
        label: 'กฎกระแสของเคอร์ชอฟฟ์ (KCL — การแบ่งกระแสที่จุดแยกขนาน)',
        equation: 'I_load = I_cell1 + I_cell2',
        substituted: `${i1} mA + ${i2} mA =`,
        resultHighlight: solution.hasCirculatingFault
          ? 'กระแสไหลวนลัดวงจร!'
          : `${iLoad} mA`,
        note: 'ถ่านแต่ละก้อนจ่ายกระแสเพียงครึ่งเดียว และความต้านทานภายในลดลงครึ่งหนึ่ง (0.15 ÷ 2 = 0.075 Ω)',
      },
      {
        label: 'ความจุรวม & ระยะเวลาใช้งาน (Parallel Capacity)',
        equation: 'C_total = C₁ + C₂',
        substituted: validation.isSuccess ? '2,000 + 2,000 mAh =' : 'ต่อใช้งานก้อนเดียว =',
        resultHighlight: `${capTotal.toLocaleString()} mAh`,
      },
    ];
  }, [solution, validation.isSuccess]);

  const chart = useMemo<WorkbenchChartConfig>(() => {
    const vNow = solution.terminalLoadVolts;
    const capAh = validation.isSuccess ? 4.0 : 2.0;
    const runtimeH =
      solution.totalLoadCurrentAmps > 0.01 ? capAh / solution.totalLoadCurrentAmps : 0;
    return {
      title: 'RUNTIME DISCHARGE (1S2P vs 1S1P)',
      subtitle: `${capAh * 1000} mAh → ใช้งานได้นาน ~${runtimeH.toFixed(1)} ชม.`,
      xLabel: 'ชั่วโมง (h)',
      yLabel: 'V',
      xDomain: [0, 12],
      yDomain: [0, 2.0],
      series: [
        {
          id: '1s2p',
          label: 'ขนาน 1S2P (4000mAh)',
          color: '#1A9E8F',
          points: [
            { x: 0, y: 1.46 },
            { x: 8.0, y: 1.38 },
            { x: 8.6, y: 0.2 },
          ],
        },
        {
          id: '1s1p',
          label: 'เดี่ยว 1S1P (2000mAh)',
          color: '#94A3B8',
          dashed: true,
          points: [
            { x: 0, y: 1.43 },
            { x: 3.9, y: 1.35 },
            { x: 4.3, y: 0.2 },
          ],
        },
      ],
      operatingPoint:
        vNow > 0.05
          ? { x: Math.min(11.5, runtimeH), y: vNow, label: `${runtimeH.toFixed(1)}h` }
          : undefined,
    };
  }, [solution, validation.isSuccess]);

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
    completeMission('m3', 3, 100);
    completeMission('mission_3', 3, 100);
    setShowCelebration(true);
  };

  return (
    <ElectronicsWorkbenchShell
      labId="parallel_lab"
      labBadge="LAB 3 · PARALLEL (1S2P)"
      labTitle="การต่อเซลล์แบตเตอรี่แบบขนาน (เพิ่มความจุเป็น 4,000 mAh)"
      overviewHeadline="ต่อขั้วเดียวกันเข้าด้วยกัน (+ ชน +, − ชน −) เพื่อเพิ่มความจุ"
      overviewSummary="การต่อขนานช่วยให้แรงดันคงที่ 1.5V เท่าเดิม แต่ถ่านทั้งสองก้อนจะช่วยกันจ่ายกระแสคนละครึ่ง ทำให้ความจุรวมเพิ่มขึ้นเป็น 2 เท่า (4,000 mAh) และลดความต้านทานภายในลงครึ่งหนึ่ง!"
      overviewTakeaways={[
        'เชื่อมขั้ว + เข้ากับ + และขั้ว − เข้ากับ − ก่อนส่งไปสวิตช์และโหลด',
        'สังเกตจุดกระแสสีเหลือง: กระแสย่อยจากแต่ละก้อนจะไหลมารวมกันที่ทางแยก (KCL)',
        'ห้ามใส่ถ่านกลับขั้วในวงจรขนาน เพราะจะเกิดกระแสไหลวนภายในจนถ่านร้อนจัด!',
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
      commitButtonLabel="บันทึกผ่านด่าน & ไป LAB 4"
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
        title="คำแนะนำจากหุ่นยนต์ VOLT (LAB 3: ขนาน)"
        message="เชื่อม cell_1_pos ↔ cell_2_pos และ cell_1_neg ↔ cell_2_neg จากนั้นต่อจากขั้วบวกไปสวิตช์ → หลอดไฟ → กลับเข้าขั้วลบ"
        hint={validation.hint}
        onClose={() => setShowHint(false)}
      />

      <WorkbenchCelebrationModal
        isOpen={showCelebration}
        badge="MISSION 3 COMPLETE"
        title="ต่อแบตเตอรี่ขนาน 1S2P (4,000 mAh) สำเร็จ!"
        summary="สุดยอด! ตอนนี้คุณรู้ทั้งวิธีเพิ่มแรงดัน (อนุกรม) และเพิ่มความจุ (ขนาน) แล้ว ใน LAB 4 เราจะรวมทั้งสองเทคนิคเข้าด้วยกันเป็นแพ็กแบตเตอรี่แข่ง 2S2P!"
        metrics={[
          { label: 'แรงดันโหลด', value: `${solution.terminalLoadVolts.toFixed(2)} V` },
          { label: 'กระแสรวม', value: `${Math.round(solution.totalLoadCurrentAmps * 1000)} mA` },
          { label: 'ความจุรวม', value: '4,000 mAh' },
        ]}
        nextLabel="ไปต่อ LAB 4: แพ็กผสม 2S2P"
        onNext={() => goToScene('mixed_lab')}
        onStay={() => setShowCelebration(false)}
      />
    </ElectronicsWorkbenchShell>
  );
};
