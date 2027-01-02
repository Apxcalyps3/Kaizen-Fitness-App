import React, { useEffect, useMemo, useState } from 'react';
import {
  Bike,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Footprints,
  History,
  MapPin,
  Route,
  Search,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { ExerciseProgressChart } from '../components/ExerciseProgressChart';
import { SavedRouteDetailModal } from '../components/SavedRouteDetailModal';
import { useFitnessStore } from '../store/useFitnessStore';
import {
  SET_STYLE_LABELS,
  type CyclingEntry,
  type OutdoorActivityType,
  type OutdoorRoute,
  type StepEntry,
  type WorkoutLog,
} from '../types/workout';
import { formatDuration } from '../utils/feedback';
import { formatPace } from '../utils/routeTracker';
import { estimateStepCalories, estimateStepDistanceKm } from '../utils/steps';
import { computeEntriesVolumeKg } from '../utils/workoutCalories';

interface HistoryPageProps {
  initialExpandedLogId?: string | null;
}

type DateRangeFilter = 'all' | '7d' | '30d';
type HistoryCategoryFilter = 'all' | 'workouts' | 'activity';

type HistoryFeedItem =
  | { kind: 'workout'; id: string; timestamp: number; log: WorkoutLog }
  | { kind: 'route'; id: string; timestamp: number; route: OutdoorRoute }
  | { kind: 'steps'; id: string; timestamp: number; entry: StepEntry }
  | { kind: 'cycling'; id: string; timestamp: number; entry: CyclingEntry };

const ACTIVITY_LABELS: Record<OutdoorActivityType, string> = {
  run: 'Run',
  walk: 'Walk',
  hike: 'Hike',
  cycle: 'Cycle',
};

function parseDateKeyEndOfDay(dateKey: string, fallbackIso?: string): number {
  const parts = dateKey.split('-').map((p) => Number.parseInt(p, 10));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 999).getTime();
  }
  if (fallbackIso) {
    const parsed = new Date(fallbackIso).getTime();
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function formatDateKeyLabel(dateKey: string): string {
  const parts = dateKey.split('-').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return dateKey;
  }
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(new Date(parts[0], parts[1] - 1, parts[2]));
  } catch {
    return dateKey;
  }
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  initialExpandedLogId = null,
}) => {
  const {
    logs,
    outdoorRoutes,
    stepEntries,
    cyclingEntries,
    bodyProfile,
    weightEntries,
    deleteWorkoutLog,
    deleteOutdoorRoute,
    settings,
  } = useFitnessStore();
  const [expandedId, setExpandedId] = useState<string | null>(initialExpandedLogId);
  const [selectedRoute, setSelectedRoute] = useState<OutdoorRoute | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<HistoryCategoryFilter>('all');
  const [planFilter, setPlanFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>('all');

  const latestWeightKg = weightEntries[0]?.weightKg ?? 70;
  const dailyStepTarget = bodyProfile.dailyStepTarget || 8000;

  const loggedExercises = useMemo(() => {
    const map = new Map<string, string>();
    for (const log of logs) {
      for (const entry of log.entries) {
        if (!map.has(entry.exerciseId)) {
          map.set(entry.exerciseId, entry.exerciseName);
        }
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [logs]);

  const [selectedChartExerciseId, setSelectedChartExerciseId] = useState<string>('');

  useEffect(() => {
    if (!selectedChartExerciseId && loggedExercises.length > 0) {
      setSelectedChartExerciseId(loggedExercises[0].id);
    }
  }, [loggedExercises, selectedChartExerciseId]);

  useEffect(() => {
    if (initialExpandedLogId) {
      setExpandedId(initialExpandedLogId);
    }
  }, [initialExpandedLogId]);

  const planNames = useMemo(() => {
    const set = new Set(logs.map((l) => l.planName));
    return ['All', ...Array.from(set)];
  }, [logs]);

  const activeSteps = useMemo(
    () => stepEntries.filter((e) => e.steps > 0),
    [stepEntries]
  );

  const activeCycling = useMemo(
    () => cyclingEntries.filter((e) => e.distanceKm > 0),
    [cyclingEntries]
  );

  const totalActivityCount =
    outdoorRoutes.length + activeSteps.length + activeCycling.length;
  const hasAnyHistory = logs.length > 0 || totalActivityCount > 0;

  const feedItems = useMemo<HistoryFeedItem[]>(() => {
    const items: HistoryFeedItem[] = [];
    for (const log of logs) {
      items.push({
        kind: 'workout',
        id: `workout-${log.id}`,
        timestamp: new Date(log.completedAt).getTime(),
        log,
      });
    }
    for (const route of outdoorRoutes) {
      items.push({
        kind: 'route',
        id: `route-${route.id}`,
        timestamp: new Date(route.completedAt).getTime(),
        route,
      });
    }
    for (const entry of activeSteps) {
      items.push({
        kind: 'steps',
        id: `steps-${entry.date}`,
        timestamp: parseDateKeyEndOfDay(entry.date, entry.updatedAt),
        entry,
      });
    }
    for (const entry of activeCycling) {
      items.push({
        kind: 'cycling',
        id: `cycling-${entry.date}`,
        timestamp: parseDateKeyEndOfDay(entry.date, entry.updatedAt),
        entry,
      });
    }
    return items.sort((a, b) => b.timestamp - a.timestamp);
  }, [logs, outdoorRoutes, activeSteps, activeCycling]);

  const summaryStats = useMemo(() => {
    const now = Date.now();
    const weekCut = now - 7 * 86400_000;
    const monthCut = now - 30 * 86400_000;
    let weekSessions = 0;
    let monthSessions = 0;
    let weekVolume = 0;
    let monthVolume = 0;
    let weekSteps = 0;
    let weekCycleKm = 0;
    for (const log of logs) {
      const ts = new Date(log.completedAt).getTime();
      const vol = computeEntriesVolumeKg(log.entries);
      if (ts >= monthCut) {
        monthSessions += 1;
        monthVolume += vol;
      }
      if (ts >= weekCut) {
        weekSessions += 1;
        weekVolume += vol;
      }
    }
    for (const s of activeSteps) {
      if (parseDateKeyEndOfDay(s.date, s.updatedAt) >= weekCut) {
        weekSteps += s.steps;
      }
    }
    for (const c of activeCycling) {
      if (parseDateKeyEndOfDay(c.date, c.updatedAt) >= weekCut) {
        weekCycleKm += c.distanceKm;
      }
    }
    return {
      weekSessions,
      monthSessions,
      weekVolume: Math.round(weekVolume),
      monthVolume: Math.round(monthVolume),
      weekSteps,
      weekCycleKm: Math.round(weekCycleKm * 10) / 10,
    };
  }, [logs, activeSteps, activeCycling]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return feedItems.filter((item) => {
      if (categoryFilter === 'workouts' && item.kind !== 'workout') return false;
      if (categoryFilter === 'activity' && item.kind === 'workout') return false;
      if (dateFilter === '7d' && item.timestamp < now - 7 * 86400_000) return false;
      if (dateFilter === '30d' && item.timestamp < now - 30 * 86400_000) return false;

      if (planFilter !== 'All' && categoryFilter !== 'activity') {
        if (item.kind !== 'workout' || item.log.planName !== planFilter) {
          return false;
        }
      }

      if (!q) return true;
      if (item.kind === 'workout') {
        return (
          item.log.planName.toLowerCase().includes(q) ||
          item.log.entries.some((e) => e.exerciseName.toLowerCase().includes(q))
        );
      }
      if (item.kind === 'route') {
        return (
          item.route.name.toLowerCase().includes(q) ||
          item.route.activityType.toLowerCase().includes(q) ||
          ACTIVITY_LABELS[item.route.activityType].toLowerCase().includes(q) ||
          item.route.completedAt.toLowerCase().includes(q) ||
          'route gps outdoor'.includes(q)
        );
      }
      if (item.kind === 'steps') {
        return (
          'steps walk daily'.includes(q) ||
          item.entry.date.toLowerCase().includes(q) ||
          String(item.entry.steps).includes(q)
        );
      }
      return (
        'cycling cycle bike ride'.includes(q) ||
        item.entry.date.toLowerCase().includes(q)
      );
    });
  }, [feedItems, categoryFilter, dateFilter, planFilter, search]);

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: (settings.timeFormat ?? '12h') === '12h',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  const selectedChartEx = loggedExercises.find((e) => e.id === selectedChartExerciseId);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          History
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {logs.length} workout{logs.length === 1 ? '' : 's'} · {totalActivityCount}{' '}
          tracked activit{totalActivityCount === 1 ? 'y' : 'ies'}
        </p>
      </div>

      {/* Category Filter Pills */}
      {hasAnyHistory && (
        <div
          role="tablist"
          aria-label="History categories"
          className="grid grid-cols-3 gap-1.5 bg-slate-100 dark:bg-kaizen-inset p-1 rounded-2xl border border-slate-200 dark:border-white/[0.07]"
        >
          {([
            { id: 'all', label: 'All' },
            { id: 'workouts', label: 'Workouts' },
            { id: 'activity', label: 'Steps & Cycling' },
          ] as const).map(({ id, label }) => {
            const active = categoryFilter === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setCategoryFilter(id);
                  if (id === 'activity') setPlanFilter('All');
                }}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold transition-colors min-h-[36px] whitespace-nowrap truncate ${
                  active
                    ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {/* Weekly / Monthly Summary Strip */}
      {hasAnyHistory && (
        <div className="grid grid-cols-2 gap-2.5">
          {categoryFilter === 'activity' ? (
            <>
              <div className="rounded-2xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] p-3 shadow-xs">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Steps (7 Days)
                </div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {summaryStats.weekSteps.toLocaleString()}
                </div>
                <div className="text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold tabular-nums">
                  {activeSteps.length} day{activeSteps.length === 1 ? '' : 's'} logged
                </div>
              </div>
              <div className="rounded-2xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] p-3 shadow-xs">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Cycling (7 Days)
                </div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {summaryStats.weekCycleKm} km
                </div>
                <div className="text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold tabular-nums">
                  {outdoorRoutes.length} GPS route{outdoorRoutes.length === 1 ? '' : 's'}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-2xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] p-3 shadow-xs">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Last 7 Days
                </div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {summaryStats.weekSessions} session{summaryStats.weekSessions === 1 ? '' : 's'}
                </div>
                <div className="text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold tabular-nums">
                  {summaryStats.weekVolume.toLocaleString()} {settings.weightUnit} volume
                </div>
              </div>
              <div className="rounded-2xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] p-3 shadow-xs">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Last 30 Days
                </div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {summaryStats.monthSessions} session{summaryStats.monthSessions === 1 ? '' : 's'}
                </div>
                <div className="text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold tabular-nums">
                  {summaryStats.monthVolume.toLocaleString()} {settings.weightUnit} volume
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Strength Progression Chart */}
      {categoryFilter !== 'activity' && loggedExercises.length > 0 && selectedChartEx && (
        <div className="rounded-2xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <TrendingUp className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              Strength Progression
            </div>
            <select
              aria-label="Select exercise for progression chart"
              value={selectedChartExerciseId}
              onChange={(e) => setSelectedChartExerciseId(e.target.value)}
              className="max-w-[175px] rounded-lg bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-[11px] leading-normal font-semibold text-slate-900 dark:text-white truncate"
            >
              {loggedExercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          </div>
          <ExerciseProgressChart
            logs={logs}
            exerciseId={selectedChartEx.id}
            exerciseName={selectedChartEx.name}
            weightUnit={settings.weightUnit}
            isDark={settings.theme === 'dark'}
          />
        </div>
      )}

      {/* Search & Filters */}
      {hasAnyHistory && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                categoryFilter === 'activity'
                  ? 'Search route, steps, or cycling...'
                  : 'Search workout, route, or activity...'
              }
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.08] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-400"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pr-1">
            {([
              { id: 'all', label: 'All Time' },
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
            ] as const).map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setDateFilter(id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${
                  dateFilter === id
                    ? 'bg-emerald-800 dark:bg-emerald-500 border-emerald-800 dark:border-emerald-400 text-white dark:text-kaizen-cta-ink'
                    : 'bg-white dark:bg-kaizen-surface border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
            {categoryFilter !== 'activity' &&
              planNames.length > 2 &&
              planNames.slice(0, 6).map((pn) => (
                <button
                  key={pn}
                  type="button"
                  onClick={() => setPlanFilter(pn)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${
                    planFilter === pn
                      ? 'bg-emerald-50 dark:bg-emerald-500/20 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                      : 'bg-white dark:bg-kaizen-surface border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {pn}
                </button>
              ))}
          </div>
        </div>
      )}

      {!hasAnyHistory ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2.5 shadow-xs">
          <div className="h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 flex items-center justify-center mx-auto">
            <History className="h-6 w-6 text-emerald-800 dark:text-emerald-400" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            No history logged yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Finish a workout, log daily steps or cycling, or save a GPS route to see it here.
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          No entries match your current search or filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            if (item.kind === 'workout') {
              const { log } = item;
              const isExpanded = expandedId === log.id;
              const completedSets = log.entries.reduce(
                (sum, entry) => sum + entry.sets.filter((s) => s.completed).length,
                0
              );
              const totalSets = log.entries.reduce((sum, entry) => sum + entry.sets.length, 0);

              return (
                <div
                  key={item.id}
                  className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl overflow-hidden shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : log.id)}
                    className="w-full text-left p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {log.planName}
                      </h3>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDate(log.completedAt)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDuration(log.durationSeconds)}
                        </span>
                        {log.caloriesBurned !== undefined && log.caloriesBurned > 0 && (
                          <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 font-medium">
                            <Flame className="h-3 w-3" />
                            ~{log.caloriesBurned} kcal
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-semibold px-2 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300">
                        {completedSets}/{totalSets} sets
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-3">
                      {log.entries.map((entry, idx) => (
                        <div key={`${entry.exerciseId}-${idx}`} className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                              {entry.exerciseName}
                            </h4>
                            {entry.groupLabel && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-300 font-semibold">
                                {entry.groupLabel}
                              </span>
                            )}
                            {entry.setStyle && entry.setStyle !== 'standard' && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold">
                                {SET_STYLE_LABELS[entry.setStyle]}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {entry.sets.map((s) => (
                              <span
                                key={s.setNumber}
                                className={`inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg border ${
                                  s.completed
                                    ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200 font-medium'
                                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 line-through'
                                }`}
                              >
                                {s.isDropSet && (
                                  <span className="text-[9px] font-bold uppercase px-1 rounded bg-amber-100 dark:bg-amber-500/25 text-amber-900 dark:text-amber-300">
                                    DROP
                                  </span>
                                )}
                                #{s.setNumber}: {s.reps}
                                {s.weight !== undefined
                                  ? ` @ ${s.weight}${settings.weightUnit}`
                                  : ''}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => deleteWorkoutLog(log.id)}
                        className="inline-flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 font-medium pt-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete log
                      </button>
                    </div>
                  )}
                </div>
              );
            }

            if (item.kind === 'route') {
              const { route } = item;
              const isCycle = route.activityType === 'cycle';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedRoute(route)}
                  className="w-full text-left bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] hover:border-emerald-500/50 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-xs transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-800 dark:text-emerald-300">
                      {isCycle ? (
                        <Bike className="h-5 w-5" />
                      ) : (
                        <Route className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {route.name}
                        </h3>
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300">
                          {ACTIVITY_LABELS[route.activityType]} · GPS
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDate(route.completedAt)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDuration(route.durationSeconds)}
                        </span>
                        {route.caloriesBurned > 0 && (
                          <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 font-medium">
                            <Flame className="h-3 w-3" />
                            ~{route.caloriesBurned} kcal
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {route.distanceKm.toFixed(2)} km
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold tabular-nums">
                      {isCycle
                        ? route.avgSpeedKmh
                          ? `${route.avgSpeedKmh.toFixed(1)} km/h`
                          : 'View route'
                        : route.avgPaceMinPerKm
                          ? `${formatPace(route.avgPaceMinPerKm)}/km`
                          : 'View route'}
                    </div>
                  </div>
                </button>
              );
            }

            if (item.kind === 'steps') {
              const { entry } = item;
              const estDistKm = estimateStepDistanceKm(
                entry.steps,
                bodyProfile.heightCm,
                bodyProfile.sex
              );
              const estKcal = estimateStepCalories(entry.steps, latestWeightKg);
              const pct = Math.round((entry.steps / dailyStepTarget) * 100);
              const goalMet = entry.steps >= dailyStepTarget;

              return (
                <div
                  key={item.id}
                  className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl p-4 flex items-center justify-between gap-3 shadow-xs"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-800 dark:text-emerald-300">
                      <Footprints className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          Daily Steps
                        </h3>
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                          {entry.source === 'health_connect' ? 'Health Connect' : 'Manual'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDateKeyLabel(entry.date)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          ~{estDistKm.toFixed(2)} km
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 font-medium">
                          <Flame className="h-3 w-3" />
                          ~{estKcal} kcal
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {entry.steps.toLocaleString()}
                    </div>
                    <div
                      className={`text-[10px] font-bold tabular-nums ${
                        goalMet
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {pct}% of goal
                    </div>
                  </div>
                </div>
              );
            }

            const { entry } = item;
            return (
              <div
                key={item.id}
                className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl p-4 flex items-center justify-between gap-3 shadow-xs"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-800 dark:text-emerald-300">
                    <Bike className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Daily Cycling
                      </h3>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                        {entry.source === 'gps' ? 'GPS' : 'Manual'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {formatDateKeyLabel(entry.date)}
                      </span>
                      {entry.durationMinutes > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {Math.round(entry.durationMinutes)} min
                        </span>
                      )}
                      {entry.caloriesBurned > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 font-medium">
                          <Flame className="h-3 w-3" />
                          ~{Math.round(entry.caloriesBurned)} kcal
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {entry.distanceKm.toFixed(1)} km
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold tabular-nums">
                    {entry.avgSpeedKmh > 0 ? `${entry.avgSpeedKmh.toFixed(1)} km/h` : 'Logged'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <SavedRouteDetailModal
        route={selectedRoute}
        isDark={settings.theme === 'dark'}
        onClose={() => setSelectedRoute(null)}
        onDelete={(id) => {
          deleteOutdoorRoute(id);
          setSelectedRoute(null);
        }}
      />
    </div>
  );
};
