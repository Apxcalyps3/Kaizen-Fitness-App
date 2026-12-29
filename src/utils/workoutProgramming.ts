import type {
  Equipment,
  Exercise,
  PlannedExercise,
  TargetMuscle,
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
