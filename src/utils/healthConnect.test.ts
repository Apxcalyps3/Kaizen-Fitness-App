import { describe, expect, it } from 'vitest';
import {
  fetchRecentBloodPressure,
  fetchRecentHeartRate,
  fetchRecentHrv,
  fetchRecentNutritionSummary,
  fetchRecentSleepSessions,
  fetchRecentSteps,
  fetchRecentWeightEntries,
  getHealthConnectStatus,
  getPermissionStatus,
  hasStepPermission,
  isHealthConnectPlatform,
  openHealthConnectSettings,
  parsePermissionStatus,
  requestPermissions,
  requestSyncPermissions,
  writeNutritionEntry,
  writeWeightEntry,
  writeWorkoutSession,
} from './healthConnect';

describe('healthConnect', () => {
  it('parses valid, partial, and malformed permission status payloads', () => {
    expect(
      parsePermissionStatus({
        steps: true,
        workouts: false,
        weight: true,
        nutrition: true,
      })
    ).toEqual({
      steps: true,
      workouts: false,
      weight: true,
      nutrition: true,
    });

    expect(parsePermissionStatus({ steps: 1, weight: 'yes' })).toEqual({
      steps: true,
      workouts: false,
      weight: true,
      nutrition: false,
    });

    expect(parsePermissionStatus(null)).toEqual({
      steps: false,
      workouts: false,
      weight: false,
      nutrition: false,
    });

    expect(parsePermissionStatus(undefined)).toEqual({
      steps: false,
      workouts: false,
      weight: false,
      nutrition: false,
    });
  });

  it('reports unavailable and no-ops cleanly on web/jsdom without throwing', async () => {
    expect(isHealthConnectPlatform()).toBe(false);
    await expect(getHealthConnectStatus()).resolves.toEqual({
      available: false,
      status: 'unavailable',
    });
    await expect(getPermissionStatus()).resolves.toEqual({
      steps: false,
      workouts: false,
      weight: false,
      nutrition: false,
    });
    await expect(
      requestSyncPermissions(['steps', 'workouts', 'weight', 'nutrition'])
    ).resolves.toEqual({
      steps: false,
      workouts: false,
      weight: false,
      nutrition: false,
    });
    await expect(hasStepPermission()).resolves.toBe(false);
    await expect(requestPermissions()).resolves.toEqual({ granted: false });
    await expect(fetchRecentSteps(14, '2026-12-26')).resolves.toEqual([]);
    await expect(fetchRecentWeightEntries(14, '2026-12-26')).resolves.toEqual([]);
    await expect(fetchRecentNutritionSummary(14, '2026-12-26')).resolves.toEqual(
      []
    );
    await expect(fetchRecentSleepSessions(14, '2026-12-26')).resolves.toEqual([]);
    await expect(fetchRecentHeartRate(14, '2026-12-26')).resolves.toEqual([]);
    await expect(fetchRecentHrv(14, '2026-12-26')).resolves.toEqual([]);
    await expect(fetchRecentBloodPressure(14, '2026-12-26')).resolves.toEqual([]);
    await expect(
      writeWorkoutSession({
        title: 'Push Day',
        startedAt: '2026-12-26T08:00:00.000Z',
        completedAt: '2026-12-26T08:45:00.000Z',
        activeCalories: 270,
      })
    ).resolves.toBe(false);
    await expect(
      writeWeightEntry({ date: '2026-12-26', weightKg: 74.5 })
    ).resolves.toBe(false);
    await expect(
      writeNutritionEntry({
        name: 'Chicken & Rice',
        date: '2026-12-26',
        calories: 620,
        protein: 48,
        carbs: 68,
        fat: 14,
      })
    ).resolves.toBe(false);
    await expect(openHealthConnectSettings()).resolves.toBe(false);
  });
});
