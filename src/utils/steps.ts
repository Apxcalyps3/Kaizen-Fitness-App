import type { BiologicalSex } from '../types/workout';
import { shiftDateKey } from './nutrition';

export function estimateStrideMeters(heightCm: number, sex: BiologicalSex): number {
  if (!Number.isFinite(heightCm) || heightCm <= 0) {
    return 0.75;
  }
  const factor = sex === 'female' ? 0.413 : 0.415;
  return (heightCm * factor) / 100;
}

export function estimateStepDistanceKm(
  steps: number,
  heightCm: number,
  sex: BiologicalSex
): number {
  const safeSteps = Number.isFinite(steps) ? Math.max(0, steps) : 0;
  const stride = estimateStrideMeters(heightCm, sex);
  return Math.round(((safeSteps * stride) / 1000) * 100) / 100;
}

export function estimateStepCalories(steps: number, weightKg: number): number {
  const safeSteps = Number.isFinite(steps) ? Math.max(0, steps) : 0;
  const safeWeight = Number.isFinite(weightKg) && weightKg > 0 ? weightKg : 70;
  return Math.round((safeSteps * 0.04 * safeWeight) / 70);
}

export function getLastNDateKeys(n: number, endDateKey: string): string[] {
  const count = Math.max(0, Math.floor(n));
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    keys.push(shiftDateKey(endDateKey, -i));
  }
  return keys;
}
