import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FitnessProvider, STORAGE_KEY, useFitnessStore } from './useFitnessStore';

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <FitnessProvider>{children}</FitnessProvider>
);

describe('useFitnessStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('seeds 40+ curated exercises and 2 starter plans on first launch', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    expect(result.current.exercises.length).toBeGreaterThanOrEqual(40);
    expect(result.current.plans.length).toBe(2);
    expect(result.current.settings.weightUnit).toBe('kg');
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

  it('adds and deletes a custom exercise', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    const initialCount = result.current.exercises.length;

    let customId = '';
    act(() => {
      const ex = result.current.addCustomExercise({
        name: 'Bulgarian Split Squat',
        muscleGroup: 'Legs',
        equipment: 'Dumbbell',
        formTip: 'Keep front shin mostly vertical and drive through the mid-foot.',
      });
      customId = ex.id;
    });

    expect(result.current.exercises.length).toBe(initialCount + 1);
    expect(result.current.getExerciseById(customId)?.isCustom).toBe(true);

    act(() => {
      result.current.deleteCustomExercise(customId);
    });
    expect(result.current.getExerciseById(customId)).toBeUndefined();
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
      result.current.updateSettings({ weightUnit: 'lbs' });
    });

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();
    unmount();

    const remounted = renderHook(() => useFitnessStore(), { wrapper });
    expect(remounted.result.current.logs).toHaveLength(1);
    expect(remounted.result.current.logs[0].planName).toBe('Upper Body Strength');
    expect(remounted.result.current.settings.weightUnit).toBe('lbs');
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
