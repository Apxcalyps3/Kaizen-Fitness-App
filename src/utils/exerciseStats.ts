import type { Exercise, WorkoutLog } from '../types/workout';

export interface ExerciseStats {
  bestWeight?: number;
  bestSet?: {
    weight?: number;
    reps: number;
    rawReps: string;
  };
  lastTrainedAt?: string;
  totalCompletedSets: number;
}

export function computeExerciseStats(
  exerciseId: string,
  logs: WorkoutLog[]
): ExerciseStats {
  let bestWeight: number | undefined;
  let bestSet: ExerciseStats['bestSet'];
  let bestWeightedVolume = -1;
  let bestBodyweightReps = -1;
  let lastTrainedAt: string | undefined;
  let totalCompletedSets = 0;

  for (const log of logs) {
    const matchingEntries = log.entries.filter((e) => e.exerciseId === exerciseId);
    if (matchingEntries.length === 0) continue;

    let hadCompletedSetInLog = false;

    for (const entry of matchingEntries) {
      for (const s of entry.sets) {
        if (!s.completed) continue;
        hadCompletedSetInLog = true;
        totalCompletedSets += 1;

        const parsedReps = parseFloat(s.reps);
        const numericReps = Number.isFinite(parsedReps) && parsedReps > 0 ? parsedReps : 0;
        const hasWeight = typeof s.weight === 'number' && Number.isFinite(s.weight) && s.weight > 0;

        if (hasWeight && s.weight !== undefined) {
          if (bestWeight === undefined || s.weight > bestWeight) {
            bestWeight = s.weight;
          }
          const volume = s.weight * (numericReps > 0 ? numericReps : 1);
          if (volume > bestWeightedVolume) {
            bestWeightedVolume = volume;
            bestSet = {
              weight: s.weight,
              reps: numericReps,
              rawReps: s.reps,
            };
          }
        } else if (bestWeightedVolume < 0 && numericReps > bestBodyweightReps) {
          bestBodyweightReps = numericReps;
          bestSet = {
            reps: numericReps,
            rawReps: s.reps,
          };
        }
      }
    }

    if (hadCompletedSetInLog) {
      if (!lastTrainedAt || log.completedAt > lastTrainedAt) {
        lastTrainedAt = log.completedAt;
      }
    }
  }

  return {
    bestWeight,
    bestSet,
    lastTrainedAt,
    totalCompletedSets,
  };
}

export function findSimilarExercises(
  target: Exercise,
  allExercises: Exercise[],
  limit = 6
): Exercise[] {
  const targetBase = target.baseMovement?.trim().toLowerCase();
  const targetPrimary = new Set(target.primaryMuscles);
  const targetSecondary = new Set(target.secondaryMuscles ?? []);

  const scored: { exercise: Exercise; score: number }[] = [];

  for (const ex of allExercises) {
    if (ex.id === target.id) continue;

    let score = 0;

    if (targetBase && ex.baseMovement?.trim().toLowerCase() === targetBase) {
      score += 100;
    }

    for (const m of ex.primaryMuscles) {
      if (targetPrimary.has(m)) score += 20;
    }

    if (ex.muscleGroup === target.muscleGroup) {
      score += 10;
    }

    for (const m of ex.secondaryMuscles ?? []) {
      if (targetSecondary.has(m)) score += 5;
    }

    if (score > 0) {
      scored.push({ exercise: ex, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.exercise.name.localeCompare(b.exercise.name));
  return scored.slice(0, Math.max(0, limit)).map((item) => item.exercise);
}
