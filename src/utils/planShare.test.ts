import { describe, expect, it } from 'vitest';
import type { Exercise, WorkoutPlan } from '../types/workout';
import {
  EXERCISE_LIBRARY_TYPE,
  SHARED_PLAN_SCHEMA_VERSION,
  SHARED_PLAN_TYPE,
  buildImportPlanTemplate,
  buildPlanExportFilename,
  exportExerciseLibraryToJson,
  exportPlanToJson,
  parseImportedPlanJson,
} from './planShare';

const builtInEx: Exercise = {
  id: 'ex-bench',
  name: 'Barbell Bench Press',
  muscleGroup: 'Chest',
  equipment: 'Barbell',
  trainingStyle: 'Strength',
  difficulty: 'Intermediate',
  formTip: 'Keep shoulder blades retracted.',
  primaryMuscles: ['chest'],
  isCustom: false,
};

const customEx: Exercise = {
  id: 'ex-custom-1',
  name: 'Cable Viking Press',
  muscleGroup: 'Shoulders',
  equipment: 'Cable',
  trainingStyle: 'Strength',
  difficulty: 'Intermediate',
  formTip: 'Drive straight overhead.',
  primaryMuscles: ['front_delts'],
  isCustom: true,
};

const unusedCustomEx: Exercise = {
  id: 'ex-custom-unused',
  name: 'Unused Custom Lift',
  muscleGroup: 'Arms',
  equipment: 'Dumbbell',
  trainingStyle: 'Strength',
  difficulty: 'Beginner',
  formTip: 'Keep elbows pinned.',
  primaryMuscles: ['biceps'],
  isCustom: true,
};

const samplePlan: WorkoutPlan = {
  id: 'plan-original',
  name: 'Upper Power',
  description: 'Heavy chest and shoulders',
  scheduledDays: ['Mon', 'Thu'],
  exercises: [
    {
      id: 'pe-1',
      exerciseId: 'ex-bench',
      sets: 4,
      reps: '6-8',
      restSeconds: 120,
    },
    {
      id: 'pe-2',
      exerciseId: 'ex-custom-1',
      sets: 3,
      reps: '10',
      restSeconds: 90,
    },
  ],
  isActive: true,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('planShare', () => {
  it('builds a clean slug filename', () => {
    expect(buildPlanExportFilename('Upper Power (A/B)')).toBe(
      'kaizen-plan-upper-power-a-b.json'
    );
    expect(buildPlanExportFilename('   ')).toBe('kaizen-plan.json');
  });

  it('exports a versioned payload bundling only referenced custom exercises', () => {
    const res = exportPlanToJson(samplePlan, [
      builtInEx,
      customEx,
      unusedCustomEx,
    ]);

    expect(res.payload.type).toBe(SHARED_PLAN_TYPE);
    expect(res.payload.schemaVersion).toBe(SHARED_PLAN_SCHEMA_VERSION);
    expect(res.customExercisesCount).toBe(1);
    expect(res.payload.customExercises).toHaveLength(1);
    expect(res.payload.customExercises[0].id).toBe('ex-custom-1');
    expect(res.filename).toBe('kaizen-plan-upper-power.json');
    expect(JSON.parse(res.json).plan.name).toBe('Upper Power');
  });

  it('imports a valid plan with fresh IDs and adds new custom exercises', () => {
    const exported = exportPlanToJson(samplePlan, [builtInEx, customEx]);
    const parsed = parseImportedPlanJson(exported.json, [builtInEx], []);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.plan.id).not.toBe(samplePlan.id);
    expect(parsed.plan.exercises[0].id).not.toBe('pe-1');
    expect(parsed.plan.name).toBe('Upper Power');
    expect(parsed.renamedFrom).toBeUndefined();
    expect(parsed.newCustomExercises).toHaveLength(1);
    expect(parsed.newCustomExercises[0].name).toBe('Cable Viking Press');
    expect(parsed.reusedCustomExercisesCount).toBe(0);
  });

  it('deduplicates custom exercises by normalized name and remaps exerciseId', () => {
    const exported = exportPlanToJson(samplePlan, [builtInEx, customEx]);
    const existingWithDifferentId: Exercise = {
      ...customEx,
      id: 'ex-local-viking',
      name: '  cable viking press ',
    };

    const parsed = parseImportedPlanJson(
      exported.json,
      [builtInEx, existingWithDifferentId],
      [samplePlan]
    );

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.newCustomExercises).toHaveLength(0);
    expect(parsed.reusedCustomExercisesCount).toBe(1);
    expect(parsed.plan.exercises[1].exerciseId).toBe('ex-local-viking');
    expect(parsed.plan.name).toBe('Upper Power (Imported)');
    expect(parsed.renamedFrom).toBe('Upper Power');
  });

  it('rejects malformed JSON, unsupported formats, empty plans, and invalid sets', () => {
    expect(parseImportedPlanJson('', []).ok).toBe(false);
    expect(parseImportedPlanJson('{not json', []).ok).toBe(false);

    const wrongType = parseImportedPlanJson(
      JSON.stringify({ type: 'other-app', schemaVersion: 1, plan: samplePlan }),
      []
    );
    expect(wrongType.ok).toBe(false);
    if (!wrongType.ok) expect(wrongType.error).toMatch(/kaizen-plan/i);

    const wrongVersion = parseImportedPlanJson(
      JSON.stringify({
        type: SHARED_PLAN_TYPE,
        schemaVersion: 99,
        plan: samplePlan,
      }),
      []
    );
    expect(wrongVersion.ok).toBe(false);

    const emptyExercises = parseImportedPlanJson(
      JSON.stringify({
        type: SHARED_PLAN_TYPE,
        schemaVersion: 1,
        plan: { ...samplePlan, exercises: [] },
      }),
      []
    );
    expect(emptyExercises.ok).toBe(false);

    const badSets = parseImportedPlanJson(
      JSON.stringify({
        type: SHARED_PLAN_TYPE,
        schemaVersion: 1,
        plan: {
          ...samplePlan,
          exercises: [{ ...samplePlan.exercises[0], sets: 0 }],
        },
      }),
      []
    );
    expect(badSets.ok).toBe(false);
    if (!badSets.ok) expect(badSets.error).toMatch(/sets/i);
  });

  it('builds a valid import plan template that round-trips cleanly', () => {
    const template = buildImportPlanTemplate();
    expect(template.filename).toBe('kaizen-plan-template.json');
    expect(template.payload.type).toBe(SHARED_PLAN_TYPE);
    expect(template.payload.schemaVersion).toBe(SHARED_PLAN_SCHEMA_VERSION);
    expect(template.customExercisesCount).toBe(1);

    const parsed = parseImportedPlanJson(template.json, [], []);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.plan.name).toBe('Sample Push Template');
    expect(parsed.plan.exercises).toHaveLength(2);
    expect(parsed.newCustomExercises).toHaveLength(1);
    expect(parsed.plan.exercises[0].exerciseId).toBe('ex-bench-press');
  });

  it('exports the exercise library sorted by muscle group then name with counts', () => {
    const res = exportExerciseLibraryToJson([customEx, builtInEx]);
    expect(res.filename).toBe('kaizen-exercise-library.json');
    expect(res.payload.type).toBe(EXERCISE_LIBRARY_TYPE);
    expect(res.payload.schemaVersion).toBe(SHARED_PLAN_SCHEMA_VERSION);
    expect(res.totalCount).toBe(2);
    expect(res.customCount).toBe(1);
    expect(res.payload.exercises.map((e) => e.id)).toEqual([
      'ex-bench',
      'ex-custom-1',
    ]);
    expect(res.payload.exercises[0].isCustom).toBe(false);
    expect(res.payload.exercises[1].isCustom).toBe(true);
  });
});
