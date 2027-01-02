import {
  DAYS_OF_WEEK,
  type BodyProfile,
  type CalorieLogEntry,
  type StepEntry,
  type WeightEntry,
  type WorkoutLog,
  type WorkoutPlan,
} from '../types/workout';
import { getLocalDateKey, shiftDateKey } from './nutrition';

export type WeekdayShort = (typeof DAYS_OF_WEEK)[number];

const JS_DAY_TO_WEEKDAY: Record<number, WeekdayShort> = {
  0: 'Sun',
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
};

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getWeekdayShort(dateKey: string): WeekdayShort {
  return JS_DAY_TO_WEEKDAY[parseDateKey(dateKey).getDay()];
}

export function getLogLocalDateKey(isoOrDateKey: string): string {
  if (DATE_KEY_PATTERN.test(isoOrDateKey)) {
    return isoOrDateKey;
  }
  const dt = new Date(isoOrDateKey);
  if (Number.isNaN(dt.getTime())) {
    return '';
  }
  return getLocalDateKey(dt);
}

export function getWeekDateKeys(anchorDateKey: string): string[] {
  const dt = parseDateKey(anchorDateKey);
  const day = dt.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const keys: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    keys.push(shiftDateKey(anchorDateKey, mondayOffset + i));
  }
  return keys;
}

export interface CalendarCell {
  dateKey: string;
  dayOfMonth: number;
  weekday: WeekdayShort;
  inCurrentMonth: boolean;
}

export function getMonthGridCells(year: number, monthIndex0: number): CalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex0, 1);
  const lastOfMonth = new Date(year, monthIndex0 + 1, 0);
  const firstDayOfWeek = firstOfMonth.getDay();
  const leadingDays = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
  const totalDaysInMonth = lastOfMonth.getDate();

  const totalRawCells = leadingDays + totalDaysInMonth;
  const totalCells = Math.ceil(totalRawCells / 7) * 7;

  const firstDateKey = getLocalDateKey(firstOfMonth);
  const gridStartKey = shiftDateKey(firstDateKey, -leadingDays);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const dateKey = shiftDateKey(gridStartKey, i);
    const dt = parseDateKey(dateKey);
    cells.push({
      dateKey,
      dayOfMonth: dt.getDate(),
      weekday: JS_DAY_TO_WEEKDAY[dt.getDay()],
      inCurrentMonth: dt.getFullYear() === year && dt.getMonth() === monthIndex0,
    });
  }
  return cells;
}

export interface DayActivitySummary {
  dateKey: string;
  weekday: WeekdayShort;
  completedWorkouts: WorkoutLog[];
  scheduledPlans: WorkoutPlan[];
  pendingScheduledPlans: WorkoutPlan[];
  steps: number;
  stepTarget: number;
  stepsGoalMet: boolean;
  calories: number;
  calorieTarget: number;
  protein: number;
  proteinTarget: number;
  carbs: number;
  fat: number;
  foodEntryCount: number;
  weightEntry: WeightEntry | null;
  hasWorkout: boolean;
  hasScheduledPlan: boolean;
  hasActivityMetric: boolean;
}

export interface ConsistencyStats {
  workoutsThisWeek: number;
  workoutsThisMonth: number;
  currentStreak: number;
}

export function calculateConsistencyStats(
  logs: WorkoutLog[],
  referenceDateKey: string
): ConsistencyStats {
  const weekSet = new Set(getWeekDateKeys(referenceDateKey));
  const monthPrefix = referenceDateKey.slice(0, 7);
  const workoutDays = new Set<string>();

  let workoutsThisWeek = 0;
  let workoutsThisMonth = 0;

  for (const log of logs) {
    const logDateKey = getLogLocalDateKey(log.completedAt);
    if (!logDateKey) continue;
    workoutDays.add(logDateKey);
    if (weekSet.has(logDateKey)) {
      workoutsThisWeek += 1;
    }
    if (logDateKey.startsWith(monthPrefix)) {
      workoutsThisMonth += 1;
    }
  }

  let currentStreak = 0;
  let cursor = referenceDateKey;
  if (!workoutDays.has(cursor)) {
    const yesterday = shiftDateKey(referenceDateKey, -1);
    if (workoutDays.has(yesterday)) {
      cursor = yesterday;
    } else {
      return { workoutsThisWeek, workoutsThisMonth, currentStreak: 0 };
    }
  }

  while (workoutDays.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  return { workoutsThisWeek, workoutsThisMonth, currentStreak };
}

export interface ActivityCalendarSource {
  plans: WorkoutPlan[];
  logs: WorkoutLog[];
  stepEntries: StepEntry[];
  calorieLogs: CalorieLogEntry[];
  weightEntries: WeightEntry[];
  bodyProfile: BodyProfile;
}

export interface ActivityCalendarIndex {
  getDaySummary: (dateKey: string) => DayActivitySummary;
  getConsistencyStats: (referenceDateKey: string) => ConsistencyStats;
  latestWeightEntry: WeightEntry | null;
}

interface CalorieTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  count: number;
}

export function buildActivityCalendarIndex(
  source: ActivityCalendarSource
): ActivityCalendarIndex {
  const logsByDate = new Map<string, WorkoutLog[]>();
  for (const log of source.logs) {
    const key = getLogLocalDateKey(log.completedAt);
    if (!key) continue;
    const list = logsByDate.get(key);
    if (list) {
      list.push(log);
    } else {
      logsByDate.set(key, [log]);
    }
  }

  const stepsByDate = new Map<string, number>();
  for (const entry of source.stepEntries) {
    stepsByDate.set(entry.date, Math.max(0, Math.round(entry.steps)));
  }

  const caloriesByDate = new Map<string, CalorieTotals>();
  for (const entry of source.calorieLogs) {
    const existing = caloriesByDate.get(entry.date) ?? {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      count: 0,
    };
    existing.calories += entry.calories;
    existing.protein = Math.round((existing.protein + entry.protein) * 10) / 10;
    existing.carbs = Math.round((existing.carbs + (entry.carbs ?? 0)) * 10) / 10;
    existing.fat = Math.round((existing.fat + (entry.fat ?? 0)) * 10) / 10;
    existing.count += 1;
    caloriesByDate.set(entry.date, existing);
  }

  const weightByDate = new Map<string, WeightEntry>();
  let latestWeightEntry: WeightEntry | null = null;
  for (const entry of source.weightEntries) {
    const existing = weightByDate.get(entry.date);
    if (!existing) {
      weightByDate.set(entry.date, entry);
    }
    if (!latestWeightEntry || entry.date > latestWeightEntry.date) {
      latestWeightEntry = entry;
    }
  }

  const stepTarget = source.bodyProfile.dailyStepTarget;
  const rawCalTarget = source.bodyProfile.dailyCalorieTarget;
  const calorieTarget =
    Number.isFinite(rawCalTarget) && rawCalTarget > 0
      ? Math.round(rawCalTarget)
      : 2400;
  const proteinTarget = source.bodyProfile.dailyProteinTarget;

  const getDaySummary = (dateKey: string): DayActivitySummary => {
    const weekday = getWeekdayShort(dateKey);
    const completedWorkouts = logsByDate.get(dateKey) ?? [];
    const completedPlanIds = new Set(completedWorkouts.map((log) => log.planId));
    const scheduledPlans = source.plans.filter(
      (plan) => plan.isActive !== false && plan.scheduledDays.includes(weekday)
    );
    const pendingScheduledPlans = scheduledPlans.filter(
      (plan) => !completedPlanIds.has(plan.id)
    );

    const steps = stepsByDate.get(dateKey) ?? 0;
    const stepsGoalMet = stepTarget > 0 && steps >= stepTarget;

    const nutrition = caloriesByDate.get(dateKey);
    const calories = nutrition ? Math.round(nutrition.calories) : 0;
    const protein = nutrition ? nutrition.protein : 0;
    const carbs = nutrition ? nutrition.carbs : 0;
    const fat = nutrition ? nutrition.fat : 0;
    const foodEntryCount = nutrition ? nutrition.count : 0;

    const weightEntry = weightByDate.get(dateKey) ?? null;

    return {
      dateKey,
      weekday,
      completedWorkouts,
      scheduledPlans,
      pendingScheduledPlans,
      steps,
      stepTarget,
      stepsGoalMet,
      calories,
      calorieTarget,
      protein,
      proteinTarget,
      carbs,
      fat,
      foodEntryCount,
      weightEntry,
      hasWorkout: completedWorkouts.length > 0,
      hasScheduledPlan: scheduledPlans.length > 0,
      hasActivityMetric: stepsGoalMet || foodEntryCount > 0 || weightEntry !== null,
    };
  };

  const getConsistencyStats = (referenceDateKey: string): ConsistencyStats =>
    calculateConsistencyStats(source.logs, referenceDateKey);

  return {
    getDaySummary,
    getConsistencyStats,
    latestWeightEntry,
  };
}
