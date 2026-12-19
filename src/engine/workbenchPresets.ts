/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Preset topologies & Lab 1–5 metadata for the Electronics-101 3D Workbench.
 */

import { LabStripItem, WorkbenchLabId, WorkbenchPreset } from './workbenchTypes';

export const LAB_STRIP_ITEMS: LabStripItem[] = [
  {
    sceneId: 'basic_circuit_lab',
    labNumber: 1,
    shortTitle: '1. วงจรเปิด-ปิด',
    subtitle: 'Open & Closed Loop',
    missionIds: ['m1', 'mission_1'],
  },
  {
    sceneId: 'series_lab',
    labNumber: 2,
    shortTitle: '2. เซลล์อนุกรม (2S)',
    subtitle: 'เพิ่มแรงดัน 3.0 V',
    missionIds: ['m2', 'mission_2'],
  },
  {
    sceneId: 'parallel_lab',
    labNumber: 3,
    shortTitle: '3. เซลล์ขนาน (1S2P)',
    subtitle: 'เพิ่มความจุ 4000 mAh',
    missionIds: ['m3', 'mission_3'],
  },
  {
    sceneId: 'mixed_lab',
    labNumber: 4,
    shortTitle: '4. แพ็กผสม (2S2P)',
    subtitle: '3.0 V · 4000 mAh',
    missionIds: ['m4', 'mission_4'],
  },
  {
    sceneId: 'motor_test',
    labNumber: 5,
    shortTitle: '5. ทดสอบมอเตอร์',
    subtitle: 'DC Motor Dyno & Load',
    missionIds: ['m5', 'mission_5'],
  },
];

export const WORKBENCH_PRESETS: Record<WorkbenchLabId, WorkbenchPreset[]> = {
  basic_circuit_lab: [
    {
      id: 'closed',
      label: 'วงจรปิด (Closed)',
      badge: 'target',
      description: 'ต่อครบวงรอบ: กระแสไหลออกจากขั้ว + ผ่านสวิตช์และไส้หลอดไฟ กลับเข้าขั้ว − หลอดไฟสว่างเต็มที่',
      wires: [
        { id: 'w1', fromTerminalId: 'cell_1_pos', toTerminalId: 'sw_1_in', color: '#E8523F' },
        { id: 'w2', fromTerminalId: 'sw_1_out', toTerminalId: 'bulb_1_a', color: '#2E9E5B' },
        { id: 'w3', fromTerminalId: 'bulb_1_b', toTerminalId: 'cell_1_neg', color: '#2563EB' },
      ],
      partOverrides: {
        cell_1: { isReversed: false },
        sw_1: { isClosed: true },
      },
    },
    {
      id: 'open',
      label: 'วงจรเปิด (Open)',
      badge: 'normal',
      description: 'ยกใบมีดสวิตช์ขึ้น เกิดช่องว่างในวงจร กระแสหยุดไหลทุกจุดพร้อมกันทันที',
      wires: [
        { id: 'w1', fromTerminalId: 'cell_1_pos', toTerminalId: 'sw_1_in', color: '#E8523F' },
        { id: 'w2', fromTerminalId: 'sw_1_out', toTerminalId: 'bulb_1_a', color: '#2E9E5B' },
        { id: 'w3', fromTerminalId: 'bulb_1_b', toTerminalId: 'cell_1_neg', color: '#2563EB' },
      ],
      partOverrides: {
        cell_1: { isReversed: false },
        sw_1: { isClosed: false },
      },
    },
    {
      id: 'short',
      label: 'ลัดวงจร (Short!)',
      badge: 'fault',
      description: 'สายไฟพาดข้ามขั้วบวกไปขั้วลบโดยตรง กระแสพุ่งสูง ~8.8 A ไม่ไหลผ่านหลอดไฟ และตัวถ่านเกิดความร้อนสูง!',
      wires: [
        { id: 'w1', fromTerminalId: 'cell_1_pos', toTerminalId: 'sw_1_in', color: '#E8523F' },
        { id: 'w2', fromTerminalId: 'sw_1_out', toTerminalId: 'bulb_1_a', color: '#2E9E5B' },
        { id: 'w3', fromTerminalId: 'bulb_1_b', toTerminalId: 'cell_1_neg', color: '#2563EB' },
        { id: 'w_short', fromTerminalId: 'cell_1_pos', toTerminalId: 'cell_1_neg', color: '#1E293B' },
      ],
      partOverrides: {
        cell_1: { isReversed: false },
        sw_1: { isClosed: true },
      },
    },
    {
      id: 'clear',
      label: 'ถอดสายต่อเอง',
      badge: 'normal',
      description: 'ล้างสายไฟทั้งหมดเพื่อฝึกคลิกเชื่อมขั้วบนโต๊ะ 3D ด้วยตัวเอง',
      wires: [],
      partOverrides: {
        cell_1: { isReversed: false },
        sw_1: { isClosed: true },
      },
    },
  ],

  series_lab: [
    {
      id: 'series_2s',
      label: 'อนุกรม 2S (3.0V)',
      badge: 'target',
      description: 'ต่อขั้วบวกก้อน 1 เข้าขั้วลบก้อน 2 แรงดันเสริมกันเป็น 1.5V + 1.5V = 3.0V ดันกระแสให้หลอด 3V สว่างเต็มพิกัด',
      wires: [
        { id: 'w_bridge', fromTerminalId: 'cell_1_pos', toTerminalId: 'cell_2_neg', color: '#2E9E5B' },
        { id: 'w_sw', fromTerminalId: 'cell_2_pos', toTerminalId: 'sw_1_in', color: '#E8523F' },
        { id: 'w_bulb', fromTerminalId: 'sw_1_out', toTerminalId: 'bulb_1_a', color: '#2E9E5B' },
        { id: 'w_ret', fromTerminalId: 'bulb_1_b', toTerminalId: 'cell_1_neg', color: '#2563EB' },
      ],
      partOverrides: {
        cell_1: { isReversed: false },
        cell_2: { isReversed: false },
        sw_1: { isClosed: true },
      },
    },
    {
      id: 'single_1s',
      label: 'ถ่านก้อนเดียว (1.5V)',
      badge: 'normal',
      description: 'ใช้ถ่านเพียง 1.5V ขับหลอด 3.0V แรงดันครึ่งเดียวทำให้หลอดสว่างริบหรี่',
      wires: [
        { id: 'w_sw', fromTerminalId: 'cell_1_pos', toTerminalId: 'sw_1_in', color: '#E8523F' },
        { id: 'w_bulb', fromTerminalId: 'sw_1_out', toTerminalId: 'bulb_1_a', color: '#2E9E5B' },
        { id: 'w_ret', fromTerminalId: 'bulb_1_b', toTerminalId: 'cell_1_neg', color: '#2563EB' },
      ],
      partOverrides: {
        cell_1: { isReversed: false },
        cell_2: { isReversed: false },
        sw_1: { isClosed: true },
      },
    },
    {
      id: 'reversed_2s',
      label: 'กลับขั้ว 1 ก้อน (0V)',
      badge: 'fault',
      description: 'ใส่ถ่านก้อนที่ 2 กลับขั้ว (+1.5V หักล้างกับ −1.5V = 0V) แรงดันสุทธิเป็นศูนย์ หลอดไฟดับสนิท',
      wires: [
        { id: 'w_bridge', fromTerminalId: 'cell_1_pos', toTerminalId: 'cell_2_neg', color: '#2E9E5B' },
        { id: 'w_sw', fromTerminalId: 'cell_2_pos', toTerminalId: 'sw_1_in', color: '#E8523F' },
        { id: 'w_bulb', fromTerminalId: 'sw_1_out', toTerminalId: 'bulb_1_a', color: '#2E9E5B' },
        { id: 'w_ret', fromTerminalId: 'bulb_1_b', toTerminalId: 'cell_1_neg', color: '#2563EB' },
      ],
      partOverrides: {
        cell_1: { isReversed: false },
        cell_2: { isReversed: true },
        sw_1: { isClosed: true },
      },
    },
    {
      id: 'clear',
      label: 'ถอดสายต่อเอง',
      badge: 'normal',
      description: 'ล้างสายไฟทั้งหมดเพื่อฝึกต่อวงจรอนุกรมบนโต๊ะ 3D ด้วยตัวเอง',
      wires: [],
      partOverrides: {
        cell_1: { isReversed: false },
        cell_2: { isReversed: false },
        sw_1: { isClosed: true },
      },
    },
  ],

  parallel_lab: [
    {
      id: 'parallel_1s2p',
      label: 'ขนาน 1S2P (4000mAh)',
      badge: 'target',
      description: 'ขั้ว + ชน + และ − ชน − แรงดันคงที่ 1.5V แต่กระแสแบ่งครึ่งจากแต่ละก้อน ทำให้ใช้งานได้นานขึ้น 2 เท่า!',
      wires: [
        { id: 'w_par_pos', fromTerminalId: 'cell_1_pos', toTerminalId: 'cell_2_pos', color: '#E8523F' },
        { id: 'w_par_neg', fromTerminalId: 'cell_1_neg', toTerminalId: 'cell_2_neg', color: '#2563EB' },
        { id: 'w_sw', fromTerminalId: 'cell_1_pos', toTerminalId: 'sw_1_in', color: '#E8523F' },
        { id: 'w_bulb', fromTerminalId: 'sw_1_out', toTerminalId: 'bulb_1_a', color: '#2E9E5B' },
        { id: 'w_ret', fromTerminalId: 'bulb_1_b', toTerminalId: 'cell_1_neg', color: '#2563EB' },
      ],
      partOverrides: {
        cell_1: { isReversed: false },
        cell_2: { isReversed: false },
        sw_1: { isClosed: true },
      },
    },
    {
      id: 'single_1s1p',
      label: 'ก้อนเดียว (2000mAh)',
      badge: 'normal',
      description: 'จ่ายไฟจากก้อนเดียว ถ่านต้องรับภาระกระแสเต็ม 100% หมดไวกว่าแบบขนานครึ่งหนึ่ง',
      wires: [
        { id: 'w_sw', fromTerminalId: 'cell_1_pos', toTerminalId: 'sw_1_in', color: '#E8523F' },
        { id: 'w_bulb', fromTerminalId: 'sw_1_out', toTerminalId: 'bulb_1_a', color: '#2E9E5B' },
        { id: 'w_ret', fromTerminalId: 'bulb_1_b', toTerminalId: 'cell_1_neg', color: '#2563EB' },
      ],
      partOverrides: {
        cell_1: { isReversed: false },
        cell_2: { isReversed: false },
        sw_1: { isClosed: true },
      },
    },
    {
      id: 'parallel_conflict',
      label: 'กลับขั้วในขนาน (อันตราย!)',
      badge: 'fault',
      description: 'ใส่ถ่านกลับขั้วในวงจรขนาน เกิดกระแสไหลวนภายในระหว่างถ่าน 2 ก้อนสูงมากจนร้อนจัดทันที!',
      wires: [
        { id: 'w_par_pos', fromTerminalId: 'cell_1_pos', toTerminalId: 'cell_2_pos', color: '#E8523F' },
        { id: 'w_par_neg', fromTerminalId: 'cell_1_neg', toTerminalId: 'cell_2_neg', color: '#2563EB' },
        { id: 'w_sw', fromTerminalId: 'cell_1_pos', toTerminalId: 'sw_1_in', color: '#E8523F' },
        { id: 'w_bulb', fromTerminalId: 'sw_1_out', toTerminalId: 'bulb_1_a', color: '#2E9E5B' },
        { id: 'w_ret', fromTerminalId: 'bulb_1_b', toTerminalId: 'cell_1_neg', color: '#2563EB' },
      ],
      partOverrides: {
        cell_1: { isReversed: false },
        cell_2: { isReversed: true },
        sw_1: { isClosed: true },
      },
    },
    {
      id: 'clear',
      label: 'ถอดสายต่อเอง',
      badge: 'normal',
      description: 'ล้างสายไฟทั้งหมดเพื่อฝึกต่อวงจรขนานบนโต๊ะ 3D ด้วยตัวเอง',
      wires: [],
      partOverrides: {
        cell_1: { isReversed: false },
        cell_2: { isReversed: false },
        sw_1: { isClosed: true },
      },
    },
  ],

  mixed_lab: [
    {
      id: 'mixed_2s2p',
      label: 'แพ็กผสม 2S2P (เป้าหมาย)',
      badge: 'target',
      description: 'สตริง A (1+2) และสตริง B (3+4) อนุกรมกันได้ 3.0V แล้วนำมาขนานเข้าบัสบาร์รวมได้ความจุ 2 เท่า!',
      wires: [
        { id: 'w_br_a', fromTerminalId: 'cell_1_pos', toTerminalId: 'cell_2_neg', color: '#2E9E5B' },
        { id: 'w_br_b', fromTerminalId: 'cell_3_pos', toTerminalId: 'cell_4_neg', color: '#2E9E5B' },
        { id: 'w_par_pos', fromTerminalId: 'cell_2_pos', toTerminalId: 'cell_4_pos', color: '#E8523F' },
        { id: 'w_par_neg', fromTerminalId: 'cell_1_neg', toTerminalId: 'cell_3_neg', color: '#2563EB' },
        { id: 'w_out_pos', fromTerminalId: 'cell_4_pos', toTerminalId: 'bus_pos', color: '#E8523F' },
        { id: 'w_out_neg', fromTerminalId: 'cell_3_neg', toTerminalId: 'bus_neg', color: '#2563EB' },
      ],
      partOverrides: {
        cell_1: { isReversed: false },
        cell_2: { isReversed: false },
        cell_3: { isReversed: false },
        cell_4: { isReversed: false },
        bus_load: { isClosed: true },
      },
    },
    {
      id: 'string_a_only',
      label: 'เฉพาะสตริง A (2S1P)',
      badge: 'normal',
      description: 'ต่อเฉพาะสตริงบน ได้แรงดันครบ 3.0V แต่กระแสทั้งหมดไหลผ่านสตริงเดียว ความจุเหลือครึ่งหนึ่ง',
      wires: [
        { id: 'w_br_a', fromTerminalId: 'cell_1_pos', toTerminalId: 'cell_2_neg', color: '#2E9E5B' },
        { id: 'w_out_pos', fromTerminalId: 'cell_2_pos', toTerminalId: 'bus_pos', color: '#E8523F' },
        { id: 'w_out_neg', fromTerminalId: 'cell_1_neg', toTerminalId: 'bus_neg', color: '#2563EB' },
      ],
      partOverrides: {
        cell_1: { isReversed: false },
        cell_2: { isReversed: false },
        cell_3: { isReversed: false },
        cell_4: { isReversed: false },
        bus_load: { isClosed: true },
      },
    },
    {
      id: 'unbalanced_2s2p',
      label: 'สตริง B กลับขั้ว (ลัดวงจรวน!)',
      badge: 'fault',
      description: 'ก้อนที่ 4 กลับขั้ว ทำให้สตริง A (3.0V) อัดกระแสย้อนเข้าสตริง B (0V) เกิดความร้อนสะสมอันตราย',
      wires: [
        { id: 'w_br_a', fromTerminalId: 'cell_1_pos', toTerminalId: 'cell_2_neg', color: '#2E9E5B' },
        { id: 'w_br_b', fromTerminalId: 'cell_3_pos', toTerminalId: 'cell_4_neg', color: '#2E9E5B' },
        { id: 'w_par_pos', fromTerminalId: 'cell_2_pos', toTerminalId: 'cell_4_pos', color: '#E8523F' },
        { id: 'w_par_neg', fromTerminalId: 'cell_1_neg', toTerminalId: 'cell_3_neg', color: '#2563EB' },
        { id: 'w_out_pos', fromTerminalId: 'cell_4_pos', toTerminalId: 'bus_pos', color: '#E8523F' },
        { id: 'w_out_neg', fromTerminalId: 'cell_3_neg', toTerminalId: 'bus_neg', color: '#2563EB' },
      ],
      partOverrides: {
        cell_1: { isReversed: false },
        cell_2: { isReversed: false },
        cell_3: { isReversed: false },
        cell_4: { isReversed: true },
        bus_load: { isClosed: true },
      },
    },
    {
      id: 'clear',
      label: 'ถอดสายต่อเอง',
      badge: 'normal',
      description: 'ล้างสายไฟทั้งหมดเพื่อฝึกประกอบแพ็ก 2S2P บนโต๊ะ 3D ด้วยตัวเอง',
      wires: [],
      partOverrides: {
        cell_1: { isReversed: false },
        cell_2: { isReversed: false },
        cell_3: { isReversed: false },
        cell_4: { isReversed: false },
        bus_load: { isClosed: true },
      },
    },
  ],

  motor_test: [
    {
      id: 'forward_normal',
      label: 'เดินหน้าปกติ (Forward)',
      badge: 'target',
      description: 'ต่อขั้ว + เข้ามอเตอร์ + และขั้ว − เข้ามอเตอร์ − เพลาล้อหมุนเดินหน้าเต็มกำลัง',
      wires: [
        { id: 'w_m_pos', fromTerminalId: 'pack_pos', toTerminalId: 'motor_pos', color: '#E8523F' },
        { id: 'w_m_neg', fromTerminalId: 'pack_neg', toTerminalId: 'motor_neg', color: '#2563EB' },
      ],
      partOverrides: {
        motor_1: { isClosed: true, mechanicalLoadFactor: 1.0 },
      },
    },
    {
      id: 'reverse_spin',
      label: 'สลับขั้วหมุนถอยหลัง',
      badge: 'normal',
      description: 'สลับสาย +/− เข้าขั้วมอเตอร์ ทิศทางกระแสและสนามแม่เหล็กกลับด้าน ล้อจึงหมุนย้อนกลับ!',
      wires: [
        { id: 'w_m_rev1', fromTerminalId: 'pack_pos', toTerminalId: 'motor_neg', color: '#E8523F' },
        { id: 'w_m_rev2', fromTerminalId: 'pack_neg', toTerminalId: 'motor_pos', color: '#2563EB' },
      ],
      partOverrides: {
        motor_1: { isClosed: true, mechanicalLoadFactor: 1.0 },
      },
    },
    {
      id: 'heavy_stall',
      label: 'โหลดหนักเพลาล็อก (Stall!)',
      badge: 'fault',
      description: 'เบรกหนักจนเพลาหยุดหมุน Back-EMF เป็น 0V กระแส Stall พุ่งสูงและขดลวดร้อนจัด!',
      wires: [
        { id: 'w_m_pos', fromTerminalId: 'pack_pos', toTerminalId: 'motor_pos', color: '#E8523F' },
        { id: 'w_m_neg', fromTerminalId: 'pack_neg', toTerminalId: 'motor_neg', color: '#2563EB' },
      ],
      partOverrides: {
        motor_1: { isClosed: true, mechanicalLoadFactor: 2.3 },
      },
    },
    {
      id: 'clear',
      label: 'ถอดสายต่อเอง',
      badge: 'normal',
      description: 'ล้างสายไฟเพื่อฝึกต่อขั้วแพ็กแบตเตอรี่เข้ากับมอเตอร์บนโต๊ะ 3D',
      wires: [],
      partOverrides: {
        motor_1: { isClosed: true, mechanicalLoadFactor: 1.0 },
      },
    },
  ],
};
