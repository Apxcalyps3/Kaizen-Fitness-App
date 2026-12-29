import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Edit3,
  Footprints,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import {
  fetchRecentSteps,
  getHealthConnectStatus,
  hasStepPermission,
  requestPermissions,
  type HealthConnectStatus,
} from '../utils/healthConnect';
import {
  estimateStepCalories,
  estimateStepDistanceKm,
  getLastNDateKeys,
} from '../utils/steps';
import { StepsBarChart } from './StepsBarChart';

interface DailyStepsCardProps {
  selectedDate: string;
  todayKey: string;
  isDark: boolean;
  onToast: (msg: string) => void;
}

export const DailyStepsCard: React.FC<DailyStepsCardProps> = ({
  selectedDate,
  todayKey,
  isDark,
  onToast,
}) => {
  const {
    stepEntries,
    bodyProfile,
    weightEntries,
    settings,
    setStepsForDate,
    incrementStepsForDate,
    updateDailyStepTarget,
    syncHealthConnectSteps,
  } = useFitnessStore();

  const [customInput, setCustomInput] = useState('');
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(String(bodyProfile.dailyStepTarget));
  const [hcStatus, setHcStatus] = useState<HealthConnectStatus>({
    available: false,
    status: 'unavailable',
  });
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<string | null>(null);
  const autoSyncedRef = useRef(false);

  const entryByDate = useMemo(
    () => new Map(stepEntries.map((e) => [e.date, e])),
    [stepEntries]
  );

  const selectedEntry = entryByDate.get(selectedDate);
  const steps = selectedEntry?.steps ?? 0;
  const target = Math.max(500, bodyProfile.dailyStepTarget || 8000);
  const pct = Math.round((steps / target) * 100);
  const ringRatio = Math.min(1, Math.max(0, steps / target));

  const latestWeightKg = weightEntries[0]?.weightKg ?? 70;
  const distanceKm = estimateStepDistanceKm(
    steps,
    bodyProfile.heightCm,
    bodyProfile.sex
  );
  const activeCalories = estimateStepCalories(steps, latestWeightKg);

  const recentDays = useMemo(
    () =>
      getLastNDateKeys(14, todayKey).map((date) => ({
        date,
        steps: entryByDate.get(date)?.steps ?? 0,
      })),
    [todayKey, entryByDate]
  );

  // Check Health Connect availability and silently auto-sync if already permitted
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const status = await getHealthConnectStatus();
      if (cancelled) return;
      setHcStatus(status);

      if (
        status.available &&
        settings.healthConnectAutoSync &&
        settings.syncSteps &&
        !autoSyncedRef.current
      ) {
        autoSyncedRef.current = true;
        const granted = await hasStepPermission();
        if (cancelled || !granted) return;
        const days = await fetchRecentSteps(14, todayKey);
        if (cancelled || days.length === 0) return;
        syncHealthConnectSteps(days);
        const now = new Date();
        setLastSyncedTime(
          now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    todayKey,
    settings.healthConnectAutoSync,
    settings.syncSteps,
    syncHealthConnectSteps,
  ]);

  const handleSyncHealthConnect = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const perm = await requestPermissions();
      if (!perm.granted) {
        onToast('Health Connect permission was not granted');
        return;
      }
      const days = await fetchRecentSteps(14, todayKey);
      syncHealthConnectSteps(days);
      const now = new Date();
      setLastSyncedTime(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
      onToast(`Synced ${days.length} days from Health Connect`);
    } catch {
      onToast('Could not sync with Health Connect');
    } finally {
      setSyncing(false);
    }
  };

  const handleSetSteps = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(customInput);
    if (customInput.trim() === '' || Number.isNaN(parsed) || parsed < 0) return;
    setStepsForDate(selectedDate, parsed, 'manual');
    setCustomInput('');
    onToast(`Set steps to ${Math.round(parsed).toLocaleString()}`);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(goalInput);
    if (Number.isNaN(parsed) || parsed < 1) return;
    updateDailyStepTarget(parsed);
    setEditingGoal(false);
    onToast(`Daily step goal updated`);
  };

  return (
    <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-3 shadow-xs">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Footprints className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Daily Steps
          </h3>
        </div>
        {selectedEntry && (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
              selectedEntry.source === 'health_connect'
                ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-300'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {selectedEntry.source === 'health_connect'
              ? 'Health Connect'
              : 'Manual'}
          </span>
        )}
      </div>

      {/* Centered Double-Ring Luminous Dial (Pace Pal inspired, 100% greenscale) */}
      <div className="flex flex-col items-center gap-3 pt-1">
        <div className="relative h-36 w-36 flex items-center justify-center">
          <svg
            viewBox="0 0 132 132"
            className="h-full w-full -rotate-90"
            aria-hidden="true"
          >
            {/* Outer subtle halo ring */}
            <circle
              cx="66"
              cy="66"
              r="59"
              fill="none"
              stroke={isDark ? 'rgba(108,166,135,0.16)' : 'rgba(6,95,70,0.14)'}
              strokeWidth="2"
            />
            {/* Inner track ring */}
            <circle
              cx="66"
              cy="66"
              r="50"
              fill="none"
              stroke={isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0'}
              strokeWidth="9"
            />
            {/* Progress arc */}
            <circle
              cx="66"
              cy="66"
              r="50"
              fill="none"
              stroke={isDark ? '#4e9471' : '#065f46'}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 50}
              strokeDashoffset={2 * Math.PI * 50 * (1 - ringRatio)}
              className="transition-all duration-300"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight px-2">
            <Footprints className="h-5 w-5 text-emerald-800/80 dark:text-emerald-400 mb-0.5" />
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight">
              {steps.toLocaleString()}
            </span>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              Steps
            </span>
          </div>
        </div>

        {/* 4-Column Divided Stat Strip */}
        <div className="w-full grid grid-cols-4 divide-x divide-slate-200 dark:divide-white/[0.08] rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200/80 dark:border-white/[0.06] py-2.5 px-1">
          {/* Goal */}
          <div className="flex flex-col items-center justify-center text-center px-1 min-w-0">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              Goal
            </span>
            {editingGoal ? (
              <form
                onSubmit={handleSaveGoal}
                className="flex flex-col items-center gap-1 mt-1"
              >
                <input
                  type="number"
                  min={500}
                  max={100000}
                  step={100}
                  aria-label="Daily step goal"
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  className="w-16 px-1.5 py-0.5 rounded-md border border-emerald-700 dark:border-emerald-500 bg-white dark:bg-slate-950 text-[11px] font-semibold text-slate-900 dark:text-white tabular-nums text-center focus:outline-none"
                />
                <div className="flex items-center gap-1">
                  <button
                    type="submit"
                    aria-label="Save step goal"
                    className="h-5 w-5 rounded bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 text-white flex items-center justify-center"
                  >
                    <Check className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Cancel step goal edit"
                    onClick={() => {
                      setGoalInput(String(target));
                      setEditingGoal(false);
                    }}
                    className="h-5 w-5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                aria-label="Edit daily step goal"
                onClick={() => {
                  setGoalInput(String(target));
                  setEditingGoal(true);
                }}
                className="inline-flex items-center gap-0.5 text-xs font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5 hover:text-emerald-800 dark:hover:text-emerald-400"
              >
                {target.toLocaleString()}
                <Edit3 className="h-2.5 w-2.5 text-slate-400 shrink-0" />
              </button>
            )}
          </div>

          {/* Distance */}
          <div className="flex flex-col items-center justify-center text-center px-1 min-w-0">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              Distance
            </span>
            <span className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5 truncate max-w-full">
              {distanceKm.toFixed(2)} km
            </span>
          </div>

          {/* Active */}
          <div className="flex flex-col items-center justify-center text-center px-1 min-w-0">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              Active
            </span>
            <span className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5 truncate max-w-full">
              {activeCalories.toLocaleString()} cal
            </span>
          </div>

          {/* Progress */}
          <div className="flex flex-col items-center justify-center text-center px-1 min-w-0">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              Progress
            </span>
            <span className="text-xs font-extrabold text-emerald-800 dark:text-emerald-400 tabular-nums mt-0.5">
              {pct}%
            </span>
          </div>
        </div>
      </div>

      {/* Quick Manual Controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => incrementStepsForDate(selectedDate, 500)}
          className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-400/30 text-xs font-semibold text-emerald-900 dark:text-emerald-300 min-h-[40px] shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          500
        </button>
        <button
          type="button"
          onClick={() => incrementStepsForDate(selectedDate, 1000)}
          className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-400/30 text-xs font-semibold text-emerald-900 dark:text-emerald-300 min-h-[40px] shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          1,000
        </button>
        <form onSubmit={handleSetSteps} className="flex-1 flex items-center gap-1.5 min-w-0">
          <input
            type="number"
            min={0}
            step={1}
            aria-label="Set total steps"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder="Set total steps"
            className="flex-1 min-w-0 px-3 py-2 rounded-full bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.08] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 min-h-[40px] focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-400 tabular-nums"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[40px] shrink-0"
          >
            Set
          </button>
        </form>
      </div>

      {/* Health Connect Sync (Android only when available) */}
      {hcStatus.available ? (
        <div className="space-y-1">
          <button
            type="button"
            disabled={syncing}
            onClick={handleSyncHealthConnect}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold min-h-[42px]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync with Health Connect / Google Fit'}
          </button>
          {lastSyncedTime && (
            <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
              Last synced {lastSyncedTime}
            </p>
          )}
        </div>
      ) : hcStatus.status === 'update_required' ? (
        <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl px-3 py-2">
          Install or update Health Connect from the Play Store to auto-sync steps.
        </p>
      ) : (
        <p className="text-[11px] text-slate-400 dark:text-slate-500">
          Auto-sync with Health Connect is available in the Android app.
        </p>
      )}

      {/* 14-day Bar Chart */}
      <div className="pt-1 border-t border-slate-100 dark:border-slate-800 space-y-1">
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span className="font-medium">Last 14 days</span>
          <span className="tabular-nums">Goal {target.toLocaleString()}</span>
        </div>
        <StepsBarChart
          days={recentDays}
          target={target}
          isDark={isDark}
          selectedDate={selectedDate}
        />
      </div>
    </div>
  );
};
