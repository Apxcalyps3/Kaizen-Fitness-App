import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_BODY_PROFILE,
  DEFAULT_MUSCLES_BY_GROUP,
  DEFAULT_SETTINGS,
  STARTER_EXERCISES,
  STARTER_MEALS,
  STARTER_PLANS,
} from '../data/exercises';
import { CURATED_PROGRAMS } from '../data/programs';
import type {
  AppSettings,
  BodyProfile,
  CalorieLogEntry,
  Difficulty,
  Equipment,
  Exercise,
  FitnessState,
  MuscleGroup,
  PlannedExercise,
  ProgramEnrollment,
  SavedMeal,
  StepEntry,
  StepSource,
  TargetMuscle,
  TrainingStyle,
  WeightEntry,
  WorkoutLog,
  WorkoutPlan,
  WorkoutProgram,
} from '../types/workout';
import { generateId } from '../utils/feedback';

export const STORAGE_KEY = 'kaizen_fitness_v1';

const STARTER_BY_ID = new Map(STARTER_EXERCISES.map((ex) => [ex.id, ex]));

const REPLACED_STARTER_IDS = new Set<string>([
  'ex-towel-pull-ups',
  'ex-sliding-hamstring-curl',
  'ex-isometric-towel-curl',
  'ex-dead-hang',
  'ex-pinch-grip-hold',
  'ex-ankle-weight-donkey-kicks',
  'ex-suspension-pike',
  'ex-parallette-deficit-push-ups',
  'ex-wall-angels',
  'ex-wall-balls',
  'ex-swiss-ball-stir-the-pot',
  'ex-sled-push',
  'ex-band-shoulder-dislocates',
  // Retired no-GIF starter IDs (100% GIF coverage)
  'ex-box-jumps',
  'ex-broad-jumps',
  'ex-tuck-jumps',
  'ex-hollow-body-hold',
  'ex-superman-hold',
  'ex-single-leg-hops',
  'ex-landmine-press',
  'ex-rowing-machine',
  'ex-shrimp-squat',
  'ex-dragon-flag',
  'ex-pike-push-ups',
]);

function inferTrainingStyle(ex: Pick<Exercise, 'muscleGroup' | 'equipment'>): TrainingStyle {
  if (ex.muscleGroup === 'Cardio') return 'Cardio';
  if (ex.equipment === 'Bodyweight') return 'Calisthenics';
  return 'Strength';
}

export function hydrateExercises(exercises: Exercise[]): Exercise[] {
  const existingIds = new Set<string>();
  const hydrated = exercises
    .filter((ex) => ex.isCustom || !REPLACED_STARTER_IDS.has(ex.id))
    .map((ex) => {
    existingIds.add(ex.id);
    const starter = STARTER_BY_ID.get(ex.id);
    if (starter && !ex.isCustom) {
      return {
        ...starter,
        ...ex,
        name: starter.name,
        formTip: starter.formTip,
        equipment: starter.equipment,
        trainingStyle: starter.trainingStyle,
        difficulty: ex.difficulty || starter.difficulty,
        baseMovement: ex.baseMovement || starter.baseMovement,
        steps:
          Array.isArray(ex.steps) && ex.steps.length > 0
            ? ex.steps
            : starter.steps
              ? [...starter.steps]
              : undefined,
        commonMistake: ex.commonMistake || starter.commonMistake,
        primaryMuscles:
          Array.isArray(ex.primaryMuscles) && ex.primaryMuscles.length > 0
            ? ex.primaryMuscles
            : [...starter.primaryMuscles],
        secondaryMuscles:
          Array.isArray(ex.secondaryMuscles)
            ? ex.secondaryMuscles
            : starter.secondaryMuscles
              ? [...starter.secondaryMuscles]
              : undefined,
        formGifUrl: starter.formGifUrl,
      };
    }

    const fallbackPrimary =
      DEFAULT_MUSCLES_BY_GROUP[ex.muscleGroup] ?? ['chest'];
    return {
      ...ex,
      trainingStyle: ex.trainingStyle || inferTrainingStyle(ex),
      difficulty: ex.difficulty || 'Intermediate',
      primaryMuscles:
        Array.isArray(ex.primaryMuscles) && ex.primaryMuscles.length > 0
          ? ex.primaryMuscles
          : [...fallbackPrimary],
      secondaryMuscles: Array.isArray(ex.secondaryMuscles)
        ? ex.secondaryMuscles
        : undefined,
    };
  });

  // Append newly added starter exercises without disturbing existing user data
  for (const starter of STARTER_EXERCISES) {
    if (!existingIds.has(starter.id)) {
      hydrated.push({
        ...starter,
        steps: starter.steps ? [...starter.steps] : undefined,
        primaryMuscles: [...starter.primaryMuscles],
        secondaryMuscles: starter.secondaryMuscles
          ? [...starter.secondaryMuscles]
          : undefined,
      });
    }
  }

  return hydrated;
}

function hydrateState(candidate: Partial<FitnessState> & Pick<FitnessState, 'exercises' | 'plans' | 'logs' | 'settings'>): FitnessState {
  const weightEntries = Array.isArray(candidate.weightEntries)
    ? [...candidate.weightEntries].sort((a, b) => b.date.localeCompare(a.date))
    : [];
  const savedMeals = Array.isArray(candidate.savedMeals)
    ? candidate.savedMeals
    : STARTER_MEALS.map((m) => ({ ...m }));
  const calorieLogs = Array.isArray(candidate.calorieLogs)
    ? candidate.calorieLogs
    : [];
  const bodyProfile: BodyProfile = {
    ...DEFAULT_BODY_PROFILE,
    ...(candidate.bodyProfile && typeof candidate.bodyProfile === 'object'
      ? candidate.bodyProfile
      : {}),
  };
  const stepEntries: StepEntry[] = Array.isArray(candidate.stepEntries)
    ? candidate.stepEntries
        .filter(
          (e): e is StepEntry =>
            Boolean(e) &&
            typeof e.date === 'string' &&
            typeof e.steps === 'number' &&
            !Number.isNaN(e.steps)
        )
        .map((e): StepEntry => ({
          date: e.date,
          steps: Math.max(0, Math.round(e.steps)),
          source: e.source === 'health_connect' ? 'health_connect' : 'manual',
          updatedAt:
            typeof e.updatedAt === 'string'
              ? e.updatedAt
              : new Date().toISOString(),
        }))
        .sort((a, b) => b.date.localeCompare(a.date))
    : [];

  const favoriteExerciseIds = Array.isArray(candidate.favoriteExerciseIds)
    ? candidate.favoriteExerciseIds.filter((id): id is string => typeof id === 'string')
    : [];

  const customPrograms: WorkoutProgram[] = Array.isArray(candidate.customPrograms)
    ? candidate.customPrograms.filter(
        (p): p is WorkoutProgram =>
          Boolean(p) &&
          typeof p === 'object' &&
          typeof p.id === 'string' &&
          typeof p.name === 'string' &&
          Array.isArray(p.templates) &&
          Array.isArray(p.schedule)
      )
    : [];

  const rawActive = candidate.activeProgram;
  const activeProgram: ProgramEnrollment | null =
    rawActive &&
    typeof rawActive === 'object' &&
    typeof rawActive.programId === 'string' &&
    typeof rawActive.startedAt === 'string' &&
    rawActive.completedDays &&
    typeof rawActive.completedDays === 'object'
      ? {
          programId: rawActive.programId,
          startedAt: rawActive.startedAt,
          completedDays: { ...rawActive.completedDays },
        }
      : null;

  const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
  const rawSettings = candidate.settings;
  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...rawSettings,
    voiceEnabled:
      typeof rawSettings.voiceEnabled === 'boolean'
        ? rawSettings.voiceEnabled
        : DEFAULT_SETTINGS.voiceEnabled,
    workoutRemindersEnabled:
      typeof rawSettings.workoutRemindersEnabled === 'boolean'
        ? rawSettings.workoutRemindersEnabled
        : DEFAULT_SETTINGS.workoutRemindersEnabled,
    workoutReminderTime:
      typeof rawSettings.workoutReminderTime === 'string' &&
      hhmmRegex.test(rawSettings.workoutReminderTime)
        ? rawSettings.workoutReminderTime
        : DEFAULT_SETTINGS.workoutReminderTime,
    restTimerNotificationEnabled:
      typeof rawSettings.restTimerNotificationEnabled === 'boolean'
        ? rawSettings.restTimerNotificationEnabled
        : DEFAULT_SETTINGS.restTimerNotificationEnabled,
    dailyCheckInEnabled:
      typeof rawSettings.dailyCheckInEnabled === 'boolean'
        ? rawSettings.dailyCheckInEnabled
        : DEFAULT_SETTINGS.dailyCheckInEnabled,
    dailyCheckInTime:
      typeof rawSettings.dailyCheckInTime === 'string' &&
      hhmmRegex.test(rawSettings.dailyCheckInTime)
        ? rawSettings.dailyCheckInTime
        : DEFAULT_SETTINGS.dailyCheckInTime,
    healthConnectAutoSync:
      typeof rawSettings.healthConnectAutoSync === 'boolean'
        ? rawSettings.healthConnectAutoSync
        : DEFAULT_SETTINGS.healthConnectAutoSync,
    syncSteps:
      typeof rawSettings.syncSteps === 'boolean'
        ? rawSettings.syncSteps
        : DEFAULT_SETTINGS.syncSteps,
    syncWorkouts:
      typeof rawSettings.syncWorkouts === 'boolean'
        ? rawSettings.syncWorkouts
        : DEFAULT_SETTINGS.syncWorkouts,
    syncWeight:
      typeof rawSettings.syncWeight === 'boolean'
        ? rawSettings.syncWeight
        : DEFAULT_SETTINGS.syncWeight,
    syncNutrition:
      typeof rawSettings.syncNutrition === 'boolean'
        ? rawSettings.syncNutrition
        : DEFAULT_SETTINGS.syncNutrition,
  };

  return {
    exercises: hydrateExercises(candidate.exercises),
    plans: candidate.plans,
    logs: candidate.logs,
    settings,
    bodyProfile,
    weightEntries,
    savedMeals,
    calorieLogs,
    stepEntries,
    favoriteExerciseIds,
    activeProgram,
    customPrograms,
  };
}

function createInitialState(): FitnessState {
  return {
    exercises: STARTER_EXERCISES.map((ex) => ({
      ...ex,
      steps: ex.steps ? [...ex.steps] : undefined,
      primaryMuscles: [...ex.primaryMuscles],
      secondaryMuscles: ex.secondaryMuscles ? [...ex.secondaryMuscles] : undefined,
    })),
    plans: STARTER_PLANS.map((plan) => ({
      ...plan,
      scheduledDays: [...plan.scheduledDays],
      exercises: plan.exercises.map((pe) => ({ ...pe })),
    })),
    logs: [],
    settings: { ...DEFAULT_SETTINGS },
    bodyProfile: { ...DEFAULT_BODY_PROFILE },
    weightEntries: [],
    savedMeals: STARTER_MEALS.map((m) => ({ ...m })),
    calorieLogs: [],
    stepEntries: [],
    favoriteExerciseIds: [],
    activeProgram: null,
    customPrograms: [],
  };
}

function isValidLegacyOrCurrentState(
  value: unknown
): value is Partial<FitnessState> &
  Pick<FitnessState, 'exercises' | 'plans' | 'logs' | 'settings'> {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  if (!Array.isArray(v.exercises) || !Array.isArray(v.plans) || !Array.isArray(v.logs)) {
    return false;
  }
  if (!v.settings || typeof v.settings !== 'object') return false;
  const s = v.settings as Record<string, unknown>;
  if (s.weightUnit !== 'kg' && s.weightUnit !== 'lbs') return false;
  if (typeof s.defaultRestSeconds !== 'number' || Number.isNaN(s.defaultRestSeconds)) {
    return false;
  }
  return true;
}

function loadState(): FitnessState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed: unknown = JSON.parse(raw);
    if (isValidLegacyOrCurrentState(parsed)) {
      return hydrateState(parsed);
    }
  } catch {
    // Corrupted storage falls back cleanly to defaults.
  }
  return createInitialState();
}

export interface CreatePlanInput {
  name: string;
  description?: string;
  scheduledDays: string[];
  exercises: PlannedExercise[];
}

export interface AddCustomExerciseInput {
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  trainingStyle?: TrainingStyle;
  difficulty?: Difficulty;
  baseMovement?: string;
  formTip: string;
  steps?: string[];
  commonMistake?: string;
  primaryMuscles?: TargetMuscle[];
  secondaryMuscles?: TargetMuscle[];
  formGifUrl?: string;
}

export interface FitnessContextValue {
  exercises: Exercise[];
  plans: WorkoutPlan[];
  logs: WorkoutLog[];
  settings: AppSettings;
  bodyProfile: BodyProfile;
  weightEntries: WeightEntry[];
  savedMeals: SavedMeal[];
  calorieLogs: CalorieLogEntry[];
  stepEntries: StepEntry[];
  favoriteExerciseIds: string[];
  programs: WorkoutProgram[];
  customPrograms: WorkoutProgram[];
  activeProgram: ProgramEnrollment | null;
  getExerciseById: (id: string) => Exercise | undefined;
  getProgramById: (id: string) => WorkoutProgram | undefined;
  createPlan: (input: CreatePlanInput) => WorkoutPlan;
  saveGeneratedPlans: (inputs: CreatePlanInput[]) => WorkoutPlan[];
  updatePlan: (id: string, input: CreatePlanInput) => void;
  deletePlan: (id: string) => void;
  duplicatePlan: (id: string) => WorkoutPlan | undefined;
  addExerciseToPlan: (planId: string, exerciseId: string) => void;
  startProgram: (programId: string) => void;
  completeProgramDay: (dayNumber: number, logId?: string) => void;
  leaveProgram: () => void;
  saveCustomProgram: (program: WorkoutProgram, autoStart?: boolean) => WorkoutProgram;
  deleteCustomProgram: (programId: string) => void;
  addCustomExercise: (input: AddCustomExerciseInput) => Exercise;
  updateCustomExercise: (id: string, input: AddCustomExerciseInput) => void;
  deleteCustomExercise: (id: string) => void;
  toggleFavoriteExercise: (exerciseId: string) => void;
  saveWorkoutLog: (log: Omit<WorkoutLog, 'id'>) => WorkoutLog;
  deleteWorkoutLog: (id: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  updateBodyProfile: (partial: Partial<BodyProfile>) => void;
  addWeightEntry: (input: { date: string; weightKg: number; note?: string }) => WeightEntry;
  deleteWeightEntry: (id: string) => void;
  addSavedMeal: (input: Omit<SavedMeal, 'id'>) => SavedMeal;
  updateSavedMeal: (id: string, input: Omit<SavedMeal, 'id'>) => void;
  deleteSavedMeal: (id: string) => void;
  addCalorieLog: (input: Omit<CalorieLogEntry, 'id' | 'loggedAt'>) => CalorieLogEntry;
  deleteCalorieLog: (id: string) => void;
  setStepsForDate: (date: string, steps: number, source?: StepSource) => void;
  incrementStepsForDate: (date: string, delta: number) => void;
  updateDailyStepTarget: (target: number) => void;
  syncHealthConnectSteps: (days: { date: string; steps: number }[]) => void;
  syncHealthConnectWeight: (entries: { date: string; weightKg: number }[]) => number;
  syncHealthConnectNutrition: (
    days: {
      date: string;
      calories: number;
      protein: number;
      carbs?: number;
      fat?: number;
    }[]
  ) => number;
  exportData: () => string;
  importData: (jsonString: string) => { ok: boolean; error?: string };
  resetData: () => void;
}

const FitnessContext = createContext<FitnessContextValue | null>(null);

export const FitnessProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<FitnessState>(() => loadState());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors gracefully.
    }
  }, [state]);

  const getExerciseById = useCallback(
    (id: string) => state.exercises.find((e) => e.id === id),
    [state.exercises]
  );

  const createPlan = useCallback((input: CreatePlanInput): WorkoutPlan => {
    const now = new Date().toISOString();
    const newPlan: WorkoutPlan = {
      id: generateId('plan'),
      name: input.name.trim(),
      description: input.description?.trim() || undefined,
      scheduledDays: [...input.scheduledDays],
      exercises: input.exercises.map((pe) => ({
        ...pe,
        id: pe.id || generateId('pe'),
        sets: Math.max(1, Math.min(20, Math.round(pe.sets) || 1)),
        reps: pe.reps.trim() || '10',
        restSeconds: Math.max(0, Math.round(pe.restSeconds) || 0),
        setStyle: pe.setStyle && pe.setStyle !== 'standard' ? pe.setStyle : undefined,
        workSeconds:
          pe.setStyle === 'timed'
            ? Math.max(5, Math.min(600, Math.round(pe.workSeconds ?? 40)))
            : undefined,
      })),
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({
      ...prev,
      plans: [newPlan, ...prev.plans],
    }));
    return newPlan;
  }, []);

  const updatePlan = useCallback((id: string, input: CreatePlanInput) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((plan) =>
        plan.id === id
          ? {
              ...plan,
              name: input.name.trim(),
              description: input.description?.trim() || undefined,
              scheduledDays: [...input.scheduledDays],
              exercises: input.exercises.map((pe) => ({
                ...pe,
                id: pe.id || generateId('pe'),
                sets: Math.max(1, Math.min(20, Math.round(pe.sets) || 1)),
                reps: pe.reps.trim() || '10',
                restSeconds: Math.max(0, Math.round(pe.restSeconds) || 0),
                setStyle:
                  pe.setStyle && pe.setStyle !== 'standard'
                    ? pe.setStyle
                    : undefined,
                workSeconds:
                  pe.setStyle === 'timed'
                    ? Math.max(5, Math.min(600, Math.round(pe.workSeconds ?? 40)))
                    : undefined,
              })),
              updatedAt: now,
            }
          : plan
      ),
    }));
  }, []);

  const deletePlan = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      plans: prev.plans.filter((plan) => plan.id !== id),
    }));
  }, []);

  const duplicatePlan = useCallback(
    (id: string): WorkoutPlan | undefined => {
      const source = state.plans.find((p) => p.id === id);
      if (!source) return undefined;
      const now = new Date().toISOString();
      const groupIdMap = new Map<string, string>();
      const copy: WorkoutPlan = {
        ...source,
        id: generateId('plan'),
        name: `${source.name} (Copy)`,
        scheduledDays: [...source.scheduledDays],
        exercises: source.exercises.map((pe) => {
          let nextGroupId = pe.groupId;
          if (pe.groupId) {
            if (!groupIdMap.has(pe.groupId)) {
              groupIdMap.set(pe.groupId, generateId('grp'));
            }
            nextGroupId = groupIdMap.get(pe.groupId);
          }
          return {
            ...pe,
            id: generateId('pe'),
            groupId: nextGroupId,
          };
        }),
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        plans: [copy, ...prev.plans],
      }));
      return copy;
    },
    [state.plans]
  );

  const addCustomExercise = useCallback((input: AddCustomExerciseInput): Exercise => {
    const primaryMuscles =
      input.primaryMuscles && input.primaryMuscles.length > 0
        ? [...input.primaryMuscles]
        : [...(DEFAULT_MUSCLES_BY_GROUP[input.muscleGroup] ?? ['chest'])];
    const secondaryMuscles = input.secondaryMuscles
      ? input.secondaryMuscles.filter((m) => !primaryMuscles.includes(m))
      : undefined;
    const trimmedGif = input.formGifUrl?.trim();
    const cleanSteps = input.steps
      ?.map((s) => s.trim())
      .filter((s) => s.length > 0);
    const cleanMistake = input.commonMistake?.trim();

    const newExercise: Exercise = {
      id: generateId('ex-custom'),
      name: input.name.trim(),
      muscleGroup: input.muscleGroup,
      equipment: input.equipment,
      trainingStyle: input.trainingStyle || inferTrainingStyle(input),
      difficulty: input.difficulty || 'Intermediate',
      baseMovement: input.baseMovement?.trim() || undefined,
      formTip:
        input.formTip.trim() || 'Focus on controlled tempo and full range of motion.',
      steps: cleanSteps && cleanSteps.length > 0 ? cleanSteps : undefined,
      commonMistake: cleanMistake || undefined,
      primaryMuscles,
      secondaryMuscles:
        secondaryMuscles && secondaryMuscles.length > 0
          ? secondaryMuscles
          : undefined,
      formGifUrl: trimmedGif || undefined,
      isCustom: true,
    };
    setState((prev) => ({
      ...prev,
      exercises: [newExercise, ...prev.exercises],
    }));
    return newExercise;
  }, []);

  const updateCustomExercise = useCallback(
    (id: string, input: AddCustomExerciseInput) => {
      const primaryMuscles =
        input.primaryMuscles && input.primaryMuscles.length > 0
          ? [...input.primaryMuscles]
          : [...(DEFAULT_MUSCLES_BY_GROUP[input.muscleGroup] ?? ['chest'])];
      const secondaryMuscles = input.secondaryMuscles
        ? input.secondaryMuscles.filter((m) => !primaryMuscles.includes(m))
        : undefined;
      const trimmedGif = input.formGifUrl?.trim();
      const cleanSteps = input.steps
        ?.map((s) => s.trim())
        .filter((s) => s.length > 0);
      const cleanMistake = input.commonMistake?.trim();

      setState((prev) => ({
        ...prev,
        exercises: prev.exercises.map((ex) =>
          ex.id === id && ex.isCustom
            ? {
                ...ex,
                name: input.name.trim(),
                muscleGroup: input.muscleGroup,
                equipment: input.equipment,
                trainingStyle: input.trainingStyle || inferTrainingStyle(input),
                difficulty: input.difficulty || 'Intermediate',
                baseMovement: input.baseMovement?.trim() || undefined,
                formTip:
                  input.formTip.trim() ||
                  'Focus on controlled tempo and full range of motion.',
                steps: cleanSteps && cleanSteps.length > 0 ? cleanSteps : undefined,
                commonMistake: cleanMistake || undefined,
                primaryMuscles,
                secondaryMuscles:
                  secondaryMuscles && secondaryMuscles.length > 0
                    ? secondaryMuscles
                    : undefined,
                formGifUrl: trimmedGif || undefined,
                isCustom: true,
              }
            : ex
        ),
      }));
    },
    []
  );

  const deleteCustomExercise = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((ex) => !(ex.id === id && ex.isCustom)),
      favoriteExerciseIds: prev.favoriteExerciseIds.filter((favId) => favId !== id),
      plans: prev.plans.map((plan) => ({
        ...plan,
        exercises: plan.exercises.filter((pe) => pe.exerciseId !== id),
      })),
    }));
  }, []);

  const toggleFavoriteExercise = useCallback((exerciseId: string) => {
    setState((prev) => {
      const exists = prev.favoriteExerciseIds.includes(exerciseId);
      const favoriteExerciseIds = exists
        ? prev.favoriteExerciseIds.filter((id) => id !== exerciseId)
        : [exerciseId, ...prev.favoriteExerciseIds];
      return { ...prev, favoriteExerciseIds };
    });
  }, []);

  const addExerciseToPlan = useCallback((planId: string, exerciseId: string) => {
    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((plan) =>
        plan.id === planId
          ? {
              ...plan,
              exercises: [
                ...plan.exercises,
                {
                  id: generateId('pe'),
                  exerciseId,
                  sets: 3,
                  reps: '10',
                  restSeconds: prev.settings.defaultRestSeconds,
                },
              ],
              updatedAt: new Date().toISOString(),
            }
          : plan
      ),
    }));
  }, []);

  const saveWorkoutLog = useCallback((log: Omit<WorkoutLog, 'id'>): WorkoutLog => {
    const saved: WorkoutLog = {
      ...log,
      id: generateId('log'),
    };
    setState((prev) => ({
      ...prev,
      logs: [saved, ...prev.logs],
    }));
    return saved;
  }, []);

  const deleteWorkoutLog = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      logs: prev.logs.filter((log) => log.id !== id),
    }));
  }, []);

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...partial,
      },
    }));
  }, []);

  const updateBodyProfile = useCallback((partial: Partial<BodyProfile>) => {
    setState((prev) => ({
      ...prev,
      bodyProfile: {
        ...prev.bodyProfile,
        ...partial,
      },
    }));
  }, []);

  const addWeightEntry = useCallback(
    (input: { date: string; weightKg: number; note?: string }): WeightEntry => {
      const entry: WeightEntry = {
        id: generateId('wt'),
        date: input.date,
        weightKg: Math.round(Math.max(20, input.weightKg) * 100) / 100,
        note: input.note?.trim() || undefined,
      };
      setState((prev) => {
        const filtered = prev.weightEntries.filter((w) => w.date !== entry.date);
        const next = [entry, ...filtered].sort((a, b) => b.date.localeCompare(a.date));
        return { ...prev, weightEntries: next };
      });
      return entry;
    },
    []
  );

  const deleteWeightEntry = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      weightEntries: prev.weightEntries.filter((w) => w.id !== id),
    }));
  }, []);

  const addSavedMeal = useCallback((input: Omit<SavedMeal, 'id'>): SavedMeal => {
    const meal: SavedMeal = {
      id: generateId('meal'),
      name: input.name.trim(),
      calories: Math.max(0, Math.round(input.calories)),
      protein: Math.max(0, Math.round(input.protein * 10) / 10),
      carbs:
        input.carbs !== undefined
          ? Math.max(0, Math.round(input.carbs * 10) / 10)
          : undefined,
      fat:
        input.fat !== undefined
          ? Math.max(0, Math.round(input.fat * 10) / 10)
          : undefined,
    };
    setState((prev) => ({
      ...prev,
      savedMeals: [meal, ...prev.savedMeals],
    }));
    return meal;
  }, []);

  const updateSavedMeal = useCallback((id: string, input: Omit<SavedMeal, 'id'>) => {
    setState((prev) => ({
      ...prev,
      savedMeals: prev.savedMeals.map((m) =>
        m.id === id
          ? {
              ...m,
              name: input.name.trim(),
              calories: Math.max(0, Math.round(input.calories)),
              protein: Math.max(0, Math.round(input.protein * 10) / 10),
              carbs:
                input.carbs !== undefined
                  ? Math.max(0, Math.round(input.carbs * 10) / 10)
                  : undefined,
              fat:
                input.fat !== undefined
                  ? Math.max(0, Math.round(input.fat * 10) / 10)
                  : undefined,
            }
          : m
      ),
    }));
  }, []);

  const deleteSavedMeal = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      savedMeals: prev.savedMeals.filter((m) => m.id !== id),
    }));
  }, []);

  const addCalorieLog = useCallback(
    (input: Omit<CalorieLogEntry, 'id' | 'loggedAt'>): CalorieLogEntry => {
      const entry: CalorieLogEntry = {
        id: generateId('cal'),
        date: input.date,
        name: input.name.trim(),
        calories: Math.max(0, Math.round(input.calories)),
        protein: Math.max(0, Math.round(input.protein * 10) / 10),
        carbs:
          input.carbs !== undefined
            ? Math.max(0, Math.round(input.carbs * 10) / 10)
            : undefined,
        fat:
          input.fat !== undefined
            ? Math.max(0, Math.round(input.fat * 10) / 10)
            : undefined,
        loggedAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        calorieLogs: [entry, ...prev.calorieLogs],
      }));
      return entry;
    },
    []
  );

  const deleteCalorieLog = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      calorieLogs: prev.calorieLogs.filter((c) => c.id !== id),
    }));
  }, []);

  const setStepsForDate = useCallback(
    (date: string, steps: number, source: StepSource = 'manual') => {
      const safeSteps = Math.max(0, Math.round(Number.isFinite(steps) ? steps : 0));
      const entry: StepEntry = {
        date,
        steps: safeSteps,
        source,
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => {
        const filtered = prev.stepEntries.filter((e) => e.date !== date);
        const next = [entry, ...filtered].sort((a, b) => b.date.localeCompare(a.date));
        return { ...prev, stepEntries: next };
      });
    },
    []
  );

  const incrementStepsForDate = useCallback((date: string, delta: number) => {
    setState((prev) => {
      const existing = prev.stepEntries.find((e) => e.date === date);
      const nextSteps = Math.max(
        0,
        Math.round((existing?.steps ?? 0) + (Number.isFinite(delta) ? delta : 0))
      );
      const entry: StepEntry = {
        date,
        steps: nextSteps,
        source: 'manual',
        updatedAt: new Date().toISOString(),
      };
      const filtered = prev.stepEntries.filter((e) => e.date !== date);
      const next = [entry, ...filtered].sort((a, b) => b.date.localeCompare(a.date));
      return { ...prev, stepEntries: next };
    });
  }, []);

  const updateDailyStepTarget = useCallback((target: number) => {
    const safeTarget = Math.min(
      100000,
      Math.max(500, Math.round(Number.isFinite(target) ? target : 8000))
    );
    setState((prev) => ({
      ...prev,
      bodyProfile: {
        ...prev.bodyProfile,
        dailyStepTarget: safeTarget,
      },
    }));
  }, []);

  const syncHealthConnectSteps = useCallback(
    (days: { date: string; steps: number }[]) => {
      if (!Array.isArray(days) || days.length === 0) return;
      const now = new Date().toISOString();
      setState((prev) => {
        const byDate = new Map(prev.stepEntries.map((e) => [e.date, e]));
        for (const day of days) {
          if (!day || typeof day.date !== 'string') continue;
          const safeSteps = Math.max(
            0,
            Math.round(Number.isFinite(day.steps) ? day.steps : 0)
          );
          const existing = byDate.get(day.date);
          if (safeSteps === 0 && existing?.source === 'manual') {
            continue;
          }
          byDate.set(day.date, {
            date: day.date,
            steps: safeSteps,
            source: 'health_connect',
            updatedAt: now,
          });
        }
        const next = Array.from(byDate.values()).sort((a, b) =>
          b.date.localeCompare(a.date)
        );
        return { ...prev, stepEntries: next };
      });
    },
    []
  );

  const syncHealthConnectWeight = useCallback(
    (entries: { date: string; weightKg: number }[]): number => {
      if (!Array.isArray(entries) || entries.length === 0) return 0;
      let changed = 0;
      setState((prev) => {
        const next = [...prev.weightEntries];
        const manualDates = new Set(
          prev.weightEntries
            .filter((e) => e.source !== 'health_connect')
            .map((e) => e.date)
        );
        const indexById = new Map(next.map((e, i) => [e.id, i]));

        for (const item of entries) {
          if (!item || typeof item.date !== 'string') continue;
          if (!Number.isFinite(item.weightKg) || item.weightKg <= 0) continue;
          // Never overwrite a manual weigh-in on the same date
          if (manualDates.has(item.date)) continue;

          const roundedKg = Math.round(item.weightKg * 10) / 10;
          const id = `hc-weight-${item.date}`;
          const existingIdx = indexById.get(id);
          if (existingIdx !== undefined) {
            if (Math.abs(next[existingIdx].weightKg - roundedKg) >= 0.05) {
              next[existingIdx] = {
                ...next[existingIdx],
                weightKg: roundedKg,
                source: 'health_connect',
              };
              changed += 1;
            }
          } else {
            next.push({
              id,
              date: item.date,
              weightKg: roundedKg,
              note: 'Synced from Health Connect',
              source: 'health_connect',
            });
            indexById.set(id, next.length - 1);
            changed += 1;
          }
        }

        if (changed === 0) return prev;
        next.sort((a, b) => b.date.localeCompare(a.date));
        return { ...prev, weightEntries: next };
      });
      return changed;
    },
    []
  );

  const syncHealthConnectNutrition = useCallback(
    (
      days: {
        date: string;
        calories: number;
        protein: number;
        carbs?: number;
        fat?: number;
      }[]
    ): number => {
      if (!Array.isArray(days) || days.length === 0) return 0;
      let changed = 0;
      const now = new Date().toISOString();
      setState((prev) => {
        const next = [...prev.calorieLogs];
        const indexById = new Map(next.map((e, i) => [e.id, i]));

        for (const day of days) {
          if (!day || typeof day.date !== 'string') continue;
          const safeCals = Math.max(
            0,
            Math.round(Number.isFinite(day.calories) ? day.calories : 0)
          );
          const safeProtein = Math.max(
            0,
            Math.round((Number.isFinite(day.protein) ? day.protein : 0) * 10) / 10
          );
          if (safeCals <= 0 && safeProtein <= 0) continue;

          const safeCarbs =
            day.carbs !== undefined && Number.isFinite(day.carbs)
              ? Math.max(0, Math.round(day.carbs * 10) / 10)
              : undefined;
          const safeFat =
            day.fat !== undefined && Number.isFinite(day.fat)
              ? Math.max(0, Math.round(day.fat * 10) / 10)
              : undefined;

          const id = `hc-nutrition-${day.date}`;
          const existingIdx = indexById.get(id);
          if (existingIdx !== undefined) {
            const cur = next[existingIdx];
            if (
              cur.calories !== safeCals ||
              cur.protein !== safeProtein ||
              cur.carbs !== safeCarbs ||
              cur.fat !== safeFat
            ) {
              next[existingIdx] = {
                ...cur,
                calories: safeCals,
                protein: safeProtein,
                carbs: safeCarbs,
                fat: safeFat,
                loggedAt: now,
                source: 'health_connect',
              };
              changed += 1;
            }
          } else {
            next.push({
              id,
              date: day.date,
              name: 'Health Connect Sync',
              calories: safeCals,
              protein: safeProtein,
              carbs: safeCarbs,
              fat: safeFat,
              loggedAt: now,
              source: 'health_connect',
            });
            indexById.set(id, next.length - 1);
            changed += 1;
          }
        }

        if (changed === 0) return prev;
        return { ...prev, calorieLogs: next };
      });
      return changed;
    },
    []
  );

  const programs = useMemo(
    () => [...state.customPrograms, ...CURATED_PROGRAMS],
    [state.customPrograms]
  );

  const getProgramById = useCallback(
    (id: string) => programs.find((p) => p.id === id),
    [programs]
  );

  const saveGeneratedPlans = useCallback((inputs: CreatePlanInput[]): WorkoutPlan[] => {
    const now = new Date().toISOString();
    const created: WorkoutPlan[] = inputs.map((input) => ({
      id: generateId('plan'),
      name: input.name.trim(),
      description: input.description?.trim() || undefined,
      scheduledDays: [...input.scheduledDays],
      exercises: input.exercises.map((pe) => ({
        ...pe,
        id: pe.id || generateId('pe'),
        sets: Math.max(1, Math.min(20, Math.round(pe.sets) || 1)),
        reps: pe.reps.trim() || '10',
        restSeconds: Math.max(0, Math.round(pe.restSeconds) || 0),
        setStyle: pe.setStyle && pe.setStyle !== 'standard' ? pe.setStyle : undefined,
        workSeconds:
          pe.setStyle === 'timed'
            ? Math.max(5, Math.min(600, Math.round(pe.workSeconds ?? 40)))
            : undefined,
      })),
      createdAt: now,
      updatedAt: now,
    }));
    setState((prev) => ({
      ...prev,
      plans: [...created, ...prev.plans],
    }));
    return created;
  }, []);

  const startProgram = useCallback((programId: string) => {
    setState((prev) => ({
      ...prev,
      activeProgram: {
        programId,
        startedAt: new Date().toISOString(),
        completedDays: {},
      },
    }));
  }, []);

  const completeProgramDay = useCallback((dayNumber: number, logId?: string) => {
    setState((prev) => {
      if (!prev.activeProgram) return prev;
      return {
        ...prev,
        activeProgram: {
          ...prev.activeProgram,
          completedDays: {
            ...prev.activeProgram.completedDays,
            [dayNumber]: {
              completedAt: new Date().toISOString(),
              logId,
            },
          },
        },
      };
    });
  }, []);

  const leaveProgram = useCallback(() => {
    setState((prev) => ({
      ...prev,
      activeProgram: null,
    }));
  }, []);

  const saveCustomProgram = useCallback(
    (program: WorkoutProgram, autoStart = false): WorkoutProgram => {
      const saved: WorkoutProgram = {
        ...program,
        isCustom: true,
        durationDays: 30,
      };
      setState((prev) => ({
        ...prev,
        customPrograms: [saved, ...prev.customPrograms],
        activeProgram: autoStart
          ? {
              programId: saved.id,
              startedAt: new Date().toISOString(),
              completedDays: {},
            }
          : prev.activeProgram,
      }));
      return saved;
    },
    []
  );

  const deleteCustomProgram = useCallback((programId: string) => {
    setState((prev) => ({
      ...prev,
      customPrograms: prev.customPrograms.filter((p) => p.id !== programId),
      activeProgram:
        prev.activeProgram?.programId === programId ? null : prev.activeProgram,
    }));
  }, []);

  const exportData = useCallback((): string => {
    return JSON.stringify(
      {
        app: 'Kaizen',
        version: 2,
        exportedAt: new Date().toISOString(),
        data: state,
      },
      null,
      2
    );
  }, [state]);

  const importData = useCallback((jsonString: string): { ok: boolean; error?: string } => {
    try {
      const parsed: unknown = JSON.parse(jsonString);
      const candidate =
        parsed &&
        typeof parsed === 'object' &&
        'data' in parsed &&
        (parsed as { data: unknown }).data
          ? (parsed as { data: unknown }).data
          : parsed;

      if (!isValidLegacyOrCurrentState(candidate)) {
        return {
          ok: false,
          error: 'Invalid Kaizen backup file structure.',
        };
      }

      setState(hydrateState(candidate));
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Could not parse JSON backup file.',
      };
    }
  }, []);

  const resetData = useCallback(() => {
    setState(createInitialState());
  }, []);

  const value = useMemo<FitnessContextValue>(
    () => ({
      exercises: state.exercises,
      plans: state.plans,
      logs: state.logs,
      settings: state.settings,
      bodyProfile: state.bodyProfile,
      weightEntries: state.weightEntries,
      savedMeals: state.savedMeals,
      calorieLogs: state.calorieLogs,
      stepEntries: state.stepEntries,
      favoriteExerciseIds: state.favoriteExerciseIds,
      programs,
      customPrograms: state.customPrograms,
      activeProgram: state.activeProgram,
      getExerciseById,
      getProgramById,
      createPlan,
      saveGeneratedPlans,
      updatePlan,
      deletePlan,
      duplicatePlan,
      addExerciseToPlan,
      startProgram,
      completeProgramDay,
      leaveProgram,
      saveCustomProgram,
      deleteCustomProgram,
      addCustomExercise,
      updateCustomExercise,
      deleteCustomExercise,
      toggleFavoriteExercise,
      saveWorkoutLog,
      deleteWorkoutLog,
      updateSettings,
      updateBodyProfile,
      addWeightEntry,
      deleteWeightEntry,
      addSavedMeal,
      updateSavedMeal,
      deleteSavedMeal,
      addCalorieLog,
      deleteCalorieLog,
      setStepsForDate,
      incrementStepsForDate,
      updateDailyStepTarget,
      syncHealthConnectSteps,
      syncHealthConnectWeight,
      syncHealthConnectNutrition,
      exportData,
      importData,
      resetData,
    }),
    [
      state,
      programs,
      getExerciseById,
      getProgramById,
      createPlan,
      saveGeneratedPlans,
      updatePlan,
      deletePlan,
      duplicatePlan,
      addExerciseToPlan,
      startProgram,
      completeProgramDay,
      leaveProgram,
      saveCustomProgram,
      deleteCustomProgram,
      addCustomExercise,
      updateCustomExercise,
      deleteCustomExercise,
      toggleFavoriteExercise,
      saveWorkoutLog,
      deleteWorkoutLog,
      updateSettings,
      updateBodyProfile,
      addWeightEntry,
      deleteWeightEntry,
      addSavedMeal,
      updateSavedMeal,
      deleteSavedMeal,
      addCalorieLog,
      deleteCalorieLog,
      setStepsForDate,
      incrementStepsForDate,
      updateDailyStepTarget,
      syncHealthConnectSteps,
      syncHealthConnectWeight,
      syncHealthConnectNutrition,
      exportData,
      importData,
      resetData,
    ]
  );

  return <FitnessContext.Provider value={value}>{children}</FitnessContext.Provider>;
};

export function useFitnessStore(): FitnessContextValue {
  const ctx = useContext(FitnessContext);
  if (!ctx) {
    throw new Error('useFitnessStore must be used inside a FitnessProvider');
  }
  return ctx;
}
