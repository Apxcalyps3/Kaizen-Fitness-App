import type { BiologicalSex, StepEntry } from '../types/workout';
import { getLocalDateKey, shiftDateKey } from './nutrition';

export interface StepCalendarDay {
  dateKey: string;
  dayOfMonth: number;
  inCurrentMonth: boolean;
  steps: number;
  goalMet: boolean;
  ratio: number;
}

/**
 * Builds a Monday-first month grid of step counts and goal-hit flags.
 */
export function buildStepCalendarDays(
  year: number,
  monthIndex0: number,
  stepEntries: StepEntry[],
  dailyTarget: number
): StepCalendarDay[] {
  const safeTarget = Math.max(1, Number.isFinite(dailyTarget) ? dailyTarget : 8000);
  const byDate = new Map<string, number>();
  for (const entry of stepEntries) {
    byDate.set(entry.date, Math.max(0, entry.steps));
  }

  const firstOfMonth = new Date(year, monthIndex0, 1);
  // Convert Sun=0..Sat=6 to Mon=0..Sun=6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: StepCalendarDay[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const dt = new Date(year, monthIndex0, 1 - startOffset + i);
    const dateKey = getLocalDateKey(dt);
    const steps = byDate.get(dateKey) ?? 0;
    cells.push({
      dateKey,
      dayOfMonth: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex0,
      steps,
      goalMet: steps >= safeTarget,
      ratio: Math.min(1, steps / safeTarget),
    });
  }
  return cells;
}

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
