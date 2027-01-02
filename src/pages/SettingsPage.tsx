import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  Layers,
  Mic,
  Moon,
  RefreshCw,
  RotateCcw,
  Sun,
  Upload,
  Vibrate,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import {
  EQUIPMENT_LIST,
  REST_PRESETS,
  type ConnectedAppSyncMethod,
  type MusicAppOption,
  type TimeFormat,
  type VoiceGender,
} from '../types/workout';
import {
  type HealthConnectPermissionStatus,
  type HealthConnectStatus,
  type HealthConnectSyncCategory,
  fetchRecentBloodPressure,
  fetchRecentHeartRate,
  fetchRecentHrv,
  fetchRecentNutritionSummary,
  fetchRecentSleepSessions,
  fetchRecentSteps,
  fetchRecentWeightEntries,
  getHealthConnectStatus,
  getPermissionStatus,
  isHealthConnectPlatform,
  openHealthConnectSettings,
  requestSyncPermissions,
} from '../utils/healthConnect';
import {
  type NotificationPermissionState,
  getNotificationPermissionStatus,
  requestNotificationPermission,
} from '../utils/notifications';
import { STRAVA_UPLOAD_URL } from '../utils/stravaExport';
import { type ParseWorkoutCsvResult, parseWorkoutCsv } from '../utils/workoutImport';
import { formatLoggedTime } from '../utils/deviceStatus';
import {
  APP_VERSION_LABEL,
  GITHUB_RELEASES_URL,
  type UpdateCheckResult,
  checkForAppUpdate,
  formatLastChecked,
  getCachedUpdateCheck,
} from '../utils/appUpdater';
import { isNativeApp } from '../utils/pwa';

interface IntegrationAppDef {
  id: string;
  name: string;
  syncMethod: ConnectedAppSyncMethod;
  badge: string;
  description: string;
}

interface IntegrationCategoryDef {
  id: string;
  title: string;
  apps: IntegrationAppDef[];
}

const INTEGRATION_CATEGORIES: IntegrationCategoryDef[] = [
  {
    id: 'cardio_outdoor',
    title: 'Cardio & Outdoor',
    apps: [
      {
        id: 'strava',
        name: 'Strava',
        syncMethod: 'file_export',
        badge: 'GPX / TCX · Health Connect',
        description: 'Export GPX/TCX from saved routes or auto-sync via Health Connect.',
      },
      {
        id: 'garmin',
        name: 'Garmin Connect',
        syncMethod: 'file_export',
        badge: 'GPX / TCX Export',
        description: 'Upload Kaizen TCX/GPX files or share vitals via Health Connect.',
      },
      {
        id: 'komoot',
        name: 'Komoot',
        syncMethod: 'file_export',
        badge: 'GPX / TCX Export',
        description: 'Export outdoor routes as GPX to plan and review trails.',
      },
      {
        id: 'alltrails',
        name: 'AllTrails',
        syncMethod: 'file_export',
        badge: 'GPX / TCX Export',
        description: 'Export hikes and trail runs as GPX files offline.',
      },
      {
        id: 'nike_run_club',
        name: 'Nike Run Club',
        syncMethod: 'health_connect',
        badge: 'via Health Connect',
        description: 'Sync running sessions and steps through Android Health Connect.',
      },
      {
        id: 'intervals_runalyze',
        name: 'Intervals.icu / Runalyze',
        syncMethod: 'file_export',
        badge: 'GPX / TCX Export',
        description: 'Export TCX/GPX activities for load and endurance analysis.',
      },
    ],
  },
  {
    id: 'wearables_readiness',
    title: 'Wearables & Readiness',
    apps: [
      {
        id: 'samsung_health',
        name: 'Samsung Health',
        syncMethod: 'health_connect',
        badge: 'via Health Connect',
        description: 'Sync steps, sleep, resting HR, HRV & workouts.',
      },
      {
        id: 'oura',
        name: 'Oura',
        syncMethod: 'health_connect',
        badge: 'via Health Connect',
        description: 'Pull sleep duration, resting HR & nocturnal HRV for Readiness.',
      },
      {
        id: 'whoop',
        name: 'WHOOP',
        syncMethod: 'health_connect',
        badge: 'via Health Connect',
        description: 'Pull sleep & HRV recovery data through Health Connect.',
      },
      {
        id: 'fitbit_google_fit',
        name: 'Fitbit / Google Fit',
        syncMethod: 'health_connect',
        badge: 'via Health Connect',
        description: 'Two-way steps, weight, sleep & heart rate via Health Connect.',
      },
      {
        id: 'polar_zepp',
        name: 'Polar / Zepp',
        syncMethod: 'health_connect',
        badge: 'via Health Connect',
        description: 'Pull sleep, resting HR & workouts via Health Connect.',
      },
    ],
  },
  {
    id: 'smart_scales',
    title: 'Smart Scales',
    apps: [
      {
        id: 'withings',
        name: 'Withings',
        syncMethod: 'health_connect',
        badge: 'via Health Connect',
        description: 'Sync body weight & blood pressure measurements.',
      },
      {
        id: 'renpho',
        name: 'Renpho',
        syncMethod: 'health_connect',
        badge: 'via Health Connect',
        description: 'Pull daily weigh-ins through Health Connect.',
      },
      {
        id: 'xiaomi_mi_fitness',
        name: 'Xiaomi Mi Fitness',
        syncMethod: 'health_connect',
        badge: 'via Health Connect',
        description: 'Sync weight, steps & sleep via Health Connect.',
      },
    ],
  },
  {
    id: 'nutrition_lifting',
    title: 'Nutrition & Lifting Logs',
    apps: [
      {
        id: 'cronometer',
        name: 'Cronometer',
        syncMethod: 'health_connect',
        badge: 'via Health Connect',
        description: 'Share daily calories, protein, carbs & fat.',
      },
      {
        id: 'myfitnesspal',
        name: 'MyFitnessPal',
        syncMethod: 'health_connect',
        badge: 'via Health Connect',
        description: 'Sync daily nutrition summaries via Health Connect.',
      },
      {
        id: 'macrofactor',
        name: 'MacroFactor',
        syncMethod: 'health_connect',
        badge: 'via Health Connect',
        description: 'Pull nutrition logs & weight trends via Health Connect.',
      },
      {
        id: 'strong_hevy',
        name: 'Strong / Hevy',
        syncMethod: 'csv_import',
        badge: 'CSV Import',
        description: 'Import historical workout logs offline from Strong or Hevy CSV exports.',
      },
    ],
  },
];

function formatDateTimeWithPref(iso: string | undefined, timeFormat: TimeFormat): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const datePart = dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const timePart = formatLoggedTime(iso, timeFormat);
  return timePart ? `${datePart}, ${timePart}` : datePart;
}

export const SettingsPage: React.FC = () => {
  const {
    exercises,
    plans,
    settings,
    connectedApps,
    updateSettings,
    toggleConnectedApp,
    markAppSynced,
    importWorkoutLogs,
    syncHealthConnectSteps,
    syncHealthConnectWeight,
    syncHealthConnectNutrition,
    syncHealthConnectSleep,
    syncHealthConnectHeartRate,
    syncHealthConnectHrv,
    syncHealthConnectBloodPressure,
    exportData,
    importData,
    resetData,
    hasAutoBackupSnapshot,
    runAutoBackupNow,
    restoreAutoBackup,
  } = useFitnessStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [integrationsExpanded, setIntegrationsExpanded] = useState(false);
  const [integrationsFilter, setIntegrationsFilter] = useState<'all' | 'connected'>('all');
  const [csvPreview, setCsvPreview] = useState<ParseWorkoutCsvResult | null>(null);
  const [notifPermission, setNotifPermission] =
    useState<NotificationPermissionState>('web_only');
  const [hcStatus, setHcStatus] = useState<HealthConnectStatus>({
    available: false,
    status: 'unavailable',
  });
  const [hcPerms, setHcPerms] = useState<HealthConnectPermissionStatus>({
    steps: false,
    workouts: false,
    weight: false,
    nutrition: false,
  });
  const [hcSyncing, setHcSyncing] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(() =>
    getCachedUpdateCheck()
  );
  const isAndroidHc = isHealthConnectPlatform();

  const handleCheckForUpdates = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const result = await checkForAppUpdate();
      setUpdateResult(result);
    } finally {
      setCheckingUpdate(false);
    }
  };

  useEffect(() => {
    void getNotificationPermissionStatus().then(setNotifPermission);
    let cancelled = false;
    (async () => {
      const status = await getHealthConnectStatus();
      if (cancelled) return;
      setHcStatus(status);
      if (status.available) {
        const perms = await getPermissionStatus();
        if (!cancelled) setHcPerms(perms);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const anyHcConnected =
    hcPerms.steps || hcPerms.workouts || hcPerms.weight || hcPerms.nutrition;

  const handleSyncNow = async () => {
    if (!isAndroidHc) {
      setStatusMessage({
        type: 'success',
        text: 'Health Connect sync runs on the Android app. Local logging works 100% offline on web and iOS PWA.',
      });
      return;
    }
    if (!hcStatus.available) {
      setStatusMessage({
        type: 'error',
        text:
          hcStatus.status === 'update_required'
            ? 'Please install or update Health Connect from the Play Store.'
            : 'Health Connect is not available on this device.',
      });
      return;
    }
    const categories: HealthConnectSyncCategory[] = [];
    if (settings.syncSteps) categories.push('steps');
    if (settings.syncWorkouts) categories.push('workouts');
    if (settings.syncWeight) categories.push('weight');
    if (settings.syncNutrition) categories.push('nutrition');
    if (categories.length === 0) {
      setStatusMessage({
        type: 'error',
        text: 'Enable at least one sync category before syncing.',
      });
      return;
    }

    setHcSyncing(true);
    try {
      const perms = await requestSyncPermissions(categories);
      setHcPerms(perms);
      let stepsCount = 0;
      let weightCount = 0;
      let nutritionCount = 0;
      let vitalsCount = 0;

      if (settings.syncSteps && perms.steps) {
        const days = await fetchRecentSteps(14);
        if (days.length > 0) {
          syncHealthConnectSteps(days);
          stepsCount = days.length;
        }
      }
      if (settings.syncWeight && perms.weight) {
        const weights = await fetchRecentWeightEntries(14);
        weightCount = syncHealthConnectWeight(weights);
      }
      if (settings.syncNutrition && perms.nutrition) {
        const nutritionDays = await fetchRecentNutritionSummary(14);
        nutritionCount = syncHealthConnectNutrition(nutritionDays);
      }

      const [sleepSessions, hrEntries, hrvEntries, bpEntries] = await Promise.all([
        fetchRecentSleepSessions(14),
        fetchRecentHeartRate(14),
        fetchRecentHrv(14),
        fetchRecentBloodPressure(14),
      ]);
      vitalsCount += syncHealthConnectSleep(sleepSessions);
      vitalsCount += syncHealthConnectHeartRate(hrEntries);
      vitalsCount += syncHealthConnectHrv(hrvEntries);
      vitalsCount += syncHealthConnectBloodPressure(bpEntries);

      const syncedAt = new Date().toISOString();
      for (const cat of INTEGRATION_CATEGORIES) {
        for (const app of cat.apps) {
          if (app.syncMethod === 'health_connect' && connectedApps[app.id]?.enabled) {
            markAppSynced(app.id, 'health_connect', syncedAt);
          }
        }
      }

      if (!perms.steps && !perms.workouts && !perms.weight && !perms.nutrition) {
        setStatusMessage({
          type: 'error',
          text: 'Health Connect permissions were not granted.',
        });
      } else {
        setStatusMessage({
          type: 'success',
          text: `Synced ${stepsCount} step days, ${weightCount} weights, ${nutritionCount} nutrition & ${vitalsCount} vital logs.`,
        });
      }
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Could not complete Health Connect sync.',
      });
    } finally {
      setHcSyncing(false);
    }
  };

  const handleManageConnectedApps = async () => {
    if (!isAndroidHc) {
      setStatusMessage({
        type: 'success',
        text: 'On Android, open Health Connect to link Google Fit, Samsung Health, Strava, MyFitnessPal & smart scales.',
      });
      return;
    }
    const opened = await openHealthConnectSettings();
    if (!opened) {
      setStatusMessage({
        type: 'error',
        text: 'Could not open Health Connect settings on this device.',
      });
    }
  };

  const scheduledPlansCount = plans.filter(
    (p) => p.isActive !== false && p.scheduledDays.length > 0
  ).length;

  const handleToggleReminderSetting = async (
    key:
      | 'workoutRemindersEnabled'
      | 'restTimerNotificationEnabled'
      | 'dailyCheckInEnabled'
      | 'sleepReminderEnabled'
  ) => {
    const nextValue = !settings[key];
    updateSettings({ [key]: nextValue });
    if (nextValue && notifPermission !== 'granted' && notifPermission !== 'web_only') {
      const updated = await requestNotificationPermission();
      setNotifPermission(updated);
    }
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

  const handleCsvFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseWorkoutCsv(text, exercises);
      setCsvPreview(parsed);
      if (parsed.errors.length > 0 && parsed.logs.length === 0) {
        setStatusMessage({
          type: 'error',
          text: parsed.errors[0],
        });
      }
    } catch {
      setStatusMessage({ type: 'error', text: 'Could not read the selected CSV file.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmCsvImport = () => {
    if (!csvPreview || csvPreview.logs.length === 0) return;
    const imported = importWorkoutLogs(csvPreview.logs);
    markAppSynced('strong_hevy', 'csv_import');
    setCsvPreview(null);
    setStatusMessage({
      type: 'success',
      text:
        imported > 0
          ? `Imported ${imported} workout session${imported === 1 ? '' : 's'} into History!`
          : 'All workouts in that CSV were already imported.',
    });
  };

  const connectedCount = INTEGRATION_CATEGORIES.reduce(
    (sum, cat) =>
      sum + cat.apps.filter((app) => Boolean(connectedApps[app.id]?.enabled)).length,
    0
  );
  const timeFormat: TimeFormat = settings.timeFormat ?? '12h';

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
      <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Appearance
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Switch between light & dark mode
            </div>
          </div>
          <div className="grid grid-cols-2 bg-slate-100 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] rounded-full p-1">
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
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink'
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
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Time Format
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Clock display on the Home screen
            </div>
          </div>
          <div className="grid grid-cols-2 shrink-0 bg-slate-100 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] rounded-full p-1">
            {([
              { id: '12h', label: '12-Hour' },
              { id: '24h', label: '24-Hour' },
            ] as const).map(({ id, label }) => {
              const active = (settings.timeFormat ?? '12h') === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateSettings({ timeFormat: id })}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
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
          <div className="grid grid-cols-2 bg-slate-100 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] rounded-full p-1">
            {(['kg', 'lbs'] as const).map((unit) => {
              const active = settings.weightUnit === unit;
              return (
                <button
                  key={unit}
                  type="button"
                  onClick={() => updateSettings({ weightUnit: unit })}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold uppercase transition-all ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink'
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
      <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl divide-y divide-slate-200 dark:divide-white/[0.06] shadow-xs">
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
      <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-3.5 shadow-xs">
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

        {/* Sleep Reminder */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={settings.sleepReminderEnabled}
            onClick={() => handleToggleReminderSetting('sleepReminderEnabled')}
            className="w-full flex items-center justify-between gap-3 text-left"
          >
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Moon className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                Sleep Reminder
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Daily bedtime alert aiming for {settings.sleepTargetHours ?? 8}h sleep
              </div>
            </div>
            <div
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                settings.sleepReminderEnabled
                  ? 'bg-emerald-800 dark:bg-emerald-500'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.sleepReminderEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </div>
          </button>
          {settings.sleepReminderEnabled && (
            <div className="grid grid-cols-2 gap-2 pl-0.5">
              <label className="text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                <span>Bedtime</span>
                <input
                  type="time"
                  value={settings.sleepReminderTime ?? '22:30'}
                  onChange={(e) =>
                    updateSettings({ sleepReminderTime: e.target.value })
                  }
                  className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2 py-1 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </label>
              <label className="text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                <span>Target (h)</span>
                <input
                  type="number"
                  min={4}
                  max={12}
                  step={0.5}
                  value={settings.sleepTargetHours ?? 8}
                  onChange={(e) =>
                    updateSettings({
                      sleepTargetHours: Math.max(
                        4,
                        Math.min(12, Number(e.target.value) || 8)
                      ),
                    })
                  }
                  className="w-16 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2 py-1 text-xs font-semibold text-center text-slate-900 dark:text-white"
                />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Voice Coach, Music & Equipment Preferences */}
      <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-4 shadow-xs">
        <div className="space-y-2">
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            Voice Coach Gender
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'system', label: 'System' },
                { id: 'male', label: 'Male' },
                { id: 'female', label: 'Female' },
              ] as { id: VoiceGender; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings({ voiceGender: opt.id })}
                className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                  settings.voiceGender === opt.id
                    ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink border-emerald-800 dark:border-emerald-400'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={settings.autoStartRestTimer}
          onClick={() =>
            updateSettings({ autoStartRestTimer: !settings.autoStartRestTimer })
          }
          className="w-full flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800"
        >
          <div className="text-left">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Auto-Start Rest Timer
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Start countdown automatically when checking off a set
            </div>
          </div>
          <div
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              settings.autoStartRestTimer
                ? 'bg-emerald-800 dark:bg-emerald-600'
                : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <div
              className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                settings.autoStartRestTimer ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </div>
        </button>

        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            Workout Music Integration
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'none', label: 'Off' },
                { id: 'spotify', label: 'Spotify' },
                { id: 'ytmusic', label: 'YouTube Music' },
                { id: 'applemusic', label: 'Apple Music' },
              ] as { id: MusicAppOption; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings({ preferredMusicApp: opt.id })}
                className={`py-2 px-2 rounded-xl text-xs font-bold border transition-colors ${
                  settings.preferredMusicApp === opt.id
                    ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink border-emerald-800 dark:border-emerald-400'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {settings.preferredMusicApp !== 'none' && (
            <input
              type="url"
              value={settings.workoutPlaylistUrl ?? ''}
              onChange={(e) =>
                updateSettings({ workoutPlaylistUrl: e.target.value })
              }
              placeholder="Optional playlist link or URI (e.g. spotify:playlist:...)"
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
            />
          )}
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 rounded-xl p-2.5">
            On Android, Kaizen sends native media play/pause/skip controls to your active Spotify, YouTube Music, or Apple Music app and launches your playlist via deep link. Full in-app OAuth streaming is not used because Spotify Web Playback requires Premium + a backend OAuth server, and YouTube Music has no public playback SDK.
          </p>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            Available Equipment
          </div>
          <div className="flex flex-wrap gap-1.5">
            {EQUIPMENT_LIST.slice(0, 10).map((eq) => {
              const selected = settings.availableEquipment.includes(eq);
              return (
                <button
                  key={eq}
                  type="button"
                  onClick={() => {
                    const next = selected
                      ? settings.availableEquipment.filter((e) => e !== eq)
                      : [...settings.availableEquipment, eq];
                    updateSettings({
                      availableEquipment: next.length > 0 ? next : ['Bodyweight'],
                    });
                  }}
                  className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
                    selected
                      ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink border-emerald-800 dark:border-emerald-400'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {eq}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Health Connect & App Sync */}
      <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-3 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-800 dark:text-emerald-400 shrink-0 mt-0.5">
              <Activity className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Health Connect & App Sync
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Share data with Google Fit, Samsung Health, Strava & smart scales
              </div>
            </div>
          </div>
          <span
            className={`shrink-0 text-[10px] font-bold px-2 py-1 rounded-full border ${
              !isAndroidHc
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                : anyHcConnected
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40'
                  : 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/40'
            }`}
          >
            {!isAndroidHc
              ? 'Android Only'
              : anyHcConnected
                ? 'Connected'
                : 'Not Connected'}
          </span>
        </div>

        {/* Auto-Sync Master Toggle */}
        <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            role="switch"
            aria-checked={settings.healthConnectAutoSync}
            disabled={!isAndroidHc}
            onClick={() => {
              if (!isAndroidHc) return;
              updateSettings({
                healthConnectAutoSync: !settings.healthConnectAutoSync,
              });
            }}
            className="w-full flex items-center justify-between gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="text-left">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Automatic Background Sync
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Auto-push workouts, weights & meals on Android
              </div>
            </div>
            <div
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                settings.healthConnectAutoSync
                  ? 'bg-emerald-800 dark:bg-emerald-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.healthConnectAutoSync
                    ? 'translate-x-5'
                    : 'translate-x-0'
                }`}
              />
            </div>
          </button>
        </div>

        {/* Per-Category Toggles */}
        <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
          {(
            [
              {
                key: 'syncSteps',
                label: 'Steps (Read)',
                desc: 'Pull daily steps from wearables & phone',
              },
              {
                key: 'syncWorkouts',
                label: 'Workouts (Export)',
                desc: 'Export completed Kaizen strength sessions',
              },
              {
                key: 'syncWeight',
                label: 'Body Weight (Two-Way)',
                desc: 'Sync weigh-ins with smart scales & apps',
              },
              {
                key: 'syncNutrition',
                label: 'Nutrition (Two-Way)',
                desc: 'Share daily calories, protein, carbs & fat',
              },
            ] as const
          ).map(({ key, label, desc }) => {
            const enabled = settings[key];
            return (
              <button
                key={key}
                type="button"
                role="switch"
                aria-checked={enabled}
                disabled={!isAndroidHc}
                onClick={() => {
                  if (!isAndroidHc) return;
                  updateSettings({ [key]: !enabled });
                }}
                className="w-full flex items-center justify-between gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="text-left">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    {label}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {desc}
                  </div>
                </div>
                <div
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                    enabled
                      ? 'bg-emerald-800 dark:bg-emerald-600'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <div
                    className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                      enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:grid sm:grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={!isAndroidHc || hcSyncing}
            onClick={() => {
              if (!isAndroidHc) return;
              void handleSyncNow();
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[42px] kaizen-glow-cta transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${hcSyncing ? 'animate-spin' : ''}`}
            />
            {hcSyncing ? 'Syncing...' : 'Sync Now'}
          </button>

          <button
            type="button"
            disabled={!isAndroidHc}
            onClick={() => {
              if (!isAndroidHc) return;
              void handleManageConnectedApps();
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-slate-100 dark:bg-kaizen-elevated border border-slate-200 dark:border-white/[0.08] hover:border-emerald-700/50 text-xs font-bold text-slate-700 dark:text-slate-200 min-h-[42px] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Manage Connected Apps
          </button>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Tip: Open Health Connect on Android to connect Google Fit, Samsung
          Health, Strava, MyFitnessPal, or your smart scale. Kaizen stays 100%
          offline-ready even without Health Connect.
        </p>
      </div>

      {/* Other Integrations (Collapsible Dropdown) */}
      <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl shadow-xs overflow-hidden">
        <button
          type="button"
          aria-expanded={integrationsExpanded}
          onClick={() => setIntegrationsExpanded((prev) => !prev)}
          className="w-full p-4 flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-800 dark:text-emerald-400 shrink-0">
              <Layers className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                Other Integrations
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
                Strava, wearables, smart scales &amp; CSV import
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300 tabular-nums">
              {connectedCount} connected
            </span>
            <ChevronDown
              className={`h-4 w-4 text-slate-500 dark:text-slate-400 transition-transform duration-200 ${
                integrationsExpanded ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {integrationsExpanded && (
          <div className="px-4 pb-4 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4">
            {/* Hidden Strong / Hevy CSV File Input */}
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleCsvFileSelected(e)}
              className="hidden"
            />

            {/* Filter Pills */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Manage Connected Apps
              </span>
              <div className="grid grid-cols-2 bg-slate-100 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] rounded-full p-0.5">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'connected', label: 'Connected' },
                  ] as const
                ).map((pill) => {
                  const active = integrationsFilter === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setIntegrationsFilter(pill.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors ${
                        active
                          ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {pill.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* CSV Import Preview */}
            {csvPreview && csvPreview.logs.length > 0 && (
              <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 p-3 space-y-2">
                <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  {csvPreview.logs.length} workout{csvPreview.logs.length === 1 ? '' : 's'} ·{' '}
                  {csvPreview.logs.reduce(
                    (sum, l) => sum + l.entries.reduce((s, e) => s + e.sets.length, 0),
                    0
                  )}{' '}
                  sets ready
                </div>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                  Matched {csvPreview.matchedExercises} Kaizen exercise
                  {csvPreview.matchedExercises === 1 ? '' : 's'}
                  {csvPreview.skippedRows > 0
                    ? ` · ${csvPreview.skippedRows} row${csvPreview.skippedRows === 1 ? '' : 's'} skipped`
                    : ''}
                  .
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCsvPreview(null)}
                    className="py-2 rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-white dark:bg-kaizen-surface text-[11px] font-bold text-slate-700 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmCsvImport}
                    className="py-2 rounded-xl bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-[11px] font-extrabold"
                  >
                    Confirm Import
                  </button>
                </div>
              </div>
            )}

            {/* Category Lists */}
            {integrationsFilter === 'connected' && connectedCount === 0 ? (
              <div className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.06] p-4 text-center space-y-1">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  No apps connected yet
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Switch to All to enable Strava, wearables, smart scales, or Strong / Hevy CSV import.
                </p>
              </div>
            ) : (
              INTEGRATION_CATEGORIES.map((category) => {
                const visibleApps =
                  integrationsFilter === 'connected'
                    ? category.apps.filter((a) => Boolean(connectedApps[a.id]?.enabled))
                    : category.apps;
                if (visibleApps.length === 0) return null;

                return (
                  <div key={category.id} className="space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {category.title}
                    </div>
                    <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-slate-50/70 dark:bg-kaizen-inset divide-y divide-slate-200 dark:divide-white/[0.06] overflow-hidden">
                      {visibleApps.map((app) => {
                        const conn = connectedApps[app.id];
                        const isEnabled = Boolean(conn?.enabled);
                        const lastSyncText = conn?.lastSyncedAt
                          ? formatDateTimeWithPref(conn.lastSyncedAt, timeFormat)
                          : '';

                        return (
                          <div key={app.id} className="p-3 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                                    {app.name}
                                  </span>
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300">
                                    {app.badge}
                                  </span>
                                </div>
                                {lastSyncText && (
                                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                    Last synced: {lastSyncText}
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={isEnabled}
                                aria-label={`Connect ${app.name}`}
                                onClick={() =>
                                  toggleConnectedApp(app.id, !isEnabled, app.syncMethod)
                                }
                                className={`w-10 h-5.5 rounded-full p-0.5 transition-colors shrink-0 mt-0.5 ${
                                  isEnabled
                                    ? 'bg-emerald-800 dark:bg-emerald-500'
                                    : 'bg-slate-300 dark:bg-slate-700'
                                }`}
                              >
                                <div
                                  className={`h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform ${
                                    isEnabled ? 'translate-x-4.5' : 'translate-x-0'
                                  }`}
                                />
                              </button>
                            </div>

                            {isEnabled && (
                              <div className="pt-1.5 border-t border-slate-200/70 dark:border-white/[0.05] space-y-2">
                                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                                  {app.description}
                                </p>

                                {app.id === 'strava' && (
                                  <div className="flex flex-wrap gap-1.5">
                                    <a
                                      href={STRAVA_UPLOAD_URL}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-[11px] font-bold"
                                    >
                                      <ExternalLink className="h-3 w-3" />
                                      Open Strava Upload
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => void handleManageConnectedApps()}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-kaizen-surface text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                                    >
                                      Health Connect Settings
                                    </button>
                                  </div>
                                )}

                                {app.id === 'strong_hevy' && (
                                  <button
                                    type="button"
                                    onClick={() => csvInputRef.current?.click()}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-[11px] font-bold"
                                  >
                                    <Upload className="h-3 w-3" />
                                    Import Workout CSV
                                  </button>
                                )}

                                {app.syncMethod === 'health_connect' && (
                                  <div className="flex flex-wrap gap-1.5">
                                    <button
                                      type="button"
                                      disabled={hcSyncing}
                                      onClick={() => void handleSyncNow()}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-[11px] font-bold disabled:opacity-60"
                                    >
                                      <RefreshCw
                                        className={`h-3 w-3 ${hcSyncing ? 'animate-spin' : ''}`}
                                      />
                                      Sync Now
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleManageConnectedApps()}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-kaizen-surface text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                                    >
                                      <ExternalLink className="h-3 w-3" />
                                      Health Connect Settings
                                    </button>
                                  </div>
                                )}

                                {app.syncMethod === 'file_export' && app.id !== 'strava' && (
                                  <div className="text-[10px] font-medium text-emerald-800 dark:text-emerald-300">
                                    Tip: Tap any saved route in Body → Steps to export GPX or TCX.
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Backup & Restore */}
      <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-3.5 shadow-xs">
        <div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            Backup & Restore
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Save your plans, routines, custom exercises, and history locally
          </div>
        </div>

        {/* Automatic Local Backup */}
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-3 space-y-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoBackupEnabled}
            onClick={() =>
              updateSettings({ autoBackupEnabled: !settings.autoBackupEnabled })
            }
            className="w-full flex items-center justify-between gap-3"
          >
            <div className="text-left min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Automatic Local Backup
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {settings.lastAutoBackupAt
                  ? `Last snapshot: ${formatDateTimeWithPref(settings.lastAutoBackupAt, timeFormat)}`
                  : 'Pending first snapshot'}
              </div>
            </div>
            <div
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                settings.autoBackupEnabled
                  ? 'bg-emerald-800 dark:bg-emerald-500'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  settings.autoBackupEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </div>
          </button>

          {settings.autoBackupEnabled && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Frequency
              </span>
              <div className="grid grid-cols-2 bg-white dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.08] rounded-full p-0.5">
                {(['daily', 'weekly'] as const).map((freq) => {
                  const active = settings.autoBackupFrequency === freq;
                  return (
                    <button
                      key={freq}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updateSettings({ autoBackupFrequency: freq })}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold capitalize transition-colors ${
                        active
                          ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {freq}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                const res = runAutoBackupNow();
                setStatusMessage({
                  type: res.ok ? 'success' : 'error',
                  text: res.ok
                    ? 'Automatic backup snapshot saved locally.'
                    : 'Could not save snapshot (storage full or blocked).',
                });
              }}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-[11px] font-bold min-h-[38px]"
            >
              Back Up Now
            </button>
            <button
              type="button"
              disabled={!hasAutoBackupSnapshot}
              onClick={() => {
                const res = restoreAutoBackup();
                setStatusMessage({
                  type: res.ok ? 'success' : 'error',
                  text: res.ok
                    ? 'Restored latest automatic backup snapshot!'
                    : res.error ?? 'Could not restore snapshot.',
                });
              }}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-200 min-h-[38px] disabled:opacity-45"
            >
              Restore Snapshot
            </button>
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

      {/* App Updates */}
      <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-3 shadow-xs">
        {!isNativeApp() ? (
          <div className="space-y-1">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              App Updates
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Web &amp; iOS PWA builds update automatically in the background. When a new version is ready, tap <span className="font-semibold text-emerald-800 dark:text-emerald-300">Refresh</span> on the update banner.
            </p>
          </div>
        ) : (
        <>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              App Updates
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {updateResult
                ? `Last checked: ${formatLastChecked(updateResult.checkedAt)}`
                : 'Check GitHub Releases for updates'}
            </div>
          </div>
          <button
            type="button"
            disabled={checkingUpdate}
            onClick={() => void handleCheckForUpdates()}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-60 text-white dark:text-kaizen-cta-ink text-xs font-bold min-h-[38px] transition-colors"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 shrink-0 ${checkingUpdate ? 'animate-spin' : ''}`}
            />
            {checkingUpdate
              ? 'Checking…'
              : updateResult?.status === 'offline' ||
                  updateResult?.status === 'error'
                ? 'Retry'
                : 'Check for Updates'}
          </button>
        </div>

        {!checkingUpdate && updateResult?.status === 'up_to_date' && (
          <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 px-3 py-2 flex items-center gap-2 text-xs font-medium text-emerald-900 dark:text-emerald-300">
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>You&apos;re on the latest version ({APP_VERSION_LABEL}).</span>
          </div>
        )}

        {!checkingUpdate && updateResult?.status === 'update_available' && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-300 dark:border-emerald-500/35 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                Update Available
              </span>
              <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink">
                v{updateResult.latestVersion}
              </span>
            </div>
            {updateResult.releaseNotes && (
              <p className="text-[11px] leading-snug text-slate-700 dark:text-slate-300 whitespace-pre-line">
                {updateResult.releaseNotes}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {updateResult.apkDownloadUrl && (
                <a
                  href={updateResult.apkDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-[11px] font-bold min-h-[34px]"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  Download APK
                </a>
              )}
              <a
                href={updateResult.releaseUrl || GITHUB_RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-emerald-700/30 dark:border-emerald-400/35 bg-white/80 dark:bg-kaizen-surface text-emerald-900 dark:text-emerald-300 text-[11px] font-bold min-h-[34px]"
              >
                <ExternalLink className="h-3 w-3 shrink-0" />
                View on GitHub
              </a>
            </div>
          </div>
        )}

        {!checkingUpdate &&
          (updateResult?.status === 'offline' ||
            updateResult?.status === 'error') && (
            <div className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] px-3 py-2 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
              <WifiOff className="h-3.5 w-3.5 shrink-0 mt-0.5 text-slate-500 dark:text-slate-400" />
              <span className="leading-snug">
                {updateResult.errorMessage ??
                  'Could not check for updates right now. Kaizen continues working 100% offline.'}
              </span>
            </div>
          )}
        </>
        )}
      </div>

      {/* Reset */}
      <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-3 shadow-xs">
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
    </div>
  );
};
