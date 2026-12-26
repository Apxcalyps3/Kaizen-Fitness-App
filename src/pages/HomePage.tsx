import React, { useMemo, useState } from 'react';
import {
  Check,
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
  Timer,
  Trophy,
} from 'lucide-react';
import { buildProgramDayPlan, getProgramProgress } from '../data/programs';
import { useFitnessStore } from '../store/useFitnessStore';
import { DAYS_OF_WEEK, type WorkoutPlan, type WorkoutProgram } from '../types/workout';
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
  onStartProgramDay?: (
    program: WorkoutProgram,
    dayNumber: number,
    dayPlan: WorkoutPlan
  ) => void;
  onOpenPlans: () => void;
  onOpenPrograms?: (programId?: string) => void;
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

function estimateMinutes(totalSets: number): number {
  return Math.max(15, Math.round((totalSets * 2.5) / 5) * 5);
}

export const HomePage: React.FC<HomePageProps> = ({
  onStartWorkout,
  onStartProgramDay,
  onOpenPlans,
  onOpenPrograms,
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
    activeProgram,
    getProgramById,
  } = useFitnessStore();

  const isDark = settings.theme === 'dark';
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

  const enrolledProgram = activeProgram
    ? getProgramById(activeProgram.programId)
    : undefined;
  const enrolledProgress =
    enrolledProgram && activeProgram
      ? getProgramProgress(enrolledProgram, activeProgram)
      : null;
  const enrolledNextDay =
    enrolledProgram && enrolledProgress
      ? enrolledProgram.schedule.find(
          (d) => d.dayNumber === enrolledProgress.nextDayNumber
        )
      : undefined;
  const enrolledNextPlan =
    enrolledProgram && enrolledProgress && !enrolledProgress.isCompleted
      ? buildProgramDayPlan(enrolledProgram, enrolledProgress.nextDayNumber)
      : null;

  // Weekly progress target derived from active program or scheduled plan weekdays
  const weeklyTarget = useMemo(() => {
    if (enrolledProgram && enrolledProgram.daysPerWeek > 0) {
      return enrolledProgram.daysPerWeek;
    }
    const scheduledDays = new Set<string>();
    for (const plan of plans) {
      for (const d of plan.scheduledDays) {
        scheduledDays.add(d);
      }
    }
    return scheduledDays.size > 0 ? Math.min(7, scheduledDays.size) : 4;
  }, [enrolledProgram, plans]);

  const weeklyRatio = Math.min(1, stats.workoutsThisWeek / Math.max(1, weeklyTarget));
  const weeklyPct = Math.round(weeklyRatio * 100);
  const ringRadius = 31;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - weeklyRatio);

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
      handleSelectDate(shiftDateKey(selectedDate, -7));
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
      handleSelectDate(shiftDateKey(selectedDate, 7));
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

  const showActiveProgramHero =
    selectedDate === todayKey &&
    enrolledProgram &&
    enrolledProgress &&
    enrolledNextPlan &&
    enrolledNextDay &&
    !enrolledProgress.isCompleted;

  return (
    <div className="space-y-4">
      {/* Greeting */}
      <div className="px-0.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
          {formatFullHeaderDate(todayKey)}
        </p>
        <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5">
          {greeting}
        </h2>
      </div>

      {/* Weekly Progress Hero Card */}
      <section
        aria-label="Weekly progress"
        className="rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-emerald-50/40 dark:from-[#12261F] dark:via-[#121716] dark:to-[#0D1412] border border-emerald-200/80 dark:border-emerald-500/25 p-4 flex items-center justify-between gap-4 shadow-sm"
      >
        <div className="min-w-0 space-y-2">
          <div>
            <div className="text-[11px] font-semibold text-emerald-900/75 dark:text-emerald-300/80">
              This Week&apos;s Progress
            </div>
            <div className="text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight mt-0.5">
              {weeklyPct}%
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {stats.workoutsThisWeek} of {weeklyTarget} sessions · {stats.workoutsThisMonth} this mo
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
              stats.currentStreak > 0
                ? 'bg-emerald-100/90 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-400/35 text-emerald-900 dark:text-emerald-300'
                : 'bg-slate-100 dark:bg-white/[0.05] border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            {stats.currentStreak}d streak
          </span>
        </div>

        <div className="relative h-20 w-20 shrink-0 flex items-center justify-center">
          <svg
            viewBox="0 0 80 80"
            className="h-full w-full -rotate-90"
            aria-hidden="true"
          >
            {isDark && (
              <defs>
                <filter id="kaizen-ring-glow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
            )}
            <circle
              cx="40"
              cy="40"
              r={ringRadius}
              fill="none"
              stroke={isDark ? 'rgba(255,255,255,0.08)' : '#d1fae5'}
              strokeWidth="7"
            />
            <circle
              cx="40"
              cy="40"
              r={ringRadius}
              fill="none"
              stroke={isDark ? '#10b981' : '#065f46'}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              filter={isDark ? 'url(#kaizen-ring-glow)' : undefined}
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {weeklyPct >= 100 ? (
              <Trophy className="h-5 w-5 text-emerald-800 dark:text-emerald-300" />
            ) : (
              <span className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
                {stats.workoutsThisWeek}/{weeklyTarget}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Ring-Based Week / Month Calendar Card */}
      <section
        aria-label="Activity calendar"
        className="bg-white dark:bg-[#121716] border border-slate-200 dark:border-white/[0.07] rounded-3xl p-3.5 space-y-3 shadow-xs"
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
              className="h-7 w-7 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white shrink-0 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label={calendarView === 'week' ? 'Next week' : 'Next month'}
              className="h-7 w-7 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white shrink-0 transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {showTodayButton && (
              <button
                type="button"
                onClick={handleJumpToday}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-400/35 text-emerald-900 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition-colors"
              >
                Today
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleCalendarView}
              aria-expanded={calendarView === 'month'}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-[#171E1C] border border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-[#1E2724] transition-colors"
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

        {/* Ring-based Days Grid */}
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
                className="flex flex-col items-center justify-center py-0.5 rounded-2xl transition-colors hover:bg-slate-100/70 dark:hover:bg-white/[0.04]"
              >
                <span
                  className={`${
                    calendarView === 'week' ? 'h-9 w-9' : 'h-8 w-8'
                  } rounded-full flex items-center justify-center text-xs tabular-nums transition-all ${
                    isSelected
                      ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-[#04130D] font-extrabold shadow-xs dark:shadow-[0_0_14px_rgba(16,185,129,0.45)]'
                      : summary.hasWorkout
                        ? `bg-emerald-100 dark:bg-emerald-500/20 border-2 border-emerald-700 dark:border-emerald-400 text-emerald-950 dark:text-emerald-200 font-bold ${
                            isToday ? 'ring-2 ring-emerald-500/45 ring-offset-1 ring-offset-white dark:ring-offset-[#121716]' : ''
                          }`
                        : hasPendingScheduled
                          ? `border border-emerald-600/70 dark:border-emerald-500/50 text-slate-800 dark:text-slate-100 font-semibold ${
                              isToday ? 'ring-2 ring-emerald-500/45' : ''
                            }`
                          : isToday
                            ? 'bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-400 dark:border-emerald-400/50 text-emerald-900 dark:text-emerald-200 font-bold'
                            : cell.inCurrentMonth
                              ? 'text-slate-700 dark:text-slate-300 font-medium'
                              : 'text-slate-400 dark:text-slate-600 font-normal'
                  }`}
                >
                  {summary.hasWorkout && !isSelected && calendarView === 'week' ? (
                    <Check className="h-4 w-4 stroke-[2.75]" />
                  ) : (
                    cell.dayOfMonth
                  )}
                </span>

                <span className="h-2 mt-1 flex items-center justify-center gap-0.5">
                  {summary.hasWorkout && (
                    <span
                      className={`inline-block h-1.5 w-1.5 rounded-full shrink-0 ${
                        isSelected
                          ? 'bg-emerald-800 dark:bg-emerald-400'
                          : 'bg-emerald-700 dark:bg-emerald-400'
                      }`}
                    />
                  )}
                  {hasPendingScheduled && (
                    <span className="inline-block h-1.5 w-1.5 rounded-full shrink-0 border border-emerald-700 dark:border-emerald-400" />
                  )}
                  {hasSecondaryMetric && (
                    <span className="inline-block h-1.5 w-1.5 rounded-full shrink-0 bg-amber-500 dark:bg-amber-400" />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-4 pt-2 border-t border-slate-100 dark:border-white/[0.06] text-[10px] text-slate-500 dark:text-slate-400">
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

      {/* Selected Day Workouts / Active Program Hero */}
      <section aria-label="Selected day activity" className="space-y-3">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="min-w-0">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">
              {selectedDayTitle}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {selectedDayFull}
            </p>
          </div>
          {selectedSummary.hasWorkout && (
            <span className="inline-flex items-center justify-center text-[11px] font-bold leading-none px-2.5 py-1.5 rounded-full whitespace-nowrap bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-400/35 text-emerald-900 dark:text-emerald-300 shrink-0">
              {selectedSummary.completedWorkouts.length} done
            </span>
          )}
        </div>

        {/* Active 30-Day Program Hero Card (Today) */}
        {showActiveProgramHero &&
          enrolledProgram &&
          enrolledProgress &&
          enrolledNextDay &&
          enrolledNextPlan && (
            <div className="rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-emerald-100/50 dark:from-[#132B22] dark:via-[#121716] dark:to-[#0C1210] border border-emerald-300/80 dark:border-emerald-400/30 p-4 space-y-3 shadow-sm dark:shadow-[0_8px_28px_-12px_rgba(16,185,129,0.35)]">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-800 dark:bg-emerald-500 text-white dark:text-[#04130D]">
                      Active Program
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 dark:bg-white/[0.06] border border-emerald-200 dark:border-white/[0.08] text-emerald-900 dark:text-emerald-200 tabular-nums">
                      Day {enrolledProgress.nextDayNumber} / 30
                    </span>
                  </div>
                  <h4 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                    {enrolledNextDay.title}
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                    {enrolledProgram.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenPrograms?.(enrolledProgram.id)}
                  className="shrink-0 text-[11px] font-semibold text-emerald-800 dark:text-emerald-400 hover:underline pt-0.5"
                >
                  Grid
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/80 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.07]">
                  <Dumbbell className="h-3 w-3 text-emerald-800 dark:text-emerald-400" />
                  {enrolledNextPlan.exercises.length} exercises
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/80 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.07] tabular-nums">
                  {enrolledNextPlan.exercises.reduce((s, pe) => s + pe.sets, 0)} sets
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/80 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.07] tabular-nums">
                  <Timer className="h-3 w-3 text-emerald-800 dark:text-emerald-400" />
                  ~{estimateMinutes(enrolledNextPlan.exercises.reduce((s, pe) => s + pe.sets, 0))}m
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onStartProgramDay?.(
                    enrolledProgram,
                    enrolledProgress.nextDayNumber,
                    enrolledNextPlan
                  )
                }
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#04130D] text-sm font-extrabold min-h-[46px] kaizen-glow-cta transition-all"
              >
                Start Day {enrolledProgress.nextDayNumber}
                <Play className="h-4 w-4 fill-current" />
              </button>
            </div>
          )}

        {/* Completed Sessions */}
        {selectedSummary.completedWorkouts.map((log) => {
          const completedSets = log.entries.reduce(
            (sum, entry) => sum + entry.sets.filter((s) => s.completed).length,
            0
          );
          const totalSets = log.entries.reduce((sum, entry) => sum + entry.sets.length, 0);

          return (
            <div
              key={log.id}
              className="rounded-2xl border border-emerald-200/90 dark:border-emerald-500/25 bg-emerald-50/70 dark:bg-[#111D18] p-3.5 space-y-2 shadow-xs"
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
                <div className="flex items-center gap-2.5 text-[11px] text-slate-600 dark:text-slate-300 flex-wrap tabular-nums">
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
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white dark:bg-[#171E1C] border border-emerald-300 dark:border-emerald-400/30 text-[11px] font-semibold text-emerald-900 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 min-h-[34px] transition-colors whitespace-nowrap"
                >
                  View in History
                </button>
              </div>
            </div>
          );
        })}

        {/* Pending Scheduled Workout Hero Card(s) */}
        {selectedSummary.pendingScheduledPlans.map((plan) => {
          const totalSets = plan.exercises.reduce((sum, pe) => sum + pe.sets, 0);
          return (
            <div
              key={plan.id}
              className="rounded-3xl bg-white dark:bg-gradient-to-br dark:from-[#161F1C] dark:to-[#101513] border border-slate-200 dark:border-white/[0.08] p-4 space-y-3 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-400/25">
                    Scheduled
                  </span>
                  <h4 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                    {plan.name}
                  </h4>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.07]">
                  <Dumbbell className="h-3 w-3 text-emerald-800 dark:text-emerald-400" />
                  {plan.exercises.length} exercise{plan.exercises.length === 1 ? '' : 's'}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.07] tabular-nums">
                  {totalSets} sets
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.07] tabular-nums">
                  <Timer className="h-3 w-3 text-emerald-800 dark:text-emerald-400" />
                  ~{estimateMinutes(totalSets)}m
                </span>
              </div>

              <button
                type="button"
                onClick={() => onStartWorkout(plan.id)}
                disabled={plan.exercises.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:bg-slate-200 dark:disabled:bg-[#1E2724] disabled:text-slate-400 dark:disabled:text-slate-500 text-white dark:text-[#04130D] text-sm font-extrabold min-h-[46px] kaizen-glow-cta transition-all"
              >
                Start Workout
                <Play className="h-4 w-4 fill-current" />
              </button>
            </div>
          );
        })}

        {/* Rest Day State */}
        {!showActiveProgramHero &&
          selectedSummary.completedWorkouts.length === 0 &&
          selectedSummary.pendingScheduledPlans.length === 0 && (
            <div className="rounded-3xl border border-dashed border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#121716] p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/25 flex items-center justify-center shrink-0">
                  <Dumbbell className="h-4.5 w-4.5 text-emerald-800 dark:text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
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
                className="shrink-0 px-3.5 py-2 rounded-full border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-[#171E1C] hover:bg-slate-100 dark:hover:bg-[#1E2724] text-xs font-semibold text-slate-700 dark:text-slate-200 min-h-[38px] transition-colors"
              >
                Browse Plans
              </button>
            </div>
          )}

        {/* 3-Column Daily Metrics Strip */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between px-0.5">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Daily Metrics
            </h4>
            <button
              type="button"
              onClick={() => onOpenBody(selectedDate)}
              className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-400 hover:underline"
            >
              View Body
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {/* Steps */}
            <button
              type="button"
              onClick={() => onOpenBody(selectedDate)}
              className="text-left rounded-2xl bg-white dark:bg-[#171E1C] border border-slate-200 dark:border-white/[0.07] hover:border-emerald-600/40 dark:hover:border-emerald-400/35 p-2.5 flex flex-col justify-between gap-2 min-w-0 transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="h-7 w-7 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 flex items-center justify-center shrink-0">
                  <Footprints className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-400" />
                </span>
                {selectedSummary.stepsGoalMet && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                  {selectedSummary.steps.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                  / {(selectedSummary.stepTarget / 1000).toFixed(selectedSummary.stepTarget % 1000 === 0 ? 0 : 1)}k steps
                </div>
              </div>
              <div className="h-1 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-800 dark:bg-emerald-400 transition-all"
                  style={{ width: `${stepPct}%` }}
                />
              </div>
            </button>

            {/* Nutrition */}
            <button
              type="button"
              onClick={() => onOpenBody(selectedDate)}
              className="text-left rounded-2xl bg-white dark:bg-[#171E1C] border border-slate-200 dark:border-white/[0.07] hover:border-emerald-600/40 dark:hover:border-emerald-400/35 p-2.5 flex flex-col justify-between gap-2 min-w-0 transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="h-7 w-7 rounded-xl bg-amber-50 dark:bg-amber-500/15 flex items-center justify-center shrink-0">
                  <Flame className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                </span>
                {selectedSummary.foodEntryCount > 0 && (
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400 shrink-0" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                  {selectedSummary.calories.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                  {selectedSummary.protein}g P · kcal
                </div>
              </div>
              <div className="h-1 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-600 dark:bg-amber-400 transition-all"
                  style={{ width: `${caloriePct}%` }}
                />
              </div>
            </button>

            {/* Weight */}
            <button
              type="button"
              onClick={() => onOpenBody(selectedDate)}
              className="text-left rounded-2xl bg-white dark:bg-[#171E1C] border border-slate-200 dark:border-white/[0.07] hover:border-emerald-600/40 dark:hover:border-emerald-400/35 p-2.5 flex flex-col justify-between gap-2 min-w-0 transition-colors"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="h-7 w-7 rounded-xl bg-teal-50 dark:bg-teal-500/15 flex items-center justify-center shrink-0">
                  <Scale className="h-3.5 w-3.5 text-teal-800 dark:text-teal-300" />
                </span>
                {isCheckInOnSelectedDay && (
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-600 dark:bg-teal-300 shrink-0" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                  {weightToShow
                    ? formatWeight(weightToShow.weightKg, settings.weightUnit).split(' ')[0]
                    : '—'}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {weightToShow
                    ? `${settings.weightUnit} · ${isCheckInOnSelectedDay ? 'Today' : 'Latest'}`
                    : 'Tap to log'}
                </div>
              </div>
              <div className="h-1 rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-teal-700 dark:bg-teal-400 transition-all"
                  style={{ width: weightToShow ? '100%' : '0%' }}
                />
              </div>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
