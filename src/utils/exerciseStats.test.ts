import { describe, expect, it } from 'vitest';
import type { Exercise, WorkoutLog } from '../types/workout';
import { computeExerciseStats, findSimilarExercises } from './exerciseStats';

function makeExercise(overrides: Partial<Exercise> & Pick<Exercise, 'id' | 'name'>): Exercise {
  return {
    muscleGroup: 'Chest',
    equipment: 'Barbell',
    trainingStyle: 'Strength',
    difficulty: 'Intermediate',
    formTip: 'Keep control.',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps'],
    ...overrides,
  };
}

describe('computeExerciseStats', () => {
  it('returns empty stats when no completed sets exist', () => {
    const stats = computeExerciseStats('ex-bench', []);
    expect(stats.bestWeight).toBeUndefined();
    expect(stats.bestSet).toBeUndefined();
    expect(stats.lastTrainedAt).toBeUndefined();
    expect(stats.totalCompletedSets).toBe(0);
  });

  it('ignores incomplete sets and computes best weight, best set, and last trained date', () => {
    const logs: WorkoutLog[] = [
      {
        id: 'log-1',
        planId: 'p1',
        planName: 'Push A',
        startedAt: '2026-12-10T10:00:00.000Z',
        completedAt: '2026-12-10T10:40:00.000Z',
        durationSeconds: 2400,
        entries: [
          {
            exerciseId: 'ex-bench',
            exerciseName: 'Bench Press',
            sets: [
              { setNumber: 1, reps: '8', weight: 60, completed: true }, // vol 480
              { setNumber: 2, reps: '6', weight: 80, completed: true }, // vol 480
              { setNumber: 3, reps: '12', weight: 120, completed: false }, // ignored
            ],
          },
        ],
      },
      {
        id: 'log-2',
        planId: 'p1',
        planName: 'Push B',
        startedAt: '2026-12-20T10:00:00.000Z',
        completedAt: '2026-12-20T10:45:00.000Z',
        durationSeconds: 2700,
        entries: [
          {
            exerciseId: 'ex-bench',
            exerciseName: 'Bench Press',
            sets: [
              { setNumber: 1, reps: '10', weight: 70, completed: true }, // vol 700
              { setNumber: 2, reps: '3', weight: 85, completed: true }, // bestWeight 85
            ],
          },
        ],
      },
    ];

    const stats = computeExerciseStats('ex-bench', logs);
    expect(stats.totalCompletedSets).toBe(4);
    expect(stats.bestWeight).toBe(85);
    expect(stats.bestSet).toEqual({ weight: 70, reps: 10, rawReps: '10' });
    expect(stats.lastTrainedAt).toBe('2026-12-20T10:45:00.000Z');
  });

  it('tracks bodyweight-only best rep set when no weighted sets exist', () => {
    const logs: WorkoutLog[] = [
      {
        id: 'log-bw',
        planId: 'p1',
        planName: 'BW',
        startedAt: '2026-12-15T10:00:00.000Z',
        completedAt: '2026-12-15T10:30:00.000Z',
        durationSeconds: 1800,
        entries: [
          {
            exerciseId: 'ex-push-ups',
            exerciseName: 'Push-Ups',
            sets: [
              { setNumber: 1, reps: '15', completed: true },
              { setNumber: 2, reps: '22', completed: true },
              { setNumber: 3, reps: '30', completed: false },
            ],
          },
        ],
      },
    ];

    const stats = computeExerciseStats('ex-push-ups', logs);
    expect(stats.bestWeight).toBeUndefined();
    expect(stats.bestSet).toEqual({ reps: 22, rawReps: '22' });
    expect(stats.totalCompletedSets).toBe(2);
  });
});

describe('findSimilarExercises', () => {
  it('excludes self and prioritizes baseMovement matches before primary muscle overlap', () => {
    const bench = makeExercise({
      id: 'ex-bench',
      name: 'Barbell Bench Press',
      baseMovement: 'Bench Press',
      primaryMuscles: ['chest'],
    });
    const incline = makeExercise({
      id: 'ex-incline',
      name: 'Incline Dumbbell Press',
      baseMovement: 'Bench Press',
      primaryMuscles: ['chest', 'front_delts'],
    });
    const fly = makeExercise({
      id: 'ex-fly',
      name: 'Cable Fly',
      primaryMuscles: ['chest'],
    });
    const squat = makeExercise({
      id: 'ex-squat',
      name: 'Barbell Squat',
      muscleGroup: 'Legs',
      primaryMuscles: ['quads'],
      secondaryMuscles: ['glutes'],
    });

    const similar = findSimilarExercises(bench, [bench, squat, fly, incline], 6);
    expect(similar.map((e) => e.id)).toEqual(['ex-incline', 'ex-fly']);
  });
});
