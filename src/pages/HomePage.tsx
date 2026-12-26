import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Dumbbell,
  Flame,
  Footprints,
  Play,
  Scale,
  Utensils,
} from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import { DAYS_OF_WEEK } from '../types/workout';
import {
  buildActivityCalendarIndex,
  getMonthGridCells,
  getWeekDateKeys,
  parseDateKey,
} from '../utils/activityCalendar';
import { formatDuration } from '../utils/feedback';
import {
  formatDisplayDate,
  formatWeight,
  getLocalDateKey,
  shiftDateKey,
} from '../utils/nutrition';

interface HomePageProps {
  onStartWorkout: (planId: string) => void;
  onOpenPlans: () => void;
  onOpenHistory: (logId?: string) => void;
  onOpenBody: (dateKey?: string) => void;
}

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function formatFullHeaderDate(dateKey: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    }).format(parseDateKey(dateKey));
  } catch {
    return dateKey;
  }
}

function formatAccessibleDate(dateKey: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(parseDateKey(dateKey));
  } catch {
    return dateKey;
  }
}

function formatMonthYear(year: number, monthIndex0: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'long',
      year: 'numeric',
    }).format(new Date(year, monthIndex0, 1));
  } catch {
    return `${year}-${String(monthIndex0 + 1).padStart(2, '0')}`;
  }
}

function formatShortSubtitleDate(dateKey: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    }).format(parseDateKey(dateKey));
  } catch {
    return dateKey;
  }
}

export const HomePage: React.FC<HomePageProps> = ({
  onStartWorkout,
  onOpenPlans,
  onOpenHistory,
  onOpenBody,
}) => {
  const {
    plans,
    logs,
    stepEntries,
    calorieLogs,
    weightEntries,
    bodyProfile,
    settings,
  } = useFitnessStore();

  const todayKey = useMemo(() => getLocalDateKey(), []);
  const greeting = useMemo(() => getGreeting(new Date().getHours()), []);

  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [calendarView, setCalendarView] = useState<'week' | 'month'>('week');
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(() => {
    const dt = parseDateKey(todayKey);
    return { year: dt.getFullYear(), month: dt.getMonth() };
  });

  const calendarIndex = useMemo(
    () =>
      buildActivityCalendarIndex({
        plans,
        logs,
        stepEntries,
        calorieLogs,
        weightEntries,
        bodyProfile,
      }),
    [plans, logs, stepEntries, calorieLogs, weightEntries, bodyProfile]
  );

  const stats = useMemo(
    () => calendarIndex.getConsistencyStats(todayKey),
    [calendarIndex, todayKey]
  );

  const selectedSummary = useMemo(
    () => calendarIndex.getDaySummary(selectedDate),
    [calendarIndex, selectedDate]
  );

  const weekCells = useMemo(() => {
    return getWeekDateKeys(selectedDate).map((dateKey) => {
      const dt = parseDateKey(dateKey);
      return {
        dateKey,
        dayOfMonth: dt.getDate(),
        inCurrentMonth: true,
      };
    });
  }, [selectedDate]);

  const monthCells = useMemo(
    () => getMonthGridCells(viewMonth.year, viewMonth.month),
    [viewMonth.year, viewMonth.month]
  );

  const activeCells = calendarView === 'week' ? weekCells : monthCells;

  const selectedDateObj = parseDateKey(selectedDate);
  const todayDateObj = parseDateKey(todayKey);
  const isViewingTodayMonth =
    viewMonth.year === todayDateObj.getFullYear() &&
    viewMonth.month === todayDateObj.getMonth();
  const showTodayButton =
    selectedDate !== todayKey || (calendarView === 'month' && !isViewingTodayMonth);

  const headingMonthYear =
    calendarView === 'week'
      ? formatMonthYear(selectedDateObj.getFullYear(), selectedDateObj.getMonth())
      : formatMonthYear(viewMonth.year, viewMonth.month);

  const syncMonthToDate = (dateKey: string) => {
    const dt = parseDateKey(dateKey);
    setViewMonth({ year: dt.getFullYear(), month: dt.getMonth() });
  };

  const handleSelectDate = (dateKey: string) => {
    setSelectedDate(dateKey);
    syncMonthToDate(dateKey);
  };

  const handlePrev = () => {
    if (calendarView === 'week') {
      const nextDate = shiftDateKey(selectedDate, -7);
      handleSelectDate(nextDate);
    } else {
      setViewMonth((curr) =>
        curr.month === 0
          ? { year: curr.year - 1, month: 11 }
          : { year: curr.year, month: curr.month - 1 }
      );
    }
  };

  const handleNext = () => {
    if (calendarView === 'week') {
      const nextDate = shiftDateKey(selectedDate, 7);
      handleSelectDate(nextDate);
    } else {
      setViewMonth((curr) =>
        curr.month === 11
          ? { year: curr.year + 1, month: 0 }
          : { year: curr.year, month: curr.month + 1 }
      );
    }
  };

  const handleJumpToday = () => {
    setSelectedDate(todayKey);
    setViewMonth({ year: todayDateObj.getFullYear(), month: todayDateObj.getMonth() });
  };

  const handleToggleCalendarView = () => {
    setCalendarView((curr) => {
      const next = curr === 'week' ? 'month' : 'week';
      if (next === 'month') {
        syncMonthToDate(selectedDate);
      }
      return next;
    });
  };

  const stepPct =
    selectedSummary.stepTarget > 0
      ? Math.min(100, (selectedSummary.steps / selectedSummary.stepTarget) * 100)
      : 0;
  const caloriePct =
    selectedSummary.calorieTarget > 0
      ? Math.min(100, (selectedSummary.calories / selectedSummary.calorieTarget) * 100)
      : 0;

  const selectedDayTitle = formatDisplayDate(selectedDate);
  const selectedDayFull = formatShortSubtitleDate(selectedDate);
  const weightToShow = selectedSummary.weightEntry ?? calendarIndex.latestWeightEntry;
  const isCheckInOnSelectedDay = Boolean(selectedSummary.weightEntry);

  return (
    <div className="space-y-4">
      {/* Greeting & Consistency Strip */}
      <div className="space-y-3">
        <div>
          <p className="text-xs font-medium text-emerald-800 dark:text-emerald-400">
            {formatFullHeaderDate(todayKey)}
          </p>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {greeting}
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div
            className={`rounded-2xl border px-2.5 py-2.5 flex items-center gap-2 transition-colors ${
              stats.currentStreak > 0
                ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/35'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
            }`}
          >
            <Flame
              className={`h-4 w-4 shrink-0 ${
                stats.currentStreak > 0
                  ? 'text-emerald-800 dark:text-emerald-400'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate">
                {stats.currentStreak}d
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight truncate">
                streak
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-2.5 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-800 dark:text-emerald-400" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate">
                {stats.workoutsThisWeek}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight truncate">
                this week
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-2.5 flex items-center gap-2">
            <CalendarDays className="h-4 w-4 shrink-0 text-emerald-800 dark:text-emerald-400" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate">
                {stats.workoutsThisMonth}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight truncate">
                this mo
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Week / Month Calendar Card */}
      <section
        aria-label="Activity calendar"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-3 shadow-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {headingMonthYear}
            </h3>
            <button
              type="button"
              onClick={handlePrev}
              aria-label={calendarView === 'week' ? 'Previous week' : 'Previous month'}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white shrink-0 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label={calendarView === 'week' ? 'Next week' : 'Next month'}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white shrink-0 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {showTodayButton && (
              <button
                type="button"
                onClick={handleJumpToday}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition-colors"
              >
                Today
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleCalendarView}
              aria-expanded={calendarView === 'month'}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              {calendarView === 'week' ? (
                <>
                  Month
                  <ChevronDown className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Week
                  <ChevronUp className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1">
          {DAYS_OF_WEEK.map((day) => (
            <div
              key={day}
              className="text-center text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500"
            >
              {day.slice(0, 3)}
            </div>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-1">
          {activeCells.map((cell) => {
            const summary = calendarIndex.getDaySummary(cell.dateKey);
            const isSelected = cell.dateKey === selectedDate;
            const isToday = cell.dateKey === todayKey;
            const hasPendingScheduled = summary.pendingScheduledPlans.length > 0;
            const hasSecondaryMetric = summary.stepsGoalMet || summary.foodEntryCount > 0;

            return (
              <button
                key={cell.dateKey}
                type="button"
                aria-label={formatAccessibleDate(cell.dateKey)}
                aria-pressed={isSelected}
                onClick={() => handleSelectDate(cell.dateKey)}
                className={`flex flex-col items-center justify-center rounded-xl transition-colors ${
                  calendarView === 'week' ? 'min-h-[46px] py-1.5' : 'min-h-[42px] py-1'
                } ${
                  isSelected
                    ? 'bg-emerald-800 dark:bg-emerald-600 text-white font-bold shadow-xs border border-emerald-800 dark:border-emerald-500'
                    : isToday
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-400 dark:border-emerald-500/60 text-emerald-900 dark:text-emerald-200 font-bold hover:bg-emerald-100 dark:hover:bg-emerald-500/25'
                      : cell.inCurrentMonth
                        ? 'text-slate-800 dark:text-slate-200 border border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
                        : 'text-slate-400 dark:text-slate-600 border border-transparent hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                }`}
              >
                <span className="text-xs leading-none tabular-nums">
                  {cell.dayOfMonth}
                </span>
                <span className="h-2.5 mt-1.5 flex items-center justify-center gap-0.5">
                  {summary.hasWorkout && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                        isSelected
                          ? 'bg-white'
                          : 'bg-emerald-700 dark:bg-emerald-400'
                      }`}
                    />
                  )}
                  {hasPendingScheduled && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 border ${
                        isSelected
                          ? 'border-emerald-100'
                          : 'border-emerald-700 dark:border-emerald-400'
                      }`}
                    />
                  )}
                  {hasSecondaryMetric && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                        isSelected
                          ? 'bg-amber-200'
                          : 'bg-amber-500 dark:bg-amber-400'
                      }`}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[10px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full shrink-0 bg-emerald-700 dark:bg-emerald-400" />
            Workout
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full shrink-0 border border-emerald-700 dark:border-emerald-400" />
            Scheduled
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full shrink-0 bg-amber-500 dark:bg-amber-400" />
            Steps / Food
          </span>
        </div>
      </section>

      {/* Selected Day Activity Card */}
      <section
        aria-label="Selected day activity"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
              {selectedDayTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {selectedDayFull}
            </p>
          </div>
          {selectedSummary.hasWorkout && (
            <span className="inline-flex items-center justify-center text-[11px] font-semibold leading-none px-2.5 py-1.5 rounded-full whitespace-nowrap bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-300 shrink-0">
              {selectedSummary.completedWorkouts.length} done
            </span>
          )}
        </div>

        {/* Workouts Section */}
        <div className="space-y-2.5">
          <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Workouts
          </h4>

          {selectedSummary.completedWorkouts.map((log) => {
            const completedSets = log.entries.reduce(
              (sum, entry) => sum + entry.sets.filter((s) => s.completed).length,
              0
            );
            const totalSets = log.entries.reduce((sum, entry) => sum + entry.sets.length, 0);

            return (
              <div
                key={log.id}
                className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 p-3 space-y-2"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckCircle2 className="h-4.5 w-4.5 text-emerald-800 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {log.planName}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 pl-7">
                  <div className="flex items-center gap-2.5 text-[11px] text-slate-600 dark:text-slate-300 flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDuration(log.durationSeconds)}
                    </span>
                    <span>
                      {completedSets}/{totalSets} sets
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenHistory(log.id)}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-500/35 text-[11px] font-semibold text-emerald-900 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 min-h-[34px] transition-colors whitespace-nowrap"
                  >
                    View in History
                  </button>
                </div>
              </div>
            );
          })}

          {selectedSummary.pendingScheduledPlans.map((plan) => {
            const totalSets = plan.exercises.reduce((sum, pe) => sum + pe.sets, 0);
            return (
              <div
                key={plan.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <span className="inline-block text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300">
                    Scheduled
                  </span>
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {plan.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {plan.exercises.length} exercise{plan.exercises.length === 1 ? '' : 's'} · {totalSets} sets
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onStartWorkout(plan.id)}
                  disabled={plan.exercises.length === 0}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 text-white text-xs font-bold min-h-[40px] transition-colors"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Start
                </button>
              </div>
            );
          })}

          {selectedSummary.completedWorkouts.length === 0 &&
            selectedSummary.pendingScheduledPlans.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center shrink-0">
                    <Dumbbell className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Rest Day
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      No workouts scheduled for {selectedSummary.weekday}.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenPlans}
                  className="shrink-0 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 min-h-[38px] transition-colors"
                >
                  Browse Plans
                </button>
              </div>
            )}
        </div>

        {/* Daily Metrics Grid */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Daily Metrics
          </h4>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Steps */}
            <button
              type="button"
              onClick={() => onOpenBody(selectedDate)}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-emerald-600/40 dark:hover:border-emerald-500/40 p-3 space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <Footprints className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-400 shrink-0" />
                  Steps
                </span>
                {selectedSummary.stepsGoalMet && (
                  <span className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0" />
                )}
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  {selectedSummary.steps.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  / {selectedSummary.stepTarget.toLocaleString()} goal
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-800 dark:bg-emerald-500 transition-all"
                  style={{ width: `${stepPct}%` }}
                />
              </div>
            </button>

            {/* Nutrition */}
            <button
              type="button"
              onClick={() => onOpenBody(selectedDate)}
              className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-emerald-600/40 dark:hover:border-emerald-500/40 p-3 space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <Utensils className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-400 shrink-0" />
                  Nutrition
                </span>
                {selectedSummary.foodEntryCount > 0 && (
                  <span className="h-2 w-2 rounded-full bg-amber-500 dark:bg-amber-400 shrink-0" />
                )}
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  {selectedSummary.calories.toLocaleString()}{' '}
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    / {selectedSummary.calorieTarget.toLocaleString()} kcal
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {selectedSummary.protein}g / {selectedSummary.proteinTarget}g P
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-800 dark:bg-emerald-500 transition-all"
                  style={{ width: `${caloriePct}%` }}
                />
              </div>
            </button>
          </div>

          {/* Weight */}
          <button
            type="button"
            onClick={() => onOpenBody(selectedDate)}
            className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-emerald-600/40 dark:hover:border-emerald-500/40 p-3 flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0">
                <Scale className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Weight
                  </span>
                  {isCheckInOnSelectedDay && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300">
                      Check-in
                    </span>
                  )}
                </div>
                {weightToShow ? (
                  <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatWeight(weightToShow.weightKg, settings.weightUnit)}
                    {!isCheckInOnSelectedDay && (
                      <span className="ml-1.5 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        Latest · {formatDisplayDate(weightToShow.date)}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    No check-in yet · Tap to log
                  </div>
                )}
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400 dark:text-slate-500 shrink-0" />
          </button>
        </div>
      </section>
    </div>
  );
};
