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

export interface HealthConnectSleepSession {
  date: string; // YYYY-MM-DD (wake date)
  bedTime: string; // HH:mm
  wakeTime: string; // HH:mm
  durationMinutes: number;
  quality?: 1 | 2 | 3 | 4 | 5;
  source?: string;
}

export interface HealthConnectHeartRateEntry {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  bpm: number;
  context?: 'resting' | 'active' | 'post_workout' | 'morning';
  source?: string;
}

export interface HealthConnectHrvEntry {
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  hrvMs: number;
  source?: string;
}

export interface HealthConnectBloodPressureEntry {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  systolic: number;
  diastolic: number;
  pulseBpm?: number;
  source?: string;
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
  readSleepSessions?(options: {
    startDate: string;
    endDate: string;
  }): Promise<{ sessions: HealthConnectSleepSession[] }>;
  readRestingHeartRate?(options: {
    startDate: string;
    endDate: string;
  }): Promise<{ entries: HealthConnectHeartRateEntry[] }>;
  readHrvEntries?(options: {
    startDate: string;
    endDate: string;
  }): Promise<{ entries: HealthConnectHrvEntry[] }>;
  readBloodPressureEntries?(options: {
    startDate: string;
    endDate: string;
  }): Promise<{ entries: HealthConnectBloodPressureEntry[] }>;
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

const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function readSleepSessions(
  startDate: string,
  endDate: string
): Promise<HealthConnectSleepSession[]> {
  if (
    !isHealthConnectPlatform() ||
    typeof HealthConnectNativePlugin.readSleepSessions !== 'function'
  ) {
    return [];
  }
  try {
    const res = await HealthConnectNativePlugin.readSleepSessions({
      startDate,
      endDate,
    });
    if (!Array.isArray(res?.sessions)) return [];
    return res.sessions
      .filter(
        (s): s is HealthConnectSleepSession =>
          Boolean(s) &&
          typeof s.date === 'string' &&
          typeof s.bedTime === 'string' &&
          HHMM_RE.test(s.bedTime) &&
          typeof s.wakeTime === 'string' &&
          HHMM_RE.test(s.wakeTime) &&
          typeof s.durationMinutes === 'number' &&
          Number.isFinite(s.durationMinutes) &&
          s.durationMinutes > 0
      )
      .map((s) => {
        const rawQ = Number(s.quality);
        const quality: 1 | 2 | 3 | 4 | 5 | undefined =
          Number.isFinite(rawQ) && rawQ >= 1 && rawQ <= 5
            ? (Math.round(rawQ) as 1 | 2 | 3 | 4 | 5)
            : undefined;
        return {
          date: s.date,
          bedTime: s.bedTime,
          wakeTime: s.wakeTime,
          durationMinutes: Math.max(15, Math.min(1440, Math.round(s.durationMinutes))),
          quality,
          source: typeof s.source === 'string' ? s.source : undefined,
        };
      });
  } catch {
    return [];
  }
}

export async function fetchRecentSleepSessions(
  days = 14,
  todayKey = getLocalDateKey()
): Promise<HealthConnectSleepSession[]> {
  const keys = getLastNDateKeys(days, todayKey);
  if (keys.length === 0) return [];
  return readSleepSessions(keys[0], keys[keys.length - 1]);
}

export async function readRestingHeartRate(
  startDate: string,
  endDate: string
): Promise<HealthConnectHeartRateEntry[]> {
  if (
    !isHealthConnectPlatform() ||
    typeof HealthConnectNativePlugin.readRestingHeartRate !== 'function'
  ) {
    return [];
  }
  try {
    const res = await HealthConnectNativePlugin.readRestingHeartRate({
      startDate,
      endDate,
    });
    if (!Array.isArray(res?.entries)) return [];
    return res.entries
      .filter(
        (e): e is HealthConnectHeartRateEntry =>
          Boolean(e) &&
          typeof e.date === 'string' &&
          typeof e.time === 'string' &&
          HHMM_RE.test(e.time) &&
          typeof e.bpm === 'number' &&
          Number.isFinite(e.bpm) &&
          e.bpm >= 25 &&
          e.bpm <= 250
      )
      .map((e) => ({
        date: e.date,
        time: e.time,
        bpm: Math.round(e.bpm),
        context:
          e.context === 'resting' ||
          e.context === 'active' ||
          e.context === 'post_workout' ||
          e.context === 'morning'
            ? e.context
            : 'resting',
        source: typeof e.source === 'string' ? e.source : undefined,
      }));
  } catch {
    return [];
  }
}

export async function fetchRecentHeartRate(
  days = 14,
  todayKey = getLocalDateKey()
): Promise<HealthConnectHeartRateEntry[]> {
  const keys = getLastNDateKeys(days, todayKey);
  if (keys.length === 0) return [];
  return readRestingHeartRate(keys[0], keys[keys.length - 1]);
}

export async function readHrvEntries(
  startDate: string,
  endDate: string
): Promise<HealthConnectHrvEntry[]> {
  if (
    !isHealthConnectPlatform() ||
    typeof HealthConnectNativePlugin.readHrvEntries !== 'function'
  ) {
    return [];
  }
  try {
    const res = await HealthConnectNativePlugin.readHrvEntries({
      startDate,
      endDate,
    });
    if (!Array.isArray(res?.entries)) return [];
    return res.entries
      .filter(
        (e): e is HealthConnectHrvEntry =>
          Boolean(e) &&
          typeof e.date === 'string' &&
          typeof e.hrvMs === 'number' &&
          Number.isFinite(e.hrvMs) &&
          e.hrvMs >= 5 &&
          e.hrvMs <= 300
      )
      .map((e) => ({
        date: e.date,
        time: typeof e.time === 'string' && HHMM_RE.test(e.time) ? e.time : '06:30',
        hrvMs: Math.round(e.hrvMs),
        source: typeof e.source === 'string' ? e.source : undefined,
      }));
  } catch {
    return [];
  }
}

export async function fetchRecentHrv(
  days = 14,
  todayKey = getLocalDateKey()
): Promise<HealthConnectHrvEntry[]> {
  const keys = getLastNDateKeys(days, todayKey);
  if (keys.length === 0) return [];
  return readHrvEntries(keys[0], keys[keys.length - 1]);
}

export async function readBloodPressureEntries(
  startDate: string,
  endDate: string
): Promise<HealthConnectBloodPressureEntry[]> {
  if (
    !isHealthConnectPlatform() ||
    typeof HealthConnectNativePlugin.readBloodPressureEntries !== 'function'
  ) {
    return [];
  }
  try {
    const res = await HealthConnectNativePlugin.readBloodPressureEntries({
      startDate,
      endDate,
    });
    if (!Array.isArray(res?.entries)) return [];
    return res.entries
      .filter(
        (e): e is HealthConnectBloodPressureEntry =>
          Boolean(e) &&
          typeof e.date === 'string' &&
          typeof e.time === 'string' &&
          HHMM_RE.test(e.time) &&
          typeof e.systolic === 'number' &&
          Number.isFinite(e.systolic) &&
          e.systolic >= 50 &&
          e.systolic <= 300 &&
          typeof e.diastolic === 'number' &&
          Number.isFinite(e.diastolic) &&
          e.diastolic >= 30 &&
          e.diastolic <= 200
      )
      .map((e) => ({
        date: e.date,
        time: e.time,
        systolic: Math.round(e.systolic),
        diastolic: Math.round(e.diastolic),
        pulseBpm:
          typeof e.pulseBpm === 'number' &&
          Number.isFinite(e.pulseBpm) &&
          e.pulseBpm >= 25 &&
          e.pulseBpm <= 250
            ? Math.round(e.pulseBpm)
            : undefined,
        source: typeof e.source === 'string' ? e.source : undefined,
      }));
  } catch {
    return [];
  }
}

export async function fetchRecentBloodPressure(
  days = 14,
  todayKey = getLocalDateKey()
): Promise<HealthConnectBloodPressureEntry[]> {
  const keys = getLastNDateKeys(days, todayKey);
  if (keys.length === 0) return [];
  return readBloodPressureEntries(keys[0], keys[keys.length - 1]);
}
