import type { WeightUnit } from '../types/workout';

export interface PlateBreakdown {
  barWeight: number;
  targetWeight: number;
  achievedWeight: number;
  remainder: number;
  perSide: { weight: number; count: number }[];
}

const STANDARD_PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const;
const STANDARD_PLATES_LBS = [45, 35, 25, 10, 5, 2.5] as const;

export function getDefaultBarWeight(unit: WeightUnit): number {
  return unit === 'lbs' ? 45 : 20;
}

export function calculatePlatesPerSide(
  targetWeight: number,
  unit: WeightUnit,
  barWeight?: number
): PlateBreakdown {
  const bar =
    typeof barWeight === 'number' && Number.isFinite(barWeight) && barWeight >= 0
      ? barWeight
      : getDefaultBarWeight(unit);
  const safeTarget = Number.isFinite(targetWeight) ? Math.max(0, targetWeight) : 0;

  if (safeTarget <= bar) {
    return {
      barWeight: bar,
      targetWeight: safeTarget,
      achievedWeight: bar,
      remainder: 0,
      perSide: [],
    };
  }

  const plates = unit === 'lbs' ? STANDARD_PLATES_LBS : STANDARD_PLATES_KG;
  let sideRemaining = (safeTarget - bar) / 2;
  const perSide: { weight: number; count: number }[] = [];

  for (const plate of plates) {
    const count = Math.floor((sideRemaining + 1e-6) / plate);
    if (count > 0) {
      perSide.push({ weight: plate, count });
      sideRemaining = Math.max(0, sideRemaining - count * plate);
    }
  }

  const loadedPerSide = perSide.reduce((sum, p) => sum + p.weight * p.count, 0);
  const achievedWeight = Math.round((bar + loadedPerSide * 2) * 100) / 100;
  const remainder = Math.round(sideRemaining * 2 * 100) / 100;

  return {
    barWeight: bar,
    targetWeight: safeTarget,
    achievedWeight,
    remainder,
    perSide,
  };
}
