/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 2.5D Isometric Track Map Math & Geometry Definitions (v2 Premium Terrain)
 * Projection: 2:1 dimetric/isometric (cos 30° ≈ 0.866, sin 30° = 0.5)
 * ViewBox: 0 0 640 428, originY = 212
 */

export type TrackMapId = 'flat_sprint' | 'hill_climb' | 'endurance_route' | 'offroad_downhill';

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface TrackCallout {
  id: string;
  point: Point3D;
  dx: number;
  dy: number;
  label: string;
  bg: string;
  border: string;
  text: string;
}

export interface TrackProp {
  kind: 'pine' | 'bush' | 'mountain' | 'canyon_rock' | 'grandstand';
  point: Point3D;
  scale?: number;
}

export interface Track25DConfig {
  id: TrackMapId;
  closed: boolean;
  distanceLabel: string;
  hasApexKerbs?: boolean;
  waypoints: Point3D[];
  /** Indices into waypoints that should render viaduct support pillars when z > 8 */
  pillarIndices: number[];
  /** Optional highlight sub-segment (e.g. steep uphill or KERS regen zone) */
  highlightSegment?: {
    startIdx: number;
    endIdx: number;
    color: string;
  };
  callouts: TrackCallout[];
  props: TrackProp[];
  theme: {
    skyTop: string;
    skyMid: string;
    skyBottom: string;
    sunColor: string;
    islandTopLight: string;
    islandTop: string;
    islandRim: string;
    lipColor: string;
    cliffMid: string;
    cliffDeep: string;
    roadBorder: string;
    roadSurface: string;
    roadStripe: string;
    energyDash: string;
    racerGlow: string;
  };
}

const COS_30 = 0.8660254;
const SIN_30 = 0.5;

/**
 * Projects 3D world coordinates (x, y, z) into 2.5D isometric screen coordinates
 * centered in viewBox="0 0 640 428".
 */
export function projectIso(
  p: Point3D,
  originX = 320,
  originY = 212,
  scale = 1.0,
  elevScale = 1.0
): Point2D {
  return {
    x: originX + (p.x - p.y) * COS_30 * scale,
    y: originY + (p.x + p.y) * SIN_30 * scale - p.z * elevScale,
  };
}

/**
 * Samples a smooth Catmull-Rom spline into an SVG path string (`M ... L ...`).
 */
export function catmullRomToSvgPath(
  points: Point2D[],
  closed = false,
  segments = 14
): string {
  const n = points.length;
  if (n < 2) return '';

  const getPt = (idx: number): Point2D => {
    if (closed) {
      return points[((idx % n) + n) % n];
    }
    return points[Math.max(0, Math.min(n - 1, idx))];
  };

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  const count = closed ? n : n - 1;

  for (let i = 0; i < count; i++) {
    const p0 = getPt(i - 1);
    const p1 = getPt(i);
    const p2 = getPt(i + 1);
    const p3 = getPt(i + 2);

    for (let j = 1; j <= segments; j++) {
      const t = j / segments;
      const t2 = t * t;
      const t3 = t2 * t;

      const b0 = -0.5 * t3 + t2 - 0.5 * t;
      const b1 = 1.5 * t3 - 2.5 * t2 + 1;
      const b2 = -1.5 * t3 + 2 * t2 + 0.5 * t;
      const b3 = 0.5 * t3 - 0.5 * t2;

      const x = b0 * p0.x + b1 * p1.x + b2 * p2.x + b3 * p3.x;
      const y = b0 * p0.y + b1 * p1.y + b2 * p2.y + b3 * p3.y;
      d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
  }

  if (closed) {
    d += ' Z';
  }
  return d;
}

/**
 * Builds a single smooth rounded-corner isometric island silhouette SVG path.
 * Layered cliffs and drop shadows reuse this path with vertical translates (Codex v2 pattern).
 */
export function buildRoundedIslandPath(
  halfW = 205,
  halfD = 128,
  cornerR = 30,
  arcSegments = 6
): string {
  const r = Math.min(cornerR, halfW * 0.4, halfD * 0.4);
  const corners: Array<{ cx: number; cy: number; start: number; end: number }> = [
    { cx: -halfW + r, cy: -halfD + r, start: Math.PI, end: Math.PI * 1.5 },
    { cx: halfW - r, cy: -halfD + r, start: -Math.PI / 2, end: 0 },
    { cx: halfW - r, cy: halfD - r, start: 0, end: Math.PI / 2 },
    { cx: -halfW + r, cy: halfD - r, start: Math.PI / 2, end: Math.PI },
  ];

  const projected: Point2D[] = [];
  for (const c of corners) {
    for (let i = 0; i <= arcSegments; i++) {
      const a = c.start + ((c.end - c.start) * i) / arcSegments;
      const wx = c.cx + r * Math.cos(a);
      const wy = c.cy + r * Math.sin(a);
      projected.push(projectIso({ x: wx, y: wy, z: 0 }));
    }
  }

  return (
    `M ${projected[0].x.toFixed(1)} ${projected[0].y.toFixed(1)} ` +
    projected
      .slice(1)
      .map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ') +
    ' Z'
  );
}

/**
 * Builds a projected closed isometric ellipse/mound polygon path from 3D center & radii.
 */
export function buildIsoEllipsePath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  z = 0,
  steps = 20
): string {
  const pts: Point2D[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (Math.PI * 2 * i) / steps;
    pts.push(projectIso({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry, z }));
  }
  return (
    `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} ` +
    pts
      .slice(1)
      .map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ') +
    ' Z'
  );
}

export const TRACK_25D_CONFIGS: Record<TrackMapId, Track25DConfig> = {
  flat_sprint: {
    id: 'flat_sprint',
    closed: false,
    distanceLabel: '400 m • 0% Slope',
    waypoints: [
      { x: -162, y: 54, z: 4 },
      { x: -102, y: 24, z: 4 },
      { x: -32, y: 2, z: 4 },
      { x: 46, y: -22, z: 4 },
      { x: 114, y: -42, z: 4 },
      { x: 162, y: -56, z: 4 },
    ],
    pillarIndices: [],
    highlightSegment: {
      startIdx: 3,
      endIdx: 5,
      color: '#34d399',
    },
    callouts: [
      {
        id: 'boost',
        point: { x: 88, y: -34, z: 4 },
        dx: -10,
        dy: -34,
        label: '⚡ Boost 100m สุดท้าย',
        bg: '#065f46',
        border: '#34d399',
        text: '#ecfdf5',
      },
    ],
    props: [
      { kind: 'grandstand', point: { x: -45, y: -64, z: 0 }, scale: 1.05 },
      { kind: 'pine', point: { x: -145, y: -38, z: 0 }, scale: 1.0 },
      { kind: 'pine', point: { x: -118, y: -68, z: 0 }, scale: 0.85 },
      { kind: 'bush', point: { x: 12, y: 66, z: 0 }, scale: 1.05 },
      { kind: 'pine', point: { x: 138, y: 12, z: 0 }, scale: 0.92 },
    ],
    theme: {
      skyTop: '#bae6fd',
      skyMid: '#e0f2fe',
      skyBottom: '#f0fdf4',
      sunColor: '#fef08a',
      islandTopLight: '#86efac',
      islandTop: '#22c55e',
      islandRim: '#dcfce7',
      lipColor: '#16a34a',
      cliffMid: '#b45309',
      cliffDeep: '#78350f',
      roadBorder: '#0f172a',
      roadSurface: '#334155',
      roadStripe: '#e2e8f0',
      energyDash: '#34d399',
      racerGlow: '#10b981',
    },
  },

  hill_climb: {
    id: 'hill_climb',
    closed: false,
    distanceLabel: '600 m • +16% / -9%',
    waypoints: [
      { x: -162, y: 64, z: 4 },
      { x: -102, y: 42, z: 16 },
      { x: -34, y: 12, z: 40 },
      { x: 26, y: -15, z: 68 },
      { x: 94, y: -36, z: 54 },
      { x: 160, y: -54, z: 32 },
    ],
    pillarIndices: [2, 3, 4, 5],
    highlightSegment: {
      startIdx: 1,
      endIdx: 3,
      color: '#f59e0b',
    },
    callouts: [
      {
        id: 'climb',
        point: { x: -20, y: 6, z: 46 },
        dx: -48,
        dy: -36,
        label: '⛰️ เนินชัน +16%',
        bg: '#92400e',
        border: '#fbbf24',
        text: '#fef3c7',
      },
      {
        id: 'coast',
        point: { x: 112, y: -42, z: 48 },
        dx: 24,
        dy: -32,
        label: '💨 ปล่อยไหล -9%',
        bg: '#075985',
        border: '#38bdf8',
        text: '#e0f2fe',
      },
    ],
    props: [
      { kind: 'mountain', point: { x: -50, y: -90, z: 0 }, scale: 1.2 },
      { kind: 'mountain', point: { x: 52, y: -96, z: 0 }, scale: 1.0 },
      { kind: 'pine', point: { x: -138, y: -26, z: 0 }, scale: 0.98 },
      { kind: 'pine', point: { x: -64, y: 80, z: 0 }, scale: 0.92 },
      { kind: 'pine', point: { x: 48, y: 58, z: 0 }, scale: 0.98 },
      { kind: 'pine', point: { x: 128, y: 34, z: 0 }, scale: 0.88 },
    ],
    theme: {
      skyTop: '#fde68a',
      skyMid: '#fef3c7',
      skyBottom: '#ecfccb',
      sunColor: '#fef9c3',
      islandTopLight: '#bef264',
      islandTop: '#65a30d',
      islandRim: '#ecfccb',
      lipColor: '#4d7c0f',
      cliffMid: '#64748b',
      cliffDeep: '#334155',
      roadBorder: '#1e293b',
      roadSurface: '#475569',
      roadStripe: '#fde68a',
      energyDash: '#fbbf24',
      racerGlow: '#f59e0b',
    },
  },

  endurance_route: {
    id: 'endurance_route',
    closed: true,
    hasApexKerbs: true,
    distanceLabel: '1,200 m • 3 Laps',
    waypoints: [
      { x: -135, y: 45, z: 4 },
      { x: -40, y: 74, z: 12 },
      { x: 96, y: 56, z: 6 },
      { x: 152, y: -12, z: 16 },
      { x: 84, y: -74, z: 22 },
      { x: -24, y: -62, z: 10 },
      { x: -128, y: -28, z: 6 },
    ],
    pillarIndices: [3, 4],
    highlightSegment: {
      startIdx: 3,
      endIdx: 5,
      color: '#a855f7',
    },
    callouts: [
      {
        id: 'laps',
        point: { x: 6, y: -2, z: 10 },
        dx: 0,
        dy: -10,
        label: '🔁 3 รอบสนาม (GP Circuit)',
        bg: '#581c87',
        border: '#c084fc',
        text: '#f3e8ff',
      },
      {
        id: 'hairpin',
        point: { x: 150, y: -14, z: 18 },
        dx: -20,
        dy: -30,
        label: '↪ โค้งหักศอก',
        bg: '#1e1b4b',
        border: '#818cf8',
        text: '#e0e7ff',
      },
    ],
    props: [
      { kind: 'grandstand', point: { x: -12, y: -96, z: 0 }, scale: 0.95 },
      { kind: 'pine', point: { x: -162, y: -64, z: 0 }, scale: 0.9 },
      { kind: 'pine', point: { x: 146, y: 66, z: 0 }, scale: 0.88 },
      { kind: 'bush', point: { x: -102, y: 88, z: 0 }, scale: 0.9 },
    ],
    theme: {
      skyTop: '#ddd6fe',
      skyMid: '#ede9fe',
      skyBottom: '#f0fdf4',
      sunColor: '#fef08a',
      islandTopLight: '#4ade80',
      islandTop: '#16a34a',
      islandRim: '#bbf7d0',
      lipColor: '#15803d',
      cliffMid: '#92400e',
      cliffDeep: '#451a03',
      roadBorder: '#1e1b4b',
      roadSurface: '#312e81',
      roadStripe: '#e9d5ff',
      energyDash: '#c084fc',
      racerGlow: '#a855f7',
    },
  },

  offroad_downhill: {
    id: 'offroad_downhill',
    closed: false,
    distanceLabel: '800 m • -22% / +8%',
    waypoints: [
      { x: -158, y: -45, z: 68 },
      { x: -92, y: -15, z: 54 },
      { x: -32, y: 28, z: 28 },
      { x: 28, y: -8, z: 34 },
      { x: 92, y: 38, z: 12 },
      { x: 162, y: 52, z: 4 },
    ],
    pillarIndices: [0, 1, 3],
    highlightSegment: {
      startIdx: 1,
      endIdx: 3,
      color: '#10b981',
    },
    callouts: [
      {
        id: 'drop',
        point: { x: -102, y: -20, z: 58 },
        dx: 84,
        dy: -16,
        label: '⬇️ ดิ่งลงเขา -22%',
        bg: '#881337',
        border: '#fb7185',
        text: '#ffe4e6',
      },
      {
        id: 'regen',
        point: { x: 22, y: 12, z: 30 },
        dx: 32,
        dy: -32,
        label: '🔋 KERS Regen ชาร์จไฟ',
        bg: '#064e3b',
        border: '#34d399',
        text: '#d1fae5',
      },
    ],
    props: [
      { kind: 'canyon_rock', point: { x: -115, y: -88, z: 0 }, scale: 1.15 },
      { kind: 'canyon_rock', point: { x: 40, y: -86, z: 0 }, scale: 1.0 },
      { kind: 'canyon_rock', point: { x: 132, y: -44, z: 0 }, scale: 0.88 },
      { kind: 'bush', point: { x: 45, y: 80, z: 0 }, scale: 0.92 },
    ],
    theme: {
      skyTop: '#fed7aa',
      skyMid: '#ffedd5',
      skyBottom: '#fef2f2',
      sunColor: '#fef08a',
      islandTopLight: '#fdba74',
      islandTop: '#ea580c',
      islandRim: '#ffedd5',
      lipColor: '#c2410c',
      cliffMid: '#9a3412',
      cliffDeep: '#431407',
      roadBorder: '#431407',
      roadSurface: '#7c2d12',
      roadStripe: '#fed7aa',
      energyDash: '#34d399',
      racerGlow: '#f43f5e',
    },
  },
};
