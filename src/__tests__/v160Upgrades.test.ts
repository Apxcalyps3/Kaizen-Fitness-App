import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { STARTER_EXERCISES } from '../data/exercises';
import { OFFLINE_FOODS } from '../data/foods';
import {
  AUTO_BACKUP_STORAGE_KEY,
  FitnessProvider,
  STORAGE_KEY,
  useFitnessStore,
} from '../store/useFitnessStore';
import {
  combineDateAndTimeToIso,
  formatLiveTime,
  formatLoggedTime,
} from '../utils/deviceStatus';
import { filterFoodsByCategory, filterFoodsByMacro, getFoodVisual } from '../utils/foodSearch';
import { calculateAgeFromBirthDate, calculateBmi, getBmiCategory } from '../utils/nutrition';
import { generateSmartPlans } from '../utils/planGenerator';
import { analyzePlanInsights } from '../utils/planInsights';
import { buildStepCalendarDays } from '../utils/steps';

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  React.createElement(FitnessProvider, null, children)
);

describe('v1.6.0 — Birthdate, Age & Auto-BMI', () => {
  it('derives accurate age from YYYY-MM-DD birthdate and computes BMI category', () => {
    const ref = new Date(2026, 11, 29); // Dec 29, 2026
    expect(calculateAgeFromBirthDate('2000-12-29', ref)).toBe(26);
    expect(calculateAgeFromBirthDate('2000-12-30', ref)).toBe(25);
    expect(calculateAgeFromBirthDate('invalid', ref)).toBeNull();
    expect(calculateAgeFromBirthDate('2099-01-01', ref)).toBeNull();

    const bmi = calculateBmi(72, 175);
    expect(bmi).toBe(23.5);
    expect(getBmiCategory(bmi)).toBe('Normal');
    expect(getBmiCategory(calculateBmi(52, 175))).toBe('Underweight');
    expect(getBmiCategory(calculateBmi(85, 175))).toBe('Overweight');
    expect(getBmiCategory(calculateBmi(100, 175))).toBe('Obese');
  });
});

describe('v1.6.0 — Step Calendar helper', () => {
  it('builds a Monday-first month grid with accurate goalMet flags', () => {
    const cells = buildStepCalendarDays(
      2026,
      11, // December 2026
      [
        { date: '2026-12-01', steps: 9500, source: 'manual', updatedAt: '2026-12-01T10:00:00Z' },
        { date: '2026-12-02', steps: 4200, source: 'manual', updatedAt: '2026-12-02T10:00:00Z' },
      ],
      8000
    );
    expect(cells.length % 7).toBe(0);
    const dec1 = cells.find((c) => c.dateKey === '2026-12-01');
    const dec2 = cells.find((c) => c.dateKey === '2026-12-02');
    expect(dec1?.steps).toBe(9500);
    expect(dec1?.goalMet).toBe(true);
    expect(dec1?.ratio).toBe(1);
    expect(dec2?.steps).toBe(4200);
    expect(dec2?.goalMet).toBe(false);
    expect(dec2?.ratio).toBeCloseTo(4200 / 8000, 3);
  });
});

describe('v1.6.0 — Plan Insights (target muscles, classification, intensity)', () => {
  const byId = new Map(STARTER_EXERCISES.map((ex) => [ex.id, ex]));

  it('classifies push/lower plans and computes intensity and primary muscles', () => {
    const pushPlan = {
      name: 'Chest & Shoulders',
      exercises: [
        { id: '1', exerciseId: 'ex-bench-press', sets: 4, reps: '8', restSeconds: 90 },
        { id: '2', exerciseId: 'ex-db-shoulder-press', sets: 4, reps: '8', restSeconds: 90 },
      ],
    };
    const insights = analyzePlanInsights(pushPlan, (id) => byId.get(id));
    expect(insights.primaryMuscles.length).toBeGreaterThan(0);
    expect(insights.primaryMuscles).toContain('chest');
    expect(insights.classification).toBe('Push');
    expect(['Low', 'Moderate', 'High']).toContain(insights.intensity);
  });
});

describe('v1.6.0 — Equipment-only Smart Generator', () => {
  it('generates valid plans using only availableEquipment without coarse presets', () => {
    const bundle = generateSmartPlans(
      {
        daysPerWeek: 3,
        scheduledDays: ['Mon', 'Wed', 'Fri'],
        durationMinutes: 45,
        goal: 'maintain',
        availableEquipment: ['Bodyweight', 'Dumbbell'],
        category: 'strength',
        difficulty: 'Intermediate',
        lowImpact: false,
        outputMode: 'weekly_split',
        seed: 7,
      },
      STARTER_EXERCISES
    );
    expect(bundle.plans).toHaveLength(3);
    const byId = new Map(STARTER_EXERCISES.map((e) => [e.id, e]));
    for (const plan of bundle.plans) {
      for (const pe of plan.exercises) {
        const ex = byId.get(pe.exerciseId);
        expect(ex).toBeDefined();
        expect(['Bodyweight', 'Dumbbell', 'Home / Mobility']).toContain(ex!.equipment);
      }
    }
  });
});

describe('v1.6.0 — Food visuals & category/macro filtering', () => {
  it('assigns category/name visuals and filters offline foods cleanly', () => {
    const chicken = OFFLINE_FOODS.find((f) => f.name.includes('Chicken Breast'))!;
    expect(getFoodVisual(chicken).emoji).toBe('🍗');

    const proteins = filterFoodsByCategory(OFFLINE_FOODS, 'Protein');
    expect(proteins.length).toBeGreaterThan(0);
    expect(proteins.every((f) => f.category === 'Protein')).toBe(true);

    const leanProteins = filterFoodsByMacro(proteins, 'high_protein');
    expect(leanProteins.length).toBeGreaterThan(0);
    expect(leanProteins.every((f) => f.per100g.protein >= 15)).toBe(true);
  });
});

describe('v1.6.0 — Store actions (renamePlan, birthdate, favorite meals)', () => {
  beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY);
  });

  it('renames a plan, derives age from birthdate, and manages favorite meals', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    const planId = result.current.plans[0].id;

    act(() => {
      result.current.renamePlan(planId, '  Upper Power A  ');
    });
    expect(result.current.plans.find((p) => p.id === planId)?.name).toBe('Upper Power A');

    act(() => {
      result.current.renamePlan(planId, '   ');
    });
    expect(result.current.plans.find((p) => p.id === planId)?.name).toBe('Upper Power A');

    act(() => {
      result.current.updateBodyProfile({ birthDate: '1995-01-15' });
    });
    expect(result.current.bodyProfile.birthDate).toBe('1995-01-15');
    expect(result.current.bodyProfile.age).toBe(calculateAgeFromBirthDate('1995-01-15'));

    let createdId = '';
    act(() => {
      const meal = result.current.addSavedMeal({
        name: 'Steak Bowl',
        servingSize: '1 large bowl',
        calories: 680,
        protein: 52,
        carbs: 55,
        fat: 22,
        isFavorite: false,
      });
      createdId = meal.id;
    });
    expect(result.current.savedMeals.find((m) => m.id === createdId)?.servingSize).toBe(
      '1 large bowl'
    );

    act(() => {
      result.current.toggleFavoriteMeal(createdId);
    });
    expect(result.current.savedMeals.find((m) => m.id === createdId)?.isFavorite).toBe(true);

    act(() => {
      result.current.updateSavedMeal(createdId, {
        name: 'Steak Rice Bowl',
        servingSize: '400g',
        calories: 700,
        protein: 54,
        carbs: 58,
        fat: 22,
      });
    });
    const updated = result.current.savedMeals.find((m) => m.id === createdId);
    expect(updated?.name).toBe('Steak Rice Bowl');
    expect(updated?.servingSize).toBe('400g');
    expect(updated?.isFavorite).toBe(true);

    act(() => {
      result.current.deleteSavedMeal(createdId);
    });
    expect(result.current.savedMeals.some((m) => m.id === createdId)).toBe(false);
  });

  it('creates, toggles, and cleans up routines grouping workout plans', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    const [planA, planB] = result.current.plans;

    let routineId = '';
    act(() => {
      const r = result.current.createRoutine({
        name: 'Strength Block',
        description: 'Upper & Lower',
        planIds: [planA.id, planB.id],
      });
      routineId = r.id;
    });
    expect(result.current.routines.find((r) => r.id === routineId)?.planIds).toEqual([
      planA.id,
      planB.id,
    ]);

    act(() => {
      result.current.toggleRoutineActive(routineId);
    });
    expect(result.current.routines.find((r) => r.id === routineId)?.isActive).toBe(false);
    expect(result.current.plans.find((p) => p.id === planA.id)?.isActive).toBe(false);
    expect(result.current.plans.find((p) => p.id === planB.id)?.isActive).toBe(false);

    act(() => {
      result.current.deletePlan(planA.id);
    });
    expect(result.current.routines.find((r) => r.id === routineId)?.planIds).toEqual([
      planB.id,
    ]);

    act(() => {
      result.current.deleteRoutine(routineId);
    });
    expect(result.current.routines.some((r) => r.id === routineId)).toBe(false);
  });

  it('includes Filipino dishes with valid macros/visuals and supports 12h/24h time format', () => {
    const adobo = OFFLINE_FOODS.find((f) => f.name === 'Chicken Adobo');
    const sinigang = OFFLINE_FOODS.find((f) => f.name === 'Sinigang na Baboy');
    const tapsilog = OFFLINE_FOODS.find((f) => f.name === 'Tapsilog (Complete Plate)');
    const haloHalo = OFFLINE_FOODS.find((f) => f.name === 'Halo-Halo');
    expect(adobo?.category).toBe('Protein');
    expect(sinigang?.category).toBe('Protein');
    expect(tapsilog?.category).toBe('Protein');
    expect(haloHalo?.category).toBe('Snacks & Drinks');
    expect(getFoodVisual(adobo!).emoji).toBe('🍗');

    const sampleDate = new Date(2026, 11, 29, 18, 5, 9);
    const t12 = formatLiveTime(sampleDate, '12h');
    const t24 = formatLiveTime(sampleDate, '24h');
    expect(t12).toMatch(/6:05:09/);
    expect(t24).toMatch(/18:05:09/);

    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    expect(result.current.settings.timeFormat).toBe('12h');
    act(() => {
      result.current.updateSettings({ timeFormat: '24h' });
    });
    expect(result.current.settings.timeFormat).toBe('24h');
  });

  it('supports automatic local backup snapshot and restore', () => {
    localStorage.removeItem(AUTO_BACKUP_STORAGE_KEY);
    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    expect(result.current.settings.autoBackupEnabled).toBe(true);
    expect(result.current.settings.autoBackupFrequency).toBe('daily');

    const firstPlanId = result.current.plans[0].id;
    act(() => {
      result.current.renamePlan(firstPlanId, 'Backed Up Plan');
    });

    act(() => {
      const res = result.current.runAutoBackupNow();
      expect(res.ok).toBe(true);
    });
    expect(result.current.hasAutoBackupSnapshot).toBe(true);
    expect(localStorage.getItem(AUTO_BACKUP_STORAGE_KEY)).toBeTruthy();

    act(() => {
      result.current.resetData();
    });
    expect(result.current.plans.find((p) => p.id === firstPlanId)?.name).not.toBe(
      'Backed Up Plan'
    );

    act(() => {
      const restored = result.current.restoreAutoBackup();
      expect(restored.ok).toBe(true);
    });
    expect(result.current.plans.find((p) => p.id === firstPlanId)?.name).toBe(
      'Backed Up Plan'
    );
  });

  it('records historical biometrics snapshot (weight, height, BMI, age) on addWeightEntry', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    act(() => {
      result.current.updateBodyProfile({ birthDate: '1998-06-15', heightCm: 175 });
    });
    let entry: ReturnType<typeof result.current.addWeightEntry>;
    act(() => {
      entry = result.current.addWeightEntry({
        date: '2026-12-29',
        weightKg: 70,
        note: 'Morning fasted',
      });
    });
    expect(entry!.weightKg).toBe(70);
    expect(entry!.heightCm).toBe(175);
    expect(entry!.bmi).toBe(calculateBmi(70, 175));
    expect(entry!.age).toBe(calculateAgeFromBirthDate('1998-06-15'));
    const stored = result.current.weightEntries.find((w) => w.date === '2026-12-29');
    expect(stored?.bmi).toBe(calculateBmi(70, 175));
    expect(stored?.heightCm).toBe(175);
    expect(stored?.age).toBe(calculateAgeFromBirthDate('1998-06-15'));
  });

  it('persists and formats loggedAt time for weight and meal entries', () => {
    const iso = combineDateAndTimeToIso('2026-12-29', '18:30');
    expect(formatLoggedTime(iso, '24h')).toMatch(/18:30/);
    expect(formatLoggedTime(iso, '12h')).toMatch(/6:30/);

    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    let wt: ReturnType<typeof result.current.addWeightEntry>;
    let meal: ReturnType<typeof result.current.addCalorieLog>;
    act(() => {
      wt = result.current.addWeightEntry({
        date: '2026-12-29',
        weightKg: 71.2,
        loggedAt: iso,
      });
      meal = result.current.addCalorieLog({
        date: '2026-12-29',
        name: 'Chicken Adobo',
        calories: 330,
        protein: 39,
        loggedAt: iso,
      });
    });
    expect(wt!.loggedAt).toBe(iso);
    expect(meal!.loggedAt).toBe(iso);
  });
});
