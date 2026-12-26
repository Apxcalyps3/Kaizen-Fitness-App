import { describe, expect, it } from 'vitest';
import type { PlannedExercise } from '../types/workout';
import {
  assignGroupLabels,
  linkAdjacentExercises,
  normalizeExerciseGroups,
  parsePyramidReps,
  summarizePlanFeatures,
  unlinkExerciseFromGroup,
} from './workoutStructure';

function pe(id: string, overrides: Partial<PlannedExercise> = {}): PlannedExercise {
  return {
    id,
    exerciseId: `ex-${id}`,
    sets: 3,
    reps: '10',
    restSeconds: 60,
    ...overrides,
  };
}

describe('workoutStructure utilities', () => {
  it('parses pyramid comma-separated rep targets and repeats last token if shorter', () => {
    expect(parsePyramidReps('12, 10, 8', 3)).toEqual(['12', '10', '8']);
    expect(parsePyramidReps('15, 12', 4)).toEqual(['15', '12', '12', '12']);
    expect(parsePyramidReps('', 2)).toEqual(['10', '10']);
  });

  it('links adjacent exercises into supersets (2) and circuits (3+) and normalizes orphans', () => {
    const base = [pe('1'), pe('2'), pe('3'), pe('4')];
    const linked2 = linkAdjacentExercises(base, 0, 1);
    expect(linked2[0].groupId).toBeTruthy();
    expect(linked2[0].groupId).toBe(linked2[1].groupId);
    expect(linked2[0].groupType).toBe('superset');
    expect(linked2[2].groupId).toBeUndefined();

    const linked3 = linkAdjacentExercises(linked2, 1, 2);
    expect(linked3[0].groupType).toBe('circuit');
    expect(linked3[1].groupType).toBe('circuit');
    expect(linked3[2].groupType).toBe('circuit');

    const unlinked = unlinkExerciseFromGroup(linked3, 2);
    expect(unlinked[0].groupType).toBe('superset');
    expect(unlinked[1].groupType).toBe('superset');
    expect(unlinked[2].groupId).toBeUndefined();

    const orphanFixed = normalizeExerciseGroups([pe('a', { groupId: 'g1', groupType: 'superset' })]);
    expect(orphanFixed[0].groupId).toBeUndefined();
    expect(orphanFixed[0].groupType).toBeUndefined();
  });

  it('assigns contiguous Superset/Circuit labels and sub-labels (A1/A2, B1/B2/B3)', () => {
    const list = [
      pe('1', { groupId: 'g1', groupType: 'superset' }),
      pe('2', { groupId: 'g1', groupType: 'superset' }),
      pe('3'),
      pe('4', { groupId: 'g2', groupType: 'circuit' }),
      pe('5', { groupId: 'g2', groupType: 'circuit' }),
      pe('6', { groupId: 'g2', groupType: 'circuit' }),
    ];
    const blocks = assignGroupLabels(list);
    expect(blocks).toHaveLength(3);
    expect(blocks[0].kind).toBe('group');
    if (blocks[0].kind === 'group') {
      expect(blocks[0].label).toBe('Superset A');
      expect(blocks[0].members.map((m) => m.subLabel)).toEqual(['A1', 'A2']);
    }
    expect(blocks[1].kind).toBe('single');
    expect(blocks[2].kind).toBe('group');
    if (blocks[2].kind === 'group') {
      expect(blocks[2].label).toBe('Circuit B');
      expect(blocks[2].members.map((m) => m.subLabel)).toEqual(['B1', 'B2', 'B3']);
    }
  });

  it('summarizes plan features cleanly', () => {
    const summary = summarizePlanFeatures([
      pe('1', { groupId: 'g1', groupType: 'superset', setStyle: 'standard' }),
      pe('2', { groupId: 'g1', groupType: 'superset', setStyle: 'dropset' }),
      pe('3', { setStyle: 'pyramid', reps: '12, 10, 8' }),
      pe('4', { setStyle: 'timed', workSeconds: 40 }),
    ]);
    expect(summary.hasSuperset).toBe(true);
    expect(summary.hasCircuit).toBe(false);
    expect(summary.specialStyles).toEqual(['dropset', 'pyramid', 'timed']);
  });
});
