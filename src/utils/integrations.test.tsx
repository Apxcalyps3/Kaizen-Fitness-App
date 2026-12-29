import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  FitnessProvider,
  hydrateState,
  useFitnessStore,
} from '../store/useFitnessStore';
import { DEFAULT_SETTINGS, STARTER_EXERCISES } from '../data/exercises';
import type { OutdoorRoute } from '../types/workout';
import { buildTcxXml } from './stravaExport';
import { parseCsvLine, parseWorkoutCsv } from './workoutImport';

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <FitnessProvider>{children}</FitnessProvider>
);

const BASE_ROUTE: OutdoorRoute = {
  id: 'route-1',
  name: 'Morning Run & Hills',
  activityType: 'run',
  startedAt: '2026-12-29T06:00:00.000Z',
  completedAt: '2026-12-29T06:30:00.000Z',
  durationSeconds: 1800,
  distanceKm: 5.2,
  avgPaceMinPerKm: 5.77,
  caloriesBurned: 365,
  points: [
    { lat: 14.5995, lng: 120.9842, timestamp: 1798524000000, altitude: 12.4 },
    { lat: 14.6025, lng: 120.9872, timestamp: 1798524900000, altitude: 18.1 },
    { lat: 14.6055, lng: 120.9902, timestamp: 1798525800000 },
  ],
};

describe('buildTcxXml', () => {
  it('builds valid Garmin TCX v2 XML for running with escaped notes and cumulative meters', () => {
    const xml = buildTcxXml(BASE_ROUTE);
    expect(xml).toContain('<TrainingCenterDatabase');
    expect(xml).toContain('<Activity Sport="Running">');
    expect(xml).toContain('<TotalTimeSeconds>1800.0</TotalTimeSeconds>');
    expect(xml).toContain('<DistanceMeters>5200.0</DistanceMeters>');
    expect(xml).toContain('<Calories>365</Calories>');
    expect(xml).toContain('<AltitudeMeters>12.4</AltitudeMeters>');
    expect(xml).toContain('<Notes>Morning Run &amp; Hills</Notes>');
    expect(xml).toContain('<LatitudeDegrees>14.5995000</LatitudeDegrees>');
    expect(xml).toContain('<DistanceMeters>0.0</DistanceMeters>');
  });

  it('maps cycling to Biking and walking/hiking to Other', () => {
    expect(buildTcxXml({ ...BASE_ROUTE, activityType: 'cycle' })).toContain(
      '<Activity Sport="Biking">'
    );
    expect(buildTcxXml({ ...BASE_ROUTE, activityType: 'walk' })).toContain(
      '<Activity Sport="Other">'
    );
    expect(buildTcxXml({ ...BASE_ROUTE, activityType: 'hike' })).toContain(
      '<Activity Sport="Other">'
    );
  });
});

describe('workoutImport', () => {
  it('parses RFC-4180 CSV lines with quoted commas and escaped quotes', () => {
    expect(parseCsvLine('2026-12-20,"Push, Heavy","Incline ""DB"" Press",1,30,10')).toEqual([
      '2026-12-20',
      'Push, Heavy',
      'Incline "DB" Press',
      '1',
      '30',
      '10',
    ]);
  });

  it('parses Strong CSV format, matches Kaizen exercises, preserves custom names, and handles timed sets', () => {
    const csv = [
      'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Seconds',
      '2026-12-20 08:30:00,"Upper, Strength",45m,Push-Ups,1,0,15,0',
      '2026-12-20 08:30:00,"Upper, Strength",45m,Push-Ups,2,10,12,0',
      '2026-12-20 08:30:00,"Upper, Strength",45m,My Custom Lift,1,50,8,0',
      '2026-12-20 08:30:00,"Upper, Strength",45m,Plank,1,0,0,60',
    ].join('\n');

    const res = parseWorkoutCsv(csv, STARTER_EXERCISES);
    expect(res.errors).toEqual([]);
    expect(res.skippedRows).toBe(0);
    expect(res.logs.length).toBe(1);

    const log = res.logs[0];
    expect(log.planName).toBe('Upper, Strength');
    expect(log.durationSeconds).toBe(2700);
    expect(log.entries.length).toBe(3);

    const pushUps = log.entries.find((e) => e.exerciseName === 'Push-Ups');
    expect(pushUps?.sets.length).toBe(2);
    expect(pushUps?.sets[1].weight).toBe(10);
    expect(pushUps?.sets[1].reps).toBe('12');

    const custom = log.entries.find((e) => e.exerciseName === 'My Custom Lift');
    expect(custom?.exerciseId).toBe('imported-my-custom-lift');

    const plank = log.entries.find((e) => e.exerciseName === 'Plank');
    expect(plank?.setStyle).toBe('timed');
    expect(plank?.sets[0].reps).toBe('60s');
    expect(res.matchedExercises).toBeGreaterThanOrEqual(2);
  });

  it('parses Hevy CSV format and converts weight_lbs to kg', () => {
    const csv = [
      'title,start_time,end_time,exercise_title,set_index,weight_lbs,reps,duration_seconds',
      'Leg Day,2026-12-21T07:00:00Z,2026-12-21T08:00:00Z,Goblet Squat,0,44.09,10,0',
      'Leg Day,2026-12-21T07:00:00Z,2026-12-21T08:00:00Z,Goblet Squat,1,44.09,12,0',
    ].join('\n');

    const res = parseWorkoutCsv(csv, STARTER_EXERCISES);
    expect(res.errors).toEqual([]);
    expect(res.logs.length).toBe(1);
    expect(res.logs[0].durationSeconds).toBe(3600);
    expect(res.logs[0].entries[0].sets[0].weight).toBeCloseTo(20, 0);
    expect(res.logs[0].entries[0].sets[0].setNumber).toBe(1);
  });

  it('returns clear errors on empty or invalid CSV headers', () => {
    expect(parseWorkoutCsv('', STARTER_EXERCISES).errors.length).toBe(1);
    const bad = parseWorkoutCsv('Foo,Bar\n1,2', STARTER_EXERCISES);
    expect(bad.logs).toEqual([]);
    expect(bad.errors[0]).toContain('Missing required CSV columns');
  });
});

describe('connectedApps hydration & store actions', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('hydrates connectedApps safely and defaults to empty object', () => {
    const emptyState = hydrateState({
      exercises: STARTER_EXERCISES,
      plans: [],
      logs: [],
      settings: { ...DEFAULT_SETTINGS },
    });
    expect(emptyState.connectedApps).toEqual({});

    const populated = hydrateState({
      exercises: STARTER_EXERCISES,
      plans: [],
      logs: [],
      settings: { ...DEFAULT_SETTINGS },
      connectedApps: {
        strava: {
          enabled: true,
          syncMethod: 'file_export',
          lastSyncedAt: '2026-12-29T08:00:00.000Z',
        },
        invalid: { enabled: 'yes' } as unknown as { enabled: boolean; syncMethod: 'health_connect' },
      },
    });
    expect(populated.connectedApps).toEqual({
      strava: {
        enabled: true,
        syncMethod: 'file_export',
        lastSyncedAt: '2026-12-29T08:00:00.000Z',
      },
    });
  });

  it('toggles connected apps, marks synced timestamps, and imports workout logs with deduplication', () => {
    const { result } = renderHook(() => useFitnessStore(), { wrapper });

    act(() => {
      result.current.toggleConnectedApp('strava', true, 'file_export');
    });
    expect(result.current.connectedApps.strava).toEqual({
      enabled: true,
      syncMethod: 'file_export',
    });

    act(() => {
      result.current.markAppSynced('strava', 'file_export', '2026-12-29T09:15:00.000Z');
    });
    expect(result.current.connectedApps.strava?.lastSyncedAt).toBe(
      '2026-12-29T09:15:00.000Z'
    );

    const csv = [
      'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps',
      '2026-12-22 10:00:00,Test Session,30m,Push-Ups,1,0,20',
    ].join('\n');
    const parsed = parseWorkoutCsv(csv, result.current.exercises);

    act(() => {
      result.current.importWorkoutLogs(parsed.logs);
    });
    expect(result.current.logs.length).toBe(1);
    expect(result.current.logs[0].planName).toBe('Test Session');

    // Re-importing the exact same CSV log is deduplicated
    act(() => {
      result.current.importWorkoutLogs(parsed.logs);
    });
    expect(result.current.logs.length).toBe(1);
  });
});
