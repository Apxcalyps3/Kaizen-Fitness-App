import React, { useId } from 'react';
import type { WeightEntry, WeightUnit } from '../types/workout';
import { kgToLbs } from '../utils/nutrition';

interface WeightTrendChartProps {
  entries: WeightEntry[]; // newest-first or unsorted
  unit: WeightUnit;
  isDark: boolean;
}

/**
 * Builds a smooth SVG cubic Bezier path through ordered points using
 * clamped horizontal tangents so the curve never overshoots data extrema.
 */
function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const dx = (p1.x - p0.x) * 0.42;
    const cp1x = p0.x + dx;
    const cp1y = p0.y;
    const cp2x = p1.x - dx;
    const cp2y = p1.y;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export const WeightTrendChart: React.FC<WeightTrendChartProps> = ({
  entries,
  unit,
  isDark,
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `wt-area-${uid}`;
  const glowId = `wt-glow-${uid}`;

  // Take up to 14 most recent entries, ordered oldest -> newest
  const sorted = [...entries]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);

  if (sorted.length < 2) {
    return (
      <div className="bg-slate-50 dark:bg-[#0D1210] border border-dashed border-slate-200 dark:border-white/[0.08] rounded-2xl px-4 py-6 text-center">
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
  const pad = span * 0.22;
  const minVal = rawMin - pad;
  const maxVal = rawMax + pad;

  const width = 320;
  const height = 138;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 26;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const points = sorted.map((entry, idx) => {
    const x = padLeft + (idx / (sorted.length - 1)) * innerW;
    const normY = (values[idx] - minVal) / (maxVal - minVal);
    const y = padTop + innerH - normY * innerH;
    return { x, y, val: values[idx], date: entry.date };
  });

  const linePath = buildSmoothPath(points);
  const baselineY = padTop + innerH;
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;

  const lineColor = isDark ? '#34d399' : '#065f46';
  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : '#e2e8f0';
  const textColor = isDark ? '#94a3b8' : '#64748b';
  const dotStroke = isDark ? '#0D1210' : '#ffffff';

  const shortDate = (dateKey: string) => {
    const [, m, d] = dateKey.split('-');
    return `${Number(m)}/${Number(d)}`;
  };

  return (
    <div className="bg-slate-50 dark:bg-[#0D1210] border border-slate-200 dark:border-white/[0.07] rounded-2xl p-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label={`Body weight trend chart in ${unit}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={isDark ? '#10b981' : '#065f46'}
              stopOpacity={isDark ? 0.34 : 0.2}
            />
            <stop
              offset="100%"
              stopColor={isDark ? '#10b981' : '#065f46'}
              stopOpacity={0}
            />
          </linearGradient>
          {isDark && (
            <filter id={glowId} x="-25%" y="-40%" width="150%" height="180%">
              <feGaussianBlur stdDeviation="2.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          )}
        </defs>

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

        {/* Smooth Gradient Area & Curved Sparkline */}
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={lineColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={isDark ? `url(#${glowId})` : undefined}
        />

        {/* Points */}
        {points.map((pt, idx) => {
          const isLast = idx === points.length - 1;
          return (
            <g key={pt.date}>
              {isLast && isDark && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={7.5}
                  fill="rgba(52,211,153,0.22)"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isLast ? 4.2 : 2.8}
                fill={lineColor}
                stroke={dotStroke}
                strokeWidth="1.5"
              />
            </g>
          );
        })}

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
