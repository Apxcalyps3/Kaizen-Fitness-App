import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  History,
  Search,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { ExerciseProgressChart } from '../components/ExerciseProgressChart';
import { useFitnessStore } from '../store/useFitnessStore';
import { SET_STYLE_LABELS } from '../types/workout';
import { formatDuration } from '../utils/feedback';
import { computeEntriesVolumeKg } from '../utils/workoutCalories';

interface HistoryPageProps {
  initialExpandedLogId?: string | null;
}

type DateRangeFilter = 'all' | '7d' | '30d';

export const HistoryPage: React.FC<HistoryPageProps> = ({
  initialExpandedLogId = null,
}) => {
  const { logs, deleteWorkoutLog, settings } = useFitnessStore();
  const [expandedId, setExpandedId] = useState<string | null>(initialExpandedLogId);
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>('all');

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

  const summaryStats = useMemo(() => {
    const now = Date.now();
    const weekCut = now - 7 * 86400_000;
    const monthCut = now - 30 * 86400_000;
    let weekSessions = 0;
    let monthSessions = 0;
    let weekVolume = 0;
    let monthVolume = 0;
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
    return { weekSessions, monthSessions, weekVolume: Math.round(weekVolume), monthVolume: Math.round(monthVolume) };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return logs.filter((log) => {
      if (planFilter !== 'All' && log.planName !== planFilter) return false;
      if (dateFilter === '7d' && new Date(log.completedAt).getTime() < now - 7 * 86400_000) {
        return false;
      }
      if (dateFilter === '30d' && new Date(log.completedAt).getTime() < now - 30 * 86400_000) {
        return false;
      }
      if (!q) return true;
      return (
        log.planName.toLowerCase().includes(q) ||
        log.entries.some((e) => e.exerciseName.toLowerCase().includes(q))
      );
    });
  }, [logs, search, planFilter, dateFilter]);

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
          Workout History
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {logs.length} completed session{logs.length === 1 ? '' : 's'}
        </p>
      </div>

      {/* Weekly / Monthly Volume & Sessions Summary Strip */}
      {logs.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5">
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
        </div>
      )}

      {/* Strength Progression Chart */}
      {loggedExercises.length > 0 && selectedChartEx && (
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
      {logs.length > 0 && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plan or exercise..."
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
            {planNames.length > 2 &&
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

      {logs.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2.5 shadow-xs">
          <div className="h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 flex items-center justify-center mx-auto">
            <History className="h-6 w-6 text-emerald-800 dark:text-emerald-400" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            No sessions logged yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Start a workout plan and tap Finish to save your progress here.
          </p>
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          No sessions match your current search or filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLogs.map((log) => {
            const isExpanded = expandedId === log.id;
            const completedSets = log.entries.reduce(
              (sum, entry) => sum + entry.sets.filter((s) => s.completed).length,
              0
            );
            const totalSets = log.entries.reduce((sum, entry) => sum + entry.sets.length, 0);

            return (
              <div
                key={log.id}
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
          })}
        </div>
      )}
    </div>
  );
};
