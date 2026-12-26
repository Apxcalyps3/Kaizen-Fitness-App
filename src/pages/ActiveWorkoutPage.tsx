import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Info,
  Plus,
  SkipForward,
  Timer,
  X,
} from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import type { CompletedSet, WorkoutLogEntry } from '../types/workout';
import { formatDuration, playTimerBeep, triggerHaptic } from '../utils/feedback';

interface ActiveExerciseState {
  exerciseId: string;
  exerciseName: string;
  formTip: string;
  restSeconds: number;
  targetReps: string;
  sets: CompletedSet[];
}

interface ActiveWorkoutPageProps {
  planId: string;
  onExit: () => void;
  onGoHistory: () => void;
}

export const ActiveWorkoutPage: React.FC<ActiveWorkoutPageProps> = ({
  planId,
  onExit,
  onGoHistory,
}) => {
  const { plans, settings, getExerciseById, saveWorkoutLog } = useFitnessStore();
  const plan = plans.find((p) => p.id === planId);

  const startedAtRef = useRef<string>(new Date().toISOString());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [restRemaining, setRestRemaining] = useState<number | null>(null);
  const [openTipIndex, setOpenTipIndex] = useState<number | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [summary, setSummary] = useState<{
    durationSeconds: number;
    completedSets: number;
    totalVolume: number;
  } | null>(null);

  const [entries, setEntries] = useState<ActiveExerciseState[]>(() => {
    if (!plan) return [];
    return plan.exercises.map((pe) => {
      const ex = getExerciseById(pe.exerciseId);
      return {
        exerciseId: pe.exerciseId,
        exerciseName: ex?.name ?? 'Exercise',
        formTip: ex?.formTip ?? '',
        restSeconds: pe.restSeconds,
        targetReps: pe.reps,
        sets: Array.from({ length: pe.sets }, (_, i) => ({
          setNumber: i + 1,
          reps: pe.reps,
          weight: pe.weight,
          completed: false,
        })),
      };
    });
  });

  // Live workout elapsed timer
  useEffect(() => {
    if (summary) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [summary]);

  // Rest countdown timer
  useEffect(() => {
    if (restRemaining === null) return;
    if (restRemaining <= 0) {
      if (settings.soundEnabled) playTimerBeep();
      if (settings.hapticsEnabled) triggerHaptic('success');
      setRestRemaining(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setRestRemaining((prev) => (prev === null ? null : prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [restRemaining, settings.soundEnabled, settings.hapticsEnabled]);

  const progress = useMemo(() => {
    let completed = 0;
    let total = 0;
    entries.forEach((entry) => {
      entry.sets.forEach((s) => {
        total += 1;
        if (s.completed) completed += 1;
      });
    });
    return { completed, total };
  }, [entries]);

  if (!plan) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-3">
        <p className="text-sm text-slate-300">Workout plan not found.</p>
        <button
          type="button"
          onClick={onExit}
          className="px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-sm font-bold"
        >
          Back to Plans
        </button>
      </div>
    );
  }

  const updateSet = (
    entryIdx: number,
    setIdx: number,
    patch: Partial<CompletedSet>
  ) => {
    setEntries((prev) =>
      prev.map((entry, eIdx) =>
        eIdx !== entryIdx
          ? entry
          : {
              ...entry,
              sets: entry.sets.map((s, sIdx) =>
                sIdx === setIdx ? { ...s, ...patch } : s
              ),
            }
      )
    );
  };

  const toggleSetComplete = (entryIdx: number, setIdx: number) => {
    const entry = entries[entryIdx];
    const currentSet = entry.sets[setIdx];
    const nextCompleted = !currentSet.completed;
    updateSet(entryIdx, setIdx, { completed: nextCompleted });

    if (nextCompleted) {
      if (settings.hapticsEnabled) triggerHaptic('light');
      if (entry.restSeconds > 0) {
        setRestRemaining(entry.restSeconds);
      }
    }
  };

  const addSetToExercise = (entryIdx: number) => {
    setEntries((prev) =>
      prev.map((entry, eIdx) => {
        if (eIdx !== entryIdx) return entry;
        const last = entry.sets[entry.sets.length - 1];
        return {
          ...entry,
          sets: [
            ...entry.sets,
            {
              setNumber: entry.sets.length + 1,
              reps: last?.reps ?? entry.targetReps,
              weight: last?.weight,
              completed: false,
            },
          ],
        };
      })
    );
  };

  const handleFinish = () => {
    const completedAt = new Date().toISOString();
    const logEntries: WorkoutLogEntry[] = entries.map((entry) => ({
      exerciseId: entry.exerciseId,
      exerciseName: entry.exerciseName,
      sets: entry.sets,
    }));

    let completedSets = 0;
    let totalVolume = 0;
    entries.forEach((entry) => {
      entry.sets.forEach((s) => {
        if (s.completed) {
          completedSets += 1;
          const numericReps = parseFloat(s.reps);
          if (!Number.isNaN(numericReps) && s.weight !== undefined) {
            totalVolume += numericReps * s.weight;
          }
        }
      });
    });

    saveWorkoutLog({
      planId: plan.id,
      planName: plan.name,
      startedAt: startedAtRef.current,
      completedAt,
      durationSeconds: elapsedSeconds,
      entries: logEntries,
    });

    setRestRemaining(null);
    setSummary({
      durationSeconds: elapsedSeconds,
      completedSets,
      totalVolume: Math.round(totalVolume),
    });
  };

  if (summary) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center space-y-5 mt-4">
        <div className="h-14 w-14 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto">
          <CheckCircle2 className="h-8 w-8 text-emerald-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white">Workout Complete!</h2>
          <p className="text-xs text-slate-400 mt-1">{plan.name} saved to History</p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3">
            <div className="text-[11px] text-slate-400">Duration</div>
            <div className="text-base font-bold text-white mt-0.5">
              {formatDuration(summary.durationSeconds)}
            </div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3">
            <div className="text-[11px] text-slate-400">Sets Done</div>
            <div className="text-base font-bold text-emerald-400 mt-0.5">
              {summary.completedSets}
            </div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3">
            <div className="text-[11px] text-slate-400">Volume</div>
            <div className="text-base font-bold text-white mt-0.5">
              {summary.totalVolume}
              <span className="text-[10px] font-normal text-slate-400 ml-0.5">
                {settings.weightUnit}
              </span>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onExit}
            className="flex-1 py-3 rounded-xl border border-slate-700 text-sm font-medium text-slate-200 hover:bg-slate-800 min-h-[46px]"
          >
            Back to Plans
          </button>
          <button
            type="button"
            onClick={onGoHistory}
            className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold min-h-[46px]"
          >
            View History
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-4 ${restRemaining !== null ? 'pb-24' : 'pb-6'}`}>
      {/* Top workout control bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-white truncate">{plan.name}</h2>
            <div className="flex items-center gap-3 text-xs text-slate-400 mt-0.5">
              <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                <Clock className="h-3.5 w-3.5" />
                {formatDuration(elapsedSeconds)}
              </span>
              <span>
                {progress.completed} / {progress.total} sets
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmCancel(true)}
              aria-label="Cancel workout"
              className="h-10 w-10 rounded-xl border border-slate-800 bg-slate-950 text-slate-400 hover:text-rose-400 flex items-center justify-center"
            >
              <X className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleFinish}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold min-h-[40px]"
            >
              Finish
            </button>
          </div>
        </div>

        <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{
              width: `${progress.total > 0 ? (progress.completed / progress.total) * 100 : 0}%`,
            }}
          />
        </div>

        {confirmCancel && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
            <span className="text-xs text-rose-300">Discard this session?</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmCancel(false)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300"
              >
                Keep Going
              </button>
              <button
                type="button"
                onClick={onExit}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-bold"
              >
                Discard
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Exercise cards */}
      {entries.map((entry, eIdx) => (
        <div
          key={`${entry.exerciseId}-${eIdx}`}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">{entry.exerciseName}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Target: {entry.targetReps} reps · Rest: {entry.restSeconds}s
              </p>
            </div>
            {entry.formTip && (
              <button
                type="button"
                onClick={() => setOpenTipIndex(openTipIndex === eIdx ? null : eIdx)}
                aria-label={`Form tip for ${entry.exerciseName}`}
                className={`h-8 w-8 rounded-lg flex items-center justify-center border ${
                  openTipIndex === eIdx
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <Info className="h-4 w-4" />
              </button>
            )}
          </div>

          {openTipIndex === eIdx && entry.formTip && (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-300">
              {entry.formTip}
            </div>
          )}

          <div className="grid grid-cols-[2.25rem_1fr_1fr_2.75rem] gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-1">
            <span>Set</span>
            <span className="text-center">Reps</span>
            <span className="text-center">{settings.weightUnit}</span>
            <span className="text-center">Done</span>
          </div>

          <div className="space-y-2">
            {entry.sets.map((set, sIdx) => (
              <div
                key={set.setNumber}
                className={`grid grid-cols-[2.25rem_1fr_1fr_2.75rem] gap-2 items-center p-1 rounded-xl transition-colors ${
                  set.completed ? 'bg-emerald-500/10' : ''
                }`}
              >
                <span className="text-xs font-bold text-slate-400 text-center">
                  {set.setNumber}
                </span>
                <input
                  type="text"
                  aria-label={`${entry.exerciseName} set ${set.setNumber} reps`}
                  value={set.reps}
                  onChange={(e) =>
                    updateSet(eIdx, sIdx, { reps: e.target.value })
                  }
                  className="h-10 w-full bg-slate-950 border border-slate-800 rounded-xl text-center text-sm font-semibold text-white focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  aria-label={`${entry.exerciseName} set ${set.setNumber} weight`}
                  value={set.weight ?? ''}
                  onChange={(e) =>
                    updateSet(eIdx, sIdx, {
                      weight:
                        e.target.value === ''
                          ? undefined
                          : Math.max(0, Number(e.target.value)),
                    })
                  }
                  placeholder="BW"
                  className="h-10 w-full bg-slate-950 border border-slate-800 rounded-xl text-center text-sm font-semibold text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  aria-label={`Complete ${entry.exerciseName} set ${set.setNumber}`}
                  aria-pressed={set.completed}
                  onClick={() => toggleSetComplete(eIdx, sIdx)}
                  className={`h-10 w-10 rounded-xl flex items-center justify-center mx-auto border transition-colors ${
                    set.completed
                      ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                      : 'bg-slate-950 border-slate-700 text-slate-400 hover:border-emerald-500/60'
                  }`}
                >
                  <Check className="h-5 w-5" />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => addSetToExercise(eIdx)}
            className="w-full py-2 rounded-xl border border-slate-800 bg-slate-950/60 hover:bg-slate-800 text-xs font-medium text-slate-300 inline-flex items-center justify-center gap-1 min-h-[38px]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Set
          </button>
        </div>
      ))}

      {/* Sticky Rest Countdown Bar */}
      {restRemaining !== null && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[26rem] z-40 bg-slate-900 border border-emerald-500/60 shadow-2xl shadow-black/60 rounded-2xl p-3 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 flex items-center justify-center">
              <Timer className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
                Rest Timer
              </div>
              <div className="text-xl font-bold text-white leading-none mt-0.5 tabular-nums">
                {formatDuration(restRemaining)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRestRemaining((prev) => (prev ?? 0) + 15)}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white min-h-[40px]"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={() => setRestRemaining(null)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold min-h-[40px]"
            >
              <SkipForward className="h-3.5 w-3.5" />
              Skip
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
