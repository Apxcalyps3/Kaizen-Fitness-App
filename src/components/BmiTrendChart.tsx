import React, { useId } from 'react';
import type { WeightEntry } from '../types/workout';
import { calculateBmi, getBmiCategory } from '../utils/nutrition';

interface BmiTrendChartProps {
  entries: WeightEntry[];
  fallbackHeightCm: number;
  isDark: boolean;
}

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

export const BmiTrendChart: React.FC<BmiTrendChartProps> = ({
  entries,
  fallbackHeightCm,
  isDark,
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `bmi-area-${uid}`;

  const sorted = [...entries]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((entry) => {
      const h = entry.heightCm && entry.heightCm > 0 ? entry.heightCm : fallbackHeightCm;
      const bmi =
        typeof entry.bmi === 'number' && entry.bmi > 0
          ? entry.bmi
          : h > 0
            ? calculateBmi(entry.weightKg, h)
            : 0;
      return { date: entry.date, bmi };
    })
    .filter((pt) => pt.bmi > 0)
    .slice(-14);

  if (sorted.length < 2) {
    return (
      <div className="bg-slate-50 dark:bg-kaizen-inset border border-dashed border-slate-200 dark:border-white/[0.08] rounded-2xl px-4 py-5 text-center">
        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
          Log at least two weigh-ins with height set to see your BMI trend.
        </p>
      </div>
    );
  }

  const values = sorted.map((e) => e.bmi);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = Math.max(1.2, rawMax - rawMin);
  const pad = span * 0.25;
  const minVal = Math.max(10, rawMin - pad);
  const maxVal = rawMax + pad;

  const width = 320;
  const height = 138;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 26;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const toY = (val: number) => {
    const norm = (val - minVal) / (maxVal - minVal);
    return padTop + innerH - norm * innerH;
  };

  const points = sorted.map((entry, idx) => ({
    x: padLeft + (idx / (sorted.length - 1)) * innerW,
    y: toY(entry.bmi),
    val: entry.bmi,
    date: entry.date,
  }));

  const linePath = buildSmoothPath(points);
  const baselineY = padTop + innerH;
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;

  // Healthy BMI band (18.5 - 24.9) clipped to plot area
  const healthyTopVal = Math.min(maxVal, 24.9);
  const healthyBotVal = Math.max(minVal, 18.5);
  const hasHealthyBand = healthyTopVal > healthyBotVal;
  const bandY = toY(healthyTopVal);
  const bandH = toY(healthyBotVal) - bandY;

  const lineColor = isDark ? '#7da056' : '#4d7c0f';
  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : '#e2e8f0';
  const textColor = isDark ? '#87b899' : '#46795a';
  const dotStroke = 'var(--color-kaizen-inset)';

  const shortDate = (dateKey: string) => {
    const [, m, d] = dateKey.split('-');
    return `${Number(m)}/${Number(d)}`;
  };

  return (
    <div className="bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] rounded-2xl p-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block"
        role="img"
        aria-label="BMI trend chart"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={lineColor}
              stopOpacity={isDark ? 0.24 : 0.2}
            />
            <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
          </linearGradient>
        </defs>

        {/* Subtle healthy BMI band (18.5–24.9) */}
        {hasHealthyBand && (
          <rect
            x={padLeft}
            y={bandY}
            width={innerW}
            height={bandH}
            fill={isDark ? 'rgba(78,148,113,0.10)' : 'rgba(6,95,70,0.08)'}
          />
        )}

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
        />

        {/* Points */}
        {points.map((pt, idx) => {
          const isLast = idx === points.length - 1;
          const cat = getBmiCategory(pt.val);
          return (
            <g key={`${pt.date}-${idx}`}>
              {isLast && isDark && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={7.5}
                  fill="rgba(125,160,86,0.18)"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isLast ? 4.2 : 2.8}
                fill={lineColor}
                stroke={dotStroke}
                strokeWidth="1.5"
              >
                <title>
                  {pt.date}: BMI {pt.val.toFixed(1)} ({cat})
                </title>
              </circle>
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
