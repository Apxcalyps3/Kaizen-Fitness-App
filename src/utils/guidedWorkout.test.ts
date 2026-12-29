import { describe, expect, it } from 'vitest';
import {
  type ActiveExerciseState,
  buildGuidedStages,
  findFirstIncompleteStageIndex,
  getNextStageIndex,
  getPrevStageIndex,
  getUpNextWorkStage,
  parseSetTarget,
} from './guidedWorkout';

function makeEntry(overrides: Partial<ActiveExerciseState> = {}): ActiveExerciseState {
  return {
    exerciseId: 'ex-1',
    exerciseName: 'Jump Squats',
    formTip: 'Land softly.',
    formGifUrl: '/exercises/ex-jump-squats.gif',
    primaryMuscles: ['quads'],
    secondaryMuscles: ['glutes'],
    restSeconds: 60,
    targetReps: '10',
    sets: [
      { setNumber: 1, reps: '10', completed: false },
      { setNumber: 2, reps: '10', completed: false },
    ],
    ...overrides,
  };
}

describe('parseSetTarget', () => {
  it('parses second-based timed targets', () => {
    expect(parseSetTarget('45s')).toMatchObject({ mode: 'timed', durationSeconds: 45 });
    expect(parseSetTarget('30 sec')).toMatchObject({ mode: 'timed', durationSeconds: 30 });
    expect(parseSetTarget('60 seconds')).toMatchObject({ mode: 'timed', durationSeconds: 60 });
  });

  it('parses MM:SS and minute-based timed targets', () => {
    expect(parseSetTarget('1:30')).toMatchObject({ mode: 'timed', durationSeconds: 90 });
    expect(parseSetTarget('02:05')).toMatchObject({ mode: 'timed', durationSeconds: 125 });
    expect(parseSetTarget('1.5 min')).toMatchObject({ mode: 'timed', durationSeconds: 90 });
  });

  it('parses rep counts, rep ranges, and unbounded text targets', () => {
    expect(parseSetTarget('10')).toMatchObject({
      mode: 'reps',
      minReps: 10,
      maxReps: 10,
      targetReps: 10,
    });
    expect(parseSetTarget('8-12')).toMatchObject({
      mode: 'reps',
      minReps: 8,
      maxReps: 12,
      targetReps: 12,
    });
    expect(parseSetTarget('12 each')).toMatchObject({
      mode: 'reps',
      minReps: 12,
      maxReps: 12,
      targetReps: 12,
    });
    const amrap = parseSetTarget('AMRAP');
    expect(amrap.mode).toBe('reps');
    expect(amrap.targetReps).toBeUndefined();
    expect(amrap.raw).toBe('AMRAP');
  });
});

describe('buildGuidedStages', () => {
  it('flattens multiple exercises with alternating work and rest and omits trailing rest', () => {
    const entries: ActiveExerciseState[] = [
      makeEntry({
        exerciseId: 'ex-squats',
        exerciseName: 'Jump Squats',
        restSeconds: 60,
        sets: [
          { setNumber: 1, reps: '10', completed: false },
          { setNumber: 2, reps: '10', completed: false },
        ],
      }),
      makeEntry({
        exerciseId: 'ex-plank',
        exerciseName: 'Hollow Body Hold',
        restSeconds: 45,
        targetReps: '30s',
        sets: [{ setNumber: 1, reps: '30s', completed: false }],
      }),
    ];

    const stages = buildGuidedStages(entries);
    expect(stages.map((s) => s.type)).toEqual(['work', 'rest', 'work', 'rest', 'work']);
    expect(stages[0].exerciseNumber).toBe(1);
    expect(stages[0].totalExercises).toBe(2);
    expect(stages[1].restSeconds).toBe(60);
    expect(stages[1].nextWorkStageIndex).toBe(2);
    expect(stages[3].restSeconds).toBe(60);
    expect(stages[3].nextWorkStageIndex).toBe(4);
    expect(stages[4].target).toMatchObject({ mode: 'timed', durationSeconds: 30 });
    expect(stages[4].exerciseName).toBe('Hollow Body Hold');
  });

  it('skips rest stages when restSeconds is 0', () => {
    const entries: ActiveExerciseState[] = [
      makeEntry({
        restSeconds: 0,
        sets: [
          { setNumber: 1, reps: '10', completed: false },
          { setNumber: 2, reps: '10', completed: false },
        ],
      }),
    ];
    const stages = buildGuidedStages(entries);
    expect(stages.map((s) => s.type)).toEqual(['work', 'work']);
  });
});

describe('guided stage navigation helpers', () => {
  const entries: ActiveExerciseState[] = [
    makeEntry({
      exerciseId: 'ex-1',
      exerciseName: 'Jump Squats',
      restSeconds: 60,
      sets: [
        { setNumber: 1, reps: '10', completed: true },
        { setNumber: 2, reps: '10', completed: false },
      ],
    }),
    makeEntry({
      exerciseId: 'ex-2',
      exerciseName: 'Hollow Body Hold',
      restSeconds: 30,
      sets: [{ setNumber: 1, reps: '30s', completed: false }],
    }),
  ];
  const stages = buildGuidedStages(entries);

  it('finds the first incomplete work stage', () => {
    expect(findFirstIncompleteStageIndex(stages)).toBe(2);
  });

  it('advances and rewinds cleanly within bounds', () => {
    expect(getNextStageIndex(stages, 0)).toBe(1);
    expect(getNextStageIndex(stages, stages.length - 1)).toBeNull();
    expect(getPrevStageIndex(stages, 0)).toBe(0);
    expect(getPrevStageIndex(stages, 3)).toBe(2);
  });

  it('resolves the up-next work stage from both rest and work stages', () => {
    const upNextFromRest = getUpNextWorkStage(stages, 1);
    expect(upNextFromRest?.exerciseName).toBe('Jump Squats');
    expect(upNextFromRest?.setNumber).toBe(2);

    const upNextFromWork = getUpNextWorkStage(stages, 2);
    expect(upNextFromWork?.exerciseName).toBe('Hollow Body Hold');

    expect(getUpNextWorkStage(stages, stages.length - 1)).toBeNull();
  });

  it('omits skipped exercises when building guided stages', () => {
    const withSkipped = [
      makeEntry({
        exerciseId: 'ex-1',
        exerciseName: 'Skipped Move',
        skipped: true,
        sets: [{ setNumber: 1, reps: '10', completed: false }],
      }),
      makeEntry({
        exerciseId: 'ex-2',
        exerciseName: 'Active Move',
        sets: [{ setNumber: 1, reps: '12', completed: false }],
      }),
    ];
    const filteredStages = buildGuidedStages(withSkipped);
    expect(filteredStages).toHaveLength(1);
    expect(filteredStages[0].exerciseName).toBe('Active Move');
    expect(filteredStages[0].totalExercises).toBe(1);
    expect(filteredStages[0].exerciseNumber).toBe(1);
  });
});
