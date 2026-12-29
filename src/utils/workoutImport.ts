import type { CompletedSet, Exercise, WorkoutLog, WorkoutLogEntry } from '../types/workout';
import { lbsToKg } from './nutrition';

export interface ParseWorkoutCsvResult {
  logs: WorkoutLog[];
  skippedRows: number;
  matchedExercises: number;
  errors: string[];
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'custom';
}

function parseDurationToSeconds(raw: string | undefined): number {
  if (!raw) return 0;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return 0;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);

  let total = 0;
  const hMatch = trimmed.match(/(\d+)\s*h/);
  const mMatch = trimmed.match(/(\d+)\s*m/);
  const sMatch = trimmed.match(/(\d+)\s*s/);
  if (hMatch) total += Number(hMatch[1]) * 3600;
  if (mMatch) total += Number(mMatch[1]) * 60;
  if (sMatch) total += Number(sMatch[1]);
  if (total > 0) return total;

  const colonParts = trimmed.split(':').map(Number);
  if (colonParts.every((n) => Number.isFinite(n))) {
    if (colonParts.length === 3) return colonParts[0] * 3600 + colonParts[1] * 60 + colonParts[2];
    if (colonParts.length === 2) return colonParts[0] * 60 + colonParts[1];
  }
  return 0;
}

function parseDateIso(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned) return null;

  const normalized = cleaned.includes('T')
    ? cleaned
    : cleaned.replace(/^(\d{4}-\d{2}-\d{2})\s+/, '$1T');
  const dt = new Date(normalized);
  if (!Number.isNaN(dt.getTime())) {
    return dt.toISOString();
  }
  const fallback = new Date(cleaned);
  if (!Number.isNaN(fallback.getTime())) {
    return fallback.toISOString();
  }
  return null;
}

function findHeaderIndex(headers: string[], candidates: string[]): number {
  for (const candidate of candidates) {
    const idx = headers.indexOf(candidate);
    if (idx !== -1) return idx;
  }
  return -1;
}

function matchExerciseId(
  rawName: string,
  normalizedLookup: Map<string, Exercise>,
  exercises: Exercise[]
): { id: string; matched: boolean } {
  const norm = normalizeName(rawName);
  const exact = normalizedLookup.get(norm);
  if (exact) return { id: exact.id, matched: true };

  if (norm.length >= 4) {
    const partial = exercises.find((ex) => {
      const exNorm = normalizeName(ex.name);
      return exNorm.length >= 4 && (exNorm.includes(norm) || norm.includes(exNorm));
    });
    if (partial) return { id: partial.id, matched: true };
  }

  return { id: `imported-${slugify(rawName)}`, matched: false };
}

export function parseWorkoutCsv(
  csvText: string,
  exercises: Exercise[]
): ParseWorkoutCsvResult {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    return {
      logs: [],
      skippedRows: 0,
      matchedExercises: 0,
      errors: ['CSV file is empty or contains no workout rows.'],
    };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim());

  const dateIdx = findHeaderIndex(headers, ['date', 'start_time', 'start time']);
  const endDateIdx = findHeaderIndex(headers, ['end_time', 'end time']);
  const workoutIdx = findHeaderIndex(headers, ['workout name', 'title', 'workout']);
  const durationIdx = findHeaderIndex(headers, ['duration', 'workout duration']);
  const exerciseIdx = findHeaderIndex(headers, ['exercise name', 'exercise_title', 'exercise']);
  const setOrderIdx = findHeaderIndex(headers, ['set order', 'set_index', 'set']);
  const weightKgIdx = findHeaderIndex(headers, ['weight_kg', 'weight (kg)']);
  const weightLbsIdx = findHeaderIndex(headers, ['weight_lbs', 'weight (lbs)', 'weight (lb)']);
  const weightGenericIdx = findHeaderIndex(headers, ['weight']);
  const repsIdx = findHeaderIndex(headers, ['reps']);
  const secondsIdx = findHeaderIndex(headers, ['seconds', 'duration_seconds']);

  const missing: string[] = [];
  if (dateIdx === -1) missing.push('Date / start_time');
  if (exerciseIdx === -1) missing.push('Exercise Name / exercise_title');
  if (missing.length > 0) {
    return {
      logs: [],
      skippedRows: lines.length - 1,
      matchedExercises: 0,
      errors: [`Missing required CSV columns: ${missing.join(', ')}.`],
    };
  }

  const normalizedLookup = new Map<string, Exercise>();
  for (const ex of exercises) {
    normalizedLookup.set(normalizeName(ex.name), ex);
  }

  const usesLbs = weightKgIdx === -1 && weightLbsIdx !== -1;
  const weightIdx = weightKgIdx !== -1 ? weightKgIdx : weightLbsIdx !== -1 ? weightLbsIdx : weightGenericIdx;

  interface SessionAccumulator {
    key: string;
    workoutName: string;
    startedAt: string;
    completedAt?: string;
    durationSeconds: number;
    entriesMap: Map<string, WorkoutLogEntry>;
  }

  const sessions = new Map<string, SessionAccumulator>();
  const matchedExerciseNames = new Set<string>();
  let skippedRows = 0;

  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]);
    const rawDate = cols[dateIdx];
    const startedAt = parseDateIso(rawDate);
    const exerciseName = cols[exerciseIdx]?.trim();

    if (!startedAt || !exerciseName) {
      skippedRows += 1;
      continue;
    }

    const workoutName = (workoutIdx !== -1 ? cols[workoutIdx]?.trim() : '') || 'Imported Workout';
    const sessionKey = `${startedAt.slice(0, 16)}|${workoutName.toLowerCase()}`;

    let session = sessions.get(sessionKey);
    if (!session) {
      const explicitEnd = endDateIdx !== -1 ? parseDateIso(cols[endDateIdx]) : null;
      const durationSeconds =
        durationIdx !== -1 ? parseDurationToSeconds(cols[durationIdx]) : 0;
      session = {
        key: sessionKey,
        workoutName,
        startedAt,
        completedAt: explicitEnd ?? undefined,
        durationSeconds,
        entriesMap: new Map(),
      };
      sessions.set(sessionKey, session);
    }

    const rawSetOrder = setOrderIdx !== -1 ? cols[setOrderIdx]?.trim() : '';
    const parsedSetNum = Number(rawSetOrder);
    const isDropSet = rawSetOrder.toLowerCase() === 'd';

    const rawWeight = weightIdx !== -1 ? Number(cols[weightIdx]) : NaN;
    let weightKg: number | undefined;
    if (Number.isFinite(rawWeight) && rawWeight > 0) {
      const converted = usesLbs ? lbsToKg(rawWeight) : rawWeight;
      weightKg = Math.round(converted * 10) / 10;
    }

    const rawReps = repsIdx !== -1 ? Number(cols[repsIdx]) : NaN;
    const rawSeconds = secondsIdx !== -1 ? Number(cols[secondsIdx]) : NaN;
    let repsStr = '0';
    if (Number.isFinite(rawReps) && rawReps > 0) {
      repsStr = String(Math.round(rawReps));
    } else if (Number.isFinite(rawSeconds) && rawSeconds > 0) {
      repsStr = `${Math.round(rawSeconds)}s`;
    }

    const match = matchExerciseId(exerciseName, normalizedLookup, exercises);
    if (match.matched) {
      matchedExerciseNames.add(match.id);
    }

    const hasReps = Number.isFinite(rawReps) && rawReps > 0;
    const isTimed = !hasReps && Number.isFinite(rawSeconds) && rawSeconds > 0;

    let entry = session.entriesMap.get(exerciseName.toLowerCase());
    if (!entry) {
      entry = {
        exerciseId: match.id,
        exerciseName,
        sets: [],
        setStyle: isTimed ? 'timed' : undefined,
      };
      session.entriesMap.set(exerciseName.toLowerCase(), entry);
    }

    const setNumber =
      Number.isFinite(parsedSetNum) && parsedSetNum >= 1
        ? Math.round(parsedSetNum)
        : rawSetOrder === '0'
          ? 1
          : entry.sets.length + 1;

    const completedSet: CompletedSet = {
      setNumber,
      reps: repsStr,
      weight: weightKg,
      completed: true,
      ...(isDropSet ? { isDropSet: true } : {}),
    };
    entry.sets.push(completedSet);
  }

  const logs: WorkoutLog[] = Array.from(sessions.values())
    .map((s) => {
      const entries = Array.from(s.entriesMap.values());
      const startMs = Date.parse(s.startedAt);
      const completedAt =
        s.completedAt ||
        new Date(startMs + Math.max(60, s.durationSeconds || 1800) * 1000).toISOString();
      const durationSeconds =
        s.durationSeconds > 0
          ? s.durationSeconds
          : Math.max(0, Math.round((Date.parse(completedAt) - startMs) / 1000));

      return {
        id: `csv-${slugify(s.workoutName)}-${s.startedAt.slice(0, 16).replace(/[^0-9]/g, '')}`,
        planId: 'imported-csv',
        planName: s.workoutName,
        startedAt: s.startedAt,
        completedAt,
        durationSeconds,
        entries,
      };
    })
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  return {
    logs,
    skippedRows,
    matchedExercises: matchedExerciseNames.size,
    errors: logs.length === 0 ? ['No valid workout sessions found in CSV.'] : [],
  };
}
