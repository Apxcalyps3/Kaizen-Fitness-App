import React from 'react';
import type { WeightEntry, WeightUnit } from '../types/workout';
import { kgToLbs } from '../utils/nutrition';

interface WeightTrendChartProps {
  entries: WeightEntry[]; // newest-first or unsorted
  unit: WeightUnit;
  isDark: boolean;
}

export const WeightTrendChart: React.FC<WeightTrendChartProps> = ({
  entries,
  unit,
  isDark,
}) => {
  // Take up to 14 most recent entries, ordered oldest -> newest
  const sorted = [...entries]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);

  if (sorted.length < 2) {
    return (
      <div className="bg-slate-50 dark:bg-slate-950/60 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl px-4 py-6 text-center">
        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
          {sorted.length === 0
            ? 'Log your first weigh-in to start tracking your trend.'
            : 'Log at least one more weigh-in on a different date to see your trend line.'}
        </p>
      </div>
    );
  }

  const values = sorted.map((e) => (unit === 'lbs' ? kgToLbs(e.weightKg) : e.weightKg));
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = Math.max(1, rawMax - rawMin);
  const pad = span * 0.2;
  const minVal = rawMin - pad;
  const maxVal = rawMax + pad;

  const width = 320;
  const height = 132;
  const padLeft = 36;
  const padRight = 12;
  const padTop = 14;
  const padBottom = 26;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const points = sorted.map((entry, idx) => {
    const x = padLeft + (idx / (sorted.length - 1)) * innerW;
    const normY = (values[idx] - minVal) / (maxVal - minVal);
    const y = padTop + innerH - normY * innerH;
    return { x, y, val: values[idx], date: entry.date };
  });

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
    padTop + innerH
  ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

  const lineColor = isDark ? '#34d399' : '#065f46';
  const areaFill = isDark ? 'rgba(52, 211, 153, 0.16)' : 'rgba(6, 95, 70, 0.12)';
  const gridColor = isDark ? '#1e293b' : '#e2e8f0';
  const textColor = isDark ? '#94a3b8' : '#64748b';
  const dotStroke = isDark ? '#0f172a' : '#ffffff';

  const shortDate = (dateKey: string) => {
    const [, m, d] = dateKey.split('-');
    return `${Number(m)}/${Number(d)}`;
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label={`Body weight trend chart in ${unit}`}
      >
        {/* Horizontal guide lines */}
        {[0, 0.5, 1].map((t) => {
          const y = padTop + t * innerH;
          const labelVal = maxVal - t * (maxVal - minVal);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={gridColor}
                strokeWidth="1"
                strokeDasharray={t === 1 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 6}
                y={y + 3.5}
                textAnchor="end"
                fontSize="9"
                fill={textColor}
                fontWeight="500"
              >
                {labelVal.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Area & Line */}
        <path d={areaPath} fill={areaFill} />
        <path
          d={linePath}
          fill="none"
          stroke={lineColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Points */}
        {points.map((pt, idx) => (
          <circle
            key={pt.date}
            cx={pt.x}
            cy={pt.y}
            r={idx === points.length - 1 ? 4 : 3}
            fill={lineColor}
            stroke={dotStroke}
            strokeWidth="1.5"
          />
        ))}

        {/* Start & end date labels */}
        <text
          x={points[0].x}
          y={height - 7}
          textAnchor="start"
          fontSize="9"
          fill={textColor}
        >
          {shortDate(points[0].date)}
        </text>
        <text
          x={points[points.length - 1].x}
          y={height - 7}
          textAnchor="end"
          fontSize="9"
          fill={textColor}
        >
          {shortDate(points[points.length - 1].date)}
        </text>
      </svg>
    </div>
  );
};
