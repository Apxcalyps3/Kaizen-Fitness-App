import type {
  ExerciseGroupType,
  PlannedExercise,
  SetStyle,
} from '../types/workout';
import { generateId } from './feedback';

export function parsePyramidReps(reps: string, setsCount: number): string[] {
  const safeCount = Math.max(1, Math.floor(setsCount) || 1);
  const tokens = (reps ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (tokens.length === 0) {
    return Array.from({ length: safeCount }, () => '10');
  }
  return Array.from({ length: safeCount }, (_, i) =>
    i < tokens.length ? tokens[i] : tokens[tokens.length - 1]
  );
}

export interface SingleBlock<T> {
  kind: 'single';
  index: number;
  item: T;
}

export interface GroupMember<T> {
  index: number;
  subLabel: string;
  item: T;
}

export interface GroupBlock<T> {
  kind: 'group';
  groupId: string;
  groupType: ExerciseGroupType;
  letter: string;
  label: string;
  members: GroupMember<T>[];
}

export type StructureBlock<T> = SingleBlock<T> | GroupBlock<T>;

export function assignGroupLabels<
  T extends { groupId?: string; groupType?: ExerciseGroupType },
>(items: T[]): StructureBlock<T>[] {
  const blocks: StructureBlock<T>[] = [];
  let letterCode = 65; // 'A'

  let i = 0;
  while (i < items.length) {
    const current = items[i];
    if (!current.groupId) {
      blocks.push({ kind: 'single', index: i, item: current });
      i += 1;
      continue;
    }

    const gid = current.groupId;
    let end = i + 1;
    while (end < items.length && items[end].groupId === gid) {
      end += 1;
    }

    const count = end - i;
    if (count < 2) {
      // Orphaned single item renders as ungrouped
      blocks.push({ kind: 'single', index: i, item: current });
      i = end;
      continue;
    }

    const groupType: ExerciseGroupType = count >= 3 ? 'circuit' : 'superset';
    const letter = String.fromCharCode(Math.min(letterCode, 90));
    letterCode += 1;
    const label = groupType === 'circuit' ? `Circuit ${letter}` : `Superset ${letter}`;

    const members: GroupMember<T>[] = [];
    for (let j = i; j < end; j += 1) {
      members.push({
        index: j,
        subLabel: `${letter}${j - i + 1}`,
        item: items[j],
      });
    }

    blocks.push({
      kind: 'group',
      groupId: gid,
      groupType,
      letter,
      label,
      members,
    });
    i = end;
  }

  return blocks;
}

export function normalizeExerciseGroups(
  exercises: PlannedExercise[]
): PlannedExercise[] {
  const result = exercises.map((pe) => ({ ...pe }));
  let i = 0;
  while (i < result.length) {
    const gid = result[i].groupId;
    if (!gid) {
      if (result[i].groupType !== undefined) {
        delete result[i].groupType;
      }
      i += 1;
      continue;
    }
    let end = i + 1;
    while (end < result.length && result[end].groupId === gid) {
      end += 1;
    }
    const count = end - i;
    if (count < 2) {
      delete result[i].groupId;
      delete result[i].groupType;
    } else {
      const groupType: ExerciseGroupType = count >= 3 ? 'circuit' : 'superset';
      for (let j = i; j < end; j += 1) {
        result[j].groupType = groupType;
      }
    }
    i = end;
  }
  return result;
}

export function linkAdjacentExercises(
  exercises: PlannedExercise[],
  indexA: number,
  indexB: number
): PlannedExercise[] {
  const low = Math.min(indexA, indexB);
  const high = Math.max(indexA, indexB);
  if (low < 0 || high >= exercises.length || high - low !== 1) {
    return exercises;
  }

  const copy = exercises.map((pe) => ({ ...pe }));
  const groupA = copy[low].groupId;
  const groupB = copy[high].groupId;

  if (groupA && groupB && groupA === groupB) {
    return normalizeExerciseGroups(copy);
  }

  const targetGroupId = groupA || groupB || generateId('grp');
  const sourceGroupToMerge = groupA && groupB ? groupB : undefined;

  copy[low].groupId = targetGroupId;
  copy[high].groupId = targetGroupId;

  if (sourceGroupToMerge) {
    for (let i = 0; i < copy.length; i += 1) {
      if (copy[i].groupId === sourceGroupToMerge) {
        copy[i].groupId = targetGroupId;
      }
    }
  }

  return normalizeExerciseGroups(copy);
}

export function unlinkExerciseFromGroup(
  exercises: PlannedExercise[],
  index: number
): PlannedExercise[] {
  if (index < 0 || index >= exercises.length) return exercises;
  const copy = exercises.map((pe) => ({ ...pe }));
  delete copy[index].groupId;
  delete copy[index].groupType;
  return normalizeExerciseGroups(copy);
}

export function summarizePlanFeatures(exercises: PlannedExercise[]): {
  hasSuperset: boolean;
  hasCircuit: boolean;
  specialStyles: SetStyle[];
} {
  const blocks = assignGroupLabels(exercises);
  let hasSuperset = false;
  let hasCircuit = false;
  for (const b of blocks) {
    if (b.kind === 'group') {
      if (b.groupType === 'superset') hasSuperset = true;
      if (b.groupType === 'circuit') hasCircuit = true;
    }
  }
  const styleSet = new Set<SetStyle>();
  for (const pe of exercises) {
    if (pe.setStyle && pe.setStyle !== 'standard') {
      styleSet.add(pe.setStyle);
    }
  }
  return {
    hasSuperset,
    hasCircuit,
    specialStyles: Array.from(styleSet),
  };
}
