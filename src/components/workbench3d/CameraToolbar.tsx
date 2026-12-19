/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Floating bottom-center Camera & View Settings Pill Toolbar (Electronics 101 style).
 */

import React, { useState } from 'react';
import {
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Compass,
  Eye,
  SlidersHorizontal,
} from 'lucide-react';

export interface WorkbenchViewSettings {
  showCallouts: boolean;
  showCurrent: boolean;
  showGrid: boolean;
  turntable: boolean;
}

interface CameraToolbarProps {
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onResetView: () => void;
  onTopView: () => void;
  viewSettings: WorkbenchViewSettings;
  onChangeViewSettings: (next: WorkbenchViewSettings) => void;
}

export const CameraToolbar: React.FC<CameraToolbarProps> = ({
  onRotateLeft,
  onRotateRight,
  onZoomOut,
  onZoomIn,
  onResetView,
  onTopView,
  viewSettings,
  onChangeViewSettings,
}) => {
  const [openSettings, setOpenSettings] = useState(false);

  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2">
      {openSettings && (
        <div className="bg-[#FAF7F0]/95 backdrop-blur-md border border-[#D8D0C0] rounded-2xl shadow-xl px-3.5 py-2.5 text-xs text-[#1B2438] flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={viewSettings.showCallouts}
              onChange={(e) =>
                onChangeViewSettings({ ...viewSettings, showCallouts: e.target.checked })
              }
              className="accent-[#1A9E8F]"
            />
            <span>ป้ายชื่อ & ค่าไฟ</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={viewSettings.showCurrent}
              onChange={(e) =>
                onChangeViewSettings({ ...viewSettings, showCurrent: e.target.checked })
              }
              className="accent-[#1A9E8F]"
            />
            <span>จุดกระแสไหล</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={viewSettings.showGrid}
              onChange={(e) =>
                onChangeViewSettings({ ...viewSettings, showGrid: e.target.checked })
              }
              className="accent-[#1A9E8F]"
            />
            <span>ตารางพื้นโต๊ะ</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={viewSettings.turntable}
              onChange={(e) =>
                onChangeViewSettings({ ...viewSettings, turntable: e.target.checked })
              }
              className="accent-[#1A9E8F]"
            />
            <span>หมุนช้าๆ</span>
          </label>
        </div>
      )}

      <div className="flex items-center gap-1 bg-[#FAF7F0]/95 backdrop-blur-md border border-[#D8D0C0] rounded-full px-2.5 py-1.5 shadow-lg text-[#1B2438]">
        <button
          type="button"
          onClick={onRotateLeft}
          title="หมุนซ้าย (Q)"
          className="p-1.5 rounded-full hover:bg-[#EAE3D2] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onRotateRight}
          title="หมุนขวา (E)"
          className="p-1.5 rounded-full hover:bg-[#EAE3D2] transition-colors cursor-pointer"
        >
          <RotateCw className="w-4 h-4" />
        </button>

        <div className="w-px h-4 bg-[#D8D0C0] mx-0.5" />

        <button
          type="button"
          onClick={onZoomOut}
          title="ซูมออก (−)"
          className="p-1.5 rounded-full hover:bg-[#EAE3D2] transition-colors cursor-pointer"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onZoomIn}
          title="ซูมเข้า (+)"
          className="p-1.5 rounded-full hover:bg-[#EAE3D2] transition-colors cursor-pointer"
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        <div className="w-px h-4 bg-[#D8D0C0] mx-0.5" />

        <button
          type="button"
          onClick={onResetView}
          title="มุมมองมาตรฐาน Isometric (R)"
          className="p-1.5 rounded-full hover:bg-[#EAE3D2] transition-colors cursor-pointer"
        >
          <Compass className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onTopView}
          title="มองจากด้านบน (T)"
          className="p-1.5 rounded-full hover:bg-[#EAE3D2] transition-colors cursor-pointer"
        >
          <Eye className="w-4 h-4" />
        </button>

        <div className="w-px h-4 bg-[#D8D0C0] mx-0.5" />

        <button
          type="button"
          onClick={() => setOpenSettings((v) => !v)}
          title="ตั้งค่าการแสดงผลบนโต๊ะ 3D"
          className={`p-1.5 rounded-full transition-colors cursor-pointer ${
            openSettings ? 'bg-[#1A9E8F] text-white' : 'hover:bg-[#EAE3D2]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
