import type {
  PlannedExercise,
  ProgramDayTemplate,
  ProgramEnrollment,
  ProgramProgressionModifier,
  ProgramScheduleDay,
  WorkoutPlan,
  WorkoutProgram,
} from '../types/workout';

const WEEKDAY_SLOTS_BY_FREQ: Record<number, number[]> = {
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 5, 6],
  6: [1, 2, 3, 4, 5, 6],
};

function getProgressionForDay(dayNumber: number): ProgramProgressionModifier {
  if (dayNumber <= 7) {
    return { label: 'Week 1 · Foundation' };
  }
  if (dayNumber <= 14) {
    return { extraReps: 1, label: 'Week 2 · +1 Rep' };
  }
  if (dayNumber <= 21) {
    return {
      extraSets: 1,
      extraReps: 1,
      restDeltaSeconds: -5,
      label: 'Week 3 · +1 Set & Faster Rest',
    };
  }
  return {
    extraSets: 1,
    extraReps: 2,
    restDeltaSeconds: -10,
    label: 'Week 4 · Peak Overload',
  };
}

export function applyProgressionToExercises(
  exercises: PlannedExercise[],
  progression?: ProgramProgressionModifier,
  daySuffix?: string
): PlannedExercise[] {
  const extraSets = progression?.extraSets ?? 0;
  const extraReps = progression?.extraReps ?? 0;
  const restDelta = progression?.restDeltaSeconds ?? 0;

  return exercises.map((pe) => {
    const sets = Math.max(1, Math.min(10, pe.sets + extraSets));
    let reps = pe.reps;
    let workSeconds = pe.workSeconds;

    const trimmed = reps.trim();
    const isTimed = pe.setStyle === 'timed' || /^\d+s$/i.test(trimmed);

    if (extraReps !== 0) {
      if (trimmed.toUpperCase() === 'AMRAP') {
        reps = 'AMRAP';
      } else if (isTimed) {
        const baseSecs =
          pe.workSeconds ??
          (parseInt(trimmed.replace(/[^0-9]/g, ''), 10) || 30);
        const nextSecs = Math.max(10, baseSecs + extraReps * 5);
        workSeconds = pe.setStyle === 'timed' ? nextSecs : undefined;
        reps = `${nextSecs}s`;
      } else if (trimmed.includes(',')) {
        // Pyramid CSV (e.g., "12, 10, 8")
        reps = trimmed
          .split(',')
          .map((part) => {
            const n = parseInt(part.trim(), 10);
            return Number.isFinite(n) ? String(Math.max(1, n + extraReps)) : part.trim();
          })
          .join(', ');
      } else if (/^\d+\s*-\s*\d+$/.test(trimmed)) {
        // Rep range (e.g., "8-10")
        const [loStr, hiStr] = trimmed.split('-');
        const lo = parseInt(loStr.trim(), 10);
        const hi = parseInt(hiStr.trim(), 10);
        reps = `${Math.max(1, lo + extraReps)}-${Math.max(1, hi + extraReps)}`;
      } else if (/^\d+$/.test(trimmed)) {
        const n = parseInt(trimmed, 10);
        reps = String(Math.max(1, n + extraReps));
      }
    }

    const restSeconds =
      pe.restSeconds > 0
        ? Math.max(15, pe.restSeconds + restDelta)
        : pe.restSeconds;

    return {
      ...pe,
      id: daySuffix ? `${pe.id}-${daySuffix}` : pe.id,
      groupId: pe.groupId && daySuffix ? `${pe.groupId}-${daySuffix}` : pe.groupId,
      sets,
      reps,
      workSeconds,
      restSeconds,
    };
  });
}

export function buildThirtyDaySchedule(
  templates: ProgramDayTemplate[],
  daysPerWeek: number
): ProgramScheduleDay[] {
  const safeFreq = Math.max(2, Math.min(6, Math.round(daysPerWeek)));
  const activeSlots = new Set(
    WEEKDAY_SLOTS_BY_FREQ[safeFreq] ?? WEEKDAY_SLOTS_BY_FREQ[4]
  );
  const safeTemplates = templates.length > 0 ? templates : [];
  let workoutCounter = 0;
  const schedule: ProgramScheduleDay[] = [];

  for (let dayNumber = 1; dayNumber <= 30; dayNumber += 1) {
    const dayOfWeek1 = ((dayNumber - 1) % 7) + 1;
    const isWorkout = safeTemplates.length > 0 && activeSlots.has(dayOfWeek1);

    if (!isWorkout) {
      schedule.push({
        dayNumber,
        type: 'rest',
        title: 'Rest & Recovery',
      });
      continue;
    }

    const template = safeTemplates[workoutCounter % safeTemplates.length];
    workoutCounter += 1;

    schedule.push({
      dayNumber,
      type: 'workout',
      templateId: template.id,
      title: template.title,
      progression: getProgressionForDay(dayNumber),
    });
  }

  return schedule;
}

export function buildProgramDayPlan(
  program: WorkoutProgram,
  dayNumber: number
): WorkoutPlan | null {
  const day = program.schedule.find((d) => d.dayNumber === dayNumber);
  if (!day || day.type !== 'workout' || !day.templateId) {
    return null;
  }
  const template = program.templates.find((t) => t.id === day.templateId);
  if (!template) {
    return null;
  }

  const now = new Date().toISOString();
  const suffix = `d${dayNumber}`;
  return {
    id: `${program.id}-day-${dayNumber}`,
    name: `${program.name} · Day ${dayNumber}`,
    description: `${template.title}${day.progression?.label ? ` (${day.progression.label})` : ''}`,
    scheduledDays: [],
    createdAt: now,
    updatedAt: now,
    warmupExercises: template.warmupExercises
      ? template.warmupExercises.map((pe) => ({ ...pe, id: `${pe.id}-${suffix}` }))
      : undefined,
    cooldownExercises: template.cooldownExercises
      ? template.cooldownExercises.map((pe) => ({ ...pe, id: `${pe.id}-${suffix}` }))
      : undefined,
    exercises: applyProgressionToExercises(
      template.exercises,
      day.progression,
      suffix
    ),
  };
}

export interface ProgramProgressSummary {
  completedWorkoutDays: number;
  totalWorkoutDays: number;
  percent: number;
  nextDayNumber: number;
  isCompleted: boolean;
}

export function getProgramProgress(
  program: WorkoutProgram,
  enrollment: ProgramEnrollment | null
): ProgramProgressSummary {
  const workoutDays = program.schedule.filter((d) => d.type === 'workout');
  const totalWorkoutDays = workoutDays.length;
  const isEnrolledHere = enrollment?.programId === program.id;

  if (!isEnrolledHere || !enrollment) {
    return {
      completedWorkoutDays: 0,
      totalWorkoutDays,
      percent: 0,
      nextDayNumber: workoutDays[0]?.dayNumber ?? 1,
      isCompleted: false,
    };
  }

  let completedWorkoutDays = 0;
  let firstIncomplete: number | null = null;

  for (const day of workoutDays) {
    if (enrollment.completedDays[day.dayNumber]) {
      completedWorkoutDays += 1;
    } else if (firstIncomplete === null) {
      firstIncomplete = day.dayNumber;
    }
  }

  const percent =
    totalWorkoutDays > 0
      ? Math.round((completedWorkoutDays / totalWorkoutDays) * 100)
      : 0;

  return {
    completedWorkoutDays,
    totalWorkoutDays,
    percent,
    nextDayNumber:
      firstIncomplete ?? workoutDays[workoutDays.length - 1]?.dayNumber ?? 1,
    isCompleted: totalWorkoutDays > 0 && completedWorkoutDays >= totalWorkoutDays,
  };
}

// ---------- 4 Curated Offline 30-Day Programs ----------

const BW_PLYO_TEMPLATES: ProgramDayTemplate[] = [
  {
    id: 'bw-push',
    title: 'Upper Push & Core',
    focus: 'Chest, Shoulders, Triceps, Abs',
    exercises: [
      { id: 'bp1', exerciseId: 'ex-push-ups', sets: 3, reps: '12', restSeconds: 60, groupId: 'bw-g1', groupType: 'superset' },
      { id: 'bp2', exerciseId: 'ex-hindu-push-ups', sets: 3, reps: '8', restSeconds: 60, groupId: 'bw-g1', groupType: 'superset' },
      { id: 'bp3', exerciseId: 'ex-diamond-push-ups', sets: 3, reps: '8-10', restSeconds: 60 },
      { id: 'bp4', exerciseId: 'ex-tricep-bench-dips', sets: 3, reps: '12', restSeconds: 60 },
      { id: 'bp5', exerciseId: 'ex-plank', sets: 3, reps: '40s', restSeconds: 45, setStyle: 'timed', workSeconds: 40 },
    ],
  },
  {
    id: 'bw-lower-plyo',
    title: 'Lower Power & Plyo',
    focus: 'Quads, Glutes, Explosive Power',
    exercises: [
      { id: 'bl1', exerciseId: 'ex-jump-squats', sets: 3, reps: '10', restSeconds: 60 },
      { id: 'bl2', exerciseId: 'ex-bulgarian-split-squat', sets: 3, reps: '10', restSeconds: 60 },
      { id: 'bl3', exerciseId: 'ex-lunge-jumps', sets: 3, reps: '10', restSeconds: 60 },
      { id: 'bl4', exerciseId: 'ex-glute-bridge', sets: 3, reps: '15', restSeconds: 45 },
      { id: 'bl5', exerciseId: 'ex-calf-raise', sets: 3, reps: '20', restSeconds: 45 },
    ],
  },
  {
    id: 'bw-pull-core',
    title: 'Upper Pull & Core Control',
    focus: 'Back, Biceps, Midline',
    exercises: [
      { id: 'bu1', exerciseId: 'ex-pull-ups', sets: 3, reps: '6-8', restSeconds: 90 },
      { id: 'bu2', exerciseId: 'ex-inverted-row', sets: 3, reps: '10-12', restSeconds: 60 },
      { id: 'bu3', exerciseId: 'ex-chin-ups', sets: 3, reps: '6-8', restSeconds: 90 },
      { id: 'bu4', exerciseId: 'ex-back-extension', sets: 3, reps: '12', restSeconds: 45 },
      { id: 'bu5', exerciseId: 'ex-dead-bug', sets: 3, reps: '12', restSeconds: 45 },
    ],
  },
  {
    id: 'bw-cond',
    title: 'Plyo Conditioning Circuit',
    focus: 'Full-Body Explosiveness & Cardio',
    exercises: [
      { id: 'bc1', exerciseId: 'ex-burpees', sets: 3, reps: '10', restSeconds: 45, groupId: 'bw-gc', groupType: 'circuit' },
      { id: 'bc2', exerciseId: 'ex-skater-hops', sets: 3, reps: '12', restSeconds: 45, groupId: 'bw-gc', groupType: 'circuit' },
      { id: 'bc3', exerciseId: 'ex-high-knees', sets: 3, reps: '30s', restSeconds: 45, setStyle: 'timed', workSeconds: 30, groupId: 'bw-gc', groupType: 'circuit' },
      { id: 'bc4', exerciseId: 'ex-depth-jumps', sets: 3, reps: '6', restSeconds: 75 },
      { id: 'bc5', exerciseId: 'ex-mountain-climbers', sets: 2, reps: 'AMRAP', restSeconds: 60, setStyle: 'amrap' },
    ],
  },
];

const DB_HYPERTROPHY_TEMPLATES: ProgramDayTemplate[] = [
  {
    id: 'db-upper-a',
    title: 'Upper A · Press Focus',
    focus: 'Chest, Shoulders, Triceps',
    exercises: [
      { id: 'du1', exerciseId: 'ex-db-bench-press', sets: 3, reps: '8-10', restSeconds: 90 },
      { id: 'du2', exerciseId: 'ex-incline-db-press', sets: 3, reps: '10-12', restSeconds: 75 },
      { id: 'du3', exerciseId: 'ex-db-shoulder-press', sets: 3, reps: '10', restSeconds: 75 },
      { id: 'du4', exerciseId: 'ex-lateral-raise', sets: 3, reps: '12-15', restSeconds: 60 },
      { id: 'du5', exerciseId: 'ex-skull-crushers', sets: 3, reps: '12', restSeconds: 60 },
    ],
  },
  {
    id: 'db-lower-a',
    title: 'Lower A · Quad Focus',
    focus: 'Quads, Glutes, Calves',
    exercises: [
      { id: 'dl1', exerciseId: 'ex-walking-lunge', sets: 3, reps: '10', restSeconds: 90 },
      { id: 'dl2', exerciseId: 'ex-step-ups', sets: 3, reps: '10', restSeconds: 75 },
      { id: 'dl3', exerciseId: 'ex-db-rdl', sets: 3, reps: '10-12', restSeconds: 90 },
      { id: 'dl4', exerciseId: 'ex-glute-bridge', sets: 3, reps: '12-15', restSeconds: 60 },
      { id: 'dl5', exerciseId: 'ex-calf-raise', sets: 3, reps: '15-20', restSeconds: 45 },
    ],
  },
  {
    id: 'db-upper-b',
    title: 'Upper B · Pull Focus',
    focus: 'Back, Rear Delts, Biceps',
    exercises: [
      { id: 'db1', exerciseId: 'ex-db-row', sets: 4, reps: '10', restSeconds: 75 },
      { id: 'db2', exerciseId: 'ex-db-pullover', sets: 3, reps: '12', restSeconds: 75 },
      { id: 'db3', exerciseId: 'ex-rear-delt-fly', sets: 3, reps: '12-15', restSeconds: 60 },
      { id: 'db4', exerciseId: 'ex-hammer-curl', sets: 3, reps: '12', restSeconds: 60 },
      { id: 'db5', exerciseId: 'ex-concentration-curl', sets: 3, reps: '12', restSeconds: 60 },
    ],
  },
  {
    id: 'db-lower-b',
    title: 'Lower B · Hinge & Carry',
    focus: 'Hamstrings, Glutes, Core',
    exercises: [
      { id: 'dh1', exerciseId: 'ex-db-rdl', sets: 4, reps: '8-10', restSeconds: 90 },
      { id: 'dh2', exerciseId: 'ex-single-leg-rdl', sets: 3, reps: '10', restSeconds: 75 },
      { id: 'dh3', exerciseId: 'ex-walking-lunge', sets: 3, reps: '12', restSeconds: 75 },
      { id: 'dh4', exerciseId: 'ex-farmers-walk', sets: 3, reps: '40s', restSeconds: 60, setStyle: 'timed', workSeconds: 40 },
      { id: 'dh5', exerciseId: 'ex-dead-bug', sets: 3, reps: '12', restSeconds: 45 },
    ],
  },
];

const GYM_STRENGTH_TEMPLATES: ProgramDayTemplate[] = [
  {
    id: 'gym-upper-a',
    title: 'Upper A · Compound Strength',
    focus: 'Bench, Row, Overhead Press',
    exercises: [
      { id: 'gu1', exerciseId: 'ex-bench-press', sets: 4, reps: '6-8', restSeconds: 120 },
      { id: 'gu2', exerciseId: 'ex-barbell-row', sets: 4, reps: '8', restSeconds: 90 },
      { id: 'gu3', exerciseId: 'ex-ohp', sets: 3, reps: '8', restSeconds: 90 },
      { id: 'gu4', exerciseId: 'ex-lat-pulldown', sets: 3, reps: '10-12', restSeconds: 75 },
      { id: 'gu5', exerciseId: 'ex-tricep-pushdown', sets: 3, reps: '12', restSeconds: 60 },
      { id: 'gu6', exerciseId: 'ex-barbell-curl', sets: 3, reps: '10', restSeconds: 60 },
    ],
  },
  {
    id: 'gym-lower-a',
    title: 'Lower A · Squat Foundation',
    focus: 'Quads, Posterior Chain, Abs',
    exercises: [
      { id: 'gl1', exerciseId: 'ex-barbell-squat', sets: 4, reps: '6-8', restSeconds: 120 },
      { id: 'gl2', exerciseId: 'ex-rdl', sets: 3, reps: '8-10', restSeconds: 90 },
      { id: 'gl3', exerciseId: 'ex-leg-press', sets: 3, reps: '10-12', restSeconds: 90 },
      { id: 'gl4', exerciseId: 'ex-leg-curl', sets: 3, reps: '12', restSeconds: 60 },
      { id: 'gl5', exerciseId: 'ex-seated-calf-raise', sets: 3, reps: '15', restSeconds: 60 },
      { id: 'gl6', exerciseId: 'ex-cable-crunch', sets: 3, reps: '12-15', restSeconds: 60 },
    ],
  },
  {
    id: 'gym-upper-b',
    title: 'Upper B · Hypertrophy Volume',
    focus: 'Incline Press, Cable Row, Arms',
    exercises: [
      { id: 'gv1', exerciseId: 'ex-incline-barbell-bench', sets: 3, reps: '8-10', restSeconds: 90 },
      { id: 'gv2', exerciseId: 'ex-seated-cable-row', sets: 3, reps: '10-12', restSeconds: 75 },
      { id: 'gv3', exerciseId: 'ex-pec-deck', sets: 3, reps: '12', restSeconds: 60 },
      { id: 'gv4', exerciseId: 'ex-cable-lateral-raise', sets: 3, reps: '12-15', restSeconds: 60 },
      { id: 'gv5', exerciseId: 'ex-face-pull', sets: 3, reps: '15', restSeconds: 60 },
      { id: 'gv6', exerciseId: 'ex-cable-bicep-curl', sets: 3, reps: '12', restSeconds: 60 },
    ],
  },
  {
    id: 'gym-lower-b',
    title: 'Lower B · Deadlift & Glutes',
    focus: 'Deadlift, Hack Squat, Core',
    exercises: [
      { id: 'gd1', exerciseId: 'ex-conventional-deadlift', sets: 3, reps: '5-6', restSeconds: 150 },
      { id: 'gd2', exerciseId: 'ex-hack-squat', sets: 3, reps: '10', restSeconds: 90 },
      { id: 'gd3', exerciseId: 'ex-barbell-hip-thrust', sets: 3, reps: '10-12', restSeconds: 90 },
      { id: 'gd4', exerciseId: 'ex-leg-extension', sets: 3, reps: '12-15', restSeconds: 60 },
      { id: 'gd5', exerciseId: 'ex-pallof-press', sets: 3, reps: '12', restSeconds: 60 },
    ],
  },
];

const CORE_COND_TEMPLATES: ProgramDayTemplate[] = [
  {
    id: 'cc-core-stability',
    title: 'Core Stability & Brace',
    focus: 'Anti-Extension & Obliques · ~20 min',
    exercises: [
      { id: 'cs1', exerciseId: 'ex-plank', sets: 3, reps: '40s', restSeconds: 30, setStyle: 'timed', workSeconds: 40, groupId: 'cc-g1', groupType: 'superset' },
      { id: 'cs2', exerciseId: 'ex-dead-bug', sets: 3, reps: '12', restSeconds: 45, groupId: 'cc-g1', groupType: 'superset' },
      { id: 'cs3', exerciseId: 'ex-side-plank', sets: 3, reps: '30s', restSeconds: 30, setStyle: 'timed', workSeconds: 30, groupId: 'cc-g2', groupType: 'superset' },
      { id: 'cs4', exerciseId: 'ex-glute-bridge', sets: 3, reps: '15', restSeconds: 45, groupId: 'cc-g2', groupType: 'superset' },
    ],
  },
  {
    id: 'cc-sweat-express',
    title: 'Sweat & Stamina Express',
    focus: 'Low-Equipment Conditioning · ~22 min',
    exercises: [
      { id: 'ce1', exerciseId: 'ex-jumping-jacks', sets: 3, reps: '40s', restSeconds: 20, setStyle: 'timed', workSeconds: 40, groupId: 'cc-g3', groupType: 'circuit' },
      { id: 'ce2', exerciseId: 'ex-bodyweight-squat', sets: 3, reps: '15', restSeconds: 20, groupId: 'cc-g3', groupType: 'circuit' },
      { id: 'ce3', exerciseId: 'ex-mountain-climbers', sets: 3, reps: '30s', restSeconds: 45, setStyle: 'timed', workSeconds: 30, groupId: 'cc-g3', groupType: 'circuit' },
      { id: 'ce4', exerciseId: 'ex-high-knees', sets: 2, reps: '30s', restSeconds: 40, setStyle: 'timed', workSeconds: 30 },
      { id: 'ce5', exerciseId: 'ex-push-ups', sets: 2, reps: 'AMRAP', restSeconds: 60, setStyle: 'amrap' },
    ],
  },
  {
    id: 'cc-abs-burn',
    title: 'Abs & Lower Back Express',
    focus: 'Flexion, Isometric & Posture · ~20 min',
    exercises: [
      { id: 'ca1', exerciseId: 'ex-bicycle-crunches', sets: 3, reps: '20', restSeconds: 30, groupId: 'cc-g4', groupType: 'superset' },
      { id: 'ca2', exerciseId: 'ex-flutter-kicks', sets: 3, reps: '30s', restSeconds: 45, setStyle: 'timed', workSeconds: 30, groupId: 'cc-g4', groupType: 'superset' },
      { id: 'ca3', exerciseId: 'ex-dead-bug', sets: 3, reps: '12', restSeconds: 30, groupId: 'cc-g5', groupType: 'superset' },
      { id: 'ca4', exerciseId: 'ex-back-extension', sets: 3, reps: '12', restSeconds: 45, groupId: 'cc-g5', groupType: 'superset' },
      { id: 'ca5', exerciseId: 'ex-v-ups', sets: 2, reps: 'AMRAP', restSeconds: 60, setStyle: 'amrap' },
    ],
  },
  {
    id: 'cc-iso-grit',
    title: 'Isometric & Core Finisher',
    focus: 'Time Under Tension · ~22 min',
    exercises: [
      { id: 'ci1', exerciseId: 'ex-wall-sit', sets: 3, reps: '45s', restSeconds: 30, setStyle: 'timed', workSeconds: 45, groupId: 'cc-g6', groupType: 'superset' },
      { id: 'ci2', exerciseId: 'ex-plank', sets: 3, reps: '45s', restSeconds: 45, setStyle: 'timed', workSeconds: 45, groupId: 'cc-g6', groupType: 'superset' },
      { id: 'ci3', exerciseId: 'ex-dead-bug', sets: 3, reps: '12', restSeconds: 30 },
      { id: 'ci4', exerciseId: 'ex-mountain-climbers', sets: 2, reps: 'AMRAP', restSeconds: 60, setStyle: 'amrap' },
    ],
  },
];

const CALISTHENICS_RINGS_TEMPLATES: ProgramDayTemplate[] = [
  {
    id: 'cr-push',
    title: 'Upper Push · Rings & Bar',
    focus: 'Compound Press, Dips, Core',
    exercises: [
      { id: 'crp1', exerciseId: 'ex-push-ups', sets: 4, reps: '12-15', restSeconds: 75 },
      { id: 'crp2', exerciseId: 'ex-diamond-push-ups', sets: 3, reps: '10', restSeconds: 75 },
      { id: 'crp3', exerciseId: 'ex-plank', sets: 3, reps: '45s', restSeconds: 45, setStyle: 'timed', workSeconds: 45 },
    ],
  },
  {
    id: 'cr-pull',
    title: 'Upper Pull · Bar Control',
    focus: 'Pull-Ups, Rows & Posture',
    exercises: [
      { id: 'crl1', exerciseId: 'ex-pull-ups', sets: 4, reps: '6-8', restSeconds: 90 },
      { id: 'crl2', exerciseId: 'ex-inverted-row', sets: 3, reps: '10-12', restSeconds: 60 },
      { id: 'crl3', exerciseId: 'ex-chin-ups', sets: 3, reps: '6-8', restSeconds: 90 },
      { id: 'crl4', exerciseId: 'ex-dead-bug', sets: 3, reps: '12', restSeconds: 45 },
    ],
  },
  {
    id: 'cr-legs',
    title: 'Lower Balance & Power',
    focus: 'Squat, Hinge & Unilateral Control',
    exercises: [
      { id: 'crg1', exerciseId: 'ex-bodyweight-squat', sets: 4, reps: '15', restSeconds: 60 },
      { id: 'crg2', exerciseId: 'ex-walking-lunge', sets: 3, reps: '10', restSeconds: 60, isUnilateral: true },
      { id: 'crg3', exerciseId: 'ex-glute-bridge', sets: 3, reps: '15', restSeconds: 45 },
      { id: 'crg4', exerciseId: 'ex-calf-raise', sets: 3, reps: '20', restSeconds: 45 },
    ],
  },
];

const DAILY_MOBILITY_TEMPLATES: ProgramDayTemplate[] = [
  {
    id: 'mob-full-15',
    title: '15-Min Joint & Core Flow',
    focus: 'Spine, Hips, Shoulders · 15 min',
    exercises: [
      { id: 'mf1', exerciseId: 'ex-dead-bug', sets: 2, reps: '45s', restSeconds: 15, setStyle: 'timed', workSeconds: 45 },
      { id: 'mf2', exerciseId: 'ex-glute-bridge', sets: 2, reps: '45s', restSeconds: 15, setStyle: 'timed', workSeconds: 45 },
      { id: 'mf3', exerciseId: 'ex-side-plank', sets: 2, reps: '30s', restSeconds: 15, setStyle: 'timed', workSeconds: 30 },
      { id: 'mf4', exerciseId: 'ex-back-extension', sets: 2, reps: '12', restSeconds: 20 },
    ],
  },
  {
    id: 'mob-posture-15',
    title: '15-Min Desk Recovery',
    focus: 'Thoracic Mobility & Glutes · 15 min',
    exercises: [
      { id: 'mp1', exerciseId: 'ex-plank', sets: 2, reps: '40s', restSeconds: 15, setStyle: 'timed', workSeconds: 40 },
      { id: 'mp2', exerciseId: 'ex-glute-bridge', sets: 2, reps: '15', restSeconds: 15 },
      { id: 'mp3', exerciseId: 'ex-dead-bug', sets: 2, reps: '12', restSeconds: 15 },
      { id: 'mp4', exerciseId: 'ex-bodyweight-squat', sets: 2, reps: '12', restSeconds: 20 },
    ],
  },
];

const HIIT_CONDITIONING_TEMPLATES: ProgramDayTemplate[] = [
  {
    id: 'hiit-tabata-a',
    title: 'Tabata Metabolic Blast',
    focus: 'High-Intensity Intervals · ~20 min',
    exercises: [
      { id: 'ht1', exerciseId: 'ex-jumping-jacks', sets: 4, reps: '30s', restSeconds: 15, setStyle: 'timed', workSeconds: 30, groupId: 'hiit-ga', groupType: 'circuit' },
      { id: 'ht2', exerciseId: 'ex-high-knees', sets: 4, reps: '30s', restSeconds: 15, setStyle: 'timed', workSeconds: 30, groupId: 'hiit-ga', groupType: 'circuit' },
      { id: 'ht3', exerciseId: 'ex-mountain-climbers', sets: 4, reps: '30s', restSeconds: 15, setStyle: 'timed', workSeconds: 30, groupId: 'hiit-ga', groupType: 'circuit' },
      { id: 'ht4', exerciseId: 'ex-burpees', sets: 3, reps: '30s', restSeconds: 45, setStyle: 'timed', workSeconds: 30 },
    ],
  },
  {
    id: 'hiit-engine-b',
    title: 'Engine & Stamina Builder',
    focus: 'Full-Body Conditioning · ~22 min',
    exercises: [
      { id: 'he1', exerciseId: 'ex-bodyweight-squat', sets: 3, reps: '40s', restSeconds: 20, setStyle: 'timed', workSeconds: 40, groupId: 'hiit-gb', groupType: 'circuit' },
      { id: 'he2', exerciseId: 'ex-push-ups', sets: 3, reps: '30s', restSeconds: 20, setStyle: 'timed', workSeconds: 30, groupId: 'hiit-gb', groupType: 'circuit' },
      { id: 'he3', exerciseId: 'ex-skater-hops', sets: 3, reps: '30s', restSeconds: 45, setStyle: 'timed', workSeconds: 30, groupId: 'hiit-gb', groupType: 'circuit' },
      { id: 'he4', exerciseId: 'ex-plank', sets: 2, reps: '45s', restSeconds: 30, setStyle: 'timed', workSeconds: 45 },
    ],
  },
];

export const CURATED_PROGRAMS: WorkoutProgram[] = [
  {
    id: 'prog-bw-plyo-30',
    name: '30-Day Bodyweight & Plyo Challenge',
    description:
      'Zero-equipment calisthenics and explosive plyometrics with weekly rep, set, and rest progression.',
    difficulty: 'Intermediate',
    equipmentTag: 'Bodyweight',
    daysPerWeek: 5,
    durationDays: 30,
    templates: BW_PLYO_TEMPLATES,
    schedule: buildThirtyDaySchedule(BW_PLYO_TEMPLATES, 5),
  },
  {
    id: 'prog-db-hypertrophy-30',
    name: '30-Day Home Dumbbell Hypertrophy',
    description:
      'Progressive Upper/Lower muscle-building split designed strictly around dumbbells and bodyweight staples.',
    difficulty: 'Intermediate',
    equipmentTag: 'Dumbbell',
    daysPerWeek: 4,
    durationDays: 30,
    templates: DB_HYPERTROPHY_TEMPLATES,
    schedule: buildThirtyDaySchedule(DB_HYPERTROPHY_TEMPLATES, 4),
  },
  {
    id: 'prog-calisthenics-rings-30',
    name: '30-Day Calisthenics & Rings',
    description:
      'Balanced push/pull calisthenics and unilateral lower-body progression designed for strength and body control.',
    difficulty: 'Intermediate',
    equipmentTag: 'Rings / Calisthenics',
    daysPerWeek: 4,
    durationDays: 30,
    templates: CALISTHENICS_RINGS_TEMPLATES,
    schedule: buildThirtyDaySchedule(CALISTHENICS_RINGS_TEMPLATES, 4),
  },
  {
    id: 'prog-daily-mobility-30',
    name: '15-Min Daily Mobility',
    description:
      'Quick daily joint activation, posture resets, and core stability flows to improve recovery and movement quality.',
    difficulty: 'Beginner',
    equipmentTag: 'Mobility',
    daysPerWeek: 6,
    durationDays: 30,
    templates: DAILY_MOBILITY_TEMPLATES,
    schedule: buildThirtyDaySchedule(DAILY_MOBILITY_TEMPLATES, 6),
  },
  {
    id: 'prog-hiit-conditioning-30',
    name: '30-Day HIIT Conditioning',
    description:
      'High-output Tabata intervals and metabolic circuits structured for maximum work density and stamina.',
    difficulty: 'Intermediate',
    equipmentTag: 'HIIT',
    daysPerWeek: 4,
    durationDays: 30,
    templates: HIIT_CONDITIONING_TEMPLATES,
    schedule: buildThirtyDaySchedule(HIIT_CONDITIONING_TEMPLATES, 4),
  },
  {
    id: 'prog-gym-strength-30',
    name: '30-Day Gym Strength Foundation',
    description:
      'Barbell, cable, and machine compound overload structured across 4 focused weekly training days.',
    difficulty: 'Intermediate',
    equipmentTag: 'Full Gym',
    daysPerWeek: 4,
    durationDays: 30,
    templates: GYM_STRENGTH_TEMPLATES,
    schedule: buildThirtyDaySchedule(GYM_STRENGTH_TEMPLATES, 4),
  },
  {
    id: 'prog-core-cond-30',
    name: '30-Day Core & Conditioning Express',
    description:
      'Fast 20–25 minute sessions packed with supersets, timed intervals, and AMRAP finishers.',
    difficulty: 'Beginner',
    equipmentTag: 'Bodyweight',
    daysPerWeek: 5,
    durationDays: 30,
    templates: CORE_COND_TEMPLATES,
    schedule: buildThirtyDaySchedule(CORE_COND_TEMPLATES, 5),
  },
];
