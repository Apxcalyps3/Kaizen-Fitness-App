import type {
  CompletedSet,
  ExercisePR,
  FitnessState,
  UnlockedAchievement,
  WorkoutLog,
} from '../types/workout';
import { computeEffectiveLoadKg } from '../utils/workoutCalories';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  icon: 'flame' | 'trophy' | 'dumbbell' | 'footprints' | 'map' | 'utensils' | 'zap' | 'award';
  target: number;
  unit: string;
  getProgress: (state: Pick<
    FitnessState,
    'logs' | 'stepEntries' | 'outdoorRoutes' | 'calorieLogs' | 'exercisePRs'
  >) => number;
}

export function parseNumericReps(reps: string | undefined): number {
  if (!reps) return 0;
  const trimmed = reps.trim();
  if (!trimmed) return 0;
  // Ignore timed entries like "45s" or "1:30"
  if (/^\d+\s*(?:s|sec|secs|m|min|mins)\b/i.test(trimmed) || /^\d+:\d+$/.test(trimmed)) {
    return 0;
  }
  const match = trimmed.match(/(\d+)/);
  if (!match) return 0;
  const n = parseInt(match[1], 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Epley 1RM formula: weight * (1 + reps / 30).
 * For 1 rep, returns exact weight. For 0 reps/weight, returns 0.
 */
export function calculateEpley1RM(weightKg: number, reps: number): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return 0;
  if (!Number.isFinite(reps) || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  const cappedReps = Math.min(30, reps);
  return Math.round(weightKg * (1 + cappedReps / 30) * 10) / 10;
}

function getSetMaxReps(set: CompletedSet): number {
  if (set.isUnilateral && (set.repsLeft || set.repsRight)) {
    return Math.max(
      parseNumericReps(set.repsLeft),
      parseNumericReps(set.repsRight)
    );
  }
  return parseNumericReps(set.reps);
}

export interface DetectedPRResult {
  updatedPRs: Record<string, ExercisePR>;
  newPRExerciseIds: string[];
  newPRExerciseNames: string[];
}

export function detectNewPRs(
  log: Pick<WorkoutLog, 'completedAt' | 'entries'>,
  existingPRs: Record<string, ExercisePR>
): DetectedPRResult {
  const updatedPRs: Record<string, ExercisePR> = { ...existingPRs };
  const newPRExerciseIds: string[] = [];
  const newPRExerciseNames: string[] = [];
  const seenInLog = new Set<string>();

  for (const entry of log.entries) {
    const prev = updatedPRs[entry.exerciseId];
    let bestWeight = prev?.maxWeightKg ?? 0;
    let bestReps = prev?.maxReps ?? 0;
    let best1RM = prev?.estimated1RM ?? 0;
    let improved = false;

    for (const set of entry.sets) {
      if (!set.completed) continue;
      const reps = getSetMaxReps(set);
      const effectiveKg = computeEffectiveLoadKg(
        set.weight ?? 0,
        set.weightMode,
        set.strapWeightKg
      );
      const e1rm = calculateEpley1RM(effectiveKg, reps);

      if (effectiveKg > bestWeight) {
        bestWeight = effectiveKg;
        improved = true;
      }
      if (reps > bestReps && effectiveKg >= (prev?.maxWeightKg ?? 0)) {
        bestReps = reps;
        improved = true;
      } else if (!prev && reps > bestReps) {
        bestReps = reps;
        improved = true;
      }
      if (e1rm > best1RM) {
        best1RM = e1rm;
        improved = true;
      }
    }

    if (improved) {
      updatedPRs[entry.exerciseId] = {
        exerciseId: entry.exerciseId,
        maxWeightKg: Math.round(bestWeight * 10) / 10,
        maxReps: bestReps,
        estimated1RM: Math.round(best1RM * 10) / 10,
        achievedAt: log.completedAt,
      };
      if (!seenInLog.has(entry.exerciseId)) {
        seenInLog.add(entry.exerciseId);
        // Only celebrate as a "NEW PR" if beating a prior record or logging a weighted set
        if (prev || bestWeight > 0) {
          newPRExerciseIds.push(entry.exerciseId);
          newPRExerciseNames.push(entry.exerciseName);
        }
      }
    }
  }

  return { updatedPRs, newPRExerciseIds, newPRExerciseNames };
}

function getTotalVolumeKg(logs: WorkoutLog[]): number {
  let total = 0;
  for (const log of logs) {
    for (const entry of log.entries) {
      for (const set of entry.sets) {
        if (!set.completed) continue;
        const effectiveKg = computeEffectiveLoadKg(
          set.weight ?? 0,
          set.weightMode,
          set.strapWeightKg
        );
        const reps = set.isUnilateral
          ? parseNumericReps(set.repsLeft) + parseNumericReps(set.repsRight)
          : parseNumericReps(set.reps);
        if (effectiveKg > 0 && reps > 0) {
          total += effectiveKg * reps;
        }
      }
    }
  }
  return Math.round(total);
}

function getLongestStreakDays(logs: WorkoutLog[]): number {
  const days = new Set<string>();
  for (const log of logs) {
    const dt = new Date(log.completedAt);
    if (Number.isNaN(dt.getTime())) continue;
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    days.add(key);
  }
  const sorted = Array.from(days).sort();
  if (sorted.length === 0) return 0;
  let longest = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = new Date(`${sorted[i - 1]}T00:00:00`);
    const curr = new Date(`${sorted[i]}T00:00:00`);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
    if (diffDays === 1) {
      current += 1;
      if (current > longest) longest = current;
    } else if (diffDays > 1) {
      current = 1;
    }
  }
  return longest;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'ach-first-workout',
    title: 'First Rep',
    description: 'Complete your first logged workout.',
    icon: 'zap',
    target: 1,
    unit: 'workout',
    getProgress: (s) => s.logs.length,
  },
  {
    id: 'ach-ten-workouts',
    title: 'Kaizen Regular',
    description: 'Complete 10 total workouts.',
    icon: 'dumbbell',
    target: 10,
    unit: 'workouts',
    getProgress: (s) => s.logs.length,
  },
  {
    id: 'ach-twenty-five-workouts',
    title: 'Iron Habit',
    description: 'Complete 25 total workouts.',
    icon: 'award',
    target: 25,
    unit: 'workouts',
    getProgress: (s) => s.logs.length,
  },
  {
    id: 'ach-streak-7',
    title: '7-Day Streak',
    description: 'Train 7 consecutive days.',
    icon: 'flame',
    target: 7,
    unit: 'days',
    getProgress: (s) => getLongestStreakDays(s.logs),
  },
  {
    id: 'ach-pr-breaker',
    title: 'PR Breaker',
    description: 'Set personal records on 5 different exercises.',
    icon: 'trophy',
    target: 5,
    unit: 'PRs',
    getProgress: (s) =>
      Object.values(s.exercisePRs).filter((pr) => pr.maxWeightKg > 0).length,
  },
  {
    id: 'ach-volume-10k',
    title: 'Volume Titan',
    description: 'Lift 10,000 kg of cumulative volume.',
    icon: 'dumbbell',
    target: 10000,
    unit: 'kg',
    getProgress: (s) => getTotalVolumeKg(s.logs),
  },
  {
    id: 'ach-steps-10k',
    title: '10K Steps Club',
    description: 'Reach 10,000 steps in a single day.',
    icon: 'footprints',
    target: 10000,
    unit: 'steps',
    getProgress: (s) =>
      s.stepEntries.reduce((max, e) => Math.max(max, e.steps), 0),
  },
  {
    id: 'ach-outdoor-explorer',
    title: 'Outdoor Explorer',
    description: 'Record 3 outdoor GPS runs or walks.',
    icon: 'map',
    target: 3,
    unit: 'routes',
    getProgress: (s) => s.outdoorRoutes.length,
  },
  {
    id: 'ach-nutrition-logger',
    title: 'Macro Master',
    description: 'Log 15 meals or food entries.',
    icon: 'utensils',
    target: 15,
    unit: 'meals',
    getProgress: (s) => s.calorieLogs.length,
  },
];

export function evaluateAchievements(
  state: Pick<
    FitnessState,
    'logs' | 'stepEntries' | 'outdoorRoutes' | 'calorieLogs' | 'exercisePRs'
  >,
  currentlyUnlocked: UnlockedAchievement[]
): {
  unlocked: UnlockedAchievement[];
  newlyUnlocked: AchievementDefinition[];
} {
  const unlockedIds = new Set(currentlyUnlocked.map((u) => u.id));
  const nextUnlocked = [...currentlyUnlocked];
  const newlyUnlocked: AchievementDefinition[] = [];
  const now = new Date().toISOString();

  for (const def of ACHIEVEMENTS) {
    if (unlockedIds.has(def.id)) continue;
    const progress = def.getProgress(state);
    if (progress >= def.target) {
      nextUnlocked.push({ id: def.id, unlockedAt: now });
      unlockedIds.add(def.id);
      newlyUnlocked.push(def);
    }
  }

  return { unlocked: nextUnlocked, newlyUnlocked };
}
