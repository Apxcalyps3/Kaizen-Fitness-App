import React, { useMemo, useState } from 'react';
import { Bike, ChevronLeft, ChevronRight } from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import { getLocalDateKey, shiftDateKey } from '../utils/nutrition';

interface CyclingCalendarProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CyclingCalendar: React.FC<CyclingCalendarProps> = ({
  selectedDate,
  onSelectDate,
}) => {
  const { cyclingEntries, settings, logCycling } = useFitnessStore();
  const [view, setView] = useState<'week' | 'month'>('week');
  const [offset, setOffset] = useState(0);
  const [editKm, setEditKm] = useState('');
  const [editMin, setEditMin] = useState('');

  const today = getLocalDateKey();
  const goalKm = Math.max(1, settings.dailyCyclingGoalKm || 10);
  const byDate = useMemo(
    () => new Map(cyclingEntries.map((e) => [e.date, e])),
    [cyclingEntries]
  );

  const cells = useMemo(() => {
    const base = new Date(`${today}T12:00:00`);
    if (view === 'week') {
      const dow = (base.getDay() + 6) % 7;
      const mondayKey = shiftDateKey(today, -dow + offset * 7);
      return Array.from({ length: 7 }, (_, i) => {
        const key = shiftDateKey(mondayKey, i);
        return { date: key, dayNum: Number(key.slice(8, 10)), inMonth: true };
      });
    }
    const targetMonth = new Date(base.getFullYear(), base.getMonth() + offset, 1);
    const year = targetMonth.getFullYear();
    const month = targetMonth.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDow = (targetMonth.getDay() + 6) % 7;
    const out: { date: string; dayNum: number; inMonth: boolean }[] = [];
    for (let i = 0; i < firstDow; i += 1) {
      out.push({ date: `pad-${i}`, dayNum: 0, inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      out.push({ date: key, dayNum: d, inMonth: true });
    }
    return out;
  }, [today, view, offset]);

  const selectedEntry = byDate.get(selectedDate);

  return (
    <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl p-4 space-y-3 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Bike className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Cycling Calendar
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous period"
            onClick={() => setOffset((o) => o - 1)}
            className="h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-500"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setView((v) => (v === 'week' ? 'month' : 'week'));
              setOffset(0);
            }}
            className="px-2.5 h-7 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-200"
          >
            {view === 'week' ? 'Month' : 'Week'}
          </button>
          <button
            type="button"
            aria-label="Next period"
            onClick={() => setOffset((o) => o + 1)}
            className="h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-500"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400">
        {WEEKDAY_LABELS.map((l) => (
          <div key={l}>{l}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell) => {
          if (!cell.inMonth) return <div key={cell.date} />;
          const entry = byDate.get(cell.date);
          const km = entry?.distanceKm ?? 0;
          const hit = km >= goalKm;
          const isSelected = cell.date === selectedDate;
          return (
            <button
              key={cell.date}
              type="button"
              onClick={() => {
                onSelectDate(cell.date);
                setEditKm(entry ? String(entry.distanceKm) : '');
                setEditMin(entry ? String(entry.durationMinutes) : '');
              }}
              className={`h-11 rounded-xl border flex flex-col items-center justify-center text-center transition-colors ${
                isSelected
                  ? 'border-emerald-600 dark:border-emerald-400 ring-1 ring-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/20'
                  : hit
                    ? 'border-emerald-300 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-500/15'
                    : 'border-slate-200/70 dark:border-white/[0.06] bg-slate-50/60 dark:bg-kaizen-inset'
              }`}
            >
              <span className="text-[11px] font-bold text-slate-900 dark:text-white leading-none">
                {cell.dayNum}
              </span>
              <span
                className={`text-[8px] font-semibold mt-0.5 leading-none tabular-nums ${
                  hit
                    ? 'text-emerald-800 dark:text-emerald-300'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {km > 0 ? `${km.toFixed(1)}` : '—'}
              </span>
            </button>
          );
        })}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const trimmedKm = editKm.trim();
          if (trimmedKm === '') return;
          const km = Number(trimmedKm);
          if (!Number.isFinite(km) || km < 0) return;
          const trimmedMin = editMin.trim();
          const min = trimmedMin !== '' ? Number(trimmedMin) : NaN;
          logCycling(
            selectedDate,
            km,
            Number.isFinite(min) && min > 0 ? min : (km / 16) * 60,
            'manual'
          );
          setEditKm('');
          setEditMin('');
        }}
        className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800"
      >
        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
          {selectedDate}:
        </span>
        <input
          type="number"
          step="0.1"
          min={0}
          value={editKm}
          onChange={(e) => setEditKm(e.target.value)}
          placeholder={selectedEntry ? String(selectedEntry.distanceKm) : 'km'}
          className="flex-1 min-w-0 h-8 rounded-lg bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-slate-800 px-2 text-xs text-slate-900 dark:text-white"
        />
        <input
          type="number"
          step="1"
          min={0}
          value={editMin}
          onChange={(e) => setEditMin(e.target.value)}
          placeholder={selectedEntry ? String(Math.round(selectedEntry.durationMinutes)) : 'min'}
          className="w-14 h-8 rounded-lg bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-slate-800 px-2 text-xs text-slate-900 dark:text-white"
        />
        <button
          type="submit"
          className="px-3 h-8 rounded-lg bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-xs font-bold shrink-0"
        >
          Save
        </button>
      </form>
    </div>
  );
};
