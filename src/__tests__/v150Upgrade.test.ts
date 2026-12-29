import { describe, expect, it } from 'vitest';
import {
  calculateEpley1RM,
  detectNewPRs,
  evaluateAchievements,
} from '../data/achievements';
import { STARTER_EXERCISES } from '../data/exercises';
import type { BodyProfile, GpsPoint, WorkoutLog, WorkoutPlan } from '../types/workout';
import { buildActivityCalendarIndex } from '../utils/activityCalendar';
import { buildMusicLaunchUrl, sendMediaCommand } from '../utils/musicController';
import { buildReminderScheduleSpecs } from '../utils/notifications';
import { generateSmartPlans } from '../utils/planGenerator';
import {
  buildGoogleMapsRouteUrl,
  buildNearbySearchUrl,
  buildSvgPolylinePoints,
  calculatePaceMinPerKm,
  calculateRouteDistanceKm,
  formatPace,
  haversineDistanceKm,
} from '../utils/routeTracker';
import {
  computeEffectiveLoadKg,
  computeEntriesVolumeKg,
  estimateWorkoutCalories,
} from '../utils/workoutCalories';
import {
  auditSessionBalance,
  filterByAvailableEquipment,
  isUnilateralExercise,
  selectBalancedExercises,
} from '../utils/workoutProgramming';

const BASE_PROFILE: BodyProfile = {
  age: 28,
  sex: 'male',
  heightCm: 178,
  activityLevel: 'moderate',
  goal: 'maintain',
  dailyCalorieTarget: 2400,
  dailyProteinTarget: 150,
  dailyStepTarget: 8000,
};

describe('Kaizen v1.5.0 Upgrade Suite', () => {
  describe('Active / Inactive Plan Filtering', () => {
    const activePlan: WorkoutPlan = {
      id: 'p-active',
      name: 'Active Push',
      isActive: true,
      scheduledDays: ['Mon', 'Wed'],
      exercises: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    const pausedPlan: WorkoutPlan = {
      id: 'p-paused',
      name: 'Paused Legs',
      isActive: false,
      scheduledDays: ['Mon', 'Fri'],
      exercises: [],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    it('filters inactive plans out of Home calendar index', () => {
      const idx = buildActivityCalendarIndex({
        plans: [activePlan, pausedPlan],
        logs: [],
        stepEntries: [],
        calorieLogs: [],
        weightEntries: [],
        bodyProfile: BASE_PROFILE,
      });
      // 2026-12-28 is a Monday
      const monday = idx.getDaySummary('2026-12-28');
      expect(monday.scheduledPlans.map((p) => p.id)).toEqual(['p-active']);

      // 2027-01-01 is a Friday (only pausedPlan scheduled)
      const friday = idx.getDaySummary('2027-01-01');
      expect(friday.scheduledPlans).toHaveLength(0);
    });

    it('filters inactive plans out of notification schedule specs', () => {
      const specs = buildReminderScheduleSpecs([activePlan, pausedPlan], {
        workoutRemindersEnabled: true,
        workoutReminderTime: '18:00',
        dailyCheckInEnabled: false,
        dailyCheckInTime: '20:00',
      });
      const bodies = specs.map((s) => s.body).join(' ');
      expect(bodies).toContain('Active Push');
      expect(bodies).not.toContain('Paused Legs');
      expect(specs).toHaveLength(2); // Mon & Wed only
    });
  });

  describe('Unilateral & Dumbbell Load Math', () => {
    it('detects unilateral exercise names accurately', () => {
      expect(isUnilateralExercise({ name: 'Single-Arm Dumbbell Row' })).toBe(true);
      expect(isUnilateralExercise({ name: 'Walking Lunges' })).toBe(true);
      expect(isUnilateralExercise({ name: 'Barbell Bench Press' })).toBe(false);
    });

    it('computes effective load for 1x, 2x per-hand, and strap weights', () => {
      expect(computeEffectiveLoadKg(20, 'total', 0)).toBe(20);
      expect(computeEffectiveLoadKg(15, 'per_hand', 0)).toBe(30);
      expect(computeEffectiveLoadKg(15, 'per_hand', 2.5)).toBe(32.5);
      expect(computeEffectiveLoadKg(undefined, 'per_hand', 4)).toBe(4);
    });

    it('computes unilateral L+R volume properly', () => {
      const vol = computeEntriesVolumeKg([
        {
          exerciseId: 'ex-walking-lunge',
          exerciseName: 'Walking Lunge',
          sets: [
            {
              setNumber: 1,
              reps: '10/12',
              isUnilateral: true,
              repsLeft: '10',
              repsRight: '12',
              weight: 10,
              weightMode: 'per_hand',
              strapWeightKg: 2,
              completed: true,
            },
          ],
        },
      ]);
      // Effective load = 10*2 + 2 = 22 kg; reps = 10+12 = 22 -> 484 kg
      expect(vol).toBe(484);
    });
  });

  describe('Workout Calorie Estimation', () => {
    it('returns 0 when duration and completed sets are 0', () => {
      expect(
        estimateWorkoutCalories({
          bodyWeightKg: 75,
          durationSeconds: 0,
          completedSets: 0,
        })
      ).toBe(0);
    });

    it('scales with body weight, duration, and load volume', () => {
      const light = estimateWorkoutCalories({
        bodyWeightKg: 60,
        durationSeconds: 2700,
        completedSets: 12,
        totalLoadVolumeKg: 1000,
        bodyProfile: BASE_PROFILE,
      });
      const heavy = estimateWorkoutCalories({
        bodyWeightKg: 90,
        durationSeconds: 2700,
        completedSets: 18,
        totalLoadVolumeKg: 5000,
        bodyProfile: BASE_PROFILE,
      });
      expect(light).toBeGreaterThan(100);
      expect(heavy).toBeGreaterThan(light);
    });
  });

  describe('Music Controller Deep Links & Web Fallback', () => {
    it('builds default and custom deep-link URLs', () => {
      expect(buildMusicLaunchUrl('none')).toBeNull();
      expect(buildMusicLaunchUrl('spotify')).toBe('spotify://');
      expect(buildMusicLaunchUrl('ytmusic')).toContain('music.youtube.com');
      expect(buildMusicLaunchUrl('applemusic')).toContain('music.apple.com');
      expect(
        buildMusicLaunchUrl('spotify', 'spotify:playlist:37i9dQZF1DX76WlFDnj7AP')
      ).toBe('spotify:playlist:37i9dQZF1DX76WlFDnj7AP');
    });

    it('falls back gracefully on web/test environment', async () => {
      const res = await sendMediaCommand('playPause');
      expect(res.native).toBe(false);
      expect(res.handled).toBe(false);
      expect(res.message).toBeTruthy();
    });
  });

  describe('Outdoor Route Tracker (Haversine & Google Maps)', () => {
    const sampleRoute: GpsPoint[] = [
      { lat: 14.5995, lng: 120.9842, timestamp: 1000 },
      { lat: 14.604, lng: 120.9842, timestamp: 181000 },
      { lat: 14.6085, lng: 120.989, timestamp: 361000 },
    ];

    it('calculates Haversine distance and pace accurately', () => {
      const leg = haversineDistanceKm(sampleRoute[0], sampleRoute[1]);
      expect(leg).toBeGreaterThan(0.45);
      expect(leg).toBeLessThan(0.55);

      const total = calculateRouteDistanceKm(sampleRoute);
      expect(total).toBeGreaterThan(1.0);

      const pace = calculatePaceMinPerKm(2, 600); // 10 min / 2 km = 5.0 min/km
      expect(pace).toBe(5);
      expect(formatPace(pace)).toBe('5:00 /km');
    });

    it('projects SVG polyline points and builds Google Maps URLs', () => {
      const svg = buildSvgPolylinePoints(sampleRoute, 300, 150, 10);
      expect(svg.polyline.split(' ')).toHaveLength(3);
      expect(svg.start).toBeDefined();
      expect(svg.end).toBeDefined();

      const routeUrl = buildGoogleMapsRouteUrl(sampleRoute, 'run');
      expect(routeUrl).toContain('https://www.google.com/maps/dir/?');
      expect(routeUrl).toContain('waypoints=');

      const nearby = buildNearbySearchUrl('gyms', sampleRoute[0]);
      expect(nearby).toContain('https://www.google.com/maps/search/?api=1&query=');
      expect(nearby).toContain('gyms');
    });
  });

  describe('Programming Ruleset & Smart Generator', () => {
    it('enforces available equipment strictly', () => {
      const bwOnly = filterByAvailableEquipment(STARTER_EXERCISES, ['Bodyweight']);
      expect(bwOnly.length).toBeGreaterThan(0);
      expect(
        bwOnly.every(
          (ex) => ex.equipment === 'Bodyweight' || ex.equipment === 'Home / Mobility'
        )
      ).toBe(true);
    });

    it('orders compounds first and avoids redundant sub-region stacking', () => {
      const chestPool = STARTER_EXERCISES.filter((e) => e.muscleGroup === 'Chest');
      const picked = selectBalancedExercises(chestPool, 3, { seed: 42 });
      const audit = auditSessionBalance(picked);
      expect(audit.isCompoundFirst).toBe(true);
      expect(audit.duplicateSubRegions).toHaveLength(0);
    });

    it('generates equipment-compliant plans with warmup and cooldown', () => {
      const bundle = generateSmartPlans(
        {
          daysPerWeek: 3,
          scheduledDays: ['Mon', 'Wed', 'Fri'],
          durationMinutes: 45,
          goal: 'maintain',
          equipment: 'bodyweight',
          availableEquipment: ['Bodyweight'],
          category: 'strength',
          difficulty: 'Intermediate',
          lowImpact: true,
          outputMode: 'weekly_split',
          seed: 7,
        },
        STARTER_EXERCISES
      );
      expect(bundle.plans).toHaveLength(3);
      for (const plan of bundle.plans) {
        expect(plan.exercises.length).toBeGreaterThan(0);
        expect(plan.warmupExercises && plan.warmupExercises.length).toBeGreaterThan(0);
        expect(plan.cooldownExercises && plan.cooldownExercises.length).toBeGreaterThan(0);
        for (const pe of plan.exercises) {
          const ex = STARTER_EXERCISES.find((e) => e.id === pe.exerciseId);
          expect(ex).toBeDefined();
          expect(['Bodyweight', 'Home / Mobility']).toContain(ex?.equipment);
        }
      }
    });
  });

  describe('PR Detection & Achievements', () => {
    it('calculates Epley 1RM accurately', () => {
      expect(calculateEpley1RM(100, 1)).toBe(100);
      expect(calculateEpley1RM(100, 10)).toBeCloseTo(133.3, 1);
      expect(calculateEpley1RM(0, 10)).toBe(0);
    });

    it('detects new PRs and unlocks achievements', () => {
      const log: WorkoutLog = {
        id: 'log-1',
        planId: 'p-1',
        planName: 'Upper A',
        startedAt: '2026-12-29T06:00:00Z',
        completedAt: '2026-12-29T06:45:00Z',
        durationSeconds: 2700,
        entries: [
          {
            exerciseId: 'ex-bench-press',
            exerciseName: 'Barbell Bench Press',
            sets: [
              { setNumber: 1, reps: '8', weight: 80, completed: true },
            ],
          },
        ],
      };

      const prRes = detectNewPRs(log, {});
      expect(prRes.newPRExerciseIds).toContain('ex-bench-press');
      expect(prRes.updatedPRs['ex-bench-press'].maxWeightKg).toBe(80);
      expect(prRes.updatedPRs['ex-bench-press'].estimated1RM).toBeGreaterThan(100);

      const achRes = evaluateAchievements(
        {
          logs: [log],
          stepEntries: [{ date: '2026-12-29', steps: 12000, source: 'manual', updatedAt: '2026-12-29T07:00:00Z' }],
          outdoorRoutes: [],
          calorieLogs: [],
          exercisePRs: prRes.updatedPRs,
        },
        []
      );
      const ids = achRes.unlocked.map((u) => u.id);
      expect(ids).toContain('ach-first-workout');
      expect(ids).toContain('ach-steps-10k');
    });
  });
});
