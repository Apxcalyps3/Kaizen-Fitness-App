import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_BODY_PROFILE,
  DEFAULT_MUSCLES_BY_GROUP,
  DEFAULT_SETTINGS,
  STARTER_EXERCISES,
  STARTER_MEALS,
  STARTER_PLANS,
} from '../data/exercises';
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
  SavedMeal,
  StepEntry,
  StepSource,
  TargetMuscle,
  TrainingStyle,
  WeightEntry,
  WorkoutLog,
  WorkoutPlan,
} from '../types/workout';
import { generateId } from '../utils/feedback';

export const STORAGE_KEY = 'kaizen_fitness_v1';

const STARTER_BY_ID = new Map(STARTER_EXERCISES.map((ex) => [ex.id, ex]));

function inferTrainingStyle(ex: Pick<Exercise, 'muscleGroup' | 'equipment'>): TrainingStyle {
  if (ex.muscleGroup === 'Cardio') return 'Cardio';
  if (ex.equipment === 'Bodyweight') return 'Calisthenics';
  return 'Strength';
}

export function hydrateExercises(exercises: Exercise[]): Exercise[] {
  const existingIds = new Set<string>();
  const hydrated = exercises.map((ex) => {
    existingIds.add(ex.id);
    const starter = STARTER_BY_ID.get(ex.id);
    if (starter) {
      return {
        ...starter,
        ...ex,
        trainingStyle: ex.trainingStyle || starter.trainingStyle,
        difficulty: ex.difficulty || starter.difficulty,
        baseMovement: ex.baseMovement || starter.baseMovement,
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
        formGifUrl: ex.formGifUrl || starter.formGifUrl,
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

  return {
    exercises: hydrateExercises(candidate.exercises),
    plans: candidate.plans,
    logs: candidate.logs,
    settings: {
      ...DEFAULT_SETTINGS,
      ...candidate.settings,
    },
    bodyProfile,
    weightEntries,
    savedMeals,
    calorieLogs,
    stepEntries,
  };
}

function createInitialState(): FitnessState {
  return {
    exercises: STARTER_EXERCISES.map((ex) => ({
      ...ex,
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
  getExerciseById: (id: string) => Exercise | undefined;
  createPlan: (input: CreatePlanInput) => WorkoutPlan;
  updatePlan: (id: string, input: CreatePlanInput) => void;
  deletePlan: (id: string) => void;
  duplicatePlan: (id: string) => WorkoutPlan | undefined;
  addCustomExercise: (input: AddCustomExerciseInput) => Exercise;
  deleteCustomExercise: (id: string) => void;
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
      const copy: WorkoutPlan = {
        ...source,
        id: generateId('plan'),
        name: `${source.name} (Copy)`,
        scheduledDays: [...source.scheduledDays],
        exercises: source.exercises.map((pe) => ({
          ...pe,
          id: generateId('pe'),
        })),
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

  const deleteCustomExercise = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((ex) => !(ex.id === id && ex.isCustom)),
      plans: prev.plans.map((plan) => ({
        ...plan,
        exercises: plan.exercises.filter((pe) => pe.exerciseId !== id),
      })),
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
      getExerciseById,
      createPlan,
      updatePlan,
      deletePlan,
      duplicatePlan,
      addCustomExercise,
      deleteCustomExercise,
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
      exportData,
      importData,
      resetData,
    }),
    [
      state,
      getExerciseById,
      createPlan,
      updatePlan,
      deletePlan,
      duplicatePlan,
      addCustomExercise,
      deleteCustomExercise,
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
