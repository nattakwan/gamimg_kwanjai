/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * TrackMap25D (v2 Premium Terrain) — Vibrant 2.5D Isometric SVG Race Track Map
 * Built with DeepSeek V4 Pro geometry + Codex SVG polish checklist.
 * Follows `.agents/skills/isometric-track-map-25d/SKILL.md`.
 */

import React, { useId, useMemo } from 'react';
import {
  TRACK_25D_CONFIGS,
  TrackMapId,
  TrackProp,
  buildIsoEllipsePath,
  buildRoundedIslandPath,
  catmullRomToSvgPath,
  projectIso,
} from '../../engine/trackMap25dMath';

interface TrackMap25DProps {
  trackId: TrackMapId;
}

const renderProp = (prop: TrackProp, idx: number) => {
  const pos = projectIso(prop.point);
  const s = prop.scale ?? 1;

  if (prop.kind === 'pine') {
    return (
      <g key={`prop-${idx}`} transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}) scale(${s})`}>
        <ellipse cx="0" cy="3" rx="11" ry="4.5" fill="#0f172a" opacity="0.2" />
        <rect x="-2.2" y="-6" width="4.4" height="9" rx="1" fill="#78350f" />
        <polygon points="0,-29 -12,-8 12,-8" fill="#15803d" />
        <polygon points="0,-29 0,-8 12,-8" fill="#14532d" opacity="0.45" />
        <polygon points="0,-38 -9,-17 9,-17" fill="#22c55e" />
        <polygon points="0,-38 -3,-24 4,-22" fill="#86efac" opacity="0.45" />
      </g>
    );
  }

  if (prop.kind === 'bush') {
    return (
      <g key={`prop-${idx}`} transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}) scale(${s})`}>
        <ellipse cx="0" cy="3" rx="12" ry="4.8" fill="#0f172a" opacity="0.18" />
        <circle cx="-5.5" cy="-3" r="6.8" fill="#16a34a" />
        <circle cx="5.5" cy="-2" r="5.8" fill="#15803d" />
        <circle cx="0" cy="-6.5" r="6.8" fill="#4ade80" />
      </g>
    );
  }

  if (prop.kind === 'mountain') {
    return (
      <g key={`prop-${idx}`} transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}) scale(${s})`}>
        <polygon points="0,-58 -38,6 0,12" fill="#64748b" />
        <polygon points="0,-58 0,12 38,6" fill="#475569" />
        <polygon points="0,-58 -14,-33 0,-26 14,-33" fill="#f8fafc" />
        <polygon points="0,-58 0,-26 14,-33" fill="#cbd5e1" opacity="0.55" />
      </g>
    );
  }

  if (prop.kind === 'canyon_rock') {
    return (
      <g key={`prop-${idx}`} transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}) scale(${s})`}>
        <ellipse cx="0" cy="4" rx="24" ry="8.5" fill="#431407" opacity="0.22" />
        <polygon points="-15,-38 13,-38 24,2 -24,2" fill="#ea580c" />
        <polygon points="0,-38 13,-38 24,2 0,6" fill="#9a3412" />
        <polygon points="-15,-38 13,-38 0,-42" fill="#fed7aa" />
      </g>
    );
  }

  // grandstand
  return (
    <g key={`prop-${idx}`} transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}) scale(${s})`}>
      <ellipse cx="4" cy="10" rx="28" ry="9" fill="#0f172a" opacity="0.15" />
      <polygon points="-24,-4 24,-22 32,-12 -16,6" fill="#e2e8f0" stroke="#64748b" strokeWidth="1" />
      <polygon points="-24,-4 -16,6 -16,14 -24,4" fill="#94a3b8" />
      <polygon points="-16,6 32,-12 32,-4 -16,14" fill="#cbd5e1" />
      <polygon points="-26,-16 22,-34 30,-24 -18,-6" fill="#0284c7" />
      <polygon points="-26,-16 22,-34 25,-30 -23,-12" fill="#38bdf8" opacity="0.6" />
      <line x1="-22" y1="-12" x2="-22" y2="-3" stroke="#475569" strokeWidth="1.5" />
      <line x1="22" y1="-28" x2="22" y2="-19" stroke="#475569" strokeWidth="1.5" />
    </g>
  );
};

/** 3D START / FINISH Gantry Arch (Codex v2 visual upgrade) */
const renderGantryArch = (
  pt: { x: number; y: number },
  label: string,
  accent: string,
  pillBg: string,
  pillBorder: string
) => (
  <g transform={`translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`}>
    {/* Ground shadow */}
    <ellipse cx="0" cy="4" rx="18" ry="6" fill="#0f172a" opacity="0.22" />
    {/* Left & Right 3D Pillars */}
    <rect x="-15" y="-26" width="4" height="28" rx="1.5" fill="#cbd5e1" stroke="#334155" strokeWidth="0.9" />
    <rect x="11" y="-26" width="4" height="28" rx="1.5" fill="#94a3b8" stroke="#334155" strokeWidth="0.9" />
    {/* Crossbeam Fascia */}
    <rect x="-18" y="-33" width="36" height="10" rx="3" fill={accent} stroke="#ffffff" strokeWidth="1.2" />
    {/* Mini Checkered Strip */}
    <rect x="-14" y="-31" width="4" height="3" fill="#ffffff" />
    <rect x="-6" y="-31" width="4" height="3" fill="#ffffff" />
    <rect x="2" y="-31" width="4" height="3" fill="#ffffff" />
    <rect x="10" y="-31" width="4" height="3" fill="#ffffff" />
    {/* Label Pill */}
    <rect x="-26" y="7" width="52" height="16" rx="8" fill={pillBg} stroke={pillBorder} strokeWidth="1.1" />
    <text x="0" y="18" textAnchor="middle" fill="#ffffff" fontSize="8.2" fontWeight="800">
      {label}
    </text>
  </g>
);

export const TrackMap25D: React.FC<TrackMap25DProps> = ({ trackId }) => {
  const uid = useId().replace(/:/g, '');
  const config = TRACK_25D_CONFIGS[trackId];

  const {
    islandPath,
    roadPath,
    shadowPath,
    highlightPath,
    startPt,
    finishPt,
    pillars,
    backProps,
    frontProps,
    terrainDecor,
  } = useMemo(() => {
    const islPath = buildRoundedIslandPath(205, 128, 32, 6);
    const projected = config.waypoints.map((p) => projectIso(p));
    const groundProjected = config.waypoints.map((p) => projectIso({ x: p.x, y: p.y, z: 0 }));

    const rPath = catmullRomToSvgPath(projected, config.closed, 14);
    const sPath = catmullRomToSvgPath(groundProjected, config.closed, 14);

    let hPath: string | null = null;
    if (config.highlightSegment) {
      const sub = projected.slice(config.highlightSegment.startIdx, config.highlightSegment.endIdx + 1);
      if (sub.length >= 2) {
        hPath = catmullRomToSvgPath(sub, false, 12);
      }
    }

    const pList = config.pillarIndices
      .map((idx) => {
        const wp = config.waypoints[idx];
        if (!wp || wp.z <= 8) return null;
        return {
          top: projectIso(wp),
          bottom: projectIso({ x: wp.x, y: wp.y, z: 0 }),
        };
      })
      .filter((item): item is { top: { x: number; y: number }; bottom: { x: number; y: number } } => item !== null);

    const back: TrackProp[] = [];
    const front: TrackProp[] = [];
    for (const pr of config.props) {
      const py = projectIso(pr.point).y;
      if (py < 218) back.push(pr);
      else front.push(pr);
    }

    // Track-specific 3D terrain features (lakes, alpine hills, canyon mesas)
    const decor = {
      pondOuter:
        trackId === 'flat_sprint'
          ? buildIsoEllipsePath(92, 54, 52, 28, 0)
          : trackId === 'endurance_route'
          ? buildIsoEllipsePath(8, 2, 66, 36, 0)
          : trackId === 'offroad_downhill'
          ? buildIsoEllipsePath(-96, 66, 54, 24, 0)
          : null,
      pondInner:
        trackId === 'flat_sprint'
          ? buildIsoEllipsePath(92, 54, 44, 22, 0)
          : trackId === 'endurance_route'
          ? buildIsoEllipsePath(8, 2, 56, 30, 0)
          : trackId === 'offroad_downhill'
          ? buildIsoEllipsePath(-96, 66, 44, 18, 0)
          : null,
      hillBase:
        trackId === 'hill_climb'
          ? buildIsoEllipsePath(22, -16, 108, 66, 0)
          : trackId === 'offroad_downhill'
          ? buildIsoEllipsePath(-120, -32, 76, 52, 0)
          : null,
      hillMid:
        trackId === 'hill_climb'
          ? buildIsoEllipsePath(24, -18, 76, 44, 20)
          : trackId === 'offroad_downhill'
          ? buildIsoEllipsePath(-126, -34, 56, 36, 24)
          : null,
      hillTop:
        trackId === 'hill_climb'
          ? buildIsoEllipsePath(26, -18, 46, 26, 38)
          : trackId === 'offroad_downhill'
          ? buildIsoEllipsePath(-134, -38, 38, 24, 42)
          : null,
    };

    return {
      islandPath: islPath,
      roadPath: rPath,
      shadowPath: sPath,
      highlightPath: hPath,
      startPt: projected[0],
      finishPt: config.closed ? projected[0] : projected[projected.length - 1],
      pillars: pList,
      backProps: back,
      frontProps: front,
      terrainDecor: decor,
    };
  }, [config, trackId]);

  // Unique SVG IDs per instance + trackId (zero collisions)
  const ids = {
    sky: `${uid}-sky-${trackId}`,
    island: `${uid}-island-${trackId}`,
    water: `${uid}-water-${trackId}`,
    glow: `${uid}-glow-${trackId}`,
    route: `${uid}-route-${trackId}`,
  };

  return (
    <div className="w-full aspect-[640/428] max-h-[380px] rounded-2xl border border-slate-200/90 overflow-hidden relative shadow-sm bg-sky-50">
      <style>{`
        @keyframes trackDashFlow {
          from { stroke-dashoffset: 36; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes waterRipple {
          0%, 100% { opacity: 0.45; }
          50% { opacity: 0.85; }
        }
        .track-energy-dash {
          animation: trackDashFlow 1.1s linear infinite;
        }
        .track-water-ripple {
          animation: waterRipple 2.4s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .track-energy-dash, .track-water-ripple { animation: none; }
        }
      `}</style>

      <svg
        viewBox="0 0 640 428"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full block"
        role="img"
        aria-label={`แผนที่สนามแข่ง 2.5D ${trackId}`}
      >
        <defs>
          <linearGradient id={ids.sky} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={config.theme.skyTop} />
            <stop offset="52%" stopColor={config.theme.skyMid} />
            <stop offset="100%" stopColor={config.theme.skyBottom} />
          </linearGradient>
          <linearGradient id={ids.island} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={config.theme.islandTopLight} />
            <stop offset="100%" stopColor={config.theme.islandTop} />
          </linearGradient>
          <linearGradient id={ids.water} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <filter id={ids.glow} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* 1. Sky Backdrop, Sun Halo & Drifting Clouds */}
        <rect x="0" y="0" width="640" height="428" fill={`url(#${ids.sky})`} />
        <circle cx="548" cy="64" r="36" fill={config.theme.sunColor} opacity="0.45" />
        <circle cx="548" cy="64" r="20" fill="#ffffff" opacity="0.65" />
        <g opacity="0.72" fill="#ffffff">
          <ellipse cx="96" cy="48" rx="38" ry="12" />
          <ellipse cx="118" cy="42" rx="24" ry="9" />
          <ellipse cx="478" cy="54" rx="34" ry="10" />
          <ellipse cx="500" cy="49" rx="18" ry="7" />
        </g>

        {/* 2. Rounded 2-Layer Extruded 2.5D Island Skirt (Codex v2 pattern) */}
        <path d={islandPath} transform="translate(0, 34)" fill="#0f172a" opacity="0.12" />
        <path d={islandPath} transform="translate(0, 24)" fill={config.theme.cliffDeep} />
        <path d={islandPath} transform="translate(0, 12)" fill={config.theme.cliffMid} />
        <path d={islandPath} transform="translate(0, 5)" fill={config.theme.lipColor} />
        <path
          d={islandPath}
          fill={`url(#${ids.island})`}
          stroke={config.theme.islandRim}
          strokeWidth="2"
        />

        {/* 3. 3D Terrain Features: Terraced Hills / Canyon Mesa & Water Lagoons */}
        {terrainDecor.hillBase && (
          <g>
            <path d={terrainDecor.hillBase} fill={config.theme.lipColor} opacity="0.45" />
            {terrainDecor.hillMid && (
              <path d={terrainDecor.hillMid} fill={config.theme.islandTop} stroke={config.theme.islandRim} strokeOpacity="0.4" strokeWidth="1" />
            )}
            {terrainDecor.hillTop && (
              <path d={terrainDecor.hillTop} fill={config.theme.islandTopLight} stroke={config.theme.islandRim} strokeOpacity="0.6" strokeWidth="1" />
            )}
          </g>
        )}

        {terrainDecor.pondOuter && terrainDecor.pondInner && (
          <g>
            <path d={terrainDecor.pondOuter} fill="#e0f2fe" opacity="0.7" />
            <path d={terrainDecor.pondInner} fill={`url(#${ids.water})`} />
            <path
              d={terrainDecor.pondInner}
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.6"
              strokeDasharray="10 14"
              className="track-water-ripple"
            />
          </g>
        )}

        {/* 4. Back Environment Props */}
        {backProps.map((prop, i) => renderProp(prop, i))}

        {/* 5. Ground Shadow of Road & Elevated Viaduct Pillars */}
        <path
          d={shadowPath}
          fill="none"
          stroke="#0f172a"
          strokeOpacity="0.17"
          strokeWidth="18"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {pillars.map((p, i) => (
          <g key={`pillar-${i}`}>
            <line
              x1={p.top.x}
              y1={p.top.y + 4}
              x2={p.bottom.x}
              y2={p.bottom.y}
              stroke="#475569"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <line
              x1={p.top.x - 1.6}
              y1={p.top.y + 4}
              x2={p.bottom.x - 1.6}
              y2={p.bottom.y}
              stroke="#cbd5e1"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <ellipse cx={p.bottom.x} cy={p.bottom.y} rx="6.5" ry="3" fill="#1e293b" opacity="0.35" />
          </g>
        ))}

        {/* 6. Multi-Layered 2.5D Road Deck + Optional Red-White Apex Kerbs */}
        {config.hasApexKerbs && (
          <>
            <path
              d={roadPath}
              fill="none"
              stroke="#ffffff"
              strokeWidth="24"
              strokeLinecap="butt"
              strokeLinejoin="round"
            />
            <path
              d={roadPath}
              fill="none"
              stroke="#ef4444"
              strokeWidth="24"
              strokeDasharray="7 7"
              strokeLinecap="butt"
              strokeLinejoin="round"
            />
          </>
        )}
        <path
          d={roadPath}
          fill="none"
          stroke={config.theme.roadBorder}
          strokeWidth="20"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          id={ids.route}
          d={roadPath}
          fill="none"
          stroke={config.theme.roadSurface}
          strokeWidth="14"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={roadPath}
          fill="none"
          stroke={config.theme.roadStripe}
          strokeWidth="1.8"
          strokeDasharray="6 8"
          strokeLinecap="round"
          opacity="0.72"
        />

        {/* Highlight Zone (Steep Climb / Regen / Boost) */}
        {highlightPath && config.highlightSegment && (
          <path
            d={highlightPath}
            fill="none"
            stroke={config.highlightSegment.color}
            strokeWidth="5.5"
            strokeLinecap="round"
            opacity="0.7"
            filter={`url(#${ids.glow})`}
          />
        )}

        {/* Animated Energy Flow Dash */}
        <path
          d={roadPath}
          fill="none"
          stroke={config.theme.energyDash}
          strokeWidth="2.8"
          strokeDasharray="8 28"
          strokeLinecap="round"
          className="track-energy-dash"
        />

        {/* 7. Front Environment Props */}
        {frontProps.map((prop, i) => renderProp(prop, i + 50))}

        {/* 8. Animated Glowing Racer Marker (keyed by trackId) */}
        <g key={`racer-${trackId}`} filter={`url(#${ids.glow})`}>
          <circle r="6.8" fill={config.theme.racerGlow} stroke="#ffffff" strokeWidth="2.2">
            <animateMotion dur={config.closed ? '5.5s' : '4.2s'} repeatCount="indefinite" rotate="auto">
              <mpath href={`#${ids.route}`} />
            </animateMotion>
          </circle>
        </g>

        {/* 9. 3D START & FINISH Gantry Arches */}
        {renderGantryArch(
          startPt,
          config.closed ? 'START/FIN' : 'START',
          '#0284c7',
          '#0369a1',
          '#7dd3fc'
        )}
        {!config.closed &&
          renderGantryArch(finishPt, 'FINISH', '#e11d48', '#9f1239', '#fda4af')}

        {/* 10. Crisp Callout Badges */}
        {config.callouts.map((c) => {
          const anchor = projectIso(c.point);
          const bx = Math.max(80, Math.min(560, anchor.x + c.dx));
          const by = Math.max(24, Math.min(392, anchor.y + c.dy));
          const pillW = Math.max(96, c.label.length * 6.4 + 18);

          return (
            <g key={c.id}>
              <line
                x1={anchor.x}
                y1={anchor.y}
                x2={bx}
                y2={by + 9}
                stroke={c.border}
                strokeWidth="1.5"
                strokeDasharray="3 2"
              />
              <circle cx={anchor.x} cy={anchor.y} r="3.5" fill={c.border} />
              <rect
                x={bx - pillW / 2}
                y={by - 10}
                width={pillW}
                height="20"
                rx="10"
                fill={c.bg}
                stroke={c.border}
                strokeWidth="1.3"
              />
              <text
                x={bx}
                y={by + 3.5}
                textAnchor="middle"
                fill={c.text}
                fontSize="9.5"
                fontWeight="800"
              >
                {c.label}
              </text>
            </g>
          );
        })}

        {/* 11. Top-Left 2.5D Map Badge & Bottom-Right Distance Scale */}
        <g transform="translate(14, 14)">
          <rect x="0" y="0" width="96" height="20" rx="10" fill="#0f172a" fillOpacity="0.74" />
          <text x="48" y="13.5" textAnchor="middle" fill="#f8fafc" fontSize="9" fontWeight="800">
            2.5D TRACK MAP
          </text>
        </g>

        <g transform="translate(498, 396)">
          <rect x="0" y="0" width="128" height="20" rx="10" fill="#ffffff" fillOpacity="0.9" stroke="#cbd5e1" strokeWidth="1" />
          <text x="64" y="13.5" textAnchor="middle" fill="#1e293b" fontSize="9" fontWeight="800">
            📏 {config.distanceLabel}
          </text>
        </g>
      </svg>
    </div>
  );
};
