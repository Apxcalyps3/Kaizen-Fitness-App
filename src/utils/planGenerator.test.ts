import { describe, expect, it } from 'vitest';
import { STARTER_EXERCISES } from '../data/exercises';
import {
  CURATED_PROGRAMS,
  applyProgressionToExercises,
  buildProgramDayPlan,
  getProgramProgress,
} from '../data/programs';
import {
  HIGH_IMPACT_EXERCISE_IDS,
  filterExercisesForConfig,
  generateSmartPlans,
  getDefaultScheduledDays,
  shouldSuggestLowImpact,
} from './planGenerator';

describe('CURATED_PROGRAMS & progression helpers', () => {
  const starterIds = new Set(STARTER_EXERCISES.map((ex) => ex.id));

  it('ships 7 complete 30-day courses referencing only valid starter exercise IDs', () => {
    expect(CURATED_PROGRAMS).toHaveLength(7);

    for (const program of CURATED_PROGRAMS) {
      expect(program.durationDays).toBe(30);
      expect(program.schedule).toHaveLength(30);
      expect(program.schedule.map((d) => d.dayNumber)).toEqual(
        Array.from({ length: 30 }, (_, i) => i + 1)
      );

      const templateIds = new Set(program.templates.map((t) => t.id));
      for (const tpl of program.templates) {
        expect(tpl.exercises.length).toBeGreaterThan(0);
        for (const pe of tpl.exercises) {
          expect(starterIds.has(pe.exerciseId)).toBe(true);
        }
      }

      for (const day of program.schedule) {
        if (day.type === 'workout') {
          expect(day.templateId && templateIds.has(day.templateId)).toBe(true);
        }
      }
    }
  });

  it('applies progressive overload modifiers across numeric, range, pyramid, AMRAP, and timed exercises', () => {
    const progressed = applyProgressionToExercises(
      [
        { id: 'e1', exerciseId: 'ex-push-ups', sets: 3, reps: '12', restSeconds: 60 },
        { id: 'e2', exerciseId: 'ex-bench-press', sets: 3, reps: '8-10', restSeconds: 90, groupId: 'g1', groupType: 'superset' },
        { id: 'e3', exerciseId: 'ex-cable-bicep-curl', sets: 3, reps: '12, 10, 8', restSeconds: 60, setStyle: 'pyramid' },
        { id: 'e4', exerciseId: 'ex-push-ups', sets: 2, reps: 'AMRAP', restSeconds: 60, setStyle: 'amrap' },
        { id: 'e5', exerciseId: 'ex-plank', sets: 3, reps: '40s', restSeconds: 20, setStyle: 'timed', workSeconds: 40 },
      ],
      { extraSets: 1, extraReps: 2, restDeltaSeconds: -10 },
      'd22'
    );

    expect(progressed[0].id).toBe('e1-d22');
    expect(progressed[0].sets).toBe(4);
    expect(progressed[0].reps).toBe('14');
    expect(progressed[0].restSeconds).toBe(50);

    expect(progressed[1].groupId).toBe('g1-d22');
    expect(progressed[1].reps).toBe('10-12');
    expect(progressed[1].restSeconds).toBe(80);

    expect(progressed[2].reps).toBe('14, 12, 10');
    expect(progressed[3].reps).toBe('AMRAP');

    expect(progressed[4].reps).toBe('50s');
    expect(progressed[4].workSeconds).toBe(50);
    // Clamped to >= 15s when base rest > 0
    expect(progressed[4].restSeconds).toBe(15);
  });

  it('materializes workout days, returns null for rest days, and calculates program progress', () => {
    const program = CURATED_PROGRAMS[0]; // 5 days/week (rest on days 4 & 7)
    expect(buildProgramDayPlan(program, 4)).toBeNull();

    const day1 = buildProgramDayPlan(program, 1);
    const day16 = buildProgramDayPlan(program, 16);
    expect(day1).not.toBeNull();
    expect(day16).not.toBeNull();
    expect(day1!.exercises.length).toBeGreaterThan(0);

    const progress = getProgramProgress(program, {
      programId: program.id,
      startedAt: '2026-12-01T08:00:00.000Z',
      completedDays: {
        1: { completedAt: '2026-12-01T09:00:00.000Z', logId: 'log-1' },
      },
    });
    expect(progress.completedWorkoutDays).toBe(1);
    expect(progress.nextDayNumber).toBe(2);
    expect(progress.percent).toBeGreaterThan(0);
    expect(progress.isCompleted).toBe(false);
  });
});

describe('planGenerator utilities', () => {
  it('suggests low-impact mode when BMI >= 30 or difficulty is Beginner', () => {
    expect(shouldSuggestLowImpact(22.5, 'Intermediate')).toBe(false);
    expect(shouldSuggestLowImpact(30.0, 'Intermediate')).toBe(true);
    expect(shouldSuggestLowImpact(33.4, 'Advanced')).toBe(true);
    expect(shouldSuggestLowImpact(22.0, 'Beginner')).toBe(true);
  });

  it('filters exercises accurately by equipment, difficulty, and low-impact mode', () => {
    const bwLowImpact = filterExercisesForConfig(STARTER_EXERCISES, {
      equipment: 'bodyweight',
      difficulty: 'Beginner',
      lowImpact: true,
    });
    expect(bwLowImpact.length).toBeGreaterThan(10);
    for (const ex of bwLowImpact) {
      expect(ex.equipment).toBe('Bodyweight');
      expect(ex.difficulty).not.toBe('Advanced');
      expect(ex.trainingStyle).not.toBe('Plyometrics');
      expect(ex.trainingStyle).not.toBe('Mobility');
      expect(HIGH_IMPACT_EXERCISE_IDS.has(ex.id)).toBe(false);
    }

    const dbHome = filterExercisesForConfig(STARTER_EXERCISES, {
      equipment: 'dumbbell',
      difficulty: 'Intermediate',
      lowImpact: false,
    });
    for (const ex of dbHome) {
      expect([
        'Bodyweight',
        'Dumbbell',
        'Bench / Box',
        'Resistance Band',
        'Home / Mobility',
      ]).toContain(ex.equipment);
      expect(ex.trainingStyle).not.toBe('Mobility');
    }

    const fullGym = filterExercisesForConfig(STARTER_EXERCISES, {
      equipment: 'full_gym',
      difficulty: 'Advanced',
      lowImpact: false,
    });
    expect(fullGym.some((ex) => ex.trainingStyle === 'Mobility')).toBe(false);
    expect(fullGym.some((ex) => ex.equipment === 'Resistance Band')).toBe(true);
    expect(fullGym.some((ex) => ex.equipment === 'Rings / Straps')).toBe(true);
  });

  it('generates valid splits for 2..6 days/week with goal tuning, 30-min supersets, and shuffle variety', () => {
    for (const freq of [2, 3, 4, 5, 6]) {
      const scheduledDays = getDefaultScheduledDays(freq);
      const bundle = generateSmartPlans(
        {
          daysPerWeek: freq,
          scheduledDays,
          durationMinutes: 45,
          goal: 'maintain',
          equipment: 'full_gym',
          difficulty: 'Intermediate',
          lowImpact: false,
          outputMode: 'weekly_split',
          seed: 1,
        },
        STARTER_EXERCISES
      );
      expect(bundle.plans).toHaveLength(freq);
      expect(bundle.program.durationDays).toBe(30);
      expect(bundle.program.schedule).toHaveLength(30);
      expect(bundle.program.daysPerWeek).toBe(freq);
      expect(bundle.program.isCustom).toBe(true);
    }

    // 30-min cut plan pairs exercises into supersets with higher reps & shorter rest
    const cut30 = generateSmartPlans(
      {
        daysPerWeek: 4,
        scheduledDays: ['Mon', 'Tue', 'Thu', 'Fri'],
        durationMinutes: 30,
        goal: 'cut',
        equipment: 'bodyweight',
        difficulty: 'Beginner',
        lowImpact: true,
        outputMode: 'program_30',
        seed: 1,
      },
      STARTER_EXERCISES
    );
    expect(cut30.plans[0].exercises).toHaveLength(4);
    expect(
      cut30.plans[0].exercises.some((pe) => pe.groupType === 'superset')
    ).toBe(true);

    // Ensure low-impact generator never selects plyometrics or high-impact exercises
    const byId = new Map(STARTER_EXERCISES.map((e) => [e.id, e]));
    for (const plan of cut30.plans) {
      for (const pe of plan.exercises) {
        const ex = byId.get(pe.exerciseId)!;
        expect(ex.equipment).toBe('Bodyweight');
        expect(ex.trainingStyle).not.toBe('Plyometrics');
        expect(HIGH_IMPACT_EXERCISE_IDS.has(ex.id)).toBe(false);
        expect(pe.restSeconds).toBeLessThanOrEqual(60);
      }
    }

    // Bulk plan uses higher sets and longer rest for primary lifts
    const bulk60 = generateSmartPlans(
      {
        daysPerWeek: 4,
        scheduledDays: ['Mon', 'Tue', 'Thu', 'Fri'],
        durationMinutes: 60,
        goal: 'bulk',
        equipment: 'full_gym',
        difficulty: 'Intermediate',
        lowImpact: false,
        outputMode: 'weekly_split',
        seed: 1,
      },
      STARTER_EXERCISES
    );
    expect(bulk60.plans[0].exercises).toHaveLength(6);
    expect(bulk60.plans[0].exercises[0].sets).toBe(4);
    expect(bulk60.plans[0].exercises[0].reps).toBe('6-8');
    expect(bulk60.plans[0].exercises[0].restSeconds).toBe(120);

    // Shuffle (different seed) swaps exercise selections
    const bulk60Shuffled = generateSmartPlans(
      {
        daysPerWeek: 4,
        scheduledDays: ['Mon', 'Tue', 'Thu', 'Fri'],
        durationMinutes: 60,
        goal: 'bulk',
        equipment: 'full_gym',
        difficulty: 'Intermediate',
        lowImpact: false,
        outputMode: 'weekly_split',
        seed: 2,
      },
      STARTER_EXERCISES
    );
    const sigA = bulk60.plans
      .flatMap((p) => p.exercises.map((pe) => pe.exerciseId))
      .join(',');
    const sigB = bulk60Shuffled.plans
      .flatMap((p) => p.exercises.map((pe) => pe.exerciseId))
      .join(',');
    expect(sigA).not.toBe(sigB);
  });

  it('excludes high-intensity exercises from active_mobility and yoga_flexibility pools', () => {
    const mobilityPool = filterExercisesForConfig(STARTER_EXERCISES, {
      equipment: 'full_gym',
      difficulty: 'Intermediate',
      lowImpact: false,
      category: 'active_mobility',
      availableEquipment: [
        'Bodyweight',
        'Dumbbell',
        'Barbell',
        'Bench / Box',
        'Pull-Up Bar',
        'Cable',
        'Machine',
      ],
    });
    const names = new Set(mobilityPool.map((ex) => ex.name));
    expect(mobilityPool.length).toBeGreaterThan(0);
    expect(names.has('Handstand Push-Ups')).toBe(false);
    expect(names.has('Battle Ropes')).toBe(false);
    expect(names.has('Jump Rope')).toBe(false);
    expect(names.has('Assault / Air Bike (Timed)')).toBe(false);
  });

  it('enforces Beginner RIR safety, compound rest floors, fractional volume & blueprints', () => {
    const beg = generateSmartPlans(
      {
        daysPerWeek: 3,
        scheduledDays: ['Mon', 'Wed', 'Fri'],
        durationMinutes: 45,
        goal: 'maintain',
        availableEquipment: ['Bodyweight', 'Pull-Up Bar'],
        difficulty: 'Beginner',
        trainingFocus: 'balanced',
        lowImpact: true,
        outputMode: 'weekly_split',
        seed: 3,
      },
      STARTER_EXERCISES
    );
    expect(beg.fractionalVolume).toHaveLength(6);
    expect(beg.movementAudit.covered.length).toBeGreaterThan(0);
    for (const plan of beg.plans) {
      for (const pe of plan.exercises) {
        expect(pe.targetRir).toBe('2-3');
        expect(pe.targetRir).not.toBe('0');
        expect(pe.restSeconds).toBeGreaterThanOrEqual(45);
        expect(pe.progressionRule).toBe('linear');
      }
    }

    const strengthAdv = generateSmartPlans(
      {
        daysPerWeek: 4,
        scheduledDays: ['Mon', 'Tue', 'Thu', 'Fri'],
        durationMinutes: 60,
        goal: 'bulk',
        availableEquipment: ['Bodyweight', 'Barbell', 'Dumbbell', 'Cable', 'Machine', 'Pull-Up Bar'],
        difficulty: 'Advanced',
        trainingFocus: 'strength',
        lowImpact: false,
        outputMode: 'weekly_split',
        seed: 4,
      },
      STARTER_EXERCISES
    );
    expect(strengthAdv.plans[0].exercises[0].restSeconds).toBeGreaterThanOrEqual(180);
    expect(strengthAdv.plans[0].exercises[0].progressionRule).toBe('dup');
  });
});
