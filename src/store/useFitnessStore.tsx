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
import { detectNewPRs, evaluateAchievements } from '../data/achievements';
import type {
  AppSettings,
  BloodPressureLog,
  BodyProfile,
  CalorieLogEntry,
  ConnectedAppState,
  ConnectedAppSyncMethod,
  CyclingEntry,
  Difficulty,
  Equipment,
  Exercise,
  ExercisePR,
  FitnessState,
  HeartRateLog,
  MuscleGroup,
  OutdoorRoute,
  PlannedExercise,
  ProgramEnrollment,
  SavedMeal,
  SleepLog,
  StepEntry,
  StepSource,
  TargetMuscle,
  TrainingStyle,
  UnlockedAchievement,
  VitalLog,
  WaterLogEntry,
  WeightEntry,
  WorkoutLog,
  WorkoutPlan,
  WorkoutProgram,
  WorkoutRoutine,
} from '../types/workout';
import { generateId } from '../utils/feedback';
import { calculateSleepDurationMinutes } from '../utils/healthVitals';
import { calculateAgeFromBirthDate, calculateBmi, getLocalDateKey } from '../utils/nutrition';
import { matchBundledExerciseGif } from '../utils/exerciseGifMatcher';
import { isDeadLegacyOnlineCatalogGifUrl } from '../utils/exerciseCatalog';
import type {
  HealthConnectBloodPressureEntry,
  HealthConnectHeartRateEntry,
  HealthConnectHrvEntry,
  HealthConnectSleepSession,
} from '../utils/healthConnect';

export const STORAGE_KEY = 'kaizen_fitness_v1';
export const AUTO_BACKUP_STORAGE_KEY = 'kaizen_fitness_autobackup_v1';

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
  const hydrated: Exercise[] = exercises
    .filter((ex) => {
      if (!ex || typeof ex.id !== 'string') return false;
      if (!ex.isCustom && REPLACED_STARTER_IDS.has(ex.id)) return false;
      if (existingIds.has(ex.id)) return false;
      existingIds.add(ex.id);
      return true;
    })
    .map((ex) => {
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
    const rawGif = ex.formGifUrl?.trim();
    const isDeadLegacyGif = isDeadLegacyOnlineCatalogGifUrl(rawGif);
    const cleanedGif = !rawGif || isDeadLegacyGif ? undefined : rawGif;
    const matchedGif =
      !cleanedGif && ex.isCustom
        ? matchBundledExerciseGif(ex.name)
        : undefined;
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
      formGifUrl: cleanedGif || matchedGif,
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

export function hydrateState(candidate: Partial<FitnessState> & Pick<FitnessState, 'exercises' | 'plans' | 'logs' | 'settings'>): FitnessState {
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
  bodyProfile.gender = bodyProfile.gender ?? bodyProfile.sex;
  bodyProfile.fitnessGoal = bodyProfile.fitnessGoal ?? bodyProfile.goal;
  if (bodyProfile.birthDate) {
    const derivedAge = calculateAgeFromBirthDate(bodyProfile.birthDate);
    if (derivedAge !== null) {
      bodyProfile.age = derivedAge;
    }
  }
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
    voiceGender:
      rawSettings.voiceGender === 'male' ||
      rawSettings.voiceGender === 'female' ||
      rawSettings.voiceGender === 'system'
        ? rawSettings.voiceGender
        : DEFAULT_SETTINGS.voiceGender,
    autoStartRestTimer:
      typeof rawSettings.autoStartRestTimer === 'boolean'
        ? rawSettings.autoStartRestTimer
        : DEFAULT_SETTINGS.autoStartRestTimer,
    availableEquipment: Array.isArray(rawSettings.availableEquipment)
      ? rawSettings.availableEquipment.filter((eq): eq is Equipment => typeof eq === 'string')
      : [...DEFAULT_SETTINGS.availableEquipment],
    preferredMusicApp:
      rawSettings.preferredMusicApp === 'spotify' ||
      rawSettings.preferredMusicApp === 'ytmusic' ||
      rawSettings.preferredMusicApp === 'applemusic' ||
      rawSettings.preferredMusicApp === 'none'
        ? rawSettings.preferredMusicApp
        : DEFAULT_SETTINGS.preferredMusicApp,
    workoutPlaylistUrl:
      typeof rawSettings.workoutPlaylistUrl === 'string'
        ? rawSettings.workoutPlaylistUrl
        : DEFAULT_SETTINGS.workoutPlaylistUrl ?? '',
    workoutRemindersEnabled:
      typeof rawSettings.workoutRemindersEnabled === 'boolean'
        ? rawSettings.workoutRemindersEnabled
        : DEFAULT_SETTINGS.workoutRemindersEnabled,
    timeFormat:
      rawSettings.timeFormat === '12h' || rawSettings.timeFormat === '24h'
        ? rawSettings.timeFormat
        : DEFAULT_SETTINGS.timeFormat,
    autoBackupEnabled:
      typeof rawSettings.autoBackupEnabled === 'boolean'
        ? rawSettings.autoBackupEnabled
        : DEFAULT_SETTINGS.autoBackupEnabled,
    autoBackupFrequency:
      rawSettings.autoBackupFrequency === 'daily' ||
      rawSettings.autoBackupFrequency === 'weekly'
        ? rawSettings.autoBackupFrequency
        : DEFAULT_SETTINGS.autoBackupFrequency,
    lastAutoBackupAt:
      typeof rawSettings.lastAutoBackupAt === 'string'
        ? rawSettings.lastAutoBackupAt
        : undefined,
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
    sleepReminderEnabled:
      typeof rawSettings.sleepReminderEnabled === 'boolean'
        ? rawSettings.sleepReminderEnabled
        : DEFAULT_SETTINGS.sleepReminderEnabled,
    sleepReminderTime:
      typeof rawSettings.sleepReminderTime === 'string' &&
      hhmmRegex.test(rawSettings.sleepReminderTime)
        ? rawSettings.sleepReminderTime
        : DEFAULT_SETTINGS.sleepReminderTime,
    sleepTargetHours:
      typeof rawSettings.sleepTargetHours === 'number' &&
      Number.isFinite(rawSettings.sleepTargetHours)
        ? Math.max(4, Math.min(12, rawSettings.sleepTargetHours))
        : DEFAULT_SETTINGS.sleepTargetHours,
    dailyCyclingGoalKm:
      typeof rawSettings.dailyCyclingGoalKm === 'number' &&
      Number.isFinite(rawSettings.dailyCyclingGoalKm)
        ? Math.max(1, Math.min(500, rawSettings.dailyCyclingGoalKm))
        : DEFAULT_SETTINGS.dailyCyclingGoalKm,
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

  const plans: WorkoutPlan[] = candidate.plans.map((p) => ({
    ...p,
    isActive: typeof p.isActive === 'boolean' ? p.isActive : true,
  }));

  const outdoorRoutes: OutdoorRoute[] = Array.isArray(candidate.outdoorRoutes)
    ? candidate.outdoorRoutes.filter(
        (r): r is OutdoorRoute =>
          Boolean(r) &&
          typeof r === 'object' &&
          typeof r.id === 'string' &&
          Array.isArray(r.points)
      )
    : [];

  const exercisePRs: Record<string, ExercisePR> =
    candidate.exercisePRs && typeof candidate.exercisePRs === 'object'
      ? { ...candidate.exercisePRs }
      : {};

  const unlockedAchievements: UnlockedAchievement[] = Array.isArray(
    candidate.unlockedAchievements
  )
    ? candidate.unlockedAchievements.filter(
        (u): u is UnlockedAchievement =>
          Boolean(u) && typeof u.id === 'string' && typeof u.unlockedAt === 'string'
      )
    : [];

  const seenAchievementIds: string[] = Array.isArray(candidate.seenAchievementIds)
    ? candidate.seenAchievementIds.filter((id): id is string => typeof id === 'string')
    : [];

  const cyclingEntries: CyclingEntry[] = Array.isArray(candidate.cyclingEntries)
    ? candidate.cyclingEntries
        .filter(
          (e): e is CyclingEntry =>
            Boolean(e) &&
            typeof e.date === 'string' &&
            typeof e.distanceKm === 'number' &&
            Number.isFinite(e.distanceKm)
        )
        .map((e): CyclingEntry => ({
          date: e.date,
          distanceKm: Math.max(0, Math.round(e.distanceKm * 100) / 100),
          durationMinutes: Math.max(0, Math.round((e.durationMinutes ?? 0) * 10) / 10),
          avgSpeedKmh: Math.max(0, Math.round((e.avgSpeedKmh ?? 0) * 10) / 10),
          caloriesBurned: Math.max(0, Math.round(e.caloriesBurned ?? 0)),
          source: e.source === 'gps' ? 'gps' : 'manual',
          updatedAt:
            typeof e.updatedAt === 'string' ? e.updatedAt : new Date().toISOString(),
        }))
        .sort((a, b) => b.date.localeCompare(a.date))
    : [];

  const bloodPressureLogs: BloodPressureLog[] = Array.isArray(
    candidate.bloodPressureLogs
  )
    ? candidate.bloodPressureLogs.filter(
        (l): l is BloodPressureLog =>
          Boolean(l) &&
          typeof l.id === 'string' &&
          typeof l.systolic === 'number' &&
          typeof l.diastolic === 'number'
      )
    : [];

  const heartRateLogs: HeartRateLog[] = Array.isArray(candidate.heartRateLogs)
    ? candidate.heartRateLogs.filter(
        (l): l is HeartRateLog =>
          Boolean(l) && typeof l.id === 'string' && typeof l.bpm === 'number'
      )
    : [];

  const sleepLogs: SleepLog[] = Array.isArray(candidate.sleepLogs)
    ? candidate.sleepLogs.filter(
        (l): l is SleepLog =>
          Boolean(l) &&
          typeof l.id === 'string' &&
          typeof l.bedTime === 'string' &&
          typeof l.wakeTime === 'string'
      )
    : [];

  const vitalLogs: VitalLog[] = Array.isArray(candidate.vitalLogs)
    ? candidate.vitalLogs.filter(
        (l): l is VitalLog => Boolean(l) && typeof l.id === 'string'
      )
    : [];

  const waterLogs: WaterLogEntry[] = Array.isArray(candidate.waterLogs)
    ? candidate.waterLogs
        .filter(
          (w): w is WaterLogEntry =>
            Boolean(w) &&
            typeof w.date === 'string' &&
            typeof w.amountMl === 'number' &&
            Number.isFinite(w.amountMl)
        )
        .map((w) => ({
          date: w.date,
          amountMl: Math.max(0, Math.round(w.amountMl)),
          updatedAt:
            typeof w.updatedAt === 'string' ? w.updatedAt : new Date().toISOString(),
        }))
    : [];

  const routines: WorkoutRoutine[] = Array.isArray(candidate.routines)
    ? candidate.routines
        .filter(
          (r): r is WorkoutRoutine =>
            Boolean(r) &&
            typeof r === 'object' &&
            typeof r.id === 'string' &&
            typeof r.name === 'string' &&
            Array.isArray(r.planIds)
        )
        .map((r) => ({
          ...r,
          isActive: typeof r.isActive === 'boolean' ? r.isActive : true,
          planIds: r.planIds.filter((pid): pid is string => typeof pid === 'string'),
        }))
    : [];

  const connectedApps: Record<string, ConnectedAppState> = {};
  if (candidate.connectedApps && typeof candidate.connectedApps === 'object') {
    for (const [appId, entry] of Object.entries(candidate.connectedApps)) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Partial<ConnectedAppState>;
      if (typeof e.enabled !== 'boolean') continue;
      const syncMethod: ConnectedAppSyncMethod =
        e.syncMethod === 'file_export' || e.syncMethod === 'csv_import'
          ? e.syncMethod
          : 'health_connect';
      connectedApps[appId] = {
        enabled: e.enabled,
        syncMethod,
        ...(typeof e.lastSyncedAt === 'string' ? { lastSyncedAt: e.lastSyncedAt } : {}),
      };
    }
  }

  return {
    exercises: hydrateExercises(candidate.exercises),
    plans,
    routines,
    logs: candidate.logs,
    settings,
    bodyProfile,
    weightEntries,
    savedMeals,
    calorieLogs,
    stepEntries,
    cyclingEntries,
    outdoorRoutes,
    bloodPressureLogs,
    heartRateLogs,
    sleepLogs,
    vitalLogs,
    waterLogs,
    connectedApps,
    exercisePRs,
    unlockedAchievements,
    seenAchievementIds,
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
      isActive: typeof plan.isActive === 'boolean' ? plan.isActive : true,
      scheduledDays: [...plan.scheduledDays],
      exercises: plan.exercises.map((pe) => ({ ...pe })),
    })),
    routines: [],
    logs: [],
    settings: { ...DEFAULT_SETTINGS, availableEquipment: [...DEFAULT_SETTINGS.availableEquipment] },
    bodyProfile: { ...DEFAULT_BODY_PROFILE },
    weightEntries: [],
    savedMeals: STARTER_MEALS.map((m) => ({ ...m })),
    calorieLogs: [],
    stepEntries: [],
    cyclingEntries: [],
    outdoorRoutes: [],
    bloodPressureLogs: [],
    heartRateLogs: [],
    sleepLogs: [],
    vitalLogs: [],
    waterLogs: [],
    connectedApps: {},
    exercisePRs: {},
    unlockedAchievements: [],
    seenAchievementIds: [],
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
  isActive?: boolean;
  scheduledDays: string[];
  exercises: PlannedExercise[];
  warmupExercises?: PlannedExercise[];
  cooldownExercises?: PlannedExercise[];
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
  programs: WorkoutProgram[];
  customPrograms: WorkoutProgram[];
  activeProgram: ProgramEnrollment | null;
  getExerciseById: (id: string) => Exercise | undefined;
  getProgramById: (id: string) => WorkoutProgram | undefined;
  createPlan: (input: CreatePlanInput) => WorkoutPlan;
  saveGeneratedPlans: (inputs: CreatePlanInput[]) => WorkoutPlan[];
  updatePlan: (id: string, input: CreatePlanInput) => void;
  renamePlan: (id: string, newName: string) => void;
  togglePlanActive: (id: string) => void;
  deletePlan: (id: string) => void;
  duplicatePlan: (id: string) => WorkoutPlan | undefined;
  importSharedPlan: (
    plan: WorkoutPlan,
    customExercises: Exercise[]
  ) => {
    ok: boolean;
    planName?: string;
    addedExercisesCount?: number;
    error?: string;
  };
  createRoutine: (input: { name: string; description?: string; planIds: string[] }) => WorkoutRoutine;
  updateRoutine: (id: string, input: { name: string; description?: string; planIds: string[] }) => void;
  deleteRoutine: (id: string) => void;
  toggleRoutineActive: (id: string) => void;
  addExerciseToPlan: (planId: string, exerciseId: string) => void;
  swapPlanExercise: (
    planId: string,
    plannedExerciseId: string,
    newExerciseId: string
  ) => void;
  markAchievementsSeen: () => void;
  logCycling: (
    date: string,
    distanceKm: number,
    durationMinutes: number,
    source?: 'gps' | 'manual'
  ) => void;
  addCyclingDistance: (
    date: string,
    deltaKm: number,
    deltaMinutes?: number
  ) => void;
  deleteCyclingEntry: (date: string) => void;
  addBloodPressureLog: (input: Omit<BloodPressureLog, 'id'>) => BloodPressureLog;
  deleteBloodPressureLog: (id: string) => void;
  addHeartRateLog: (input: Omit<HeartRateLog, 'id'>) => HeartRateLog;
  deleteHeartRateLog: (id: string) => void;
  addSleepLog: (
    input: Omit<SleepLog, 'id' | 'durationMinutes'> & { durationMinutes?: number }
  ) => SleepLog;
  deleteSleepLog: (id: string) => void;
  addVitalLog: (input: Omit<VitalLog, 'id'>) => VitalLog;
  deleteVitalLog: (id: string) => void;
  addWaterIntake: (date: string, deltaMl: number) => void;
  setWaterIntake: (date: string, amountMl: number) => void;
  addOutdoorRoute: (route: Omit<OutdoorRoute, 'id'>) => OutdoorRoute;
  deleteOutdoorRoute: (id: string) => void;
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
  addWeightEntry: (input: {
    date: string;
    weightKg: number;
    heightCm?: number;
    age?: number;
    loggedAt?: string;
    note?: string;
  }) => WeightEntry;
  deleteWeightEntry: (id: string) => void;
  addSavedMeal: (input: Omit<SavedMeal, 'id'>) => SavedMeal;
  updateSavedMeal: (id: string, input: Omit<SavedMeal, 'id'>) => void;
  toggleFavoriteMeal: (id: string) => void;
  deleteSavedMeal: (id: string) => void;
  addCalorieLog: (
    input: Omit<CalorieLogEntry, 'id' | 'loggedAt'> & { loggedAt?: string }
  ) => CalorieLogEntry;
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
  syncHealthConnectSleep: (sessions: HealthConnectSleepSession[]) => number;
  syncHealthConnectHeartRate: (entries: HealthConnectHeartRateEntry[]) => number;
  syncHealthConnectHrv: (entries: HealthConnectHrvEntry[]) => number;
  syncHealthConnectBloodPressure: (entries: HealthConnectBloodPressureEntry[]) => number;
  toggleConnectedApp: (
    appId: string,
    enabled: boolean,
    syncMethod?: ConnectedAppSyncMethod
  ) => void;
  markAppSynced: (
    appId: string,
    syncMethod?: ConnectedAppSyncMethod,
    syncedAt?: string
  ) => void;
  importWorkoutLogs: (newLogs: WorkoutLog[]) => number;
  exportData: () => string;
  importData: (jsonString: string) => { ok: boolean; error?: string };
  resetData: () => void;
  hasAutoBackupSnapshot: boolean;
  runAutoBackupNow: () => { ok: boolean; savedAt: string };
  restoreAutoBackup: () => { ok: boolean; error?: string };
}

const FitnessContext = createContext<FitnessContextValue | null>(null);

export const FitnessProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<FitnessState>(() => loadState());
  const [hasAutoBackupSnapshot, setHasAutoBackupSnapshot] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem(AUTO_BACKUP_STORAGE_KEY));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors gracefully.
    }
  }, [state]);

  // Automatic local JSON snapshot scheduler (daily or weekly)
  useEffect(() => {
    if (!state.settings.autoBackupEnabled) return;
    const intervalMs =
      state.settings.autoBackupFrequency === 'weekly'
        ? 7 * 24 * 60 * 60 * 1000
        : 24 * 60 * 60 * 1000;
    const lastMs = state.settings.lastAutoBackupAt
      ? Date.parse(state.settings.lastAutoBackupAt)
      : NaN;

    let existingRaw: string | null = null;
    try {
      existingRaw = window.localStorage.getItem(AUTO_BACKUP_STORAGE_KEY);
    } catch {
      return;
    }

    // Never auto-overwrite an existing snapshot after a reset (when lastAutoBackupAt is cleared)
    if (!Number.isFinite(lastMs) && existingRaw) return;

    const due = !Number.isFinite(lastMs) || Date.now() - lastMs >= intervalMs;
    if (!due) return;

    const savedAt = new Date().toISOString();
    try {
      const snapshot: FitnessState = {
        ...state,
        settings: {
          ...state.settings,
          lastAutoBackupAt: savedAt,
        },
      };
      window.localStorage.setItem(AUTO_BACKUP_STORAGE_KEY, JSON.stringify(snapshot));
      setHasAutoBackupSnapshot(true);
      setState((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          lastAutoBackupAt: savedAt,
        },
      }));
    } catch {
      // Ignore storage quota errors gracefully.
    }
  }, [
    state,
    state.settings.autoBackupEnabled,
    state.settings.autoBackupFrequency,
    state.settings.lastAutoBackupAt,
  ]);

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
      isActive: typeof input.isActive === 'boolean' ? input.isActive : true,
      scheduledDays: [...input.scheduledDays],
      warmupExercises: input.warmupExercises ? input.warmupExercises.map((pe) => ({ ...pe })) : undefined,
      cooldownExercises: input.cooldownExercises ? input.cooldownExercises.map((pe) => ({ ...pe })) : undefined,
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
              isActive:
                typeof input.isActive === 'boolean'
                  ? input.isActive
                  : plan.isActive !== false,
              scheduledDays: [...input.scheduledDays],
              warmupExercises: input.warmupExercises
                ? input.warmupExercises.map((pe) => ({ ...pe }))
                : plan.warmupExercises,
              cooldownExercises: input.cooldownExercises
                ? input.cooldownExercises.map((pe) => ({ ...pe }))
                : plan.cooldownExercises,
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

  const renamePlan = useCallback((id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((plan) =>
        plan.id === id ? { ...plan, name: trimmed, updatedAt: now } : plan
      ),
    }));
  }, []);

  const togglePlanActive = useCallback((id: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((plan) =>
        plan.id === id
          ? { ...plan, isActive: plan.isActive === false ? true : false, updatedAt: now }
          : plan
      ),
    }));
  }, []);

  const deletePlan = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      plans: prev.plans.filter((plan) => plan.id !== id),
      routines: prev.routines.map((r) =>
        r.planIds.includes(id)
          ? { ...r, planIds: r.planIds.filter((pid) => pid !== id) }
          : r
      ),
    }));
  }, []);

  const createRoutine = useCallback(
    (input: { name: string; description?: string; planIds: string[] }): WorkoutRoutine => {
      const now = new Date().toISOString();
      const routine: WorkoutRoutine = {
        id: generateId('routine'),
        name: input.name.trim(),
        description: input.description?.trim() || undefined,
        planIds: Array.from(new Set(input.planIds)),
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        routines: [routine, ...prev.routines],
      }));
      return routine;
    },
    []
  );

  const updateRoutine = useCallback(
    (id: string, input: { name: string; description?: string; planIds: string[] }) => {
      const trimmed = input.name.trim();
      if (!trimmed) return;
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        routines: prev.routines.map((r) =>
          r.id === id
            ? {
                ...r,
                name: trimmed,
                description: input.description?.trim() || undefined,
                planIds: Array.from(new Set(input.planIds)),
                updatedAt: now,
              }
            : r
        ),
      }));
    },
    []
  );

  const deleteRoutine = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      routines: prev.routines.filter((r) => r.id !== id),
    }));
  }, []);

  const toggleRoutineActive = useCallback((id: string) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.routines.find((r) => r.id === id);
      if (!target) return prev;
      const nextActive = target.isActive === false ? true : false;
      const groupedIds = new Set(target.planIds);
      return {
        ...prev,
        routines: prev.routines.map((r) =>
          r.id === id ? { ...r, isActive: nextActive, updatedAt: now } : r
        ),
        plans: prev.plans.map((p) =>
          groupedIds.has(p.id) ? { ...p, isActive: nextActive, updatedAt: now } : p
        ),
      };
    });
  }, []);

  const importSharedPlan = useCallback(
    (
      plan: WorkoutPlan,
      customExercises: Exercise[]
    ): {
      ok: boolean;
      planName?: string;
      addedExercisesCount?: number;
      error?: string;
    } => {
      if (!plan?.name?.trim() || !Array.isArray(plan.exercises) || plan.exercises.length === 0) {
        return { ok: false, error: 'Plan must have a name and at least one exercise.' };
      }

      let addedExercisesCount = 0;
      setState((prev) => {
        const existingIds = new Set(prev.exercises.map((e) => e.id));
        const newExercises = customExercises.filter(
          (ex) => ex && ex.id && !existingIds.has(ex.id)
        );
        addedExercisesCount = newExercises.length;
        return {
          ...prev,
          exercises:
            newExercises.length > 0
              ? [...prev.exercises, ...newExercises]
              : prev.exercises,
          plans: [...prev.plans, plan],
        };
      });

      return {
        ok: true,
        planName: plan.name,
        addedExercisesCount,
      };
    },
    []
  );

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
        warmupExercises: source.warmupExercises
          ? source.warmupExercises.map((pe) => ({ ...pe, id: generateId('pe') }))
          : undefined,
        cooldownExercises: source.cooldownExercises
          ? source.cooldownExercises.map((pe) => ({ ...pe, id: generateId('pe') }))
          : undefined,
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
      formGifUrl: trimmedGif || matchBundledExerciseGif(input.name) || undefined,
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
                formGifUrl:
                  trimmedGif || matchBundledExerciseGif(input.name) || undefined,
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
    setState((prev) => {
      const nextLogs = [saved, ...prev.logs];
      const { updatedPRs } = detectNewPRs(saved, prev.exercisePRs);
      const { unlocked } = evaluateAchievements(
        {
          logs: nextLogs,
          stepEntries: prev.stepEntries,
          outdoorRoutes: prev.outdoorRoutes,
          calorieLogs: prev.calorieLogs,
          exercisePRs: updatedPRs,
        },
        prev.unlockedAchievements
      );
      return {
        ...prev,
        logs: nextLogs,
        exercisePRs: updatedPRs,
        unlockedAchievements: unlocked,
      };
    });
    return saved;
  }, []);

  const swapPlanExercise = useCallback(
    (planId: string, plannedExerciseId: string, newExerciseId: string) => {
      setState((prev) => ({
        ...prev,
        plans: prev.plans.map((plan) => {
          if (plan.id !== planId) return plan;
          return {
            ...plan,
            exercises: plan.exercises.map((pe) =>
              pe.id === plannedExerciseId
                ? { ...pe, exerciseId: newExerciseId }
                : pe
            ),
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
    },
    []
  );

  const markAchievementsSeen = useCallback(() => {
    setState((prev) => {
      const nextSet = new Set([
        ...prev.seenAchievementIds,
        ...prev.unlockedAchievements.map((u) => u.id),
      ]);
      if (nextSet.size === prev.seenAchievementIds.length) return prev;
      return {
        ...prev,
        seenAchievementIds: Array.from(nextSet),
      };
    });
  }, []);

  const logCycling = useCallback(
    (
      date: string,
      distanceKm: number,
      durationMinutes: number,
      source: 'gps' | 'manual' = 'manual'
    ) => {
      const safeDist = Math.max(0, Math.round(distanceKm * 100) / 100);
      const safeDur = Math.max(0, Math.round(durationMinutes * 10) / 10);
      const avgSpeedKmh =
        safeDur > 0 ? Math.round((safeDist / (safeDur / 60)) * 10) / 10 : 0;
      setState((prev) => {
        const latestWeightKg = prev.weightEntries[0]?.weightKg ?? 70;
        const caloriesBurned = Math.round(safeDist * latestWeightKg * 0.42);
        const now = new Date().toISOString();
        const existingIdx = prev.cyclingEntries.findIndex((e) => e.date === date);
        const nextEntry: CyclingEntry = {
          date,
          distanceKm: safeDist,
          durationMinutes: safeDur,
          avgSpeedKmh,
          caloriesBurned,
          source,
          updatedAt: now,
        };
        const nextEntries =
          existingIdx >= 0
            ? prev.cyclingEntries.map((e, i) => (i === existingIdx ? nextEntry : e))
            : [nextEntry, ...prev.cyclingEntries].sort((a, b) =>
                b.date.localeCompare(a.date)
              );
        return { ...prev, cyclingEntries: nextEntries };
      });
    },
    []
  );

  const addCyclingDistance = useCallback(
    (date: string, deltaKm: number, deltaMinutes?: number) => {
      setState((prev) => {
        const existing = prev.cyclingEntries.find((e) => e.date === date);
        const addDist = Math.max(0, deltaKm);
        const nextDist = Math.round(((existing?.distanceKm ?? 0) + addDist) * 100) / 100;
        const estMinutes =
          typeof deltaMinutes === 'number' && Number.isFinite(deltaMinutes)
            ? Math.max(0, deltaMinutes)
            : Math.round((addDist / 16) * 60);
        const nextDur =
          Math.round(((existing?.durationMinutes ?? 0) + estMinutes) * 10) / 10;
        const avgSpeedKmh =
          nextDur > 0 ? Math.round((nextDist / (nextDur / 60)) * 10) / 10 : 0;
        const latestWeightKg = prev.weightEntries[0]?.weightKg ?? 70;
        const caloriesBurned = Math.round(nextDist * latestWeightKg * 0.42);
        const nextEntry: CyclingEntry = {
          date,
          distanceKm: nextDist,
          durationMinutes: nextDur,
          avgSpeedKmh,
          caloriesBurned,
          source: existing?.source ?? 'manual',
          updatedAt: new Date().toISOString(),
        };
        const nextEntries = existing
          ? prev.cyclingEntries.map((e) => (e.date === date ? nextEntry : e))
          : [nextEntry, ...prev.cyclingEntries].sort((a, b) =>
              b.date.localeCompare(a.date)
            );
        return { ...prev, cyclingEntries: nextEntries };
      });
    },
    []
  );

  const deleteCyclingEntry = useCallback((date: string) => {
    setState((prev) => ({
      ...prev,
      cyclingEntries: prev.cyclingEntries.filter((e) => e.date !== date),
    }));
  }, []);

  const addBloodPressureLog = useCallback(
    (input: Omit<BloodPressureLog, 'id'>): BloodPressureLog => {
      const saved: BloodPressureLog = {
        ...input,
        id: generateId('bp'),
        systolic: Math.round(input.systolic),
        diastolic: Math.round(input.diastolic),
        pulseBpm:
          typeof input.pulseBpm === 'number' && Number.isFinite(input.pulseBpm)
            ? Math.round(input.pulseBpm)
            : undefined,
      };
      setState((prev) => ({
        ...prev,
        bloodPressureLogs: [saved, ...prev.bloodPressureLogs].sort((a, b) =>
          `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)
        ),
      }));
      return saved;
    },
    []
  );

  const deleteBloodPressureLog = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      bloodPressureLogs: prev.bloodPressureLogs.filter((l) => l.id !== id),
    }));
  }, []);

  const addHeartRateLog = useCallback(
    (input: Omit<HeartRateLog, 'id'>): HeartRateLog => {
      const saved: HeartRateLog = {
        ...input,
        id: generateId('hr'),
        bpm: Math.round(input.bpm),
      };
      setState((prev) => ({
        ...prev,
        heartRateLogs: [saved, ...prev.heartRateLogs].sort((a, b) =>
          `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)
        ),
      }));
      return saved;
    },
    []
  );

  const deleteHeartRateLog = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      heartRateLogs: prev.heartRateLogs.filter((l) => l.id !== id),
    }));
  }, []);

  const addSleepLog = useCallback(
    (
      input: Omit<SleepLog, 'id' | 'durationMinutes'> & {
        durationMinutes?: number;
      }
    ): SleepLog => {
      const durationMinutes =
        typeof input.durationMinutes === 'number' && input.durationMinutes > 0
          ? Math.round(input.durationMinutes)
          : calculateSleepDurationMinutes(input.bedTime, input.wakeTime);
      const saved: SleepLog = {
        id: generateId('sleep'),
        date: input.date,
        bedTime: input.bedTime,
        wakeTime: input.wakeTime,
        durationMinutes,
        quality: input.quality,
        note: input.note?.trim() || undefined,
      };
      setState((prev) => ({
        ...prev,
        sleepLogs: [saved, ...prev.sleepLogs].sort((a, b) =>
          b.date.localeCompare(a.date)
        ),
      }));
      return saved;
    },
    []
  );

  const deleteSleepLog = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      sleepLogs: prev.sleepLogs.filter((l) => l.id !== id),
    }));
  }, []);

  const addVitalLog = useCallback((input: Omit<VitalLog, 'id'>): VitalLog => {
    const saved: VitalLog = {
      ...input,
      id: generateId('vital'),
    };
    setState((prev) => ({
      ...prev,
      vitalLogs: [saved, ...prev.vitalLogs].sort((a, b) =>
        `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)
      ),
    }));
    return saved;
  }, []);

  const deleteVitalLog = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      vitalLogs: prev.vitalLogs.filter((l) => l.id !== id),
    }));
  }, []);

  const addWaterIntake = useCallback((date: string, deltaMl: number) => {
    setState((prev) => {
      const existing = prev.waterLogs.find((w) => w.date === date);
      const nextAmt = Math.max(0, Math.round((existing?.amountMl ?? 0) + deltaMl));
      const entry: WaterLogEntry = {
        date,
        amountMl: nextAmt,
        updatedAt: new Date().toISOString(),
      };
      const waterLogs = existing
        ? prev.waterLogs.map((w) => (w.date === date ? entry : w))
        : [entry, ...prev.waterLogs];
      return { ...prev, waterLogs };
    });
  }, []);

  const setWaterIntake = useCallback((date: string, amountMl: number) => {
    const safe = Math.max(0, Math.round(amountMl));
    setState((prev) => {
      const existing = prev.waterLogs.find((w) => w.date === date);
      const entry: WaterLogEntry = {
        date,
        amountMl: safe,
        updatedAt: new Date().toISOString(),
      };
      const waterLogs = existing
        ? prev.waterLogs.map((w) => (w.date === date ? entry : w))
        : [entry, ...prev.waterLogs];
      return { ...prev, waterLogs };
    });
  }, []);

  const addOutdoorRoute = useCallback(
    (route: Omit<OutdoorRoute, 'id'>): OutdoorRoute => {
      const saved: OutdoorRoute = {
        ...route,
        id: generateId('route'),
      };
      setState((prev) => {
        const nextRoutes = [saved, ...prev.outdoorRoutes];
        let nextCyclingEntries = prev.cyclingEntries;
        if (saved.activityType === 'cycle' && saved.distanceKm > 0) {
          const completedDate = new Date(saved.completedAt);
          const dateKey = Number.isNaN(completedDate.getTime())
            ? saved.completedAt.slice(0, 10)
            : getLocalDateKey(completedDate);
          const existing = prev.cyclingEntries.find((e) => e.date === dateKey);
          const addDurMin = Math.round((saved.durationSeconds / 60) * 10) / 10;
          const totalDist =
            Math.round(((existing?.distanceKm ?? 0) + saved.distanceKm) * 100) /
            100;
          const totalDur =
            Math.round(((existing?.durationMinutes ?? 0) + addDurMin) * 10) / 10;
          const avgSpeedKmh =
            totalDur > 0 ? Math.round((totalDist / (totalDur / 60)) * 10) / 10 : 0;
          const merged: CyclingEntry = {
            date: dateKey,
            distanceKm: totalDist,
            durationMinutes: totalDur,
            avgSpeedKmh,
            caloriesBurned: (existing?.caloriesBurned ?? 0) + saved.caloriesBurned,
            source: 'gps',
            updatedAt: new Date().toISOString(),
          };
          nextCyclingEntries = existing
            ? prev.cyclingEntries.map((e) => (e.date === dateKey ? merged : e))
            : [merged, ...prev.cyclingEntries].sort((a, b) =>
                b.date.localeCompare(a.date)
              );
        }
        const { unlocked } = evaluateAchievements(
          {
            logs: prev.logs,
            stepEntries: prev.stepEntries,
            outdoorRoutes: nextRoutes,
            calorieLogs: prev.calorieLogs,
            exercisePRs: prev.exercisePRs,
          },
          prev.unlockedAchievements
        );
        return {
          ...prev,
          outdoorRoutes: nextRoutes,
          cyclingEntries: nextCyclingEntries,
          unlockedAchievements: unlocked,
        };
      });
      return saved;
    },
    []
  );

  const deleteOutdoorRoute = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      outdoorRoutes: prev.outdoorRoutes.filter((r) => r.id !== id),
    }));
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
    setState((prev) => {
      const nextSex = partial.sex ?? partial.gender ?? prev.bodyProfile.sex;
      const nextGoal = partial.goal ?? partial.fitnessGoal ?? prev.bodyProfile.goal;
      const nextBirthDate =
        partial.birthDate !== undefined ? partial.birthDate : prev.bodyProfile.birthDate;
      const derivedAge = nextBirthDate
        ? calculateAgeFromBirthDate(nextBirthDate)
        : null;
      const nextAge = derivedAge !== null ? derivedAge : partial.age ?? prev.bodyProfile.age;
      return {
        ...prev,
        bodyProfile: {
          ...prev.bodyProfile,
          ...partial,
          birthDate: nextBirthDate || undefined,
          age: nextAge,
          sex: nextSex,
          gender: nextSex,
          goal: nextGoal,
          fitnessGoal: nextGoal,
        },
      };
    });
  }, []);

  const addWeightEntry = useCallback(
    (input: {
      date: string;
      weightKg: number;
      heightCm?: number;
      age?: number;
      loggedAt?: string;
      note?: string;
    }): WeightEntry => {
      const safeWeightKg = Math.round(Math.max(20, input.weightKg) * 100) / 100;
      const snapshotHeight =
        typeof input.heightCm === 'number' && input.heightCm > 0
          ? Math.round(input.heightCm * 10) / 10
          : state.bodyProfile.heightCm > 0
            ? Math.round(state.bodyProfile.heightCm * 10) / 10
            : undefined;
      const derivedProfileAge = state.bodyProfile.birthDate
        ? calculateAgeFromBirthDate(state.bodyProfile.birthDate)
        : null;
      const snapshotAge =
        typeof input.age === 'number' && input.age > 0
          ? Math.round(input.age)
          : derivedProfileAge ?? state.bodyProfile.age;
      const snapshotBmi =
        snapshotHeight && snapshotHeight > 0
          ? calculateBmi(safeWeightKg, snapshotHeight)
          : undefined;

      const entry: WeightEntry = {
        id: generateId('wt'),
        date: input.date,
        weightKg: safeWeightKg,
        heightCm: snapshotHeight,
        bmi: snapshotBmi,
        age: snapshotAge,
        loggedAt: input.loggedAt ?? new Date().toISOString(),
        note: input.note?.trim() || undefined,
      };
      setState((prev) => {
        const filtered = prev.weightEntries.filter((w) => w.date !== entry.date);
        const next = [entry, ...filtered].sort((a, b) => b.date.localeCompare(a.date));
        return { ...prev, weightEntries: next };
      });
      return entry;
    },
    [state.bodyProfile.heightCm, state.bodyProfile.birthDate, state.bodyProfile.age]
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
      servingSize: input.servingSize?.trim() || undefined,
      isFavorite: input.isFavorite ? true : undefined,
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
              servingSize: input.servingSize?.trim() || undefined,
              isFavorite:
                input.isFavorite !== undefined ? Boolean(input.isFavorite) : m.isFavorite,
            }
          : m
      ),
    }));
  }, []);

  const toggleFavoriteMeal = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      savedMeals: prev.savedMeals.map((m) =>
        m.id === id ? { ...m, isFavorite: !m.isFavorite } : m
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
    (
      input: Omit<CalorieLogEntry, 'id' | 'loggedAt'> & { loggedAt?: string }
    ): CalorieLogEntry => {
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
        loggedAt: input.loggedAt ?? new Date().toISOString(),
      };
      setState((prev) => {
        const nextCalorieLogs = [entry, ...prev.calorieLogs];
        const { unlocked } = evaluateAchievements(
          {
            logs: prev.logs,
            stepEntries: prev.stepEntries,
            outdoorRoutes: prev.outdoorRoutes,
            calorieLogs: nextCalorieLogs,
            exercisePRs: prev.exercisePRs,
          },
          prev.unlockedAchievements
        );
        return { ...prev, calorieLogs: nextCalorieLogs, unlockedAchievements: unlocked };
      });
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
        const { unlocked } = evaluateAchievements(
          {
            logs: prev.logs,
            stepEntries: next,
            outdoorRoutes: prev.outdoorRoutes,
            calorieLogs: prev.calorieLogs,
            exercisePRs: prev.exercisePRs,
          },
          prev.unlockedAchievements
        );
        return { ...prev, stepEntries: next, unlockedAchievements: unlocked };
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
      const { unlocked } = evaluateAchievements(
        {
          logs: prev.logs,
          stepEntries: next,
          outdoorRoutes: prev.outdoorRoutes,
          calorieLogs: prev.calorieLogs,
          exercisePRs: prev.exercisePRs,
        },
        prev.unlockedAchievements
      );
      return { ...prev, stepEntries: next, unlockedAchievements: unlocked };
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
        const { unlocked } = evaluateAchievements(
          {
            logs: prev.logs,
            stepEntries: next,
            outdoorRoutes: prev.outdoorRoutes,
            calorieLogs: prev.calorieLogs,
            exercisePRs: prev.exercisePRs,
          },
          prev.unlockedAchievements
        );
        return { ...prev, stepEntries: next, unlockedAchievements: unlocked };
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

  const syncHealthConnectSleep = useCallback(
    (sessions: HealthConnectSleepSession[]): number => {
      if (!Array.isArray(sessions) || sessions.length === 0) return 0;
      let changed = 0;
      setState((prev) => {
        const next = [...prev.sleepLogs];
        const manualDates = new Set(
          prev.sleepLogs.filter((s) => !s.id.startsWith('hc-sleep-')).map((s) => s.date)
        );
        const indexById = new Map(next.map((s, i) => [s.id, i]));

        for (const s of sessions) {
          if (!s || typeof s.date !== 'string' || manualDates.has(s.date)) continue;
          const id = `hc-sleep-${s.date}`;
          const durationMinutes =
            s.durationMinutes > 0
              ? Math.round(s.durationMinutes)
              : calculateSleepDurationMinutes(s.bedTime, s.wakeTime);
          const quality: 1 | 2 | 3 | 4 | 5 = s.quality ?? 3;
          const existingIdx = indexById.get(id);
          if (existingIdx !== undefined) {
            const cur = next[existingIdx];
            if (
              cur.durationMinutes !== durationMinutes ||
              cur.bedTime !== s.bedTime ||
              cur.wakeTime !== s.wakeTime
            ) {
              next[existingIdx] = {
                ...cur,
                bedTime: s.bedTime,
                wakeTime: s.wakeTime,
                durationMinutes,
                quality,
              };
              changed += 1;
            }
          } else {
            next.push({
              id,
              date: s.date,
              bedTime: s.bedTime,
              wakeTime: s.wakeTime,
              durationMinutes,
              quality,
              note: 'Synced from Health Connect',
            });
            indexById.set(id, next.length - 1);
            changed += 1;
          }
        }
        if (changed === 0) return prev;
        next.sort((a, b) => b.date.localeCompare(a.date));
        return { ...prev, sleepLogs: next };
      });
      return changed;
    },
    []
  );

  const syncHealthConnectHeartRate = useCallback(
    (entries: HealthConnectHeartRateEntry[]): number => {
      if (!Array.isArray(entries) || entries.length === 0) return 0;
      let changed = 0;
      setState((prev) => {
        const next = [...prev.heartRateLogs];
        const indexById = new Map(next.map((e, i) => [e.id, i]));
        for (const entry of entries) {
          if (!entry || typeof entry.date !== 'string' || typeof entry.time !== 'string') continue;
          const bpm = Math.round(entry.bpm);
          if (!Number.isFinite(bpm) || bpm < 25 || bpm > 250) continue;
          const id = `hc-hr-${entry.date}-${entry.time}`;
          const existingIdx = indexById.get(id);
          if (existingIdx !== undefined) {
            if (next[existingIdx].bpm !== bpm) {
              next[existingIdx] = { ...next[existingIdx], bpm };
              changed += 1;
            }
          } else {
            next.push({
              id,
              date: entry.date,
              time: entry.time,
              bpm,
              context: entry.context ?? 'resting',
              note: 'Synced from Health Connect',
            });
            indexById.set(id, next.length - 1);
            changed += 1;
          }
        }
        if (changed === 0) return prev;
        next.sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
        return { ...prev, heartRateLogs: next };
      });
      return changed;
    },
    []
  );

  const syncHealthConnectHrv = useCallback(
    (entries: HealthConnectHrvEntry[]): number => {
      if (!Array.isArray(entries) || entries.length === 0) return 0;
      let changed = 0;
      setState((prev) => {
        const next = [...prev.vitalLogs];
        const indexById = new Map(next.map((v, i) => [v.id, i]));
        for (const entry of entries) {
          if (!entry || typeof entry.date !== 'string') continue;
          const hrvMs = Math.round(entry.hrvMs);
          if (!Number.isFinite(hrvMs) || hrvMs < 5 || hrvMs > 300) continue;
          const id = `hc-hrv-${entry.date}`;
          const existingIdx = indexById.get(id);
          if (existingIdx !== undefined) {
            if (next[existingIdx].hrvMs !== hrvMs) {
              next[existingIdx] = { ...next[existingIdx], hrvMs };
              changed += 1;
            }
          } else {
            next.push({
              id,
              date: entry.date,
              time: entry.time || '06:30',
              hrvMs,
              note: 'Synced from Health Connect',
            });
            indexById.set(id, next.length - 1);
            changed += 1;
          }
        }
        if (changed === 0) return prev;
        next.sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
        return { ...prev, vitalLogs: next };
      });
      return changed;
    },
    []
  );

  const syncHealthConnectBloodPressure = useCallback(
    (entries: HealthConnectBloodPressureEntry[]): number => {
      if (!Array.isArray(entries) || entries.length === 0) return 0;
      let changed = 0;
      setState((prev) => {
        const next = [...prev.bloodPressureLogs];
        const indexById = new Map(next.map((b, i) => [b.id, i]));
        for (const entry of entries) {
          if (!entry || typeof entry.date !== 'string' || typeof entry.time !== 'string') continue;
          const systolic = Math.round(entry.systolic);
          const diastolic = Math.round(entry.diastolic);
          if (!Number.isFinite(systolic) || !Number.isFinite(diastolic)) continue;
          const id = `hc-bp-${entry.date}-${entry.time}`;
          const existingIdx = indexById.get(id);
          if (existingIdx !== undefined) {
            if (
              next[existingIdx].systolic !== systolic ||
              next[existingIdx].diastolic !== diastolic
            ) {
              next[existingIdx] = {
                ...next[existingIdx],
                systolic,
                diastolic,
                pulseBpm: entry.pulseBpm,
              };
              changed += 1;
            }
          } else {
            next.push({
              id,
              date: entry.date,
              time: entry.time,
              systolic,
              diastolic,
              pulseBpm: entry.pulseBpm,
              note: 'Synced from Health Connect',
            });
            indexById.set(id, next.length - 1);
            changed += 1;
          }
        }
        if (changed === 0) return prev;
        next.sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`));
        return { ...prev, bloodPressureLogs: next };
      });
      return changed;
    },
    []
  );

  const toggleConnectedApp = useCallback(
    (appId: string, enabled: boolean, syncMethod: ConnectedAppSyncMethod = 'health_connect') => {
      setState((prev) => {
        const existing = prev.connectedApps[appId];
        return {
          ...prev,
          connectedApps: {
            ...prev.connectedApps,
            [appId]: {
              enabled,
              syncMethod: existing?.syncMethod ?? syncMethod,
              ...(existing?.lastSyncedAt ? { lastSyncedAt: existing.lastSyncedAt } : {}),
            },
          },
        };
      });
    },
    []
  );

  const markAppSynced = useCallback(
    (
      appId: string,
      syncMethod: ConnectedAppSyncMethod = 'health_connect',
      syncedAt = new Date().toISOString()
    ) => {
      setState((prev) => {
        const existing = prev.connectedApps[appId];
        return {
          ...prev,
          connectedApps: {
            ...prev.connectedApps,
            [appId]: {
              enabled: existing?.enabled ?? true,
              syncMethod: existing?.syncMethod ?? syncMethod,
              lastSyncedAt: syncedAt,
            },
          },
        };
      });
    },
    []
  );

  const importWorkoutLogs = useCallback((newLogs: WorkoutLog[]): number => {
    if (!Array.isArray(newLogs) || newLogs.length === 0) return 0;
    let addedCount = 0;
    setState((prev) => {
      const existingIds = new Set(prev.logs.map((l) => l.id));
      const existingKeys = new Set(
        prev.logs.map((l) => `${l.planName.toLowerCase()}|${l.startedAt.slice(0, 16)}`)
      );
      const uniqueNew = newLogs.filter((l) => {
        if (!l || typeof l.id !== 'string') return false;
        const key = `${l.planName.toLowerCase()}|${l.startedAt.slice(0, 16)}`;
        if (existingIds.has(l.id) || existingKeys.has(key)) return false;
        existingIds.add(l.id);
        existingKeys.add(key);
        return true;
      });
      if (uniqueNew.length === 0) return prev;
      addedCount = uniqueNew.length;

      const nextLogs = [...uniqueNew, ...prev.logs].sort((a, b) =>
        b.completedAt.localeCompare(a.completedAt)
      );
      let updatedPRs = prev.exercisePRs;
      for (const log of uniqueNew) {
        updatedPRs = detectNewPRs(log, updatedPRs).updatedPRs;
      }
      const { unlocked } = evaluateAchievements(
        {
          logs: nextLogs,
          stepEntries: prev.stepEntries,
          outdoorRoutes: prev.outdoorRoutes,
          calorieLogs: prev.calorieLogs,
          exercisePRs: updatedPRs,
        },
        prev.unlockedAchievements
      );
      return {
        ...prev,
        logs: nextLogs,
        exercisePRs: updatedPRs,
        unlockedAchievements: unlocked,
      };
    });
    return addedCount;
  }, []);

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
      isActive: typeof input.isActive === 'boolean' ? input.isActive : true,
      scheduledDays: [...input.scheduledDays],
      warmupExercises: input.warmupExercises ? input.warmupExercises.map((pe) => ({ ...pe })) : undefined,
      cooldownExercises: input.cooldownExercises ? input.cooldownExercises.map((pe) => ({ ...pe })) : undefined,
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

  const runAutoBackupNow = useCallback((): { ok: boolean; savedAt: string } => {
    const savedAt = new Date().toISOString();
    try {
      const snapshot: FitnessState = {
        ...state,
        settings: {
          ...state.settings,
          lastAutoBackupAt: savedAt,
        },
      };
      window.localStorage.setItem(AUTO_BACKUP_STORAGE_KEY, JSON.stringify(snapshot));
      setHasAutoBackupSnapshot(true);
      setState((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          lastAutoBackupAt: savedAt,
        },
      }));
      return { ok: true, savedAt };
    } catch {
      return { ok: false, savedAt };
    }
  }, [state]);

  const restoreAutoBackup = useCallback((): { ok: boolean; error?: string } => {
    try {
      const raw = window.localStorage.getItem(AUTO_BACKUP_STORAGE_KEY);
      if (!raw) {
        return { ok: false, error: 'No automatic backup snapshot found yet.' };
      }
      return importData(raw);
    } catch {
      return { ok: false, error: 'Could not read automatic backup snapshot.' };
    }
  }, [importData]);

  const value = useMemo<FitnessContextValue>(
    () => ({
      exercises: state.exercises,
      plans: state.plans,
      routines: state.routines,
      logs: state.logs,
      settings: state.settings,
      bodyProfile: state.bodyProfile,
      weightEntries: state.weightEntries,
      savedMeals: state.savedMeals,
      calorieLogs: state.calorieLogs,
      stepEntries: state.stepEntries,
      cyclingEntries: state.cyclingEntries,
      outdoorRoutes: state.outdoorRoutes,
      bloodPressureLogs: state.bloodPressureLogs,
      heartRateLogs: state.heartRateLogs,
      sleepLogs: state.sleepLogs,
      vitalLogs: state.vitalLogs,
      waterLogs: state.waterLogs,
      connectedApps: state.connectedApps,
      exercisePRs: state.exercisePRs,
      unlockedAchievements: state.unlockedAchievements,
      seenAchievementIds: state.seenAchievementIds,
      favoriteExerciseIds: state.favoriteExerciseIds,
      programs,
      customPrograms: state.customPrograms,
      activeProgram: state.activeProgram,
      getExerciseById,
      getProgramById,
      createPlan,
      saveGeneratedPlans,
      updatePlan,
      renamePlan,
      togglePlanActive,
      deletePlan,
      duplicatePlan,
      importSharedPlan,
      createRoutine,
      updateRoutine,
      deleteRoutine,
      toggleRoutineActive,
      addExerciseToPlan,
      swapPlanExercise,
      markAchievementsSeen,
      logCycling,
      addCyclingDistance,
      deleteCyclingEntry,
      addBloodPressureLog,
      deleteBloodPressureLog,
      addHeartRateLog,
      deleteHeartRateLog,
      addSleepLog,
      deleteSleepLog,
      addVitalLog,
      deleteVitalLog,
      addWaterIntake,
      setWaterIntake,
      addOutdoorRoute,
      deleteOutdoorRoute,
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
      toggleFavoriteMeal,
      deleteSavedMeal,
      addCalorieLog,
      deleteCalorieLog,
      setStepsForDate,
      incrementStepsForDate,
      updateDailyStepTarget,
      syncHealthConnectSteps,
      syncHealthConnectWeight,
      syncHealthConnectNutrition,
      syncHealthConnectSleep,
      syncHealthConnectHeartRate,
      syncHealthConnectHrv,
      syncHealthConnectBloodPressure,
      toggleConnectedApp,
      markAppSynced,
      importWorkoutLogs,
      exportData,
      importData,
      resetData,
      hasAutoBackupSnapshot,
      runAutoBackupNow,
      restoreAutoBackup,
    }),
    [
      state,
      programs,
      getExerciseById,
      getProgramById,
      createPlan,
      saveGeneratedPlans,
      updatePlan,
      renamePlan,
      togglePlanActive,
      deletePlan,
      duplicatePlan,
      importSharedPlan,
      createRoutine,
      updateRoutine,
      deleteRoutine,
      toggleRoutineActive,
      addExerciseToPlan,
      swapPlanExercise,
      markAchievementsSeen,
      logCycling,
      addCyclingDistance,
      deleteCyclingEntry,
      addBloodPressureLog,
      deleteBloodPressureLog,
      addHeartRateLog,
      deleteHeartRateLog,
      addSleepLog,
      deleteSleepLog,
      addVitalLog,
      deleteVitalLog,
      addWaterIntake,
      setWaterIntake,
      addOutdoorRoute,
      deleteOutdoorRoute,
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
      toggleFavoriteMeal,
      deleteSavedMeal,
      addCalorieLog,
      deleteCalorieLog,
      setStepsForDate,
      incrementStepsForDate,
      updateDailyStepTarget,
      syncHealthConnectSteps,
      syncHealthConnectWeight,
      syncHealthConnectNutrition,
      syncHealthConnectSleep,
      syncHealthConnectHeartRate,
      syncHealthConnectHrv,
      syncHealthConnectBloodPressure,
      toggleConnectedApp,
      markAppSynced,
      importWorkoutLogs,
      exportData,
      importData,
      resetData,
      hasAutoBackupSnapshot,
      runAutoBackupNow,
      restoreAutoBackup,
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
