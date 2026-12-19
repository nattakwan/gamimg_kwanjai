/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Collapsible Floating XY / Discharge / Dyno Chart Card on the bottom-right of the 3D workbench
 * (inspired by Electronics 101's CURRENT AGAINST VOLTAGE & VOLTAGE ACROSS THE BULB charts).
 */

import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { WorkbenchChartConfig } from '../../engine/workbenchTypes';

interface LiveXYChartProps {
  chart: WorkbenchChartConfig;
}

export const LiveXYChart: React.FC<LiveXYChartProps> = ({ chart }) => {
  const [folded, setFolded] = useState(false);

  const W = 228;
  const H = 112;
  const padL = 30;
  const padR = 12;
  const padT = 10;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const [xMin, xMax] = chart.xDomain;
  const [yMin, yMax] = chart.yDomain;
  const mapX = (x: number) =>
    padL + ((Math.max(xMin, Math.min(xMax, x)) - xMin) / Math.max(1e-6, xMax - xMin)) * plotW;
  const mapY = (y: number) =>
    padT +
    plotH -
    ((Math.max(yMin, Math.min(yMax, y)) - yMin) / Math.max(1e-6, yMax - yMin)) * plotH;

  return (
    <div className="absolute bottom-14 right-3 z-20 w-64 bg-[#FAF7F0]/95 backdrop-blur-md border border-[#D8D0C0] rounded-2xl shadow-lg text-[#1B2438] overflow-hidden">
      <button
        type="button"
        onClick={() => setFolded((f) => !f)}
        className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-[#EFE9DA]/60 transition-colors cursor-pointer"
      >
        <div>
          <div className="text-[10px] font-extrabold tracking-wider uppercase text-[#5C6475]">
            {chart.title}
          </div>
          <div className="text-xs font-mono font-bold text-[#1A9E8F]">{chart.subtitle}</div>
        </div>
        {folded ? (
          <ChevronUp className="w-4 h-4 text-[#5C6475]" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#5C6475]" />
        )}
      </button>

      {!folded && (
        <div className="px-2.5 pb-2.5">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-28">
            {/* Axes */}
            <line
              x1={padL}
              y1={padT}
              x2={padL}
              y2={padT + plotH}
              stroke="#94A3B8"
              strokeWidth="1"
            />
            <line
              x1={padL}
              y1={padT + plotH}
              x2={padL + plotW}
              y2={padT + plotH}
              stroke="#94A3B8"
              strokeWidth="1"
            />

            {/* Y ticks */}
            {[0, 0.5, 1].map((f) => {
              const yVal = yMin + (yMax - yMin) * f;
              const py = mapY(yVal);
              return (
                <g key={f}>
                  <line
                    x1={padL}
                    y1={py}
                    x2={padL + plotW}
                    y2={py}
                    stroke="#E5DEC9"
                    strokeWidth="0.8"
                    strokeDasharray="2 2"
                  />
                  <text
                    x={padL - 4}
                    y={py + 3}
                    textAnchor="end"
                    fontSize="7"
                    fontFamily="monospace"
                    fill="#64748B"
                  >
                    {yVal >= 100 ? Math.round(yVal) : yVal.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* X ticks */}
            {[0, 0.5, 1].map((f) => {
              const xVal = xMin + (xMax - xMin) * f;
              const px = mapX(xVal);
              return (
                <text
                  key={f}
                  x={px}
                  y={padT + plotH + 11}
                  textAnchor="middle"
                  fontSize="7"
                  fontFamily="monospace"
                  fill="#64748B"
                >
                  {xVal >= 10 ? Math.round(xVal) : xVal.toFixed(1)}
                </text>
              );
            })}

            {/* Axis captions */}
            <text
              x={padL + plotW}
              y={H - 2}
              textAnchor="end"
              fontSize="7"
              fontWeight="700"
              fill="#475569"
            >
              {chart.xLabel}
            </text>
            <text
              x={padL + 4}
              y={padT + 7}
              fontSize="7"
              fontWeight="700"
              fill="#475569"
            >
              {chart.yLabel}
            </text>

            {/* Curves */}
            {chart.series.map((s) => {
              if (s.points.length === 0) return null;
              const d = s.points
                .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(pt.x).toFixed(1)} ${mapY(pt.y).toFixed(1)}`)
                .join(' ');
              return (
                <path
                  key={s.id}
                  d={d}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="1.8"
                  strokeDasharray={s.dashed ? '3 2.5' : undefined}
                />
              );
            })}

            {/* Live Operating Point & Dashed Crosshairs */}
            {chart.operatingPoint && (
              <g>
                <line
                  x1={padL}
                  y1={mapY(chart.operatingPoint.y)}
                  x2={mapX(chart.operatingPoint.x)}
                  y2={mapY(chart.operatingPoint.y)}
                  stroke="#1A9E8F"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <line
                  x1={mapX(chart.operatingPoint.x)}
                  y1={mapY(chart.operatingPoint.y)}
                  x2={mapX(chart.operatingPoint.x)}
                  y2={padT + plotH}
                  stroke="#1A9E8F"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <circle
                  cx={mapX(chart.operatingPoint.x)}
                  cy={mapY(chart.operatingPoint.y)}
                  r={3.6}
                  fill="#1A9E8F"
                  stroke="#FAF7F0"
                  strokeWidth="1.2"
                />
              </g>
            )}
          </svg>

          {/* Series Legend */}
          {chart.series.length > 1 && (
            <div className="flex flex-wrap items-center gap-2.5 pt-0.5 text-[10px] font-semibold text-[#475569]">
              {chart.series.map((s) => (
                <span key={s.id} className="inline-flex items-center gap-1">
                  <span
                    className="w-2.5 h-1 rounded-full inline-block"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.label}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
