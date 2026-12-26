import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FitnessProvider, STORAGE_KEY, useFitnessStore } from './useFitnessStore';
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

  it('seeds 97 curated exercises with difficulty, training styles, muscles & form GIFs and 3 starter plans', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    expect(result.current.exercises.length).toBe(97);
    expect(result.current.plans.length).toBe(3);
    expect(result.current.settings.weightUnit).toBe('kg');
    expect(result.current.settings.theme).toBe('light');

    for (const ex of result.current.exercises) {
      expect(ex.primaryMuscles.length).toBeGreaterThan(0);
      expect(ex.formGifUrl).toBe(`/exercises/${ex.id}.gif`);
      expect(['Strength', 'Calisthenics', 'Plyometrics', 'Cardio']).toContain(
        ex.trainingStyle
      );
      expect(['Beginner', 'Intermediate', 'Advanced']).toContain(ex.difficulty);
    }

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
    expect(result.current.getExerciseById('ex-box-jumps')?.trainingStyle).toBe(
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
      result.current.updateSettings({ weightUnit: 'lbs', theme: 'dark' });
    });

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();
    unmount();

    const remounted = renderHook(() => useFitnessStore(), { wrapper });
    expect(remounted.result.current.logs).toHaveLength(1);
    expect(remounted.result.current.logs[0].planName).toBe('Upper Body Strength');
    expect(remounted.result.current.settings.weightUnit).toBe('lbs');
    expect(remounted.result.current.settings.theme).toBe('dark');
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
});
