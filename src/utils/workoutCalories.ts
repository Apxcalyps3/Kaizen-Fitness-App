import type { BodyProfile, WeightMode, WorkoutLogEntry } from '../types/workout';

/**
 * Computes effective external load in kg for a set, accounting for:
 * - Single (`total` / 1x) vs Paired (`per_hand` / 2x) dumbbell weight
 * - Optional wrist/ankle strap weight added (both sides = 2x strap? We treat strapWeightKg as total added strap weight entered by the user)
 */
export function computeEffectiveLoadKg(
  weight: number | undefined,
  weightMode: WeightMode = 'total',
  strapWeightKg?: number
): number {
  const base =
    typeof weight === 'number' && Number.isFinite(weight) && weight > 0
      ? weight
      : 0;
  const strap =
    typeof strapWeightKg === 'number' &&
    Number.isFinite(strapWeightKg) &&
    strapWeightKg > 0
      ? strapWeightKg
      : 0;
  const multiplied = weightMode === 'per_hand' ? base * 2 : base;
  return Math.round((multiplied + strap) * 100) / 100;
}

export interface CalorieEstimateInput {
  bodyWeightKg: number;
  durationSeconds: number;
  completedSets: number;
  totalSets?: number;
  totalLoadVolumeKg?: number;
  intensity?: 'low' | 'moderate' | 'vigorous';
  bodyProfile?: Pick<BodyProfile, 'sex' | 'age' | 'activityLevel'>;
}

/**
 * Estimates workout energy expenditure using METs adjusted for:
 * - Body weight & subtle BMR-derived sex/age scaling
 * - Work-to-rest density (completedSets per minute)
 * - External load volume bonus
 * Formula: kcal = MET * bodyWeightKg * hours * densityFactor + loadBonus
 */
export function estimateWorkoutCalories(input: CalorieEstimateInput): number {
  const weightKg = Math.max(
    35,
    Math.min(250, Number.isFinite(input.bodyWeightKg) ? input.bodyWeightKg : 70)
  );
  const safeDuration = Math.max(
    0,
    Number.isFinite(input.durationSeconds) ? input.durationSeconds : 0
  );
  if (safeDuration === 0 && input.completedSets === 0) return 0;

  const hours = safeDuration / 3600;
  const baseMet =
    input.intensity === 'vigorous'
      ? 6.8
      : input.intensity === 'low'
        ? 3.8
        : 5.2;

  const minutes = Math.max(1, safeDuration / 60);
  const setsPerMin = Math.max(0, input.completedSets) / minutes;
  // Active density modifier (rest-heavy ~0.25 sets/min -> 0.85, circuit ~1.0+ sets/min -> 1.25)
  const densityFactor = Math.max(0.8, Math.min(1.3, 0.78 + setsPerMin * 0.45));

  // Subtle biometric modifier from age/sex
  let bioFactor = 1.0;
  if (input.bodyProfile) {
    if (input.bodyProfile.sex === 'female') bioFactor *= 0.94;
    if (input.bodyProfile.age > 35) {
      const ageDelta = Math.min(35, input.bodyProfile.age - 35);
      bioFactor *= 1 - ageDelta * 0.002;
    }
  }

  const timeBasedKcal = baseMet * weightKg * hours * densityFactor * bioFactor;

  // Fallback minimum per completed set if workout duration timer hasn't ticked far
  const setFloorKcal = Math.max(0, input.completedSets) * (weightKg * 0.055);

  // Small mechanical work bonus for heavy external load
  const volumeKg = Math.max(0, input.totalLoadVolumeKg ?? 0);
  const loadBonusKcal = volumeKg * 0.0065;

  return Math.max(0, Math.round(Math.max(timeBasedKcal, setFloorKcal) + loadBonusKcal));
}

function parseRepCount(raw?: string): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  // Ignore timed entries like "45s" or "1:30"
  if (/^\d+\s*(?:s|sec|secs|m|min|mins)\b/i.test(trimmed) || /^\d+:\d+$/.test(trimmed)) {
    return 0;
  }
  const match = trimmed.match(/(\d+)/);
  if (!match) return 0;
  const n = parseInt(match[1], 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function computeEntriesVolumeKg(entries: WorkoutLogEntry[]): number {
  let total = 0;
  for (const entry of entries) {
    for (const set of entry.sets) {
      if (!set.completed) continue;
      const loadKg = computeEffectiveLoadKg(
        set.weight,
        set.weightMode,
        set.strapWeightKg
      );
      let reps = 0;
      if (set.isUnilateral && (set.repsLeft || set.repsRight)) {
        reps = parseRepCount(set.repsLeft) + parseRepCount(set.repsRight);
      } else {
        reps = parseRepCount(set.reps);
      }
      total += loadKg * reps;
    }
  }
  return Math.round(total * 10) / 10;
}
