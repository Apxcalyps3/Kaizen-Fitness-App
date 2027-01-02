import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FitnessProvider, STORAGE_KEY, useFitnessStore } from './useFitnessStore';
import { EXERCISE_GUIDES } from '../data/exerciseGuides';
import { EQUIPMENT_LIST, TRAINING_STYLES } from '../types/workout';
import {
  calculateBmi,
  calculateNutritionTargets,
  getBmiCategory,
} from '../utils/nutrition';

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <FitnessProvider>{children}</FitnessProvider>
);

describe('useFitnessStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('seeds 196 curated exercises with guides, difficulty, equipment, training styles, muscles & smooth verified form GIFs (<=250ms) and 4 starter plans', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    expect(result.current.exercises.length).toBe(196);
    expect(result.current.plans.length).toBe(4);
    expect(result.current.settings.weightUnit).toBe('kg');
    expect(result.current.settings.theme).toBe('dark');
    expect(result.current.favoriteExerciseIds).toEqual([]);

    const seenIds = new Set<string>();
    const guideKeys = Object.keys(EXERCISE_GUIDES);
    for (const ex of result.current.exercises) {
      expect(seenIds.has(ex.id)).toBe(false);
      seenIds.add(ex.id);
      expect(EXERCISE_GUIDES[ex.id]).toBeDefined();
      expect(ex.primaryMuscles.length).toBeGreaterThan(0);
      expect(ex.formGifUrl).toBe(`/exercises/${ex.id}.gif`);
      const gifPath = path.resolve(
        process.cwd(),
        'public',
        'exercises',
        `${ex.id}.gif`
      );
      expect(fs.existsSync(gifPath)).toBe(true);
      const buf = fs.readFileSync(gifPath);
      expect(buf.subarray(0, 4).toString('ascii')).toBe('GIF8');
      for (let i = 0; i < buf.length - 7; i++) {
        if (
          buf[i] === 0x21 &&
          buf[i + 1] === 0xf9 &&
          buf[i + 2] === 0x04 &&
          buf[i + 7] === 0x00
        ) {
          const delayMs = buf.readUInt16LE(i + 4) * 10;
          expect(delayMs).toBeLessThanOrEqual(250);
        }
      }
      expect(ex.steps?.length).toBeGreaterThanOrEqual(3);
      expect(Boolean(ex.commonMistake?.trim())).toBe(true);
      expect(EQUIPMENT_LIST).toContain(ex.equipment);
      expect(TRAINING_STYLES).toContain(ex.trainingStyle);
      expect(['Beginner', 'Intermediate', 'Advanced']).toContain(ex.difficulty);
    }

    // Zero orphaned entries in EXERCISE_GUIDES
    expect(guideKeys.length).toBe(seenIds.size);
    for (const key of guideKeys) {
      expect(seenIds.has(key)).toBe(true);
    }

    // Verify newly added calisthenics, push-up & skill staples exist with GIFs
    expect(result.current.getExerciseById('ex-sissy-squat')?.formGifUrl).toBe(
      '/exercises/ex-sissy-squat.gif'
    );
    expect(result.current.getExerciseById('ex-cossack-squat')?.formGifUrl).toBe(
      '/exercises/ex-cossack-squat.gif'
    );
    expect(result.current.getExerciseById('ex-zottman-curl')?.formGifUrl).toBe(
      '/exercises/ex-zottman-curl.gif'
    );
    expect(result.current.getExerciseById('ex-barbell-good-morning')?.formGifUrl).toBe(
      '/exercises/ex-barbell-good-morning.gif'
    );
    expect(result.current.getExerciseById('ex-wide-push-ups')?.formGifUrl).toBe(
      '/exercises/ex-wide-push-ups.gif'
    );
    expect(result.current.getExerciseById('ex-knee-push-ups')?.formGifUrl).toBe(
      '/exercises/ex-knee-push-ups.gif'
    );
    expect(result.current.getExerciseById('ex-one-arm-push-ups')?.formGifUrl).toBe(
      '/exercises/ex-one-arm-push-ups.gif'
    );
    expect(result.current.getExerciseById('ex-full-planche')?.formGifUrl).toBe(
      '/exercises/ex-full-planche.gif'
    );
    expect(result.current.getExerciseById('ex-straddle-planche')?.formGifUrl).toBe(
      '/exercises/ex-straddle-planche.gif'
    );
    expect(result.current.getExerciseById('ex-full-planche-push-up')?.formGifUrl).toBe(
      '/exercises/ex-full-planche-push-up.gif'
    );
    expect(result.current.getExerciseById('ex-back-lever')?.formGifUrl).toBe(
      '/exercises/ex-back-lever.gif'
    );
    expect(result.current.getExerciseById('ex-human-flag')?.formGifUrl).toBe(
      '/exercises/ex-human-flag.gif'
    );
    expect(result.current.getExerciseById('ex-bodyweight-russian-twist')?.equipment).toBe(
      'Bodyweight'
    );
    expect(result.current.getExerciseById('ex-decline-barbell-bench')?.formGifUrl).toBe(
      '/exercises/ex-decline-barbell-bench.gif'
    );
    expect(result.current.getExerciseById('ex-turkish-get-up')?.equipment).toBe(
      'Kettlebell'
    );
    expect(result.current.getExerciseById('ex-seated-glute-stretch')?.trainingStyle).toBe(
      'Mobility'
    );
    expect(result.current.getExerciseById('ex-parallette-tuck-planche')?.name).toBe(
      'Frog Planche'
    );
    expect(result.current.getExerciseById('ex-explosive-pull-ups')?.name).toBe(
      'Kipping Ring Muscle-Up'
    );
    expect(result.current.getExerciseById('ex-explosive-pull-ups')?.equipment).toBe(
      'Rings / Straps'
    );
    expect(result.current.getExerciseById('ex-muscle-ups')?.name).toBe(
      'Ring Muscle-Ups'
    );
    expect(result.current.getExerciseById('ex-l-sit-hold')?.name).toBe(
      'Floor L-Sit Hold'
    );
    expect(result.current.getExerciseById('ex-russian-twist')?.name).toBe(
      'Weighted Russian Twist'
    );

    // Verify re-tagged and newly added equipment categories & Mobility style
    expect(result.current.getExerciseById('ex-pull-ups')?.equipment).toBe(
      'Pull-Up Bar'
    );
    expect(result.current.getExerciseById('ex-chest-dips')?.equipment).toBe(
      'Parallel Bars'
    );
    expect(result.current.getExerciseById('ex-weighted-pull-ups')?.equipment).toBe(
      'Grip / Weighted'
    );
    expect(result.current.getExerciseById('ex-depth-jumps')?.equipment).toBe(
      'Bodyweight'
    );
    expect(result.current.getExerciseById('ex-ab-wheel-rollout')?.equipment).toBe(
      'Home / Mobility'
    );
    expect(result.current.getExerciseById('ex-band-pull-aparts')?.equipment).toBe(
      'Resistance Band'
    );
    expect(result.current.getExerciseById('ex-ring-rows')?.equipment).toBe(
      'Rings / Straps'
    );
    expect(result.current.getExerciseById('ex-med-ball-slams')?.equipment).toBe(
      'Medicine / Swiss Ball'
    );
    expect(result.current.getExerciseById('ex-foam-roller-thoracic')?.trainingStyle).toBe(
      'Mobility'
    );
    expect(result.current.getExerciseById('ex-roller-shoulder-retractor')?.trainingStyle).toBe(
      'Mobility'
    );
    expect(result.current.getExerciseById('ex-archer-pull-ups')?.formGifUrl).toBe(
      '/exercises/ex-archer-pull-ups.gif'
    );
    expect(result.current.getExerciseById('ex-ski-erg')?.formGifUrl).toBe(
      '/exercises/ex-ski-erg.gif'
    );

    expect(result.current.getExerciseById('ex-kb-snatch')?.difficulty).toBe(
      'Advanced'
    );
    expect(result.current.getExerciseById('ex-barbell-hip-thrust')?.muscleGroup).toBe(
      'Legs'
    );
    expect(result.current.getExerciseById('ex-pallof-press')?.muscleGroup).toBe(
      'Core'
    );
    expect(result.current.getExerciseById('ex-pallof-press')?.equipment).toBe(
      'Resistance Band'
    );
    expect(result.current.getExerciseById('ex-battle-ropes')?.muscleGroup).toBe(
      'Cardio'
    );
    expect(
      result.current.plans.some((p) => p.name === 'Push/Pull Superset Express')
    ).toBe(true);

    expect(
      result.current.exercises.some((ex) => ex.difficulty === 'Beginner')
    ).toBe(true);
    expect(
      result.current.exercises.some((ex) => ex.difficulty === 'Advanced')
    ).toBe(true);
    expect(
      result.current.exercises.filter((ex) => ex.baseMovement === 'Squat').length
    ).toBeGreaterThanOrEqual(5);
    expect(
      result.current.plans.some((p) => p.name === 'Bodyweight & Plyo Conditioning')
    ).toBe(true);
  });

  it('creates, updates (sets/reps/reorder), duplicates, and deletes a workout plan', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });

    let createdId = '';
    act(() => {
      const plan = result.current.createPlan({
        name: 'Push Day',
        description: 'Chest, shoulders, triceps',
        scheduledDays: ['Mon', 'Thu'],
        exercises: [
          {
            id: 'pe-1',
            exerciseId: 'ex-bench-press',
            sets: 4,
            reps: '6-8',
            weight: 60,
            restSeconds: 120,
          },
          {
            id: 'pe-2',
            exerciseId: 'ex-lateral-raise',
            sets: 3,
            reps: '12-15',
            weight: 8,
            restSeconds: 60,
          },
        ],
      });
      createdId = plan.id;
    });

    const created = result.current.plans.find((p) => p.id === createdId);
    expect(created?.name).toBe('Push Day');
    expect(created?.exercises).toHaveLength(2);
    expect(created?.exercises[0].sets).toBe(4);
    expect(created?.exercises[0].reps).toBe('6-8');

    // Update sets, reps, and reorder exercises
    act(() => {
      result.current.updatePlan(createdId, {
        name: 'Push Day Heavy',
        scheduledDays: ['Mon'],
        exercises: [
          { ...created!.exercises[1], sets: 4, reps: '15' },
          { ...created!.exercises[0], sets: 5, reps: '5' },
        ],
      });
    });

    const updated = result.current.plans.find((p) => p.id === createdId);
    expect(updated?.name).toBe('Push Day Heavy');
    expect(updated?.exercises[0].exerciseId).toBe('ex-lateral-raise');
    expect(updated?.exercises[0].sets).toBe(4);
    expect(updated?.exercises[1].exerciseId).toBe('ex-bench-press');
    expect(updated?.exercises[1].sets).toBe(5);
    expect(updated?.exercises[1].reps).toBe('5');

    // Duplicate
    let copyId = '';
    act(() => {
      const copy = result.current.duplicatePlan(createdId);
      copyId = copy?.id ?? '';
    });
    expect(result.current.plans.some((p) => p.id === copyId)).toBe(true);

    // Delete
    act(() => {
      result.current.deletePlan(createdId);
      result.current.deletePlan(copyId);
    });
    expect(result.current.plans.some((p) => p.id === createdId)).toBe(false);
    expect(result.current.plans.some((p) => p.id === copyId)).toBe(false);
  });

  it('adds and deletes a custom exercise with muscles and optional GIF URL', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    const initialCount = result.current.exercises.length;

    let customId = '';
    act(() => {
      const ex = result.current.addCustomExercise({
        name: 'Bulgarian Split Squat',
        muscleGroup: 'Legs',
        equipment: 'Dumbbell',
        trainingStyle: 'Plyometrics',
        difficulty: 'Advanced',
        formTip: 'Keep front shin mostly vertical and drive through the mid-foot.',
        primaryMuscles: ['quads', 'glutes'],
        secondaryMuscles: ['hamstrings', 'quads'],
        formGifUrl: 'https://example.com/bss.gif',
      });
      customId = ex.id;
    });

    expect(result.current.exercises.length).toBe(initialCount + 1);
    const saved = result.current.getExerciseById(customId);
    expect(saved?.isCustom).toBe(true);
    expect(saved?.trainingStyle).toBe('Plyometrics');
    expect(saved?.difficulty).toBe('Advanced');
    expect(saved?.primaryMuscles).toEqual(['quads', 'glutes']);
    expect(saved?.secondaryMuscles).toEqual(['hamstrings']);
    expect(saved?.formGifUrl).toBe('https://example.com/bss.gif');

    act(() => {
      result.current.deleteCustomExercise(customId);
    });
    expect(result.current.getExerciseById(customId)).toBeUndefined();
  });

  it('hydrates legacy localStorage exercises with trainingStyle, muscles, GIFs, and appends new starters', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        exercises: [
          {
            id: 'ex-bench-press',
            name: 'Barbell Bench Press',
            muscleGroup: 'Chest',
            equipment: 'Barbell',
            formTip: 'Retract shoulder blades.',
          },
          {
            id: 'ex-pull-ups',
            name: 'Pull-Ups',
            muscleGroup: 'Back',
            equipment: 'Bodyweight',
            formTip: 'Pull chest to bar.',
          },
          {
            id: 'ex-wall-angels',
            name: 'Wall Angels',
            muscleGroup: 'Shoulders',
            equipment: 'Home / Mobility',
            formTip: 'Slide arms up the wall.',
          },
          {
            id: 'ex-rowing-machine',
            name: 'Rowing Machine',
            muscleGroup: 'Cardio',
            equipment: 'Machine',
            formTip: 'Drive with legs first.',
            formGifUrl: '/exercises/ex-rowing-machine.gif',
          },
          {
            id: 'ex-custom-old',
            name: 'Old Custom Move',
            muscleGroup: 'Back',
            equipment: 'Bodyweight',
            formTip: 'Pull steadily.',
            isCustom: true,
          },
        ],
        plans: [
          {
            id: 'plan-user-1',
            name: 'My Custom Plan',
            scheduledDays: ['Mon'],
            exercises: [],
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        logs: [],
        settings: {
          weightUnit: 'kg',
          defaultRestSeconds: 90,
          soundEnabled: true,
          hapticsEnabled: true,
        },
      })
    );

    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    const bench = result.current.getExerciseById('ex-bench-press');
    expect(bench?.trainingStyle).toBe('Strength');
    expect(bench?.difficulty).toBe('Intermediate');
    expect(bench?.baseMovement).toBe('Bench Press');
    expect(bench?.primaryMuscles).toEqual(['chest']);
    expect(bench?.secondaryMuscles).toEqual(['front_delts', 'triceps']);
    expect(bench?.formGifUrl).toBe('/exercises/ex-bench-press.gif');

    const legacyCustom = result.current.getExerciseById('ex-custom-old');
    expect(legacyCustom?.trainingStyle).toBe('Calisthenics');
    expect(legacyCustom?.difficulty).toBe('Intermediate');
    expect(legacyCustom?.primaryMuscles).toEqual(['lats', 'upper_back']);

    // Newly added Advanced & variation starters should be appended
    expect(result.current.getExerciseById('ex-kb-snatch')?.trainingStyle).toBe(
      'Plyometrics'
    );
    expect(bench?.steps?.length).toBeGreaterThanOrEqual(3);
    expect(Boolean(bench?.commonMistake?.trim())).toBe(true);
    expect(result.current.settings.theme).toBe('dark');
    expect(result.current.favoriteExerciseIds).toEqual([]);
    expect(result.current.getExerciseById('ex-depth-jumps')?.trainingStyle).toBe(
      'Plyometrics'
    );
    expect(result.current.getExerciseById('ex-chin-ups')?.trainingStyle).toBe(
      'Calisthenics'
    );
    expect(result.current.getExerciseById('ex-pistol-squats')?.difficulty).toBe(
      'Advanced'
    );
    expect(result.current.getExerciseById('ex-muscle-ups')?.difficulty).toBe(
      'Advanced'
    );
    expect(
      result.current.getExerciseById('ex-conventional-deadlift')?.baseMovement
    ).toBe('Deadlift');

    // Legacy starter equipment/trainingStyle should be updated without touching custom exercises
    expect(result.current.getExerciseById('ex-pull-ups')?.equipment).toBe(
      'Pull-Up Bar'
    );
    expect(result.current.getExerciseById('ex-band-pull-aparts')?.equipment).toBe(
      'Resistance Band'
    );
    expect(result.current.getExerciseById('ex-ring-rows')?.equipment).toBe(
      'Rings / Straps'
    );
    expect(result.current.getExerciseById('ex-foam-roller-thoracic')?.trainingStyle).toBe(
      'Mobility'
    );
    expect(result.current.getExerciseById('ex-hand-gripper-crush')?.equipment).toBe(
      'Machine'
    );
    // Removed no-GIF starter IDs should be replaced cleanly by dataset-backed starters
    expect(result.current.getExerciseById('ex-wall-angels')).toBeUndefined();
    expect(result.current.getExerciseById('ex-roller-shoulder-retractor')?.formGifUrl).toBe(
      '/exercises/ex-roller-shoulder-retractor.gif'
    );
    // Retired no-GIF starter IDs must be dropped cleanly on legacy hydration
    expect(result.current.getExerciseById('ex-rowing-machine')).toBeUndefined();
    expect(result.current.getExerciseById('ex-pike-push-ups')).toBeUndefined();
    expect(result.current.getExerciseById('ex-shrimp-squat')).toBeUndefined();
    expect(result.current.getExerciseById('ex-dragon-flag')).toBeUndefined();
    expect(result.current.getExerciseById('ex-box-jumps')).toBeUndefined();
    // Newly added calisthenics & Planche/Lever/Flag starters should be appended
    expect(result.current.getExerciseById('ex-sissy-squat')?.difficulty).toBe('Advanced');
    expect(result.current.getExerciseById('ex-cossack-squat')?.formGifUrl).toBe(
      '/exercises/ex-cossack-squat.gif'
    );
    expect(result.current.getExerciseById('ex-full-planche')?.difficulty).toBe('Advanced');
    expect(result.current.getExerciseById('ex-back-lever')?.formGifUrl).toBe(
      '/exercises/ex-back-lever.gif'
    );
    expect(result.current.getExerciseById('ex-human-flag')?.formGifUrl).toBe(
      '/exercises/ex-human-flag.gif'
    );
    expect(result.current.getExerciseById('ex-bodyweight-russian-twist')?.equipment).toBe(
      'Bodyweight'
    );
    expect(result.current.getExerciseById('ex-decline-barbell-bench')?.formGifUrl).toBe(
      '/exercises/ex-decline-barbell-bench.gif'
    );
    expect(result.current.getExerciseById('ex-turkish-get-up')?.equipment).toBe(
      'Kettlebell'
    );
    expect(result.current.getExerciseById('ex-seated-glute-stretch')?.trainingStyle).toBe(
      'Mobility'
    );

    // User's existing plans must NOT be overwritten
    expect(result.current.plans).toHaveLength(1);
    expect(result.current.plans[0].name).toBe('My Custom Plan');

    // Legacy v1 storage gets safe Body & Nutrition defaults
    expect(result.current.bodyProfile.dailyCalorieTarget).toBeGreaterThan(0);
    expect(result.current.bodyProfile.dailyStepTarget).toBe(8000);
    expect(result.current.weightEntries).toEqual([]);
    expect(result.current.calorieLogs).toEqual([]);
    expect(result.current.stepEntries).toEqual([]);
    expect(result.current.savedMeals.length).toBeGreaterThan(0);
  });

  it('tracks daily steps, increments, target bounds, Health Connect sync, legacy hydration, and backup round-trip', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });

    // Defaults
    expect(result.current.stepEntries).toEqual([]);
    expect(result.current.bodyProfile.dailyStepTarget).toBe(8000);

    // setStepsForDate rounds, replaces same date, and clamps negative values
    act(() => {
      result.current.setStepsForDate('2026-12-20', 5234.6, 'manual');
    });
    expect(result.current.stepEntries).toHaveLength(1);
    expect(result.current.stepEntries[0]).toMatchObject({
      date: '2026-12-20',
      steps: 5235,
      source: 'manual',
    });

    act(() => {
      result.current.setStepsForDate('2026-12-20', -100, 'manual');
    });
    expect(result.current.stepEntries).toHaveLength(1);
    expect(result.current.stepEntries[0].steps).toBe(0);

    // incrementStepsForDate creates, increments, and clamps to 0
    act(() => {
      result.current.incrementStepsForDate('2026-12-21', 500);
      result.current.incrementStepsForDate('2026-12-21', 1000);
    });
    expect(result.current.stepEntries.find((e) => e.date === '2026-12-21')).toMatchObject({
      steps: 1500,
      source: 'manual',
    });

    act(() => {
      result.current.incrementStepsForDate('2026-12-21', -5000);
    });
    expect(result.current.stepEntries.find((e) => e.date === '2026-12-21')?.steps).toBe(0);

    // updateDailyStepTarget clamps to [500, 100000]
    act(() => {
      result.current.updateDailyStepTarget(12000);
    });
    expect(result.current.bodyProfile.dailyStepTarget).toBe(12000);
    act(() => {
      result.current.updateDailyStepTarget(10);
    });
    expect(result.current.bodyProfile.dailyStepTarget).toBe(500);
    act(() => {
      result.current.updateDailyStepTarget(150000);
    });
    expect(result.current.bodyProfile.dailyStepTarget).toBe(100000);

    // syncHealthConnectSteps preserves manual entry when HC returns 0
    act(() => {
      result.current.setStepsForDate('2026-12-20', 4000, 'manual');
      result.current.syncHealthConnectSteps([
        { date: '2026-12-19', steps: 9000 },
        { date: '2026-12-20', steps: 0 },
      ]);
    });
    expect(result.current.stepEntries.find((e) => e.date === '2026-12-19')).toMatchObject({
      steps: 9000,
      source: 'health_connect',
    });
    expect(result.current.stepEntries.find((e) => e.date === '2026-12-20')).toMatchObject({
      steps: 4000,
      source: 'manual',
    });

    // Export -> Reset -> Import preserves steps & target
    const backup = result.current.exportData();
    act(() => {
      result.current.resetData();
    });
    expect(result.current.stepEntries).toEqual([]);
    expect(result.current.bodyProfile.dailyStepTarget).toBe(8000);

    act(() => {
      expect(result.current.importData(backup).ok).toBe(true);
    });
    expect(result.current.stepEntries.find((e) => e.date === '2026-12-19')?.steps).toBe(9000);
    expect(result.current.stepEntries.find((e) => e.date === '2026-12-20')?.steps).toBe(4000);
    expect(result.current.bodyProfile.dailyStepTarget).toBe(100000);
  });

  it('tracks body weight entries, saved meals, calorie logs, and bodyProfile in backup', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });

    act(() => {
      result.current.updateBodyProfile({
        age: 30,
        heightCm: 180,
        goal: 'cut',
        dailyCalorieTarget: 2100,
        dailyProteinTarget: 160,
      });
      result.current.addWeightEntry({ date: '2026-12-20', weightKg: 80.5 });
      result.current.addWeightEntry({ date: '2026-12-26', weightKg: 79.8 });
      // Upsert same date
      result.current.addWeightEntry({ date: '2026-12-26', weightKg: 79.4, note: 'morning' });
    });

    expect(result.current.bodyProfile.dailyCalorieTarget).toBe(2100);
    expect(result.current.weightEntries).toHaveLength(2);
    expect(result.current.weightEntries[0].date).toBe('2026-12-26');
    expect(result.current.weightEntries[0].weightKg).toBe(79.4);

    let mealId = '';
    let logId = '';
    act(() => {
      const meal = result.current.addSavedMeal({
        name: 'Salmon Bowl',
        calories: 580,
        protein: 42,
        carbs: 50,
        fat: 20,
      });
      mealId = meal.id;
      result.current.updateSavedMeal(mealId, {
        name: 'Salmon Bowl XL',
        calories: 650,
        protein: 48,
        carbs: 55,
        fat: 22,
      });
      const cal = result.current.addCalorieLog({
        date: '2026-12-26',
        name: 'Salmon Bowl XL',
        calories: 650,
        protein: 48,
      });
      logId = cal.id;
    });

    expect(result.current.savedMeals.find((m) => m.id === mealId)?.name).toBe(
      'Salmon Bowl XL'
    );
    expect(result.current.calorieLogs).toHaveLength(1);

    const backup = result.current.exportData();
    act(() => {
      result.current.resetData();
    });
    expect(result.current.weightEntries).toHaveLength(0);
    expect(result.current.calorieLogs).toHaveLength(0);

    act(() => {
      expect(result.current.importData(backup).ok).toBe(true);
    });
    expect(result.current.weightEntries).toHaveLength(2);
    expect(result.current.calorieLogs.find((c) => c.id === logId)?.calories).toBe(650);
    expect(result.current.bodyProfile.goal).toBe('cut');

    act(() => {
      result.current.deleteWeightEntry(result.current.weightEntries[0].id);
      result.current.deleteSavedMeal(mealId);
      result.current.deleteCalorieLog(logId);
    });
    expect(result.current.weightEntries).toHaveLength(1);
    expect(result.current.calorieLogs).toHaveLength(0);
    expect(result.current.savedMeals.some((m) => m.id === mealId)).toBe(false);
  });

  it('persists supersets, circuits, set styles, drop sets, and backward-compatible logs', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });

    let planId = '';
    act(() => {
      const plan = result.current.createPlan({
        name: 'Advanced Structure Test',
        scheduledDays: ['Fri'],
        exercises: [
          {
            id: 'pe-s1',
            exerciseId: 'ex-incline-barbell-bench',
            sets: 3,
            reps: '8',
            weight: 60,
            restSeconds: 90,
            groupId: 'grp-1',
            groupType: 'superset',
          },
          {
            id: 'pe-s2',
            exerciseId: 'ex-seated-cable-row',
            sets: 3,
            reps: '10',
            weight: 50,
            restSeconds: 90,
            groupId: 'grp-1',
            groupType: 'superset',
          },
          {
            id: 'pe-s3',
            exerciseId: 'ex-lateral-raise',
            sets: 3,
            reps: '12',
            weight: 10,
            restSeconds: 60,
            setStyle: 'dropset',
          },
          {
            id: 'pe-s4',
            exerciseId: 'ex-cable-bicep-curl',
            sets: 3,
            reps: '12, 10, 8',
            restSeconds: 60,
            setStyle: 'pyramid',
          },
          {
            id: 'pe-s5',
            exerciseId: 'ex-wall-sit',
            sets: 2,
            reps: '40s',
            restSeconds: 45,
            setStyle: 'timed',
            workSeconds: 40,
          },
          {
            id: 'pe-s6',
            exerciseId: 'ex-push-ups',
            sets: 1,
            reps: 'AMRAP',
            restSeconds: 60,
            setStyle: 'amrap',
          },
        ],
      });
      planId = plan.id;
    });

    const saved = result.current.plans.find((p) => p.id === planId);
    expect(saved?.exercises[0].groupId).toBe('grp-1');
    expect(saved?.exercises[2].setStyle).toBe('dropset');
    expect(saved?.exercises[3].setStyle).toBe('pyramid');
    expect(saved?.exercises[4].setStyle).toBe('timed');
    expect(saved?.exercises[4].workSeconds).toBe(40);
    expect(saved?.exercises[5].setStyle).toBe('amrap');

    // Duplicating remaps groupId so copies are independent
    let copyId = '';
    act(() => {
      const copy = result.current.duplicatePlan(planId);
      copyId = copy?.id ?? '';
    });
    const copy = result.current.plans.find((p) => p.id === copyId);
    expect(copy?.exercises[0].groupId).toBeTruthy();
    expect(copy?.exercises[0].groupId).not.toBe('grp-1');
    expect(copy?.exercises[0].groupId).toBe(copy?.exercises[1].groupId);

    // Log with groupLabel & isDropSet persists cleanly
    act(() => {
      result.current.saveWorkoutLog({
        planId,
        planName: 'Advanced Structure Test',
        startedAt: '2026-12-27T01:00:00.000Z',
        completedAt: '2026-12-27T01:40:00.000Z',
        durationSeconds: 2400,
        entries: [
          {
            exerciseId: 'ex-incline-barbell-bench',
            exerciseName: 'Incline Barbell Bench Press',
            groupLabel: 'Superset A',
            sets: [{ setNumber: 1, reps: '8', weight: 60, completed: true }],
          },
          {
            exerciseId: 'ex-lateral-raise',
            exerciseName: 'Dumbbell Lateral Raise',
            setStyle: 'dropset',
            sets: [
              { setNumber: 1, reps: '12', weight: 10, completed: true },
              { setNumber: 2, reps: '12', weight: 7.5, completed: true, isDropSet: true },
            ],
          },
        ],
      });
    });

    expect(result.current.logs[0].entries[0].groupLabel).toBe('Superset A');
    expect(result.current.logs[0].entries[1].setStyle).toBe('dropset');
    expect(result.current.logs[0].entries[1].sets[1].isDropSet).toBe(true);
  });

  it('supports favorites, updating custom exercises, and quick addExerciseToPlan', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    const planId = result.current.plans[0].id;
    const initialPlanCount = result.current.plans[0].exercises.length;

    let customId = '';
    act(() => {
      const ex = result.current.addCustomExercise({
        name: 'Ring Push-Up',
        muscleGroup: 'Chest',
        equipment: 'Bodyweight',
        trainingStyle: 'Calisthenics',
        difficulty: 'Intermediate',
        formTip: 'Turn rings out at the top.',
        steps: ['Set rings low', 'Lower chest between rings', 'Press to lockout'],
        commonMistake: 'Flaring elbows wide.',
      });
      customId = ex.id;
      result.current.toggleFavoriteExercise(customId);
      result.current.toggleFavoriteExercise('ex-bench-press');
      result.current.addExerciseToPlan(planId, customId);
    });

    expect(result.current.favoriteExerciseIds).toEqual([
      'ex-bench-press',
      customId,
    ]);
    expect(result.current.plans[0].exercises).toHaveLength(initialPlanCount + 1);
    expect(
      result.current.plans[0].exercises[initialPlanCount].exerciseId
    ).toBe(customId);

    act(() => {
      result.current.updateCustomExercise(customId, {
        name: 'Weighted Ring Push-Up',
        muscleGroup: 'Chest',
        equipment: 'Bodyweight',
        trainingStyle: 'Calisthenics',
        difficulty: 'Advanced',
        formTip: 'Add vest or plate.',
        steps: ['Wear vest', 'Lower slowly', 'Press explosively'],
        commonMistake: 'Losing hollow body position.',
      });
    });

    const edited = result.current.getExerciseById(customId);
    expect(edited?.name).toBe('Weighted Ring Push-Up');
    expect(edited?.difficulty).toBe('Advanced');
    expect(edited?.steps).toHaveLength(3);
    expect(edited?.commonMistake).toBe('Losing hollow body position.');

    act(() => {
      result.current.toggleFavoriteExercise('ex-bench-press');
      result.current.deleteCustomExercise(customId);
    });
    expect(result.current.favoriteExerciseIds).toEqual([]);
  });

  it('saves a completed workout to history and persists across remounts', () => {
    const { result, unmount } = renderHook(() => useFitnessStore(), { wrapper });

    act(() => {
      result.current.saveWorkoutLog({
        planId: 'plan-upper-strength',
        planName: 'Upper Body Strength',
        startedAt: '2026-12-26T10:00:00.000Z',
        completedAt: '2026-12-26T10:45:00.000Z',
        durationSeconds: 2700,
        entries: [
          {
            exerciseId: 'ex-bench-press',
            exerciseName: 'Barbell Bench Press',
            sets: [
              { setNumber: 1, reps: '8', weight: 60, completed: true },
              { setNumber: 2, reps: '8', weight: 60, completed: true },
            ],
          },
        ],
      });
      result.current.updateSettings({ weightUnit: 'lbs', theme: 'light' });
    });

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();
    unmount();

    const remounted = renderHook(() => useFitnessStore(), { wrapper });
    expect(remounted.result.current.logs).toHaveLength(1);
    expect(remounted.result.current.logs[0].planName).toBe('Upper Body Strength');
    expect(remounted.result.current.settings.weightUnit).toBe('lbs');
    expect(remounted.result.current.settings.theme).toBe('light');
  });

  it('exports and imports JSON backup cleanly and rejects invalid JSON', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });

    act(() => {
      result.current.createPlan({
        name: 'Pull Day',
        scheduledDays: ['Wed'],
        exercises: [
          {
            id: 'pe-pull-1',
            exerciseId: 'ex-pull-ups',
            sets: 3,
            reps: '8',
            restSeconds: 90,
          },
        ],
      });
    });

    const backupJson = result.current.exportData();

    act(() => {
      result.current.resetData();
    });
    expect(result.current.plans.some((p) => p.name === 'Pull Day')).toBe(false);

    let importRes: { ok: boolean; error?: string } = { ok: false };
    act(() => {
      importRes = result.current.importData(backupJson);
    });
    expect(importRes.ok).toBe(true);
    expect(result.current.plans.some((p) => p.name === 'Pull Day')).toBe(true);

    let badRes: { ok: boolean; error?: string } = { ok: true };
    act(() => {
      badRes = result.current.importData('{not valid json');
    });
    expect(badRes.ok).toBe(false);
  });
});

describe('nutrition utilities', () => {
  it('computes BMI and category accurately', () => {
    expect(calculateBmi(52, 175)).toBe(17);
    expect(getBmiCategory(17)).toBe('Underweight');
    expect(calculateBmi(70, 175)).toBe(22.9);
    expect(getBmiCategory(22.9)).toBe('Normal');
    expect(getBmiCategory(27)).toBe('Overweight');
    expect(getBmiCategory(31.2)).toBe('Obese');
  });

  it('computes Mifflin-St Jeor BMR, TDEE, and cut/maintain/bulk targets', () => {
    const maintain = calculateNutritionTargets({
      weightKg: 75,
      heightCm: 178,
      age: 28,
      sex: 'male',
      activityLevel: 'moderate',
      goal: 'maintain',
    });
    // BMR = 10*75 + 6.25*178 - 5*28 + 5 = 750 + 1112.5 - 140 + 5 = 1727.5 -> 1728
    expect(maintain.bmr).toBe(1728);
    expect(maintain.tdee).toBe(Math.round(1728 * 1.55));
    expect(maintain.calories).toBe(maintain.tdee);
    expect(maintain.protein).toBe(Math.round(75 * 1.8));

    const cut = calculateNutritionTargets({
      weightKg: 75,
      heightCm: 178,
      age: 28,
      sex: 'male',
      activityLevel: 'moderate',
      goal: 'cut',
    });
    expect(cut.calories).toBe(maintain.tdee - 400);
    expect(cut.protein).toBe(Math.round(75 * 2.0));

    const bulk = calculateNutritionTargets({
      weightKg: 75,
      heightCm: 178,
      age: 28,
      sex: 'male',
      activityLevel: 'moderate',
      goal: 'bulk',
    });
    expect(bulk.calories).toBe(maintain.tdee + 300);
  });

  it('supports 30-day program enrollment, day completion, custom programs, and batch plan generation', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });

    expect(result.current.programs.length).toBe(7);
    expect(result.current.activeProgram).toBeNull();
    expect(result.current.customPrograms).toEqual([]);

    const curatedId = result.current.programs[0].id;
    act(() => {
      result.current.startProgram(curatedId);
    });
    expect(result.current.activeProgram?.programId).toBe(curatedId);

    act(() => {
      result.current.completeProgramDay(1, 'log-day-1');
    });
    expect(result.current.activeProgram?.completedDays[1]?.logId).toBe('log-day-1');

    act(() => {
      result.current.leaveProgram();
    });
    expect(result.current.activeProgram).toBeNull();

    const initialPlanCount = result.current.plans.length;
    act(() => {
      result.current.saveGeneratedPlans([
        {
          name: 'Gen Day 1',
          scheduledDays: ['Mon'],
          exercises: [
            { id: 'gp1', exerciseId: 'ex-push-ups', sets: 3, reps: '12', restSeconds: 60 },
          ],
        },
        {
          name: 'Gen Day 2',
          scheduledDays: ['Thu'],
          exercises: [
            { id: 'gp2', exerciseId: 'ex-bodyweight-squat', sets: 3, reps: '15', restSeconds: 60 },
          ],
        },
      ]);
    });
    expect(result.current.plans.length).toBe(initialPlanCount + 2);

    const customProg = {
      ...result.current.programs[0],
      id: 'prog-custom-test',
      name: 'My Custom 30-Day',
      isCustom: true,
    };
    act(() => {
      result.current.saveCustomProgram(customProg, true);
    });
    expect(result.current.customPrograms).toHaveLength(1);
    expect(result.current.programs.length).toBe(8);
    expect(result.current.activeProgram?.programId).toBe('prog-custom-test');

    act(() => {
      result.current.deleteCustomProgram('prog-custom-test');
    });
    expect(result.current.customPrograms).toHaveLength(0);
    expect(result.current.activeProgram).toBeNull();
  });

  it('hydrates legacy localStorage data without activeProgram or customPrograms cleanly', () => {
    const legacy = {
      exercises: [
        {
          id: 'ex-bench-press',
          name: 'Barbell Bench Press',
          muscleGroup: 'Chest',
          equipment: 'Barbell',
          formTip: 'Keep shoulder blades retracted.',
        },
      ],
      plans: [
        {
          id: 'plan-legacy',
          name: 'Legacy Plan',
          scheduledDays: ['Mon'],
          exercises: [
            { id: 'pe-leg', exerciseId: 'ex-bench-press', sets: 3, reps: '8', restSeconds: 90 },
          ],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      logs: [],
      settings: {
        weightUnit: 'kg',
        defaultRestSeconds: 90,
        soundEnabled: true,
        hapticsEnabled: true,
      },
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(legacy));

    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    expect(result.current.plans.some((p) => p.id === 'plan-legacy')).toBe(true);
    expect(result.current.activeProgram).toBeNull();
    expect(result.current.customPrograms).toEqual([]);
    expect(result.current.programs.length).toBe(7);
    expect(result.current.settings.voiceEnabled).toBe(false);
    expect(result.current.settings.workoutRemindersEnabled).toBe(false);
    expect(result.current.settings.workoutReminderTime).toBe('18:00');
    expect(result.current.settings.restTimerNotificationEnabled).toBe(true);
    expect(result.current.settings.dailyCheckInEnabled).toBe(false);
    expect(result.current.settings.dailyCheckInTime).toBe('20:00');
  });

  it('persists voice coach and notification reminder settings cleanly', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });

    expect(result.current.settings.voiceEnabled).toBe(false);
    expect(result.current.settings.workoutRemindersEnabled).toBe(false);
    expect(result.current.settings.workoutReminderTime).toBe('18:00');
    expect(result.current.settings.restTimerNotificationEnabled).toBe(true);
    expect(result.current.settings.dailyCheckInEnabled).toBe(false);
    expect(result.current.settings.dailyCheckInTime).toBe('20:00');

    act(() => {
      result.current.updateSettings({
        voiceEnabled: true,
        workoutRemindersEnabled: true,
        workoutReminderTime: '06:30',
        restTimerNotificationEnabled: false,
        dailyCheckInEnabled: true,
        dailyCheckInTime: '21:00',
      });
    });

    expect(result.current.settings.voiceEnabled).toBe(true);
    expect(result.current.settings.workoutRemindersEnabled).toBe(true);
    expect(result.current.settings.workoutReminderTime).toBe('06:30');
    expect(result.current.settings.restTimerNotificationEnabled).toBe(false);
    expect(result.current.settings.dailyCheckInEnabled).toBe(true);
    expect(result.current.settings.dailyCheckInTime).toBe('21:00');

    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}');
    expect(stored.settings.voiceEnabled).toBe(true);
    expect(stored.settings.workoutReminderTime).toBe('06:30');
    expect(stored.settings.dailyCheckInTime).toBe('21:00');
  });

  it('hydrates Health Connect two-way sync settings safely and merges weight/nutrition without duplicates', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        exercises: [],
        plans: [],
        logs: [],
        settings: {
          weightUnit: 'kg',
          defaultRestSeconds: 90,
          soundEnabled: true,
          hapticsEnabled: true,
        },
      })
    );

    const { result } = renderHook(() => useFitnessStore(), { wrapper });

    // Legacy saves default all Health Connect sync flags to true
    expect(result.current.settings.healthConnectAutoSync).toBe(true);
    expect(result.current.settings.syncSteps).toBe(true);
    expect(result.current.settings.syncWorkouts).toBe(true);
    expect(result.current.settings.syncWeight).toBe(true);
    expect(result.current.settings.syncNutrition).toBe(true);

    // Add a manual weight entry and manual meal on 2026-12-25
    act(() => {
      result.current.addWeightEntry({ date: '2026-12-25', weightKg: 74.2 });
      result.current.addCalorieLog({
        date: '2026-12-25',
        name: 'Manual Lunch',
        calories: 550,
        protein: 42,
      });
    });

    // Merge Health Connect weight entries: must NOT overwrite manual 2026-12-25,
    // and repeated syncs must update hc-weight-2026-12-26 in place (zero dupes)
    act(() => {
      result.current.syncHealthConnectWeight([
        { date: '2026-12-25', weightKg: 78.9 },
        { date: '2026-12-26', weightKg: 73.8 },
      ]);
      result.current.syncHealthConnectWeight([
        { date: '2026-12-26', weightKg: 73.5 },
      ]);
    });

    expect(result.current.weightEntries).toHaveLength(2);
    expect(
      result.current.weightEntries.find((w) => w.date === '2026-12-25')?.weightKg
    ).toBe(74.2);
    expect(
      result.current.weightEntries.find((w) => w.date === '2026-12-26')?.weightKg
    ).toBe(73.5);
    expect(
      result.current.weightEntries.find((w) => w.date === '2026-12-26')?.source
    ).toBe('health_connect');

    // Merge Health Connect nutrition summaries: updates in place without duplicating
    // or touching manual meals, and skips empty 0 kcal / 0 protein days
    act(() => {
      result.current.syncHealthConnectNutrition([
        { date: '2026-12-24', calories: 0, protein: 0 },
        { date: '2026-12-25', calories: 1800, protein: 120, carbs: 190, fat: 60 },
      ]);
      result.current.syncHealthConnectNutrition([
        { date: '2026-12-25', calories: 2050, protein: 145, carbs: 210, fat: 65 },
      ]);
    });

    expect(result.current.calorieLogs).toHaveLength(2);
    expect(
      result.current.calorieLogs.find((c) => c.name === 'Manual Lunch')?.calories
    ).toBe(550);
    const syncedMeal = result.current.calorieLogs.find(
      (c) => c.id === 'hc-nutrition-2026-12-25'
    );
    expect(syncedMeal?.calories).toBe(2050);
    expect(syncedMeal?.protein).toBe(145);
    expect(syncedMeal?.source).toBe('health_connect');
  });

  it('hydrates v1.4.1 saves into v1.5.0 fields and supports togglePlanActive, outdoor routes & step achievements', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        exercises: [],
        plans: [
          {
            id: 'plan-v141',
            name: 'Push Day',
            scheduledDays: ['Mon', 'Thu'],
            exercises: [
              { id: 'pe-1', exerciseId: 'ex-bench-press', sets: 3, reps: '8', restSeconds: 90 },
            ],
            createdAt: '2026-12-01T00:00:00.000Z',
            updatedAt: '2026-12-01T00:00:00.000Z',
          },
        ],
        logs: [],
        settings: {
          theme: 'dark',
          weightUnit: 'kg',
          defaultRestSeconds: 90,
          soundEnabled: true,
          hapticsEnabled: true,
        },
      })
    );

    const { result } = renderHook(() => useFitnessStore(), { wrapper });

    // Legacy plan defaults to active & all v1.5.0 fields get safe defaults
    expect(result.current.plans[0].isActive).toBe(true);
    expect(result.current.settings.voiceGender).toBe('system');
    expect(result.current.settings.autoStartRestTimer).toBe(true);
    expect(Array.isArray(result.current.settings.availableEquipment)).toBe(true);
    expect(result.current.settings.preferredMusicApp).toBe('none');
    expect(result.current.outdoorRoutes).toEqual([]);
    expect(result.current.exercisePRs).toEqual({});
    expect(result.current.unlockedAchievements).toEqual([]);

    // togglePlanActive flips state cleanly
    act(() => {
      result.current.togglePlanActive('plan-v141');
    });
    expect(result.current.plans[0].isActive).toBe(false);
    act(() => {
      result.current.togglePlanActive('plan-v141');
    });
    expect(result.current.plans[0].isActive).toBe(true);

    // updateBodyProfile keeps sex/gender and goal/fitnessGoal in sync
    act(() => {
      result.current.updateBodyProfile({ gender: 'female', fitnessGoal: 'cut' });
    });
    expect(result.current.bodyProfile.sex).toBe('female');
    expect(result.current.bodyProfile.gender).toBe('female');
    expect(result.current.bodyProfile.goal).toBe('cut');
    expect(result.current.bodyProfile.fitnessGoal).toBe('cut');

    // incrementStepsForDate unlocks 10K steps achievement
    act(() => {
      result.current.incrementStepsForDate('2026-12-28', 10000);
    });
    expect(
      result.current.unlockedAchievements.some((a) => a.id === 'ach-steps-10k')
    ).toBe(true);

    // addOutdoorRoute & deleteOutdoorRoute persist cleanly
    let routeId = '';
    act(() => {
      const saved = result.current.addOutdoorRoute({
        name: 'Morning Loop',
        activityType: 'run',
        startedAt: '2026-12-28T06:00:00.000Z',
        completedAt: '2026-12-28T06:30:00.000Z',
        durationSeconds: 1800,
        distanceKm: 5,
        avgPaceMinPerKm: 6,
        caloriesBurned: 350,
        points: [
          { lat: 14.5995, lng: 120.9842, timestamp: 1 },
          { lat: 14.6045, lng: 120.9892, timestamp: 2 },
        ],
      });
      routeId = saved.id;
    });
    expect(result.current.outdoorRoutes).toHaveLength(1);
    act(() => {
      result.current.deleteOutdoorRoute(routeId);
    });
    expect(result.current.outdoorRoutes).toHaveLength(0);
  });

  it('round-trips JSON v2 backup cleanly with workouts, custom exercises, body logs, steps, cycling, and routes', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });

    let customId = '';
    act(() => {
      const custom = result.current.addCustomExercise({
        name: 'Archer Pull Up',
        muscleGroup: 'Back',
        equipment: 'Pull-Up Bar',
        formTip: 'Keep chest proud.',
      });
      customId = custom.id;
      result.current.addWeightEntry({ date: '2027-01-02', weightKg: 72.5 });
      result.current.incrementStepsForDate('2027-01-02', 8500);
      result.current.addOutdoorRoute({
        name: 'Sunset Bike Loop',
        activityType: 'cycle',
        startedAt: '2027-01-02T10:00:00.000Z',
        completedAt: '2027-01-02T10:40:00.000Z',
        durationSeconds: 2400,
        distanceKm: 12.4,
        avgSpeedKmh: 18.6,
        caloriesBurned: 420,
        points: [
          { lat: 14.5995, lng: 120.9842, timestamp: 1 },
          { lat: 14.6195, lng: 120.9942, timestamp: 2 },
        ],
      });
      result.current.saveWorkoutLog({
        planId: 'plan-upper-strength',
        planName: 'Upper Body Strength',
        startedAt: '2027-01-02T07:00:00.000Z',
        completedAt: '2027-01-02T07:45:00.000Z',
        durationSeconds: 2700,
        entries: [
          {
            exerciseId: customId,
            exerciseName: 'Archer Pull Up',
            sets: [{ setNumber: 1, reps: '6', weight: 0, completed: true }],
          },
        ],
      });
    });

    // Auto-matched bundled GIF on custom exercise creation
    expect(result.current.getExerciseById(customId)?.formGifUrl).toBe(
      '/exercises/ex-archer-pull-ups.gif'
    );

    const backup = result.current.exportData();
    const parsed = JSON.parse(backup);
    expect(parsed.version).toBe(2);

    // Inject duplicate starter ID to ensure hydration deduplicates
    parsed.data.exercises.push(
      parsed.data.exercises.find((e: { id: string }) => e.id === 'ex-bench-press')
    );

    act(() => {
      result.current.resetData();
    });
    expect(result.current.logs).toHaveLength(0);
    expect(result.current.outdoorRoutes).toHaveLength(0);

    let importRes: { ok: boolean; error?: string } = { ok: false };
    act(() => {
      importRes = result.current.importData(JSON.stringify(parsed));
    });
    expect(importRes.ok).toBe(true);
    expect(
      result.current.exercises.filter((e) => e.id === 'ex-bench-press')
    ).toHaveLength(1);
    expect(result.current.getExerciseById(customId)?.formGifUrl).toBe(
      '/exercises/ex-archer-pull-ups.gif'
    );
    expect(result.current.logs).toHaveLength(1);
    expect(result.current.weightEntries).toHaveLength(1);
    expect(
      result.current.stepEntries.find((e) => e.date === '2027-01-02')?.steps
    ).toBe(8500);
    expect(result.current.cyclingEntries).toHaveLength(1);
    expect(result.current.outdoorRoutes).toHaveLength(1);
    expect(result.current.outdoorRoutes[0].points).toHaveLength(2);
  });

  it('repairs custom exercises with dead legacy ExerciseDB videos/*.gif URLs on import', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    const backup = JSON.parse(result.current.exportData());
    backup.data.exercises.push(
      {
        id: 'ex-custom-dead-match',
        name: 'Incline Push-Up (on box)',
        muscleGroup: 'Chest',
        equipment: 'Bodyweight',
        formTip: 'Keep core braced.',
        formGifUrl:
          'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/9999-old.gif',
        isCustom: true,
      },
      {
        id: 'ex-custom-dead-unmatched',
        name: '3/4 Sit-Up',
        muscleGroup: 'Core',
        equipment: 'Bodyweight',
        formTip: 'Curl up cleanly.',
        formGifUrl:
          'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0001-2gPfomN.gif',
        isCustom: true,
      }
    );

    let importRes: { ok: boolean; error?: string } = { ok: false };
    act(() => {
      importRes = result.current.importData(JSON.stringify(backup));
    });
    expect(importRes.ok).toBe(true);
    expect(result.current.getExerciseById('ex-custom-dead-match')?.formGifUrl).toBe(
      '/exercises/ex-incline-push-ups.gif'
    );
    expect(
      result.current.getExerciseById('ex-custom-dead-unmatched')?.formGifUrl
    ).toBeUndefined();
  });
});
