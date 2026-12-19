/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Clean Electronics-101-themed Hint & Mission Celebration Modals for Labs 1–5.
 */

import React from 'react';
import { Award, ArrowRight, Sparkles, X } from 'lucide-react';
import { VoltDialog } from '../common/VoltDialog';

interface WorkbenchHintModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  hint: string;
  onClose: () => void;
}

export const WorkbenchHintModal: React.FC<WorkbenchHintModalProps> = ({
  isOpen,
  title,
  message,
  hint,
  onClose,
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#FAF7F0] border-2 border-[#D8D0C0] rounded-2xl max-w-lg w-full p-5 shadow-2xl relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-xl bg-[#EAE3D2] hover:bg-[#DFD6C3] text-[#1B2438] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        <VoltDialog mood="idea" title={title} message={message} hint={hint} />
      </div>
    </div>
  );
};

interface WorkbenchCelebrationModalProps {
  isOpen: boolean;
  badge: string;
  title: string;
  summary: string;
  metrics: Array<{ label: string; value: string }>;
  nextLabel: string;
  onNext: () => void;
  onStay: () => void;
}

export const WorkbenchCelebrationModal: React.FC<WorkbenchCelebrationModalProps> = ({
  isOpen,
  badge,
  title,
  summary,
  metrics,
  nextLabel,
  onNext,
  onStay,
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#FAF7F0] border-2 border-[#1A9E8F] rounded-3xl max-w-md w-full p-6 shadow-2xl text-[#1B2438] space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#E6F7F5] border border-[#1A9E8F]/40 flex items-center justify-center text-[#1A9E8F]">
            <Award className="w-7 h-7" />
          </div>
          <div>
            <span className="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded bg-[#1A9E8F] text-white uppercase">
              {badge}
            </span>
            <h3 className="text-lg font-black tracking-tight mt-0.5">{title}</h3>
          </div>
        </div>

        <p className="text-xs text-[#475569] leading-relaxed">{summary}</p>

        <div className="grid grid-cols-3 gap-2">
          {metrics.map((m, idx) => (
            <div
              key={idx}
              className="bg-white border border-[#E2DAC8] rounded-xl p-2.5 text-center"
            >
              <div className="text-[10px] font-bold text-[#64748B]">{m.label}</div>
              <div className="text-sm font-mono font-black text-[#1A9E8F] mt-0.5">
                {m.value}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onStay}
            className="px-3.5 py-2.5 rounded-xl border border-[#D8D0C0] bg-white hover:bg-[#EFE9DA] text-xs font-bold cursor-pointer"
          >
            ทดลองต่อบนโต๊ะ
          </button>
          <button
            type="button"
            onClick={onNext}
            className="flex-1 py-2.5 px-4 rounded-xl bg-[#1A9E8F] hover:bg-[#158578] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{nextLabel}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
