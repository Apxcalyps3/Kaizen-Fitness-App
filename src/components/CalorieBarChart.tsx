import React from 'react';

interface CalorieBarChartProps {
  days: { date: string; calories: number }[];
  target: number;
  isDark: boolean;
  selectedDate?: string;
  onSelectDate?: (date: string) => void;
}

const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const CalorieBarChart: React.FC<CalorieBarChartProps> = ({
  days,
  target,
  isDark,
  selectedDate,
  onSelectDate,
}) => {
  const width = 320;
  const height = 124;
  const padLeft = 6;
  const padRight = 6;
  const padTop = 16;
  const padBottom = 24;

  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const safeTarget = Math.max(500, target);
  const maxCalories = days.reduce((m, d) => Math.max(m, d.calories), 0);
  const yMax = Math.max(safeTarget * 1.15, maxCalories * 1.08, 1000);

  const count = Math.max(1, days.length);
  const slotWidth = plotWidth / count;
  const barWidth = Math.max(6, Math.min(14, slotWidth * 0.62));

  const targetY = padTop + plotHeight * (1 - safeTarget / yMax);

  const withinTargetColor = isDark ? '#4e9471' : '#065f46';
  const overTargetColor = isDark ? '#7da056' : '#4d7c0f';
  const emptyColor = isDark ? '#1f452e' : '#cce2d4';
  const targetLineColor = isDark ? '#6ca687' : '#065f46';
  const labelColor = isDark ? '#87b899' : '#46795a';
  const selectedLabelColor = isDark ? '#edf9f1' : '#0c2115';
  const baselineColor = isDark ? '#1f452e' : '#a8cdb5';

  const loggedDays = days.filter((d) => d.calories > 0);
  const withinCount = loggedDays.filter((d) => d.calories <= safeTarget).length;

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-label={`14-day calorie intake bar chart, target ${safeTarget.toLocaleString()} kcal, ${withinCount} of ${loggedDays.length} logged days within target`}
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
          const hasCalories = day.calories > 0;
          const ratio = Math.min(1, Math.max(0, day.calories / yMax));
          const barHeight = hasCalories ? Math.max(4, ratio * plotHeight) : 2.5;
          const y = padTop + plotHeight - barHeight;
          const fill = !hasCalories
            ? emptyColor
            : day.calories <= safeTarget
              ? withinTargetColor
              : overTargetColor;

          const parsed = new Date(`${day.date}T00:00:00`);
          const letter = Number.isNaN(parsed.getTime())
            ? ''
            : WEEKDAY_LETTERS[parsed.getDay()];
          const isSelected = selectedDate === day.date;

          return (
            <g
              key={day.date}
              onClick={onSelectDate ? () => onSelectDate(day.date) : undefined}
              className={onSelectDate ? 'cursor-pointer' : undefined}
            >
              {/* Generous invisible hit area for touch selection */}
              <rect
                x={padLeft + slotWidth * idx}
                y={padTop - 4}
                width={slotWidth}
                height={plotHeight + padBottom + 2}
                fill="transparent"
              >
                <title>
                  {day.date}: {day.calories.toLocaleString()} kcal
                </title>
              </rect>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={3}
                fill={fill}
              />
              {isSelected && (
                <circle
                  cx={cx}
                  cy={padTop + plotHeight + 18}
                  r={1.8}
                  fill={
                    hasCalories && day.calories > safeTarget
                      ? overTargetColor
                      : withinTargetColor
                  }
                />
              )}
              <text
                x={cx}
                y={padTop + plotHeight + 12.5}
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

        {/* Dashed target line */}
        <line
          x1={padLeft}
          y1={targetY}
          x2={width - padRight}
          y2={targetY}
          stroke={targetLineColor}
          strokeWidth={1.1}
          strokeDasharray="4 3"
          opacity={0.85}
          pointerEvents="none"
        />
        <text
          x={padLeft + 1}
          y={Math.max(9, targetY - 3)}
          textAnchor="start"
          fontSize="7.5"
          fontWeight="600"
          fill={targetLineColor}
          stroke="var(--color-kaizen-surface)"
          strokeWidth={2.5}
          paintOrder="stroke"
          pointerEvents="none"
        >
          Target
        </text>
      </svg>
    </div>
  );
};
