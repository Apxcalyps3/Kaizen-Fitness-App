import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { STARTER_EXERCISES } from '../data/exercises';
import { ExerciseFormGif } from '../components/ExerciseFormGif';
import { matchBundledExerciseGif, normalizeExerciseKey } from './exerciseGifMatcher';

describe('exerciseGifMatcher', () => {
  it('has 100% 1:1 coverage between STARTER_EXERCISES formGifUrl and public/exercises/*.gif', () => {
    const publicDir = path.resolve(process.cwd(), 'public');
    for (const ex of STARTER_EXERCISES) {
      expect(ex.formGifUrl, `Missing formGifUrl on ${ex.id}`).toBeTruthy();
      const rel = ex.formGifUrl!.replace(/^\/+/, '');
      const fullPath = path.join(publicDir, rel);
      expect(fs.existsSync(fullPath), `Missing GIF file on disk: ${fullPath}`).toBe(true);
    }
  });

  it('normalizes singular/plural and punctuation variants cleanly', () => {
    expect(normalizeExerciseKey('Archer Pull Up')).toBe(
      normalizeExerciseKey('Archer Pull-Ups')
    );
    expect(normalizeExerciseKey('Pushups')).toBe(normalizeExerciseKey('Push-Up'));
    expect(normalizeExerciseKey('Bicycle Crunches')).toBe(
      normalizeExerciseKey('Bicycle Crunch')
    );
  });

  it('matches custom exercise names and curated aliases to bundled GIFs', () => {
    expect(matchBundledExerciseGif('Archer Pull Up')).toBe(
      '/exercises/ex-archer-pull-ups.gif'
    );
    expect(matchBundledExerciseGif('Air Bike')).toBe(
      '/exercises/ex-bicycle-crunches.gif'
    );
    expect(matchBundledExerciseGif('Assault Air Bike')).toBe(
      '/exercises/ex-assault-bike.gif'
    );
    expect(matchBundledExerciseGif('3/4 Sit-Up')).toBeUndefined();
    expect(matchBundledExerciseGif('Completely Unknown Movement')).toBeUndefined();
  });

  it('strips parenthetical and trailing qualifiers and matches push-up variants', () => {
    expect(matchBundledExerciseGif('Incline Push-Up (on box)')).toBe(
      '/exercises/ex-incline-push-ups.gif'
    );
    expect(matchBundledExerciseGif('Close-Grip Push-Up off a Dumbbell')).toBe(
      '/exercises/ex-diamond-push-ups.gif'
    );
    expect(matchBundledExerciseGif('Incline Push-Up Close-Grip')).toBe(
      '/exercises/ex-incline-push-ups.gif'
    );
    expect(matchBundledExerciseGif('Chest Tap Push-Up')).toBe(
      '/exercises/ex-clap-push-ups.gif'
    );
    expect(matchBundledExerciseGif('Modified Hindu Push-Up')).toBe(
      '/exercises/ex-push-ups.gif'
    );
    expect(matchBundledExerciseGif('Pike-To-Cobra Push-Up')).toBe(
      '/exercises/ex-push-ups.gif'
    );
  });

  it('falls back from a broken external URL to a matching bundled GIF in ExerciseFormGif', () => {
    const { container } = render(
      <ExerciseFormGif
        src="https://example.com/broken-archer.gif"
        alt="Archer Pull Up"
        size="thumbnail"
      />
    );

    const img = container.querySelector('img');
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', 'https://example.com/broken-archer.gif');

    // Simulate external image failure -> should switch to bundled GIF instead of placeholder
    if (img) fireEvent.error(img);
    const fallbackImg = container.querySelector('img');
    expect(fallbackImg).toBeInTheDocument();
    expect(fallbackImg?.getAttribute('src')).toContain('exercises/ex-archer-pull-ups.gif');
  });

  it('does not apply emerald hue-rotate filter to remote webp photos and sets referrerPolicy', () => {
    const { container } = render(
      <ExerciseFormGif
        src="https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/images/pike-push-up.webp"
        alt="Pike Push-Up"
        size="thumbnail"
      />
    );

    const img = container.querySelector('img');
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(img?.getAttribute('style') ?? '').not.toContain('hue-rotate');
  });
});
