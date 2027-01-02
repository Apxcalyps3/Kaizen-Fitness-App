import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Info,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Square,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ExerciseFormGif } from './ExerciseFormGif';
import { MuscleDiagram } from './MuscleDiagram';
import type { VoiceGender, WeightUnit } from '../types/workout';
import {
  formatDuration,
  playCountdownTick,
  playRepTick,
  playTimerBeep,
  triggerHaptic,
} from '../utils/feedback';
import {
  type ActiveExerciseState,
  buildGuidedStages,
  findFirstIncompleteStageIndex,
  getNextStageIndex,
  getPrevStageIndex,
  getUpNextWorkStage,
} from '../utils/guidedWorkout';
import {
  cancelRestCompleteNotification,
  scheduleRestCompleteNotification,
} from '../utils/notifications';
import {
  formatGetReadyCue,
  formatRestStartCue,
  formatWorkStartCue,
  speakCue,
  stopSpeaking,
} from '../utils/voiceCoach';

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
}

interface GuidedWorkoutPlayerProps {
  entries: ActiveExerciseState[];
  elapsedSeconds: number;
  weightUnit: WeightUnit;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  voiceEnabled: boolean;
  voiceGender?: VoiceGender;
  onToggleVoice: () => void;
  restNotificationEnabled: boolean;
  onMarkSetCompleted: (entryIdx: number, setIdx: number, completed: boolean) => void;
  onSkipExercise?: (entryIdx: number) => void;
  onFinish: () => void;
}

const PACE_OPTIONS = [2, 3, 4] as const;

export const GuidedWorkoutPlayer: React.FC<GuidedWorkoutPlayerProps> = ({
  entries,
  elapsedSeconds,
  weightUnit,
  soundEnabled,
  hapticsEnabled,
  voiceEnabled,
  voiceGender = 'system',
  onToggleVoice,
  restNotificationEnabled,
  onMarkSetCompleted,
  onSkipExercise,
  onFinish,
}) => {
  const stages = useMemo(() => buildGuidedStages(entries), [entries]);

  const [currentStageIndex, setCurrentStageIndex] = useState<number>(() =>
    findFirstIncompleteStageIndex(buildGuidedStages(entries))
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [readyCountdown, setReadyCountdown] = useState<number | null>(null);
  const [showFormInfo, setShowFormInfo] = useState(false);

  // Per-stage runtime state
  const [stageTotalSeconds, setStageTotalSeconds] = useState<number | null>(null);
  const [stageRemaining, setStageRemaining] = useState<number | null>(null);
  const [currentRep, setCurrentRep] = useState(0);
  const [autoPaceEnabled, setAutoPaceEnabled] = useState(false);
  const [paceSeconds, setPaceSeconds] = useState<(typeof PACE_OPTIONS)[number]>(3);

  // Refs to guard against duplicate cues/advances under StrictMode or rapid updates
  const lastCueKeyRef = useRef<string | null>(null);
  const lastReadyCueRef = useRef<number | null>(null);
  const lastVoiceStartKeyRef = useRef<string | null>(null);
  const lastHalfwayKeyRef = useRef<string | null>(null);
  const advancedStageKeyRef = useRef<string | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const prevStageIdentityRef = useRef<string | null>(null);
  const stageEndsAtRef = useRef<number | null>(null);

  // Stop speech & cancel background rest alert cleanly on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
      void cancelRestCompleteNotification();
    };
  }, []);

  // Clamp index cleanly if sets are added/removed in Checklist mode
  const safeStageIndex =
    stages.length === 0
      ? 0
      : Math.min(Math.max(0, currentStageIndex), stages.length - 1);

  useEffect(() => {
    if (stages.length > 0 && currentStageIndex !== safeStageIndex) {
      setCurrentStageIndex(safeStageIndex);
    }
  }, [stages.length, currentStageIndex, safeStageIndex]);

  const currentStage = stages[safeStageIndex] ?? null;
  const upNextStage = useMemo(
    () => getUpNextWorkStage(stages, safeStageIndex),
    [stages, safeStageIndex]
  );

  // Reset per-stage timer & rep counter whenever active stage changes
  useEffect(() => {
    if (!currentStage) return;
    const identity = `${currentStage.stageIndex}-${currentStage.type}-${currentStage.exerciseId}-${currentStage.setNumber}`;
    if (prevStageIdentityRef.current === identity) return;
    prevStageIdentityRef.current = identity;

    advancedStageKeyRef.current = null;
    lastCueKeyRef.current = null;
    lastVoiceStartKeyRef.current = null;
    lastHalfwayKeyRef.current = null;
    stageEndsAtRef.current = null;
    setCurrentRep(0);
    setShowFormInfo(false);

    if (currentStage.type === 'rest') {
      const dur = Math.max(1, currentStage.restSeconds ?? 60);
      setStageTotalSeconds(dur);
      setStageRemaining(dur);
    } else if (currentStage.target.mode === 'timed') {
      const dur = Math.max(1, currentStage.target.durationSeconds ?? 30);
      setStageTotalSeconds(dur);
      setStageRemaining(dur);
    } else {
      setStageTotalSeconds(null);
      setStageRemaining(null);
    }
  }, [currentStage]);

  // Keep Screen Wake Lock active while playing or during Get Ready countdown
  const wantsWakeLock = isPlaying || readyCountdown !== null;
  useEffect(() => {
    const wakeLockApi =
      typeof navigator !== 'undefined'
        ? (
            navigator as {
              wakeLock?: {
                request: (type: 'screen') => Promise<WakeLockSentinelLike>;
              };
            }
          ).wakeLock
        : undefined;
    const releaseWakeLock = () => {
      const lock = wakeLockRef.current;
      wakeLockRef.current = null;
      if (lock && typeof lock.release === 'function') {
        lock.release().catch(() => {});
      }
    };

    const requestWakeLock = async () => {
      if (!wakeLockApi || wakeLockRef.current) return;
      try {
        const sentinel = await wakeLockApi.request('screen');
        wakeLockRef.current = sentinel;
      } catch {
        // Unsupported or blocked by browser policy; ignore safely.
      }
    };

    if (wantsWakeLock) {
      void requestWakeLock();
    } else {
      releaseWakeLock();
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && wantsWakeLock) {
        wakeLockRef.current = null;
        void requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      releaseWakeLock();
    };
  }, [wantsWakeLock]);

  const advanceToNext = useCallback(
    (markCurrentComplete: boolean) => {
      if (!currentStage) return;
      if (markCurrentComplete && currentStage.type === 'work') {
        onMarkSetCompleted(currentStage.entryIndex, currentStage.setIndex, true);
      }
      const nextIdx = getNextStageIndex(stages, safeStageIndex);
      if (nextIdx === null) {
        stopSpeaking();
        void cancelRestCompleteNotification();
        setIsPlaying(false);
        setReadyCountdown(null);
        onFinish();
        return;
      }
      setCurrentStageIndex(nextIdx);
    },
    [currentStage, onFinish, onMarkSetCompleted, safeStageIndex, stages]
  );

  // 3-second "Get Ready" countdown before starting playback the first time
  useEffect(() => {
    if (readyCountdown === null) {
      lastReadyCueRef.current = null;
      return;
    }
    if (readyCountdown <= 0) {
      if (soundEnabled) playCountdownTick(true);
      if (hapticsEnabled) triggerHaptic('success');
      setReadyCountdown(null);
      setHasStarted(true);
      setIsPlaying(true);
      return;
    }
    if (lastReadyCueRef.current !== readyCountdown) {
      lastReadyCueRef.current = readyCountdown;
      if (soundEnabled) playCountdownTick(false);
      if (hapticsEnabled) triggerHaptic('light');
      if (readyCountdown === 3 && currentStage) {
        const targetName =
          currentStage.type === 'work'
            ? currentStage.exerciseName
            : upNextStage?.exerciseName ?? 'Rest';
        speakCue(formatGetReadyCue(targetName), voiceEnabled, voiceGender);
      } else {
        speakCue(String(readyCountdown), voiceEnabled, voiceGender);
      }
    }
    const timer = window.setTimeout(() => {
      setReadyCountdown((prev) => (prev === null ? null : prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [
    currentStage,
    hapticsEnabled,
    readyCountdown,
    soundEnabled,
    upNextStage?.exerciseName,
    voiceEnabled,
    voiceGender,
  ]);

  // Speak stage-start cues and sync background rest notifications while playing
  useEffect(() => {
    if (!currentStage || !isPlaying || readyCountdown !== null) {
      void cancelRestCompleteNotification();
      return;
    }

    const startKey = `${safeStageIndex}-${currentStage.type}-${currentStage.exerciseId}-${currentStage.setNumber}`;
    if (lastVoiceStartKeyRef.current !== startKey) {
      lastVoiceStartKeyRef.current = startKey;
      if (currentStage.type === 'work') {
        void cancelRestCompleteNotification();
        const targetLabel =
          currentStage.target.mode === 'timed'
            ? `${currentStage.target.durationSeconds ?? 30} seconds`
            : currentStage.target.raw.toUpperCase() === 'AMRAP'
              ? 'AMRAP'
              : `${currentStage.target.raw} reps`;
        speakCue(
          formatWorkStartCue(currentStage.exerciseName, targetLabel),
          voiceEnabled,
          voiceGender
        );
      } else {
        const dur = stageRemaining ?? currentStage.restSeconds ?? 60;
        speakCue(
          formatRestStartCue(dur, upNextStage?.exerciseName),
          voiceEnabled,
          voiceGender
        );
        if (restNotificationEnabled && dur > 0) {
          void scheduleRestCompleteNotification(dur, upNextStage?.exerciseName);
        }
      }
    }
  }, [
    currentStage,
    isPlaying,
    readyCountdown,
    restNotificationEnabled,
    safeStageIndex,
    stageRemaining,
    upNextStage?.exerciseName,
    voiceEnabled,
    voiceGender,
  ]);

  // Timestamp-anchored countdown timer for timed work sets & rest stages
  // so backgrounding iOS Safari / locking the screen cannot stall timers.
  useEffect(() => {
    if (!currentStage || !isPlaying || readyCountdown !== null) {
      stageEndsAtRef.current = null;
      return;
    }
    if (stageRemaining === null) {
      stageEndsAtRef.current = null;
      return;
    }

    const stageKey = `${safeStageIndex}-${currentStage.type}`;

    if (stageRemaining <= 0) {
      stageEndsAtRef.current = null;
      if (advancedStageKeyRef.current === stageKey) return;
      advancedStageKeyRef.current = stageKey;
      if (currentStage.type === 'rest') {
        void cancelRestCompleteNotification();
        speakCue('Go', voiceEnabled, voiceGender);
      } else {
        const hasNext = getNextStageIndex(stages, safeStageIndex) !== null;
        speakCue(hasNext ? 'Rest' : 'Done', voiceEnabled, voiceGender);
      }
      if (soundEnabled) playTimerBeep();
      if (hapticsEnabled) triggerHaptic('success');
      advanceToNext(currentStage.type === 'work');
      return;
    }

    if (
      currentStage.type === 'work' &&
      stageTotalSeconds !== null &&
      stageTotalSeconds >= 20 &&
      stageRemaining === Math.floor(stageTotalSeconds / 2)
    ) {
      const halfKey = `${stageKey}:half`;
      if (lastHalfwayKeyRef.current !== halfKey) {
        lastHalfwayKeyRef.current = halfKey;
        speakCue('Halfway', voiceEnabled, voiceGender);
      }
    }

    if (stageRemaining <= 3) {
      const cueKey = `${stageKey}:${stageRemaining}`;
      if (lastCueKeyRef.current !== cueKey) {
        lastCueKeyRef.current = cueKey;
        if (soundEnabled) playCountdownTick(false);
        if (hapticsEnabled) triggerHaptic('light');
        speakCue(String(stageRemaining), voiceEnabled, voiceGender);
      }
    }

    if (stageEndsAtRef.current === null) {
      stageEndsAtRef.current = Date.now() + stageRemaining * 1000;
    }

    const syncRemaining = () => {
      if (stageEndsAtRef.current === null) return;
      const next = Math.max(
        0,
        Math.ceil((stageEndsAtRef.current - Date.now()) / 1000)
      );
      setStageRemaining((prev) => (prev === next ? prev : next));
    };

    const interval = window.setInterval(syncRemaining, 500);
    document.addEventListener('visibilitychange', syncRemaining);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', syncRemaining);
    };
  }, [
    advanceToNext,
    currentStage,
    hapticsEnabled,
    isPlaying,
    readyCountdown,
    safeStageIndex,
    soundEnabled,
    stageRemaining,
    stageTotalSeconds,
    stages,
    voiceEnabled,
    voiceGender,
  ]);

  // Auto-Pace rep counter for rep-based work sets
  const isAutoPacing =
    Boolean(currentStage) &&
    currentStage?.type === 'work' &&
    currentStage.target.mode === 'reps' &&
    autoPaceEnabled &&
    isPlaying &&
    readyCountdown === null;

  useEffect(() => {
    if (!isAutoPacing || !currentStage) return;
    const targetReps = currentStage.target.targetReps;
    const interval = window.setInterval(() => {
      setCurrentRep((prev) => {
        const next = prev + 1;
        const clamped = targetReps && next >= targetReps ? targetReps : next;
        speakCue(String(clamped), voiceEnabled, voiceGender);
        return clamped;
      });
      if (soundEnabled) playRepTick();
      if (hapticsEnabled) triggerHaptic('light');
    }, paceSeconds * 1000);

    return () => window.clearInterval(interval);
  }, [currentStage, hapticsEnabled, isAutoPacing, paceSeconds, soundEnabled, voiceEnabled, voiceGender]);

  // Auto-advance when Auto-Pace reaches targetReps
  useEffect(() => {
    if (!isAutoPacing || !currentStage) return;
    const targetReps = currentStage.target.targetReps;
    if (!targetReps || currentRep < targetReps) return;

    const stageKey = `${safeStageIndex}-reps-done`;
    if (advancedStageKeyRef.current === stageKey) return;
    advancedStageKeyRef.current = stageKey;

    if (soundEnabled) playTimerBeep();
    if (hapticsEnabled) triggerHaptic('success');

    const timer = window.setTimeout(() => {
      advanceToNext(true);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    advanceToNext,
    currentRep,
    currentStage,
    hapticsEnabled,
    isAutoPacing,
    safeStageIndex,
    soundEnabled,
  ]);

  const handlePlayPause = () => {
    if (readyCountdown !== null) {
      setReadyCountdown(null);
      stopSpeaking();
      void cancelRestCompleteNotification();
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
      stopSpeaking();
      void cancelRestCompleteNotification();
      return;
    }
    if (!hasStarted) {
      setReadyCountdown(3);
      return;
    }
    setIsPlaying(true);
    if (currentStage?.type === 'rest' && restNotificationEnabled && (stageRemaining ?? 0) > 0) {
      void scheduleRestCompleteNotification(
        stageRemaining ?? 0,
        upNextStage?.exerciseName
      );
    }
  };

  const handleSkipReady = () => {
    stopSpeaking();
    setReadyCountdown(null);
    setHasStarted(true);
    setIsPlaying(true);
  };

  const handlePrev = () => {
    stopSpeaking();
    void cancelRestCompleteNotification();
    setReadyCountdown(null);
    setCurrentStageIndex((prev) => getPrevStageIndex(stages, prev));
  };

  const handleCompleteOrNext = () => {
    if (!currentStage) return;
    stopSpeaking();
    void cancelRestCompleteNotification();
    setReadyCountdown(null);
    if (currentStage.type === 'work') {
      if (hapticsEnabled) triggerHaptic('light');
      advanceToNext(true);
    } else {
      advanceToNext(false);
    }
  };

  const handleManualDone = () => {
    if (!currentStage) return;
    stopSpeaking();
    if (soundEnabled) playTimerBeep();
    if (hapticsEnabled) triggerHaptic('success');
    advanceToNext(true);
  };

  const handleAddRest = (delta: number) => {
    const nextRemaining = Math.max(0, (stageRemaining ?? 0) + delta);
    if (stageEndsAtRef.current !== null) {
      stageEndsAtRef.current = Math.max(
        Date.now(),
        stageEndsAtRef.current + delta * 1000
      );
    }
    setStageTotalSeconds((prev) => (prev ?? 0) + delta);
    setStageRemaining(nextRemaining);
    if (isPlaying && restNotificationEnabled && nextRemaining > 0) {
      void scheduleRestCompleteNotification(nextRemaining, upNextStage?.exerciseName);
    }
  };

  if (!currentStage || stages.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-3 shadow-xs">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          No sets available to guide. Add sets in Checklist mode to begin.
        </p>
      </div>
    );
  }

  const stageProgressPct = ((safeStageIndex + 1) / stages.length) * 100;
  const isTimedWork = currentStage.type === 'work' && currentStage.target.mode === 'timed';
  const isRest = currentStage.type === 'rest';
  const timerElapsed =
    stageTotalSeconds !== null && stageRemaining !== null
      ? Math.max(0, stageTotalSeconds - stageRemaining)
      : 0;
  const timerPct =
    stageTotalSeconds && stageTotalSeconds > 0 && stageRemaining !== null
      ? Math.min(100, Math.max(0, (stageRemaining / stageTotalSeconds) * 100))
      : 0;

  return (
    <div className="space-y-3.5 pb-6">
      {/* Top Guided Summary Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 space-y-2 shadow-xs">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0 font-semibold text-slate-800 dark:text-slate-100 truncate">
            {isRest ? (
              <span className="text-emerald-800 dark:text-emerald-400">
                Rest · Recovery
              </span>
            ) : (
              <span>
                Exercise {currentStage.exerciseNumber} / {currentStage.totalExercises}{' '}
                <span className="text-slate-400 dark:text-slate-500">·</span> Set{' '}
                {currentStage.setNumber} / {currentStage.totalSetsInExercise}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (voiceEnabled) stopSpeaking();
                onToggleVoice();
              }}
              aria-label={voiceEnabled ? 'Mute Voice Coach' : 'Enable Voice Coach'}
              aria-pressed={voiceEnabled}
              title={voiceEnabled ? 'Voice Coach On' : 'Voice Coach Off'}
              className={`h-7 w-7 rounded-lg border flex items-center justify-center transition-colors ${
                voiceEnabled
                  ? 'bg-emerald-800 dark:bg-emerald-600 border-emerald-800 dark:border-emerald-500 text-white'
                  : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {voiceEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </button>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-[11px] font-semibold text-emerald-900 dark:text-emerald-300 tabular-nums">
              Stage {safeStageIndex + 1} / {stages.length}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
              <Clock className="h-3 w-3 text-emerald-800 dark:text-emerald-400" />
              {formatDuration(elapsedSeconds)}
            </span>
          </div>
        </div>
        <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-950 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-800 dark:bg-emerald-500 transition-all duration-300"
            style={{ width: `${stageProgressPct}%` }}
          />
        </div>
      </div>

      {/* Main Hero Stage Card */}
      <div className="relative bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 shadow-sm overflow-hidden">
        {/* 3-Second Get Ready Overlay */}
        {readyCountdown !== null && (
          <div
            role="status"
            aria-live="assertive"
            className="absolute inset-0 z-20 bg-emerald-950/92 dark:bg-slate-950/94 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center gap-3"
          >
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
              Get Ready
            </span>
            <div className="h-24 w-24 rounded-full border-4 border-emerald-400 bg-emerald-900/60 flex items-center justify-center text-5xl font-black text-white tabular-nums shadow-lg">
              {readyCountdown}
            </div>
            <p className="text-sm font-semibold text-white max-w-[240px] truncate">
              {currentStage.type === 'work'
                ? currentStage.exerciseName
                : upNextStage?.exerciseName ?? 'Rest'}
            </p>
            <button
              type="button"
              onClick={handleSkipReady}
              className="mt-1 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold min-h-[38px]"
            >
              Skip Countdown
            </button>
          </div>
        )}

        {isRest ? (
          /* REST STAGE VIEW */
          <div className="space-y-4">
            <div className="text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-[11px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                <Timer className="h-3.5 w-3.5" />
                Rest Period
              </div>
              <div className="text-5xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums pt-1">
                {formatDuration(stageRemaining ?? 0)}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {isPlaying ? 'Catch your breath — auto-advancing' : 'Paused'}
              </p>
            </div>

            <div className="h-2 w-full bg-slate-200 dark:bg-slate-950 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-800 dark:bg-emerald-500 transition-all duration-300"
                style={{ width: `${timerPct}%` }}
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleAddRest(15)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-white min-h-[42px]"
              >
                +15s
              </button>
              <button
                type="button"
                onClick={handleCompleteOrNext}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[42px] kaizen-glow-cta transition-all"
              >
                <SkipForward className="h-4 w-4" />
                Skip Rest
              </button>
            </div>

            {upNextStage && (
              <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                    Up Next
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Set {upNextStage.setNumber} / {upNextStage.totalSetsInExercise}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-24 shrink-0">
                    <ExerciseFormGif
                      src={upNextStage.formGifUrl}
                      alt={upNextStage.exerciseName}
                      compact
                      minimal
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {upNextStage.exerciseName}
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        {upNextStage.target.mode === 'timed'
                          ? upNextStage.reps
                          : `${upNextStage.reps} reps`}
                      </span>
                      {upNextStage.weight !== undefined && (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-[11px] font-semibold text-emerald-900 dark:text-emerald-300">
                          {upNextStage.weight} {weightUnit}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* WORK STAGE VIEW */
          <div className="space-y-3.5">
            {/* Header + Form Toggle */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                  {currentStage.exerciseName}
                </h3>
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-[11px] font-bold text-emerald-900 dark:text-emerald-300">
                    Target: {isTimedWork ? currentStage.reps : `${currentStage.reps} reps`}
                  </span>
                  {currentStage.weight !== undefined && (
                    <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      {currentStage.weight} {weightUnit}
                    </span>
                  )}
                  {currentStage.completed && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-800 dark:bg-emerald-600 text-[10px] font-bold text-white">
                      <Check className="h-3 w-3" />
                      Done
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowFormInfo((prev) => !prev)}
                aria-expanded={showFormInfo}
                aria-label={`Toggle muscle diagram and form tip for ${currentStage.exerciseName}`}
                className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-[11px] font-semibold shrink-0 transition-colors min-h-[38px] ${
                  showFormInfo
                    ? 'bg-emerald-100 dark:bg-emerald-500/20 border-emerald-700 dark:border-emerald-500 text-emerald-900 dark:text-emerald-300'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-700/50 dark:hover:border-emerald-500/50'
                }`}
              >
                {showFormInfo ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    GIF
                  </>
                ) : (
                  <>
                    <Info className="h-3.5 w-3.5" />
                    Form
                  </>
                )}
              </button>
            </div>

            {/* Center Visual: GIF or Muscle Diagram + Form Tip */}
            {showFormInfo ? (
              <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 space-y-2.5">
                {currentStage.primaryMuscles.length > 0 && (
                  <MuscleDiagram
                    primaryMuscles={currentStage.primaryMuscles}
                    secondaryMuscles={currentStage.secondaryMuscles}
                  />
                )}
                {currentStage.formTip ? (
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5">
                    <span className="font-semibold text-emerald-900 dark:text-emerald-300">
                      Form tip:{' '}
                    </span>
                    {currentStage.formTip}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                    Keep controlled form throughout the full range of motion.
                  </p>
                )}
              </div>
            ) : (
              <ExerciseFormGif
                src={currentStage.formGifUrl}
                alt={currentStage.exerciseName}
              />
            )}

            {/* Timed vs Rep-Based Tracker */}
            {isTimedWork ? (
              <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-2.5 text-center">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                  Timed Hold / Work
                </div>
                <div className="text-4xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight">
                  {formatDuration(timerElapsed)}
                  <span className="text-xl font-semibold text-slate-400 dark:text-slate-500 mx-1.5">
                    /
                  </span>
                  <span className="text-2xl font-bold text-emerald-800 dark:text-emerald-400">
                    {formatDuration(stageTotalSeconds ?? 0)}
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-800 dark:bg-emerald-500 transition-all duration-300"
                    style={{
                      width: `${
                        stageTotalSeconds && stageTotalSeconds > 0
                          ? (timerElapsed / stageTotalSeconds) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleManualDone}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[42px] kaizen-glow-cta transition-all"
                >
                  <Check className="h-4 w-4" />
                  Complete Set Early
                </button>
              </div>
            ) : (
              <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Rep Counter
                    </div>
                    <div className="text-3xl font-black text-slate-900 dark:text-white tabular-nums leading-tight">
                      {currentRep}
                      {currentStage.target.targetReps ? (
                        <span className="text-xl font-bold text-slate-400 dark:text-slate-500">
                          /{currentStage.target.targetReps}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentRep((prev) => prev + 1);
                        if (hapticsEnabled) triggerHaptic('light');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-emerald-700 dark:hover:border-emerald-500 text-xs font-bold text-slate-800 dark:text-white min-h-[42px]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      1 Rep
                    </button>
                    <button
                      type="button"
                      onClick={handleManualDone}
                      className="inline-flex items-center gap-1 px-4 py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[42px] kaizen-glow-cta transition-all"
                    >
                      <Check className="h-4 w-4" />
                      Done
                    </button>
                  </div>
                </div>

                {/* Auto-Pace Toggle + Tempo Pills */}
                <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                  <button
                    type="button"
                    aria-pressed={autoPaceEnabled}
                    onClick={() => setAutoPaceEnabled((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors ${
                      autoPaceEnabled
                        ? 'bg-emerald-800 dark:bg-emerald-600 border-emerald-800 dark:border-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Auto-Pace: {autoPaceEnabled ? 'On' : 'Off'}
                  </button>

                  <div className="flex items-center gap-1" role="group" aria-label="Rep pace tempo">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                      Tempo
                    </span>
                    {PACE_OPTIONS.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        aria-pressed={paceSeconds === sec}
                        onClick={() => setPaceSeconds(sec)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                          paceSeconds === sec
                            ? 'bg-emerald-100 dark:bg-emerald-500/20 border-emerald-700 dark:border-emerald-500 text-emerald-900 dark:text-emerald-300'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Media-Style Playback Controls */}
      <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-3 shadow-sm">
        <div className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            disabled={safeStageIndex === 0}
            aria-label="Previous stage"
            className="h-12 rounded-full bg-slate-100 dark:bg-kaizen-elevated hover:bg-slate-200 dark:hover:bg-[#1E2724] disabled:opacity-40 disabled:pointer-events-none text-slate-800 dark:text-white flex items-center justify-center gap-1 text-xs font-bold border border-transparent dark:border-white/[0.06]"
          >
            <SkipBack className="h-4 w-4" />
            Prev
          </button>

          <button
            type="button"
            onClick={handlePlayPause}
            aria-label={isPlaying ? 'Pause guided workout' : 'Play guided workout'}
            className="h-14 w-14 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink flex items-center justify-center kaizen-glow-cta active:scale-95 transition-all"
          >
            {isPlaying ? (
              <Pause className="h-6 w-6 fill-current" />
            ) : (
              <Play className="h-6 w-6 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleCompleteOrNext}
            aria-label={isRest ? 'Skip rest to next exercise' : 'Complete set and advance'}
            className="h-12 rounded-full bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 border border-emerald-300 dark:border-emerald-400/30 text-emerald-900 dark:text-emerald-300 flex items-center justify-center gap-1 text-xs font-bold"
          >
            {isRest ? 'Skip' : 'Next'}
            <SkipForward className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onFinish}
            aria-label="Finish and save workout"
            title="Finish Workout"
            className="h-12 w-12 rounded-xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 border border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-400 flex items-center justify-center"
          >
            <Square className="h-4 w-4 fill-current" />
          </button>
        </div>
        {!isRest && onSkipExercise && currentStage && (
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setReadyCountdown(null);
              stopSpeaking();
              onSkipExercise(currentStage.entryIndex);
            }}
            className="mt-2.5 w-full py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-amber-500/50 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-300 inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <SkipForward className="h-3.5 w-3.5" />
            Skip Exercise ({currentStage.exerciseName})
          </button>
        )}
      </div>
    </div>
  );
};
