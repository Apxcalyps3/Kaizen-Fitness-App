import React, { useMemo } from 'react';
import { TrendingUp } from 'lucide-react';
import type { WeightUnit, WorkoutLog } from '../types/workout';

interface ExerciseProgressChartProps {
  logs: WorkoutLog[];
  exerciseId: string;
  exerciseName: string;
  weightUnit: WeightUnit;
  isDark: boolean;
}

interface DataPoint {
  date: string;
  maxWeight: number;
  est1RM: number;
}

export const ExerciseProgressChart: React.FC<ExerciseProgressChartProps> = ({
  logs,
  exerciseId,
  exerciseName,
  weightUnit,
  isDark,
}) => {
  const points = useMemo<DataPoint[]>(() => {
    const out: DataPoint[] = [];
    const sorted = [...logs].sort((a, b) =>
      a.completedAt.localeCompare(b.completedAt)
    );
    for (const log of sorted) {
      const entry = log.entries.find((e) => e.exerciseId === exerciseId);
      if (!entry) continue;
      let maxW = 0;
      let best1RM = 0;
      for (const s of entry.sets) {
        if (!s.completed) continue;
        const w = s.weight ?? 0;
        const reps = parseInt(String(s.reps), 10) || 1;
        if (w > maxW) maxW = w;
        const e1rm = w > 0 ? w * (1 + Math.min(reps, 15) / 30) : 0;
        if (e1rm > best1RM) best1RM = e1rm;
      }
      if (maxW > 0 || best1RM > 0) {
        out.push({
          date: log.completedAt.slice(5, 10),
          maxWeight: Math.round(maxW * 10) / 10,
          est1RM: Math.round(best1RM * 10) / 10,
        });
      }
    }
    return out.slice(-16);
  }, [logs, exerciseId]);

  if (points.length === 0) {
    return (
      <div className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.06] p-4 text-center text-xs text-slate-500 dark:text-slate-400">
        No weighted sets logged for <strong className="text-slate-700 dark:text-slate-200">{exerciseName}</strong> yet.
      </div>
    );
  }

  const w = 320;
  const h = 140;
  const padX = 28;
  const padY = 18;
  const allVals = points.flatMap((p) => [p.maxWeight, p.est1RM]);
  const minVal = Math.max(0, Math.floor(Math.min(...allVals) * 0.9));
  const maxVal = Math.max(minVal + 5, Math.ceil(Math.max(...allVals) * 1.05));
  const span = maxVal - minVal;

  const xOf = (idx: number) =>
    points.length === 1
      ? w / 2
      : padX + (idx / (points.length - 1)) * (w - padX * 2);
  const yOf = (val: number) =>
    h - padY - ((val - minVal) / span) * (h - padY * 2);

  const weightLine = points
    .map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.maxWeight).toFixed(1)}`)
    .join(' ');
  const e1rmLine = points
    .map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.est1RM).toFixed(1)}`)
    .join(' ');

  const latest = points[points.length - 1];
  const strokeWeight = isDark ? '#5fa07e' : '#065f46';
  const stroke1RM = isDark ? '#8fbca3' : '#65a30d';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px]">
        <span className="inline-flex items-center gap-1 font-bold text-slate-900 dark:text-white truncate">
          <TrendingUp className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
          {exerciseName}
        </span>
        <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
          Max <strong className="text-slate-900 dark:text-white">{latest.maxWeight}</strong> · 1RM <strong className="text-emerald-800 dark:text-emerald-300">{latest.est1RM} {weightUnit}</strong>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-36 rounded-xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200/80 dark:border-white/[0.06]"
        role="img"
        aria-label={`Strength progression chart for ${exerciseName}`}
      >
        <line
          x1={padX}
          y1={padY}
          x2={w - padX}
          y2={padY}
          stroke="currentColor"
          strokeDasharray="3 3"
          className="text-slate-200 dark:text-white/[0.08]"
        />
        <line
          x1={padX}
          y1={h - padY}
          x2={w - padX}
          y2={h - padY}
          stroke="currentColor"
          className="text-slate-200 dark:text-white/[0.1]"
        />
        <text x="4" y={padY + 4} className="fill-slate-400 text-[9px] tabular-nums">
          {maxVal}
        </text>
        <text x="4" y={h - padY + 3} className="fill-slate-400 text-[9px] tabular-nums">
          {minVal}
        </text>
        {points.length >= 2 && (
          <>
            <polyline
              points={e1rmLine}
              fill="none"
              stroke={stroke1RM}
              strokeWidth="2"
              strokeDasharray="4 3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points={weightLine}
              fill="none"
              stroke={strokeWeight}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
        {points.map((p, i) => (
          <g key={`${p.date}-${i}`}>
            <circle cx={xOf(i)} cy={yOf(p.maxWeight)} r="3.5" fill={strokeWeight} />
            <circle cx={xOf(i)} cy={yOf(p.est1RM)} r="2.5" fill={stroke1RM} />
          </g>
        ))}
        <text x={padX} y={h - 4} className="fill-slate-400 text-[9px]">
          {points[0].date}
        </text>
        <text
          x={w - padX}
          y={h - 4}
          textAnchor="end"
          className="fill-slate-400 text-[9px]"
        >
          {latest.date}
        </text>
      </svg>

      <div className="flex items-center justify-center gap-4 text-[10px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 rounded bg-emerald-800 dark:bg-[#5fa07e]" />
          Max Weight ({weightUnit})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 border-t-2 border-dashed border-lime-700 dark:border-[#8fbca3]" />
          Est. 1RM
        </span>
      </div>
    </div>
  );
};
