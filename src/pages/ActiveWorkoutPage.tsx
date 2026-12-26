import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Link2,
  ListChecks,
  Pause,
  Play,
  Plus,
  Search,
  SkipForward,
  Timer,
  X,
  Zap,
} from 'lucide-react';
import { ExerciseFormGif } from '../components/ExerciseFormGif';
import { GuidedWorkoutPlayer } from '../components/GuidedWorkoutPlayer';
import { MuscleDiagram } from '../components/MuscleDiagram';
import { useFitnessStore } from '../store/useFitnessStore';
import type {
  CompletedSet,
  Exercise,
  WorkoutLogEntry,
  WorkoutPlan,
} from '../types/workout';
import { findSimilarExercises } from '../utils/exerciseStats';
import {
  formatDuration,
  playCountdownTick,
  playTimerBeep,
  triggerHaptic,
} from '../utils/feedback';
import type { ActiveExerciseState } from '../utils/guidedWorkout';
import {
  cancelRestCompleteNotification,
  scheduleRestCompleteNotification,
} from '../utils/notifications';
import { writeWorkoutSession } from '../utils/healthConnect';
import {
  formatUpNextCue,
  formatWorkStartCue,
  speakCue,
  stopSpeaking,
} from '../utils/voiceCoach';
import { assignGroupLabels, parsePyramidReps } from '../utils/workoutStructure';

interface ActiveWorkoutPageProps {
  planId: string;
  overridePlan?: WorkoutPlan;
  programContext?: { programId: string; programName: string; dayNumber: number };
  onExit: () => void;
  onGoHistory: () => void;
}

export const ActiveWorkoutPage: React.FC<ActiveWorkoutPageProps> = ({
  planId,
  overridePlan,
  programContext,
  onExit,
  onGoHistory,
}) => {
  const {
    plans,
    exercises,
    settings,
    getExerciseById,
    saveWorkoutLog,
    completeProgramDay,
    updateSettings,
  } = useFitnessStore();
  const plan = overridePlan ?? plans.find((p) => p.id === planId);

  const startedAtRef = useRef<string>(new Date().toISOString());
  const [mode, setMode] = useState<'checklist' | 'guided'>('checklist');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [restRemaining, setRestRemaining] = useState<number | null>(null);
  const [highlightedEntryIndex, setHighlightedEntryIndex] = useState<number | null>(
    null
  );
  const [openTipIndex, setOpenTipIndex] = useState<number | null>(null);
  const [swapEntryIndex, setSwapEntryIndex] = useState<number | null>(null);
  const [swapSearch, setSwapSearch] = useState('');
  const [swapToast, setSwapToast] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  // Per-exercise Timed Interval Work Timer state
  const [activeWorkTimer, setActiveWorkTimer] = useState<{
    entryIndex: number;
    setIndex: number;
    remaining: number;
    total: number;
    running: boolean;
  } | null>(null);
  const lastWorkCueRef = useRef<string | null>(null);
  const lastWorkHalfRef = useRef<string | null>(null);

  // Clean up speech & background rest timer notification on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
      void cancelRestCompleteNotification();
    };
  }, []);

  const startRestTimer = (seconds: number, nextExerciseName?: string) => {
    setRestRemaining(seconds);
    if (settings.restTimerNotificationEnabled && seconds > 0) {
      void scheduleRestCompleteNotification(seconds, nextExerciseName);
    }
  };

  const clearRestTimer = () => {
    setRestRemaining(null);
    void cancelRestCompleteNotification();
  };

  const [summary, setSummary] = useState<{
    durationSeconds: number;
    completedSets: number;
    totalVolume: number;
  } | null>(null);

  const [entries, setEntries] = useState<ActiveExerciseState[]>(() => {
    if (!plan) return [];
    const blocks = assignGroupLabels(plan.exercises);
    const metaByIndex = new Map<
      number,
      { groupLabel?: string; subLabel?: string }
    >();
    for (const block of blocks) {
      if (block.kind === 'group') {
        for (const m of block.members) {
          metaByIndex.set(m.index, {
            groupLabel: block.label,
            subLabel: m.subLabel,
          });
        }
      }
    }

    return plan.exercises.map((pe, idx) => {
      const ex = getExerciseById(pe.exerciseId);
      const style = pe.setStyle ?? 'standard';
      const meta = metaByIndex.get(idx);
      const pyramidReps =
        style === 'pyramid' ? parsePyramidReps(pe.reps, pe.sets) : null;
      const timedReps =
        style === 'timed' ? `${pe.workSeconds ?? 40}s` : null;

      return {
        exerciseId: pe.exerciseId,
        exerciseName: ex?.name ?? 'Exercise',
        formTip: ex?.formTip ?? '',
        formGifUrl: ex?.formGifUrl,
        primaryMuscles: ex?.primaryMuscles ?? [],
        secondaryMuscles: ex?.secondaryMuscles,
        restSeconds: pe.restSeconds,
        targetReps: timedReps ?? pe.reps,
        groupId: pe.groupId,
        groupType: pe.groupType,
        groupLabel: meta?.groupLabel,
        subLabel: meta?.subLabel,
        setStyle: style === 'standard' ? undefined : style,
        workSeconds: style === 'timed' ? pe.workSeconds ?? 40 : undefined,
        sets: Array.from({ length: pe.sets }, (_, i) => ({
          setNumber: i + 1,
          reps: pyramidReps
            ? pyramidReps[i]
            : timedReps
              ? timedReps
              : pe.reps,
          weight: pe.weight,
          completed: false,
        })),
      };
    });
  });

  const blocks = useMemo(() => assignGroupLabels(entries), [entries]);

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
      speakCue('Rest over', settings.voiceEnabled);
      void cancelRestCompleteNotification();
      setRestRemaining(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setRestRemaining((prev) => (prev === null ? null : prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [
    restRemaining,
    settings.soundEnabled,
    settings.hapticsEnabled,
    settings.voiceEnabled,
  ]);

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

  // Find group block containing entryIdx (if any)
  const findGroupForEntry = (entryIdx: number) => {
    for (const b of blocks) {
      if (b.kind === 'group') {
        const pos = b.members.findIndex((m) => m.index === entryIdx);
        if (pos >= 0) return { block: b, pos };
      }
    }
    return null;
  };

  const handleCompletionFlow = (
    entryIdx: number,
    setIdx: number,
    sourceEntries: ActiveExerciseState[]
  ) => {
    const entry = sourceEntries[entryIdx];
    if (!entry) return;

    // Skip rest if immediately followed by an uncompleted drop set
    const nextSet = entry.sets[setIdx + 1];
    if (nextSet?.isDropSet && !nextSet.completed) {
      setHighlightedEntryIndex(null);
      return;
    }

    // Check deferred rest for Superset / Circuit
    const groupInfo = findGroupForEntry(entryIdx);
    if (groupInfo) {
      const { block, pos } = groupInfo;
      const isLastInGroup = pos === block.members.length - 1;
      if (!isLastInGroup) {
        const nextMember = block.members[pos + 1];
        const nextEntry = sourceEntries[nextMember.index];
        const nextHasIncompleteSameSet =
          nextEntry && nextEntry.sets[setIdx] && !nextEntry.sets[setIdx].completed;
        if (nextHasIncompleteSameSet) {
          setHighlightedEntryIndex(nextMember.index);
          speakCue(formatUpNextCue(nextEntry.exerciseName), settings.voiceEnabled);
          return;
        }
      }
      // Completed final exercise in round — clear highlight and start round rest
      setHighlightedEntryIndex(null);
      if (entry.restSeconds > 0) {
        startRestTimer(entry.restSeconds);
      }
      return;
    }

    setHighlightedEntryIndex(null);
    if (entry.restSeconds > 0) {
      startRestTimer(entry.restSeconds);
    }
  };

  // Timed interval work countdown effect
  useEffect(() => {
    if (!activeWorkTimer || !activeWorkTimer.running) return;
    if (activeWorkTimer.remaining <= 0) {
      const { entryIndex, setIndex } = activeWorkTimer;
      if (settings.soundEnabled) playTimerBeep();
      if (settings.hapticsEnabled) triggerHaptic('success');
      speakCue('Rest', settings.voiceEnabled);
      lastWorkCueRef.current = null;
      lastWorkHalfRef.current = null;
      setActiveWorkTimer(null);
      updateSet(entryIndex, setIndex, { completed: true });
      handleCompletionFlow(entryIndex, setIndex, entries);
      return;
    }
    if (
      activeWorkTimer.total >= 20 &&
      activeWorkTimer.remaining === Math.floor(activeWorkTimer.total / 2)
    ) {
      const halfKey = `${activeWorkTimer.entryIndex}-${activeWorkTimer.setIndex}-half`;
      if (lastWorkHalfRef.current !== halfKey) {
        lastWorkHalfRef.current = halfKey;
        speakCue('Halfway', settings.voiceEnabled);
      }
    }
    if (activeWorkTimer.remaining <= 3) {
      const cueKey = `${activeWorkTimer.entryIndex}-${activeWorkTimer.setIndex}-${activeWorkTimer.remaining}`;
      if (lastWorkCueRef.current !== cueKey) {
        lastWorkCueRef.current = cueKey;
        if (settings.soundEnabled) playCountdownTick(false);
        if (settings.hapticsEnabled) triggerHaptic('light');
        speakCue(String(activeWorkTimer.remaining), settings.voiceEnabled);
      }
    }
    const timer = window.setTimeout(() => {
      setActiveWorkTimer((prev) =>
        prev ? { ...prev, remaining: prev.remaining - 1 } : null
      );
    }, 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeWorkTimer,
    settings.soundEnabled,
    settings.hapticsEnabled,
    settings.voiceEnabled,
  ]);

  const currentSwapEntry =
    swapEntryIndex !== null ? entries[swapEntryIndex] ?? null : null;
  const currentSwapExercise = currentSwapEntry
    ? getExerciseById(currentSwapEntry.exerciseId)
    : undefined;

  const swapRecommended = useMemo(() => {
    if (!currentSwapExercise) return [];
    const q = swapSearch.trim().toLowerCase();
    const recs = findSimilarExercises(currentSwapExercise, exercises, 8);
    if (!q) return recs;
    return recs.filter(
      (ex) =>
        ex.name.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        (ex.baseMovement?.toLowerCase().includes(q) ?? false)
    );
  }, [currentSwapExercise, exercises, swapSearch]);

  const swapAllOthers = useMemo(() => {
    if (!currentSwapEntry) return [];
    const q = swapSearch.trim().toLowerCase();
    const recIds = new Set(swapRecommended.map((r) => r.id));
    return exercises.filter((ex) => {
      if (ex.id === currentSwapEntry.exerciseId || recIds.has(ex.id)) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        ex.trainingStyle.toLowerCase().includes(q) ||
        (ex.baseMovement?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [currentSwapEntry, exercises, swapRecommended, swapSearch]);

  if (!plan) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-3 shadow-xs">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Workout plan not found.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-bold"
        >
          Back to Plans
        </button>
      </div>
    );
  }

  const toggleSetComplete = (entryIdx: number, setIdx: number) => {
    const entry = entries[entryIdx];
    const currentSet = entry.sets[setIdx];
    const nextCompleted = !currentSet.completed;
    updateSet(entryIdx, setIdx, { completed: nextCompleted });

    if (nextCompleted) {
      if (settings.hapticsEnabled) triggerHaptic('light');
      handleCompletionFlow(entryIdx, setIdx, entries);
    }
  };

  const markSetCompleted = (
    entryIdx: number,
    setIdx: number,
    completed: boolean
  ) => {
    updateSet(entryIdx, setIdx, { completed });
  };

  const handleModeChange = (nextMode: 'checklist' | 'guided') => {
    stopSpeaking();
    if (nextMode === 'guided') {
      clearRestTimer();
      setActiveWorkTimer(null);
    }
    setMode(nextMode);
  };

  const handleSwapExercise = (entryIdx: number, replacement: Exercise) => {
    const oldName = entries[entryIdx]?.exerciseName ?? 'Exercise';
    setEntries((prev) =>
      prev.map((entry, idx) =>
        idx !== entryIdx
          ? entry
          : {
              ...entry,
              exerciseId: replacement.id,
              exerciseName: replacement.name,
              formTip: replacement.formTip,
              formGifUrl: replacement.formGifUrl,
              primaryMuscles: replacement.primaryMuscles,
              secondaryMuscles: replacement.secondaryMuscles,
            }
      )
    );
    setSwapEntryIndex(null);
    setSwapSearch('');
    const msg = `Swapped ${oldName} → ${replacement.name}`;
    setSwapToast(msg);
    window.setTimeout(() => {
      setSwapToast((curr) => (curr === msg ? null : curr));
    }, 2600);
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

  const addDropSetToExercise = (entryIdx: number) => {
    setEntries((prev) =>
      prev.map((entry, eIdx) => {
        if (eIdx !== entryIdx) return entry;
        const last = entry.sets[entry.sets.length - 1];
        const droppedWeight =
          last?.weight !== undefined && last.weight > 0
            ? Math.round(last.weight * 0.75 * 2) / 2
            : undefined;
        return {
          ...entry,
          sets: [
            ...entry.sets,
            {
              setNumber: entry.sets.length + 1,
              reps: last?.reps ?? entry.targetReps,
              weight: droppedWeight,
              completed: false,
              isDropSet: true,
            },
          ],
        };
      })
    );
  };

  const handleToggleWorkTimer = (entryIdx: number, entry: ActiveExerciseState) => {
    const isThisActive =
      activeWorkTimer && activeWorkTimer.entryIndex === entryIdx;
    if (isThisActive) {
      setActiveWorkTimer((prev) =>
        prev ? { ...prev, running: !prev.running } : null
      );
      return;
    }
    const nextIncompleteIdx = entry.sets.findIndex((s) => !s.completed);
    const targetSetIdx = nextIncompleteIdx >= 0 ? nextIncompleteIdx : entry.sets.length - 1;
    if (targetSetIdx < 0) return;
    const total = Math.max(5, entry.workSeconds ?? 40);
    clearRestTimer();
    lastWorkCueRef.current = null;
    lastWorkHalfRef.current = null;
    speakCue(formatWorkStartCue(entry.exerciseName, `${total} seconds`), settings.voiceEnabled);
    setActiveWorkTimer({
      entryIndex: entryIdx,
      setIndex: targetSetIdx,
      remaining: total,
      total,
      running: true,
    });
  };

  const handleFinish = () => {
    const completedAt = new Date().toISOString();
    const logEntries: WorkoutLogEntry[] = entries.map((entry) => ({
      exerciseId: entry.exerciseId,
      exerciseName: entry.exerciseName,
      sets: entry.sets,
      setStyle: entry.setStyle,
      groupLabel: entry.groupLabel,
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

    const saved = saveWorkoutLog({
      planId: plan.id,
      planName: plan.name,
      startedAt: startedAtRef.current,
      completedAt,
      durationSeconds: elapsedSeconds,
      entries: logEntries,
    });

    if (programContext) {
      completeProgramDay(programContext.dayNumber, saved.id);
    }

    if (settings.healthConnectAutoSync && settings.syncWorkouts) {
      void writeWorkoutSession({
        title: plan.name,
        startedAt: startedAtRef.current,
        completedAt,
        activeCalories: Math.max(20, Math.round((elapsedSeconds / 60) * 6)),
      });
    }

    stopSpeaking();
    clearRestTimer();
    setActiveWorkTimer(null);
    setSummary({
      durationSeconds: elapsedSeconds,
      completedSets,
      totalVolume: Math.round(totalVolume),
    });
  };

  const renderExerciseCard = (
    entry: ActiveExerciseState,
    eIdx: number,
    options?: { subLabel?: string; inGroup?: boolean }
  ) => {
    const isHighlighted = highlightedEntryIndex === eIdx;
    const isTimed = entry.setStyle === 'timed';
    const isDrop = entry.setStyle === 'dropset';
    const isPyramid = entry.setStyle === 'pyramid';
    const isAmrap = entry.setStyle === 'amrap';
    const workTimerHere =
      activeWorkTimer?.entryIndex === eIdx ? activeWorkTimer : null;

    return (
      <div
        key={`${entry.exerciseId}-${eIdx}`}
        className={`bg-white dark:bg-[#121716] border rounded-2xl p-3.5 space-y-3 transition-colors ${
          isHighlighted
            ? 'border-emerald-600 dark:border-emerald-400 ring-2 ring-emerald-500/30 shadow-sm'
            : 'border-slate-200 dark:border-white/[0.07] shadow-xs'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              {options?.subLabel && (
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-emerald-800 dark:bg-emerald-600 text-white shrink-0">
                  {options.subLabel}
                </span>
              )}
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {entry.exerciseName}
              </h3>
              {isHighlighted && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/25 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-500/40">
                  Up next
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Target: {entry.targetReps} · {options?.inGroup ? 'Round rest' : 'Rest'}:{' '}
                {entry.restSeconds}s
              </span>
              {isDrop && (
                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-500/35">
                  DROP
                </span>
              )}
              {isPyramid && (
                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/35">
                  PYRAMID
                </span>
              )}
              {isAmrap && (
                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-500/35">
                  AMRAP
                </span>
              )}
              {isTimed && (
                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-300 border border-sky-200 dark:border-sky-500/35">
                  TIMED · {entry.workSeconds ?? 40}s
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSwapSearch('');
                setSwapEntryIndex(eIdx);
              }}
              aria-label={`Swap ${entry.exerciseName}`}
              className="h-8 px-2 rounded-lg inline-flex items-center gap-1 text-[11px] font-semibold border bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-700/50 dark:hover:border-emerald-500/50 hover:text-emerald-800 dark:hover:text-emerald-300 transition-colors"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Swap
            </button>
            <button
              type="button"
              onClick={() => setOpenTipIndex(openTipIndex === eIdx ? null : eIdx)}
              aria-label={`Form guide for ${entry.exerciseName}`}
              aria-expanded={openTipIndex === eIdx}
              className={`h-8 w-8 rounded-lg flex items-center justify-center border transition-colors ${
                openTipIndex === eIdx
                  ? 'bg-emerald-100 dark:bg-emerald-500/20 border-emerald-700 dark:border-emerald-500 text-emerald-900 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-emerald-700/50 dark:hover:border-emerald-500/50 hover:text-emerald-800 dark:hover:text-emerald-300'
              }`}
            >
              <Info className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Timed Interval Work Timer Button */}
        {isTimed && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleToggleWorkTimer(eIdx, entry)}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold min-h-[40px] transition-colors ${
                workTimerHere?.running
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white'
              }`}
            >
              {workTimerHere?.running ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-current" />
                  Pause ({formatDuration(workTimerHere.remaining)})
                </>
              ) : workTimerHere ? (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Resume ({formatDuration(workTimerHere.remaining)})
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Start Work ({entry.workSeconds ?? 40}s)
                </>
              )}
            </button>
            {workTimerHere && (
              <button
                type="button"
                onClick={() => setActiveWorkTimer(null)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-600 dark:text-slate-300 min-h-[40px]"
              >
                Reset
              </button>
            )}
          </div>
        )}

        {openTipIndex === eIdx && (
          <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2.5">
            <ExerciseFormGif src={entry.formGifUrl} alt={entry.exerciseName} compact />
            {entry.primaryMuscles.length > 0 && (
              <MuscleDiagram
                primaryMuscles={entry.primaryMuscles}
                secondaryMuscles={entry.secondaryMuscles}
              />
            )}
            {entry.formTip && (
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
                <span className="font-semibold text-emerald-900 dark:text-emerald-300">
                  Form tip:{' '}
                </span>
                {entry.formTip}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-[2.75rem_1fr_1fr_2.75rem] gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-1">
          <span>Set</span>
          <span className="text-center">{isTimed ? 'Time' : 'Reps'}</span>
          <span className="text-center">{settings.weightUnit}</span>
          <span className="text-center">Done</span>
        </div>

        <div className="space-y-2">
          {entry.sets.map((set, sIdx) => {
            const isFinalAmrapSet = isAmrap && sIdx === entry.sets.length - 1;
            return (
              <div
                key={set.setNumber}
                className={`grid grid-cols-[2.75rem_1fr_1fr_2.75rem] gap-2 items-center p-1 rounded-xl transition-colors ${
                  set.completed ? 'bg-emerald-50 dark:bg-emerald-500/15' : ''
                }`}
              >
                <div className="flex flex-col items-center justify-center leading-tight">
                  {set.isDropSet ? (
                    <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/25 text-amber-900 dark:text-amber-300">
                      DROP
                    </span>
                  ) : isFinalAmrapSet ? (
                    <span className="text-[9px] font-extrabold uppercase px-1 py-0.5 rounded bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300">
                      AMRAP
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      {set.setNumber}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  aria-label={`${entry.exerciseName} set ${set.setNumber} reps`}
                  value={set.reps}
                  onChange={(e) =>
                    updateSet(eIdx, sIdx, { reps: e.target.value })
                  }
                  className="h-10 w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-center text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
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
                  className="h-10 w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-center text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
                />
                <button
                  type="button"
                  aria-label={`Complete ${entry.exerciseName} set ${set.setNumber}`}
                  aria-pressed={set.completed}
                  onClick={() => toggleSetComplete(eIdx, sIdx)}
                  className={`h-10 w-10 rounded-xl flex items-center justify-center mx-auto border transition-colors ${
                    set.completed
                      ? 'bg-emerald-800 dark:bg-emerald-600 border-emerald-800 dark:border-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-400 hover:border-emerald-700 dark:hover:border-emerald-500 hover:text-emerald-800 dark:hover:text-emerald-400'
                  }`}
                >
                  <Check className="h-5 w-5" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => addSetToExercise(eIdx)}
            className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center justify-center gap-1 min-h-[38px]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Set
          </button>
          {isDrop && (
            <button
              type="button"
              onClick={() => addDropSetToExercise(eIdx)}
              className="flex-1 py-2 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 dark:hover:bg-amber-500/25 text-xs font-bold text-amber-900 dark:text-amber-300 inline-flex items-center justify-center gap-1 min-h-[38px]"
            >
              <Zap className="h-3.5 w-3.5" />
              + Drop
            </button>
          )}
        </div>
      </div>
    );
  };

  if (summary) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-center space-y-5 mt-4 shadow-sm">
        <div className="h-14 w-14 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/40 flex items-center justify-center mx-auto">
          <CheckCircle2 className="h-8 w-8 text-emerald-800 dark:text-emerald-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {programContext
              ? `Day ${programContext.dayNumber} Complete!`
              : 'Workout Complete!'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {programContext
              ? `${programContext.programName} · saved to History`
              : `${plan.name} saved to History`}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Duration
            </div>
            <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              {formatDuration(summary.durationSeconds)}
            </div>
          </div>
          <div className="bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 rounded-2xl p-3">
            <div className="text-[11px] text-emerald-900 dark:text-emerald-300 font-medium">
              Sets Done
            </div>
            <div className="text-base font-bold text-emerald-900 dark:text-emerald-300 mt-0.5">
              {summary.completedSets}
            </div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Volume
            </div>
            <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
              {summary.totalVolume}
              <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 ml-0.5">
                {settings.weightUnit}
              </span>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onExit}
            className="flex-1 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[46px]"
          >
            {programContext ? 'Back to Program' : 'Back to Plans'}
          </button>
          <button
            type="button"
            onClick={onGoHistory}
            className="flex-1 py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-bold min-h-[46px]"
          >
            View History
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`space-y-4 ${
        mode === 'checklist' && restRemaining !== null ? 'pb-24' : 'pb-6'
      }`}
    >
      {/* Top workout control bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-2.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
              {plan.name}
            </h2>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <span className="inline-flex items-center gap-1 text-emerald-900 dark:text-emerald-300 font-semibold">
                <Clock className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-400" />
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
              className="h-10 w-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:border-rose-200 dark:hover:border-rose-500/40 flex items-center justify-center"
            >
              <X className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleFinish}
              className="px-4 py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#04130D] text-sm font-extrabold min-h-[40px] kaizen-glow-cta transition-all"
            >
              Finish
            </button>
          </div>
        </div>

        {/* Checklist | Guided Mode Toggle */}
        <div
          role="tablist"
          aria-label="Workout view mode"
          className="grid grid-cols-2 gap-1 p-1 rounded-full bg-slate-100 dark:bg-[#0D1210] border border-slate-200 dark:border-white/[0.07]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'checklist'}
            onClick={() => handleModeChange('checklist')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-full text-xs font-bold transition-all min-h-[36px] ${
              mode === 'checklist'
                ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-[#04130D] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            Checklist
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'guided'}
            onClick={() => handleModeChange('guided')}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-full text-xs font-bold transition-all min-h-[36px] ${
              mode === 'guided'
                ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-[#04130D] shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Guided
          </button>
        </div>

        <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-950 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-800 dark:bg-emerald-500 transition-all duration-300"
            style={{
              width: `${progress.total > 0 ? (progress.completed / progress.total) * 100 : 0}%`,
            }}
          />
        </div>

        {confirmCancel && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              Discard this session?
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmCancel(false)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-700 dark:text-slate-300"
              >
                Keep Going
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  clearRestTimer();
                  onExit();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Discard
              </button>
            </div>
          </div>
        )}
      </div>

      {swapToast && (
        <div
          role="status"
          className="px-3 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/40 text-xs font-semibold text-emerald-900 dark:text-emerald-300"
        >
          {swapToast}
        </div>
      )}

      {mode === 'guided' ? (
        <GuidedWorkoutPlayer
          entries={entries}
          elapsedSeconds={elapsedSeconds}
          weightUnit={settings.weightUnit}
          soundEnabled={settings.soundEnabled}
          hapticsEnabled={settings.hapticsEnabled}
          voiceEnabled={settings.voiceEnabled}
          onToggleVoice={() =>
            updateSettings({ voiceEnabled: !settings.voiceEnabled })
          }
          restNotificationEnabled={settings.restTimerNotificationEnabled}
          onMarkSetCompleted={markSetCompleted}
          onFinish={handleFinish}
        />
      ) : (
        <>
          {blocks.map((block) =>
            block.kind === 'group' ? (
              <div
                key={block.groupId}
                className="bg-emerald-50/40 dark:bg-emerald-950/25 border border-emerald-300/70 dark:border-emerald-700/60 border-l-4 border-l-emerald-800 dark:border-l-emerald-500 rounded-2xl p-2.5 space-y-2.5"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                    <Link2 className="h-3.5 w-3.5" />
                    {block.label}
                  </span>
                  <span className="text-[10px] font-medium text-emerald-800/80 dark:text-emerald-400/80">
                    Rest after round
                  </span>
                </div>
                {block.members.map((m) =>
                  renderExerciseCard(m.item, m.index, {
                    subLabel: m.subLabel,
                    inGroup: true,
                  })
                )}
              </div>
            ) : (
              renderExerciseCard(block.item, block.index)
            )
          )}

          {/* Sticky Rest Countdown Bar */}
          {restRemaining !== null && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[26rem] z-40 bg-white dark:bg-slate-900 border-2 border-emerald-700 dark:border-emerald-500 shadow-xl shadow-slate-900/20 dark:shadow-black/60 rounded-2xl p-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 flex items-center justify-center">
                  <Timer className="h-5 w-5 text-emerald-800 dark:text-emerald-400" />
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-emerald-900 dark:text-emerald-300 font-semibold">
                    Rest Timer
                  </div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white leading-none mt-0.5 tabular-nums">
                    {formatDuration(restRemaining)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = (restRemaining ?? 0) + 15;
                    startRestTimer(next);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-white min-h-[40px]"
                >
                  +15s
                </button>
                <button
                  type="button"
                  onClick={clearRestTimer}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold min-h-[40px]"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Skip
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Mid-Workout Exercise Swap Modal */}
      {swapEntryIndex !== null && currentSwapEntry && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setSwapEntryIndex(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Swap Exercise"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-[80dvh] bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Swap Exercise
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Replacing {currentSwapEntry.exerciseName} · keeps completed sets
                </p>
              </div>
              <button
                type="button"
                aria-label="Close swap modal"
                onClick={() => setSwapEntryIndex(null)}
                className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={swapSearch}
                  onChange={(e) => setSwapSearch(e.target.value)}
                  placeholder="Search replacement exercise..."
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50 dark:bg-slate-950/60 pb-safe">
              {swapRecommended.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300 px-1">
                    Recommended Variations
                  </div>
                  <div className="space-y-1.5">
                    {swapRecommended.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleSwapExercise(swapEntryIndex, ex)}
                        className="w-full text-left p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/35 hover:border-emerald-700 dark:hover:border-emerald-400 flex items-center justify-between gap-2 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {ex.name}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400">
                            {ex.muscleGroup} · {ex.equipment} · {ex.difficulty}
                          </div>
                        </div>
                        <ArrowLeftRight className="h-4 w-4 text-emerald-800 dark:text-emerald-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                  All Exercises
                </div>
                {swapAllOthers.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
                    No matching exercises found.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {swapAllOthers.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleSwapExercise(swapEntryIndex, ex)}
                        className="w-full text-left p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-700 dark:hover:border-emerald-500 flex items-center justify-between gap-2 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {ex.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {ex.muscleGroup} · {ex.equipment} · {ex.difficulty}
                          </div>
                        </div>
                        <ArrowLeftRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
