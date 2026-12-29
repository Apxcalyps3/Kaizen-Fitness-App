import type {
  BodyProfile,
  CalorieLogEntry,
  Difficulty,
  Exercise,
  HeartRateLog,
  OutdoorRoute,
  SleepLog,
  VitalLog,
  WeightEntry,
  WorkoutPlan,
} from '../types/workout';
import type { ActiveExerciseState } from './guidedWorkout';
import { shiftDateKey } from './nutrition';
import { shiftRirString } from './workoutProgramming';

export type ReadinessStatus = 'green' | 'amber' | 'red' | 'no_data';

export interface ReadinessMetric {
  id: 'sleep' | 'rhr' | 'hrv' | 'protein';
  label: string;
  value: string;
  detail: string;
  status: 'green' | 'amber' | 'red';
}

export interface ReadinessGateResult {
  status: ReadinessStatus;
  headline: string;
  recommendation: string;
  metrics: ReadinessMetric[];
  hasData: boolean;
}

export interface ConcurrentInterferenceResult {
  level: 'none' | 'amber' | 'red';
  headline: string;
  recommendation: string;
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  const variance =
    values.reduce((acc, v) => acc + (v - m) * (v - m), 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Computes a transparent rolling 7-day biometric Readiness Gate directly from
 * Kaizen's existing logs (no opaque proprietary % score).
 */
export function evaluateReadinessGate(params: {
  sleepLogs: SleepLog[];
  heartRateLogs: HeartRateLog[];
  vitalLogs: VitalLog[];
  calorieLogs: CalorieLogEntry[];
  weightEntries: WeightEntry[];
  bodyProfile: BodyProfile;
  todayKey: string;
}): ReadinessGateResult {
  const {
    sleepLogs,
    heartRateLogs,
    vitalLogs,
    calorieLogs,
    weightEntries,
    bodyProfile,
    todayKey,
  } = params;

  const sevenAgo = shiftDateKey(todayKey, -6);
  const thirtyAgo = shiftDateKey(todayKey, -29);
  const metrics: ReadinessMetric[] = [];
  const notes: string[] = [];

  // 1. Sleep duration (latest night preferred, otherwise 7-day avg)
  const sleepIn7 = sleepLogs.filter(
    (s) => s.date >= sevenAgo && s.date <= todayKey && s.durationMinutes > 0
  );
  if (sleepIn7.length > 0) {
    const byDate = new Map<string, number>();
    for (const s of sleepIn7) {
      byDate.set(s.date, (byDate.get(s.date) ?? 0) + s.durationMinutes);
    }
    const sortedDates = [...byDate.keys()].sort();
    const latestDate = sortedDates[sortedDates.length - 1];
    const latestHours = (byDate.get(latestDate) ?? 0) / 60;
    const avgHours = mean([...byDate.values()].map((m) => m / 60));
    const checkHours = latestDate === todayKey ? latestHours : avgHours;

    let status: ReadinessMetric['status'] = 'green';
    let detail = 'Optimal recovery (7–9h)';
    if (checkHours <= 6) {
      status = 'red';
      detail = '≤6h — lift AM if possible & prioritize protein';
      notes.push('Short sleep: prefer AM lifting to blunt PM fatigue and hit your protein target.');
    } else if (checkHours < 7) {
      status = 'amber';
      detail = '6–7h — trim grind reps & stay crisp';
      notes.push('Borderline sleep (6–7h): leave an extra rep in reserve.');
    } else if (checkHours > 9.5) {
      status = 'green';
      detail = `${avgHours.toFixed(1)}h avg (athlete range)`;
    }

    metrics.push({
      id: 'sleep',
      label: 'Sleep',
      value: `${checkHours.toFixed(1)}h`,
      detail,
      status,
    });
  }

  // 2. Resting Heart Rate (7-day rolling vs. 30-day baseline)
  const restingHrs = heartRateLogs.filter(
    (h) =>
      (h.context === 'resting' || h.context === 'morning') &&
      h.bpm > 0 &&
      h.date >= thirtyAgo &&
      h.date <= todayKey
  );
  let rhrElevated = false;
  if (restingHrs.length >= 2) {
    const recent7 = restingHrs.filter((h) => h.date >= sevenAgo).map((h) => h.bpm);
    const baselinePool = restingHrs
      .filter((h) => h.date < sevenAgo)
      .map((h) => h.bpm);
    const baselineValues = baselinePool.length > 0 ? baselinePool : restingHrs.map((h) => h.bpm);
    if (recent7.length > 0 && baselineValues.length > 0) {
      const rhr7 = mean(recent7);
      const rhrBase = mean(baselineValues);
      const delta = rhr7 - rhrBase;
      let status: ReadinessMetric['status'] = 'green';
      let detail = `Within baseline (${delta >= 0 ? '+' : ''}${delta.toFixed(1)} bpm)`;
      if (delta >= 5) {
        status = 'red';
        rhrElevated = true;
        detail = `+${delta.toFixed(1)} bpm vs 30d baseline`;
        notes.push('Elevated resting HR (≥+5 bpm): screen for illness, heat, alcohol, or fatigue.');
      } else if (delta >= 3) {
        status = 'amber';
        rhrElevated = true;
        detail = `+${delta.toFixed(1)} bpm vs 30d baseline`;
        notes.push('Resting HR slightly elevated (+3–5 bpm): cap intensity today.');
      }
      metrics.push({
        id: 'rhr',
        label: 'RHR',
        value: `${Math.round(rhr7)} bpm`,
        detail,
        status,
      });
    }
  }

  // 3. Optional Nocturnal HRV (lnRMSSD vs. 30-day baseline SD)
  const hrvEntries = vitalLogs
    .filter(
      (v): v is VitalLog & { hrvMs: number } =>
        typeof v.hrvMs === 'number' &&
        v.hrvMs > 0 &&
        v.date >= thirtyAgo &&
        v.date <= todayKey
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  if (hrvEntries.length >= 2) {
    const recent7 = hrvEntries.filter((v) => v.date >= sevenAgo);
    const baselinePool = hrvEntries.filter((v) => v.date < sevenAgo);
    const baseLogs = (baselinePool.length >= 2 ? baselinePool : hrvEntries).map((v) =>
      Math.log(v.hrvMs)
    );
    const baseMean = mean(baseLogs);
    const baseSd = Math.max(0.05, stdDev(baseLogs));
    const latest = hrvEntries[hrvEntries.length - 1];
    const recentMeanLn =
      recent7.length > 0
        ? mean(recent7.map((v) => Math.log(v.hrvMs)))
        : Math.log(latest.hrvMs);
    const z7 = (recentMeanLn - baseMean) / baseSd;
    const zLatest = (Math.log(latest.hrvMs) - baseMean) / baseSd;

    let status: ReadinessMetric['status'] = 'green';
    let detail = `7d ${z7 >= 0 ? '+' : ''}${z7.toFixed(2)} SD vs 30d`;
    if ((z7 < -0.5 && rhrElevated) || z7 < -1.0) {
      status = 'red';
      detail = `Suppressed (${z7.toFixed(2)} SD${rhrElevated ? ' + high RHR' : ''})`;
      notes.push('Suppressed 7-day lnRMSSD: swap heavy axial load/HIIT for Zone 2 or light technique.');
    } else if (zLatest < -0.5 || z7 < -0.5) {
      status = 'amber';
      detail = `Dip (${Math.min(zLatest, z7).toFixed(2)} SD vs 30d)`;
      notes.push('HRV dip (< -0.5 SD): trim volume ~25% and cap grind reps.');
    }
    metrics.push({
      id: 'hrv',
      label: 'HRV',
      value: `${Math.round(latest.hrvMs)} ms`,
      detail,
      status,
    });
  }

  // 4. Protein & Age Status (g/kg/d)
  const latestWeightKg = weightEntries[0]?.weightKg ?? 0;
  const recentProteinByDay = new Map<string, number>();
  for (const c of calorieLogs) {
    if (c.date >= sevenAgo && c.date <= todayKey && c.protein >= 0) {
      recentProteinByDay.set(c.date, (recentProteinByDay.get(c.date) ?? 0) + c.protein);
    }
  }
  if (latestWeightKg > 0 && recentProteinByDay.size > 0) {
    const todayProtein = recentProteinByDay.get(todayKey);
    const avgDailyProtein =
      todayProtein !== undefined && todayProtein > 0
        ? todayProtein
        : mean([...recentProteinByDay.values()]);
    const gPerKg = avgDailyProtein / latestWeightKg;
    const isMaster = bodyProfile.age >= 35;
    const mealBolus = Math.min(40, Math.round(latestWeightKg * 0.4));

    let status: ReadinessMetric['status'] = 'green';
    let detail = `${gPerKg.toFixed(1)} g/kg/d (~${mealBolus}g/meal)`;
    if (gPerKg < 1.0) {
      status = 'red';
      detail = `Low (<1.0 g/kg/d) · aim ~${mealBolus}g/meal${isMaster ? ' (35+y priority)' : ''}`;
      notes.push(
        `Low protein intake (${gPerKg.toFixed(1)} g/kg/d): aim for ~${mealBolus}g/meal${isMaster ? ' to protect recovery at 35+ yrs' : ''}.`
      );
    } else if (gPerKg < 1.4) {
      status = 'amber';
      detail = `Moderate (${gPerKg.toFixed(1)} g/kg/d) · target ≥1.4`;
      notes.push(
        `Moderate protein (${gPerKg.toFixed(1)} g/kg/d): push toward ~${mealBolus}g/meal${isMaster ? ' (master lifter ≥35y)' : ''}.`
      );
    }
    metrics.push({
      id: 'protein',
      label: 'Protein',
      value: `${gPerKg.toFixed(1)} g/kg`,
      detail,
      status,
    });
  }

  if (metrics.length === 0) {
    return {
      status: 'no_data',
      headline: 'No biometric logs yet',
      recommendation:
        'Log sleep, resting HR, HRV, or protein in Body to unlock your daily Green / Amber / Red Readiness Gate.',
      metrics: [],
      hasData: false,
    };
  }

  const hasRed = metrics.some((m) => m.status === 'red');
  const hasAmber = metrics.some((m) => m.status === 'amber');
  const status: ReadinessStatus = hasRed ? 'red' : hasAmber ? 'amber' : 'green';

  if (status === 'green') {
    return {
      status,
      headline: 'Ready to Train',
      recommendation: 'All tracked baselines look solid — run your planned session as written.',
      metrics,
      hasData: true,
    };
  }
  if (status === 'amber') {
    return {
      status,
      headline: 'Amber Readiness · Trim Volume',
      recommendation:
        notes[0] ?? 'Trim volume ~25% and leave 1 extra rep in reserve today.',
      metrics,
      hasData: true,
    };
  }
  return {
    status,
    headline: 'Red Readiness · Recover or Go Light',
    recommendation:
      notes[0] ?? 'Swap to Zone 2 / recovery or run a light technique session (-40% volume).',
    metrics,
    hasData: true,
  };
}

function isLowerOrFullBodyPlan(
  plan: Pick<WorkoutPlan, 'name' | 'exercises'>,
  getExerciseById: (id: string) => Exercise | undefined
): boolean {
  const lowerName = plan.name.toLowerCase();
  if (/lower|leg|full body|full-body|squat|deadlift|hinge/.test(lowerName)) {
    return true;
  }
  let legCount = 0;
  for (const pe of plan.exercises) {
    if (getExerciseById(pe.exerciseId)?.muscleGroup === 'Legs') {
      legCount += 1;
    }
  }
  return legCount >= 2;
}

/**
 * Concurrent training interference guard based on Petré et al. (2021),
 * Huiberts et al. (2024), Schumann et al. (2022a), and Held et al. (2026).
 */
export function evaluateConcurrentInterference(params: {
  todayPlans: Array<Pick<WorkoutPlan, 'name' | 'exercises'>>;
  todayRoutes: OutdoorRoute[];
  bodyProfile: Pick<BodyProfile, 'sex'>;
  difficulty: Difficulty;
  getExerciseById: (id: string) => Exercise | undefined;
}): ConcurrentInterferenceResult {
  const { todayPlans, todayRoutes, bodyProfile, difficulty, getExerciseById } =
    params;

  if (difficulty === 'Beginner' || todayPlans.length === 0 || todayRoutes.length === 0) {
    return { level: 'none', headline: '', recommendation: '' };
  }

  const hasLowerBody = todayPlans.some((p) =>
    isLowerOrFullBodyPlan(p, getExerciseById)
  );
  if (!hasLowerBody) {
    return { level: 'none', headline: '', recommendation: '' };
  }

  const hasRun = todayRoutes.some((r) => r.activityType === 'run');
  const hasLowImpactCardio = todayRoutes.some(
    (r) => r.activityType === 'cycle' || r.activityType === 'hike'
  );

  if (hasRun) {
    const isMale = bodyProfile.sex === 'male';
    return {
      level: 'red',
      headline: isMale
        ? 'Concurrent Interference Alert (Run + Lower Body)'
        : 'Concurrent Spacing Tip (Run + Lower Body)',
      recommendation: isMale
        ? 'Trained males show stronger lower-body 1RM interference with same-day running. Separate sessions by ≥3 hours, lift before cardio, or prefer cycling/Zone 2 near leg days.'
        : 'Same-day running + lower-body lifting can blunt peak strength. Separate sessions by ≥3 hours, lift before cardio, or swap to cycling/low-impact Zone 2.',
    };
  }

  if (hasLowImpactCardio) {
    return {
      level: 'amber',
      headline: 'Cardio + Lower-Body Overlap',
      recommendation:
        'Separate today’s ride/hike and lower-body strength by ≥3 hours and lift first when possible to keep bar speed crisp.',
    };
  }

  return { level: 'none', headline: '', recommendation: '' };
}

/**
 * Non-destructive Amber trim: removes 1 set from multi-set exercises (>2 sets)
 * (~25% volume cut) and shifts target RIR by +1.
 */
export function applyAmberTrimToEntries(
  entries: ActiveExerciseState[]
): ActiveExerciseState[] {
  return entries.map((entry) => {
    const nextSets =
      entry.sets.length > 2 ? entry.sets.slice(0, entry.sets.length - 1) : entry.sets;
    return {
      ...entry,
      sets: nextSets,
      targetRir: shiftRirString(entry.targetRir ?? '1-2', 1),
    };
  });
}

/**
 * Non-destructive Red light session: trims ~40% of sets (floor 1–2 sets)
 * and shifts effort target to 3-4 RIR technique work.
 */
export function applyRedLightSessionToEntries(
  entries: ActiveExerciseState[]
): ActiveExerciseState[] {
  return entries.map((entry) => {
    const keepCount = Math.max(
      entry.sets.length >= 2 ? 2 : 1,
      Math.round(entry.sets.length * 0.6)
    );
    return {
      ...entry,
      sets: entry.sets.slice(0, keepCount),
      targetRir: '3-4',
    };
  });
}
