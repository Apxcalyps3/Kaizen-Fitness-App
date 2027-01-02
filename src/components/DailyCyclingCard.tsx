import React, { useMemo, useState } from 'react';
import { Bike, Pencil, Plus } from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import { getLocalDateKey, shiftDateKey } from '../utils/nutrition';

interface DailyCyclingCardProps {
  selectedDate: string;
}

export const DailyCyclingCard: React.FC<DailyCyclingCardProps> = ({
  selectedDate,
}) => {
  const {
    cyclingEntries,
    settings,
    updateSettings,
    addCyclingDistance,
    logCycling,
  } = useFitnessStore();

  const [customKm, setCustomKm] = useState('');
  const [customMin, setCustomMin] = useState('');
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(settings.dailyCyclingGoalKm));

  const todayEntry = cyclingEntries.find((e) => e.date === selectedDate);
  const distanceKm = todayEntry?.distanceKm ?? 0;
  const durationMin = todayEntry?.durationMinutes ?? 0;
  const avgSpeed = todayEntry?.avgSpeedKmh ?? 0;
  const calories = todayEntry?.caloriesBurned ?? 0;
  const goalKm = Math.max(1, settings.dailyCyclingGoalKm || 10);
  const pct = Math.min(100, Math.round((distanceKm / goalKm) * 100));

  const radius = 56;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ * (1 - pct / 100);

  const last14 = useMemo(() => {
    const today = getLocalDateKey();
    const map = new Map(cyclingEntries.map((e) => [e.date, e.distanceKm]));
    return Array.from({ length: 14 }, (_, idx) => {
      const date = shiftDateKey(today, idx - 13);
      return { date, km: map.get(date) ?? 0 };
    });
  }, [cyclingEntries]);

  const maxKm = Math.max(goalKm, ...last14.map((d) => d.km), 1);

  const handleSetCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const km = Number(customKm);
    if (!Number.isFinite(km) || km < 0) return;
    const min = Number(customMin);
    logCycling(selectedDate, km, Number.isFinite(min) && min > 0 ? min : (km / 16) * 60, 'manual');
    setCustomKm('');
    setCustomMin('');
  };

  return (
    <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl p-4 space-y-4 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bike className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Daily Cycling
          </h3>
        </div>
        {editingGoal ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const next = Math.max(1, Math.min(500, Number(goalDraft) || 10));
              updateSettings({ dailyCyclingGoalKm: next });
              setEditingGoal(false);
            }}
            className="flex items-center gap-1"
          >
            <input
              type="number"
              min={1}
              max={500}
              value={goalDraft}
              onChange={(e) => setGoalDraft(e.target.value)}
              className="w-14 h-7 rounded-lg bg-slate-50 dark:bg-kaizen-inset border border-emerald-500 text-center text-xs font-bold text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="px-2 h-7 rounded-lg bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-[10px] font-bold"
            >
              Save
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              setGoalDraft(String(goalKm));
              setEditingGoal(true);
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-emerald-800 dark:hover:text-emerald-300"
          >
            Goal {goalKm} km
            <Pencil className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Double-Ring Dial */}
      <div className="flex justify-center">
        <div className="relative h-36 w-36 flex items-center justify-center">
          <svg className="h-36 w-36 -rotate-90" viewBox="0 0 140 140">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              className="text-slate-200 dark:text-white/[0.08]"
            />
            <circle
              cx="70"
              cy="70"
              r={radius - 10}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="text-emerald-200/70 dark:text-emerald-500/20"
            />
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={settings.theme === 'dark' ? '#4e9471' : '#065f46'}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <Bike className="h-4 w-4 text-emerald-700 dark:text-emerald-400 mb-0.5" />
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums leading-none">
              {distanceKm.toFixed(1)}
            </span>
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
              km cycled
            </span>
          </div>
        </div>
      </div>

      {/* 4-column stat strip */}
      <div className="grid grid-cols-4 divide-x divide-slate-200 dark:divide-white/[0.08] rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200/80 dark:border-white/[0.06] py-2.5 text-center">
        <div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">Goal</div>
          <div className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
            {goalKm} km
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">Avg Speed</div>
          <div className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
            {avgSpeed.toFixed(1)} km/h
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">Active Cal</div>
          <div className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
            {calories}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">Progress</div>
          <div className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300 tabular-nums">
            {pct}%
          </div>
        </div>
      </div>

      {/* Quick-Add & Custom Entry */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => addCyclingDistance(selectedDate, 2)}
            className="flex-1 py-2 rounded-full border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-kaizen-inset text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1"
          >
            <Plus className="h-3.5 w-3.5" />2 km
          </button>
          <button
            type="button"
            onClick={() => addCyclingDistance(selectedDate, 5)}
            className="flex-1 py-2 rounded-full border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-kaizen-inset text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1"
          >
            <Plus className="h-3.5 w-3.5" />5 km
          </button>
        </div>
        <form onSubmit={handleSetCustom} className="flex items-center gap-2">
          <input
            type="number"
            step="0.1"
            min={0}
            value={customKm}
            onChange={(e) => setCustomKm(e.target.value)}
            placeholder="Set km"
            className="flex-1 h-9 rounded-full bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-slate-800 px-3 text-xs text-slate-900 dark:text-white"
          />
          <input
            type="number"
            step="1"
            min={0}
            value={customMin}
            onChange={(e) => setCustomMin(e.target.value)}
            placeholder="Min"
            className="w-20 h-9 rounded-full bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-slate-800 px-3 text-xs text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="px-4 h-9 rounded-full bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-xs font-bold shrink-0"
          >
            Set
          </button>
        </form>
        {durationMin > 0 && (
          <p className="text-[10px] text-slate-500 dark:text-slate-400 text-center">
            Total ride time: {Math.round(durationMin)} min ({todayEntry?.source === 'gps' ? 'GPS' : 'Manual'})
          </p>
        )}
      </div>

      {/* 14-Day Cycling Bar Chart */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>Last 14 days</span>
          <span>Goal {goalKm} km</span>
        </div>
        <div className="relative h-28 rounded-xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200/80 dark:border-white/[0.06] px-2 pt-3 pb-2 flex flex-col justify-end">
          <div
            className="absolute inset-x-2 border-t border-dashed border-emerald-700/40 dark:border-emerald-400/35 pointer-events-none"
            style={{ bottom: `${28 + (goalKm / maxKm) * 52}%` }}
          />
          <div className="flex-1 flex items-end gap-1 min-h-0">
            {last14.map((d) => {
              const hPct = d.km > 0 ? Math.max(8, (d.km / maxKm) * 100) : 0;
              const hit = d.km >= goalKm;
              return (
                <div key={d.date} className="flex-1 flex flex-col items-center justify-end h-full">
                  <div
                    title={`${d.date}: ${d.km.toFixed(1)} km`}
                    className={`w-full rounded-t-md transition-all ${
                      d.km === 0
                        ? 'h-[2px] bg-slate-200 dark:bg-white/[0.08]'
                        : hit
                          ? 'bg-emerald-700 dark:bg-emerald-400'
                          : 'bg-emerald-500/60 dark:bg-emerald-500/50'
                    }`}
                    style={d.km > 0 ? { height: `${hPct}%` } : undefined}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-1 mt-1.5">
            {last14.map((d) => {
              const dt = new Date(`${d.date}T00:00:00`);
              const initial = ['S', 'M', 'T', 'W', 'T', 'F', 'S'][dt.getDay()] ?? '';
              const isSelected = d.date === selectedDate;
              return (
                <span
                  key={d.date}
                  className={`flex-1 text-center text-[9px] tabular-nums ${
                    isSelected
                      ? 'font-extrabold text-emerald-800 dark:text-emerald-300'
                      : 'font-medium text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {initial}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
