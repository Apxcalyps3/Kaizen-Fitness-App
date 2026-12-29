import type { Exercise, TargetMuscle, WorkoutPlan } from '../types/workout';
import { classifyMovementPattern } from './workoutProgramming';

export type PlanClassification =
  | 'Push'
  | 'Pull'
  | 'Legs'
  | 'Upper Body'
  | 'Lower Body'
  | 'Full Body'
  | 'Core'
  | 'HIIT / Cardio'
  | 'Mobility';

export type PlanIntensity = 'Low' | 'Moderate' | 'High';

export interface PlanInsights {
  primaryMuscles: TargetMuscle[];
  secondaryMuscles: TargetMuscle[];
  classification: PlanClassification;
  intensity: PlanIntensity;
  topMuscleLabels: TargetMuscle[];
}

export function analyzePlanInsights(
  plan: Pick<WorkoutPlan, 'name' | 'exercises'>,
  getExerciseById: (id: string) => Exercise | undefined
): PlanInsights {
  const primaryCounts = new Map<TargetMuscle, number>();
  const secondarySet = new Set<TargetMuscle>();
  const exercises: Exercise[] = [];

  let pushHits = 0;
  let pullHits = 0;
  let legHits = 0;
  let coreHits = 0;
  let cardioHits = 0;
  let mobilityHits = 0;
  let diffScoreSum = 0;
  let totalSets = 0;
  let restSum = 0;
  let restCount = 0;

  for (const pe of plan.exercises) {
    const ex = getExerciseById(pe.exerciseId);
    totalSets += Math.max(0, pe.sets);
    if (Number.isFinite(pe.restSeconds)) {
      restSum += Math.max(0, pe.restSeconds);
      restCount += 1;
    }
    if (!ex) continue;
    exercises.push(ex);

    const diffVal =
      ex.difficulty === 'Advanced' ? 3 : ex.difficulty === 'Intermediate' ? 2 : 1;
    diffScoreSum += diffVal;

    for (const m of ex.primaryMuscles) {
      primaryCounts.set(m, (primaryCounts.get(m) ?? 0) + Math.max(1, pe.sets));
    }
    for (const m of ex.secondaryMuscles ?? []) {
      secondarySet.add(m);
    }

    const pattern = classifyMovementPattern(ex);
    if (pattern === 'mobility') mobilityHits += 1;
    else if (pattern === 'conditioning') cardioHits += 1;
    else if (pattern === 'core_stability') coreHits += 1;
    else if (pattern === 'horizontal_push' || pattern === 'vertical_push') pushHits += 1;
    else if (pattern === 'horizontal_pull' || pattern === 'vertical_pull') pullHits += 1;
    else if (pattern === 'knee_dominant' || pattern === 'hip_hinge' || pattern === 'unilateral_leg') {
      legHits += 1;
    }
  }

  const sortedPrimary = Array.from(primaryCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([m]) => m);
  const primarySet = new Set(sortedPrimary);
  const secondaryMuscles = Array.from(secondarySet).filter((m) => !primarySet.has(m));

  const n = Math.max(1, exercises.length);
  const nameLower = plan.name.toLowerCase();
  const hasUpper = pushHits + pullHits > 0;
  const hasLower = legHits > 0;

  let classification: PlanClassification = 'Full Body';
  if (mobilityHits / n >= 0.5 || /mobility|yoga|stretch|flexibility/.test(nameLower)) {
    classification = 'Mobility';
  } else if (cardioHits / n >= 0.45 || /hiit|tabata|cardio|conditioning/.test(nameLower)) {
    classification = 'HIIT / Cardio';
  } else if (coreHits / n >= 0.6) {
    classification = 'Core';
  } else if (hasUpper && hasLower) {
    classification = 'Full Body';
  } else if (hasLower && !hasUpper) {
    classification = coreHits >= 1 ? 'Lower Body' : 'Legs';
  } else if (pushHits >= 2 && pullHits === 0) {
    classification = 'Push';
  } else if (pullHits >= 2 && pushHits === 0) {
    classification = 'Pull';
  } else if (hasUpper) {
    classification = 'Upper Body';
  }

  // Intensity score combines average difficulty, total sets, average rest, and conditioning bias
  const avgDiff = exercises.length > 0 ? diffScoreSum / exercises.length : 1.5;
  const avgRest = restCount > 0 ? restSum / restCount : 60;
  let intensityScore = 0;

  if (totalSets >= 18) intensityScore += 2;
  else if (totalSets >= 11) intensityScore += 1;

  if (avgDiff >= 2.3) intensityScore += 2;
  else if (avgDiff >= 1.65) intensityScore += 1;

  if (avgRest > 0 && avgRest <= 45 && classification !== 'Mobility') intensityScore += 1.5;
  else if (avgRest <= 75 && classification !== 'Mobility') intensityScore += 0.5;

  if (classification === 'HIIT / Cardio') intensityScore += 1.5;
  if (classification === 'Mobility') intensityScore = Math.min(intensityScore, 1);

  const intensity: PlanIntensity =
    intensityScore >= 3.5 ? 'High' : intensityScore >= 1.8 ? 'Moderate' : 'Low';

  return {
    primaryMuscles: sortedPrimary,
    secondaryMuscles,
    classification,
    intensity,
    topMuscleLabels: sortedPrimary.slice(0, 3),
  };
}
