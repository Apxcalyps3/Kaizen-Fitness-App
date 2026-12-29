import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Footprints,
  Plus,
} from 'lucide-react';
import type { StepEntry } from '../types/workout';
import { getLocalDateKey } from '../utils/nutrition';
import { buildStepCalendarDays } from '../utils/steps';

interface StepCalendarProps {
  stepEntries: StepEntry[];
  dailyTarget: number;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onSetStepsForDate: (dateKey: string, steps: number) => void;
}

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function formatMonthLabel(year: number, monthIndex0: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'long',
      year: 'numeric',
    }).format(new Date(year, monthIndex0, 1));
  } catch {
    return `${year}-${String(monthIndex0 + 1).padStart(2, '0')}`;
  }
}

function formatCompactSteps(steps: number): string {
  if (steps <= 0) return '—';
  if (steps >= 1000) {
    return `${(steps / 1000).toFixed(steps >= 10000 ? 0 : 1)}k`;
  }
  return String(steps);
}

export const StepCalendar: React.FC<StepCalendarProps> = ({
  stepEntries,
  dailyTarget,
  selectedDate,
  onSelectDate,
  onSetStepsForDate,
}) => {
  const todayKey = useMemo(() => getLocalDateKey(), []);
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    return { year: y || new Date().getFullYear(), month: (m || 1) - 1 };
  });
  const [editingDate, setEditingDate] = useState<string>(selectedDate);
  const [stepDraft, setStepDraft] = useState<string>('');

  const monthCells = useMemo(
    () =>
      buildStepCalendarDays(
        viewMonth.year,
        viewMonth.month,
        stepEntries,
        dailyTarget
      ),
    [viewMonth.year, viewMonth.month, stepEntries, dailyTarget]
  );

  const visibleCells = useMemo(() => {
    if (viewMode === 'month') return monthCells;
    const idx = monthCells.findIndex((c) => c.dateKey === editingDate);
    if (idx === -1) return monthCells.slice(0, 7);
    const weekStart = Math.floor(idx / 7) * 7;
    return monthCells.slice(weekStart, weekStart + 7);
  }, [viewMode, monthCells, editingDate]);

  const monthStats = useMemo(() => {
    const inMonth = monthCells.filter((c) => c.inCurrentMonth);
    const goalDays = inMonth.filter((c) => c.goalMet).length;
    const totalSteps = inMonth.reduce((sum, c) => sum + c.steps, 0);
    return { goalDays, totalSteps };
  }, [monthCells]);

  const activeCell =
    monthCells.find((c) => c.dateKey === editingDate) ??
    ({
      dateKey: editingDate,
      dayOfMonth: Number(editingDate.split('-')[2]) || 1,
      inCurrentMonth: true,
      steps: stepEntries.find((e) => e.date === editingDate)?.steps ?? 0,
      goalMet:
        (stepEntries.find((e) => e.date === editingDate)?.steps ?? 0) >=
        dailyTarget,
      ratio: 0,
    });

  const handleTapDay = (dateKey: string, currentSteps: number) => {
    setEditingDate(dateKey);
    onSelectDate(dateKey);
    setStepDraft(String(currentSteps));
  };

  const handleShiftMonth = (delta: number) => {
    setViewMonth((curr) => {
      const next = new Date(curr.year, curr.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(stepDraft, 10);
    if (Number.isNaN(parsed) || parsed < 0) return;
    onSetStepsForDate(editingDate, parsed);
  };

  return (
    <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl p-4 space-y-3 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-8 w-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center shrink-0">
            <Footprints className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Step Calendar
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {monthStats.goalDays} goal day{monthStats.goalDays === 1 ? '' : 's'} ·{' '}
              {monthStats.totalSteps.toLocaleString()} steps
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-0.5 shrink-0">
          {(['week', 'month'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`px-2 py-1 rounded-md text-[10px] font-bold capitalize ${
                viewMode === m
                  ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Month header */}
      <div className="flex items-center justify-between px-0.5">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => handleShiftMonth(-1)}
          className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-xs font-bold text-slate-900 dark:text-white">
          {formatMonthLabel(viewMonth.year, viewMonth.month)}
        </span>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => handleShiftMonth(1)}
          className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Weekday labels */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_HEADERS.map((d) => (
          <span
            key={d}
            className="text-[10px] font-semibold uppercase text-slate-400 dark:text-slate-500"
          >
            {d}
          </span>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-1">
        {visibleCells.map((cell) => {
          const isSelected = cell.dateKey === editingDate;
          const isToday = cell.dateKey === todayKey;
          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => handleTapDay(cell.dateKey, cell.steps)}
              aria-label={`${cell.dateKey}: ${cell.steps} steps${cell.goalMet ? ' (goal met)' : ''}`}
              className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl border text-center transition-all min-h-[46px] ${
                !cell.inCurrentMonth && viewMode === 'month'
                  ? 'opacity-35 border-transparent bg-transparent'
                  : cell.goalMet
                    ? 'bg-emerald-100/90 dark:bg-emerald-500/20 border-emerald-400/70 dark:border-emerald-400/40 text-emerald-950 dark:text-emerald-200'
                    : cell.steps > 0
                      ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-300/70 dark:border-amber-500/30 text-amber-900 dark:text-amber-200'
                      : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200/70 dark:border-slate-800/80 text-slate-600 dark:text-slate-400'
              } ${isSelected ? 'ring-2 ring-emerald-700 dark:ring-emerald-400' : ''} ${
                isToday ? 'font-extrabold' : ''
              }`}
            >
              <span className="text-[11px] font-bold leading-none tabular-nums">
                {cell.dayOfMonth}
              </span>
              <span className="text-[9px] font-semibold mt-1 leading-none tabular-nums">
                {formatCompactSteps(cell.steps)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Day Editor */}
      <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
            <span>{editingDate}</span>
            {activeCell.goalMet && (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            )}
          </div>
          <span className="text-slate-600 dark:text-slate-300 font-semibold tabular-nums">
            {activeCell.steps.toLocaleString()} / {dailyTarget.toLocaleString()} steps
          </span>
        </div>

        <form onSubmit={handleSaveDraft} className="flex items-center gap-1.5">
          <input
            type="number"
            min={0}
            aria-label="Edit steps for selected day"
            value={stepDraft}
            onChange={(e) => setStepDraft(e.target.value)}
            placeholder={String(activeCell.steps)}
            className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white tabular-nums focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-400"
          />
          <button
            type="button"
            onClick={() => {
              const next = activeCell.steps + 500;
              onSetStepsForDate(editingDate, next);
              setStepDraft(String(next));
            }}
            className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-[11px] font-bold text-slate-700 dark:text-slate-200 shrink-0 inline-flex items-center gap-0.5"
          >
            <Plus className="h-3 w-3" />
            500
          </button>
          <button
            type="button"
            onClick={() => {
              const next = activeCell.steps + 1000;
              onSetStepsForDate(editingDate, next);
              setStepDraft(String(next));
            }}
            className="px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-[11px] font-bold text-slate-700 dark:text-slate-200 shrink-0 inline-flex items-center gap-0.5"
          >
            <Plus className="h-3 w-3" />
            1k
          </button>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-xl bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-[11px] font-bold shrink-0"
          >
            Set
          </button>
        </form>
      </div>
    </div>
  );
};
