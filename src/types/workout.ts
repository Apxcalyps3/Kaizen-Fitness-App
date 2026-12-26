export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Legs'
  | 'Shoulders'
  | 'Arms'
  | 'Core'
  | 'Cardio';

export type Equipment =
  | 'Bodyweight'
  | 'Dumbbell'
  | 'Barbell'
  | 'Machine'
  | 'Cable'
  | 'Kettlebell';

export type WeightUnit = 'kg' | 'lbs';

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Core',
  'Cardio',
];

export const EQUIPMENT_LIST: Equipment[] = [
  'Bodyweight',
  'Dumbbell',
  'Barbell',
  'Machine',
  'Cable',
  'Kettlebell',
];

export const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const REST_PRESETS = [30, 60, 90, 120] as const;

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
  formTip: string;
  isCustom?: boolean;
}

export interface PlannedExercise {
  id: string;
  exerciseId: string;
  sets: number;
  reps: string;
  weight?: number;
  restSeconds: number;
  notes?: string;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  description?: string;
  scheduledDays: string[];
  exercises: PlannedExercise[];
  createdAt: string;
  updatedAt: string;
}

export interface CompletedSet {
  setNumber: number;
  reps: string;
  weight?: number;
  completed: boolean;
}

export interface WorkoutLogEntry {
  exerciseId: string;
  exerciseName: string;
  sets: CompletedSet[];
}

export interface WorkoutLog {
  id: string;
  planId: string;
  planName: string;
  startedAt: string;
  completedAt: string;
  durationSeconds: number;
  entries: WorkoutLogEntry[];
}

export interface AppSettings {
  weightUnit: WeightUnit;
  defaultRestSeconds: number;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export interface FitnessState {
  exercises: Exercise[];
  plans: WorkoutPlan[];
  logs: WorkoutLog[];
  settings: AppSettings;
}
