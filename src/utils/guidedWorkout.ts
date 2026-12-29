import type {
  CompletedSet,
  ExerciseGroupType,
  ProgressionRule,
  SetStyle,
  TargetMuscle,
  TrainingFocus,
} from '../types/workout';

export interface ActiveExerciseState {
  exerciseId: string;
  exerciseName: string;
  formTip: string;
  formGifUrl?: string;
  primaryMuscles: TargetMuscle[];
  secondaryMuscles?: TargetMuscle[];
  restSeconds: number;
  targetReps: string;
  sets: CompletedSet[];
  groupId?: string;
  groupType?: ExerciseGroupType;
  groupLabel?: string;
  subLabel?: string;
  setStyle?: SetStyle;
  workSeconds?: number;
  skipped?: boolean;
  targetRir?: string;
  progressionRule?: ProgressionRule;
  trainingFocus?: TrainingFocus;
  loggedRir?: number;
}

export interface ParsedSetTarget {
  mode: 'timed' | 'reps';
  durationSeconds?: number;
  targetReps?: number;
  minReps?: number;
  maxReps?: number;
  raw: string;
}

export interface GuidedStage {
  stageIndex: number;
  type: 'work' | 'rest';
  entryIndex: number;
  setIndex: number;
  exerciseNumber: number; // 1-based
  totalExercises: number;
  setNumber: number; // 1-based
  totalSetsInExercise: number;
  exerciseId: string;
  exerciseName: string;
  formTip: string;
  formGifUrl?: string;
  primaryMuscles: TargetMuscle[];
  secondaryMuscles?: TargetMuscle[];
  reps: string;
  weight?: number;
  target: ParsedSetTarget;
  completed: boolean;
  restSeconds?: number;
  nextWorkStageIndex?: number;
}

export function parseSetTarget(reps: string): ParsedSetTarget {
  const raw = (reps ?? '').trim();
  if (!raw) {
    return { mode: 'reps', raw };
  }

  // MM:SS format (e.g. "1:30", "02:00")
  const mmssMatch = raw.match(/^(\d+):([0-5]?\d)$/);
  if (mmssMatch) {
    const mins = parseInt(mmssMatch[1], 10);
    const secs = parseInt(mmssMatch[2], 10);
    const durationSeconds = Math.max(1, mins * 60 + secs);
    return { mode: 'timed', durationSeconds, raw };
  }

  // Seconds format (e.g. "45s", "30 sec", "60 seconds")
  const secMatch = raw.match(/^(\d+(?:\.\d+)?)\s*(?:s|sec|secs|second|seconds)\b/i);
  if (secMatch) {
    const durationSeconds = Math.max(1, Math.round(parseFloat(secMatch[1])));
    return { mode: 'timed', durationSeconds, raw };
  }

  // Minutes format (e.g. "1m", "1.5 min", "2 minutes")
  const minMatch = raw.match(/^(\d+(?:\.\d+)?)\s*(?:m|min|mins|minute|minutes)\b/i);
  if (minMatch) {
    const durationSeconds = Math.max(1, Math.round(parseFloat(minMatch[1]) * 60));
    return { mode: 'timed', durationSeconds, raw };
  }

  // Rep range format (e.g. "8-12", "8–12")
  const rangeMatch = raw.match(/(\d+)\s*[-–—]\s*(\d+)/);
  if (rangeMatch) {
    const a = Math.max(1, parseInt(rangeMatch[1], 10));
    const b = Math.max(1, parseInt(rangeMatch[2], 10));
    const minReps = Math.min(a, b);
    const maxReps = Math.max(a, b);
    return {
      mode: 'reps',
      minReps,
      maxReps,
      targetReps: maxReps,
      raw,
    };
  }

  // Single numeric rep count (e.g. "10", "12 each")
  const numMatch = raw.match(/(\d+)/);
  if (numMatch) {
    const count = Math.max(1, parseInt(numMatch[1], 10));
    return {
      mode: 'reps',
      minReps: count,
      maxReps: count,
      targetReps: count,
      raw,
    };
  }

  // Unbounded text target (e.g. "AMRAP", "Max")
  return { mode: 'reps', raw };
}

export function buildGuidedStages(entries: ActiveExerciseState[]): GuidedStage[] {
  const stages: GuidedStage[] = [];
  const activeCount = entries.filter((e) => !e.skipped && e.sets.length > 0).length;
  const totalExercises = activeCount;

  // Determine the final active work set coordinates so we never append a trailing rest
  let lastWorkEntryIdx = -1;
  let lastWorkSetIdx = -1;
  entries.forEach((entry, eIdx) => {
    if (!entry.skipped && entry.sets.length > 0) {
      lastWorkEntryIdx = eIdx;
      lastWorkSetIdx = entry.sets.length - 1;
    }
  });

  let activeExerciseNumber = 0;
  entries.forEach((entry, entryIndex) => {
    if (entry.skipped || entry.sets.length === 0) return;
    activeExerciseNumber += 1;
    const totalSetsInExercise = entry.sets.length;
    entry.sets.forEach((set, setIndex) => {
      const target = parseSetTarget(set.reps || entry.targetReps);
      const isLastOverall =
        entryIndex === lastWorkEntryIdx && setIndex === lastWorkSetIdx;

      const workStage: GuidedStage = {
        stageIndex: stages.length,
        type: 'work',
        entryIndex,
        setIndex,
        exerciseNumber: activeExerciseNumber,
        totalExercises,
        setNumber: set.setNumber,
        totalSetsInExercise,
        exerciseId: entry.exerciseId,
        exerciseName: entry.exerciseName,
        formTip: entry.formTip,
        formGifUrl: entry.formGifUrl,
        primaryMuscles: entry.primaryMuscles,
        secondaryMuscles: entry.secondaryMuscles,
        reps: set.reps || entry.targetReps,
        weight: set.weight,
        target,
        completed: set.completed,
      };
      stages.push(workStage);

      if (!isLastOverall && entry.restSeconds > 0) {
        const restStage: GuidedStage = {
          stageIndex: stages.length,
          type: 'rest',
          entryIndex,
          setIndex,
          exerciseNumber: entryIndex + 1,
          totalExercises,
          setNumber: set.setNumber,
          totalSetsInExercise,
          exerciseId: entry.exerciseId,
          exerciseName: entry.exerciseName,
          formTip: entry.formTip,
          formGifUrl: entry.formGifUrl,
          primaryMuscles: entry.primaryMuscles,
          secondaryMuscles: entry.secondaryMuscles,
          reps: set.reps || entry.targetReps,
          weight: set.weight,
          target,
          completed: set.completed,
          restSeconds: entry.restSeconds,
          nextWorkStageIndex: stages.length + 1,
        };
        stages.push(restStage);
      }
    });
  });

  return stages;
}

export function findFirstIncompleteStageIndex(stages: GuidedStage[]): number {
  if (stages.length === 0) return 0;
  const idx = stages.findIndex((s) => s.type === 'work' && !s.completed);
  return idx >= 0 ? idx : Math.max(0, stages.length - 1);
}

export function getNextStageIndex(
  stages: GuidedStage[],
  currentIndex: number
): number | null {
  if (stages.length === 0) return null;
  const next = currentIndex + 1;
  return next < stages.length ? next : null;
}

export function getPrevStageIndex(
  stages: GuidedStage[],
  currentIndex: number
): number {
  if (stages.length === 0) return 0;
  return Math.max(0, currentIndex - 1);
}

export function getUpNextWorkStage(
  stages: GuidedStage[],
  currentIndex: number
): GuidedStage | null {
  if (stages.length === 0) return null;
  const current = stages[currentIndex];
  if (
    current &&
    typeof current.nextWorkStageIndex === 'number' &&
    current.nextWorkStageIndex < stages.length
  ) {
    const candidate = stages[current.nextWorkStageIndex];
    if (candidate && candidate.type === 'work') return candidate;
  }
  for (let i = Math.max(0, currentIndex + 1); i < stages.length; i += 1) {
    if (stages[i].type === 'work') return stages[i];
  }
  return null;
}
