import { describe, expect, it } from 'vitest';
import { STARTER_EXERCISES } from '../data/exercises';
import type {
  BodyProfile,
  CalorieLogEntry,
  HeartRateLog,
  OutdoorRoute,
  SleepLog,
  VitalLog,
  WeightEntry,
} from '../types/workout';
import type { ActiveExerciseState } from './guidedWorkout';
import {
  applyAmberTrimToEntries,
  applyRedLightSessionToEntries,
  evaluateConcurrentInterference,
  evaluateReadinessGate,
} from './readinessGate';
import {
  auditWeeklyMovementPatterns,
  computeFractionalWeeklyVolume,
  getAutoregulationCue,
} from './workoutProgramming';

const BASE_PROFILE: BodyProfile = {
  age: 38,
  sex: 'male',
  heightCm: 175,
  activityLevel: 'moderate',
  goal: 'maintain',
  dailyCalorieTarget: 2200,
  dailyProteinTarget: 150,
  dailyStepTarget: 8000,
};

const BY_ID = new Map(STARTER_EXERCISES.map((ex) => [ex.id, ex]));
const lookup = (id: string) => BY_ID.get(id);

describe('computeFractionalWeeklyVolume', () => {
  it('counts 1.0 direct primary sets and 0.5 indirect secondary sets (deduplicated per exercise)', () => {
    const mockEx = {
      ...STARTER_EXERCISES[0],
      id: 'mock-press',
      muscleGroup: 'Chest' as const,
      secondaryMuscles: ['triceps', 'front_delts', 'side_delts'] as const,
      trainingStyle: 'Strength' as const,
    };
    const volume = computeFractionalWeeklyVolume(
      [{ exercises: [{ id: 'p1', exerciseId: 'mock-press', sets: 4, reps: '8-10', restSeconds: 90 }] }],
      () => ({
        ...mockEx,
        secondaryMuscles: [...mockEx.secondaryMuscles],
      }),
      'Beginner'
    );
    const byGroup = new Map(volume.map((v) => [v.muscleGroup, v]));
    expect(byGroup.get('Chest')?.directSets).toBe(4);
    expect(byGroup.get('Chest')?.fractionalSets).toBe(4);
    expect(byGroup.get('Arms')?.indirectSets).toBe(4);
    expect(byGroup.get('Arms')?.fractionalSets).toBe(2);
    // front_delts and side_delts both map to Shoulders -> counted ONCE (4 * 0.5 = 2)
    expect(byGroup.get('Shoulders')?.indirectSets).toBe(4);
    expect(byGroup.get('Shoulders')?.fractionalSets).toBe(2);
  });
});

describe('evaluateReadinessGate', () => {
  const today = '2026-12-29';

  it('returns no_data when no biometric logs exist', () => {
    const res = evaluateReadinessGate({
      sleepLogs: [],
      heartRateLogs: [],
      vitalLogs: [],
      calorieLogs: [],
      weightEntries: [],
      bodyProfile: BASE_PROFILE,
      todayKey: today,
    });
    expect(res.status).toBe('no_data');
    expect(res.hasData).toBe(false);
  });

  it('flags Green for solid sleep, stable RHR, and adequate protein', () => {
    const sleepLogs: SleepLog[] = [
      { id: 's1', date: today, bedTime: '22:30', wakeTime: '06:30', durationMinutes: 480, quality: 4 },
    ];
    const heartRateLogs: HeartRateLog[] = [
      { id: 'h1', date: '2026-12-10', time: '07:00', bpm: 58, context: 'resting' },
      { id: 'h2', date: '2026-12-20', time: '07:00', bpm: 60, context: 'resting' },
      { id: 'h3', date: today, time: '07:00', bpm: 59, context: 'resting' },
    ];
    const weightEntries: WeightEntry[] = [{ id: 'w1', date: today, weightKg: 75 }];
    const calorieLogs: CalorieLogEntry[] = [
      { id: 'c1', date: today, name: 'Meals', calories: 2200, protein: 135, loggedAt: `${today}T12:00:00Z` },
    ];
    const res = evaluateReadinessGate({
      sleepLogs,
      heartRateLogs,
      vitalLogs: [],
      calorieLogs,
      weightEntries,
      bodyProfile: BASE_PROFILE,
      todayKey: today,
    });
    expect(res.status).toBe('green');
    expect(res.hasData).toBe(true);
    expect(res.metrics).toHaveLength(3);
  });

  it('flags Amber for 6–7h sleep or +3 to +5 bpm RHR or moderate protein', () => {
    const res = evaluateReadinessGate({
      sleepLogs: [
        { id: 's1', date: today, bedTime: '23:30', wakeTime: '06:00', durationMinutes: 390, quality: 3 },
      ],
      heartRateLogs: [],
      vitalLogs: [],
      calorieLogs: [],
      weightEntries: [],
      bodyProfile: BASE_PROFILE,
      todayKey: today,
    });
    expect(res.status).toBe('amber');
    expect(res.metrics[0].id).toBe('sleep');
  });

  it('flags Red for <=6h sleep, elevated RHR >= +5 bpm, low protein <1.0 g/kg, or suppressed HRV', () => {
    const baselineHr: HeartRateLog[] = [
      { id: 'b1', date: '2026-12-05', time: '07:00', bpm: 56, context: 'resting' },
      { id: 'b2', date: '2026-12-12', time: '07:00', bpm: 56, context: 'resting' },
      { id: 'r1', date: today, time: '07:00', bpm: 63, context: 'resting' },
    ];
    const vitalLogs: VitalLog[] = [
      { id: 'v1', date: '2026-12-05', time: '07:00', hrvMs: 70 },
      { id: 'v2', date: '2026-12-10', time: '07:00', hrvMs: 72 },
      { id: 'v3', date: '2026-12-15', time: '07:00', hrvMs: 68 },
      { id: 'v4', date: today, time: '07:00', hrvMs: 42 },
    ];
    const res = evaluateReadinessGate({
      sleepLogs: [],
      heartRateLogs: baselineHr,
      vitalLogs,
      calorieLogs: [
        { id: 'c1', date: today, name: 'Light', calories: 1400, protein: 60, loggedAt: `${today}T12:00:00Z` },
      ],
      weightEntries: [{ id: 'w1', date: today, weightKg: 80 }],
      bodyProfile: BASE_PROFILE,
      todayKey: today,
    });
    expect(res.status).toBe('red');
    expect(res.metrics.find((m) => m.id === 'hrv')?.status).toBe('red');
    expect(res.metrics.find((m) => m.id === 'rhr')?.status).toBe('red');
    expect(res.metrics.find((m) => m.id === 'protein')?.status).toBe('red');
    expect(res.metrics.find((m) => m.id === 'protein')?.detail).toContain('35+');
  });
});

describe('concurrent interference & non-destructive session trims', () => {
  const lowerPlan = {
    name: 'Lower A',
    exercises: [
      { id: 'e1', exerciseId: 'ex-barbell-squat', sets: 4, reps: '6-8', restSeconds: 180, targetRir: '1-2' },
    ],
  };
  const runRoute: OutdoorRoute = {
    id: 'r1',
    name: 'Morning Run',
    activityType: 'run',
    startedAt: '2026-12-29T06:00:00Z',
    completedAt: '2026-12-29T06:35:00Z',
    durationSeconds: 2100,
    distanceKm: 5,
    avgPaceMinPerKm: 7,
    caloriesBurned: 380,
    points: [],
  };
  const cycleRoute: OutdoorRoute = { ...runRoute, id: 'r2', activityType: 'cycle' };

  it('shows no interference for Beginners and flags Red for trained run + lower body', () => {
    expect(
      evaluateConcurrentInterference({
        todayPlans: [lowerPlan],
        todayRoutes: [runRoute],
        bodyProfile: { sex: 'male' },
        difficulty: 'Beginner',
        getExerciseById: lookup,
      }).level
    ).toBe('none');

    const maleRun = evaluateConcurrentInterference({
      todayPlans: [lowerPlan],
      todayRoutes: [runRoute],
      bodyProfile: { sex: 'male' },
      difficulty: 'Advanced',
      getExerciseById: lookup,
    });
    expect(maleRun.level).toBe('red');
    expect(maleRun.recommendation).toContain('males');

    const femaleCycle = evaluateConcurrentInterference({
      todayPlans: [lowerPlan],
      todayRoutes: [cycleRoute],
      bodyProfile: { sex: 'female' },
      difficulty: 'Intermediate',
      getExerciseById: lookup,
    });
    expect(femaleCycle.level).toBe('amber');
  });

  it('trims sets non-destructively for Amber and Red adjustments and computes RIR cues', () => {
    const entries: ActiveExerciseState[] = [
      {
        exerciseId: 'ex-bench-press',
        exerciseName: 'Bench Press',
        formTip: '',
        primaryMuscles: ['chest'],
        restSeconds: 120,
        targetReps: '8-10',
        targetRir: '1-2',
        sets: [
          { setNumber: 1, reps: '8-10', completed: false },
          { setNumber: 2, reps: '8-10', completed: false },
          { setNumber: 3, reps: '8-10', completed: false },
          { setNumber: 4, reps: '8-10', completed: false },
        ],
      },
    ];

    const amber = applyAmberTrimToEntries(entries);
    expect(amber[0].sets).toHaveLength(3);
    expect(amber[0].targetRir).toBe('2-3');
    // Original unchanged
    expect(entries[0].sets).toHaveLength(4);

    const red = applyRedLightSessionToEntries(entries);
    expect(red[0].sets).toHaveLength(2);
    expect(red[0].targetRir).toBe('3-4');

    expect(
      getAutoregulationCue({
        targetRir: '1-2',
        loggedRir: 2,
        repsLogged: '10',
        targetReps: '8-10',
        progressionRule: 'double',
      }).tone
    ).toBe('positive');

    expect(
      getAutoregulationCue({
        targetRir: '2-3',
        loggedRir: 0,
        repsLogged: '6',
        targetReps: '8-10',
      }).tone
    ).toBe('caution');
  });

  it('flags missing pull-up bar / rings for vertical pull in bodyweight setups', () => {
    const bwOnly = STARTER_EXERCISES.filter((e) => e.equipment === 'Bodyweight').slice(0, 5);
    const audit = auditWeeklyMovementPatterns(bwOnly, ['Bodyweight']);
    expect(audit.hints.length).toBeGreaterThan(0);
    expect(audit.hints.some((h) => /pull-up bar|rings|unilateral/i.test(h))).toBe(true);
  });
});
