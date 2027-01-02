import React, { useMemo, useState } from 'react';
import {
  BatteryCharging,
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
  Signal,
  Timer,
  Trophy,
  Wifi,
  WifiOff,
  ZoomIn,
} from 'lucide-react';
import { MuscleDiagram } from '../components/MuscleDiagram';
import { MuscleZoomModal } from '../components/MuscleZoomModal';
import { buildProgramDayPlan, getProgramProgress } from '../data/programs';
import { useFitnessStore } from '../store/useFitnessStore';
import {
  DAYS_OF_WEEK,
  TARGET_MUSCLE_LABELS,
  type TargetMuscle,
  type WorkoutPlan,
  type WorkoutProgram,
} from '../types/workout';
import {
  buildActivityCalendarIndex,
  getMonthGridCells,
  getWeekDateKeys,
  parseDateKey,
} from '../utils/activityCalendar';
import {
  formatLiveDate,
  formatLiveTime,
  useDeviceStatus,
} from '../utils/deviceStatus';
import { formatDuration } from '../utils/feedback';
import {
  formatDisplayDate,
  formatWeight,
  getLocalDateKey,
  shiftDateKey,
} from '../utils/nutrition';
import {
  analyzePlanInsights,
  type PlanIntensity,
} from '../utils/planInsights';
import {
  evaluateConcurrentInterference,
  evaluateReadinessGate,
} from '../utils/readinessGate';
import {
  clearWorkoutDraft,
  loadWorkoutDraft,
  type ActiveWorkoutDraft,
} from '../utils/workoutDraft';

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

function intensityBadgeClasses(intensity: PlanIntensity): string {
  if (intensity === 'High') {
    return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/35 text-rose-800 dark:text-rose-300';
  }
  if (intensity === 'Moderate') {
    return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/35 text-amber-800 dark:text-amber-300';
  }
  return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-300';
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
    sleepLogs,
    heartRateLogs,
    vitalLogs,
    outdoorRoutes,
    bodyProfile,
    settings,
    activeProgram,
    getExerciseById,
    getProgramById,
  } = useFitnessStore();

  const isDark = settings.theme === 'dark';
  const todayKey = useMemo(() => getLocalDateKey(), []);
  const greeting = useMemo(() => getGreeting(new Date().getHours()), []);
  const { now, network, battery } = useDeviceStatus();

  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [calendarView, setCalendarView] = useState<'week' | 'month'>('week');
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(() => {
    const dt = parseDateKey(todayKey);
    return { year: dt.getFullYear(), month: dt.getMonth() };
  });
  const [resumeDraft, setResumeDraft] = useState<ActiveWorkoutDraft | null>(() =>
    loadWorkoutDraft()
  );
  const [zoomTarget, setZoomTarget] = useState<{
    title: string;
    subtitle?: string;
    classification: string;
    intensity: PlanIntensity;
    primaryMuscles: TargetMuscle[];
    secondaryMuscles: TargetMuscle[];
  } | null>(null);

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

  const readiness = useMemo(
    () =>
      evaluateReadinessGate({
        sleepLogs,
        heartRateLogs,
        vitalLogs,
        calorieLogs,
        weightEntries,
        bodyProfile,
        todayKey,
      }),
    [sleepLogs, heartRateLogs, vitalLogs, calorieLogs, weightEntries, bodyProfile, todayKey]
  );

  const todayRoutes = useMemo(
    () => outdoorRoutes.filter((r) => r.completedAt.slice(0, 10) === todayKey),
    [outdoorRoutes, todayKey]
  );

  const enrolledProgram = activeProgram
    ? getProgramById(activeProgram.programId)
    : undefined;

  const concurrentAlert = useMemo(
    () =>
      evaluateConcurrentInterference({
        todayPlans: selectedDate === todayKey ? selectedSummary.scheduledPlans : [],
        todayRoutes,
        bodyProfile,
        difficulty: enrolledProgram?.difficulty ?? 'Intermediate',
        getExerciseById,
      }),
    [
      selectedDate,
      todayKey,
      selectedSummary.scheduledPlans,
      todayRoutes,
      bodyProfile,
      enrolledProgram?.difficulty,
      getExerciseById,
    ]
  );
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
      if (plan.isActive === false) continue;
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
  const displayCalorieTarget =
    Number.isFinite(selectedSummary.calorieTarget) &&
    selectedSummary.calorieTarget > 0
      ? selectedSummary.calorieTarget
      : Number.isFinite(bodyProfile.dailyCalorieTarget) &&
          bodyProfile.dailyCalorieTarget > 0
        ? Math.round(bodyProfile.dailyCalorieTarget)
        : 2400;
  const caloriePct =
    displayCalorieTarget > 0
      ? Math.min(100, (selectedSummary.calories / displayCalorieTarget) * 100)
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
      {/* Live Clock, Greeting & Device Status */}
      <div className="px-0.5 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="min-w-0">
            <div className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums leading-none">
              {formatLiveTime(now, settings.timeFormat)}
            </div>
            <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-400 mt-1 truncate">
              {formatLiveDate(now)}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Network / Wi-Fi / Data pill */}
            <span
              title={
                network.supported
                  ? `Network status: ${network.label}`
                  : 'Network type unavailable in this browser; showing online status'
              }
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold border ${
                network.online
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
              }`}
            >
              {!network.online ? (
                <WifiOff className="h-3 w-3" />
              ) : network.label === 'Wi-Fi' || network.label === 'Ethernet' || network.label === 'Online' ? (
                <Wifi className="h-3 w-3" />
              ) : (
                <Signal className="h-3 w-3" />
              )}
              <span>{network.label}</span>
            </span>

            {/* Battery bar (shown when Battery Status API is supported) */}
            {battery.supported && (
              <span
                title={`Battery: ${battery.level}%${battery.charging ? ' (charging)' : ''}`}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold border bg-white dark:bg-kaizen-surface border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-200 tabular-nums"
              >
                {battery.charging ? (
                  <BatteryCharging className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <span className="relative inline-flex items-center w-5 h-2.5 rounded-[3px] border border-slate-400 dark:border-slate-500 p-[1px]">
                    <span
                      className={`h-full rounded-[1.5px] transition-all ${
                        battery.level <= 20
                          ? 'bg-rose-500'
                          : battery.level <= 45
                            ? 'bg-amber-500'
                            : 'bg-emerald-600 dark:bg-emerald-400'
                      }`}
                      style={{ width: `${Math.max(8, battery.level)}%` }}
                    />
                    <span className="absolute -right-[2.5px] top-1/2 -translate-y-1/2 w-[2px] h-1 rounded-r bg-slate-400 dark:bg-slate-500" />
                  </span>
                )}
                <span>{battery.level}%</span>
              </span>
            )}
          </div>
        </div>

        {resumeDraft && (
          <div className="rounded-2xl bg-emerald-50/90 dark:bg-emerald-500/15 border border-emerald-400/70 dark:border-emerald-500/40 p-3.5 flex items-center justify-between gap-2.5 shadow-xs">
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                Session in Progress
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {resumeDraft.planName}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  clearWorkoutDraft();
                  setResumeDraft(null);
                }}
                className="px-2.5 py-2 rounded-xl border border-slate-300 dark:border-white/[0.15] text-[11px] font-bold text-slate-600 dark:text-slate-300"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => onStartWorkout(resumeDraft.planId)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-xs font-extrabold"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Resume
              </button>
            </div>
          </div>
        )}
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          {greeting}
        </h2>
      </div>

      {/* Biometric Readiness Gate Card */}
      {readiness.hasData ? (
        <section
          aria-label="Daily readiness gate"
          className={`rounded-2xl border p-3.5 space-y-2 shadow-xs ${
            readiness.status === 'red'
              ? 'bg-rose-50/80 dark:bg-rose-500/10 border-rose-300 dark:border-rose-500/35'
              : readiness.status === 'amber'
                ? 'bg-amber-50/80 dark:bg-amber-500/10 border-amber-300 dark:border-amber-500/35'
                : 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                  readiness.status === 'red'
                    ? 'bg-rose-700 dark:bg-rose-400'
                    : readiness.status === 'amber'
                      ? 'bg-amber-600 dark:bg-amber-400'
                      : 'bg-emerald-700 dark:bg-emerald-400'
                }`}
              />
              <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                {readiness.headline}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenBody(todayKey)}
              className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 shrink-0"
            >
              Vitals
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {readiness.metrics.map((m) => (
              <span
                key={m.id}
                title={m.detail}
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border tabular-nums ${
                  m.status === 'red'
                    ? 'bg-white/90 dark:bg-kaizen-surface border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-300'
                    : m.status === 'amber'
                      ? 'bg-white/90 dark:bg-kaizen-surface border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300'
                      : 'bg-white/90 dark:bg-kaizen-surface border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {m.label} {m.value}
              </span>
            ))}
          </div>
          <p className="text-[11px] leading-snug text-slate-700 dark:text-slate-200">
            {readiness.recommendation}
          </p>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => onOpenBody(todayKey)}
          className="w-full rounded-2xl border border-dashed border-slate-300 dark:border-white/[0.12] bg-white/70 dark:bg-kaizen-surface/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
        >
          <span className="text-[11px] leading-snug text-slate-600 dark:text-slate-300">
            Log sleep, RHR, HRV, or protein for Readiness Gate
          </span>
          <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-400 shrink-0">
            Open Body
          </span>
        </button>
      )}

      {concurrentAlert.level !== 'none' && (
        <div
          role="alert"
          className={`rounded-2xl border p-3 text-xs space-y-0.5 ${
            concurrentAlert.level === 'red'
              ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/40 text-rose-900 dark:text-rose-200'
              : 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-200'
          }`}
        >
          <div className="font-bold">{concurrentAlert.headline}</div>
          <p className="text-[11px] leading-snug opacity-90">
            {concurrentAlert.recommendation}
          </p>
        </div>
      )}

      {/* Weekly Progress Hero Card */}
      <section
        aria-label="Weekly progress"
        className="rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-emerald-50/40 dark:from-[#12261F] dark:via-kaizen-surface dark:to-[#0D1412] border border-emerald-200/80 dark:border-emerald-500/25 p-4 flex items-center justify-between gap-4 shadow-sm"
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
              stroke={isDark ? '#4e9471' : '#065f46'}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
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
        className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-3.5 space-y-3 shadow-xs"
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-kaizen-elevated border border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-[#1E2724] transition-colors"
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
                data-out-of-month={!cell.inCurrentMonth ? 'true' : undefined}
                onClick={() => handleSelectDate(cell.dateKey)}
                className={`flex flex-col items-center justify-center py-0.5 rounded-2xl transition-colors hover:bg-slate-100/70 dark:hover:bg-white/[0.04] ${
                  !cell.inCurrentMonth && !isSelected ? 'opacity-35' : ''
                }`}
              >
                <span
                  className={`${
                    calendarView === 'week' ? 'h-9 w-9' : 'h-8 w-8'
                  } rounded-full flex items-center justify-center text-xs tabular-nums transition-all ${
                    isSelected
                      ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink font-extrabold shadow-xs'
                      : !cell.inCurrentMonth
                        ? 'text-slate-400 dark:text-slate-600 font-normal'
                        : summary.hasWorkout
                          ? `bg-emerald-100 dark:bg-emerald-500/20 border-2 border-emerald-700 dark:border-emerald-400 text-emerald-950 dark:text-emerald-200 font-bold ${
                              isToday ? 'ring-2 ring-emerald-500/45 ring-offset-1 ring-offset-white dark:ring-offset-kaizen-surface' : ''
                            }`
                          : hasPendingScheduled
                            ? `border border-emerald-600/70 dark:border-emerald-500/50 text-slate-800 dark:text-slate-100 font-semibold ${
                                isToday ? 'ring-2 ring-emerald-500/45' : ''
                              }`
                            : isToday
                              ? 'bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-400 dark:border-emerald-400/50 text-emerald-900 dark:text-emerald-200 font-bold'
                              : 'text-slate-700 dark:text-slate-300 font-medium'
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
          enrolledNextPlan && (() => {
            const progInsights = analyzePlanInsights(enrolledNextPlan, getExerciseById);
            return (
              <div className="rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-emerald-100/50 dark:from-[#122019] dark:via-kaizen-surface dark:to-[#0C1210] border border-emerald-300/80 dark:border-emerald-400/25 p-4 space-y-3 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink">
                        Active Program
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 dark:bg-white/[0.06] border border-emerald-200 dark:border-white/[0.08] text-emerald-900 dark:text-emerald-200 tabular-nums">
                        Day {enrolledProgress.nextDayNumber} / 30
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-200">
                        {progInsights.classification}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${intensityBadgeClasses(progInsights.intensity)}`}>
                        {progInsights.intensity} Intensity
                      </span>
                    </div>
                    <h4 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                      {enrolledNextDay.title}
                    </h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                      {enrolledProgram.name}
                    </p>
                    {progInsights.topMuscleLabels.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {progInsights.topMuscleLabels.map((m) => (
                          <span
                            key={m}
                            className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100/80 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-300"
                          >
                            {TARGET_MUSCLE_LABELS[m]}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenPrograms?.(enrolledProgram.id)}
                      className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-400 hover:underline"
                    >
                      Grid
                    </button>
                    <button
                      type="button"
                      aria-label={`Zoom target muscles for ${enrolledNextDay.title}`}
                      onClick={() =>
                        setZoomTarget({
                          title: enrolledNextDay.title,
                          subtitle: `${enrolledProgram.name} · ${enrolledNextPlan.exercises.length} exercises`,
                          classification: progInsights.classification,
                          intensity: progInsights.intensity,
                          primaryMuscles: progInsights.primaryMuscles,
                          secondaryMuscles: progInsights.secondaryMuscles,
                        })
                      }
                      className="group relative shrink-0 rounded-2xl cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                    >
                      <MuscleDiagram
                        compact
                        primaryMuscles={progInsights.primaryMuscles}
                        secondaryMuscles={progInsights.secondaryMuscles}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute bottom-1 right-1 h-5 w-5 rounded-full bg-white/95 dark:bg-kaizen-surface/95 border border-slate-200 dark:border-white/[0.12] text-emerald-800 dark:text-emerald-300 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform"
                      >
                        <ZoomIn className="h-3 w-3" />
                      </span>
                    </button>
                  </div>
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
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-sm font-extrabold min-h-[46px] kaizen-glow-cta transition-all"
                >
                  Start Day {enrolledProgress.nextDayNumber}
                  <Play className="h-4 w-4 fill-current" />
                </button>
              </div>
            );
          })()}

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
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white dark:bg-kaizen-elevated border border-emerald-300 dark:border-emerald-400/30 text-[11px] font-semibold text-emerald-900 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 min-h-[34px] transition-colors whitespace-nowrap"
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
          const insights = analyzePlanInsights(plan, getExerciseById);
          return (
            <div
              key={plan.id}
              className="rounded-3xl bg-white dark:bg-gradient-to-br dark:from-[#161F1C] dark:to-[#101513] border border-slate-200 dark:border-white/[0.08] p-4 space-y-3 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-400/25">
                      Scheduled
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-200">
                      {insights.classification}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${intensityBadgeClasses(insights.intensity)}`}>
                      {insights.intensity} Intensity
                    </span>
                  </div>
                  <h4 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                    {plan.name}
                  </h4>
                  {insights.topMuscleLabels.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {insights.topMuscleLabels.map((m) => (
                        <span
                          key={m}
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/25"
                        >
                          {TARGET_MUSCLE_LABELS[m]}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={`Zoom target muscles for ${plan.name}`}
                  onClick={() =>
                    setZoomTarget({
                      title: plan.name,
                      subtitle: `${plan.exercises.length} exercise${plan.exercises.length === 1 ? '' : 's'} · ${totalSets} sets`,
                      classification: insights.classification,
                      intensity: insights.intensity,
                      primaryMuscles: insights.primaryMuscles,
                      secondaryMuscles: insights.secondaryMuscles,
                    })
                  }
                  className="group relative shrink-0 rounded-2xl cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  <MuscleDiagram
                    compact
                    primaryMuscles={insights.primaryMuscles}
                    secondaryMuscles={insights.secondaryMuscles}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1 right-1 h-5 w-5 rounded-full bg-white/95 dark:bg-kaizen-surface/95 border border-slate-200 dark:border-white/[0.12] text-emerald-800 dark:text-emerald-300 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform"
                  >
                    <ZoomIn className="h-3 w-3" />
                  </span>
                </button>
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
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:bg-slate-200 dark:disabled:bg-[#1E2724] disabled:text-slate-400 dark:disabled:text-slate-500 text-white dark:text-kaizen-cta-ink text-sm font-extrabold min-h-[46px] kaizen-glow-cta transition-all"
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
            <div className="rounded-3xl border border-dashed border-slate-200 dark:border-white/[0.1] bg-white dark:bg-kaizen-surface p-4 flex items-center justify-between gap-3">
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
                className="shrink-0 px-3.5 py-2 rounded-full border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-kaizen-elevated hover:bg-slate-100 dark:hover:bg-[#1E2724] text-xs font-semibold text-slate-700 dark:text-slate-200 min-h-[38px] transition-colors"
              >
                Browse Plans
              </button>
            </div>
          )}

        {/* 2-Column Bento Daily Metrics Grid (Fitness Tracker App inspired, 100% greenscale) */}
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

          <div className="grid grid-cols-2 gap-2.5">
            {/* Steps Bento Card */}
            <button
              type="button"
              onClick={() => onOpenBody(selectedDate)}
              className="text-left rounded-3xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] hover:border-emerald-600/45 dark:hover:border-emerald-400/35 p-3.5 flex flex-col justify-between gap-3 min-w-0 transition-colors shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="h-8 w-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-400/25 flex items-center justify-center shrink-0">
                  <Footprints className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
                </span>
                <div className="relative h-11 w-11 shrink-0">
                  <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90" aria-hidden="true">
                    <circle
                      cx="22"
                      cy="22"
                      r="17"
                      fill="none"
                      stroke={isDark ? 'rgba(255,255,255,0.08)' : '#d1fae5'}
                      strokeWidth="4.5"
                    />
                    <circle
                      cx="22"
                      cy="22"
                      r="17"
                      fill="none"
                      stroke={isDark ? '#4e9471' : '#065f46'}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 17}
                      strokeDashoffset={2 * Math.PI * 17 * (1 - Math.min(1, stepPct / 100))}
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-[9px] font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {Math.round(stepPct)}%
                  </span>
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Steps
                </div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight truncate mt-0.5">
                  {selectedSummary.steps.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                  Goal {(selectedSummary.stepTarget / 1000).toFixed(selectedSummary.stepTarget % 1000 === 0 ? 0 : 1)}k
                  {selectedSummary.stepsGoalMet ? ' · Done' : ''}
                </div>
              </div>
            </button>

            {/* Nutrition Bento Card */}
            <button
              type="button"
              onClick={() => onOpenBody(selectedDate)}
              className="text-left rounded-3xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] hover:border-amber-500/45 dark:hover:border-amber-400/35 p-3.5 flex flex-col justify-between gap-3 min-w-0 transition-colors shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="h-8 w-8 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200/70 dark:border-amber-400/25 flex items-center justify-center shrink-0">
                  <Flame className="h-4 w-4 text-amber-700 dark:text-amber-400" />
                </span>
                <div className="relative h-11 w-11 shrink-0">
                  <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90" aria-hidden="true">
                    <circle
                      cx="22"
                      cy="22"
                      r="17"
                      fill="none"
                      stroke={isDark ? 'rgba(255,255,255,0.08)' : '#e4f4ca'}
                      strokeWidth="4.5"
                    />
                    <circle
                      cx="22"
                      cy="22"
                      r="17"
                      fill="none"
                      stroke={isDark ? '#7da056' : '#4d7c0f'}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 17}
                      strokeDashoffset={2 * Math.PI * 17 * (1 - Math.min(1, caloriePct / 100))}
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-[9px] font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {Math.round(caloriePct)}%
                  </span>
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Calories
                </div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight truncate mt-0.5">
                  {selectedSummary.calories.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                  {selectedSummary.protein}g P · / {displayCalorieTarget.toLocaleString()} kcal
                </div>
              </div>
            </button>

            {/* Full-Width Weight Tile */}
            <button
              type="button"
              onClick={() => onOpenBody(selectedDate)}
              className="col-span-2 text-left rounded-2xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] hover:border-teal-600/45 dark:hover:border-teal-400/35 px-3.5 py-3 flex items-center justify-between gap-3 min-w-0 transition-colors shadow-xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-teal-50 dark:bg-teal-500/15 border border-teal-200/70 dark:border-teal-400/25 flex items-center justify-center shrink-0">
                  <Scale className="h-4 w-4 text-teal-800 dark:text-teal-300" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    Body Weight
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {weightToShow
                      ? isCheckInOnSelectedDay
                        ? 'Logged on selected day'
                        : 'Latest check-in'
                      : 'Tap to log your weight'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {weightToShow
                    ? formatWeight(weightToShow.weightKg, settings.weightUnit)
                    : '—'}
                </span>
                {isCheckInOnSelectedDay && (
                  <span className="h-2 w-2 rounded-full bg-teal-600 dark:bg-teal-300 shrink-0" />
                )}
              </div>
            </button>
          </div>
        </div>
      </section>

      <MuscleZoomModal
        isOpen={Boolean(zoomTarget)}
        onClose={() => setZoomTarget(null)}
        title={zoomTarget?.title ?? ''}
        subtitle={zoomTarget?.subtitle}
        classification={zoomTarget?.classification}
        intensity={zoomTarget?.intensity}
        primaryMuscles={zoomTarget?.primaryMuscles ?? []}
        secondaryMuscles={zoomTarget?.secondaryMuscles ?? []}
      />
    </div>
  );
};
