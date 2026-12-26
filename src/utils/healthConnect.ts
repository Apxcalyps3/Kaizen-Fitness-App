import { Capacitor, registerPlugin } from '@capacitor/core';
import { getLocalDateKey } from './nutrition';
import { getLastNDateKeys } from './steps';

export type HealthConnectAvailabilityStatus =
  | 'available'
  | 'update_required'
  | 'unavailable';

export type HealthConnectSyncCategory =
  | 'steps'
  | 'workouts'
  | 'weight'
  | 'nutrition';

export interface HealthConnectStatus {
  available: boolean;
  status: HealthConnectAvailabilityStatus;
}

export interface HealthConnectPermissionStatus {
  steps: boolean;
  workouts: boolean;
  weight: boolean;
  nutrition: boolean;
}

export interface HealthConnectDaySteps {
  date: string;
  steps: number;
}

export interface HealthConnectWeightEntry {
  date: string;
  weightKg: number;
  source?: string;
}

export interface HealthConnectNutritionDay {
  date: string;
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
}

export interface WriteWorkoutPayload {
  title: string;
  startedAt: string;
  completedAt: string;
  activeCalories?: number;
}

export interface WriteWeightPayload {
  date: string;
  weightKg: number;
}

export interface WriteNutritionPayload {
  name: string;
  date: string;
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
}

const EMPTY_PERMISSIONS: HealthConnectPermissionStatus = {
  steps: false,
  workouts: false,
  weight: false,
  nutrition: false,
};

interface HealthConnectNative {
  isAvailable(): Promise<HealthConnectStatus>;
  hasStepPermission(): Promise<{ granted: boolean }>;
  requestStepPermission(): Promise<{ granted: boolean }>;
  getPermissionStatus(): Promise<Partial<HealthConnectPermissionStatus>>;
  requestSyncPermissions(options: {
    categories: HealthConnectSyncCategory[];
  }): Promise<Partial<HealthConnectPermissionStatus>>;
  getStepsForRange(options: {
    startDate: string;
    endDate: string;
  }): Promise<{ days: HealthConnectDaySteps[] }>;
  writeWorkoutSession(payload: WriteWorkoutPayload): Promise<{ written: boolean }>;
  readWeightEntries(options: {
    startDate: string;
    endDate: string;
  }): Promise<{ entries: HealthConnectWeightEntry[] }>;
  writeWeightEntry(payload: WriteWeightPayload): Promise<{ written: boolean }>;
  readNutritionSummary(options: {
    startDate: string;
    endDate: string;
  }): Promise<{ days: HealthConnectNutritionDay[] }>;
  writeNutritionEntry(payload: WriteNutritionPayload): Promise<{ written: boolean }>;
  openHealthConnectSettings(): Promise<{ opened: boolean }>;
}

const HealthConnectNativePlugin = registerPlugin<HealthConnectNative>('HealthConnect');

export function parsePermissionStatus(raw: unknown): HealthConnectPermissionStatus {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_PERMISSIONS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    steps: Boolean(obj.steps),
    workouts: Boolean(obj.workouts),
    weight: Boolean(obj.weight),
    nutrition: Boolean(obj.nutrition),
  };
}

export function isHealthConnectPlatform(): boolean {
  return (
    Capacitor.getPlatform() === 'android' &&
    Capacitor.isPluginAvailable('HealthConnect')
  );
}

export async function getHealthConnectStatus(): Promise<HealthConnectStatus> {
  if (!isHealthConnectPlatform()) {
    return { available: false, status: 'unavailable' };
  }
  try {
    const res = await HealthConnectNativePlugin.isAvailable();
    const status: HealthConnectAvailabilityStatus =
      res.status === 'available' || res.status === 'update_required'
        ? res.status
        : 'unavailable';
    return { available: Boolean(res.available), status };
  } catch {
    return { available: false, status: 'unavailable' };
  }
}

export async function getPermissionStatus(): Promise<HealthConnectPermissionStatus> {
  if (!isHealthConnectPlatform()) return { ...EMPTY_PERMISSIONS };
  try {
    const res = await HealthConnectNativePlugin.getPermissionStatus();
    return parsePermissionStatus(res);
  } catch {
    return { ...EMPTY_PERMISSIONS };
  }
}

export async function requestSyncPermissions(
  categories: HealthConnectSyncCategory[]
): Promise<HealthConnectPermissionStatus> {
  if (!isHealthConnectPlatform()) return { ...EMPTY_PERMISSIONS };
  try {
    const res = await HealthConnectNativePlugin.requestSyncPermissions({
      categories,
    });
    return parsePermissionStatus(res);
  } catch {
    return { ...EMPTY_PERMISSIONS };
  }
}

export async function hasStepPermission(): Promise<boolean> {
  if (!isHealthConnectPlatform()) return false;
  try {
    const res = await HealthConnectNativePlugin.hasStepPermission();
    return Boolean(res?.granted);
  } catch {
    return false;
  }
}

export async function requestPermissions(): Promise<{ granted: boolean }> {
  if (!isHealthConnectPlatform()) return { granted: false };
  try {
    const res = await HealthConnectNativePlugin.requestStepPermission();
    return { granted: Boolean(res?.granted) };
  } catch {
    return { granted: false };
  }
}

export async function getStepsForRange(
  startDate: string,
  endDate: string
): Promise<HealthConnectDaySteps[]> {
  if (!isHealthConnectPlatform()) return [];
  try {
    const res = await HealthConnectNativePlugin.getStepsForRange({
      startDate,
      endDate,
    });
    if (!Array.isArray(res?.days)) return [];
    return res.days
      .filter(
        (d): d is HealthConnectDaySteps =>
          Boolean(d) &&
          typeof d.date === 'string' &&
          typeof d.steps === 'number' &&
          Number.isFinite(d.steps)
      )
      .map((d) => ({
        date: d.date,
        steps: Math.max(0, Math.round(d.steps)),
      }));
  } catch {
    return [];
  }
}

export async function fetchRecentSteps(
  days = 14,
  todayKey = getLocalDateKey()
): Promise<HealthConnectDaySteps[]> {
  const keys = getLastNDateKeys(days, todayKey);
  if (keys.length === 0) return [];
  return getStepsForRange(keys[0], keys[keys.length - 1]);
}

export async function writeWorkoutSession(
  payload: WriteWorkoutPayload
): Promise<boolean> {
  if (!isHealthConnectPlatform()) return false;
  try {
    const res = await HealthConnectNativePlugin.writeWorkoutSession(payload);
    return Boolean(res?.written);
  } catch {
    return false;
  }
}

export async function readWeightEntries(
  startDate: string,
  endDate: string
): Promise<HealthConnectWeightEntry[]> {
  if (!isHealthConnectPlatform()) return [];
  try {
    const res = await HealthConnectNativePlugin.readWeightEntries({
      startDate,
      endDate,
    });
    if (!Array.isArray(res?.entries)) return [];
    return res.entries
      .filter(
        (e): e is HealthConnectWeightEntry =>
          Boolean(e) &&
          typeof e.date === 'string' &&
          typeof e.weightKg === 'number' &&
          Number.isFinite(e.weightKg) &&
          e.weightKg > 0
      )
      .map((e) => ({
        date: e.date,
        weightKg: Math.round(e.weightKg * 10) / 10,
        source: typeof e.source === 'string' ? e.source : undefined,
      }));
  } catch {
    return [];
  }
}

export async function fetchRecentWeightEntries(
  days = 14,
  todayKey = getLocalDateKey()
): Promise<HealthConnectWeightEntry[]> {
  const keys = getLastNDateKeys(days, todayKey);
  if (keys.length === 0) return [];
  return readWeightEntries(keys[0], keys[keys.length - 1]);
}

export async function writeWeightEntry(
  payload: WriteWeightPayload
): Promise<boolean> {
  if (!isHealthConnectPlatform()) return false;
  if (!Number.isFinite(payload.weightKg) || payload.weightKg <= 0) return false;
  try {
    const res = await HealthConnectNativePlugin.writeWeightEntry(payload);
    return Boolean(res?.written);
  } catch {
    return false;
  }
}

export async function readNutritionSummary(
  startDate: string,
  endDate: string
): Promise<HealthConnectNutritionDay[]> {
  if (!isHealthConnectPlatform()) return [];
  try {
    const res = await HealthConnectNativePlugin.readNutritionSummary({
      startDate,
      endDate,
    });
    if (!Array.isArray(res?.days)) return [];
    return res.days
      .filter(
        (d): d is HealthConnectNutritionDay =>
          Boolean(d) &&
          typeof d.date === 'string' &&
          typeof d.calories === 'number' &&
          Number.isFinite(d.calories)
      )
      .map((d) => ({
        date: d.date,
        calories: Math.max(0, Math.round(d.calories)),
        protein: Math.max(0, Math.round((Number(d.protein) || 0) * 10) / 10),
        carbs:
          d.carbs !== undefined && Number.isFinite(d.carbs)
            ? Math.max(0, Math.round(d.carbs * 10) / 10)
            : undefined,
        fat:
          d.fat !== undefined && Number.isFinite(d.fat)
            ? Math.max(0, Math.round(d.fat * 10) / 10)
            : undefined,
      }));
  } catch {
    return [];
  }
}

export async function fetchRecentNutritionSummary(
  days = 14,
  todayKey = getLocalDateKey()
): Promise<HealthConnectNutritionDay[]> {
  const keys = getLastNDateKeys(days, todayKey);
  if (keys.length === 0) return [];
  return readNutritionSummary(keys[0], keys[keys.length - 1]);
}

export async function writeNutritionEntry(
  payload: WriteNutritionPayload
): Promise<boolean> {
  if (!isHealthConnectPlatform()) return false;
  try {
    const res = await HealthConnectNativePlugin.writeNutritionEntry(payload);
    return Boolean(res?.written);
  } catch {
    return false;
  }
}

export async function openHealthConnectSettings(): Promise<boolean> {
  if (!isHealthConnectPlatform()) return false;
  try {
    const res = await HealthConnectNativePlugin.openHealthConnectSettings();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}
