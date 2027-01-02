import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ACHIEVEMENTS, detectNewPRs } from '../data/achievements';
import { STORAGE_KEY, FitnessProvider } from '../store/useFitnessStore';
import { HomePage } from '../pages/HomePage';
import { SettingsPage } from '../pages/SettingsPage';
import { ActiveWorkoutPage } from '../pages/ActiveWorkoutPage';
import type { WorkoutPlan } from '../types/workout';

const TEST_PLAN: WorkoutPlan = {
  id: 'plan-audit-test',
  name: 'Audit Test Workout',
  scheduledDays: [],
  exercises: [
    {
      id: 'pe-1',
      exerciseId: 'ex-bench-press',
      sets: 2,
      reps: '8',
      restSeconds: 60,
    },
  ],
};

describe('live audit fixes', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('excludes first 0 kg bodyweight baseline sets from NEW PR! and PR Breaker', () => {
    const firstBw = detectNewPRs(
      {
        completedAt: '2027-01-02T10:00:00.000Z',
        entries: [
          {
            exerciseId: 'ex-jump-squats',
            exerciseName: 'Jump Squats',
            sets: [{ setNumber: 1, reps: '12', weight: 0, completed: true }],
          },
        ],
      },
      {}
    );

    expect(firstBw.newPRExerciseIds).toEqual([]);
    const prBreaker = ACHIEVEMENTS.find((a) => a.id === 'ach-pr-breaker')!;
    expect(
      prBreaker.getProgress({
        logs: [],
        stepEntries: [],
        outdoorRoutes: [],
        calorieLogs: [],
        exercisePRs: firstBw.updatedPRs,
      })
    ).toBe(0);

    // Subsequent bodyweight rep improvement DOES celebrate a NEW PR
    const secondBw = detectNewPRs(
      {
        completedAt: '2027-01-03T10:00:00.000Z',
        entries: [
          {
            exerciseId: 'ex-jump-squats',
            exerciseName: 'Jump Squats',
            sets: [{ setNumber: 1, reps: '15', weight: 0, completed: true }],
          },
        ],
      },
      firstBw.updatedPRs
    );
    expect(secondBw.newPRExerciseIds).toEqual(['ex-jump-squats']);

    // Weighted baseline set DOES award PR & increment PR Breaker
    const firstWeighted = detectNewPRs(
      {
        completedAt: '2027-01-03T11:00:00.000Z',
        entries: [
          {
            exerciseId: 'ex-bench-press',
            exerciseName: 'Barbell Bench Press',
            sets: [{ setNumber: 1, reps: '8', weight: 60, completed: true }],
          },
        ],
      },
      secondBw.updatedPRs
    );
    expect(firstWeighted.newPRExerciseIds).toEqual(['ex-bench-press']);
    expect(
      prBreaker.getProgress({
        logs: [],
        stepEntries: [],
        outdoorRoutes: [],
        calorieLogs: [],
        exercisePRs: firstWeighted.updatedPRs,
      })
    ).toBe(1);
  });

  it('displays active daily calorie target on HomePage Calories tile even when stored target is 0', () => {
    const { unmount } = render(
      <FitnessProvider>
        <HomePage
          onStartWorkout={vi.fn()}
          onStartProgramDay={vi.fn()}
          onOpenProgram={vi.fn()}
          onOpenPlans={vi.fn()}
          onOpenBody={vi.fn()}
          onOpenHistory={vi.fn()}
        />
      </FitnessProvider>
    );

    expect(screen.getByText(/0g P · \/ 2,400 kcal/i)).toBeInTheDocument();
    unmount();

    // Corrupt/zero dailyCalorieTarget in storage should still fall back to 2,400 kcal
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        exercises: [],
        plans: [],
        logs: [],
        settings: { weightUnit: 'kg', defaultRestSeconds: 90, theme: 'dark' },
        bodyProfile: { dailyCalorieTarget: 0, dailyProteinTarget: 150 },
      })
    );
    render(
      <FitnessProvider>
        <HomePage
          onStartWorkout={vi.fn()}
          onStartProgramDay={vi.fn()}
          onOpenProgram={vi.fn()}
          onOpenPlans={vi.fn()}
          onOpenBody={vi.fn()}
          onOpenHistory={vi.fn()}
        />
      </FitnessProvider>
    );
    expect(screen.getByText(/0g P · \/ 2,400 kcal/i)).toBeInTheDocument();
  });

  it('dims out-of-month dates in HomePage Month view even when plans are scheduled', () => {
    const { container } = render(
      <FitnessProvider>
        <HomePage
          onStartWorkout={vi.fn()}
          onStartProgramDay={vi.fn()}
          onOpenProgram={vi.fn()}
          onOpenPlans={vi.fn()}
          onOpenBody={vi.fn()}
          onOpenHistory={vi.fn()}
        />
      </FitnessProvider>
    );

    // Toggle Week -> Month view
    const toggle = screen.getByRole('button', { name: /month/i });
    fireEvent.click(toggle);

    const outOfMonthCells = container.querySelectorAll('[data-out-of-month="true"]');
    expect(outOfMonthCells.length).toBeGreaterThan(0);
    for (const cell of outOfMonthCells) {
      expect(cell).toHaveClass('opacity-35');
      const innerSpan = cell.querySelector('span');
      expect(innerSpan?.className).toContain('text-slate-400');
    }
  });

  it('shows "Android Only" badge and disables Health Connect controls on web/PWA', () => {
    render(
      <FitnessProvider>
        <SettingsPage onOpenAboutHelp={vi.fn()} />
      </FitnessProvider>
    );

    expect(screen.getByText('Android Only')).toBeInTheDocument();
    expect(screen.queryByText('Android Only on Web')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sync now/i })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /manage connected apps/i })
    ).toBeDisabled();

    const switches = screen.getAllByRole('switch');
    // At least the 5 Health Connect switches are disabled
    const disabledSwitches = switches.filter((el) =>
      el.hasAttribute('disabled')
    );
    expect(disabledSwitches.length).toBeGreaterThanOrEqual(5);
  });

  it('prompts before finishing incomplete workout and persists Rest Timer in Guided mode', async () => {
    const onGoHome = vi.fn();
    render(
      <FitnessProvider>
        <ActiveWorkoutPage
          planId={TEST_PLAN.id}
          overridePlan={TEST_PLAN}
          onExit={vi.fn()}
          onGoHome={onGoHome}
          onGoHistory={vi.fn()}
        />
      </FitnessProvider>
    );

    // Complete 1 of 2 sets to start the rest timer
    const completeBtn = screen.getByRole('button', {
      name: /complete barbell bench press set 1/i,
    });
    fireEvent.click(completeBtn);

    await waitFor(() => {
      expect(screen.getByText('Rest Timer')).toBeInTheDocument();
    });

    // Switch to Guided mode -> Rest Timer stays visible
    fireEvent.click(screen.getByRole('tab', { name: /guided/i }));
    expect(screen.getByText('Rest Timer')).toBeInTheDocument();

    // Tap Finish with 1/2 sets done -> confirmation dialog appears
    fireEvent.click(screen.getByRole('button', { name: /^finish$/i }));
    expect(screen.getByText('Finish workout early?')).toBeInTheDocument();
    expect(screen.getByText(/1 of 2 sets completed/i)).toBeInTheDocument();

    // Confirm Finish & Save -> summary shows Back to Home button
    fireEvent.click(screen.getByRole('button', { name: /finish & save/i }));
    expect(screen.getByRole('button', { name: /back to home/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /back to home/i }));
    expect(onGoHome).toHaveBeenCalledTimes(1);
  });
});
