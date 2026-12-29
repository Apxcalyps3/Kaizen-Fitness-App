import { Capacitor } from '@capacitor/core';
import {
  LocalNotifications,
  type LocalNotificationSchema,
} from '@capacitor/local-notifications';
import type { AppSettings, WorkoutPlan } from '../types/workout';

export type NotificationPermissionState =
  | 'granted'
  | 'denied'
  | 'prompt'
  | 'web_only';

export const WORKOUT_REMINDER_IDS = [
  1001, 1002, 1003, 1004, 1005, 1006, 1007,
] as const;

export const WEEKDAY_TO_CAPACITOR_DAY: Record<string, number> = {
  Sun: 1,
  Mon: 2,
  Tue: 3,
  Wed: 4,
  Thu: 5,
  Fri: 6,
  Sat: 7,
};

const WEEKDAY_TO_NOTIFICATION_ID: Record<string, number> = {
  Sun: 1001,
  Mon: 1002,
  Tue: 1003,
  Wed: 1004,
  Thu: 1005,
  Fri: 1006,
  Sat: 1007,
};

export const DAILY_CHECKIN_ID = 2001;
export const REST_TIMER_NOTIFICATION_ID = 3001;
export const TEST_NOTIFICATION_ID = 3999;

export const REMINDERS_CHANNEL_ID = 'kaizen-reminders';
export const REST_TIMER_CHANNEL_ID = 'kaizen-rest-timer';

const HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTimeHHMM(
  timeStr: string,
  fallbackHour: number,
  fallbackMinute: number
): { hour: number; minute: number } {
  const match = HHMM_REGEX.exec((timeStr ?? '').trim());
  if (!match) {
    return { hour: fallbackHour, minute: fallbackMinute };
  }
  return {
    hour: Number(match[1]),
    minute: Number(match[2]),
  };
}

export interface ReminderScheduleSpec {
  id: number;
  title: string;
  body: string;
  weekday?: number;
  hour: number;
  minute: number;
  channelId: string;
}

export function buildReminderScheduleSpecs(
  plans: WorkoutPlan[],
  settings: Pick<
    AppSettings,
    | 'workoutRemindersEnabled'
    | 'workoutReminderTime'
    | 'dailyCheckInEnabled'
    | 'dailyCheckInTime'
  >
): ReminderScheduleSpec[] {
  const specs: ReminderScheduleSpec[] = [];

  if (settings.workoutRemindersEnabled) {
    const { hour, minute } = parseTimeHHMM(settings.workoutReminderTime, 18, 0);
    const plansByWeekday = new Map<string, string[]>();

    for (const plan of plans) {
      if (plan.isActive === false) continue;
      if (!Array.isArray(plan.scheduledDays) || plan.scheduledDays.length === 0) {
        continue;
      }
      for (const day of plan.scheduledDays) {
        if (!(day in WEEKDAY_TO_CAPACITOR_DAY)) continue;
        const list = plansByWeekday.get(day);
        if (list) {
          list.push(plan.name);
        } else {
          plansByWeekday.set(day, [plan.name]);
        }
      }
    }

    for (const [day, planNames] of plansByWeekday.entries()) {
      const id = WEEKDAY_TO_NOTIFICATION_ID[day];
      const weekday = WEEKDAY_TO_CAPACITOR_DAY[day];
      const body =
        planNames.length === 1
          ? `Time for ${planNames[0]}.`
          : `Scheduled today: ${planNames.join(' & ')}.`;

      specs.push({
        id,
        title: 'Kaizen Workout Reminder',
        body,
        weekday,
        hour,
        minute,
        channelId: REMINDERS_CHANNEL_ID,
      });
    }
  }

  if (settings.dailyCheckInEnabled) {
    const { hour, minute } = parseTimeHHMM(settings.dailyCheckInTime, 20, 0);
    specs.push({
      id: DAILY_CHECKIN_ID,
      title: 'Kaizen Daily Check-In',
      body: 'Log your weight, steps, and meals to keep your streak going.',
      hour,
      minute,
      channelId: REMINDERS_CHANNEL_ID,
    });
  }

  return specs;
}

export function isNativeNotificationsAvailable(): boolean {
  try {
    return (
      Capacitor.isNativePlatform() &&
      Capacitor.isPluginAvailable('LocalNotifications')
    );
  } catch {
    return false;
  }
}

export async function getNotificationPermissionStatus(): Promise<NotificationPermissionState> {
  if (!isNativeNotificationsAvailable()) {
    return 'web_only';
  }
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display === 'granted') return 'granted';
    if (status.display === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'prompt';
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (!isNativeNotificationsAvailable()) {
    return 'web_only';
  }
  try {
    const status = await LocalNotifications.requestPermissions();
    if (status.display === 'granted') return 'granted';
    if (status.display === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'denied';
  }
}

export async function ensureNotificationChannels(): Promise<void> {
  if (!isNativeNotificationsAvailable()) return;
  try {
    await LocalNotifications.createChannel({
      id: REMINDERS_CHANNEL_ID,
      name: 'Workout & Daily Reminders',
      description: 'Scheduled workout and daily check-in reminders',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
    await LocalNotifications.createChannel({
      id: REST_TIMER_CHANNEL_ID,
      name: 'Rest Timer Alerts',
      description: 'Alerts when a workout rest countdown completes',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
  } catch {
    // Channels already exist or unsupported platform.
  }
}

export async function syncScheduledReminders(
  plans: WorkoutPlan[],
  settings: AppSettings
): Promise<{ scheduledCount: number; native: boolean }> {
  const specs = buildReminderScheduleSpecs(plans, settings);
  if (!isNativeNotificationsAvailable()) {
    return { scheduledCount: specs.length, native: false };
  }

  try {
    await LocalNotifications.cancel({
      notifications: [
        ...WORKOUT_REMINDER_IDS.map((id) => ({ id })),
        { id: DAILY_CHECKIN_ID },
      ],
    });

    if (specs.length === 0) {
      return { scheduledCount: 0, native: true };
    }

    const permission = await getNotificationPermissionStatus();
    if (permission !== 'granted') {
      return { scheduledCount: 0, native: true };
    }

    await ensureNotificationChannels();

    const notifications: LocalNotificationSchema[] = specs.map((spec) => ({
      id: spec.id,
      title: spec.title,
      body: spec.body,
      channelId: spec.channelId,
      schedule: {
        on:
          spec.weekday !== undefined
            ? { weekday: spec.weekday, hour: spec.hour, minute: spec.minute }
            : { hour: spec.hour, minute: spec.minute },
        repeats: true,
        allowWhileIdle: true,
      },
    }));

    await LocalNotifications.schedule({ notifications });
    return { scheduledCount: notifications.length, native: true };
  } catch {
    return { scheduledCount: 0, native: true };
  }
}

export async function scheduleRestCompleteNotification(
  seconds: number,
  nextExerciseName?: string
): Promise<void> {
  if (!isNativeNotificationsAvailable() || seconds <= 0) return;

  try {
    await LocalNotifications.cancel({
      notifications: [{ id: REST_TIMER_NOTIFICATION_ID }],
    });
    const permission = await getNotificationPermissionStatus();
    if (permission !== 'granted') return;

    await ensureNotificationChannels();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: REST_TIMER_NOTIFICATION_ID,
          title: 'Rest Complete',
          body: nextExerciseName
            ? `Up next: ${nextExerciseName}`
            : 'Time for your next set!',
          channelId: REST_TIMER_CHANNEL_ID,
          schedule: {
            at: new Date(Date.now() + Math.max(1, Math.round(seconds)) * 1000),
            allowWhileIdle: true,
          },
        },
      ],
    });
  } catch {
    // Ignore safely.
  }
}

export async function cancelRestCompleteNotification(): Promise<void> {
  if (!isNativeNotificationsAvailable()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: REST_TIMER_NOTIFICATION_ID }],
    });
  } catch {
    // Ignore safely.
  }
}

export async function sendTestNotification(): Promise<{
  ok: boolean;
  mode: 'native' | 'browser' | 'toast';
  message: string;
}> {
  if (isNativeNotificationsAvailable()) {
    try {
      let permission = await getNotificationPermissionStatus();
      if (permission !== 'granted') {
        permission = await requestNotificationPermission();
      }
      if (permission !== 'granted') {
        return {
          ok: false,
          mode: 'native',
          message: 'Notification permission denied on device.',
        };
      }
      await ensureNotificationChannels();
      await LocalNotifications.schedule({
        notifications: [
          {
            id: TEST_NOTIFICATION_ID,
            title: 'Kaizen Test Alert',
            body: 'Workout reminders & rest alerts are ready!',
            channelId: REMINDERS_CHANNEL_ID,
            schedule: {
              at: new Date(Date.now() + 1000),
              allowWhileIdle: true,
            },
          },
        ],
      });
      return {
        ok: true,
        mode: 'native',
        message: 'Test notification sent!',
      };
    } catch {
      return {
        ok: false,
        mode: 'native',
        message: 'Could not send native test notification.',
      };
    }
  }

  try {
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      new Notification('Kaizen', {
        body: 'Reminders & rest alerts are working!',
      });
      return {
        ok: true,
        mode: 'browser',
        message: 'Browser test notification sent!',
      };
    }
  } catch {
    // Fall back to toast message below.
  }

  return {
    ok: true,
    mode: 'toast',
    message: 'Localhost preview: notifications work natively in the Android APK.',
  };
}
