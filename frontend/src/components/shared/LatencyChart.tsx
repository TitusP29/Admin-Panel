import React, { useState } from 'react';

interface Series {
  name: string;
  color: string;
  points: { label: string; ms: number }[];
}

interface LatencyChartProps {
  series: Series[];
  height?: number;
}

export const LatencyChart: React.FC<LatencyChartProps> = ({ series, height = 210 }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const labels = series[0]?.points.map((p) => p.label) ?? [];
  const allValues = series.flatMap((s) => s.points.map((p) => p.ms));
  const rawMax = Math.max(...allValues, 300);
  const maxY = Math.ceil(rawMax / 200) * 200;

  const width = 680;
  const padLeft = 46;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const xFor = (i: number) =>
    labels.length <= 1 ? padLeft : padLeft + (i / (labels.length - 1)) * chartW;
  const yFor = (val: number) => padTop + chartH - (val / maxY) * chartH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(t * maxY));

  return (
    <div className="w-full">
      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[440px]"
          role="img"
          aria-label="Website response time latency chart"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {yTicks.map((tick) => {
            const y = yFor(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono tabular-nums"
                >
                  {tick}ms
                </text>
              </g>
            );
          })}

          {labels.map((label, i) => (
            <text
              key={`lbl-${i}-${label}`}
              x={xFor(i)}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
            >
              {label}
            </text>
          ))}

          {series.map((s) => {
            const d = s.points
              .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i)} ${yFor(p.ms)}`)
              .join(' ');
            return (
              <g key={s.name}>
                <path
                  d={d}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {s.points.map((p, i) => (
                  <circle
                    key={`dot-${i}-${p.label}`}
                    cx={xFor(i)}
                    cy={yFor(p.ms)}
                    r={hoverIdx === i ? 4.5 : 2.5}
                    fill={s.color}
                    className="transition-all duration-150"
                  />
                ))}
              </g>
            );
          })}

          {hoverIdx !== null && (
            <line
              x1={xFor(hoverIdx)}
              x2={xFor(hoverIdx)}
              y1={padTop}
              y2={height - padBottom}
              className="stroke-slate-300 dark:stroke-slate-700"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
          )}

          {labels.map((label, i) => {
            const colW = labels.length > 1 ? chartW / (labels.length - 1) : chartW;
            return (
              <rect
                key={`hit-${i}-${label}`}
                x={xFor(i) - colW / 2}
                y={padTop}
                width={colW}
                height={chartH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
              />
            );
          })}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          {series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-4 rounded-xs"
                style={{ backgroundColor: s.color }}
              />
              <span className="text-slate-700 dark:text-slate-300">{s.name}</span>
              {hoverIdx !== null && (
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {s.points[hoverIdx]?.ms === 0 ? 'Offline' : `${s.points[hoverIdx]?.ms} ms`}
                </span>
              )}
            </span>
          ))}
        </div>
        <span className="font-mono text-[11px] tabular-nums">
          {hoverIdx !== null ? `Sample: ${labels[hoverIdx]}` : 'Hover chart to inspect samples'}
        </span>
      </div>
    </div>
  );
};
