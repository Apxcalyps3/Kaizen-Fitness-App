import React, { useMemo, useState } from 'react';
import {
  Activity,
  ChevronDown,
  Heart,
  Moon,
  Plus,
  Trash2,
} from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import type { HeartRateContext, TimeFormat } from '../types/workout';
import { formatLoggedTime, getCurrentTimeHHMM } from '../utils/deviceStatus';
import {
  averageRestingBpm,
  calculateSleepDurationMinutes,
  classifyBloodPressure,
  formatDurationMinutes,
} from '../utils/healthVitals';
import { getLocalDateKey, shiftDateKey } from '../utils/nutrition';

const WEEKDAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function formatHHMM(hhmm: string, timeFormat: TimeFormat): string {
  return formatLoggedTime(`2000-01-01T${hhmm}:00`, timeFormat) || hhmm;
}

function getShortWeekday(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return '';
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return WEEKDAY_SHORT[dt.getDay()] ?? '';
}

export const HealthVitalsSection: React.FC = () => {
  const {
    settings,
    bloodPressureLogs,
    heartRateLogs,
    sleepLogs,
    vitalLogs,
    updateSettings,
    addBloodPressureLog,
    deleteBloodPressureLog,
    addHeartRateLog,
    deleteHeartRateLog,
    addSleepLog,
    deleteSleepLog,
    addVitalLog,
    deleteVitalLog,
  } = useFitnessStore();

  const today = getLocalDateKey();

  // Blood Pressure form
  const [bpSys, setBpSys] = useState('');
  const [bpDia, setBpDia] = useState('');
  const [bpPulse, setBpPulse] = useState('');

  // Heart Rate form
  const [hrBpm, setHrBpm] = useState('');
  const [hrContext, setHrContext] = useState<HeartRateContext>('resting');

  // Sleep form
  const [bedTime, setBedTime] = useState('22:30');
  const [wakeTime, setWakeTime] = useState('06:30');
  const [sleepQuality, setSleepQuality] = useState<1 | 2 | 3 | 4 | 5>(4);

  // Collapsible More Vitals
  const [moreOpen, setMoreOpen] = useState(false);
  const [spo2, setSpo2] = useState('');
  const [tempC, setTempC] = useState('');
  const [glucose, setGlucose] = useState('');
  const [hrvMs, setHrvMs] = useState('');

  const latestBp = bloodPressureLogs[0];
  const latestBpClass = latestBp
    ? classifyBloodPressure(latestBp.systolic, latestBp.diastolic)
    : null;
  const avgResting = useMemo(
    () => averageRestingBpm(heartRateLogs, 7),
    [heartRateLogs]
  );

  const last7Sleep = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sleepLogs) {
      map.set(s.date, (map.get(s.date) ?? 0) + s.durationMinutes);
    }
    return Array.from({ length: 7 }, (_, i) => {
      const date = shiftDateKey(today, i - 6);
      return { date, mins: map.get(date) ?? 0 };
    });
  }, [sleepLogs, today]);

  const targetSleepMins = (settings.sleepTargetHours ?? 8) * 60;
  const maxSleepMins = Math.max(targetSleepMins, ...last7Sleep.map((d) => d.mins), 480);
  const hasRecentSleep = last7Sleep.some((d) => d.mins > 0);
  const inputBase =
    'min-w-0 w-full h-9 rounded-xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-slate-800 px-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500';
  const selectBase =
    'min-w-0 min-h-[36px] rounded-xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-slate-800 px-2.5 py-2 leading-normal text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500';

  return (
    <div className="space-y-3 pt-1">
      {/* Blood Pressure Panel */}
      <div className="bg-slate-50/80 dark:bg-kaizen-inset/70 border border-slate-200/90 dark:border-white/[0.07] rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              Blood Pressure
            </h4>
          </div>
          {latestBp && latestBpClass && (
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${latestBpClass.badgeClasses}`}
            >
              {latestBp.systolic}/{latestBp.diastolic} · {latestBpClass.category}
            </span>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const sys = Number(bpSys);
            const dia = Number(bpDia);
            if (!Number.isFinite(sys) || !Number.isFinite(dia) || sys <= 0 || dia <= 0) return;
            addBloodPressureLog({
              date: today,
              time: getCurrentTimeHHMM(),
              systolic: sys,
              diastolic: dia,
              pulseBpm: bpPulse ? Number(bpPulse) : undefined,
            });
            setBpSys('');
            setBpDia('');
            setBpPulse('');
          }}
          className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.85fr)_auto] gap-1.5"
        >
          <input
            type="number"
            min={50}
            max={300}
            aria-label="Systolic mmHg"
            placeholder="Sys"
            value={bpSys}
            onChange={(e) => setBpSys(e.target.value)}
            className={`${inputBase} text-center tabular-nums`}
          />
          <input
            type="number"
            min={30}
            max={200}
            aria-label="Diastolic mmHg"
            placeholder="Dia"
            value={bpDia}
            onChange={(e) => setBpDia(e.target.value)}
            className={`${inputBase} text-center tabular-nums`}
          />
          <input
            type="number"
            min={30}
            max={240}
            aria-label="Pulse BPM"
            placeholder="Pulse"
            value={bpPulse}
            onChange={(e) => setBpPulse(e.target.value)}
            className={`${inputBase} text-center tabular-nums`}
          />
          <button
            type="submit"
            className="shrink-0 px-3 h-9 rounded-xl bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-xs font-bold inline-flex items-center gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            Log
          </button>
        </form>

        {bloodPressureLogs.length > 0 && (
          <ul className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
            {bloodPressureLogs.slice(0, 4).map((l) => {
              const cls = classifyBloodPressure(l.systolic, l.diastolic);
              const t = formatLoggedTime(`${l.date}T${l.time}:00`, settings.timeFormat);
              return (
                <li key={l.id} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {l.systolic}/{l.diastolic} mmHg
                    </span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${cls.badgeClasses}`}>
                      {cls.category}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {l.date} {t}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete blood pressure log"
                    onClick={() => deleteBloodPressureLog(l.id)}
                    className="text-slate-400 hover:text-rose-500 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Heart Rate Panel */}
      <div className="bg-slate-50/80 dark:bg-kaizen-inset/70 border border-slate-200/90 dark:border-white/[0.07] rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Heart className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              Heart Rate
            </h4>
          </div>
          {avgResting !== null && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300 tabular-nums">
              7d Resting Avg: {avgResting} BPM
            </span>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const bpm = Number(hrBpm);
            if (!Number.isFinite(bpm) || bpm <= 0) return;
            addHeartRateLog({
              date: today,
              time: getCurrentTimeHHMM(),
              bpm,
              context: hrContext,
            });
            setHrBpm('');
          }}
          className="grid grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)_auto] gap-1.5 items-center"
        >
          <input
            type="number"
            min={30}
            max={240}
            aria-label="Heart rate BPM"
            placeholder="BPM"
            value={hrBpm}
            onChange={(e) => setHrBpm(e.target.value)}
            className={`${inputBase} text-center tabular-nums`}
          />
          <select
            aria-label="Heart rate context"
            value={hrContext}
            onChange={(e) => setHrContext(e.target.value as HeartRateContext)}
            className={`${selectBase} w-full`}
          >
            <option value="resting">Resting</option>
            <option value="morning">Morning</option>
            <option value="active">Active</option>
            <option value="post_workout">Post-Workout</option>
          </select>
          <button
            type="submit"
            className="px-3 h-9 rounded-xl bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-xs font-bold inline-flex items-center gap-1 shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Log
          </button>
        </form>

        {heartRateLogs.length > 0 && (
          <ul className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
            {heartRateLogs.slice(0, 4).map((l) => {
              const t = formatLoggedTime(`${l.date}T${l.time}:00`, settings.timeFormat);
              return (
                <li key={l.id} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-900 dark:text-white font-bold tabular-nums min-w-0">
                    {l.bpm} BPM{' '}
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      · {l.context.replace('_', ' ')} · {l.date} {t}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label="Delete heart rate log"
                    onClick={() => deleteHeartRateLog(l.id)}
                    className="text-slate-400 hover:text-rose-500 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Sleep Tracking Panel */}
      <div className="bg-slate-50/80 dark:bg-kaizen-inset/70 border border-slate-200/90 dark:border-white/[0.07] rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Moon className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              Sleep Tracking
            </h4>
          </div>
          <button
            type="button"
            onClick={() =>
              updateSettings({ sleepReminderEnabled: !settings.sleepReminderEnabled })
            }
            className={`text-[10px] font-bold px-2.5 py-1 rounded-full border transition-colors whitespace-nowrap tabular-nums ${
              settings.sleepReminderEnabled
                ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400 text-emerald-900 dark:text-emerald-300'
                : 'bg-white dark:bg-kaizen-surface border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            Reminder{' '}
            {settings.sleepReminderEnabled
              ? `On (${formatHHMM(settings.sleepReminderTime, settings.timeFormat)})`
              : 'Off'}
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addSleepLog({
              date: today,
              bedTime,
              wakeTime,
              quality: sleepQuality,
            });
          }}
          className="space-y-2"
        >
          <div className="grid grid-cols-2 gap-1.5">
            <label className="min-w-0 block text-[10px] text-slate-500 dark:text-slate-400 space-y-0.5">
              <span>Bed</span>
              <input
                type="time"
                aria-label="Bed time"
                value={bedTime}
                onChange={(e) => setBedTime(e.target.value)}
                className={`${inputBase} tabular-nums`}
              />
            </label>
            <label className="min-w-0 block text-[10px] text-slate-500 dark:text-slate-400 space-y-0.5">
              <span>Wake</span>
              <input
                type="time"
                aria-label="Wake time"
                value={wakeTime}
                onChange={(e) => setWakeTime(e.target.value)}
                className={`${inputBase} tabular-nums`}
              />
            </label>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <select
                aria-label="Sleep quality"
                value={sleepQuality}
                onChange={(e) => setSleepQuality(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                className={`${selectBase} w-24 shrink-0`}
              >
                {[5, 4, 3, 2, 1].map((q) => (
                  <option key={q} value={q}>
                    Q {q}/5
                  </option>
                ))}
              </select>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                <strong className="text-emerald-800 dark:text-emerald-300 tabular-nums">
                  {formatDurationMinutes(calculateSleepDurationMinutes(bedTime, wakeTime))}
                </strong>
              </span>
            </div>
            <button
              type="submit"
              className="shrink-0 px-3.5 h-9 rounded-full bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-xs font-bold inline-flex items-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              Log Sleep
            </button>
          </div>
        </form>

        {/* 7-day Sleep Bar Chart */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 px-0.5">
            <span className="font-semibold">Last 7 Days</span>
            <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {settings.sleepTargetHours ?? 8}h goal
            </span>
          </div>
          <div className="relative rounded-xl bg-white dark:bg-kaizen-surface border border-slate-200/80 dark:border-white/[0.06] px-2.5 pt-3 pb-2">
            <div className="relative h-14 flex items-end gap-2">
              <div
                className="absolute inset-x-0 border-t border-dashed border-emerald-700/40 dark:border-emerald-400/35 pointer-events-none"
                style={{ bottom: `${(targetSleepMins / maxSleepMins) * 100}%` }}
              />
              {!hasRecentSleep && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="px-2 py-0.5 rounded-full bg-white/90 dark:bg-kaizen-surface/90 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                    No sleep logged yet
                  </span>
                </div>
              )}
              {last7Sleep.map((d) => {
                const pct = d.mins > 0 ? Math.max(12, (d.mins / maxSleepMins) * 100) : 0;
                return (
                  <div key={d.date} className="flex-1 flex flex-col items-center justify-end h-full">
                    <div
                      title={`${d.date}: ${formatDurationMinutes(d.mins)}`}
                      className={`w-full rounded-t-md ${
                        d.mins === 0
                          ? 'h-[2px] bg-slate-200 dark:bg-white/[0.08]'
                          : d.mins >= targetSleepMins
                            ? 'bg-emerald-700 dark:bg-emerald-400'
                            : 'bg-emerald-500/55 dark:bg-emerald-500/45'
                      }`}
                      style={d.mins > 0 ? { height: `${pct}%` } : undefined}
                    />
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-7 gap-2 mt-1.5 text-center">
              {last7Sleep.map((d) => (
                <span
                  key={`${d.date}-lbl`}
                  className={`text-[9px] font-bold leading-none ${
                    d.date === today
                      ? 'text-emerald-800 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {getShortWeekday(d.date)}
                </span>
              ))}
            </div>
          </div>
        </div>

        {sleepLogs.length > 0 && (
          <ul className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
            {sleepLogs.slice(0, 3).map((s) => (
              <li key={s.id} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-900 dark:text-white font-bold tabular-nums min-w-0">
                  {formatDurationMinutes(s.durationMinutes)}{' '}
                  <span className="font-normal text-slate-500 dark:text-slate-400">
                    ({formatHHMM(s.bedTime, settings.timeFormat)}–{formatHHMM(s.wakeTime, settings.timeFormat)}) · Q{s.quality}/5 · {s.date}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label="Delete sleep log"
                  onClick={() => deleteSleepLog(s.id)}
                  className="text-slate-400 hover:text-rose-500 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Collapsible More Vitals */}
      <div className="bg-slate-50/80 dark:bg-kaizen-inset/70 border border-slate-200/90 dark:border-white/[0.07] rounded-2xl overflow-hidden">
        <button
          type="button"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((v) => !v)}
          className="w-full px-3.5 py-3 flex items-center justify-between text-left"
        >
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            More Vitals (SpO₂ · Temp · Glucose · HRV)
          </span>
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform shrink-0 ${
              moreOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
        {moreOpen && (
          <div className="px-3.5 pb-3.5 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!spo2 && !tempC && !glucose && !hrvMs) return;
                addVitalLog({
                  date: today,
                  time: getCurrentTimeHHMM(),
                  spo2Pct: spo2 ? Number(spo2) : undefined,
                  temperatureC: tempC ? Number(tempC) : undefined,
                  bloodGlucoseMgDl: glucose ? Number(glucose) : undefined,
                  hrvMs: hrvMs ? Number(hrvMs) : undefined,
                });
                setSpo2('');
                setTempC('');
                setGlucose('');
                setHrvMs('');
              }}
              className="space-y-2"
            >
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  step="0.1"
                  aria-label="SpO2 percent"
                  placeholder="SpO₂ %"
                  value={spo2}
                  onChange={(e) => setSpo2(e.target.value)}
                  className={`${inputBase} text-center tabular-nums`}
                />
                <input
                  type="number"
                  step="0.1"
                  aria-label="Temperature Celsius"
                  placeholder="Temp °C"
                  value={tempC}
                  onChange={(e) => setTempC(e.target.value)}
                  className={`${inputBase} text-center tabular-nums`}
                />
                <input
                  type="number"
                  step="1"
                  aria-label="Blood glucose mg/dL"
                  placeholder="Glucose mg/dL"
                  value={glucose}
                  onChange={(e) => setGlucose(e.target.value)}
                  className={`${inputBase} text-center tabular-nums`}
                />
                <input
                  type="number"
                  step="1"
                  min={5}
                  max={250}
                  aria-label="Nocturnal HRV RMSSD ms"
                  placeholder="HRV (ms)"
                  value={hrvMs}
                  onChange={(e) => setHrvMs(e.target.value)}
                  className={`${inputBase} text-center tabular-nums`}
                />
              </div>
              <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                Nocturnal HRV tip: ECG straps &amp; Oura/WHOOP rings stay most accurate (&lt;10% MAPE); optical wrist watches can vary &gt;10%.
              </p>
              <button
                type="submit"
                className="w-full h-9 rounded-xl bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-xs font-bold inline-flex items-center justify-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Log Vitals
              </button>
            </form>
            {vitalLogs.length > 0 && (
              <ul className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                {vitalLogs.slice(0, 4).map((v) => {
                  const t = formatLoggedTime(`${v.date}T${v.time}:00`, settings.timeFormat);
                  return (
                    <li key={v.id} className="py-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-300">
                      <span className="tabular-nums min-w-0">
                        {v.spo2Pct !== undefined ? `SpO₂ ${v.spo2Pct}% ` : ''}
                        {v.temperatureC !== undefined ? `Temp ${v.temperatureC}°C ` : ''}
                        {v.bloodGlucoseMgDl !== undefined ? `BG ${v.bloodGlucoseMgDl} mg/dL ` : ''}
                        {v.hrvMs !== undefined ? `HRV ${v.hrvMs} ms ` : ''}
                        <span className="text-slate-400">· {v.date} {t}</span>
                      </span>
                      <button
                        type="button"
                        aria-label="Delete vital log"
                        onClick={() => deleteVitalLog(v.id)}
                        className="text-slate-400 hover:text-rose-500 shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
