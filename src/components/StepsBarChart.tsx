import React from 'react';

interface StepsBarChartProps {
  days: { date: string; steps: number }[];
  target: number;
  isDark: boolean;
  selectedDate?: string;
}

const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const StepsBarChart: React.FC<StepsBarChartProps> = ({
  days,
  target,
  isDark,
  selectedDate,
}) => {
  const width = 320;
  const height = 120;
  const padLeft = 6;
  const padRight = 6;
  const padTop = 14;
  const padBottom = 22;

  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const safeTarget = Math.max(500, target);
  const maxSteps = days.reduce((m, d) => Math.max(m, d.steps), 0);
  const yMax = Math.max(safeTarget * 1.15, maxSteps, 1000);

  const count = Math.max(1, days.length);
  const slotWidth = plotWidth / count;
  const barWidth = Math.max(6, Math.min(14, slotWidth * 0.62));

  const goalY = padTop + plotHeight * (1 - safeTarget / yMax);

  const goalMetColor = isDark ? '#10b981' : '#065f46';
  const belowGoalColor = isDark ? '#047857' : '#6ee7b7';
  const emptyColor = isDark ? '#334155' : '#e2e8f0';
  const goalLineColor = isDark ? '#34d399' : '#065f46';
  const labelColor = isDark ? '#94a3b8' : '#64748b';
  const selectedLabelColor = isDark ? '#f8fafc' : '#0f172a';
  const baselineColor = isDark ? '#334155' : '#cbd5e1';

  const daysHitGoal = days.filter((d) => d.steps >= safeTarget).length;

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-label={`14-day step history bar chart, goal ${safeTarget.toLocaleString()} steps, ${daysHitGoal} of ${days.length} days reached goal`}
        className="block w-full h-auto"
      >
        {/* Baseline */}
        <line
          x1={padLeft}
          y1={padTop + plotHeight}
          x2={width - padRight}
          y2={padTop + plotHeight}
          stroke={baselineColor}
          strokeWidth={1}
        />

        {/* Bars */}
        {days.map((day, idx) => {
          const cx = padLeft + slotWidth * idx + slotWidth / 2;
          const x = cx - barWidth / 2;
          const hasSteps = day.steps > 0;
          const ratio = Math.min(1, Math.max(0, day.steps / yMax));
          const barHeight = hasSteps ? Math.max(3, ratio * plotHeight) : 2;
          const y = padTop + plotHeight - barHeight;
          const fill = !hasSteps
            ? emptyColor
            : day.steps >= safeTarget
              ? goalMetColor
              : belowGoalColor;

          const parsed = new Date(`${day.date}T00:00:00`);
          const letter = Number.isNaN(parsed.getTime())
            ? ''
            : WEEKDAY_LETTERS[parsed.getDay()];
          const isSelected = selectedDate === day.date;

          return (
            <g key={day.date}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={3}
                fill={fill}
              >
                <title>
                  {day.date}: {day.steps.toLocaleString()} steps
                </title>
              </rect>
              {isSelected && (
                <circle
                  cx={cx}
                  cy={padTop + plotHeight + 17}
                  r={1.6}
                  fill={goalMetColor}
                />
              )}
              <text
                x={cx}
                y={padTop + plotHeight + 12}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight={isSelected ? '700' : '500'}
                fill={isSelected ? selectedLabelColor : labelColor}
              >
                {letter}
              </text>
            </g>
          );
        })}

        {/* Dashed goal line */}
        <line
          x1={padLeft}
          y1={goalY}
          x2={width - padRight}
          y2={goalY}
          stroke={goalLineColor}
          strokeWidth={1.1}
          strokeDasharray="4 3"
          opacity={0.85}
        />
        <text
          x={padLeft + 1}
          y={Math.max(8, goalY - 3)}
          textAnchor="start"
          fontSize="7.5"
          fontWeight="600"
          fill={goalLineColor}
          stroke={isDark ? '#121716' : '#ffffff'}
          strokeWidth={2.5}
          paintOrder="stroke"
        >
          Goal
        </text>
      </svg>
    </div>
  );
};
