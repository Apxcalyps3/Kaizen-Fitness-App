import React, { useEffect, useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, Clock, Flame, History, Trash2 } from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import { SET_STYLE_LABELS } from '../types/workout';
import { formatDuration } from '../utils/feedback';

interface HistoryPageProps {
  initialExpandedLogId?: string | null;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  initialExpandedLogId = null,
}) => {
  const { logs, deleteWorkoutLog, settings } = useFitnessStore();
  const [expandedId, setExpandedId] = useState<string | null>(initialExpandedLogId);

  useEffect(() => {
    if (initialExpandedLogId) {
      setExpandedId(initialExpandedLogId);
    }
  }, [initialExpandedLogId]);

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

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
      ) : (
        <div className="space-y-3">
          {logs.map((log) => {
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
                        <span className="inline-flex items-center gap-1 text-orange-700 dark:text-orange-300 font-medium">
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
