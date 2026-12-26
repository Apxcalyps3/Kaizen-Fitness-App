import { describe, expect, it } from 'vitest';
import type {
  BodyProfile,
  CalorieLogEntry,
  StepEntry,
  WeightEntry,
  WorkoutLog,
  WorkoutPlan,
} from '../types/workout';
import {
  buildActivityCalendarIndex,
  calculateConsistencyStats,
  getMonthGridCells,
  getWeekDateKeys,
  getWeekdayShort,
} from './activityCalendar';

const BASE_PROFILE: BodyProfile = {
  age: 28,
  sex: 'male',
  heightCm: 175,
  activityLevel: 'moderate',
  goal: 'maintain',
  dailyCalorieTarget: 2400,
  dailyProteinTarget: 150,
  dailyStepTarget: 8000,
};

function makePlan(id: string, name: string, scheduledDays: string[]): WorkoutPlan {
  return {
    id,
    name,
    scheduledDays,
    exercises: [
      { id: `${id}-pe1`, exerciseId: 'ex-bench-press', sets: 3, reps: '10', restSeconds: 90 },
    ],
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
  };
}

function makeLog(id: string, planId: string, planName: string, year: number, month1: number, day: number, hour = 10): WorkoutLog {
  const localCompletedAt = new Date(year, month1 - 1, day, hour, 0, 0).toISOString();
  return {
    id,
    planId,
    planName,
    startedAt: localCompletedAt,
    completedAt: localCompletedAt,
    durationSeconds: 2400,
    entries: [
      {
        exerciseId: 'ex-bench-press',
        exerciseName: 'Bench Press',
        sets: [{ setNumber: 1, reps: '10', completed: true }],
      },
    ],
  };
}

describe('activityCalendar utilities', () => {
  it('computes weekday short names and Monday-first week ranges for Mon, Wed, and Sun anchors', () => {
    expect(getWeekdayShort('2026-12-21')).toBe('Mon');
    expect(getWeekdayShort('2026-12-23')).toBe('Wed');
    expect(getWeekdayShort('2026-12-27')).toBe('Sun');

    const expectedWeek = [
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ];

    expect(getWeekDateKeys('2026-12-21')).toEqual(expectedWeek);
    expect(getWeekDateKeys('2026-12-23')).toEqual(expectedWeek);
    expect(getWeekDateKeys('2026-12-27')).toEqual(expectedWeek);
  });

  it('builds Monday-first month grids with multiples of 7 and accurate leap-year boundaries', () => {
    const dec2026 = getMonthGridCells(2026, 11);
    expect(dec2026.length % 7).toBe(0);
    expect(dec2026[0].weekday).toBe('Mon');
    expect(dec2026[dec2026.length - 1].weekday).toBe('Sun');
    expect(dec2026.filter((c) => c.inCurrentMonth)).toHaveLength(31);
    expect(dec2026[0].dateKey).toBe('2026-11-30');
    expect(dec2026[0].inCurrentMonth).toBe(false);

    const feb2024 = getMonthGridCells(2024, 1);
    expect(feb2024.length % 7).toBe(0);
    expect(feb2024.filter((c) => c.inCurrentMonth)).toHaveLength(29);

    const feb2026 = getMonthGridCells(2026, 1);
    expect(feb2026.length % 7).toBe(0);
    expect(feb2026.filter((c) => c.inCurrentMonth)).toHaveLength(28);
  });

  it('matches weekday plans, excludes completed plans from pending, and aggregates daily metrics', () => {
    const plans: WorkoutPlan[] = [
      makePlan('plan-upper', 'Upper Strength', ['Mon', 'Thu']),
      makePlan('plan-cardio', 'Cardio Express', ['Thu']),
    ];
    const logs: WorkoutLog[] = [
      makeLog('log-1', 'plan-upper', 'Upper Strength', 2026, 12, 24, 18), // Thu
    ];
    const stepEntries: StepEntry[] = [
      { date: '2026-12-24', steps: 9500, source: 'manual', updatedAt: '2026-12-24T20:00:00.000Z' },
      { date: '2026-12-25', steps: 4200, source: 'manual', updatedAt: '2026-12-25T15:00:00.000Z' },
    ];
    const calorieLogs: CalorieLogEntry[] = [
      { id: 'c1', date: '2026-12-24', name: 'Oats', calories: 450, protein: 20, carbs: 65, fat: 10, loggedAt: '2026-12-24T08:00:00.000Z' },
      { id: 'c2', date: '2026-12-24', name: 'Chicken & Rice', calories: 680, protein: 52.5, carbs: 74.5, fat: 14.2, loggedAt: '2026-12-24T13:00:00.000Z' },
    ];
    const weightEntries: WeightEntry[] = [
      { id: 'w1', date: '2026-12-22', weightKg: 75.2 },
      { id: 'w2', date: '2026-12-24', weightKg: 74.8 },
    ];

    const index = buildActivityCalendarIndex({
      plans,
      logs,
      stepEntries,
      calorieLogs,
      weightEntries,
      bodyProfile: BASE_PROFILE,
    });

    const thu = index.getDaySummary('2026-12-24');
    expect(thu.weekday).toBe('Thu');
    expect(thu.scheduledPlans.map((p) => p.id)).toEqual(['plan-upper', 'plan-cardio']);
    expect(thu.pendingScheduledPlans.map((p) => p.id)).toEqual(['plan-cardio']);
    expect(thu.completedWorkouts.map((l) => l.id)).toEqual(['log-1']);
    expect(thu.hasWorkout).toBe(true);
    expect(thu.hasScheduledPlan).toBe(true);
    expect(thu.steps).toBe(9500);
    expect(thu.stepsGoalMet).toBe(true);
    expect(thu.calories).toBe(1130);
    expect(thu.protein).toBe(72.5);
    expect(thu.carbs).toBe(139.5);
    expect(thu.fat).toBe(24.2);
    expect(thu.foodEntryCount).toBe(2);
    expect(thu.weightEntry?.weightKg).toBe(74.8);
    expect(thu.hasActivityMetric).toBe(true);

    const fri = index.getDaySummary('2026-12-25');
    expect(fri.scheduledPlans).toHaveLength(0);
    expect(fri.steps).toBe(4200);
    expect(fri.stepsGoalMet).toBe(false);
    expect(fri.calories).toBe(0);
    expect(fri.foodEntryCount).toBe(0);
    expect(fri.weightEntry).toBeNull();
    expect(fri.hasActivityMetric).toBe(false);

    expect(index.latestWeightEntry?.weightKg).toBe(74.8);
    expect(index.latestWeightEntry?.date).toBe('2026-12-24');
  });

  it('calculates weekly, monthly, and streak consistency stats accurately', () => {
    const activeTodayLogs: WorkoutLog[] = [
      makeLog('l1', 'p1', 'Push', 2026, 12, 27, 9),
      makeLog('l2', 'p1', 'Push', 2026, 12, 27, 17), // same day counted once for streak
      makeLog('l3', 'p2', 'Pull', 2026, 12, 26, 10),
      makeLog('l4', 'p3', 'Legs', 2026, 12, 25, 10),
      makeLog('l5', 'p1', 'Push', 2026, 12, 10, 10), // same month, prior week
      makeLog('l6', 'p1', 'Push', 2026, 11, 29, 10), // prior month
    ];
    expect(calculateConsistencyStats(activeTodayLogs, '2026-12-27')).toEqual({
      workoutsThisWeek: 4,
      workoutsThisMonth: 5,
      currentStreak: 3,
    });

    // Active via yesterday when today has no logged workout yet
    const activeYesterdayLogs: WorkoutLog[] = [
      makeLog('l1', 'p2', 'Pull', 2026, 12, 26, 10),
      makeLog('l2', 'p3', 'Legs', 2026, 12, 25, 10),
    ];
    expect(calculateConsistencyStats(activeYesterdayLogs, '2026-12-27')).toEqual({
      workoutsThisWeek: 2,
      workoutsThisMonth: 2,
      currentStreak: 2,
    });

    // Broken streak after 2+ days gap
    const brokenLogs: WorkoutLog[] = [
      makeLog('l1', 'p2', 'Pull', 2026, 12, 24, 10),
    ];
    expect(calculateConsistencyStats(brokenLogs, '2026-12-27')).toEqual({
      workoutsThisWeek: 1,
      workoutsThisMonth: 1,
      currentStreak: 0,
    });
  });
});
