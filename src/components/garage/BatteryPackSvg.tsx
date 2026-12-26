import { useId } from 'react';

export interface BatteryPackSvgProps {
  series: number;
  parallel: number;
  nominalVoltage: number;
  capacityMah: number;
  status: 'match' | 'undervoltage' | 'overvoltage';
}

const PALETTES = {
  match: {
    edge: '#064e3b',
    dark: '#065f46',
    mid: '#059669',
    light: '#34d399',
    shine: '#a7f3d0',
    accent: '#6ee7b7',
    label: 'MATCH',
  },
  undervoltage: {
    edge: '#78350f',
    dark: '#92400e',
    mid: '#d97706',
    light: '#fbbf24',
    shine: '#fef3c7',
    accent: '#fcd34d',
    label: 'UNDERVOLTAGE',
  },
  overvoltage: {
    edge: '#881337',
    dark: '#9f1239',
    mid: '#e11d48',
    light: '#fb7185',
    shine: '#fecdd3',
    accent: '#fda4af',
    label: 'OVERVOLTAGE',
  },
} as const;

const CELL_WIDTH = 116;
const CELL_HEIGHT = 48;
const CELL_GAP = 28;
const ROW_GAP = 26;
const COLUMN_PITCH = CELL_WIDTH + CELL_GAP;
const ROW_PITCH = CELL_HEIGHT + ROW_GAP;

const GROUND = '#60a5fa';
const POSITIVE = '#fb7185';
const COPPER = '#fbbf24';

export function BatteryPackSvg({
  series,
  parallel,
  nominalVoltage,
  capacityMah,
  status,
}: BatteryPackSvgProps) {
  const reactId = useId();
  const uid = `battery-${Array.from(reactId, (char) =>
    char.charCodeAt(0).toString(16),
  ).join('-')}`;

  const id = (name: string) => `${uid}-${name}`;
  const paint = (name: string) => `url(#${id(name)})`;

  const palette = PALETTES[status];
  const isOvervoltage = status === 'overvoltage';

  const isSerpentine = series > 4 && parallel === 1;
  const topCount = isSerpentine ? Math.ceil(series / 2) : series;
  const bottomCount = isSerpentine ? series - topCount : 0;
  const visualCols = isSerpentine ? topCount : series;
  const visualRows = isSerpentine ? 2 : parallel;

  const columns = Array.from({ length: series }, (_, index) => index);
  const rows = Array.from({ length: parallel }, (_, index) => index);

  const packWidth = visualCols * CELL_WIDTH + (visualCols - 1) * CELL_GAP;
  const width = Math.max(376, packWidth + 204);

  const firstCellX = (width - packWidth) / 2;
  const lastCellX = firstCellX + packWidth;

  const leftBusX = firstCellX - 40;
  const rightBusX = lastCellX + 40;

  const terminalY = 78;
  const terminalBottom = terminalY + 15;
  const firstRowY = 141;
  const secondRowY = firstRowY + ROW_PITCH;
  const lastRowY = firstRowY + (visualRows - 1) * ROW_PITCH;
  const bottomRailY = secondRowY + 42;
  const footerY = isSerpentine ? bottomRailY + 26 : lastRowY + CELL_HEIGHT / 2 + 24;
  const height = footerY + 44;

  const voltageText = `${nominalVoltage.toFixed(1)}V`;
  const capacityText = `${capacityMah.toLocaleString('en-US')} mAh`;
  const topologyText = `${series}S × ${parallel}P`;

  const flowClass = id('flow');
  const faultClass = id('fault');
  const flowAnimation = id('current');
  const faultAnimation = id('warning');

  function wire(
    d: string,
    color: string,
    highlight: string,
    thickness = 7,
  ) {
    return (
      <g
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d={d}
          stroke="#020617"
          strokeWidth={thickness + 4}
          opacity={0.88}
        />

        <path
          d={d}
          stroke={color}
          strokeWidth={thickness}
          opacity={0.9}
        />

        <path
          d={d}
          stroke={highlight}
          strokeWidth={thickness * 0.42}
          opacity={0.4}
        />

        {isOvervoltage ? (
          <path
            d={d}
            className={faultClass}
            stroke="#fb7185"
            strokeWidth={thickness + 1}
            opacity={0.65}
          />
        ) : (
          <g className={flowClass} strokeDasharray="6 12">
            <path
              d={d}
              stroke={highlight}
              strokeWidth={5}
              opacity={0.65}
              filter={paint('glow')}
            />
            <path
              d={d}
              stroke="#f8fafc"
              strokeWidth={2.2}
              opacity={0.96}
            />
          </g>
        )}
      </g>
    );
  }

  function junction(x: number, y: number, color: string) {
    return (
      <g transform={`translate(${x} ${y})`}>
        <circle r={7} fill="#020617" />
        <circle
          r={5.5}
          fill="#1e293b"
          stroke={color}
          strokeWidth={2}
        />
        <circle r={2.5} fill={color} />
        <circle cx={-0.8} cy={-0.9} r={0.9} fill="#ffffff" />
      </g>
    );
  }

  function terminal(
    x: number,
    label: string,
    positive: boolean,
  ) {
    const color = positive ? POSITIVE : GROUND;
    const badgeWidth = positive
      ? Math.max(92, label.length * 8.5 + 22)
      : 80;

    return (
      <g transform={`translate(${x} ${terminalY})`}>
        <rect
          x={-badgeWidth / 2}
          y={-15}
          width={badgeWidth}
          height={30}
          rx={15}
          fill={positive ? '#4c1426' : '#152e51'}
          stroke={color}
          strokeWidth={1.3}
        />

        <rect
          x={-badgeWidth / 2 + 2}
          y={-13}
          width={badgeWidth - 4}
          height={26}
          rx={13}
          fill="none"
          stroke={color}
          strokeOpacity={0.14}
        />

        <text
          y={0.5}
          fill={positive ? '#fecdd3' : '#bfdbfe'}
          fontSize={14}
          fontWeight={800}
          textAnchor="middle"
          dominantBaseline="middle"
        >
          {label}
        </text>
      </g>
    );
  }

  function cellAt(
    x: number,
    y: number,
    index: number,
    key: string,
    flipped = false,
    titleSuffix = '',
  ) {
    return (
      <g key={key} transform={`translate(${x} ${y})`}>
        <title>{`Cell #${index} · 3.0V${titleSuffix}`}</title>

        {/* Cell body & polarity caps (mirrored when flowing right-to-left on serpentine Row 2) */}
        <g
          transform={
            flipped ? `translate(${CELL_WIDTH} 0) scale(-1 1)` : undefined
          }
        >
          {/* Contact shadow */}
          <rect
            x={1}
            y={-20}
            width={108}
            height={48}
            rx={9}
            fill="#020617"
            opacity={0.7}
          />

          {/* Positive terminal and insulating collar */}
          <rect
            x={103}
            y={-11}
            width={13}
            height={22}
            rx={3}
            fill={paint('silver')}
            stroke="#475569"
            strokeWidth={1}
          />

          <rect
            x={111}
            y={-10}
            width={3}
            height={20}
            rx={1}
            fill="#f8fafc"
            opacity={0.55}
          />

          <rect
            x={100}
            y={-20}
            width={10}
            height={40}
            rx={4}
            fill={paint('positive-cap')}
            stroke="#881337"
            strokeWidth={1}
          />

          {/* Cylindrical cell sleeve */}
          <rect
            x={4}
            y={-24}
            width={101}
            height={48}
            rx={8}
            fill={paint('body')}
            stroke={palette.edge}
            strokeWidth={1.4}
          />

          <rect
            x={5}
            y={-23}
            width={99}
            height={46}
            rx={7}
            fill="none"
            stroke={palette.shine}
            strokeOpacity={0.35}
            strokeWidth={0.8}
          />

          {/* Rolled negative end cap */}
          <rect
            x={0}
            y={-22}
            width={14}
            height={44}
            rx={5}
            fill={paint('negative-cap')}
            stroke="#020617"
            strokeWidth={1}
          />

          <path
            d="M 3 -17 V 17"
            stroke="#94a3b8"
            strokeOpacity={0.55}
            strokeWidth={1.2}
            strokeLinecap="round"
          />

          <path
            d="M 13 -19 V 19 M 99 -20 V 20"
            stroke="#020617"
            strokeOpacity={0.3}
            strokeWidth={1}
          />

          <path
            d="M 15 -19 V 19 M 101 -19 V 19"
            stroke="#ffffff"
            strokeOpacity={0.32}
            strokeWidth={0.9}
          />

          {/* Specular reflection */}
          <rect
            x={17}
            y={-20}
            width={79}
            height={8}
            rx={4}
            fill={paint('gloss')}
          />

          <path
            d="M 21 -18 H 92"
            stroke="#ffffff"
            strokeWidth={1.2}
            strokeLinecap="round"
            opacity={0.5}
          />

          <path
            d="M 18 19 H 96"
            stroke="#020617"
            strokeOpacity={0.24}
            strokeWidth={2}
            strokeLinecap="round"
          />

          {/* Printed polarity marks */}
          <path
            d="M 3.5 0 H 10.5"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={2}
            strokeLinecap="round"
          />

          <path
            d="M 101 0 H 109 M 105 -4 V 4"
            fill="none"
            stroke="#ffffff"
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </g>

        {/* Upright printed cell identification */}
        <g textAnchor="middle">
          <text
            x={flipped ? CELL_WIDTH - 56 : 56}
            y={2}
            fontSize={18}
            fontWeight={900}
            letterSpacing={0.2}
            fill="#ffffff"
            stroke={palette.edge}
            strokeWidth={2.5}
            strokeOpacity={0.65}
            paintOrder="stroke"
          >
            3.0V
          </text>

          <text
            x={flipped ? CELL_WIDTH - 56 : 56}
            y={15}
            fontSize={10.5}
            fontWeight={800}
            letterSpacing={1}
            fill="#ffffff"
            stroke={palette.edge}
            strokeWidth={1.6}
            strokeOpacity={0.65}
            paintOrder="stroke"
          >
            {`#${index}`}
          </text>
        </g>
      </g>
    );
  }

  function cell(column: number, row: number) {
    const x = firstCellX + column * COLUMN_PITCH;
    const y = firstRowY + row * ROW_PITCH;
    const index = row * series + column + 1;
    return cellAt(x, y, index, `c-${row}-${column}`, false, ` · P${row + 1}, S${column + 1}`);
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-labelledby={`${id('title')} ${id('description')}`}
      focusable="false"
      fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
      style={{
        display: 'block',
        width: '100%',
        height: 'auto',
        aspectRatio: `${width} / ${height}`,
      }}
    >
      <title id={id('title')}>
        {`Battery pack ${topologyText} — ${voltageText}, ${capacityText}`}
      </title>

      <desc id={id('description')}>
        {`${parallel} parallel branches, each containing ${series} series-connected 3.0V cells. ${series * parallel} cells total. Negative ground bus on the left and positive output bus on the right. Voltage status: ${palette.label.toLowerCase()}.`}
      </desc>

      <defs>
        <style>
          {`
            @keyframes ${flowAnimation} {
              from { stroke-dashoffset: 0; }
              to { stroke-dashoffset: -18; }
            }

            @keyframes ${faultAnimation} {
              0%, 100% { opacity: 0.25; }
              50% { opacity: 0.9; }
            }

            @media (prefers-reduced-motion: no-preference) {
              .${flowClass} {
                animation: ${flowAnimation} 0.85s linear infinite;
              }

              .${faultClass} {
                animation: ${faultAnimation} 1.6s ease-in-out infinite;
              }
            }
          `}
        </style>

        <pattern
          id={id('grid-small')}
          width={12}
          height={12}
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 12 0 H 0 V 12"
            fill="none"
            stroke="#64748b"
            strokeOpacity={0.13}
            strokeWidth={0.7}
          />
        </pattern>

        <pattern
          id={id('grid')}
          width={60}
          height={60}
          patternUnits="userSpaceOnUse"
        >
          <rect width={60} height={60} fill={paint('grid-small')} />
          <path
            d="M 60 0 H 0 V 60"
            fill="none"
            stroke="#94a3b8"
            strokeOpacity={0.13}
            strokeWidth={1}
          />
          <path
            d="M 0 3 V 0 H 3 M 57 0 H 60 V 3 M 0 57 V 60 H 3 M 57 60 H 60 V 57"
            fill="none"
            stroke="#94a3b8"
            strokeOpacity={0.24}
            strokeWidth={0.8}
          />
        </pattern>

        <radialGradient id={id('ambient')}>
          <stop offset="0%" stopColor={palette.mid} stopOpacity={0.095} />
          <stop offset="70%" stopColor={palette.mid} stopOpacity={0.025} />
          <stop offset="100%" stopColor="#0f172a" stopOpacity={0} />
        </radialGradient>

        <linearGradient id={id('body')} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.edge} />
          <stop offset="7%" stopColor={palette.mid} />
          <stop offset="18%" stopColor={palette.light} />
          <stop offset="27%" stopColor={palette.mid} />
          <stop offset="49%" stopColor={palette.dark} />
          <stop offset="73%" stopColor={palette.mid} />
          <stop offset="90%" stopColor={palette.dark} />
          <stop offset="100%" stopColor={palette.edge} />
        </linearGradient>

        <linearGradient id={id('gloss')} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={0.58} />
          <stop offset="55%" stopColor="#ffffff" stopOpacity={0.18} />
          <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
        </linearGradient>

        <linearGradient id={id('silver')} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#64748b" />
          <stop offset="19%" stopColor="#f8fafc" />
          <stop offset="42%" stopColor="#cbd5e1" />
          <stop offset="72%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>

        <linearGradient
          id={id('negative-cap')}
          x1="0%"
          y1="0%"
          x2="0%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="18%" stopColor="#64748b" />
          <stop offset="36%" stopColor="#334155" />
          <stop offset="65%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#020617" />
        </linearGradient>

        <linearGradient
          id={id('positive-cap')}
          x1="0%"
          y1="0%"
          x2="0%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#9f1239" />
          <stop offset="20%" stopColor="#fda4af" />
          <stop offset="40%" stopColor="#ef4444" />
          <stop offset="75%" stopColor="#be123c" />
          <stop offset="100%" stopColor="#881337" />
        </linearGradient>

        <filter
          id={id('glow')}
          filterUnits="userSpaceOnUse"
          x={0}
          y={0}
          width={width}
          height={height}
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation={2.5} />
        </filter>
      </defs>

      {/* Blueprint card */}
      <rect
        x={1}
        y={1}
        width={width - 2}
        height={height - 2}
        rx={18}
        fill="#0f172a"
      />

      <rect
        x={1}
        y={1}
        width={width - 2}
        height={height - 2}
        rx={18}
        fill={paint('grid')}
      />

      <rect
        x={1}
        y={1}
        width={width - 2}
        height={height - 2}
        rx={18}
        fill={paint('ambient')}
        stroke="#334155"
        strokeWidth={1.5}
      />

      {/* Topology and voltage status */}
      <g transform="translate(18 15)">
        <rect
          width={108}
          height={28}
          rx={8}
          fill="#17283e"
          stroke="#475569"
        />
        <text
          x={54}
          y={14.5}
          dominantBaseline="middle"
          textAnchor="middle"
          fill="#e0f2fe"
          fontSize={14}
          fontWeight={800}
          letterSpacing={0.5}
        >
          {topologyText}
        </text>
      </g>

      <g transform={`translate(${width - 18} 29)`}>
        <circle
          cx={-(palette.label.length * 7.3 + 13)}
          cy={0}
          r={6}
          fill={palette.accent}
          opacity={0.15}
          className={isOvervoltage ? faultClass : undefined}
        />
        <circle
          cx={-(palette.label.length * 7.3 + 13)}
          cy={0}
          r={3.2}
          fill={palette.accent}
        />
        <text
          textAnchor="end"
          dominantBaseline="middle"
          fill={palette.accent}
          fontSize={11}
          fontWeight={800}
          letterSpacing={0.65}
        >
          {palette.label}
        </text>
      </g>

      <path
        d={`M 18 52 H ${width - 18}`}
        stroke="#475569"
        strokeOpacity={0.55}
        strokeWidth={1}
      />

      {isSerpentine ? (
        /* Serpentine U-Turn Pure Series Layout (5S-8S 1P: max 4 cells/row so cells stay large & readable) */
        <>
          {/* Negative input bus from top-left terminal to Row 1 Cell #1 (−) */}
          {wire(
            `M ${leftBusX} ${terminalBottom} V ${firstRowY} H ${firstCellX + 2}`,
            '#2563eb',
            '#93c5fd',
            9,
          )}

          {/* Row 1 copper series jumpers (#1 → #topCount) */}
          {Array.from({ length: topCount - 1 }, (_, i) => {
            const startX = firstCellX + i * COLUMN_PITCH + CELL_WIDTH;
            const endX = startX + CELL_GAP;
            return (
              <g key={`serp-top-j-${i}`}>
                {wire(`M ${startX - 2} ${firstRowY} H ${endX + 2}`, '#b45309', COPPER, 8)}
              </g>
            );
          })}

          {/* Right-side copper U-turn jumper connecting Row 1 last (+) down to Row 2 first (−) — tucked inside rightBusX so red wire never crosses */}
          {wire(
            `M ${lastCellX - 2} ${firstRowY} H ${rightBusX - 20} Q ${rightBusX - 8} ${firstRowY} ${rightBusX - 8} ${firstRowY + 12} V ${secondRowY - 12} Q ${rightBusX - 8} ${secondRowY} ${rightBusX - 20} ${secondRowY} H ${lastCellX - 2}`,
            '#b45309',
            COPPER,
            8,
          )}

          {/* Row 2 copper series jumpers (right-to-left: #(topCount+1) → #series) */}
          {Array.from({ length: bottomCount - 1 }, (_, i) => {
            const startX = lastCellX - CELL_WIDTH - i * COLUMN_PITCH;
            const endX = startX - CELL_GAP;
            return (
              <g key={`serp-bot-j-${i}`}>
                {wire(`M ${startX + 2} ${secondRowY} H ${endX - 2}`, '#b45309', COPPER, 8)}
              </g>
            );
          })}

          {/* Positive output lead from Row 2 final cell (+) routed cleanly along bottom rail up to (+ V_out) — ZERO wire crossings! */}
          {(() => {
            const finalPlusX = firstCellX + (topCount - bottomCount) * COLUMN_PITCH;
            const dropX = Math.min(leftBusX, finalPlusX - 24);
            return wire(
              `M ${finalPlusX + 2} ${secondRowY} H ${dropX + 12} Q ${dropX} ${secondRowY} ${dropX} ${secondRowY + 12} V ${bottomRailY - 12} Q ${dropX} ${bottomRailY} ${dropX + 12} ${bottomRailY} H ${rightBusX - 2} Q ${rightBusX + 10} ${bottomRailY} ${rightBusX + 10} ${bottomRailY - 12} V ${terminalBottom}`,
              '#e11d48',
              '#fda4af',
              8,
            );
          })()}

          {junction(leftBusX, firstRowY, GROUND)}
          {junction(rightBusX + 10, bottomRailY - 12, POSITIVE)}

          {/* Row 1 cells (left to right: #1..#topCount) */}
          {Array.from({ length: topCount }, (_, i) =>
            cellAt(firstCellX + i * COLUMN_PITCH, firstRowY, i + 1, `serp-top-${i}`, false, ` · Series #${i + 1}`)
          )}

          {/* Row 2 cells (right to left, mirrored: #(topCount+1)..#series) */}
          {Array.from({ length: bottomCount }, (_, i) =>
            cellAt(
              lastCellX - CELL_WIDTH - i * COLUMN_PITCH,
              secondRowY,
              topCount + i + 1,
              `serp-bot-${i}`,
              true,
              ` · Series #${topCount + i + 1}`,
            )
          )}
        </>
      ) : (
        <>
          {/* Conventional discharge current enters the negative bus,
              crosses each series string and exits the positive bus. */}
          {wire(
            `M ${leftBusX} ${terminalBottom} V ${lastRowY}`,
            '#2563eb',
            '#93c5fd',
            9,
          )}

          {wire(
            `M ${rightBusX} ${lastRowY} V ${terminalBottom}`,
            '#e11d48',
            '#fda4af',
            9,
          )}

          {/* Parallel branches and series jumpers */}
          {rows.map((row) => {
            const y = firstRowY + row * ROW_PITCH;

            return (
              <g key={row}>
                <text
                  x={leftBusX - 15}
                  y={y + 0.5}
                  textAnchor="end"
                  dominantBaseline="middle"
                  fill="#94a3b8"
                  fontSize={12}
                  fontWeight={700}
                >
                  {`P${row + 1}`}
                </text>

                {wire(
                  `M ${leftBusX} ${y} H ${firstCellX + 2}`,
                  '#2563eb',
                  '#93c5fd',
                )}

                {columns.slice(0, -1).map((column) => {
                  const startX =
                    firstCellX + column * COLUMN_PITCH + CELL_WIDTH;
                  const endX = startX + CELL_GAP;

                  return (
                    <g key={column}>
                      {wire(
                        `M ${startX - 2} ${y} H ${endX + 2}`,
                        '#b45309',
                        COPPER,
                        8,
                      )}

                      <path
                        d={`M ${startX + 3} ${y - 3} H ${endX - 3}`}
                        stroke="#fde68a"
                        strokeWidth={1}
                        strokeOpacity={0.85}
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}

                {wire(
                  `M ${lastCellX - 2} ${y} H ${rightBusX}`,
                  '#e11d48',
                  '#fda4af',
                )}

                {junction(leftBusX, y, GROUND)}
                {junction(rightBusX, y, POSITIVE)}

                {columns.map((column) => cell(column, row))}
              </g>
            );
          })}
        </>
      )}

      {/* Output terminals */}
      {terminal(leftBusX, '− GND', false)}
      {terminal(rightBusX, `+ ${voltageText}`, true)}

      <text
        x={rightBusX + 12}
        y={terminalBottom + 17}
        fill="#fda4af"
        fontSize={10}
        fontWeight={700}
      >
        V
        <tspan baselineShift="sub" fontSize={8}>
          out
        </tspan>
      </text>

      {/* Pack specifications */}
      <path
        d={`M 18 ${footerY} H ${width - 18}`}
        stroke="#475569"
        strokeOpacity={0.65}
        strokeWidth={1}
      />

      <g
        transform={`translate(20 ${footerY + 22})`}
        dominantBaseline="middle"
      >
        <rect
          x={0}
          y={-6}
          width={20}
          height={12}
          rx={3}
          fill="none"
          stroke={palette.accent}
          strokeWidth={1.4}
        />
        <rect
          x={21}
          y={-2.5}
          width={2.5}
          height={5}
          rx={0.8}
          fill={palette.accent}
        />
        <rect
          x={3}
          y={-3}
          width={14}
          height={6}
          rx={1}
          fill={palette.accent}
          opacity={0.8}
        />

        <text
          x={33}
          y={0.5}
          fill="#cbd5e1"
          fontSize={12}
          fontWeight={700}
        >
          {`${series * parallel} ${series * parallel === 1 ? 'CELL' : 'CELLS'}`}
        </text>
      </g>

      <text
        x={width - 20}
        y={footerY + 22.5}
        textAnchor="end"
        dominantBaseline="middle"
        fill="#f1f5f9"
        fontSize={14}
        fontWeight={800}
      >
        {capacityText}
      </text>
    </svg>
  );
}

export default BatteryPackSvg;