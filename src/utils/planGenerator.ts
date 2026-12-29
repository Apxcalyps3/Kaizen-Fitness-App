import { buildThirtyDaySchedule } from '../data/programs';
import type { CreatePlanInput } from '../store/useFitnessStore';
import type {
  Difficulty,
  Equipment,
  Exercise,
  MuscleGroup,
  NutritionGoal,
  PlannedExercise,
  ProgramDayTemplate,
  ProgramEquipmentTag,
  ProgressionRule,
  TrainingFocus,
  WorkoutProgram,
} from '../types/workout';
import { generateId } from './feedback';
import {
  VOLUME_TARGETS_BY_LEVEL,
  auditWeeklyMovementPatterns,
  buildWarmupAndCooldown,
  computeFractionalWeeklyVolume,
  filterByAvailableEquipment,
  getExerciseOrderTier,
  getFoundationalPattern,
  getLengthenedPositionBonus,
  getSubRegionKey,
  orderExercisesCompoundFirst,
  type FoundationalPatternKey,
  type MovementPatternAudit,
  type MuscleFractionalVolume,
} from './workoutProgramming';

export type GeneratorEquipment = 'bodyweight' | 'dumbbell' | 'full_gym';
export type GeneratorDuration = 30 | 45 | 60;
export type GeneratorOutputMode = 'weekly_split' | 'program_30';
export type GeneratorCategory =
  | 'strength'
  | 'hiit_tabata'
  | 'yoga_flexibility'
  | 'active_mobility';

export function deriveEquipmentFromList(
  availableEquipment?: Equipment[]
): GeneratorEquipment {
  if (!Array.isArray(availableEquipment) || availableEquipment.length === 0) {
    return 'bodyweight';
  }
  const set = new Set(availableEquipment);
  if (set.has('Barbell') || set.has('Cable') || set.has('Machine')) {
    return 'full_gym';
  }
  if (set.has('Dumbbell') || set.has('Kettlebell')) {
    return 'dumbbell';
  }
  return 'bodyweight';
}

export interface PlanGeneratorConfig {
  daysPerWeek: number;
  scheduledDays: string[];
  durationMinutes: GeneratorDuration;
  goal: NutritionGoal;
  equipment?: GeneratorEquipment;
  availableEquipment?: Equipment[];
  category?: GeneratorCategory;
  trainingFocus?: TrainingFocus;
  difficulty: Difficulty;
  lowImpact: boolean;
  outputMode: GeneratorOutputMode;
  seed: number;
  customName?: string;
}

export interface ResearchBlueprintPreset {
  id: string;
  label: string;
  subtitle: string;
  daysPerWeek: number;
  durationMinutes: GeneratorDuration;
  availableEquipment: Equipment[];
  difficulty: Difficulty;
  trainingFocus: TrainingFocus;
  goal: NutritionGoal;
  lowImpact: boolean;
}

export const RESEARCH_BLUEPRINTS: ResearchBlueprintPreset[] = [
  {
    id: 'bp-beginner-bw-3',
    label: 'Beginner BW 3×',
    subtitle: 'Full-Body · 2–3 RIR',
    daysPerWeek: 3,
    durationMinutes: 45,
    availableEquipment: ['Bodyweight', 'Pull-Up Bar', 'Rings / Straps'],
    difficulty: 'Beginner',
    trainingFocus: 'balanced',
    goal: 'maintain',
    lowImpact: true,
  },
  {
    id: 'bp-home-db-4',
    label: 'Home DB 4×',
    subtitle: 'Upper/Lower · 1–2 RIR',
    daysPerWeek: 4,
    durationMinutes: 60,
    availableEquipment: ['Bodyweight', 'Dumbbell', 'Bench / Box', 'Resistance Band'],
    difficulty: 'Intermediate',
    trainingFocus: 'hypertrophy',
    goal: 'maintain',
    lowImpact: false,
  },
  {
    id: 'bp-gym-5',
    label: 'Full Gym 5×',
    subtitle: 'UL/PPL · DUP',
    daysPerWeek: 5,
    durationMinutes: 60,
    availableEquipment: [
      'Bodyweight',
      'Barbell',
      'Dumbbell',
      'Cable',
      'Machine',
      'Bench / Box',
      'Pull-Up Bar',
    ],
    difficulty: 'Advanced',
    trainingFocus: 'balanced',
    goal: 'bulk',
    lowImpact: false,
  },
];

export interface GeneratedPlanBundle {
  splitLabel: string;
  plans: CreatePlanInput[];
  program: WorkoutProgram;
  fractionalVolume: MuscleFractionalVolume[];
  movementAudit: MovementPatternAudit;
}

export const HIGH_IMPACT_EXERCISE_IDS = new Set<string>([
  'ex-depth-jumps',
  'ex-burpees',
  'ex-lunge-jumps',
  'ex-jump-squats',
  'ex-plyo-push-ups',
  'ex-clap-push-ups',
  'ex-explosive-pull-ups',
  'ex-star-jumps',
  'ex-superman-push-ups',
]);

const TIME_BASED_EXERCISE_IDS = new Set<string>([
  'ex-plank',
  'ex-side-plank',
  'ex-wall-sit',
  'ex-l-sit-hold',
  'ex-farmers-walk',
  'ex-jumping-jacks',
  'ex-high-knees',
  'ex-mountain-climbers',
  'ex-battle-ropes',
  'ex-jump-rope',
  'ex-incline-walk',
  'ex-flutter-kicks',
  'ex-ski-erg',
  'ex-wrist-weight-shadow-boxing',
  'ex-parallette-tuck-planche',
  'ex-wall-handstand-hold',
  'ex-assault-bike',
  'ex-stair-climber',
  'ex-lean-planche',
  'ex-front-lever',
  'ex-full-planche',
  'ex-straddle-planche',
  'ex-back-lever',
  'ex-human-flag',
]);

export function shouldSuggestLowImpact(
  bmi: number,
  difficulty: Difficulty
): boolean {
  return (Number.isFinite(bmi) && bmi >= 30) || difficulty === 'Beginner';
}

export function getDefaultScheduledDays(daysPerWeek: number): string[] {
  const safe = Math.max(2, Math.min(6, Math.round(daysPerWeek)));
  switch (safe) {
    case 2:
      return ['Mon', 'Thu'];
    case 3:
      return ['Mon', 'Wed', 'Fri'];
    case 4:
      return ['Mon', 'Tue', 'Thu', 'Fri'];
    case 5:
      return ['Mon', 'Tue', 'Wed', 'Fri', 'Sat'];
    case 6:
      return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    default:
      return ['Mon', 'Tue', 'Thu', 'Fri'];
  }
}

const HOME_DUMBBELL_ALLOWED_EQUIPMENT = new Set<string>([
  'Bodyweight',
  'Dumbbell',
  'Bench / Box',
  'Resistance Band',
  'Home / Mobility',
]);

export function filterExercisesForConfig(
  pool: Exercise[],
  config: Pick<PlanGeneratorConfig, 'equipment' | 'difficulty' | 'lowImpact' | 'availableEquipment' | 'category'>
): Exercise[] {
  const isMobilityCategory =
    config.category === 'yoga_flexibility' || config.category === 'active_mobility';

  let basePool = pool;
  if (Array.isArray(config.availableEquipment)) {
    basePool = filterByAvailableEquipment(
      pool,
      config.availableEquipment.length > 0 ? config.availableEquipment : ['Bodyweight']
    );
  }

  return basePool.filter((ex) => {
    if (isMobilityCategory) {
      const isLowIntensityCore =
        ex.muscleGroup === 'Core' &&
        ex.trainingStyle !== 'Plyometrics' &&
        ex.trainingStyle !== 'Cardio' &&
        !HIGH_IMPACT_EXERCISE_IDS.has(ex.id);
      if (ex.trainingStyle !== 'Mobility' && !isLowIntensityCore) {
        return false;
      }
    } else if (ex.trainingStyle === 'Mobility') {
      return false;
    }

    if (!config.availableEquipment || config.availableEquipment.length === 0) {
      if (config.equipment === 'bodyweight' && ex.equipment !== 'Bodyweight') {
        return false;
      }
      if (
        config.equipment === 'dumbbell' &&
        !HOME_DUMBBELL_ALLOWED_EQUIPMENT.has(ex.equipment)
      ) {
        return false;
      }
    }

    if (
      config.lowImpact &&
      (ex.trainingStyle === 'Plyometrics' || HIGH_IMPACT_EXERCISE_IDS.has(ex.id))
    ) {
      return false;
    }
    if (config.difficulty === 'Beginner' && ex.difficulty === 'Advanced') {
      return false;
    }
    return true;
  });
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface DayBlueprint {
  title: string;
  focus: string;
  slots: MuscleGroup[][];
}

function getSplitBlueprints(
  daysPerWeek: number,
  difficulty: Difficulty
): { splitLabel: string; days: DayBlueprint[] } {
  const safe = Math.max(2, Math.min(6, Math.round(daysPerWeek)));

  if (safe === 2) {
    return {
      splitLabel: 'Full Body (2-Day)',
      days: [
        {
          title: 'Full Body A',
          focus: 'Push, Pull, Legs & Core',
          slots: [
            ['Chest'],
            ['Back'],
            ['Legs'],
            ['Shoulders'],
            ['Arms'],
            ['Core'],
          ],
        },
        {
          title: 'Full Body B',
          focus: 'Lower, Back, Press & Core',
          slots: [
            ['Legs'],
            ['Back'],
            ['Chest'],
            ['Core'],
            ['Shoulders'],
            ['Arms'],
          ],
        },
      ],
    };
  }

  if (safe === 3) {
    if (difficulty === 'Beginner') {
      return {
        splitLabel: 'Full Body (3-Day)',
        days: [
          {
            title: 'Full Body A',
            focus: 'Balanced Strength & Core',
            slots: [['Chest'], ['Back'], ['Legs'], ['Shoulders'], ['Core'], ['Arms']],
          },
          {
            title: 'Full Body B',
            focus: 'Lower Priority & Conditioning',
            slots: [['Legs'], ['Back'], ['Chest'], ['Core'], ['Cardio', 'Core'], ['Arms']],
          },
          {
            title: 'Full Body C',
            focus: 'Upper Focus & Stability',
            slots: [['Chest'], ['Legs'], ['Back'], ['Shoulders'], ['Arms'], ['Core']],
          },
        ],
      };
    }

    return {
      splitLabel: 'Push / Pull / Legs (3-Day)',
      days: [
        {
          title: 'Push Day',
          focus: 'Chest, Shoulders & Triceps',
          slots: [['Chest'], ['Shoulders'], ['Chest'], ['Arms'], ['Shoulders'], ['Core']],
        },
        {
          title: 'Pull Day',
          focus: 'Back, Rear Delts & Biceps',
          slots: [['Back'], ['Back'], ['Shoulders'], ['Arms'], ['Back'], ['Core']],
        },
        {
          title: 'Legs & Core',
          focus: 'Quads, Hamstrings, Glutes & Abs',
          slots: [['Legs'], ['Legs'], ['Legs'], ['Legs'], ['Core'], ['Cardio', 'Core']],
        },
      ],
    };
  }

  if (safe === 4) {
    return {
      splitLabel: 'Upper / Lower (4-Day)',
      days: [
        {
          title: 'Upper A',
          focus: 'Push-Led Strength',
          slots: [['Chest'], ['Back'], ['Shoulders'], ['Arms'], ['Chest'], ['Back']],
        },
        {
          title: 'Lower A',
          focus: 'Quads & Core',
          slots: [['Legs'], ['Legs'], ['Legs'], ['Core'], ['Legs'], ['Cardio', 'Core']],
        },
        {
          title: 'Upper B',
          focus: 'Pull-Led Volume',
          slots: [['Back'], ['Chest'], ['Shoulders'], ['Arms'], ['Back'], ['Arms']],
        },
        {
          title: 'Lower B',
          focus: 'Posterior Chain & Core',
          slots: [['Legs'], ['Legs'], ['Legs'], ['Core'], ['Core'], ['Legs']],
        },
      ],
    };
  }

  if (safe === 5) {
    return {
      splitLabel: '5-Day Hybrid Split',
      days: [
        {
          title: 'Upper Push',
          focus: 'Chest, Shoulders & Triceps',
          slots: [['Chest'], ['Shoulders'], ['Chest'], ['Arms'], ['Shoulders'], ['Core']],
        },
        {
          title: 'Lower Quads & Glutes',
          focus: 'Quad-Dominant Legs & Calves',
          slots: [['Legs'], ['Legs'], ['Legs'], ['Legs'], ['Core'], ['Legs']],
        },
        {
          title: 'Upper Pull',
          focus: 'Back, Traps & Biceps',
          slots: [['Back'], ['Back'], ['Shoulders'], ['Arms'], ['Back'], ['Core']],
        },
        {
          title: 'Lower Hinge & Core',
          focus: 'Hamstrings, Glutes & Stability',
          slots: [['Legs'], ['Legs'], ['Legs'], ['Core'], ['Core'], ['Cardio', 'Core']],
        },
        {
          title: 'Conditioning & Core',
          focus: 'Stamina, Midline & Athletic Flow',
          slots: [['Cardio', 'Legs'], ['Core'], ['Chest', 'Legs'], ['Core'], ['Back', 'Cardio'], ['Cardio', 'Core']],
        },
      ],
    };
  }

  return {
    splitLabel: 'Push / Pull / Legs (6-Day)',
    days: [
      {
        title: 'Push A',
        focus: 'Chest, Shoulders & Triceps',
        slots: [['Chest'], ['Shoulders'], ['Chest'], ['Arms'], ['Shoulders'], ['Core']],
      },
      {
        title: 'Pull A',
        focus: 'Back, Rear Delts & Biceps',
        slots: [['Back'], ['Back'], ['Shoulders'], ['Arms'], ['Back'], ['Core']],
      },
      {
        title: 'Legs A',
        focus: 'Quads, Glutes & Calves',
        slots: [['Legs'], ['Legs'], ['Legs'], ['Legs'], ['Core'], ['Cardio', 'Core']],
      },
      {
        title: 'Push B',
        focus: 'Incline, Delts & Triceps',
        slots: [['Chest'], ['Shoulders'], ['Arms'], ['Chest'], ['Shoulders'], ['Core']],
      },
      {
        title: 'Pull B',
        focus: 'Rows, Lats & Biceps',
        slots: [['Back'], ['Back'], ['Arms'], ['Shoulders'], ['Back'], ['Core']],
      },
      {
        title: 'Legs B',
        focus: 'Hinge, Unilateral & Core',
        slots: [['Legs'], ['Legs'], ['Legs'], ['Core'], ['Legs'], ['Core']],
      },
    ],
  };
}

function getExerciseCount(duration: GeneratorDuration): number {
  if (duration === 30) return 4;
  if (duration === 45) return 5;
  return 6;
}

function equipmentTagFromConfig(eq: GeneratorEquipment): ProgramEquipmentTag {
  if (eq === 'bodyweight') return 'Bodyweight';
  if (eq === 'dumbbell') return 'Dumbbell';
  return 'Full Gym';
}

function goalLabel(goal: NutritionGoal): string {
  if (goal === 'cut') return 'Cut';
  if (goal === 'bulk') return 'Bulk';
  return 'Maintain';
}

function scoreExercise(
  ex: Exercise,
  config: PlanGeneratorConfig,
  usedIdsInDay: Set<string>,
  usedBaseInDay: Set<string>,
  usedSubRegionsInDay: Set<string>,
  usedIdsInProgram: Set<string>,
  coveredPatternsInProgram: Set<FoundationalPatternKey>,
  rand: () => number
): number {
  let score = rand() * 10;
  if (!usedIdsInDay.has(ex.id)) score += 1000;
  if (!ex.baseMovement || !usedBaseInDay.has(ex.baseMovement)) score += 220;
  const subRegion = getSubRegionKey(ex);
  if (!usedSubRegionsInDay.has(subRegion)) score += 260;
  if (!usedIdsInProgram.has(ex.id)) score += 35;

  // Prefer compound multi-joint lifts earlier in scoring tie-breaks
  const tier = getExerciseOrderTier(ex);
  score += tier === 1 ? 45 : tier === 2 ? 25 : 10;

  // Reward uncovered foundational movement patterns across the weekly split
  const fp = getFoundationalPattern(ex);
  if (fp && !coveredPatternsInProgram.has(fp)) {
    score += 75;
  }

  const effectiveEq =
    config.equipment ?? deriveEquipmentFromList(config.availableEquipment);

  // Bodyweight-only: prioritize unilateral leg progressions & doorframe/inverted rows
  if (effectiveEq === 'bodyweight') {
    if (
      /split squat|pistol|shrimp|single-leg|single leg|lunge|nordic|bulgarian|inverted|doorframe|ring row/.test(
        ex.name.toLowerCase()
      )
    ) {
      score += 40;
    }
  }

  // Full gym / commercial setup: prioritize stretch-mediated / lengthened-position hypertrophy
  if (effectiveEq === 'full_gym' || ex.equipment === 'Cable' || ex.equipment === 'Machine') {
    score += getLengthenedPositionBonus(ex);
  }

  if (config.category === 'hiit_tabata' && (ex.muscleGroup === 'Cardio' || ex.trainingStyle === 'Plyometrics')) {
    score += 120;
  }

  if (effectiveEq === 'dumbbell' && ex.equipment === 'Dumbbell') score += 28;
  if (
    effectiveEq === 'full_gym' &&
    (ex.equipment === 'Barbell' || ex.equipment === 'Cable' || ex.equipment === 'Machine')
  ) {
    score += 18;
  }
  if (ex.difficulty === config.difficulty) score += 22;
  else if (
    config.difficulty === 'Intermediate' &&
    ex.difficulty === 'Beginner'
  ) {
    score += 10;
  }

  return score;
}

function tunePrescription(
  ex: Exercise,
  slotIndex: number,
  goal: NutritionGoal,
  useSuperset: boolean,
  difficulty: Difficulty,
  trainingFocus: TrainingFocus,
  effectiveEquipment: GeneratorEquipment
): {
  sets: number;
  reps: string;
  restSeconds: number;
  setStyle?: PlannedExercise['setStyle'];
  workSeconds?: number;
  targetRir: string;
  progressionRule: ProgressionRule;
  trainingFocus: TrainingFocus;
} {
  const isTimed = TIME_BASED_EXERCISE_IDS.has(ex.id);
  const levelTarget = VOLUME_TARGETS_BY_LEVEL[difficulty];
  const isCompound = getExerciseOrderTier(ex) === 1;
  const isBeginner = difficulty === 'Beginner';
  const isHomeDumbbell = effectiveEquipment === 'dumbbell';

  // Enforce Beginner safety: never prescribe 0 RIR
  const targetRir = isBeginner
    ? '2-3'
    : trainingFocus === 'strength'
      ? levelTarget.strengthRir
      : isCompound
        ? difficulty === 'Advanced'
          ? '2-3'
          : levelTarget.defaultRir
        : levelTarget.hypertrophyRir;

  const progressionRule: ProgressionRule = isBeginner
    ? 'linear'
    : trainingFocus === 'strength' && difficulty === 'Advanced'
      ? 'dup'
      : isHomeDumbbell
        ? 'double'
        : levelTarget.progressionRule;

  // Enforce minimum 60s rest on compounds
  const clampCompoundRest = (rest: number) =>
    isCompound ? Math.max(60, rest) : rest;

  if (goal === 'cut') {
    if (isTimed) {
      return {
        sets: 3,
        reps: '40s',
        restSeconds: 45,
        setStyle: 'timed',
        workSeconds: 40,
        targetRir,
        progressionRule,
        trainingFocus,
      };
    }
    return {
      sets: 3,
      reps: isHomeDumbbell ? '10-15' : '12-15',
      restSeconds: clampCompoundRest(useSuperset ? 60 : 60),
      targetRir,
      progressionRule,
      trainingFocus,
    };
  }

  if (goal === 'bulk') {
    if (isTimed) {
      return {
        sets: 3,
        reps: '45s',
        restSeconds: 60,
        setStyle: 'timed',
        workSeconds: 45,
        targetRir,
        progressionRule,
        trainingFocus,
      };
    }
    const isStrengthCompound = trainingFocus === 'strength' && isCompound && !isBeginner;
    return {
      sets: slotIndex < 2 ? 4 : 3,
      reps: isStrengthCompound
        ? '4-6'
        : slotIndex < 2
          ? '6-8'
          : isHomeDumbbell
            ? '8-15'
            : '8-10',
      restSeconds: clampCompoundRest(
        isStrengthCompound ? 180 : useSuperset ? 75 : slotIndex < 2 ? 120 : 90
      ),
      targetRir,
      progressionRule,
      trainingFocus,
    };
  }

  // maintain
  if (isTimed) {
    return {
      sets: 3,
      reps: '40s',
      restSeconds: 60,
      setStyle: 'timed',
      workSeconds: 40,
      targetRir,
      progressionRule,
      trainingFocus,
    };
  }
  const isStrengthMaintain = trainingFocus === 'strength' && isCompound && !isBeginner;
  return {
    sets: difficulty === 'Advanced' && slotIndex < 2 ? 4 : 3,
    reps: isStrengthMaintain
      ? '4-6'
      : isHomeDumbbell
        ? '8-15'
        : '10-12',
    restSeconds: clampCompoundRest(
      isStrengthMaintain ? 180 : useSuperset ? 60 : isCompound ? 90 : 75
    ),
    targetRir,
    progressionRule,
    trainingFocus,
  };
}

export function generateSmartPlans(
  config: PlanGeneratorConfig,
  exercisePool: Exercise[]
): GeneratedPlanBundle {
  const filteredPool = filterExercisesForConfig(exercisePool, config);
  const safePool = filteredPool.length > 0 ? filteredPool : exercisePool;
  const { splitLabel, days } = getSplitBlueprints(
    config.daysPerWeek,
    config.difficulty
  );
  const exerciseCount = getExerciseCount(config.durationMinutes);
  const useSupersets = config.durationMinutes === 30;
  const effectiveEquipment =
    config.equipment ?? deriveEquipmentFromList(config.availableEquipment);
  const eqTag = equipmentTagFromConfig(effectiveEquipment);
  const activeWeekdays =
    config.scheduledDays.length > 0
      ? config.scheduledDays
      : getDefaultScheduledDays(days.length);

  const usedIdsInProgram = new Set<string>();
  const coveredPatternsInProgram = new Set<FoundationalPatternKey>();
  const allSelectedExerciseObjs: Exercise[] = [];
  const trainingFocus: TrainingFocus = config.trainingFocus ?? 'balanced';
  const plans: CreatePlanInput[] = [];
  const templates: ProgramDayTemplate[] = [];

  days.forEach((blueprint, dayIdx) => {
    const usedIdsInDay = new Set<string>();
    const usedBaseInDay = new Set<string>();
    const usedSubRegionsInDay = new Set<string>();
    const dayExercises: PlannedExercise[] = [];
    const selectedExerciseObjs: Exercise[] = [];
    const targetSlots = blueprint.slots.slice(0, exerciseCount);
    const isHiit = config.category === 'hiit_tabata';
    const isMobility =
      config.category === 'yoga_flexibility' || config.category === 'active_mobility';

    targetSlots.forEach((muscleOptions, slotIdx) => {
      const rand = mulberry32(
        config.seed * 7919 + dayIdx * 97 + slotIdx * 31 + 17
      );

      let candidates = safePool.filter(
        (ex) =>
          (isMobility || isHiit || muscleOptions.includes(ex.muscleGroup)) &&
          !usedIdsInDay.has(ex.id)
      );
      if (candidates.length === 0) {
        candidates = safePool.filter((ex) => !usedIdsInDay.has(ex.id));
      }
      if (candidates.length === 0) {
        candidates = safePool;
      }

      let best = candidates[0];
      let bestScore = -Infinity;
      for (const candidate of candidates) {
        const s = scoreExercise(
          candidate,
          config,
          usedIdsInDay,
          usedBaseInDay,
          usedSubRegionsInDay,
          usedIdsInProgram,
          coveredPatternsInProgram,
          rand
        );
        if (s > bestScore) {
          bestScore = s;
          best = candidate;
        }
      }

      if (!best) return;
      usedIdsInDay.add(best.id);
      usedIdsInProgram.add(best.id);
      usedSubRegionsInDay.add(getSubRegionKey(best));
      if (best.baseMovement) usedBaseInDay.add(best.baseMovement);
      const fp = getFoundationalPattern(best);
      if (fp) coveredPatternsInProgram.add(fp);
      selectedExerciseObjs.push(best);
      allSelectedExerciseObjs.push(best);
    });

    const orderedExercises = isMobility || isHiit
      ? selectedExerciseObjs
      : orderExercisesCompoundFirst(selectedExerciseObjs);

    orderedExercises.forEach((ex, slotIdx) => {
      const pairIndex = Math.floor(slotIdx / 2);
      const isTrailingOdd =
        orderedExercises.length % 2 === 1 &&
        slotIdx === orderedExercises.length - 1;
      const shouldPair =
        (isHiit && orderedExercises.length >= 2) ||
        (useSupersets && !isTrailingOdd);
      const prescription = isHiit
        ? {
            sets: 3,
            reps: '30s',
            restSeconds: 20,
            setStyle: 'timed' as const,
            workSeconds: 30,
            targetRir: config.difficulty === 'Beginner' ? '2-3' : '1-2',
            progressionRule: 'double' as ProgressionRule,
            trainingFocus,
          }
        : isMobility
          ? {
              sets: 2,
              reps: '45s',
              restSeconds: 15,
              setStyle: 'timed' as const,
              workSeconds: 45,
              targetRir: '4+',
              progressionRule: 'linear' as ProgressionRule,
              trainingFocus,
            }
          : tunePrescription(
              ex,
              slotIdx,
              config.goal,
              shouldPair,
              config.difficulty,
              trainingFocus,
              effectiveEquipment
            );

      const groupId = shouldPair
        ? isHiit && orderedExercises.length >= 3
          ? `gen-grp-${dayIdx + 1}-circuit-${config.seed}`
          : `gen-grp-${dayIdx + 1}-${pairIndex}-${config.seed}`
        : undefined;
      const groupType = shouldPair
        ? isHiit && orderedExercises.length >= 3
          ? 'circuit'
          : 'superset'
        : undefined;

      dayExercises.push({
        id: `gen-d${dayIdx + 1}-s${slotIdx + 1}-${config.seed}`,
        exerciseId: ex.id,
        sets: prescription.sets,
        reps: prescription.reps,
        restSeconds: prescription.restSeconds,
        setStyle: prescription.setStyle,
        workSeconds: prescription.workSeconds,
        targetRir: prescription.targetRir,
        progressionRule: prescription.progressionRule,
        trainingFocus: prescription.trainingFocus,
        groupId,
        groupType,
      });
    });

    const orderedDayExercises = dayExercises;
    const { warmupExercises, cooldownExercises } = buildWarmupAndCooldown(
      orderedExercises,
      exercisePool,
      config.availableEquipment ?? (config.equipment === 'bodyweight' ? ['Bodyweight'] : ['Bodyweight', 'Dumbbell']),
      `gen-d${dayIdx + 1}-${config.seed}`
    );

    const catTag =
      config.category === 'hiit_tabata'
        ? ' · HIIT'
        : config.category === 'yoga_flexibility'
          ? ' · Yoga'
          : config.category === 'active_mobility'
            ? ' · Mobility'
            : '';

    const scheduledDay = activeWeekdays[dayIdx];
    plans.push({
      name: isHiit
        ? `HIIT Circuit ${dayIdx + 1}`
        : isMobility
          ? `Mobility Flow ${dayIdx + 1}`
          : blueprint.title,
      description: `${splitLabel} · ${config.durationMinutes}m · ${goalLabel(config.goal)} · ${eqTag}${catTag}${config.lowImpact ? ' · Low-Impact' : ''}`,
      scheduledDays: scheduledDay ? [scheduledDay] : [],
      exercises: orderedDayExercises,
      warmupExercises,
      cooldownExercises,
    });

    templates.push({
      id: `tpl-custom-${dayIdx + 1}`,
      title: isHiit
        ? `HIIT Circuit ${dayIdx + 1}`
        : isMobility
          ? `Mobility Flow ${dayIdx + 1}`
          : blueprint.title,
      focus: isHiit
        ? 'Conditioning & Intervals'
        : isMobility
          ? 'Joint Health & Flexibility'
          : blueprint.focus,
      exercises: orderedDayExercises,
      warmupExercises,
      cooldownExercises,
    });
  });

  const programName =
    config.customName?.trim() ||
    `My 30-Day ${eqTag} ${goalLabel(config.goal)} Plan`;

  const program: WorkoutProgram = {
    id: generateId('prog-custom'),
    name: programName,
    description: `Generated ${splitLabel} (${config.durationMinutes} min, ${config.difficulty}${config.lowImpact ? ', Low-Impact' : ''}) with weekly progressive overload.`,
    difficulty: config.difficulty,
    equipmentTag: eqTag,
    daysPerWeek: days.length,
    durationDays: 30,
    isCustom: true,
    templates,
    schedule: buildThirtyDaySchedule(templates, days.length),
  };

  const exerciseById = new Map(exercisePool.map((ex) => [ex.id, ex]));
  const fractionalVolume = computeFractionalWeeklyVolume(
    plans,
    (id) => exerciseById.get(id),
    config.difficulty
  );
  const movementAudit = auditWeeklyMovementPatterns(
    allSelectedExerciseObjs,
    config.availableEquipment ??
      (effectiveEquipment === 'bodyweight'
        ? ['Bodyweight']
        : effectiveEquipment === 'dumbbell'
          ? ['Bodyweight', 'Dumbbell', 'Bench / Box', 'Resistance Band']
          : ['Bodyweight', 'Barbell', 'Dumbbell', 'Cable', 'Machine', 'Pull-Up Bar'])
  );

  return {
    splitLabel,
    plans,
    program,
    fractionalVolume,
    movementAudit,
  };
}
