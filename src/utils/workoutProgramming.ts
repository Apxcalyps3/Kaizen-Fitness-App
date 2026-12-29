import type {
  Difficulty,
  Equipment,
  Exercise,
  MuscleGroup,
  PlannedExercise,
  ProgressionRule,
  TargetMuscle,
  WorkoutPlan,
} from '../types/workout';

export type MovementPattern =
  | 'horizontal_push'
  | 'horizontal_pull'
  | 'vertical_push'
  | 'vertical_pull'
  | 'knee_dominant'
  | 'hip_hinge'
  | 'unilateral_leg'
  | 'core_stability'
  | 'isolation_arms'
  | 'isolation_delts'
  | 'conditioning'
  | 'mobility';

export type ExerciseOrderTier = 1 | 2 | 3; // 1 = compound, 2 = secondary/unilateral, 3 = isolation/finisher

export const EQUIPMENT_FALLBACK_ORDER: Equipment[] = [
  'Barbell',
  'Machine',
  'Cable',
  'Dumbbell',
  'Kettlebell',
  'Parallel Bars',
  'Rings / Straps',
  'Pull-Up Bar',
  'Bench / Box',
  'Grip / Weighted',
  'Resistance Band',
  'Medicine / Swiss Ball',
  'Home / Mobility',
  'Bodyweight',
];

const UNILATERAL_KEYWORDS = [
  'single-arm',
  'single arm',
  'one-arm',
  'one arm',
  'single-leg',
  'single leg',
  'one-leg',
  'one leg',
  'bulgarian',
  'split squat',
  'lunge',
  'step-up',
  'step up',
  'pistol',
  'shrimp',
  'side plank',
  'suitcase',
  'archer',
  'cossack',
  'kickback',
  'bird dog',
  'alternate',
  'alternating',
];

export function isUnilateralExercise(exercise: Pick<Exercise, 'name'>): boolean {
  const lower = exercise.name.toLowerCase();
  return UNILATERAL_KEYWORDS.some((kw) => lower.includes(kw));
}

export function classifyMovementPattern(exercise: Exercise): MovementPattern {
  const name = exercise.name.toLowerCase();
  const base = (exercise.baseMovement ?? '').toLowerCase();
  const combined = `${name} ${base}`;

  if (exercise.trainingStyle === 'Mobility') return 'mobility';
  if (
    exercise.muscleGroup === 'Cardio' ||
    exercise.trainingStyle === 'Plyometrics' ||
    /burpee|jumping jack|high knee|mountain climber|battle rope|jump rope|sprint|bike|stair|ski erg/.test(
      combined
    )
  ) {
    return 'conditioning';
  }

  if (exercise.muscleGroup === 'Core') {
    return 'core_stability';
  }

  if (exercise.muscleGroup === 'Legs') {
    if (
      /lunge|split squat|bulgarian|step-up|step up|pistol|cossack|single-leg|single leg/.test(
        combined
      )
    ) {
      return 'unilateral_leg';
    }
    if (
      /deadlift|rdl|romanian|hip thrust|glute bridge|hamstring curl|leg curl|good morning|swing|donkey/.test(
        combined
      )
    ) {
      return 'hip_hinge';
    }
    return 'knee_dominant';
  }

  if (exercise.muscleGroup === 'Chest') {
    return 'horizontal_push';
  }

  if (exercise.muscleGroup === 'Back') {
    if (/pull-up|chin-up|pulldown|lat pull|muscle-up|hang/.test(combined)) {
      return 'vertical_pull';
    }
    if (/deadlift|back extension|superman|good morning/.test(combined)) {
      return 'hip_hinge';
    }
    return 'horizontal_pull';
  }

  if (exercise.muscleGroup === 'Shoulders') {
    if (/overhead|shoulder press|military|arnold|handstand|pike press/.test(combined)) {
      return 'vertical_push';
    }
    return 'isolation_delts';
  }

  if (exercise.muscleGroup === 'Arms') {
    if (/dip|close-grip|diamond/.test(combined)) {
      return 'horizontal_push';
    }
    return 'isolation_arms';
  }

  return 'conditioning';
}

export function getExerciseOrderTier(exercise: Exercise): ExerciseOrderTier {
  const pattern = classifyMovementPattern(exercise);
  const name = exercise.name.toLowerCase();

  if (
    pattern === 'horizontal_push' ||
    pattern === 'horizontal_pull' ||
    pattern === 'vertical_push' ||
    pattern === 'vertical_pull' ||
    pattern === 'knee_dominant' ||
    pattern === 'hip_hinge'
  ) {
    // Isolations within leg/chest/back groups belong in Tier 3
    if (/fly|pec deck|extension|curl|calf|pullover|shrug/.test(name)) {
      return 3;
    }
    // Single-arm/leg variations belong in Tier 2
    if (isUnilateralExercise(exercise)) {
      return 2;
    }
    return 1;
  }

  if (pattern === 'unilateral_leg') {
    return 2;
  }

  return 3;
}

export function getSubRegionKey(exercise: Exercise): string {
  const name = exercise.name.toLowerCase();
  const pattern = classifyMovementPattern(exercise);

  if (pattern === 'horizontal_push') {
    if (/incline/.test(name)) return 'push_incline';
    if (/decline|dip/.test(name)) return 'push_decline';
    if (/fly|pec deck|crossover/.test(name)) return 'push_fly';
    return 'push_flat';
  }
  if (pattern === 'horizontal_pull') {
    if (/rear delt|face pull|reverse fly/.test(name)) return 'pull_rear_delt';
    return 'pull_row';
  }
  if (pattern === 'vertical_pull') {
    if (/chin|underhand/.test(name)) return 'vpull_supinated';
    return 'vpull_pronated';
  }
  if (pattern === 'knee_dominant') {
    if (/calf/.test(name)) return 'leg_calves';
    if (/leg extension/.test(name)) return 'leg_quad_iso';
    return 'leg_squat';
  }
  if (pattern === 'hip_hinge') {
    if (/thrust|bridge/.test(name)) return 'hinge_glute';
    if (/curl/.test(name)) return 'hinge_ham_iso';
    return 'hinge_main';
  }
  return `${pattern}_${exercise.primaryMuscles[0] ?? exercise.muscleGroup.toLowerCase()}`;
}

export function orderExercisesCompoundFirst(exercises: Exercise[]): Exercise[] {
  return [...exercises].sort((a, b) => {
    const tierDiff = getExerciseOrderTier(a) - getExerciseOrderTier(b);
    if (tierDiff !== 0) return tierDiff;
    const isBodyA = a.equipment === 'Bodyweight' ? 1 : 0;
    const isBodyB = b.equipment === 'Bodyweight' ? 1 : 0;
    if (isBodyA !== isBodyB) return isBodyA - isBodyB;
    return a.name.localeCompare(b.name);
  });
}

export function sortPlannedExercisesCompoundFirst(
  planned: PlannedExercise[],
  exerciseById: Map<string, Exercise>
): PlannedExercise[] {
  return [...planned].sort((a, b) => {
    const exA = exerciseById.get(a.exerciseId);
    const exB = exerciseById.get(b.exerciseId);
    if (!exA || !exB) return 0;
    return getExerciseOrderTier(exA) - getExerciseOrderTier(exB);
  });
}

export function filterByAvailableEquipment(
  pool: Exercise[],
  availableEquipment: Equipment[]
): Exercise[] {
  if (!Array.isArray(availableEquipment) || availableEquipment.length === 0) {
    return pool.filter(
      (ex) => ex.equipment === 'Bodyweight' || ex.equipment === 'Home / Mobility'
    );
  }
  const allowed = new Set<Equipment>(availableEquipment);
  // Always allow pure Bodyweight & Home / Mobility if Bodyweight is chosen
  if (allowed.has('Bodyweight')) {
    allowed.add('Home / Mobility');
  }
  const filtered = pool.filter((ex) => allowed.has(ex.equipment));
  return filtered.length > 0
    ? filtered
    : pool.filter(
        (ex) => ex.equipment === 'Bodyweight' || ex.equipment === 'Home / Mobility'
      );
}

/**
 * Selects up to `maxCount` exercises from `candidates` while avoiding
 * redundant sub-region stacking (e.g., max 1 flat press, max 1 squat variant)
 * and preferring diverse movement patterns and distinct primary muscles.
 */
export function selectBalancedExercises(
  candidates: Exercise[],
  maxCount: number,
  options?: {
    alreadyUsedIds?: Set<string>;
    alreadyUsedSubRegions?: Set<string>;
    preferredMuscles?: TargetMuscle[];
    seed?: number;
  }
): Exercise[] {
  const usedIds = new Set(options?.alreadyUsedIds ?? []);
  const usedSubRegions = new Set(options?.alreadyUsedSubRegions ?? []);
  const coveredMuscles = new Set<TargetMuscle>();
  const preferredMuscles = new Set(options?.preferredMuscles ?? []);
  const selected: Exercise[] = [];

  const sorted = [...candidates].sort((a, b) => {
    const prefA = a.primaryMuscles.some((m) => preferredMuscles.has(m)) ? 1 : 0;
    const prefB = b.primaryMuscles.some((m) => preferredMuscles.has(m)) ? 1 : 0;
    if (prefA !== prefB) return prefB - prefA;
    const tierDiff = getExerciseOrderTier(a) - getExerciseOrderTier(b);
    if (tierDiff !== 0) return tierDiff;
    const seed = options?.seed ?? 1;
    const hashA = ((a.name.length * 31 + seed * 17) % 101) - ((a.id.length * 13) % 47);
    const hashB = ((b.name.length * 31 + seed * 17) % 101) - ((b.id.length * 13) % 47);
    return hashB - hashA;
  });

  // Pass 1: strict sub-region diversity (no duplicate sub-regions)
  for (const ex of sorted) {
    if (selected.length >= maxCount) break;
    if (usedIds.has(ex.id)) continue;
    const region = getSubRegionKey(ex);
    if (usedSubRegions.has(region)) continue;

    // Bonus check: skip if all primary muscles already have 2+ hits and alternatives remain
    const hasNewMuscle = ex.primaryMuscles.some((m) => !coveredMuscles.has(m));
    if (!hasNewMuscle && selected.length >= 2 && sorted.some((c) => !usedIds.has(c.id) && !usedSubRegions.has(getSubRegionKey(c)) && c.primaryMuscles.some((m) => !coveredMuscles.has(m)))) {
      continue;
    }

    selected.push(ex);
    usedIds.add(ex.id);
    usedSubRegions.add(region);
    ex.primaryMuscles.forEach((m) => coveredMuscles.add(m));
  }

  // Pass 2: fill remaining slots if strict diversity exhausted candidates
  if (selected.length < maxCount) {
    for (const ex of sorted) {
      if (selected.length >= maxCount) break;
      if (usedIds.has(ex.id)) continue;
      selected.push(ex);
      usedIds.add(ex.id);
    }
  }

  return orderExercisesCompoundFirst(selected);
}

/**
 * Checks whether a workout session violates push/pull balance or stacks
 * too many exercises of the same sub-region.
 */
export function auditSessionBalance(exercises: Exercise[]): {
  pushCount: number;
  pullCount: number;
  duplicateSubRegions: string[];
  isCompoundFirst: boolean;
} {
  let pushCount = 0;
  let pullCount = 0;
  const subRegionCounts = new Map<string, number>();
  let prevTier = 0;
  let isCompoundFirst = true;

  for (const ex of exercises) {
    const pattern = classifyMovementPattern(ex);
    if (pattern === 'horizontal_push' || pattern === 'vertical_push') pushCount += 1;
    if (pattern === 'horizontal_pull' || pattern === 'vertical_pull') pullCount += 1;

    const region = getSubRegionKey(ex);
    subRegionCounts.set(region, (subRegionCounts.get(region) ?? 0) + 1);

    const tier = getExerciseOrderTier(ex);
    if (tier < prevTier) {
      isCompoundFirst = false;
    }
    prevTier = tier;
  }

  const duplicateSubRegions: string[] = [];
  for (const [region, count] of subRegionCounts.entries()) {
    if (count > 1 && region !== 'isolation_arms_biceps' && region !== 'isolation_arms_triceps') {
      duplicateSubRegions.push(region);
    }
  }

  return { pushCount, pullCount, duplicateSubRegions, isCompoundFirst };
}

/**
 * Builds targeted warmup and cooldown exercise lists matching the session's
 * primary muscle groups using available equipment (or bodyweight/mobility).
 */
export function buildWarmupAndCooldown(
  mainExercises: Exercise[],
  exercisePool: Exercise[],
  availableEquipment: Equipment[],
  idPrefix: string
): {
  warmupExercises: PlannedExercise[];
  cooldownExercises: PlannedExercise[];
} {
  const sessionMuscles = new Set<TargetMuscle>();
  for (const ex of mainExercises) {
    ex.primaryMuscles.forEach((m) => sessionMuscles.add(m));
  }

  const mobilityPool = exercisePool.filter(
    (ex) =>
      ex.trainingStyle === 'Mobility' ||
      ex.equipment === 'Home / Mobility' ||
      (ex.equipment === 'Bodyweight' &&
        (ex.muscleGroup === 'Core' || ex.muscleGroup === 'Cardio'))
  );
  const safeMobility =
    mobilityPool.length > 0
      ? mobilityPool
      : filterByAvailableEquipment(exercisePool, availableEquipment);

  const scoredMobility = [...safeMobility].sort((a, b) => {
    const matchA = a.primaryMuscles.filter((m) => sessionMuscles.has(m)).length;
    const matchB = b.primaryMuscles.filter((m) => sessionMuscles.has(m)).length;
    if (matchA !== matchB) return matchB - matchA;
    const isMobA = a.trainingStyle === 'Mobility' ? 1 : 0;
    const isMobB = b.trainingStyle === 'Mobility' ? 1 : 0;
    return isMobB - isMobA;
  });

  const warmupPool = scoredMobility.filter(
    (ex) => !/stretch|child|savasana|fold/.test(ex.name.toLowerCase())
  );
  const warmupSelected = (warmupPool.length >= 2 ? warmupPool : scoredMobility).slice(0, 2);

  const cooldownPool = scoredMobility.filter(
    (ex) =>
      !warmupSelected.some((w) => w.id === ex.id) &&
      (ex.trainingStyle === 'Mobility' || /stretch|plank|bridge|dead bug/.test(ex.name.toLowerCase()))
  );
  const cooldownSelected = (
    cooldownPool.length >= 2
      ? cooldownPool
      : scoredMobility.filter((ex) => !warmupSelected.some((w) => w.id === ex.id))
  ).slice(0, 2);

  const warmupExercises: PlannedExercise[] = warmupSelected.map((ex, i) => ({
    id: `${idPrefix}-wu-${i + 1}`,
    exerciseId: ex.id,
    sets: 1,
    reps: '40s',
    restSeconds: 15,
    setStyle: 'timed',
    workSeconds: 40,
  }));

  const cooldownExercises: PlannedExercise[] = cooldownSelected.map((ex, i) => ({
    id: `${idPrefix}-cd-${i + 1}`,
    exerciseId: ex.id,
    sets: 1,
    reps: '45s',
    restSeconds: 10,
    setStyle: 'timed',
    workSeconds: 45,
  }));

  return { warmupExercises, cooldownExercises };
}

// ---------------------------------------------------------------------------
// 2021–2026 Evidence-Based Volume, Pattern & Autoregulation Helpers
// ---------------------------------------------------------------------------

export interface LevelVolumeTarget {
  floor: number;
  min: number;
  max: number;
  warnAbove: number;
  defaultRir: string;
  strengthRir: string;
  hypertrophyRir: string;
  compoundRestSeconds: number;
  isolationRestSeconds: number;
  progressionRule: ProgressionRule;
  deloadNote?: string;
}

export const VOLUME_TARGETS_BY_LEVEL: Record<Difficulty, LevelVolumeTarget> = {
  Beginner: {
    floor: 4,
    min: 6,
    max: 10,
    warnAbove: 12,
    defaultRir: '2-3',
    strengthRir: '2-3',
    hypertrophyRir: '2-3',
    compoundRestSeconds: 120,
    isolationRestSeconds: 75,
    progressionRule: 'linear',
  },
  Intermediate: {
    floor: 8,
    min: 10,
    max: 15,
    warnAbove: 18,
    defaultRir: '1-2',
    strengthRir: '1-4',
    hypertrophyRir: '1-2',
    compoundRestSeconds: 150,
    isolationRestSeconds: 90,
    progressionRule: 'double',
    deloadNote: 'Consider a reactive or planned volume cut every 6–8 weeks.',
  },
  Advanced: {
    floor: 10,
    min: 12,
    max: 20,
    warnAbove: 20,
    defaultRir: '1-2',
    strengthRir: '2-4',
    hypertrophyRir: '0-2',
    compoundRestSeconds: 180,
    isolationRestSeconds: 120,
    progressionRule: 'dup',
    deloadNote:
      'Plan a volume deload every 5–8 weeks (cut sets ~40%, avoid taking a full week off mid-cycle).',
  },
};

export const TRACKED_VOLUME_GROUPS: MuscleGroup[] = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Core',
];

export const TARGET_MUSCLE_TO_GROUP: Record<TargetMuscle, MuscleGroup> = {
  chest: 'Chest',
  upper_back: 'Back',
  lats: 'Back',
  lower_back: 'Back',
  front_delts: 'Shoulders',
  side_delts: 'Shoulders',
  rear_delts: 'Shoulders',
  biceps: 'Arms',
  triceps: 'Arms',
  forearms: 'Arms',
  abs: 'Core',
  obliques: 'Core',
  quads: 'Legs',
  hamstrings: 'Legs',
  glutes: 'Legs',
  calves: 'Legs',
};

export interface MuscleFractionalVolume {
  muscleGroup: MuscleGroup;
  directSets: number;
  indirectSets: number;
  fractionalSets: number;
  status: 'low' | 'optimal' | 'high';
  targetMin: number;
  targetMax: number;
  warnAbove: number;
}

/**
 * Computes fractional weekly sets per tracked muscle group:
 * V_fractional = (1.0 * direct primary sets) + (0.5 * indirect synergist sets)
 * Deduplicates secondary MuscleGroups per exercise and excludes the primary group.
 */
export function computeFractionalWeeklyVolume(
  plans: Array<Pick<WorkoutPlan, 'exercises'>>,
  lookupExercise: (id: string) => Exercise | undefined,
  difficulty: Difficulty = 'Intermediate'
): MuscleFractionalVolume[] {
  const target = VOLUME_TARGETS_BY_LEVEL[difficulty];
  const direct = new Map<MuscleGroup, number>();
  const indirect = new Map<MuscleGroup, number>();

  for (const g of TRACKED_VOLUME_GROUPS) {
    direct.set(g, 0);
    indirect.set(g, 0);
  }

  for (const plan of plans) {
    for (const pe of plan.exercises) {
      const ex = lookupExercise(pe.exerciseId);
      if (!ex || ex.trainingStyle === 'Mobility') continue;
      const sets = Number.isFinite(pe.sets) && pe.sets > 0 ? pe.sets : 0;
      if (sets === 0) continue;

      if (TRACKED_VOLUME_GROUPS.includes(ex.muscleGroup)) {
        direct.set(ex.muscleGroup, (direct.get(ex.muscleGroup) ?? 0) + sets);
      }

      const seenSecondary = new Set<MuscleGroup>();
      for (const sm of ex.secondaryMuscles ?? []) {
        const parent = TARGET_MUSCLE_TO_GROUP[sm];
        if (
          parent &&
          parent !== ex.muscleGroup &&
          TRACKED_VOLUME_GROUPS.includes(parent) &&
          !seenSecondary.has(parent)
        ) {
          seenSecondary.add(parent);
          indirect.set(parent, (indirect.get(parent) ?? 0) + sets);
        }
      }
    }
  }

  return TRACKED_VOLUME_GROUPS.map((muscleGroup) => {
    const directSets = Math.round((direct.get(muscleGroup) ?? 0) * 10) / 10;
    const indirectSets = Math.round((indirect.get(muscleGroup) ?? 0) * 10) / 10;
    const fractionalSets =
      Math.round((directSets + indirectSets * 0.5) * 10) / 10;
    const status: MuscleFractionalVolume['status'] =
      fractionalSets > target.warnAbove
        ? 'high'
        : fractionalSets < target.floor
          ? 'low'
          : 'optimal';

    return {
      muscleGroup,
      directSets,
      indirectSets,
      fractionalSets,
      status,
      targetMin: target.min,
      targetMax: target.max,
      warnAbove: target.warnAbove,
    };
  });
}

export type FoundationalPatternKey =
  | 'squat'
  | 'hip_hinge'
  | 'horizontal_push'
  | 'horizontal_pull'
  | 'vertical_push'
  | 'vertical_pull';

export const FOUNDATIONAL_PATTERN_LABELS: Record<FoundationalPatternKey, string> = {
  squat: 'Squat',
  hip_hinge: 'Hip Hinge',
  horizontal_push: 'Horizontal Push',
  horizontal_pull: 'Horizontal Pull',
  vertical_push: 'Vertical Push',
  vertical_pull: 'Vertical Pull',
};

export interface MovementPatternAudit {
  covered: FoundationalPatternKey[];
  missing: FoundationalPatternKey[];
  hints: string[];
}

export function getFoundationalPattern(
  exercise: Exercise
): FoundationalPatternKey | null {
  const p = classifyMovementPattern(exercise);
  if (p === 'knee_dominant' || p === 'unilateral_leg') return 'squat';
  if (p === 'hip_hinge') return 'hip_hinge';
  if (p === 'horizontal_push') return 'horizontal_push';
  if (p === 'horizontal_pull') return 'horizontal_pull';
  if (p === 'vertical_push') return 'vertical_push';
  if (p === 'vertical_pull') return 'vertical_pull';
  return null;
}

export function auditWeeklyMovementPatterns(
  exercises: Exercise[],
  availableEquipment: Equipment[] = []
): MovementPatternAudit {
  const allPatterns: FoundationalPatternKey[] = [
    'squat',
    'hip_hinge',
    'horizontal_push',
    'horizontal_pull',
    'vertical_push',
    'vertical_pull',
  ];
  const seen = new Set<FoundationalPatternKey>();
  for (const ex of exercises) {
    const fp = getFoundationalPattern(ex);
    if (fp) seen.add(fp);
  }

  const covered = allPatterns.filter((p) => seen.has(p));
  const missing = allPatterns.filter((p) => !seen.has(p));
  const hints: string[] = [];
  const eqSet = new Set<Equipment>(availableEquipment);
  const hasPullAnchor =
    eqSet.has('Pull-Up Bar') ||
    eqSet.has('Rings / Straps') ||
    eqSet.has('Cable') ||
    eqSet.has('Machine');
  const hasFullGym =
    eqSet.has('Barbell') || eqSet.has('Cable') || eqSet.has('Machine');
  const isHomeMinimalist =
    !hasFullGym && (eqSet.has('Dumbbell') || eqSet.has('Kettlebell') || eqSet.has('Resistance Band'));

  if (!hasPullAnchor && missing.includes('vertical_pull')) {
    hints.push(
      'Vertical pull missing — add a Pull-Up Bar or Rings/Straps for true overhead pulling.'
    );
  }
  if (!hasFullGym && !isHomeMinimalist) {
    hints.push(
      'Bodyweight tip: progress unilateral legs early (split squat / pistol / single-leg RDL) and slow eccentrics.'
    );
  } else if (isHomeMinimalist) {
    hints.push(
      'Minimalist home tip: use wide double progression (6–15 reps), lifting straps on DB RDLs, and pre-stretch bands.'
    );
  } else if (hasFullGym) {
    hints.push(
      'Full gym tip: blend free-weight anchors with machine/cable isolations emphasizing the lengthened position.'
    );
  }

  return { covered, missing, hints };
}

/**
 * Rewards high-leverage lengthened-position / stretch-mediated hypertrophy exercises
 * supported by 2023–2025 RCTs (Maeo 2023, Kinoshita 2023, Wolf 2025).
 */
export function getLengthenedPositionBonus(exercise: Exercise): number {
  const n = exercise.name.toLowerCase();
  let bonus = 0;
  if (/overhead.*tricep|skull crusher|french press|katana/.test(n)) bonus += 35;
  if (/standing calf/.test(n)) bonus += 35;
  if (/incline.*curl|preacher.*curl|bayesian/.test(n)) bonus += 25;
  if (/romanian deadlift|\brdl\b|nordic|stiff-leg/.test(n)) bonus += 25;
  if (/bulgarian|hack squat|pendulum|deep squat/.test(n)) bonus += 20;
  if (/seated calf/.test(n)) bonus -= 10;
  return bonus;
}

export function parseMinRir(targetRir?: string): number | null {
  if (!targetRir) return null;
  const match = targetRir.match(/(\d+)/);
  return match ? Number(match[1]) : null;
}

export function parseMaxRir(targetRir?: string): number | null {
  if (!targetRir) return null;
  const matches = targetRir.match(/\d+/g);
  if (!matches || matches.length === 0) return null;
  return Number(matches[matches.length - 1]);
}

export function shiftRirString(targetRir: string | undefined, delta: number): string {
  if (!targetRir) return delta > 0 ? '2-3' : '1-2';
  const nums = targetRir.match(/\d+/g);
  if (!nums || nums.length === 0) return '2-3';
  const lo = Math.max(0, Math.min(5, Number(nums[0]) + delta));
  if (nums.length === 1) return String(lo);
  const hi = Math.max(lo, Math.min(5, Number(nums[nums.length - 1]) + delta));
  return lo === hi ? String(lo) : `${lo}-${hi}`;
}

export function getAutoregulationCue(params: {
  targetRir?: string;
  loggedRir: number;
  repsLogged?: string;
  targetReps?: string;
  progressionRule?: ProgressionRule;
}): { tone: 'positive' | 'neutral' | 'caution'; message: string } {
  const minRir = parseMinRir(params.targetRir) ?? 1;
  const maxRir = parseMaxRir(params.targetRir) ?? 2;
  const logged = params.loggedRir;

  // Check if reps hit the top of the prescribed rep range
  let hitTopOfRange = false;
  if (params.targetReps && params.repsLogged) {
    const tNums = params.targetReps.match(/\d+/g);
    const lNum = params.repsLogged.match(/\d+/);
    if (tNums && tNums.length > 0 && lNum) {
      const top = Number(tNums[tNums.length - 1]);
      if (Number(lNum[0]) >= top) hitTopOfRange = true;
    }
  }

  if (logged <= minRir - 1.5 || (minRir >= 2 && logged === 0)) {
    return {
      tone: 'caution',
      message: 'RPE ~1.5+ above target — drop load 2.5–5% next set to keep bar speed crisp.',
    };
  }
  if (logged >= maxRir + 2 || (hitTopOfRange && logged >= minRir)) {
    const ruleLabel = params.progressionRule === 'linear' ? '+2.5–5%' : '+2.5–5% load next session';
    return {
      tone: 'positive',
      message: hitTopOfRange
        ? `Hit top of rep range at target RIR → ${ruleLabel}.`
        : `Plenty in reserve (RIR ${logged}) → add 1–2 reps or small load jump.`,
    };
  }
  return {
    tone: 'neutral',
    message: `On target (RIR ${logged}). Hold load and aim for +1 clean rep next session.`,
  };
}
