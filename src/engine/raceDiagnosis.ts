/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pure, deterministic Post-Race Engineering Diagnosis & Non-Spoiling Track Hints.
 * Co-designed with DeepSeek V4 Pro & audited by ChatGPT/Codex (gpt-6.3-astra).
 */

export interface RaceDiagnosisInput {
  readonly trackId: string;
  readonly playerRank: number;
  readonly nominalPackV: number;
  readonly chosenMotorVoltage: number;
  readonly totalCapacityMah: number;
  readonly batteryRemainingMah: number;
  readonly hasBatteryExhausted: boolean;
  readonly isStalledOnHill: boolean;
  readonly totalRegeneratedMah: number;
  readonly topSpeedKmh: number;
}

export type RaceCause =
  | 'BATTERY_EXHAUSTED'
  | 'HILL_STALL'
  | 'UNDERVOLTAGE'
  | 'OVERVOLTAGE'
  | 'COMPETITIVE_PACE'
  | 'VICTORY'
  | 'INSUFFICIENT_DATA';

export type RecommendedAction =
  | 'REVIEW_CAPACITY'
  | 'REVIEW_TORQUE'
  | 'MATCH_VOLTAGE'
  | 'IMPROVE_PACING'
  | 'KEEP_CONFIGURATION'
  | 'REVIEW_TELEMETRY';

export interface RaceDiagnosis {
  readonly primaryCause: RaceCause;
  readonly headlineTh: string;
  readonly explanationTh: string;
  readonly engineeringHintTh: string;
  readonly recommendedAction: RecommendedAction;
}

export interface TrackEngineeringHint {
  readonly labelTh: string;
  readonly focusTh: string;
  readonly hintTh: string;
}

const TRACK_HINTS: Record<string, TrackEngineeringHint> = {
  flat_sprint: {
    labelTh: 'ทางเรียบความเร็วสูง (Sprint)',
    focusTh: 'แรงดันไฟฟ้า (V) & ความเร็วรอบมอเตอร์',
    hintTh: 'สนามสั้นเน้นความเร็วสูงสุด ลองพิจารณาความสัมพันธ์ระหว่างแรงดันไฟฟ้า (V) กับความเร็วรอบมอเตอร์',
  },
  city_sprint: {
    labelTh: 'สปรินต์ในเมือง (City Sprint)',
    focusTh: 'อัตราเร่ง & แรงดันที่สอดคล้องกับมอเตอร์',
    hintTh: 'มีการเร่งความเร็วต่อเนื่อง ควรเลือกแรงดันให้เหมาะสมกับพิกัดมอเตอร์โดยไม่ทำให้แบตหมดก่อนเส้นชัย',
  },
  hill_climb: {
    labelTh: 'ไต่เขาชัน (Hill Climb +14–16%)',
    focusTh: 'แรงบิดสูง & ป้องกันแรงดันตก (Voltage Sag)',
    hintTh: 'ทางชันต้องใช้แรงบิดและกำลังไฟฟ้าสูงมาก หากแรงดันต่ำกว่าพิกัดมอเตอร์รถจะไต่ไม่ไหวและหมดแรงกลางเนิน',
  },
  endurance_route: {
    labelTh: 'ทางไกลอึดทน (Endurance Route)',
    focusTh: 'พลังงานสะสมรวม (Wh = V × Ah) & ความจุ mAh',
    hintTh: 'ระยะทางยาวมากต้องใช้พลังงานสะสมสูง ควรพิจารณาความจุรวม (mAh) และการบริหารปุ่มช่วยปั่นไม่ให้แบตหมดก่อนถึงเส้นชัย',
  },
  offroad_downhill: {
    labelTh: 'ลงเขาชันออฟโรด (Offroad Downhill -22%)',
    focusTh: 'การเบรกคืนพลังงาน (KERS Regen) & ความสมดุล',
    hintTh: 'ช่วงลงเขาชันสามารถใช้เบรกหน่วง KERS ชาร์จไฟกลับเข้าแบตได้ ช่วยยืดระยะทางและรักษาพลังงานไว้เร่งช่วงปลาย',
  },
};

export function getTrackEngineeringHint(trackId: string): TrackEngineeringHint {
  return (
    TRACK_HINTS[trackId] ?? {
      labelTh: 'สนามทดสอบวิศวกรรมไฟฟ้า',
      focusTh: 'ความสมดุลระหว่างแรงดัน (V) และความจุ (mAh)',
      hintTh: 'เปรียบเทียบระยะทางและความชันของสนาม เพื่อเลือกชุดแบตเตอรี่ที่มีแรงดันและความจุเหมาะสมที่สุด',
    }
  );
}

function isFinitePositive(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}

export function diagnoseRaceOutcome(input: RaceDiagnosisInput): RaceDiagnosis {
  const {
    playerRank,
    nominalPackV,
    chosenMotorVoltage,
    totalCapacityMah,
    batteryRemainingMah,
    hasBatteryExhausted,
    isStalledOnHill,
    totalRegeneratedMah,
    topSpeedKmh,
  } = input;

  // 1. Validate essential telemetry
  if (
    !Number.isFinite(playerRank) ||
    playerRank < 1 ||
    !isFinitePositive(nominalPackV) ||
    !isFinitePositive(chosenMotorVoltage) ||
    !isFinitePositive(totalCapacityMah) ||
    !Number.isFinite(batteryRemainingMah)
  ) {
    return {
      primaryCause: 'INSUFFICIENT_DATA',
      headlineTh: 'ข้อมูลการแข่งขันไม่เพียงพอ',
      explanationTh: 'ไม่สามารถอ่านค่าแรงดันหรือความจุแบตเตอรี่ได้อย่างสมบูรณ์',
      engineeringHintTh: 'ตรวจสอบการเชื่อมต่อวงจรแบตเตอรี่ในโรงรถแล้วลองแข่งขันใหม่อีกครั้ง',
      recommendedAction: 'REVIEW_TELEMETRY',
    };
  }

  const packWh = ((nominalPackV * totalCapacityMah) / 1000).toFixed(1);
  const voltageRatio = nominalPackV / chosenMotorVoltage;

  // 2. Battery exhausted (highest failure priority)
  if (hasBatteryExhausted || batteryRemainingMah <= 0.01) {
    return {
      primaryCause: 'BATTERY_EXHAUSTED',
      headlineTh: 'แบตเตอรี่หมดก่อนถึงเส้นชัย (Battery Depleted)',
      explanationTh: `พลังงานสะสม ${packWh} Wh (${totalCapacityMah} mAh) ถูกใช้งานจนหมด ทำให้มอเตอร์หยุดช่วยปั่นและถูกคู่แข่งแซง`,
      engineeringHintTh:
        'ลองเปรียบเทียบพลังงานสะสมจากสูตร Wh = V × Ah และพิจารณาการต่อแบตเตอรี่แบบขนาน/ผสมเพื่อเพิ่มความจุ (mAh) รวมถึงใช้ KERS ช่วงลงเนิน',
      recommendedAction: 'REVIEW_CAPACITY',
    };
  }

  // 3. Stalled on steep hill
  if (isStalledOnHill) {
    return {
      primaryCause: 'HILL_STALL',
      headlineTh: 'แรงบิดไม่พอไต่ทางชัน (Hill Climb Stall)',
      explanationTh: `แรงดันชุดแบต ${nominalPackV.toFixed(1)}V เทียบกับมอเตอร์ ${chosenMotorVoltage}V ให้แรงบิดไม่เพียงพอต่อความชันของสนาม`,
      engineeringHintTh:
        'ทางชันต้องใช้แรงดันและกำลังไฟฟ้าสูง ลองวิเคราะห์การต่ออนุกรมเพื่อเพิ่มแรงดันให้ใกล้เคียงพิกัดมอเตอร์',
      recommendedAction: 'REVIEW_TORQUE',
    };
  }

  // 4. First place victory
  if (playerRank === 1) {
    const regenNote =
      totalRegeneratedMah > 1
        ? ` และเก็บพลังงานคืนจาก KERS ได้ ${Math.round(totalRegeneratedMah)} mAh`
        : '';
    return {
      primaryCause: 'VICTORY',
      headlineTh: 'วางแผนวิศวกรรมแบตเตอรี่ได้อย่างยอดเยี่ยม! (อันดับ 1)',
      explanationTh: `ชุดแบตเตอรี่ ${nominalPackV.toFixed(1)}V / ${totalCapacityMah} mAh (${packWh} Wh) ทำความเร็วสูงสุด ${Math.round(topSpeedKmh)} กม./ชม.${regenNote} ชนะคู่แข่งได้อย่างสมศักดิ์ศรี`,
      engineeringHintTh: 'คุณเลือกแรงดันและความจุได้สอดคล้องกับลักษณะสนามและบริหารพลังงานได้มีประสิทธิภาพมาก',
      recommendedAction: 'KEEP_CONFIGURATION',
    };
  }

  // 5. Undervoltage mismatch
  if (voltageRatio < 0.85) {
    return {
      primaryCause: 'UNDERVOLTAGE',
      headlineTh: `แพ้เพราะแรงดันต่ำกว่าพิกัดมอเตอร์ (อันดับ #${playerRank})`,
      explanationTh: `แบตเตอรี่ ${nominalPackV.toFixed(1)}V ต่ำกว่าพิกัดมอเตอร์ ${chosenMotorVoltage}V (${Math.round(voltageRatio * 100)}%) ทำให้กำลังขับและความเร็วปลายสู้คู่แข่งไม่ได้`,
      engineeringHintTh:
        'เมื่อแรงดันต่ำกว่าพิกัดมอเตอร์ กำลังขับจะลดลงตามกำลังสองของสัดส่วนแรงดัน ลองเพิ่มจำนวนเซลล์แบบอนุกรมหรือเลือกมอเตอร์ให้แมตช์กับแรงดันแบต',
      recommendedAction: 'MATCH_VOLTAGE',
    };
  }

  // 6. Overvoltage mismatch
  if (voltageRatio > 1.25) {
    return {
      primaryCause: 'OVERVOLTAGE',
      headlineTh: `แรงดันเกินพิกัดมอเตอร์ (อันดับ #${playerRank})`,
      explanationTh: `แบตเตอรี่ ${nominalPackV.toFixed(1)}V สูงเกินพิกัดมอเตอร์ ${chosenMotorVoltage}V ทำให้เกิดความร้อนและสูญเสียประสิทธิภาพ`,
      engineeringHintTh: 'เลือกพิกัดมอเตอร์ให้รองรับแรงดันชุดแบตเตอรี่ หรือปรับโครงสร้างอนุกรม-ขนานให้สมดุล',
      recommendedAction: 'MATCH_VOLTAGE',
    };
  }

  // 7. Matched hardware, lost on pacing/strategy
  return {
    primaryCause: 'COMPETITIVE_PACE',
    headlineTh: `พ่ายแพ้แบบสูสีที่อันดับ #${playerRank} — ต้องปรับกลยุทธ์การใช้พลังงาน`,
    explanationTh: `สเปกแบต ${nominalPackV.toFixed(1)}V / ${totalCapacityMah} mAh เหมาะสมแล้ว (เหลือแบต ${Math.round((batteryRemainingMah / totalCapacityMah) * 100)}%) แต่จังหวะกดมอเตอร์ช่วยปั่นหรือการเข้าโค้งยังตามคู่แข่งอยู่เล็กน้อย`,
    engineeringHintTh:
      'คู่แข่งถูกปรับให้เก่งระดับ 98–104% ลองกดปุ่มช่วยปั่นช่วงออกตัวและขึ้นเนิน เก็บแรงตอนลงเนินด้วย KERS แล้วเร่งสปรินต์ช่วงท้าย!',
    recommendedAction: 'IMPROVE_PACING',
  };
}
