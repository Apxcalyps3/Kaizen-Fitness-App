import type { WorkoutLog, WorkoutPlan } from '../types/workout';
import type { ActiveExerciseState } from './guidedWorkout';

export const ACTIVE_WORKOUT_DRAFT_KEY = 'kaizen_active_workout_draft';

export interface ActiveWorkoutDraft {
  planId: string;
  planName: string;
  startedAt: string;
  startedAtTimestamp: number;
  restEndsAtTimestamp: number | null;
  entries: ActiveExerciseState[];
  phaseChecked?: Record<string, boolean>;
  mode?: 'checklist' | 'guided';
  overridePlan?: WorkoutPlan;
  programContext?: { programId: string; programName: string; dayNumber: number };
  updatedAt: number;
}

export function saveWorkoutDraft(draft: ActiveWorkoutDraft): void {
  try {
    window.localStorage.setItem(ACTIVE_WORKOUT_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadWorkoutDraft(): ActiveWorkoutDraft | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_WORKOUT_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveWorkoutDraft>;
    if (
      !parsed ||
      typeof parsed.planId !== 'string' ||
      typeof parsed.startedAtTimestamp !== 'number' ||
      !Array.isArray(parsed.entries)
    ) {
      return null;
    }
    return parsed as ActiveWorkoutDraft;
  } catch {
    return null;
  }
}

export function clearWorkoutDraft(): void {
  try {
    window.localStorage.removeItem(ACTIVE_WORKOUT_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

export function computeElapsedSeconds(
  startedAtTimestamp: number,
  nowMs = Date.now()
): number {
  return Math.max(0, Math.floor((nowMs - startedAtTimestamp) / 1000));
}

export function computeRemainingSeconds(
  endsAtTimestamp: number | null,
  nowMs = Date.now()
): number | null {
  if (endsAtTimestamp === null) return null;
  return Math.max(0, Math.ceil((endsAtTimestamp - nowMs) / 1000));
}

export function getLastPerformanceForExercise(
  logs: WorkoutLog[],
  exerciseId: string
): { weight?: number; reps: string; date: string } | null {
  for (const log of logs) {
    const entry = log.entries.find((e) => e.exerciseId === exerciseId);
    if (!entry) continue;
    const completed = entry.sets.filter((s) => s.completed);
    if (completed.length === 0) continue;
    // Pick heaviest completed set (or last if bodyweight)
    const best = completed.reduce((acc, s) => {
      const aw = acc.weight ?? 0;
      const sw = s.weight ?? 0;
      return sw >= aw ? s : acc;
    }, completed[0]);
    return {
      weight: best.weight,
      reps: best.reps,
      date: log.completedAt,
    };
  }
  return null;
}
