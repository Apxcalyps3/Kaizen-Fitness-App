import { Capacitor, registerPlugin } from '@capacitor/core';
import { getLocalDateKey } from './nutrition';
import { getLastNDateKeys } from './steps';

export type HealthConnectAvailabilityStatus =
  | 'available'
  | 'update_required'
  | 'unavailable';

export interface HealthConnectStatus {
  available: boolean;
  status: HealthConnectAvailabilityStatus;
}

export interface HealthConnectDaySteps {
  date: string;
  steps: number;
}

interface HealthConnectNative {
  isAvailable(): Promise<HealthConnectStatus>;
  hasStepPermission(): Promise<{ granted: boolean }>;
  requestStepPermission(): Promise<{ granted: boolean }>;
  getStepsForRange(options: {
    startDate: string;
    endDate: string;
  }): Promise<{ days: HealthConnectDaySteps[] }>;
}

const HealthConnectNativePlugin = registerPlugin<HealthConnectNative>('HealthConnect');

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
