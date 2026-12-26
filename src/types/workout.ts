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
  | 'Kettlebell'
  | 'Cable'
  | 'Machine'
  | 'Resistance Band'
  | 'Pull-Up Bar'
  | 'Parallel Bars'
  | 'Rings / Straps'
  | 'Bench / Box'
  | 'Medicine / Swiss Ball'
  | 'Grip / Weighted'
  | 'Home / Mobility';

export type TrainingStyle =
  | 'Strength'
  | 'Calisthenics'
  | 'Plyometrics'
  | 'Cardio'
  | 'Mobility';

export const TRAINING_STYLES: TrainingStyle[] = [
  'Strength',
  'Calisthenics',
  'Plyometrics',
  'Cardio',
  'Mobility',
];

export type StyleFilter = 'All' | 'Favorites' | 'Bodyweight' | 'Equipment' | TrainingStyle;

export const STYLE_FILTERS: StyleFilter[] = [
  'All',
  'Favorites',
  'Bodyweight',
  'Equipment',
  'Calisthenics',
  'Plyometrics',
  'Strength',
  'Cardio',
  'Mobility',
];

export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export const DIFFICULTIES: Difficulty[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
];

export type SetStyle = 'standard' | 'dropset' | 'pyramid' | 'amrap' | 'timed';

export const SET_STYLES: SetStyle[] = [
  'standard',
  'dropset',
  'pyramid',
  'amrap',
  'timed',
];

export const SET_STYLE_LABELS: Record<SetStyle, string> = {
  standard: 'Standard',
  dropset: 'Drop Set',
  pyramid: 'Pyramid',
  amrap: 'AMRAP',
  timed: 'Timed',
};

export type ExerciseGroupType = 'superset' | 'circuit';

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
  source?: StepSource;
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
  source?: StepSource;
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
  'Kettlebell',
  'Cable',
  'Machine',
  'Resistance Band',
  'Pull-Up Bar',
  'Parallel Bars',
  'Rings / Straps',
  'Bench / Box',
  'Medicine / Swiss Ball',
  'Grip / Weighted',
  'Home / Mobility',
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
  steps?: string[];
  commonMistake?: string;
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
  groupId?: string;
  groupType?: ExerciseGroupType;
  setStyle?: SetStyle;
  workSeconds?: number;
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
  isDropSet?: boolean;
}

export interface WorkoutLogEntry {
  exerciseId: string;
  exerciseName: string;
  sets: CompletedSet[];
  setStyle?: SetStyle;
  groupLabel?: string;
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
  voiceEnabled: boolean;
  workoutRemindersEnabled: boolean;
  workoutReminderTime: string; // HH:MM (24h)
  restTimerNotificationEnabled: boolean;
  dailyCheckInEnabled: boolean;
  dailyCheckInTime: string; // HH:MM (24h)
  healthConnectAutoSync: boolean;
  syncSteps: boolean;
  syncWorkouts: boolean;
  syncWeight: boolean;
  syncNutrition: boolean;
}

export type ProgramEquipmentTag = 'Bodyweight' | 'Dumbbell' | 'Full Gym';

export interface ProgramProgressionModifier {
  extraSets?: number;
  extraReps?: number;
  restDeltaSeconds?: number;
  label?: string;
}

export interface ProgramDayTemplate {
  id: string;
  title: string;
  focus: string;
  exercises: PlannedExercise[];
}

export interface ProgramScheduleDay {
  dayNumber: number;
  type: 'workout' | 'rest';
  templateId?: string;
  title: string;
  progression?: ProgramProgressionModifier;
}

export interface WorkoutProgram {
  id: string;
  name: string;
  description: string;
  difficulty: Difficulty;
  equipmentTag: ProgramEquipmentTag;
  daysPerWeek: number;
  durationDays: 30;
  isCustom?: boolean;
  templates: ProgramDayTemplate[];
  schedule: ProgramScheduleDay[];
}

export interface ProgramCompletedDay {
  completedAt: string;
  logId?: string;
}

export interface ProgramEnrollment {
  programId: string;
  startedAt: string;
  completedDays: Record<number, ProgramCompletedDay>;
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
  favoriteExerciseIds: string[];
  activeProgram: ProgramEnrollment | null;
  customPrograms: WorkoutProgram[];
}
