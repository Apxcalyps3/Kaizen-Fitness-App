import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ActiveExerciseState } from '../utils/guidedWorkout';
import { GuidedWorkoutPlayer } from './GuidedWorkoutPlayer';

const SAMPLE_ENTRIES: ActiveExerciseState[] = [
  {
    exerciseId: 'ex-push-ups',
    exerciseName: 'Push-Ups',
    formTip: 'Keep core braced.',
    primaryMuscles: ['chest'],
    restSeconds: 60,
    targetReps: '10',
    sets: [
      { setNumber: 1, reps: '10', completed: false },
      { setNumber: 2, reps: '10', completed: false },
    ],
  },
];

describe('GuidedWorkoutPlayer', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('anchors rest countdown to Date.now() so backgrounding does not stall the timer', () => {
    vi.useFakeTimers();
    const startMs = new Date('2027-01-02T12:00:00Z').getTime();
    vi.setSystemTime(startMs);

    const onMarkSetCompleted = vi.fn();
    const onFinish = vi.fn();

    render(
      <GuidedWorkoutPlayer
        entries={SAMPLE_ENTRIES}
        elapsedSeconds={0}
        weightUnit="kg"
        soundEnabled={false}
        hapticsEnabled={false}
        voiceEnabled={false}
        onToggleVoice={vi.fn()}
        restNotificationEnabled={false}
        onMarkSetCompleted={onMarkSetCompleted}
        onFinish={onFinish}
      />
    );

    // Start workout -> skip 3s Get Ready countdown -> enters playing work stage
    fireEvent.click(screen.getByRole('button', { name: /play guided workout/i }));
    fireEvent.click(screen.getByRole('button', { name: /skip countdown/i }));

    // Complete set 1 -> transitions to 60s rest stage (still playing)
    fireEvent.click(screen.getByRole('button', { name: /^done$/i }));
    expect(onMarkSetCompleted).toHaveBeenCalledWith(0, 0, true);
    expect(screen.getByText('Rest Period')).toBeInTheDocument();
    expect(screen.getByText('01:00')).toBeInTheDocument();

    // Simulate Safari backgrounding: wall clock jumps forward 35s while only 500ms of timers fire
    act(() => {
      vi.setSystemTime(startMs + 35_000);
      vi.advanceTimersByTime(500);
    });

    expect(screen.getByText('00:25')).toBeInTheDocument();

    // Shifting +15s adjusts the anchored end time cleanly
    fireEvent.click(screen.getByRole('button', { name: '+15s' }));
    expect(screen.getByText('00:40')).toBeInTheDocument();

    // Simulate tab becoming visible after another 20s without waiting for interval
    act(() => {
      vi.setSystemTime(startMs + 55_000);
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(screen.getByText('00:20')).toBeInTheDocument();
  });
});
