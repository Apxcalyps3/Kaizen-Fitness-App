import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { FitnessProvider, useFitnessStore } from '../store/useFitnessStore';
import {
  averageRestingBpm,
  calculateSleepDurationMinutes,
  classifyBloodPressure,
} from '../utils/healthVitals';
import { checkAndRequestLocationPermission } from '../utils/locationService';
import { getNowPlaying } from '../utils/musicController';
import { calculatePlatesPerSide } from '../utils/plateCalculator';
import {
  calculateRollingPaceAndSpeed,
  estimateOutdoorCalories,
  evaluatePaceZone,
  evaluateSpeedZone,
  shouldAcceptGpsPoint,
} from '../utils/routeTracker';
import { buildGpxXml } from '../utils/stravaExport';
import {
  clearWorkoutDraft,
  computeElapsedSeconds,
  computeRemainingSeconds,
  loadWorkoutDraft,
  saveWorkoutDraft,
} from '../utils/workoutDraft';

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  React.createElement(FitnessProvider, null, children);

describe('v1.5.1 / v1.6.0 upgrades', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('clears unread achievement badge count via markAchievementsSeen', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });

    act(() => {
      result.current.saveWorkoutLog({
        planId: 'p1',
        planName: 'Test Push',
        startedAt: '2026-12-29T10:00:00.000Z',
        completedAt: '2026-12-29T10:30:00.000Z',
        durationSeconds: 1800,
        entries: [],
      });
    });

    expect(result.current.unlockedAchievements.length).toBeGreaterThan(0);
    const unreadBefore = result.current.unlockedAchievements.filter(
      (a) => !result.current.seenAchievementIds.includes(a.id)
    );
    expect(unreadBefore.length).toBeGreaterThan(0);

    act(() => {
      result.current.markAchievementsSeen();
    });

    const unreadAfter = result.current.unlockedAchievements.filter(
      (a) => !result.current.seenAchievementIds.includes(a.id)
    );
    expect(unreadAfter.length).toBe(0);
  });

  it('swaps a plan exercise in place while preserving sets, reps, rest, weight & group metadata', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    const plan = result.current.plans[0];
    const target = plan.exercises[0];
    const alt = result.current.exercises.find((e) => e.id !== target.exerciseId)!;

    act(() => {
      result.current.swapPlanExercise(plan.id, target.id, alt.id);
    });

    const updatedPlan = result.current.plans.find((p) => p.id === plan.id)!;
    const updatedEntry = updatedPlan.exercises.find((pe) => pe.id === target.id)!;
    expect(updatedEntry.exerciseId).toBe(alt.id);
    expect(updatedEntry.sets).toBe(target.sets);
    expect(updatedEntry.reps).toBe(target.reps);
    expect(updatedEntry.restSeconds).toBe(target.restSeconds);
    expect(updatedEntry.weight).toBe(target.weight);
    expect(updatedEntry.groupId).toBe(target.groupId);
    expect(updatedEntry.groupType).toBe(target.groupType);
  });

  it('returns clean web fallback for getNowPlaying and location permissions', async () => {
    const np = await getNowPlaying();
    expect(np.native).toBe(false);
    expect(np.hasPermission).toBe(false);
    expect(np.isPlaying).toBe(false);

    const perm = await checkAndRequestLocationPermission();
    expect(['granted', 'denied', 'prompt']).toContain(perm);
  });

  it('persists workout drafts and computes timestamp-anchored elapsed & rest timers', () => {
    const start = Date.now() - 125_000;
    const restEnd = Date.now() + 45_000;
    saveWorkoutDraft({
      planId: 'plan-1',
      planName: 'Upper A',
      startedAt: new Date(start).toISOString(),
      startedAtTimestamp: start,
      restEndsAtTimestamp: restEnd,
      entries: [],
      updatedAt: Date.now(),
    });

    const loaded = loadWorkoutDraft();
    expect(loaded?.planId).toBe('plan-1');
    expect(computeElapsedSeconds(start, start + 60_500)).toBe(60);
    expect(computeRemainingSeconds(restEnd, restEnd - 12_200)).toBe(13);
    expect(computeRemainingSeconds(null)).toBeNull();

    clearWorkoutDraft();
    expect(loadWorkoutDraft()).toBeNull();
  });

  it('calculates barbell plates per side for kg and lbs with custom bar weights', () => {
    const kg = calculatePlatesPerSide(100, 'kg', 20);
    expect(kg.perSide).toEqual([
      { weight: 25, count: 1 },
      { weight: 15, count: 1 },
    ]);
    expect(kg.achievedWeight).toBe(100);
    expect(kg.remainder).toBe(0);

    const lbs = calculatePlatesPerSide(135, 'lbs');
    expect(lbs.barWeight).toBe(45);
    expect(lbs.perSide).toEqual([{ weight: 45, count: 1 }]);

    const barOnly = calculatePlatesPerSide(15, 'kg', 20);
    expect(barOnly.perSide).toEqual([]);
  });

  it('filters GPS noise and jump spikes with activity-aware thresholds', () => {
    const base = { lat: 14.6, lng: 120.98, timestamp: 1_000_000, accuracy: 10 };
    // Poor accuracy rejected
    expect(
      shouldAcceptGpsPoint(base, { ...base, lat: 14.6001, timestamp: 1_005_000, accuracy: 50 }, 'run')
    ).toBe(false);
    // Tiny stationary drift (<4m) rejected
    expect(
      shouldAcceptGpsPoint(base, { ...base, lat: 14.60001, timestamp: 1_005_000, accuracy: 8 }, 'run')
    ).toBe(false);
    // ~100m in 5s = 20 m/s -> rejected for run, accepted for cycle!
    const fast = { lat: 14.6009, lng: 120.98, timestamp: 1_005_000, accuracy: 8 };
    expect(shouldAcceptGpsPoint(base, fast, 'run')).toBe(false);
    expect(shouldAcceptGpsPoint(base, fast, 'cycle')).toBe(true);
  });

  it('evaluates rolling pace/speed, haptic zones, cycling calories, and GPX XML', () => {
    const pts = [
      { lat: 14.6, lng: 120.98, timestamp: 0 },
      { lat: 14.6018, lng: 120.98, timestamp: 60_000 }, // ~200m in 60s -> ~5:00/km, ~12 km/h
    ];
    const rolling = calculateRollingPaceAndSpeed(pts, 150);
    expect(rolling.paceMinPerKm).not.toBeNull();
    expect(rolling.speedKmh).not.toBeNull();

    expect(evaluatePaceZone(6.0, 6.0, 15)).toBe('on_target');
    expect(evaluatePaceZone(6.5, 6.0, 15)).toBe('too_slow');
    expect(evaluatePaceZone(5.5, 6.0, 15)).toBe('too_fast');

    expect(evaluateSpeedZone(20, 20, 2)).toBe('on_target');
    expect(evaluateSpeedZone(16, 20, 2)).toBe('too_slow');
    expect(evaluateSpeedZone(24, 20, 2)).toBe('too_fast');

    expect(estimateOutdoorCalories('cycle', 10, 70)).toBe(294);

    const gpx = buildGpxXml({
      id: 'r1',
      name: 'Morning Ride',
      activityType: 'cycle',
      startedAt: '2026-12-29T06:00:00.000Z',
      completedAt: '2026-12-29T06:30:00.000Z',
      durationSeconds: 1800,
      distanceKm: 10,
      avgPaceMinPerKm: 3,
      avgSpeedKmh: 20,
      caloriesBurned: 294,
      points: pts,
    });
    expect(gpx).toContain('<type>cycling</type>');
    expect(gpx).toContain('<trkpt lat="14.6000000" lon="120.9800000">');
  });

  it('classifies blood pressure, calculates overnight sleep duration, and averages resting BPM', () => {
    expect(classifyBloodPressure(115, 75).category).toBe('Normal');
    expect(classifyBloodPressure(125, 76).category).toBe('Elevated');
    expect(classifyBloodPressure(134, 82).category).toBe('Stage 1');
    expect(classifyBloodPressure(145, 92).category).toBe('Stage 2');
    expect(classifyBloodPressure(185, 122).category).toBe('Crisis');

    expect(calculateSleepDurationMinutes('23:15', '06:45')).toBe(450);
    expect(calculateSleepDurationMinutes('22:00', '06:00')).toBe(480);

    const avg = averageRestingBpm(
      [
        { id: '1', date: '2026-12-29', time: '07:00', bpm: 58, context: 'resting' },
        { id: '2', date: '2026-12-28', time: '07:00', bpm: 62, context: 'morning' },
        { id: '3', date: '2026-12-29', time: '16:00', bpm: 145, context: 'active' },
      ],
      7,
      new Date('2026-12-29T12:00:00Z')
    );
    expect(avg).toBe(60);
  });

  it('tracks cycling entries (auto-merging GPS rides), hydration, and health vitals in store', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });
    const today = '2026-12-29';

    act(() => {
      result.current.addOutdoorRoute({
        name: 'Loop Ride',
        activityType: 'cycle',
        startedAt: `${today}T06:00:00.000Z`,
        completedAt: `${today}T06:30:00.000Z`,
        durationSeconds: 1800,
        distanceKm: 8.5,
        avgPaceMinPerKm: 3.5,
        avgSpeedKmh: 17,
        caloriesBurned: 250,
        points: [],
      });
      result.current.addWaterIntake(today, 500);
      result.current.addWaterIntake(today, 250);
      result.current.addBloodPressureLog({
        date: today,
        time: '08:00',
        systolic: 118,
        diastolic: 76,
      });
      result.current.addHeartRateLog({
        date: today,
        time: '07:30',
        bpm: 61,
        context: 'resting',
      });
      result.current.addSleepLog({
        date: today,
        bedTime: '23:00',
        wakeTime: '07:00',
        quality: 4,
      });
      result.current.addVitalLog({
        date: today,
        time: '08:05',
        spo2Pct: 98,
        temperatureC: 36.6,
      });
    });

    expect(result.current.cyclingEntries.find((e) => e.date === today)?.distanceKm).toBe(8.5);
    expect(result.current.waterLogs.find((w) => w.date === today)?.amountMl).toBe(750);
    expect(result.current.bloodPressureLogs).toHaveLength(1);
    expect(result.current.heartRateLogs).toHaveLength(1);
    expect(result.current.sleepLogs[0].durationMinutes).toBe(480);
    expect(result.current.vitalLogs[0].spo2Pct).toBe(98);
  });
});
