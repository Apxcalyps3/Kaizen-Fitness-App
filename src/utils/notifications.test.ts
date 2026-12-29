import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../data/exercises';
import type { WorkoutPlan } from '../types/workout';
import {
  DAILY_CHECKIN_ID,
  SLEEP_REMINDER_ID,
  WEEKDAY_TO_CAPACITOR_DAY,
  buildReminderScheduleSpecs,
  cancelRestCompleteNotification,
  getNotificationPermissionStatus,
  parseTimeHHMM,
  scheduleRestCompleteNotification,
  syncScheduledReminders,
} from './notifications';

const SAMPLE_PLANS: WorkoutPlan[] = [
  {
    id: 'plan-a',
    name: 'Upper Body',
    scheduledDays: ['Mon', 'Thu'],
    exercises: [],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'plan-b',
    name: 'Core Express',
    scheduledDays: ['Thu', 'Sun'],
    exercises: [],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 'plan-unscheduled',
    name: 'Bonus Day',
    scheduledDays: [],
    exercises: [],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

describe('notifications utilities', () => {
  it('parses valid HH:MM times and falls back cleanly on invalid input', () => {
    expect(parseTimeHHMM('07:30', 18, 0)).toEqual({ hour: 7, minute: 30 });
    expect(parseTimeHHMM('23:59', 18, 0)).toEqual({ hour: 23, minute: 59 });
    expect(parseTimeHHMM('invalid', 18, 15)).toEqual({ hour: 18, minute: 15 });
    expect(parseTimeHHMM('25:99', 20, 0)).toEqual({ hour: 20, minute: 0 });
  });

  it('groups scheduled plans per weekday with Capacitor weekday numbers and optional daily check-in', () => {
    expect(
      buildReminderScheduleSpecs(SAMPLE_PLANS, {
        workoutRemindersEnabled: false,
        workoutReminderTime: '18:00',
        dailyCheckInEnabled: false,
        dailyCheckInTime: '20:00',
      })
    ).toEqual([]);

    const specs = buildReminderScheduleSpecs(SAMPLE_PLANS, {
      workoutRemindersEnabled: true,
      workoutReminderTime: '17:45',
      dailyCheckInEnabled: true,
      dailyCheckInTime: '21:15',
      sleepReminderEnabled: true,
      sleepReminderTime: '22:30',
      sleepTargetHours: 8,
    });

    // Mon, Thu (grouped), Sun + Daily Check-In + Sleep Reminder = 5 notifications
    expect(specs).toHaveLength(5);

    const sleep = specs.find((s) => s.id === SLEEP_REMINDER_ID);
    expect(sleep?.hour).toBe(22);
    expect(sleep?.minute).toBe(30);
    expect(sleep?.body).toContain('8h');

    const mon = specs.find((s) => s.weekday === WEEKDAY_TO_CAPACITOR_DAY.Mon);
    expect(mon?.hour).toBe(17);
    expect(mon?.minute).toBe(45);
    expect(mon?.body).toContain('Upper Body');

    const thu = specs.find((s) => s.weekday === WEEKDAY_TO_CAPACITOR_DAY.Thu);
    expect(thu?.body).toContain('Upper Body');
    expect(thu?.body).toContain('Core Express');

    const sun = specs.find((s) => s.weekday === WEEKDAY_TO_CAPACITOR_DAY.Sun);
    expect(sun?.weekday).toBe(1);

    const checkIn = specs.find((s) => s.id === DAILY_CHECKIN_ID);
    expect(checkIn?.weekday).toBeUndefined();
    expect(checkIn?.hour).toBe(21);
    expect(checkIn?.minute).toBe(15);
  });

  it('falls back gracefully on web without throwing', async () => {
    await expect(getNotificationPermissionStatus()).resolves.toBe('web_only');

    const syncResult = await syncScheduledReminders(SAMPLE_PLANS, {
      ...DEFAULT_SETTINGS,
      workoutRemindersEnabled: true,
      dailyCheckInEnabled: true,
    });
    expect(syncResult.native).toBe(false);
    expect(syncResult.scheduledCount).toBe(4);

    await expect(
      scheduleRestCompleteNotification(60, 'Push-Ups')
    ).resolves.toBeUndefined();
    await expect(cancelRestCompleteNotification()).resolves.toBeUndefined();
  });
});
