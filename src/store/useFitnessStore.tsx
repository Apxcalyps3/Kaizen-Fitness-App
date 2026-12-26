import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_SETTINGS, STARTER_EXERCISES, STARTER_PLANS } from '../data/exercises';
import type {
  AppSettings,
  Equipment,
  Exercise,
  FitnessState,
  MuscleGroup,
  PlannedExercise,
  WorkoutLog,
  WorkoutPlan,
} from '../types/workout';
import { generateId } from '../utils/feedback';

export const STORAGE_KEY = 'kaizen_fitness_v1';

function createInitialState(): FitnessState {
  return {
    exercises: STARTER_EXERCISES.map((ex) => ({ ...ex })),
    plans: STARTER_PLANS.map((plan) => ({
      ...plan,
      scheduledDays: [...plan.scheduledDays],
      exercises: plan.exercises.map((pe) => ({ ...pe })),
    })),
    logs: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function isValidFitnessState(value: unknown): value is FitnessState {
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
    if (isValidFitnessState(parsed)) {
      return {
        ...parsed,
        settings: {
          ...DEFAULT_SETTINGS,
          ...parsed.settings,
        },
      };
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
  formTip: string;
}

export interface FitnessContextValue {
  exercises: Exercise[];
  plans: WorkoutPlan[];
  logs: WorkoutLog[];
  settings: AppSettings;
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
    const newExercise: Exercise = {
      id: generateId('ex-custom'),
      name: input.name.trim(),
      muscleGroup: input.muscleGroup,
      equipment: input.equipment,
      formTip:
        input.formTip.trim() || 'Focus on controlled tempo and full range of motion.',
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

  const exportData = useCallback((): string => {
    return JSON.stringify(
      {
        app: 'Kaizen',
        version: 1,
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

      if (!isValidFitnessState(candidate)) {
        return {
          ok: false,
          error: 'Invalid Kaizen backup file structure.',
        };
      }

      setState({
        exercises: candidate.exercises,
        plans: candidate.plans,
        logs: candidate.logs,
        settings: {
          ...DEFAULT_SETTINGS,
          ...candidate.settings,
        },
      });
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
