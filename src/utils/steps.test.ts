import { describe, expect, it } from 'vitest';
import {
  estimateStepCalories,
  estimateStepDistanceKm,
  estimateStrideMeters,
  getLastNDateKeys,
} from './steps';

describe('steps utilities', () => {
  it('estimates stride length and distance accurately', () => {
    expect(estimateStrideMeters(175, 'male')).toBeCloseTo(0.72625, 5);
    expect(estimateStrideMeters(0, 'female')).toBe(0.75);
    expect(estimateStepDistanceKm(10000, 175, 'male')).toBeCloseTo(7.26, 2);
    expect(estimateStepDistanceKm(-50, 175, 'male')).toBe(0);
  });

  it('estimates active calories from steps and body weight', () => {
    expect(estimateStepCalories(10000, 70)).toBe(400);
    expect(estimateStepCalories(10000, 0)).toBe(400);
    expect(estimateStepCalories(-100, 70)).toBe(0);
  });

  it('returns the last N date keys in chronological order across month boundaries', () => {
    expect(getLastNDateKeys(3, '2026-12-01')).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
    ]);
    expect(getLastNDateKeys(0, '2026-12-01')).toEqual([]);
  });
});
