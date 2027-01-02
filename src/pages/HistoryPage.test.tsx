import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, STARTER_EXERCISES } from '../data/exercises';
import { FitnessProvider, STORAGE_KEY } from '../store/useFitnessStore';
import { HistoryPage } from './HistoryPage';

const todayKey = new Date().toISOString().slice(0, 10);

function seedHistoryState() {
  const nowIso = new Date().toISOString();
  const payload = {
    exercises: STARTER_EXERCISES,
    plans: [],
    settings: DEFAULT_SETTINGS,
    logs: [
      {
        id: 'log-1',
        planId: 'plan-1',
        planName: 'Upper Strength',
        startedAt: nowIso,
        completedAt: nowIso,
        durationSeconds: 2400,
        caloriesBurned: 280,
        entries: [
          {
            exerciseId: 'ex-push-ups',
            exerciseName: 'Push-Ups',
            sets: [{ setNumber: 1, reps: '15', completed: true }],
          },
        ],
      },
    ],
    outdoorRoutes: [
      {
        id: 'route-1',
        name: 'Sunset Park Walk',
        activityType: 'walk',
        startedAt: nowIso,
        completedAt: nowIso,
        durationSeconds: 1800,
        distanceKm: 2.5,
        avgPaceMinPerKm: 12,
        caloriesBurned: 165,
        points: [
          { lat: 14.5995, lng: 120.9842, timestamp: Date.now() - 1800000 },
          { lat: 14.605, lng: 120.99, timestamp: Date.now() },
        ],
      },
    ],
    stepEntries: [
      {
        date: todayKey,
        steps: 9400,
        source: 'manual',
        updatedAt: nowIso,
      },
    ],
    cyclingEntries: [
      {
        date: todayKey,
        distanceKm: 14.2,
        durationMinutes: 42,
        avgSpeedKmh: 20.3,
        caloriesBurned: 390,
        source: 'gps',
        updatedAt: nowIso,
      },
    ],
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

describe('HistoryPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('shows empty state with no category filter tabs when nothing is logged', () => {
    render(
      <FitnessProvider>
        <HistoryPage />
      </FitnessProvider>
    );

    expect(screen.getByText('No history logged yet')).toBeInTheDocument();
    expect(
      screen.queryByRole('tablist', { name: 'History categories' })
    ).not.toBeInTheDocument();
  });

  it('shows workouts, GPS routes, daily steps, and daily cycling in a unified feed with filters', () => {
    seedHistoryState();

    render(
      <FitnessProvider>
        <HistoryPage />
      </FitnessProvider>
    );

    expect(screen.getByRole('tablist', { name: 'History categories' })).toBeInTheDocument();
    expect(screen.getByText('Last 7 Days')).toBeInTheDocument();
    expect(screen.getByText('Upper Strength')).toBeInTheDocument();
    expect(screen.getByText('Sunset Park Walk')).toBeInTheDocument();
    expect(screen.getByText('Daily Steps')).toBeInTheDocument();
    expect(screen.getByText('9,400')).toBeInTheDocument();
    expect(screen.getByText('Daily Cycling')).toBeInTheDocument();
    expect(screen.getByText('14.2 km')).toBeInTheDocument();

    // Filter to Steps & Cycling only
    fireEvent.click(screen.getByRole('tab', { name: 'Steps & Cycling' }));
    expect(screen.getByText('Steps (7 Days)')).toBeInTheDocument();
    expect(screen.getByText('Cycling (7 Days)')).toBeInTheDocument();
    expect(screen.queryByText('Upper Strength')).not.toBeInTheDocument();
    expect(screen.getByText('Sunset Park Walk')).toBeInTheDocument();
    expect(screen.getByText('Daily Steps')).toBeInTheDocument();
    expect(screen.getByText('Daily Cycling')).toBeInTheDocument();

    // Filter to Workouts only
    fireEvent.click(screen.getByRole('tab', { name: 'Workouts' }));
    expect(screen.getByText('Last 7 Days')).toBeInTheDocument();
    expect(screen.getByText('Upper Strength')).toBeInTheDocument();
    expect(screen.queryByText('Sunset Park Walk')).not.toBeInTheDocument();
    expect(screen.queryByText('Daily Steps')).not.toBeInTheDocument();
    expect(screen.queryByText('Daily Cycling')).not.toBeInTheDocument();

    // Switch back to All
    fireEvent.click(screen.getByRole('tab', { name: 'All' }));
    expect(screen.getByText('Upper Strength')).toBeInTheDocument();
    expect(screen.getByText('Daily Steps')).toBeInTheDocument();
    expect(screen.getByText('Daily Cycling')).toBeInTheDocument();
  });

  it('opens SavedRouteDetailModal when a tracked GPS route is clicked', () => {
    seedHistoryState();

    render(
      <FitnessProvider>
        <HistoryPage />
      </FitnessProvider>
    );

    fireEvent.click(screen.getByText('Sunset Park Walk'));
    expect(
      screen.getByRole('dialog', { name: 'Sunset Park Walk' })
    ).toBeInTheDocument();
  });
});
