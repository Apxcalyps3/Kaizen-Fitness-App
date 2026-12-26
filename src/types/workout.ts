export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Legs'
  | 'Shoulders'
  | 'Arms'
  | 'Core'
  | 'Cardio';

export type TargetMuscle =
  | 'chest'
  | 'upper_back'
  | 'lats'
  | 'lower_back'
  | 'front_delts'
  | 'side_delts'
  | 'rear_delts'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves';

export const TARGET_MUSCLES: TargetMuscle[] = [
  'chest',
  'upper_back',
  'lats',
  'lower_back',
  'front_delts',
  'side_delts',
  'rear_delts',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
];

export const TARGET_MUSCLE_LABELS: Record<TargetMuscle, string> = {
  chest: 'Chest',
  upper_back: 'Upper Back',
  lats: 'Lats',
  lower_back: 'Lower Back',
  front_delts: 'Front Delts',
  side_delts: 'Side Delts',
  rear_delts: 'Rear Delts',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
};

export type Equipment =
  | 'Bodyweight'
  | 'Dumbbell'
  | 'Barbell'
  | 'Machine'
  | 'Cable'
  | 'Kettlebell';

export type TrainingStyle =
  | 'Strength'
  | 'Calisthenics'
  | 'Plyometrics'
  | 'Cardio';

export const TRAINING_STYLES: TrainingStyle[] = [
  'Strength',
  'Calisthenics',
  'Plyometrics',
  'Cardio',
];

export type StyleFilter = 'All' | 'Bodyweight' | 'Equipment' | TrainingStyle;

export const STYLE_FILTERS: StyleFilter[] = [
  'All',
  'Bodyweight',
  'Equipment',
  'Calisthenics',
  'Plyometrics',
  'Strength',
  'Cardio',
];

export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export const DIFFICULTIES: Difficulty[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
];

export type WeightUnit = 'kg' | 'lbs';
export type AppTheme = 'light' | 'dark';
export type BiologicalSex = 'male' | 'female';
export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';
export type NutritionGoal = 'cut' | 'maintain' | 'bulk';

export interface BodyProfile {
  age: number;
  sex: BiologicalSex;
  heightCm: number;
  activityLevel: ActivityLevel;
  goal: NutritionGoal;
  dailyCalorieTarget: number;
  dailyProteinTarget: number;
  dailyStepTarget: number;
}

export type StepSource = 'manual' | 'health_connect';

export interface StepEntry {
  date: string; // YYYY-MM-DD
  steps: number;
  source: StepSource;
  updatedAt: string;
}

export interface WeightEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  note?: string;
}

export interface SavedMeal {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
}

export interface CalorieLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
  loggedAt: string;
}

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
  trainingStyle: TrainingStyle;
  difficulty: Difficulty;
  baseMovement?: string;
  formTip: string;
  primaryMuscles: TargetMuscle[];
  secondaryMuscles?: TargetMuscle[];
  formGifUrl?: string;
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
  theme: AppTheme;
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
  bodyProfile: BodyProfile;
  weightEntries: WeightEntry[];
  savedMeals: SavedMeal[];
  calorieLogs: CalorieLogEntry[];
  stepEntries: StepEntry[];
}
