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
export type TimeFormat = '12h' | '24h';
export type AutoBackupFrequency = 'daily' | 'weekly';
export type BiologicalSex = 'male' | 'female';
export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';
export type NutritionGoal = 'cut' | 'maintain' | 'bulk';

export type VoiceGender = 'male' | 'female' | 'system';
export type MusicAppOption = 'spotify' | 'ytmusic' | 'applemusic' | 'none';
export type WeightMode = 'total' | 'per_hand';
export type OutdoorActivityType = 'run' | 'walk' | 'hike' | 'cycle';
export type BloodType =
  | 'A+'
  | 'A-'
  | 'B+'
  | 'B-'
  | 'AB+'
  | 'AB-'
  | 'O+'
  | 'O-'
  | 'unknown';

export type HeartRateContext = 'resting' | 'active' | 'post_workout' | 'morning';

export interface BodyProfile {
  displayName?: string;
  birthDate?: string; // YYYY-MM-DD
  age: number;
  sex: BiologicalSex;
  gender?: BiologicalSex;
  heightCm: number;
  activityLevel: ActivityLevel;
  goal: NutritionGoal;
  fitnessGoal?: NutritionGoal;
  bloodType?: BloodType;
  dailyCalorieTarget: number;
  dailyProteinTarget: number;
  dailyCarbsTarget?: number;
  dailyFatTarget?: number;
  dailyWaterTargetMl?: number;
  dailyStepTarget: number;
}

export interface GpsPoint {
  lat: number;
  lng: number;
  timestamp: number;
  accuracy?: number;
  altitude?: number;
}

export interface OutdoorRoute {
  id: string;
  name: string;
  activityType: OutdoorActivityType;
  startedAt: string;
  completedAt: string;
  durationSeconds: number;
  distanceKm: number;
  avgPaceMinPerKm: number | null;
  avgSpeedKmh?: number | null;
  caloriesBurned: number;
  points: GpsPoint[];
}

export interface CyclingEntry {
  date: string; // YYYY-MM-DD
  distanceKm: number;
  durationMinutes: number;
  avgSpeedKmh: number;
  caloriesBurned: number;
  source?: 'gps' | 'manual';
  updatedAt: string;
}

export interface BloodPressureLog {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  systolic: number;
  diastolic: number;
  pulseBpm?: number;
  note?: string;
}

export interface HeartRateLog {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  bpm: number;
  context: HeartRateContext;
  note?: string;
}

export interface SleepLog {
  id: string;
  date: string; // YYYY-MM-DD (wake date)
  bedTime: string; // HH:mm
  wakeTime: string; // HH:mm
  durationMinutes: number;
  quality: 1 | 2 | 3 | 4 | 5;
  note?: string;
}

export interface VitalLog {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  spo2Pct?: number;
  temperatureC?: number;
  bloodGlucoseMgDl?: number;
  hrvMs?: number;
  note?: string;
}

export interface WaterLogEntry {
  date: string; // YYYY-MM-DD
  amountMl: number;
  updatedAt: string;
}

export interface ExercisePR {
  exerciseId: string;
  maxWeightKg: number;
  maxReps: number;
  estimated1RM: number;
  achievedAt: string;
}

export interface UnlockedAchievement {
  id: string;
  unlockedAt: string;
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
  heightCm?: number;
  bmi?: number;
  age?: number;
  loggedAt?: string;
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
  servingSize?: string;
  isFavorite?: boolean;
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

export type TrainingFocus = 'hypertrophy' | 'strength' | 'balanced';
export type ProgressionRule = 'linear' | 'double' | 'dup';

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
  isUnilateral?: boolean;
  repsLeft?: string;
  repsRight?: string;
  weightMode?: WeightMode;
  strapWeightKg?: number;
  targetRir?: string;
  progressionRule?: ProgressionRule;
  trainingFocus?: TrainingFocus;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  description?: string;
  isActive?: boolean;
  scheduledDays: string[];
  exercises: PlannedExercise[];
  warmupExercises?: PlannedExercise[];
  cooldownExercises?: PlannedExercise[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutRoutine {
  id: string;
  name: string;
  description?: string;
  planIds: string[];
  isActive?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CompletedSet {
  setNumber: number;
  reps: string;
  weight?: number;
  completed: boolean;
  isDropSet?: boolean;
  isUnilateral?: boolean;
  repsLeft?: string;
  repsRight?: string;
  weightMode?: WeightMode;
  strapWeightKg?: number;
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
  caloriesBurned?: number;
  entries: WorkoutLogEntry[];
}

export interface AppSettings {
  theme: AppTheme;
  timeFormat: TimeFormat;
  weightUnit: WeightUnit;
  defaultRestSeconds: number;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  voiceEnabled: boolean;
  voiceGender: VoiceGender;
  autoStartRestTimer: boolean;
  availableEquipment: Equipment[];
  preferredMusicApp: MusicAppOption;
  workoutPlaylistUrl?: string;
  workoutRemindersEnabled: boolean;
  workoutReminderTime: string; // HH:MM (24h)
  restTimerNotificationEnabled: boolean;
  dailyCheckInEnabled: boolean;
  dailyCheckInTime: string; // HH:MM (24h)
  sleepReminderEnabled: boolean;
  sleepReminderTime: string; // HH:MM (24h)
  sleepTargetHours: number;
  dailyCyclingGoalKm: number;
  healthConnectAutoSync: boolean;
  syncSteps: boolean;
  syncWorkouts: boolean;
  syncWeight: boolean;
  syncNutrition: boolean;
  autoBackupEnabled: boolean;
  autoBackupFrequency: AutoBackupFrequency;
  lastAutoBackupAt?: string;
}

export type ProgramEquipmentTag =
  | 'Bodyweight'
  | 'Dumbbell'
  | 'Full Gym'
  | 'Rings / Calisthenics'
  | 'Mobility'
  | 'HIIT';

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
  warmupExercises?: PlannedExercise[];
  cooldownExercises?: PlannedExercise[];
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

export type ConnectedAppSyncMethod = 'health_connect' | 'file_export' | 'csv_import';

export interface ConnectedAppState {
  enabled: boolean;
  syncMethod: ConnectedAppSyncMethod;
  lastSyncedAt?: string;
}

export interface FitnessState {
  exercises: Exercise[];
  plans: WorkoutPlan[];
  routines: WorkoutRoutine[];
  logs: WorkoutLog[];
  settings: AppSettings;
  bodyProfile: BodyProfile;
  weightEntries: WeightEntry[];
  savedMeals: SavedMeal[];
  calorieLogs: CalorieLogEntry[];
  stepEntries: StepEntry[];
  cyclingEntries: CyclingEntry[];
  outdoorRoutes: OutdoorRoute[];
  bloodPressureLogs: BloodPressureLog[];
  heartRateLogs: HeartRateLog[];
  sleepLogs: SleepLog[];
  vitalLogs: VitalLog[];
  waterLogs: WaterLogEntry[];
  connectedApps: Record<string, ConnectedAppState>;
  exercisePRs: Record<string, ExercisePR>;
  unlockedAchievements: UnlockedAchievement[];
  seenAchievementIds: string[];
  favoriteExerciseIds: string[];
  activeProgram: ProgramEnrollment | null;
  customPrograms: WorkoutProgram[];
}
