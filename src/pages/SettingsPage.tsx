import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Download,
  Mic,
  Moon,
  RotateCcw,
  Sun,
  Upload,
  Vibrate,
  Volume2,
} from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import { REST_PRESETS } from '../types/workout';
import {
  type NotificationPermissionState,
  getNotificationPermissionStatus,
  requestNotificationPermission,
  sendTestNotification,
} from '../utils/notifications';

export const SettingsPage: React.FC = () => {
  const { plans, settings, updateSettings, exportData, importData, resetData } =
    useFitnessStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notifPermission, setNotifPermission] =
    useState<NotificationPermissionState>('web_only');

  useEffect(() => {
    void getNotificationPermissionStatus().then(setNotifPermission);
  }, []);

  const scheduledPlansCount = plans.filter(
    (p) => p.scheduledDays.length > 0
  ).length;

  const handleToggleReminderSetting = async (
    key:
      | 'workoutRemindersEnabled'
      | 'restTimerNotificationEnabled'
      | 'dailyCheckInEnabled'
  ) => {
    const nextValue = !settings[key];
    updateSettings({ [key]: nextValue });
    if (nextValue && notifPermission !== 'granted' && notifPermission !== 'web_only') {
      const updated = await requestNotificationPermission();
      setNotifPermission(updated);
    }
  };

  const handleSendTestNotification = async () => {
    const result = await sendTestNotification();
    if (result.mode === 'native') {
      const updated = await getNotificationPermissionStatus();
      setNotifPermission(updated);
    }
    setStatusMessage({
      type: result.ok ? 'success' : 'error',
      text: result.message,
    });
  };

  const handleExport = () => {
    const json = exportData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kaizen-backup-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage({ type: 'success', text: 'Backup exported successfully.' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = importData(text);
      if (result.ok) {
        setStatusMessage({ type: 'success', text: 'Backup restored successfully!' });
      } else {
        setStatusMessage({
          type: 'error',
          text: result.error ?? 'Failed to import backup.',
        });
      }
    } catch {
      setStatusMessage({ type: 'error', text: 'Could not read the selected file.' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Settings</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Appearance, preferences & offline backup
        </p>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`p-3 rounded-xl text-xs font-medium border ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-300'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Appearance, Units & Rest */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Appearance
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Switch between light & dark mode
            </div>
          </div>
          <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-1">
            {([
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'light', label: 'Light', icon: Sun },
            ] as const).map(({ id, label, icon: Icon }) => {
              const active = settings.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateSettings({ theme: id })}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Weight Unit
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Default display across plans
            </div>
          </div>
          <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-1">
            {(['kg', 'lbs'] as const).map((unit) => {
              const active = settings.weightUnit === unit;
              return (
                <button
                  key={unit}
                  type="button"
                  onClick={() => updateSettings({ weightUnit: unit })}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {unit}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Default Rest Timer
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Applied when adding new exercises to a plan
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {REST_PRESETS.map((preset) => {
              const active = settings.defaultRestSeconds === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateSettings({ defaultRestSeconds: preset })}
                  className={`py-2 rounded-xl text-xs font-semibold border transition-colors min-h-[40px] ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {preset}s
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Timer Feedback */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800 shadow-xs">
        <button
          type="button"
          onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
          className="w-full p-4 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 text-left">
            <Volume2 className="h-5 w-5 text-emerald-800 dark:text-emerald-400 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Rest Timer Sound
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Play a chime when rest reaches 0:00
              </div>
            </div>
          </div>
          <div
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              settings.soundEnabled
                ? 'bg-emerald-800 dark:bg-emerald-600'
                : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                settings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => updateSettings({ hapticsEnabled: !settings.hapticsEnabled })}
          className="w-full p-4 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 text-left">
            <Vibrate className="h-5 w-5 text-emerald-800 dark:text-emerald-400 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Haptic Feedback
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Subtle vibration on Android when completing sets
              </div>
            </div>
          </div>
          <div
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              settings.hapticsEnabled
                ? 'bg-emerald-800 dark:bg-emerald-600'
                : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                settings.hapticsEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </div>
        </button>

        <button
          type="button"
          role="switch"
          aria-checked={settings.voiceEnabled}
          onClick={() => updateSettings({ voiceEnabled: !settings.voiceEnabled })}
          className="w-full p-4 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 text-left">
            <Mic className="h-5 w-5 text-emerald-800 dark:text-emerald-400 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Voice Coach
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Spoken exercise cues, rep counts & countdowns
              </div>
            </div>
          </div>
          <div
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              settings.voiceEnabled
                ? 'bg-emerald-800 dark:bg-emerald-600'
                : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                settings.voiceEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </div>
        </button>
      </div>

      {/* Notifications & Reminders */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="h-4.5 w-4.5 text-emerald-800 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                Notifications & Reminders
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                100% offline local alerts on Android
              </div>
            </div>
          </div>
          <span
            className={`shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
              notifPermission === 'granted'
                ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-300'
                : notifPermission === 'denied'
                  ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-300'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {notifPermission === 'granted'
              ? 'Granted'
              : notifPermission === 'denied'
                ? 'Off'
                : notifPermission === 'prompt'
                  ? 'Prompt'
                  : 'Web Mode'}
          </span>
        </div>

        {/* Workout Reminders */}
        <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={settings.workoutRemindersEnabled}
            onClick={() => handleToggleReminderSetting('workoutRemindersEnabled')}
            className="w-full flex items-center justify-between gap-3"
          >
            <div className="text-left">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Workout Reminders
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {scheduledPlansCount} scheduled plan
                {scheduledPlansCount === 1 ? '' : 's'}
              </div>
            </div>
            <div
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                settings.workoutRemindersEnabled
                  ? 'bg-emerald-800 dark:bg-emerald-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.workoutRemindersEnabled
                    ? 'translate-x-5'
                    : 'translate-x-0'
                }`}
              />
            </div>
          </button>

          {settings.workoutRemindersEnabled && (
            <div className="flex items-center justify-between gap-3 pl-0.5">
              <label
                htmlFor="workout-reminder-time"
                className="text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Reminder Time
              </label>
              <input
                id="workout-reminder-time"
                type="time"
                value={settings.workoutReminderTime}
                onChange={(e) =>
                  updateSettings({ workoutReminderTime: e.target.value })
                }
                className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
              />
            </div>
          )}
        </div>

        {/* Background Rest Timer Alert */}
        <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            role="switch"
            aria-checked={settings.restTimerNotificationEnabled}
            onClick={() =>
              handleToggleReminderSetting('restTimerNotificationEnabled')
            }
            className="w-full flex items-center justify-between gap-3"
          >
            <div className="text-left">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Background Rest Timer Alert
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Notify if the app is minimized during rest
              </div>
            </div>
            <div
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                settings.restTimerNotificationEnabled
                  ? 'bg-emerald-800 dark:bg-emerald-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.restTimerNotificationEnabled
                    ? 'translate-x-5'
                    : 'translate-x-0'
                }`}
              />
            </div>
          </button>
        </div>

        {/* Daily Check-In Reminder */}
        <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={settings.dailyCheckInEnabled}
            onClick={() => handleToggleReminderSetting('dailyCheckInEnabled')}
            className="w-full flex items-center justify-between gap-3"
          >
            <div className="text-left">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Daily Check-In Reminder
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Prompt to log weight, steps & meals
              </div>
            </div>
            <div
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                settings.dailyCheckInEnabled
                  ? 'bg-emerald-800 dark:bg-emerald-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.dailyCheckInEnabled
                    ? 'translate-x-5'
                    : 'translate-x-0'
                }`}
              />
            </div>
          </button>

          {settings.dailyCheckInEnabled && (
            <div className="flex items-center justify-between gap-3 pl-0.5">
              <label
                htmlFor="daily-checkin-time"
                className="text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Check-In Time
              </label>
              <input
                id="daily-checkin-time"
                type="time"
                value={settings.dailyCheckInTime}
                onChange={(e) =>
                  updateSettings({ dailyCheckInTime: e.target.value })
                }
                className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
              />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleSendTestNotification}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-xs font-bold text-emerald-900 dark:text-emerald-300 min-h-[42px] transition-colors"
        >
          <Bell className="h-3.5 w-3.5" />
          Send Test
        </button>
      </div>

      {/* Backup & Restore */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs">
        <div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            Backup & Restore
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Save your plans, custom exercises, and history as a JSON file
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-700/50 dark:hover:border-emerald-500/50 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 text-xs font-semibold text-slate-800 dark:text-white min-h-[44px]"
          >
            <Download className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-700/50 dark:hover:border-emerald-500/50 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 text-xs font-semibold text-slate-800 dark:text-white min-h-[44px]"
          >
            <Upload className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {/* Reset */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 text-xs font-semibold min-h-[44px]"
          >
            <RotateCcw className="h-4 w-4" />
            Reset App Data to Defaults
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-rose-600 dark:text-rose-300 text-center font-medium">
              This will restore starter plans and erase custom data & history.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200 min-h-[42px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  resetData();
                  setConfirmReset(false);
                  setStatusMessage({
                    type: 'success',
                    text: 'App reset to default starter data.',
                  });
                }}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold min-h-[42px]"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-center text-[11px] text-slate-400 dark:text-slate-500 pt-1">
        Kaizen v1.3.0 · 100% Offline-First
      </p>
    </div>
  );
};
