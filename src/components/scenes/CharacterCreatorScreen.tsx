/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * CharacterCreatorScreen — Inspired by modern stylized mobile adventure games.
 * Features full 3D interactive character viewport with 360° rotation,
 * top name edit with gender selector badges, and left/right stepper controls
 * for Hair Color, Skin Tone, Face, Hair Style, Outfit, and Colors.
 */

import React, { useState } from 'react';
import {
  Edit3,
  Dice5,
  Save,
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Check,
} from 'lucide-react';
import { useGameState } from '../../context/GameStateContext';
import { CharacterState } from '../../types/game';
import { Character3DViewer } from '../character/Character3DViewer';

// 24 Hair Colors (1/24 to 24/24)
const HAIR_COLORS = [
  { id: '#451a03', name: 'น้ำตาลเอสเปรสโซ' },
  { id: '#78350f', name: 'น้ำตาลเข้ม' },
  { id: '#171717', name: 'ดำสนิท' },
  { id: '#292524', name: 'ดำธรรมชาติ' },
  { id: '#b45309', name: 'ทองแดงอบอุ่น' },
  { id: '#d97706', name: 'น้ำตาลทอง' },
  { id: '#f59e0b', name: 'ส้มอำพัน' },
  { id: '#ca8a04', name: 'บลอนด์ทอง' },
  { id: '#fde047', name: 'บลอนด์สว่าง' },
  { id: '#ea580c', name: 'ส้มเพลิง' },
  { id: '#dc2626', name: 'แดงเข้ม' },
  { id: '#991b1b', name: 'แดงมารูน' },
  { id: '#0284c7', name: 'ฟ้าไซเบอร์' },
  { id: '#2563eb', name: 'น้ำเงินโคบอลต์' },
  { id: '#1d4ed8', name: 'น้ำเงินรอยัล' },
  { id: '#10b981', name: 'เขียวมรกต' },
  { id: '#059669', name: 'เขียวป่าสน' },
  { id: '#8b5cf6', name: 'ม่วงนีออน' }, // index 18 (18/24 like in screenshot)
  { id: '#7c3aed', name: 'ม่วงไวโอเล็ต' },
  { id: '#ec4899', name: 'ชมพูฟิวเชีย' },
  { id: '#71717a', name: 'เทาเงิน' },
  { id: '#f1f5f9', name: 'ขาวแพลทินัม' },
  { id: '#a16207', name: 'น้ำตาลคาราเมล' },
  { id: '#0d9488', name: 'เขียวเทอร์ควอยซ์' },
];

// 24 Skin Tones (1/24 to 24/24)
const SKIN_TONES = [
  { id: '#fff1f2', name: 'ขาวสว่างมาก' },
  { id: '#fef2f2', name: 'ขาวอมชมพู' },
  { id: '#ffedd5', name: 'ขาวเหลือง' },
  { id: '#fed7aa', name: 'ขาวนวลธรรมชาติ' },
  { id: '#fed7aa', name: 'โทนเบจสว่าง' },
  { id: '#fdba74', name: 'โทนเนื้ออมส้ม' },
  { id: '#fb923c', name: 'โทนอบอุ่น' },
  { id: '#fde68a', name: 'โทนงาช้าง' },
  { id: '#fcd34d', name: 'โทนทรายทอง' },
  { id: '#fbbf24', name: 'โทนอำพัน' },
  { id: '#f59e0b', name: 'โทนสีน้ำผึ้งอ่อน' },
  { id: '#d97706', name: 'โทนน้ำตาลทอง' },
  { id: '#ca8a04', name: 'โทนสีน้ำผึ้งเข้ม' },
  { id: '#fbcfe8', name: 'โทนชมพูโรซี่' }, // index 14 (14/24 like in screenshot)
  { id: '#e2e8f0', name: 'โทนเย็นสว่าง' },
  { id: '#cbd5e1', name: 'โทนเทาไซเบอร์' },
  { id: '#a16207', name: 'โทนแทนธรรมชาติ' },
  { id: '#b45309', name: 'โทนบรอนซ์แทน' },
  { id: '#9a3412', name: 'โทนทองแดง' },
  { id: '#854d0e', name: 'โทนน้ำตาลคาราเมล' },
  { id: '#78350f', name: 'โทนน้ำตาลเข้ม' },
  { id: '#713f12', name: 'โทนโกโก้' },
  { id: '#451a03', name: 'โทนเอสเปรสโซ' },
  { id: '#292524', name: 'โทนเข้มลึก' },
];

// 8 Face Styles (1/8 to 8/8)
const FACE_STYLES = [
  { id: 1, name: 'หน้าเนียนใส (Clean)' },
  { id: 2, name: 'เคราแพะสไตลิช (Goatee)' },
  { id: 3, name: 'เคราสั้นคมเข้ม (Trimmed Beard)' },
  { id: 4, name: 'เคราเต็มกรอบหน้า (Full Beard)' },
  { id: 5, name: 'หนวดขาว & แว่นตากลม (Professor Glasses & Mustache)' },
  { id: 6, name: 'กระแก้มธรรมชาติ (Freckles)' },
  { id: 7, name: 'แว่นก๊อกเกิลไฟฟ้าบนหน้าผาก (Electric Goggles)' },
  { id: 8, name: 'ลวดลายไซเบอร์ (Cyber Mark)' },
];

// 8 Hair Styles (1/8 to 8/8)
const HAIR_STYLES = [
  { id: 'side_braid', name: 'เปียข้างสาวเทค (Electra Side Braid)' },
  { id: 'wild_scientist', name: 'ผมฟูนักวิทย์สติเฟื่อง (Wild Professor)' },
  { id: 'spiky', name: 'ทรงสไปกี้ตั้ง (Spiky)' },
  { id: 'adventurer', name: 'ลอนคลื่นนักผจญภัย (Adventurer Waves)' },
  { id: 'short_crop', name: 'ทรงสั้นเท่ทันสมัย (Short Crop)' },
  { id: 'sleek_bob', name: 'บ็อบเรียบโมเดิร์น (Sleek Bob)' },
  { id: 'ponytail', name: 'หางม้าทะมัดทะแมง (High Ponytail)' },
  { id: 'curly', name: 'หยิกสั้นมีสไตล์ (Curly)' },
];

// 6 Outfits (1/6 to 6/6)
const OUTFITS = [
  { id: 'tech_hoodie', name: 'ฮู้ดดี้สายฟ้า & แท็บเล็ต (Electric Hoodie & Tablet)' },
  { id: 'tweed_professor', name: 'สูททวีด & หนูแฮมสเตอร์ (Professor Coat & Hamster)' },
  { id: 'adventurer_shirt', name: 'เสื้อนักผจญภัยคอวี (Adventurer Tunic)' },
  { id: 'speed_jumpsuit', name: 'จัมป์สูทนักซิ่ง (Speed Jumpsuit)' },
  { id: 'lab_coat', name: 'เสื้อกาวน์ช่างไฟฟ้า (Cadet Lab Coat)' },
  { id: 'cyber_armor', name: 'ชุดเกราะควอนตัม (Cyber Armor)' },
];

// 12 Outfit Colors
const OUTFIT_COLORS = [
  { id: '#f8fafc', name: 'สีขาวครีม (Off-White)' },
  { id: '#0284c7', name: 'สีน้ำเงินสถาบัน (Cadet Blue)' },
  { id: '#f59e0b', name: 'สีส้มช่างกล (Amber Gold)' },
  { id: '#10b981', name: 'สีเขียวนักซิ่ง (Emerald)' },
  { id: '#ef4444', name: 'สีแดงสปีด (Speed Red)' },
  { id: '#8b5cf6', name: 'สีม่วงควอนตัม (Violet)' },
  { id: '#0f172a', name: 'สีดำคาร์บอน (Carbon Black)' },
  { id: '#387478', name: 'สีเขียวเทล (Sage Teal)' },
  { id: '#ca8a04', name: 'สีทองคาลาเมล (Caramel)' },
  { id: '#78350f', name: 'สีน้ำตาลหนัง (Leather Brown)' },
  { id: '#e2e8f0', name: 'สีเงินไทเทเนียม (Silver)' },
  { id: '#ec4899', name: 'สีชมพูนีออน (Neon Pink)' },
];

export const CharacterCreatorScreen: React.FC = () => {
  const { state, updateCharacter, goToScene } = useGameState();

  const [charDraft, setDraft] = useState<CharacterState>({
    ...state.character,
    faceStyle: state.character.faceStyle || 3,
    hairStyle: state.character.hairStyle || 'short_crop',
    jacketStyle: state.character.jacketStyle || 'adventurer_shirt',
  });

  const setCharDraft = (edit: (prev: CharacterState) => CharacterState) =>
    setDraft(prev => ({ ...edit(prev), ember: false }));
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [nameInputValue, setNameInputValue] = useState<string>(charDraft.name || 'Alis');

  // Find current indices for steppers
  const hairColorIdx = Math.max(
    0,
    HAIR_COLORS.findIndex((c) => c.id.toLowerCase() === charDraft.hairColor?.toLowerCase())
  );

  const skinToneIdx = Math.max(
    0,
    SKIN_TONES.findIndex((s) => s.id.toLowerCase() === charDraft.skinTone?.toLowerCase())
  );

  const faceStyleIdx = (charDraft.faceStyle || 3) - 1;

  const hairStyleIdx = Math.max(
    0,
    HAIR_STYLES.findIndex((h) => h.id === charDraft.hairStyle)
  );

  const outfitIdx = Math.max(
    0,
    OUTFITS.findIndex((o) => o.id === charDraft.jacketStyle)
  );

  const outfitColorIdx = Math.max(
    0,
    OUTFIT_COLORS.findIndex((c) => c.id.toLowerCase() === charDraft.outfitColor?.toLowerCase())
  );

  // Stepper handlers
  const handleHairColorStep = (delta: number) => {
    const nextIdx = (hairColorIdx + delta + HAIR_COLORS.length) % HAIR_COLORS.length;
    setCharDraft((prev) => ({ ...prev, hairColor: HAIR_COLORS[nextIdx].id }));
  };

  const handleSkinToneStep = (delta: number) => {
    const nextIdx = (skinToneIdx + delta + SKIN_TONES.length) % SKIN_TONES.length;
    setCharDraft((prev) => ({ ...prev, skinTone: SKIN_TONES[nextIdx].id }));
  };

  const handleFaceStyleStep = (delta: number) => {
    const nextIdx = (faceStyleIdx + delta + FACE_STYLES.length) % FACE_STYLES.length;
    setCharDraft((prev) => ({ ...prev, faceStyle: FACE_STYLES[nextIdx].id }));
  };

  const handleHairStyleStep = (delta: number) => {
    const nextIdx = (hairStyleIdx + delta + HAIR_STYLES.length) % HAIR_STYLES.length;
    setCharDraft((prev) => ({
      ...prev,
      hairStyle: HAIR_STYLES[nextIdx].id as CharacterState['hairStyle'],
    }));
  };

  const handleOutfitStep = (delta: number) => {
    const nextIdx = (outfitIdx + delta + OUTFITS.length) % OUTFITS.length;
    setCharDraft((prev) => ({
      ...prev,
      jacketStyle: OUTFITS[nextIdx].id as CharacterState['jacketStyle'],
    }));
  };

  const handleOutfitColorStep = (delta: number) => {
    const nextIdx = (outfitColorIdx + delta + OUTFIT_COLORS.length) % OUTFIT_COLORS.length;
    setCharDraft((prev) => ({
      ...prev,
      outfitColor: OUTFIT_COLORS[nextIdx].id,
      suitColor: OUTFIT_COLORS[nextIdx].id,
    }));
  };

  // Gender toggles
  const handleSelectBoy = () => {
    setCharDraft((prev) => ({
      ...prev,
      gender: 'cadet_boy',
      bodyType: 'boy',
    }));
  };

  const handleSelectGirl = () => {
    setCharDraft((prev) => ({
      ...prev,
      gender: 'cadet_girl',
      bodyType: 'girl',
    }));
  };

  // Quick Archetype Presets (ELECTRIO & Adventurer)
  const handleSelectPreset = (archetype: 'tech_girl' | 'professor' | 'adventurer') => {
    if (archetype === 'tech_girl') {
      setNameInputValue('ขวัญใจ (Kwanjai)');
      setCharDraft((prev) => ({
        ...prev,
        name: 'ขวัญใจ (Kwanjai)',
        gender: 'cadet_girl',
        bodyType: 'girl',
        hairStyle: 'side_braid',
        hairColor: '#b45309', // Warm copper / auburn
        skinTone: '#ffedd5', // Fair warm
        faceStyle: 6, // Freckles
        jacketStyle: 'tech_hoodie',
        outfitColor: '#0284c7', // Cyan electric blue
        suitColor: '#0284c7',
        archetype: 'tech_girl',
        hasTablet: true,
        hasGoggles: false,
        hasGlasses: false,
        hasMustache: false,
        hasPetHamster: false,
      }));
    } else if (archetype === 'professor') {
      setNameInputValue('บิ๊กโบ (Bigbo)');
      setCharDraft((prev) => ({
        ...prev,
        name: 'บิ๊กโบ (Bigbo)',
        gender: 'cadet_boy',
        bodyType: 'boy',
        hairStyle: 'wild_scientist',
        hairColor: '#f1f5f9', // Fluffy platinum white
        skinTone: '#fed7aa',
        faceStyle: 5, // Glasses & Mustache
        jacketStyle: 'tweed_professor',
        outfitColor: '#ca8a04', // Caramel tweed
        suitColor: '#ca8a04',
        archetype: 'professor',
        hasTablet: false,
        hasGoggles: true,
        hasGlasses: true,
        hasMustache: true,
        hasPetHamster: true,
      }));
    } else {
      setNameInputValue('Alis');
      setCharDraft((prev) => ({
        ...prev,
        name: 'Alis',
        gender: 'cadet_boy',
        bodyType: 'boy',
        hairStyle: 'short_crop',
        hairColor: '#78350f', // Dark brown
        skinTone: '#fed7aa',
        faceStyle: 3, // Trimmed beard
        jacketStyle: 'adventurer_shirt',
        outfitColor: '#f8fafc',
        suitColor: '#f8fafc',
        archetype: 'adventurer',
        hasTablet: false,
        hasGoggles: false,
        hasGlasses: false,
        hasMustache: false,
        hasPetHamster: false,
      }));
    }
  };

  const handleRandomize = () => {
    const randomHairColor = HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)].id;
    const randomSkin = SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)].id;
    const randomFace = FACE_STYLES[Math.floor(Math.random() * FACE_STYLES.length)].id;
    const randomHair = HAIR_STYLES[Math.floor(Math.random() * HAIR_STYLES.length)].id as CharacterState['hairStyle'];
    const randomOutfit = OUTFITS[Math.floor(Math.random() * OUTFITS.length)].id as CharacterState['jacketStyle'];
    const randomOutfitColor = OUTFIT_COLORS[Math.floor(Math.random() * OUTFIT_COLORS.length)].id;

    setCharDraft((prev) => ({
      ...prev,
      hairColor: randomHairColor,
      skinTone: randomSkin,
      faceStyle: randomFace,
      hairStyle: randomHair,
      jacketStyle: randomOutfit,
      outfitColor: randomOutfitColor,
      suitColor: randomOutfitColor,
    }));
  };

  const handleSaveAndContinue = () => {
    const finalName = nameInputValue.trim() || 'Alis';
    const updated = {
      ...charDraft,
      name: finalName,
    };
    updateCharacter(updated);
    goToScene('volt_tutorial');
  };

  const isGirl = charDraft.gender === 'cadet_girl' || charDraft.bodyType === 'girl';

  return (
    <div className="relative min-h-[calc(100vh-3.5rem)] max-h-[calc(100vh-3.5rem)] md:h-[calc(100vh-3.5rem)] w-full flex flex-col justify-between overflow-y-auto md:overflow-hidden font-sans select-none bg-gradient-to-b from-[#87c5eb] via-[#b6e2a1] to-[#437b2d]">
      {/* ── Meadow Sky & Nature Backdrop Overlay ── */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Soft sunlight glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-gradient-to-b from-amber-100/40 via-yellow-100/20 to-transparent blur-3xl" />

        {/* Soft rolling hills silhouette */}
        <div className="absolute bottom-0 inset-x-0 h-64 bg-gradient-to-t from-[#2e591b] via-[#4d8631]/80 to-transparent" />

        {/* Foreground stylized grass blade accents */}
        <div className="absolute bottom-0 inset-x-0 h-16 flex justify-between items-end opacity-70 px-2 pointer-events-none">
          {Array.from({ length: 36 }).map((_, i) => (
            <div
              key={i}
              className="bg-[#244713] rounded-t-full transform origin-bottom"
              style={{
                width: `${8 + (i % 5) * 4}px`,
                height: `${20 + ((i * 7) % 28)}px`,
                transform: `rotate(${((i % 7) - 3) * 5}deg)`,
              }}
            />
          ))}
        </div>
      </div>

      {/* ── Top Header: Character Name & Gender Badges ── */}
      <header className="relative z-20 pt-2 md:pt-3 flex flex-col items-center gap-1.5 shrink-0">
        {/* Name with Edit Pencil Icon */}
        <div className="flex items-center gap-2">
          {isEditingName ? (
            <div className="flex items-center gap-2 bg-slate-900/80 backdrop-blur-md px-3 py-1 rounded-2xl border border-amber-400/60 shadow-xl">
              <input
                type="text"
                value={nameInputValue}
                onChange={(e) => setNameInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setIsEditingName(false);
                }}
                className="bg-transparent text-white font-black text-lg md:text-2xl text-center focus:outline-none w-40 md:w-48"
                maxLength={18}
                autoFocus
              />
              <button
                type="button"
                onClick={() => setIsEditingName(false)}
                className="p-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition"
                title="ยืนยันชื่อ"
              >
                <Check className="w-4 h-4 md:w-5 md:h-5 stroke-[3]" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 group">
              <h1 className="text-2xl md:text-3xl lg:text-4xl font-black text-white tracking-wide drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]">
                {nameInputValue || 'Alis'}
              </h1>
              <button
                type="button"
                onClick={() => setIsEditingName(true)}
                className="w-8 h-8 md:w-9 md:h-9 rounded-xl bg-[#78350f] hover:bg-[#92400e] active:scale-95 border-2 border-[#b45309] text-white flex items-center justify-center shadow-lg transition-all cursor-pointer"
                title="แก้ไขชื่อตัวละคร"
              >
                <Edit3 className="w-3.5 h-3.5 md:w-4 md:h-4 stroke-[2.5]" />
              </button>
            </div>
          )}
        </div>

        {/* Quick Archetype Preset Selectors (ELECTRIO & Adventurer Styles) */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 px-2">
          <button
            type="button"
            onClick={() => handleSelectPreset('tech_girl')}
            className={`px-2.5 py-1 rounded-full text-xs md:text-sm font-black transition-all flex items-center gap-1 shadow-md active:scale-95 cursor-pointer border ${
              !charDraft.ember && (charDraft.archetype === 'tech_girl' || (isGirl && charDraft.hairStyle === 'side_braid'))
                ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white border-cyan-300 ring-2 ring-cyan-300/50 scale-105'
                : 'bg-[#153428]/85 hover:bg-[#1f4a39] text-[#e0f2fe] border-[#2e5950]'
            }`}
            title="น้องขวัญใจ: สาวน้อยอัจฉริยะระบบไฟฟ้า ถือแท็บเล็ตเทเลเมทรี"
          >
            <span>⚡</span>
            <span>น้องขวัญใจ (Tech Girl)</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectPreset('professor')}
            className={`px-2.5 py-1 rounded-full text-xs md:text-sm font-black transition-all flex items-center gap-1 shadow-md active:scale-95 cursor-pointer border ${
              !charDraft.ember && (charDraft.archetype === 'professor' || charDraft.jacketStyle === 'tweed_professor')
                ? 'bg-gradient-to-r from-amber-600 to-yellow-600 text-white border-amber-300 ring-2 ring-amber-300/50 scale-105'
                : 'bg-[#153428]/85 hover:bg-[#1f4a39] text-[#fef3c7] border-[#2e5950]'
            }`}
            title="บิ๊กโบ (Bigbo): นักซิ่งสายพลัง อกกว้าง เสื้อกั๊กน้ำเงิน-แดง"
          >
            <img
              src="/models/bigbo-preview.png"
              alt=""
              className="w-5 h-5 rounded-full object-cover object-top border border-white/40"
            />
            <span>บิ๊กโบ (Bigbo)</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectPreset('adventurer')}
            className={`px-2.5 py-1 rounded-full text-xs md:text-sm font-black transition-all flex items-center gap-1 shadow-md active:scale-95 cursor-pointer border ${
              !charDraft.ember && (charDraft.archetype === 'adventurer' || (!isGirl && charDraft.jacketStyle === 'adventurer_shirt'))
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-300 ring-2 ring-emerald-300/50 scale-105'
                : 'bg-[#153428]/85 hover:bg-[#1f4a39] text-[#dcfce7] border-[#2e5950]'
            }`}
            title="อลิส: ช่างกลและนักผจญภัยนักซิ่ง"
          >
            <span>🚴</span>
            <span>อลิส (Adventurer)</span>
          </button>

          <button
            type="button"
            aria-pressed={!!charDraft.ember}
            onClick={() => setDraft(prev => ({ ...prev, ember: true, name: prev.ember ? prev.name : 'เอ็มเบอร์ (Ember)' }))}
            className={`px-2.5 py-1 rounded-full text-xs md:text-sm font-black transition-all flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer border ${
              charDraft.ember
                ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white border-orange-300 ring-2 ring-orange-300/50 scale-105'
                : 'bg-[#153428]/85 hover:bg-[#1f4a39] text-[#ffedd5] border-[#2e5950]'
            }`}
            title="เอ็มเบอร์ (Ember): นักซิ่งผมแดง 3D โมเดลพิเศษ"
          >
            <img
              src="/models/ember-preview.png"
              alt=""
              className="w-5 h-5 rounded-full object-cover object-top border border-white/40"
            />
            <span>เอ็มเบอร์ (Ember)</span>
          </button>
        </div>
      </header>

      {/* ── Main Interactive Section: Large Centered 3D Character Viewer ── */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-4xl mx-auto px-4 flex flex-col items-center justify-start pt-1 pb-10">
        <div className="w-full max-w-xl h-[360px] sm:h-[420px] md:h-[490px] lg:h-[540px] flex items-center justify-center relative">
          <Character3DViewer character={charDraft} className="w-full h-full" />
        </div>
      </main>

      {/* ── Bottom Action Toolbar — Equal-size balanced buttons ── */}
      <footer className="sticky bottom-0 md:relative z-30 pb-3 md:pb-4 pt-2 px-3 md:px-4 grid grid-cols-2 gap-3 max-w-md mx-auto w-full shrink-0">
        {/* Back Button */}
        <button
          type="button"
          onClick={() => goToScene('main_menu')}
          className="w-full h-12 md:h-13 px-4 rounded-2xl bg-[#1e293b]/95 hover:bg-[#334155] border-2 border-slate-500/80 text-white font-black text-sm md:text-base flex items-center justify-center gap-2 shadow-lg active:scale-95 transition cursor-pointer backdrop-blur-md"
        >
          <ArrowLeft className="w-4 h-4 md:w-5 md:h-5 stroke-[2.5]" />
          <span>เมนูหลัก</span>
        </button>

        {/* Save Button */}
        <button
          type="button"
          onClick={handleSaveAndContinue}
          className="w-full h-12 md:h-13 px-4 rounded-2xl bg-gradient-to-r from-[#ea580c] via-[#f59e0b] to-[#eab308] hover:brightness-110 text-slate-950 font-black text-sm md:text-base flex items-center justify-center gap-2 shadow-xl shadow-amber-500/40 active:scale-95 transition border-2 border-amber-200 cursor-pointer"
        >
          <Save className="w-4 h-4 md:w-5 md:h-5 stroke-[2.5]" />
          <span>บันทึกตัวละคร</span>
          <ArrowRight className="w-4 h-4 md:w-5 md:h-5 stroke-[3]" />
        </button>
      </footer>
    </div>
  );
};
