import type { HeartRateLog } from '../types/workout';

export type BloodPressureCategory =
  | 'Normal'
  | 'Elevated'
  | 'Stage 1'
  | 'Stage 2'
  | 'Crisis';

export function classifyBloodPressure(
  systolic: number,
  diastolic: number
): { category: BloodPressureCategory; badgeClasses: string } {
  if (systolic >= 180 || diastolic >= 120) {
    return {
      category: 'Crisis',
      badgeClasses:
        'bg-rose-100 dark:bg-rose-500/20 border-rose-400 dark:border-rose-500/45 text-rose-900 dark:text-rose-200',
    };
  }
  if (systolic >= 140 || diastolic >= 90) {
    return {
      category: 'Stage 2',
      badgeClasses:
        'bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/35 text-rose-800 dark:text-rose-300',
    };
  }
  if (systolic >= 130 || diastolic >= 80) {
    return {
      category: 'Stage 1',
      badgeClasses:
        'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/35 text-amber-800 dark:text-amber-300',
    };
  }
  if (systolic >= 120 && diastolic < 80) {
    return {
      category: 'Elevated',
      badgeClasses:
        'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300',
    };
  }
  return {
    category: 'Normal',
    badgeClasses:
      'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-300',
  };
}

/**
 * Calculates sleep duration in minutes from HH:mm bedTime and wakeTime,
 * cleanly handling overnight rollover past midnight.
 */
export function calculateSleepDurationMinutes(
  bedTime: string,
  wakeTime: string
): number {
  const parse = (hhmm: string): number | null => {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((hhmm ?? '').trim());
    if (!m) return null;
    return Number(m[1]) * 60 + Number(m[2]);
  };
  const bed = parse(bedTime);
  const wake = parse(wakeTime);
  if (bed === null || wake === null) return 0;
  let diff = wake - bed;
  if (diff <= 0) diff += 24 * 60;
  return diff;
}

export function formatDurationMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function averageRestingBpm(
  logs: HeartRateLog[],
  days = 7,
  referenceDate?: Date
): number | null {
  const ref = referenceDate ? new Date(referenceDate) : new Date();
  const cutoff = new Date(ref);
  cutoff.setDate(cutoff.getDate() - Math.max(1, days) + 1);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  const resting = logs.filter(
    (l) =>
      (l.context === 'resting' || l.context === 'morning') &&
      l.date >= cutoffStr &&
      Number.isFinite(l.bpm) &&
      l.bpm > 0
  );
  if (resting.length === 0) return null;
  const sum = resting.reduce((acc, l) => acc + l.bpm, 0);
  return Math.round(sum / resting.length);
}
