/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Scene 10 — LAB 5: DC Motor Dyno & Load Test Bench on the Electronics-101 3D Workbench.
 */

import React, { useMemo, useState } from 'react';
import { BatteryCharging, Sliders } from 'lucide-react';
import { useGameState } from '../../context/GameStateContext';
import { WORKBENCH_PRESETS } from '../../engine/workbenchPresets';
import { solveWorkbenchCircuit } from '../../engine/workbenchSolver';
import {
  WorkbenchChartConfig,
  WorkbenchMathFormulaCard,
  WorkbenchPartSpec,
  WorkbenchPreset,
} from '../../engine/workbenchTypes';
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

interface MotorPackChoice {
  id: string;
  label: string;
  code: string;
  nominalVoltage: number;
  capacityMah: number;
  internalResistance: number;
}

const PACK_CHOICES: MotorPackChoice[] = [
  {
    id: 'pack_2s2p',
    label: '2S2P (3.0V · 4000mAh)',
    code: '2S2P',
    nominalVoltage: 3.0,
    capacityMah: 4000,
    internalResistance: 0.15,
  },
  {
    id: 'pack_2s1p',
    label: '2S1P (3.0V · 2000mAh)',
    code: '2S1P',
    nominalVoltage: 3.0,
    capacityMah: 2000,
    internalResistance: 0.3,
  },
  {
    id: 'pack_1s2p',
    label: '1S2P (1.5V · 4000mAh)',
    code: '1S2P',
    nominalVoltage: 1.5,
    capacityMah: 4000,
    internalResistance: 0.075,
  },
  {
    id: 'pack_1s1p',
    label: '1S1P (1.5V · 2000mAh)',
    code: '1S1P',
    nominalVoltage: 1.5,
    capacityMah: 2000,
    internalResistance: 0.15,
  },
];

export const MotorTestScreen: React.FC = () => {
  const { goToScene, updateBikeSetup, completeMission } = useGameState();
  const presets = WORKBENCH_PRESETS.motor_test;

  const [selectedPackId, setSelectedPackId] = useState<string>('pack_2s2p');
  const [isMotorPowerOn, setIsMotorPowerOn] = useState<boolean>(true);
  const [loadFactor, setLoadFactor] = useState<number>(1.0);
  const [selectedPartId, setSelectedPartId] = useState<string | null>('motor_1');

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

  const pack = useMemo(
    () => PACK_CHOICES.find((p) => p.id === selectedPackId) || PACK_CHOICES[0],
    [selectedPackId]
  );

  const parts = useMemo<WorkbenchPartSpec[]>(
    () => [
      {
        id: 'pack_1',
        kind: 'battery_pack',
        title: `แพ็กแบตเตอรี่ ${pack.label}`,
        subtitle: `แรงดันเปิดวงจร ${pack.nominalVoltage.toFixed(1)}V · ความต้านทานภายใน R_int = ${pack.internalResistance} Ω`,
        calloutLabel: `PACK · ${pack.code}`,
        position: [-1.15, 0, 0.55],
        schematicBox: { x: 22, y: 52, w: 20, h: 34 },
        emfVolts: pack.nominalVoltage,
        internalResistanceOhms: pack.internalResistance,
        capacityMah: pack.capacityMah,
        packCode: pack.code,
        terminals: [
          {
            id: 'pack_pos',
            partId: 'pack_1',
            label: '+',
            polarity: 'positive',
            localOffset: [0.76, 0.08, 0],
            schematicPos: [22, 32],
          },
          {
            id: 'pack_neg',
            partId: 'pack_1',
            label: '-',
            polarity: 'negative',
            localOffset: [-0.76, 0.08, 0],
            schematicPos: [22, 72],
          },
        ],
      },
      {
        id: 'motor_1',
        kind: 'dc_motor',
        title: 'มอเตอร์กระแสตรง 3.0 V & ล้อทดสอบ Dyno',
        subtitle: 'เมื่อหมุนจะสร้างแรงเคลื่อนไฟฟ้าย้อนกลับ (Back-EMF) ต้านแรงดันแหล่งจ่าย ยิ่งโหลดเบรกหนัก กระแสยิ่งพุ่งสูง!',
        calloutLabel: 'DC MOTOR · 3V',
        position: [1.1, 0, -0.35],
        schematicBox: { x: 78, y: 52, w: 24, h: 36 },
        resistanceOhms: 1.0,
        ratedVolts: 3.0,
        motorKv: 800,
        motorKt: 0.012,
        mechanicalLoadFactor: loadFactor,
        isClosed: isMotorPowerOn,
        terminals: [
          {
            id: 'motor_pos',
            partId: 'motor_1',
            label: 'M+',
            polarity: 'positive',
            localOffset: [-0.62, 0.12, -0.26],
            schematicPos: [78, 32],
          },
          {
            id: 'motor_neg',
            partId: 'motor_1',
            label: 'M−',
            polarity: 'negative',
            localOffset: [-0.62, 0.12, 0.26],
            schematicPos: [78, 72],
          },
        ],
      },
    ],
    [pack, loadFactor, isMotorPowerOn]
  );

  const solution = useMemo(() => solveWorkbenchCircuit(parts, wires), [parts, wires]);
  const motorTelem = solution.partTelemetry.motor_1;
  const absRpm = Math.abs(motorTelem?.rpm ?? 0);
  const absCurrent = Math.abs(motorTelem?.currentAmps ?? 0);
  const loadedV = Math.abs(motorTelem?.voltageDrop ?? 0);
  const isReverse = (motorTelem?.rpm ?? 0) < -5;

  const isGoalMet =
    !solution.isShortCircuit &&
    !motorTelem?.isStalled &&
    !motorTelem?.isOvervoltage &&
    absRpm >= 800;

  const statusInfo = useMemo(() => {
    if (solution.isShortCircuit) {
      return {
        alertType: 'danger' as const,
        message: 'อันตราย! เกิดไฟฟ้าลัดวงจรข้ามขั้วแบตเตอรี่โดยตรง กระแสพุ่งสูงและแพ็กร้อนจัด!',
      };
    }
    if (!isMotorPowerOn) {
      return {
        alertType: 'normal' as const,
        message: 'ตัดสวิตช์จ่ายไฟมอเตอร์อยู่ (POWER OFF) กดเปิดสวิตช์เพื่อเดินเครื่องทดสอบ Dyno',
      };
    }
    if (motorTelem?.isStalled) {
      return {
        alertType: 'warning' as const,
        message: `ภาระโหลดสูงเกินไปจนเพลาล็อก (Stall)! Back-EMF = 0V กระแสพุ่ง ${absCurrent.toFixed(2)}A เสี่ยงขดลวดไหม้`,
      };
    }
    if (absRpm > 5) {
      return {
        alertType: 'success' as const,
        message: isReverse
          ? `มอเตอร์หมุนย้อนกลับ (${absRpm} RPM) เนื่องจากสลับขั้วสาย +/−`
          : `มอเตอร์หมุนเดินหน้าราบรื่นที่ ${absRpm.toLocaleString()} RPM (แรงดันขณะมีโหลด ${loadedV.toFixed(2)}V, กระแส ${absCurrent.toFixed(2)}A)`,
      };
    }
    return {
      alertType: 'normal' as const,
      message: 'ต่อสายไฟจากขั้วแพ็กแบตเตอรี่ (+ และ −) เข้าสู่ขั้วมอเตอร์ (M+ และ M−) เพื่อเริ่มหมุนล้อ',
    };
  }, [solution.isShortCircuit, isMotorPowerOn, motorTelem, absRpm, absCurrent, loadedV, isReverse]);

  const testPoints = useMemo<TestPoint[]>(() => {
    const nv = solution.nodeVoltages;
    const gnd = nv.pack_neg ?? 0;
    return [
      { id: 'pack_neg', name: 'ขั้วลบแพ็กแบตเตอรี่ (−) กราวด์', voltagePotential: 0, isGround: true },
      { id: 'pack_pos', name: 'ขั้วบวกแพ็กแบตเตอรี่ (+) ขณะมีโหลด', voltagePotential: (nv.pack_pos ?? 0) - gnd },
      { id: 'motor_pos', name: 'ขั้วมอเตอร์ M+', voltagePotential: (nv.motor_pos ?? 0) - gnd },
      { id: 'motor_neg', name: 'ขั้วมอเตอร์ M−', voltagePotential: (nv.motor_neg ?? 0) - gnd },
    ];
  }, [solution.nodeVoltages]);

  const mathCards = useMemo<WorkbenchMathFormulaCard[]>(() => {
    const sagV = Math.max(0, pack.nominalVoltage - loadedV);
    const runtimeMin =
      absCurrent > 0.02 ? Math.round((pack.capacityMah / 1000 / absCurrent) * 60) : 0;
    return [
      {
        label: 'แรงดันตกคร่อมภายในแพ็ก (Voltage Sag Under Load)',
        equation: 'V_loaded = V_oc − (I × R_int)',
        substituted: `${pack.nominalVoltage.toFixed(2)} V − (${absCurrent.toFixed(2)} A × ${pack.internalResistance} Ω) =`,
        resultHighlight: `${loadedV.toFixed(2)} V (ตก ${sagV.toFixed(2)}V)`,
        note: 'แพ็ก 2S2P มี R_int ต่ำกว่า 2S1P ครึ่งหนึ่ง จึงรักษาแรงดันและรอบมอเตอร์ได้สูงกว่า!',
      },
      {
        label: 'สมการความเร็วรอบ & Back-EMF ของมอเตอร์กระแสตรง',
        equation: 'RPM = Kv × E_bemf = 800 × (V_loaded − I·R_w)',
        substituted: `800 × ${(Math.abs(motorTelem?.backEmfVolts ?? 0)).toFixed(2)} V =`,
        resultHighlight: `${absRpm.toLocaleString()} RPM`,
        note:
          runtimeMin > 0
            ? `ระยะเวลาวิ่งต่อเนื่องประมาณ ~${runtimeMin} นาที ด้วยความจุ ${pack.capacityMah} mAh`
            : undefined,
      },
    ];
  }, [pack, loadedV, absCurrent, motorTelem, absRpm]);

  const chart = useMemo<WorkbenchChartConfig>(() => {
    const rTot = pack.internalResistance + 1.04;
    const iStallMax = pack.nominalVoltage / rTot;
    const maxRpmNoLoad = pack.nominalVoltage * 800;
    return {
      title: 'MOTOR DYNO CURVE (RPM vs CURRENT)',
      subtitle: `${absRpm} RPM @ ${absCurrent.toFixed(2)} A (${pack.code})`,
      xLabel: 'กระแส (A)',
      yLabel: 'RPM',
      xDomain: [0, 3.0],
      yDomain: [0, 2600],
      series: [
        {
          id: 'dyno',
          label: `เส้นสมรรถนะ ${pack.code}`,
          color: '#1A9E8F',
          points: [
            { x: 0, y: maxRpmNoLoad },
            { x: iStallMax * 0.5, y: maxRpmNoLoad * 0.5 },
            { x: Math.min(3.0, iStallMax), y: 0 },
          ],
        },
      ],
      operatingPoint:
        absCurrent > 0.01
          ? {
              x: Math.min(2.95, absCurrent),
              y: Math.min(2550, absRpm),
              label: `${absRpm} RPM`,
            }
          : undefined,
    };
  }, [pack, absRpm, absCurrent]);

  const applyPreset = (preset: WorkbenchPreset) => {
    playBenchClickTone(580, 'sine', 0.08);
    const ov = preset.partOverrides?.motor_1;
    if (ov?.isClosed !== undefined) setIsMotorPowerOn(ov.isClosed);
    if (ov?.mechanicalLoadFactor !== undefined) setLoadFactor(ov.mechanicalLoadFactor);
    setWiresWithPreset(preset.wires, preset.id);
  };

  const handleCommitMission = () => {
    if (!isGoalMet) {
      playBenchClickTone(220, 'sawtooth', 0.2);
      setSaveToast('กรุณาเดินมอเตอร์ให้หมุนปกติ (≥ 800 RPM โดยไม่ลัดวงจรหรือเพลาล็อก) ก่อนบันทึก!');
      setTimeout(() => setSaveToast(null), 3200);
      return;
    }

    playBenchClickTone(880, 'sine', 0.25);
    updateBikeSetup({
      motorId: 'dc_3v_tuned',
      motorName: `DC Motor 3V (${absRpm} RPM)`,
      motorRatedVoltage: 3.0,
      motorMaxRpm: absRpm,
    });
    completeMission('m5', 3, 100);
    completeMission('mission_5', 3, 100);
    setShowCelebration(true);
  };

  const extraControls = (
    <div className="bg-white/85 border border-[#E2DAC8] rounded-xl p-3 space-y-3 text-xs">
      {/* Power ON/OFF Pill + Pack Selector */}
      <div className="flex items-center justify-between">
        <span className="font-extrabold text-[#1B2438] flex items-center gap-1.5">
          <BatteryCharging className="w-4 h-4 text-[#1A9E8F]" />
          <span>เลือกแพ็กแบตเตอรี่จ่ายไฟ</span>
        </span>
        <button
          type="button"
          onClick={() => {
            playBenchClickTone(640, 'triangle', 0.07);
            setIsMotorPowerOn((v) => !v);
          }}
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold cursor-pointer ${
            isMotorPowerOn ? 'bg-[#1A9E8F] text-white' : 'bg-[#CBD5E1] text-[#1E293B]'
          }`}
        >
          {isMotorPowerOn ? '● POWER ON' : '○ POWER OFF'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {PACK_CHOICES.map((pc) => (
          <button
            key={pc.id}
            type="button"
            onClick={() => {
              playBenchClickTone(520, 'sine', 0.06);
              setSelectedPackId(pc.id);
            }}
            className={`px-2.5 py-1.5 rounded-lg border text-left transition-all cursor-pointer ${
              selectedPackId === pc.id
                ? 'bg-[#1B2438] text-white border-[#1B2438]'
                : 'bg-[#FAF7F0] text-[#1B2438] border-[#D8D0C0] hover:border-[#1A9E8F]'
            }`}
          >
            <div className="font-extrabold text-[11px]">{pc.code}</div>
            <div className="text-[10px] font-mono opacity-80">
              {pc.nominalVoltage.toFixed(1)}V · {pc.capacityMah}mAh
            </div>
          </button>
        ))}
      </div>

      {/* Mechanical Brake Load Slider (like Electronics 101 Ohm Squeeze!) */}
      <div className="pt-2 border-t border-[#EAE3D2] space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="font-extrabold text-[#1B2438] flex items-center gap-1">
            <Sliders className="w-3.5 h-3.5 text-[#1A9E8F]" />
            <span>ภาระโหลดทางกล (ความชันสนามแข่ง)</span>
          </span>
          <span className="font-mono font-bold text-[#1A9E8F]">
            {Math.round(loadFactor * 50)}%
          </span>
        </div>
        <input
          type="range"
          min={0.3}
          max={2.3}
          step={0.1}
          value={loadFactor}
          onChange={(e) => setLoadFactor(Number(e.target.value))}
          className="w-full accent-[#1A9E8F] cursor-pointer"
        />
        <div className="flex justify-between text-[10px] text-[#64748B] font-semibold">
          <span>ทางราบเบา (15%)</span>
          <span>ขึ้นเนิน (50%)</span>
          <span>เนินชันหนัก/Stall</span>
        </div>
      </div>
    </div>
  );

  return (
    <ElectronicsWorkbenchShell
      labId="motor_test"
      labBadge="LAB 5 · MOTOR DYNO"
      labTitle="ทดสอบสมรรถนะมอเตอร์ไฟฟ้ากระแสตรง (RPM, แรงบิด & Voltage Sag)"
      overviewHeadline="เปรียบเทียบแพ็กแบตเตอรี่จริงภายใต้ภาระโหลดมอเตอร์"
      overviewSummary="เมื่อมอเตอร์ออกแรงปั่นล้อขึ้นเนิน กระแสจะเพิ่มขึ้นทำให้เกิดแรงดันตกคร่อมภายในแบตเตอรี่ (Voltage Sag = I × R_int) ลองสลับเทียบระหว่างแพ็ก 2S2P กับ 2S1P และปรับความหนักของโหลดเพื่อดูความเร็วรอบล้อ 3D แบบสดๆ!"
      overviewTakeaways={[
        'แพ็ก 2S2P (3.0V 4000mAh) ให้รอบสูงและแรงดันตกน้อยกว่าเพราะ R_int ต่ำเพียง 0.15 Ω',
        'สลับสายขั้ว +/− ที่เข้ามอเตอร์ จะทำให้ล้อหมุนย้อนทิศทางทันที',
        'หากเพิ่มโหลดเบรกหนักเกินพิกัดจนเพลาหยุดหมุน (Stall) กระแสจะพุ่งสูงสุดและมอเตอร์ร้อนจัด',
      ]}
      statusMessage={statusInfo.message}
      alertType={statusInfo.alertType}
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
      isMissionGoalMet={isGoalMet}
      commitButtonLabel="บันทึกชุดมอเตอร์ & เข้าโรงแต่งรถ"
      saveToast={saveToast}
      onSelectPreset={applyPreset}
      onSelectPart={setSelectedPartId}
      onToggleSwitchPart={() => setIsMotorPowerOn((v) => !v)}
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
        title="คำแนะนำจากหุ่นยนต์ VOLT (LAB 5: ทดสอบมอเตอร์)"
        message="เลือกแพ็ก 2S2P (3.0V 4000mAh) ต่อสาย pack_pos → motor_pos และ pack_neg → motor_neg ปรับโหลดให้อยู่ในช่วงทางราบ/เนินปกติ เพื่อให้ได้รอบ ≥ 800 RPM แล้วกดบันทึกไปห้องแต่งรถแข่ง!"
        hint="ลองกดสลับระหว่างแพ็ก 2S2P กับ 1S2P เพื่อสังเกตความต่างของความเร็วรอบล้อ 3D"
        onClose={() => setShowHint(false)}
      />

      <WorkbenchCelebrationModal
        isOpen={showCelebration}
        badge="ALL 5 LABS COMPLETE!"
        title="ผ่านการทดสอบมอเตอร์ Dyno สำเร็จ!"
        summary="ยินดีด้วย! คุณสำเร็จหลักสูตรห้องแล็บวิศวกรรมไฟฟ้าครบทั้ง 5 ด่านแล้ว ตอนนี้นำแพ็กแบตเตอรี่และมอเตอร์ที่จูนเสร็จไปประกอบใส่จักรยานแข่งใน Garage กันเลย!"
        metrics={[
          { label: 'ความเร็วรอบ', value: `${absRpm.toLocaleString()} RPM` },
          { label: 'แรงดันโหลด', value: `${loadedV.toFixed(2)} V` },
          { label: 'กระแสมอเตอร์', value: `${absCurrent.toFixed(2)} A` },
        ]}
        nextLabel="เข้าสู่โรงเก็บจักรยานแข่ง (Garage)"
        onNext={() => goToScene('bike_garage')}
        onStay={() => setShowCelebration(false)}
      />
    </ElectronicsWorkbenchShell>
  );
};
