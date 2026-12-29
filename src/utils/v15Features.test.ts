import { describe, expect, it } from 'vitest';
import {
  calculateEpley1RM,
  detectNewPRs,
  evaluateAchievements,
} from '../data/achievements';
import { DEFAULT_BODY_PROFILE, DEFAULT_SETTINGS, STARTER_EXERCISES } from '../data/exercises';
import type { WorkoutPlan } from '../types/workout';
import { buildActivityCalendarIndex } from './activityCalendar';
import { buildMusicLaunchUrl, sendMediaCommand } from './musicController';
import { buildReminderScheduleSpecs } from './notifications';
import { generateSmartPlans } from './planGenerator';
import {
  buildGoogleMapsRouteUrl,
  buildNearbySearchUrl,
  buildSvgPolylinePoints,
  calculatePaceMinPerKm,
  calculateRouteDistanceKm,
  formatPace,
  haversineDistanceKm,
} from './routeTracker';
import {
  computeEffectiveLoadKg,
  computeEntriesVolumeKg,
  estimateWorkoutCalories,
} from './workoutCalories';
import {
  auditSessionBalance,
  filterByAvailableEquipment,
  getExerciseOrderTier,
  orderExercisesCompoundFirst,
} from './workoutProgramming';

describe('v1.5.0 active/inactive plan filtering', () => {
  const plans: WorkoutPlan[] = [
    {
      id: 'p-active',
      name: 'Active Upper',
      isActive: true,
      scheduledDays: ['Mon', 'Thu'],
      exercises: [
        { id: 'pe1', exerciseId: 'ex-bench-press', sets: 3, reps: '8', restSeconds: 90 },
      ],
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
    {
      id: 'p-inactive',
      name: 'Paused Legs',
      isActive: false,
      scheduledDays: ['Mon', 'Wed'],
      exercises: [
        { id: 'pe2', exerciseId: 'ex-barbell-squat', sets: 3, reps: '8', restSeconds: 120 },
      ],
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
  ];

  it('hides inactive plans from Home calendar summaries', () => {
    const index = buildActivityCalendarIndex({
      plans,
      logs: [],
      stepEntries: [],
      calorieLogs: [],
      weightEntries: [],
      bodyProfile: DEFAULT_BODY_PROFILE,
    });
    const mon = index.getDaySummary('2026-12-21'); // Monday
    expect(mon.scheduledPlans.map((p) => p.id)).toEqual(['p-active']);
    const wed = index.getDaySummary('2026-12-23'); // Wednesday
    expect(wed.scheduledPlans).toHaveLength(0);
  });

  it('excludes inactive plans from notification reminder schedules', () => {
    const specs = buildReminderScheduleSpecs(plans, {
      ...DEFAULT_SETTINGS,
      workoutRemindersEnabled: true,
      workoutReminderTime: '18:00',
      dailyCheckInEnabled: false,
    });
    expect(specs).toHaveLength(2); // Mon & Thu only (not Wed)
    expect(specs.every((s) => !s.body.includes('Paused Legs'))).toBe(true);
  });
});

describe('v1.5.0 unilateral & dumbbell weight math + calories', () => {
  it('computes total vs per-hand dumbbell loads plus strap weight', () => {
    expect(computeEffectiveLoadKg(20, 'total')).toBe(20);
    expect(computeEffectiveLoadKg(12.5, 'per_hand')).toBe(25);
    expect(computeEffectiveLoadKg(10, 'per_hand', 2)).toBe(22);
    expect(computeEffectiveLoadKg(undefined, 'total', 3)).toBe(3);
  });

  it('computes unilateral volume across left + right reps accurately', () => {
    const volume = computeEntriesVolumeKg([
      {
        exerciseId: 'ex-db-row',
        exerciseName: 'Single-Arm Dumbbell Row',
        sets: [
          {
            setNumber: 1,
            reps: '10/10',
            repsLeft: '10',
            repsRight: '8',
            isUnilateral: true,
            weight: 15,
            weightMode: 'total',
            strapWeightKg: 1,
            completed: true,
          },
          {
            setNumber: 2,
            reps: '10',
            weight: 20,
            completed: false,
          },
        ],
      },
    ]);
    // (15 + 1) * (10 + 8) = 288
    expect(volume).toBe(288);
  });

  it('parses rep ranges using the leading integer and ignores timed sets in volume', () => {
    const volume = computeEntriesVolumeKg([
      {
        exerciseId: 'ex-incline-db',
        exerciseName: 'Incline Dumbbell Press',
        sets: [
          {
            setNumber: 1,
            reps: '10-12',
            weight: 0,
            weightMode: 'per_hand',
            strapWeightKg: 2,
            completed: true,
          },
          {
            setNumber: 2,
            reps: '8-10/8-10',
            repsLeft: '8-10',
            repsRight: '8-10',
            isUnilateral: true,
            weight: 10,
            weightMode: 'total',
            completed: true,
          },
          {
            setNumber: 3,
            reps: '45s',
            weight: 20,
            weightMode: 'total',
            completed: true,
          },
          {
            setNumber: 4,
            reps: '1:30',
            weight: 20,
            weightMode: 'total',
            completed: true,
          },
        ],
      },
    ]);
    // Set 1: (0*2 + 2) * 10 = 20
    // Set 2: 10 * (8 + 8) = 160
    // Set 3 & 4: timed sets = 0
    // Total = 180
    expect(volume).toBe(180);
  });

  it('estimates workout calories from METs, biometrics, load, and density', () => {
    expect(
      estimateWorkoutCalories({
        bodyWeightKg: 75,
        durationSeconds: 0,
        completedSets: 0,
      })
    ).toBe(0);

    const light = estimateWorkoutCalories({
      bodyWeightKg: 75,
      durationSeconds: 2700,
      completedSets: 12,
      totalLoadVolumeKg: 500,
      bodyProfile: { sex: 'female', age: 40, activityLevel: 'moderate' },
    });
    const heavy = estimateWorkoutCalories({
      bodyWeightKg: 85,
      durationSeconds: 2700,
      completedSets: 24,
      totalLoadVolumeKg: 6000,
      bodyProfile: { sex: 'male', age: 25, activityLevel: 'active' },
    });
    expect(light).toBeGreaterThan(100);
    expect(heavy).toBeGreaterThan(light);
  });
});

describe('v1.5.0 musicController', () => {
  it('builds safe deep links and defaults for Spotify, YouTube Music, Apple Music, and None', () => {
    expect(buildMusicLaunchUrl('none')).toBeNull();
    expect(buildMusicLaunchUrl('spotify')).toBe('spotify://');
    expect(buildMusicLaunchUrl('ytmusic')).toBe('https://music.youtube.com/');
    expect(buildMusicLaunchUrl('applemusic')).toBe('https://music.apple.com/');
    expect(
      buildMusicLaunchUrl('spotify', 'spotify:playlist:37i9dQZF1DX76Wlfdnj7AP')
    ).toBe('spotify:playlist:37i9dQZF1DX76Wlfdnj7AP');
    // Reject unsafe javascript: URLs and fall back to app default
    expect(buildMusicLaunchUrl('spotify', 'javascript:alert(1)')).toBe('spotify://');
  });

  it('falls back gracefully on web when native MediaControl plugin is unavailable', async () => {
    const res = await sendMediaCommand('playPause');
    expect(res.native).toBe(false);
    expect(res.handled).toBe(false);
    expect(res.message).toBeTruthy();
  });
});

describe('v1.5.0 routeTracker (Haversine, pace, SVG polyline & Google Maps URLs)', () => {
  const pts = [
    { lat: 14.5995, lng: 120.9842, timestamp: 0 },
    { lat: 14.6085, lng: 120.9842, timestamp: 300000 }, // ~1.00 km north
    { lat: 14.6175, lng: 120.9842, timestamp: 600000 }, // ~2.00 km total
  ];

  it('calculates Haversine distance, route total, and formatted pace', () => {
    const seg = haversineDistanceKm(pts[0], pts[1]);
    expect(seg).toBeGreaterThan(0.95);
    expect(seg).toBeLessThan(1.05);

    const total = calculateRouteDistanceKm(pts);
    expect(total).toBeGreaterThan(1.9);
    expect(total).toBeLessThan(2.1);

    const pace = calculatePaceMinPerKm(2, 600);
    expect(pace).toBe(5);
    expect(formatPace(pace)).toBe('5:00 /km');
    expect(calculatePaceMinPerKm(0.01, 100)).toBeNull();
    expect(formatPace(null)).toBe('--:--');
  });

  it('projects SVG polyline points and constructs Google Maps deep links', () => {
    const svg = buildSvgPolylinePoints(pts, 320, 160, 16);
    expect(svg.polyline.split(' ')).toHaveLength(3);
    expect(svg.start).toBeDefined();
    expect(svg.end).toBeDefined();

    const dirUrl = buildGoogleMapsRouteUrl(pts, 'run');
    expect(dirUrl).toContain('https://www.google.com/maps/dir/?');
    expect(dirUrl).toContain('origin=14.599500%2C120.984200');
    expect(dirUrl).toContain('waypoints=');

    expect(buildGoogleMapsRouteUrl([], 'walk')).toBeNull();
    expect(buildNearbySearchUrl('gyms')).toBe(
      'https://www.google.com/maps/search/?api=1&query=gyms%20near%20me'
    );
    expect(buildNearbySearchUrl('parks', pts[0])).toContain('14.59950');
  });
});

describe('v1.5.0 workoutProgramming & Smart Generator rules', () => {
  it('filters strictly by available equipment and orders compounds before isolations', () => {
    const bwOnly = filterByAvailableEquipment(STARTER_EXERCISES, ['Bodyweight']);
    expect(
      bwOnly.every(
        (ex) => ex.equipment === 'Bodyweight' || ex.equipment === 'Home / Mobility'
      )
    ).toBe(true);

    const bench = STARTER_EXERCISES.find((e) => e.id === 'ex-bench-press')!;
    const curl = STARTER_EXERCISES.find((e) => e.id === 'ex-barbell-curl')!;
    const ordered = orderExercisesCompoundFirst([curl, bench]);
    expect(ordered[0].id).toBe('ex-bench-press');
    expect(getExerciseOrderTier(bench)).toBe(1);
    expect(getExerciseOrderTier(curl)).toBe(3);

    const audit = auditSessionBalance(ordered);
    expect(audit.isCompoundFirst).toBe(true);
    expect(audit.duplicateSubRegions).toEqual([]);
  });

  it('keeps 30-min superset groups contiguous after compound-first ordering and adds warmup/cooldown', () => {
    const byId = new Map(STARTER_EXERCISES.map((ex) => [ex.id, ex]));
    const bundle = generateSmartPlans(
      {
        daysPerWeek: 3,
        scheduledDays: ['Mon', 'Wed', 'Fri'],
        durationMinutes: 30,
        goal: 'cut',
        equipment: 'full_gym',
        difficulty: 'Intermediate',
        lowImpact: false,
        outputMode: 'weekly_split',
        seed: 3,
      },
      STARTER_EXERCISES
    );

    for (const plan of bundle.plans) {
      expect(plan.warmupExercises?.length).toBeGreaterThanOrEqual(1);
      expect(plan.cooldownExercises?.length).toBeGreaterThanOrEqual(1);
      // Every pair (0,1) and (2,3) shares the same groupId contiguously
      expect(plan.exercises[0].groupId).toBe(plan.exercises[1].groupId);
      expect(plan.exercises[2].groupId).toBe(plan.exercises[3].groupId);
      expect(plan.exercises[0].groupId).not.toBe(plan.exercises[2].groupId);
      const exObjs = plan.exercises.map((pe) => byId.get(pe.exerciseId)!);
      expect(auditSessionBalance(exObjs).isCompoundFirst).toBe(true);
    }

    const hiit = generateSmartPlans(
      {
        daysPerWeek: 2,
        scheduledDays: ['Mon', 'Thu'],
        durationMinutes: 30,
        goal: 'cut',
        equipment: 'bodyweight',
        availableEquipment: ['Bodyweight'],
        category: 'hiit_tabata',
        difficulty: 'Intermediate',
        lowImpact: false,
        outputMode: 'weekly_split',
        seed: 1,
      },
      STARTER_EXERCISES
    );
    expect(hiit.plans[0].name).toContain('HIIT');
    expect(hiit.plans[0].exercises.every((pe) => pe.groupType === 'circuit')).toBe(true);
  });
});

describe('v1.5.0 PRs & achievements', () => {
  it('computes Epley 1RM, detects new PRs, and unlocks achievements', () => {
    expect(calculateEpley1RM(100, 1)).toBe(100);
    expect(calculateEpley1RM(100, 10)).toBeCloseTo(133.3, 1);
    expect(calculateEpley1RM(0, 10)).toBe(0);

    const log = {
      id: 'log-1',
      planId: 'p1',
      planName: 'Upper',
      startedAt: '2026-12-28T10:00:00.000Z',
      completedAt: '2026-12-28T10:45:00.000Z',
      durationSeconds: 2700,
      entries: [
        {
          exerciseId: 'ex-bench-press',
          exerciseName: 'Barbell Bench Press',
          sets: [{ setNumber: 1, reps: '8', weight: 80, completed: true }],
        },
      ],
    };

    const prResult = detectNewPRs(log, {});
    expect(prResult.newPRExerciseIds).toEqual(['ex-bench-press']);
    expect(prResult.updatedPRs['ex-bench-press'].maxWeightKg).toBe(80);
    expect(prResult.updatedPRs['ex-bench-press'].estimated1RM).toBeGreaterThan(100);

    const evalRes = evaluateAchievements(
      {
        logs: [log],
        stepEntries: [{ date: '2026-12-28', steps: 10500, source: 'manual', updatedAt: '2026-12-28T20:00:00.000Z' }],
        outdoorRoutes: [],
        calorieLogs: [],
        exercisePRs: prResult.updatedPRs,
      },
      []
    );
    const unlockedIds = evalRes.unlocked.map((u) => u.id);
    expect(unlockedIds).toContain('ach-first-workout');
    expect(unlockedIds).toContain('ach-steps-10k');
  });
});
