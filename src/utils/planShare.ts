import { DEFAULT_MUSCLES_BY_GROUP } from '../data/exercises';
import type {
  Exercise,
  PlannedExercise,
  TrainingStyle,
  WorkoutPlan,
} from '../types/workout';
import { generateId } from './feedback';

export const SHARED_PLAN_TYPE = 'kaizen-plan';
export const SHARED_PLAN_SCHEMA_VERSION = 1;
export const EXERCISE_LIBRARY_TYPE = 'kaizen-exercise-library';

export interface ExportedExerciseSummary {
  id: string;
  name: string;
  muscleGroup: Exercise['muscleGroup'];
  equipment: Exercise['equipment'];
  trainingStyle: Exercise['trainingStyle'];
  difficulty: Exercise['difficulty'];
  primaryMuscles: Exercise['primaryMuscles'];
  secondaryMuscles?: Exercise['secondaryMuscles'];
  isCustom: boolean;
}

export interface ExerciseLibraryExportPayload {
  type: typeof EXERCISE_LIBRARY_TYPE;
  schemaVersion: typeof SHARED_PLAN_SCHEMA_VERSION;
  exportedAt: string;
  totalCount: number;
  customCount: number;
  exercises: ExportedExerciseSummary[];
}

export interface ExportExerciseLibraryResult {
  payload: ExerciseLibraryExportPayload;
  json: string;
  filename: string;
  totalCount: number;
  customCount: number;
}

export function exportExerciseLibraryToJson(
  exercises: Exercise[]
): ExportExerciseLibraryResult {
  const sorted = [...exercises].sort((a, b) => {
    const groupCmp = a.muscleGroup.localeCompare(b.muscleGroup);
    if (groupCmp !== 0) return groupCmp;
    return a.name.localeCompare(b.name);
  });

  const summaries: ExportedExerciseSummary[] = sorted.map((ex) => ({
    id: ex.id,
    name: ex.name,
    muscleGroup: ex.muscleGroup,
    equipment: ex.equipment,
    trainingStyle: ex.trainingStyle,
    difficulty: ex.difficulty,
    primaryMuscles: Array.isArray(ex.primaryMuscles) ? [...ex.primaryMuscles] : [],
    secondaryMuscles: Array.isArray(ex.secondaryMuscles)
      ? [...ex.secondaryMuscles]
      : undefined,
    isCustom: Boolean(ex.isCustom),
  }));

  const customCount = summaries.filter((ex) => ex.isCustom).length;
  const payload: ExerciseLibraryExportPayload = {
    type: EXERCISE_LIBRARY_TYPE,
    schemaVersion: SHARED_PLAN_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    totalCount: summaries.length,
    customCount,
    exercises: summaries,
  };

  return {
    payload,
    json: JSON.stringify(payload, null, 2),
    filename: 'kaizen-exercise-library.json',
    totalCount: summaries.length,
    customCount,
  };
}

export interface SharedPlanPayload {
  type: typeof SHARED_PLAN_TYPE;
  schemaVersion: typeof SHARED_PLAN_SCHEMA_VERSION;
  exportedAt: string;
  plan: WorkoutPlan;
  customExercises: Exercise[];
}

export interface ExportPlanResult {
  payload: SharedPlanPayload;
  json: string;
  filename: string;
  customExercisesCount: number;
}

export type ParsedImportedPlanResult =
  | {
      ok: true;
      plan: WorkoutPlan;
      newCustomExercises: Exercise[];
      reusedCustomExercisesCount: number;
      renamedFrom?: string;
    }
  | {
      ok: false;
      error: string;
    };

export function buildPlanExportFilename(planName: string): string {
  const slug = planName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug ? `kaizen-plan-${slug}.json` : 'kaizen-plan.json';
}

function collectReferencedExerciseIds(plan: WorkoutPlan): Set<string> {
  const ids = new Set<string>();
  const addList = (list?: PlannedExercise[]) => {
    if (!Array.isArray(list)) return;
    for (const pe of list) {
      if (pe && typeof pe.exerciseId === 'string' && pe.exerciseId.trim()) {
        ids.add(pe.exerciseId);
      }
    }
  };
  addList(plan.exercises);
  addList(plan.warmupExercises);
  addList(plan.cooldownExercises);
  return ids;
}

export function exportPlanToJson(
  plan: WorkoutPlan,
  exercises: Exercise[]
): ExportPlanResult {
  const referencedIds = collectReferencedExerciseIds(plan);
  const customExercises: Exercise[] = [];
  const seenIds = new Set<string>();

  for (const ex of exercises) {
    if (ex.isCustom && referencedIds.has(ex.id) && !seenIds.has(ex.id)) {
      seenIds.add(ex.id);
      customExercises.push({
        ...ex,
        steps: ex.steps ? [...ex.steps] : undefined,
        primaryMuscles: ex.primaryMuscles ? [...ex.primaryMuscles] : [],
        secondaryMuscles: ex.secondaryMuscles
          ? [...ex.secondaryMuscles]
          : undefined,
      });
    }
  }

  const payload: SharedPlanPayload = {
    type: SHARED_PLAN_TYPE,
    schemaVersion: SHARED_PLAN_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    plan: {
      ...plan,
      scheduledDays: Array.isArray(plan.scheduledDays)
        ? [...plan.scheduledDays]
        : [],
      exercises: plan.exercises.map((pe) => ({ ...pe })),
      warmupExercises: plan.warmupExercises
        ? plan.warmupExercises.map((pe) => ({ ...pe }))
        : undefined,
      cooldownExercises: plan.cooldownExercises
        ? plan.cooldownExercises.map((pe) => ({ ...pe }))
        : undefined,
    },
    customExercises,
  };

  return {
    payload,
    json: JSON.stringify(payload, null, 2),
    filename: buildPlanExportFilename(plan.name),
    customExercisesCount: customExercises.length,
  };
}

export function buildImportPlanTemplate(): ExportPlanResult {
  const now = new Date().toISOString();
  const sampleCustomExercise: Exercise = {
    id: 'ex-template-custom-raise',
    name: 'Example Cable Lateral Raise',
    muscleGroup: 'Shoulders',
    equipment: 'Cable',
    trainingStyle: 'Strength',
    difficulty: 'Beginner',
    formTip: 'Lead with your elbow and pause briefly at shoulder height.',
    primaryMuscles: ['side_delts'],
    isCustom: true,
  };

  const samplePlan: WorkoutPlan = {
    id: 'plan-template-sample',
    name: 'Sample Push Template',
    description: 'Editable Kaizen plan template — customize exercises, sets, reps, and rest.',
    scheduledDays: ['Mon', 'Thu'],
    exercises: [
      {
        id: 'pe-template-1',
        exerciseId: 'ex-bench-press',
        sets: 3,
        reps: '8-10',
        restSeconds: 90,
      },
      {
        id: 'pe-template-2',
        exerciseId: sampleCustomExercise.id,
        sets: 3,
        reps: '12-15',
        restSeconds: 60,
      },
    ],
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  const payload: SharedPlanPayload = {
    type: SHARED_PLAN_TYPE,
    schemaVersion: SHARED_PLAN_SCHEMA_VERSION,
    exportedAt: now,
    plan: samplePlan,
    customExercises: [sampleCustomExercise],
  };

  return {
    payload,
    json: JSON.stringify(payload, null, 2),
    filename: 'kaizen-plan-template.json',
    customExercisesCount: 1,
  };
}

function normalizeName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function inferStyle(ex: Pick<Exercise, 'muscleGroup' | 'equipment'>): TrainingStyle {
  if (ex.muscleGroup === 'Cardio') return 'Cardio';
  if (ex.equipment === 'Bodyweight') return 'Calisthenics';
  return 'Strength';
}

function sanitizePlannedExerciseList(
  rawList: unknown,
  idMap: Map<string, string>,
  label: string
): { ok: true; items: PlannedExercise[] } | { ok: false; error: string } {
  if (!Array.isArray(rawList)) {
    return { ok: false, error: `${label} must be a list of exercises.` };
  }
  const items: PlannedExercise[] = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const raw = rawList[i] as Partial<PlannedExercise> | null;
    if (!raw || typeof raw !== 'object') {
      return {
        ok: false,
        error: `${label} entry #${i + 1} is invalid.`,
      };
    }
    const rawExId = typeof raw.exerciseId === 'string' ? raw.exerciseId.trim() : '';
    if (!rawExId) {
      return {
        ok: false,
        error: `${label} entry #${i + 1} is missing an exercise reference.`,
      };
    }
    const sets = Number(raw.sets);
    if (!Number.isInteger(sets) || sets < 1 || sets > 99) {
      return {
        ok: false,
        error: `${label} entry #${i + 1} has invalid sets (must be 1–99).`,
      };
    }
    const reps = typeof raw.reps === 'string' ? raw.reps.trim() : '';
    if (!reps) {
      return {
        ok: false,
        error: `${label} entry #${i + 1} is missing reps.`,
      };
    }
    const rawRest = raw.restSeconds === undefined ? 60 : Number(raw.restSeconds);
    if (!Number.isFinite(rawRest) || rawRest < 0 || rawRest > 3600) {
      return {
        ok: false,
        error: `${label} entry #${i + 1} has an invalid rest timer.`,
      };
    }
    const mappedExerciseId = idMap.get(rawExId) ?? rawExId;
    items.push({
      ...raw,
      id: generateId('pe'),
      exerciseId: mappedExerciseId,
      sets,
      reps,
      restSeconds: Math.round(rawRest),
    } as PlannedExercise);
  }
  return { ok: true, items };
}

function resolveUniquePlanName(
  desiredName: string,
  existingPlans: WorkoutPlan[]
): { name: string; renamedFrom?: string } {
  const existingNames = new Set(existingPlans.map((p) => normalizeName(p.name)));
  const trimmed = desiredName.trim();
  if (!existingNames.has(normalizeName(trimmed))) {
    return { name: trimmed };
  }
  const baseCandidate = `${trimmed} (Imported)`;
  if (!existingNames.has(normalizeName(baseCandidate))) {
    return { name: baseCandidate, renamedFrom: trimmed };
  }
  let counter = 2;
  while (existingNames.has(normalizeName(`${trimmed} (Imported ${counter})`))) {
    counter += 1;
  }
  return { name: `${trimmed} (Imported ${counter})`, renamedFrom: trimmed };
}

export function parseImportedPlanJson(
  rawJson: string,
  existingExercises: Exercise[],
  existingPlans: WorkoutPlan[] = []
): ParsedImportedPlanResult {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste plan JSON or upload a .json file.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON syntax. Please check the file or pasted text.',
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Unsupported plan format.' };
  }

  const envelope = parsed as Partial<SharedPlanPayload>;
  if (envelope.type !== SHARED_PLAN_TYPE) {
    return {
      ok: false,
      error: 'This file is not a Kaizen shared workout plan (expected type "kaizen-plan").',
    };
  }

  if (envelope.schemaVersion !== SHARED_PLAN_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported plan schema version (${String(envelope.schemaVersion ?? 'missing')}).`,
    };
  }

  const rawPlan = envelope.plan as Partial<WorkoutPlan> | undefined;
  if (!rawPlan || typeof rawPlan !== 'object') {
    return { ok: false, error: 'Plan data is missing from the file.' };
  }

  const rawPlanName = typeof rawPlan.name === 'string' ? rawPlan.name.trim() : '';
  if (!rawPlanName) {
    return { ok: false, error: 'Plan name is missing or empty.' };
  }

  if (!Array.isArray(rawPlan.exercises) || rawPlan.exercises.length === 0) {
    return {
      ok: false,
      error: 'Plan must contain at least one exercise.',
    };
  }

  // Deduplicate bundled custom exercises against existingExercises
  const existingById = new Map(existingExercises.map((ex) => [ex.id, ex]));
  const existingByName = new Map(
    existingExercises.map((ex) => [normalizeName(ex.name), ex])
  );
  const idMap = new Map<string, string>();
  const newCustomExercises: Exercise[] = [];
  let reusedCustomExercisesCount = 0;

  if (Array.isArray(envelope.customExercises)) {
    for (const rawEx of envelope.customExercises) {
      if (!rawEx || typeof rawEx !== 'object') continue;
      const oldId = typeof rawEx.id === 'string' ? rawEx.id.trim() : '';
      const exName = typeof rawEx.name === 'string' ? rawEx.name.trim() : '';
      if (!oldId || !exName) continue;

      const byId = existingById.get(oldId);
      if (byId && normalizeName(byId.name) === normalizeName(exName)) {
        idMap.set(oldId, byId.id);
        reusedCustomExercisesCount += 1;
        continue;
      }

      const byName = existingByName.get(normalizeName(exName));
      if (byName) {
        idMap.set(oldId, byName.id);
        reusedCustomExercisesCount += 1;
        continue;
      }

      const newId = existingById.has(oldId) ? generateId('ex-custom') : oldId;
      const muscleGroup = rawEx.muscleGroup ?? 'Chest';
      const fallbackPrimary = DEFAULT_MUSCLES_BY_GROUP[muscleGroup] ?? ['chest'];
      const cleanedExercise: Exercise = {
        ...rawEx,
        id: newId,
        name: exName,
        muscleGroup,
        equipment: rawEx.equipment ?? 'Bodyweight',
        trainingStyle:
          rawEx.trainingStyle ??
          inferStyle({
            muscleGroup,
            equipment: rawEx.equipment ?? 'Bodyweight',
          }),
        difficulty: rawEx.difficulty ?? 'Intermediate',
        formTip: typeof rawEx.formTip === 'string' ? rawEx.formTip : '',
        primaryMuscles:
          Array.isArray(rawEx.primaryMuscles) && rawEx.primaryMuscles.length > 0
            ? [...rawEx.primaryMuscles]
            : [...fallbackPrimary],
        secondaryMuscles: Array.isArray(rawEx.secondaryMuscles)
          ? [...rawEx.secondaryMuscles]
          : undefined,
        steps: Array.isArray(rawEx.steps) ? [...rawEx.steps] : undefined,
        isCustom: true,
      };

      idMap.set(oldId, newId);
      existingById.set(newId, cleanedExercise);
      existingByName.set(normalizeName(exName), cleanedExercise);
      newCustomExercises.push(cleanedExercise);
    }
  }

  const mainResult = sanitizePlannedExerciseList(
    rawPlan.exercises,
    idMap,
    'Exercises'
  );
  if (!mainResult.ok) return mainResult;

  let warmupExercises: PlannedExercise[] | undefined;
  if (rawPlan.warmupExercises !== undefined) {
    const warmupResult = sanitizePlannedExerciseList(
      rawPlan.warmupExercises,
      idMap,
      'Warm-up'
    );
    if (!warmupResult.ok) return warmupResult;
    warmupExercises = warmupResult.items.length > 0 ? warmupResult.items : undefined;
  }

  let cooldownExercises: PlannedExercise[] | undefined;
  if (rawPlan.cooldownExercises !== undefined) {
    const cooldownResult = sanitizePlannedExerciseList(
      rawPlan.cooldownExercises,
      idMap,
      'Cool-down'
    );
    if (!cooldownResult.ok) return cooldownResult;
    cooldownExercises =
      cooldownResult.items.length > 0 ? cooldownResult.items : undefined;
  }

  const { name, renamedFrom } = resolveUniquePlanName(rawPlanName, existingPlans);
  const now = new Date().toISOString();
  const scheduledDays = Array.isArray(rawPlan.scheduledDays)
    ? rawPlan.scheduledDays.filter(
        (d): d is WorkoutPlan['scheduledDays'][number] => typeof d === 'string'
      )
    : [];

  const plan: WorkoutPlan = {
    ...rawPlan,
    id: generateId('plan'),
    name,
    description:
      typeof rawPlan.description === 'string' ? rawPlan.description : undefined,
    scheduledDays,
    exercises: mainResult.items,
    warmupExercises,
    cooldownExercises,
    isActive: rawPlan.isActive ?? true,
    createdAt: now,
    updatedAt: now,
  };

  return {
    ok: true,
    plan,
    newCustomExercises,
    reusedCustomExercisesCount,
    renamedFrom,
  };
}
