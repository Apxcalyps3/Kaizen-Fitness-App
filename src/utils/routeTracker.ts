import type { GpsPoint, OutdoorActivityType } from '../types/workout';

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in kilometers between two GPS points
 * using the Haversine formula.
 */
export function haversineDistanceKm(
  a: Pick<GpsPoint, 'lat' | 'lng'>,
  b: Pick<GpsPoint, 'lat' | 'lng'>
): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);
  const h =
    sinHalfLat * sinHalfLat +
    Math.cos(lat1) * Math.cos(lat2) * sinHalfLng * sinHalfLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return EARTH_RADIUS_KM * c;
}

export function shouldAcceptGpsPoint(
  prev: GpsPoint | undefined,
  next: GpsPoint,
  activityType: OutdoorActivityType = 'run'
): boolean {
  if (
    !Number.isFinite(next.lat) ||
    !Number.isFinite(next.lng) ||
    !Number.isFinite(next.timestamp)
  ) {
    return false;
  }
  if (typeof next.accuracy === 'number' && next.accuracy > 35) {
    return false;
  }
  if (!prev) return true;

  const distMeters = haversineDistanceKm(prev, next) * 1000;
  if (distMeters < 4) {
    return false;
  }
  const dtSeconds = Math.max(0.5, (next.timestamp - prev.timestamp) / 1000);
  const speedMs = distMeters / dtSeconds;
  const maxSpeedMs = activityType === 'cycle' ? 25 : 12;
  if (speedMs > maxSpeedMs) {
    return false;
  }
  return true;
}

export function calculateRouteDistanceKm(points: GpsPoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineDistanceKm(points[i - 1], points[i]);
  }
  return Math.round(total * 1000) / 1000;
}

export function calculatePaceMinPerKm(
  distanceKm: number,
  durationSeconds: number
): number | null {
  if (!Number.isFinite(distanceKm) || distanceKm < 0.02) return null;
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return null;
  const minutes = durationSeconds / 60;
  return Math.round((minutes / distanceKm) * 100) / 100;
}

export function calculateSpeedKmh(
  distanceKm: number,
  durationSeconds: number
): number | null {
  if (!Number.isFinite(distanceKm) || distanceKm < 0.02) return null;
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return null;
  const hours = durationSeconds / 3600;
  return Math.round((distanceKm / hours) * 10) / 10;
}

export const JOG_GRACE_PERIOD_SECONDS = 15;
export const STOP_MUTE_SPEED_KMH = 1.5;

export const ACTIVITY_PACE_DEFAULTS: Record<
  OutdoorActivityType,
  { paceInput: string; speedInput: string; defaultMode: 'pace' | 'speed'; splitKm: number }
> = {
  run: { paceInput: '6:00', speedInput: '10.0', defaultMode: 'pace', splitKm: 1.0 },
  walk: { paceInput: '11:00', speedInput: '5.5', defaultMode: 'pace', splitKm: 0.5 },
  hike: { paceInput: '13:00', speedInput: '4.5', defaultMode: 'pace', splitKm: 0.5 },
  cycle: { paceInput: '3:20', speedInput: '18.0', defaultMode: 'speed', splitKm: 5.0 },
};

export type IntervalPhase = 'jog' | 'walk' | 'done';

export interface IntervalConfig {
  enabled: boolean;
  jogSeconds: number;
  walkSeconds: number;
  rounds: number | null; // null = continuous
}

export interface IntervalState {
  phase: IntervalPhase;
  round: number;
  totalRounds: number | null;
  phaseElapsedSeconds: number;
  phaseRemainingSeconds: number;
  phaseStartedAtElapsedSeconds: number;
}

export function computeIntervalState(
  elapsedSeconds: number,
  config: IntervalConfig
): IntervalState | null {
  if (!config.enabled) return null;
  const jogSec = Math.max(10, Math.round(config.jogSeconds));
  const walkSec = Math.max(0, Math.round(config.walkSeconds));
  const cycleSec = jogSec + walkSec;
  const safeElapsed = Math.max(0, Math.floor(elapsedSeconds));
  const totalRounds =
    typeof config.rounds === 'number' && Number.isFinite(config.rounds) && config.rounds > 0
      ? Math.round(config.rounds)
      : null;

  if (totalRounds !== null && safeElapsed >= totalRounds * cycleSec) {
    return {
      phase: 'done',
      round: totalRounds,
      totalRounds,
      phaseElapsedSeconds: 0,
      phaseRemainingSeconds: 0,
      phaseStartedAtElapsedSeconds: totalRounds * cycleSec,
    };
  }

  const roundIndex = Math.floor(safeElapsed / cycleSec);
  const offsetInCycle = safeElapsed - roundIndex * cycleSec;
  const round = roundIndex + 1;

  if (offsetInCycle < jogSec || walkSec === 0) {
    return {
      phase: 'jog',
      round,
      totalRounds,
      phaseElapsedSeconds: offsetInCycle,
      phaseRemainingSeconds: Math.max(0, jogSec - offsetInCycle),
      phaseStartedAtElapsedSeconds: roundIndex * cycleSec,
    };
  }

  const walkElapsed = offsetInCycle - jogSec;
  return {
    phase: 'walk',
    round,
    totalRounds,
    phaseElapsedSeconds: walkElapsed,
    phaseRemainingSeconds: Math.max(0, walkSec - walkElapsed),
    phaseStartedAtElapsedSeconds: roundIndex * cycleSec + jogSec,
  };
}

export function shouldSuppressPaceAlert(params: {
  intervalState: IntervalState | null;
  currentSpeedKmh: number | null;
  rawZone: PaceZone;
}): boolean {
  const { intervalState, currentSpeedKmh, rawZone } = params;
  if (intervalState) {
    if (intervalState.phase === 'walk' || intervalState.phase === 'done') {
      return true;
    }
    if (
      intervalState.phase === 'jog' &&
      intervalState.phaseElapsedSeconds < JOG_GRACE_PERIOD_SECONDS
    ) {
      return true;
    }
  }
  if (
    rawZone === 'too_slow' &&
    currentSpeedKmh !== null &&
    Number.isFinite(currentSpeedKmh) &&
    currentSpeedKmh < STOP_MUTE_SPEED_KMH
  ) {
    return true;
  }
  return false;
}

export interface HysteresisState {
  candidate: PaceZone;
  streak: number;
  confirmed: PaceZone;
}

export function updateHysteresisZone(
  rawZone: PaceZone,
  prev: HysteresisState,
  requiredConsecutive = 2
): HysteresisState {
  if (rawZone === 'none') {
    return { candidate: 'none', streak: 0, confirmed: 'none' };
  }
  if (rawZone === 'on_target') {
    return { candidate: 'on_target', streak: 1, confirmed: 'on_target' };
  }
  const streak = prev.candidate === rawZone ? prev.streak + 1 : 1;
  const confirmed = streak >= Math.max(1, requiredConsecutive) ? rawZone : prev.confirmed;
  return { candidate: rawZone, streak, confirmed };
}

export function calculateRollingPaceAndSpeed(
  points: GpsPoint[],
  windowMeters = 150,
  minTimestampMs?: number
): { paceMinPerKm: number | null; speedKmh: number | null } {
  const scoped =
    typeof minTimestampMs === 'number' && Number.isFinite(minTimestampMs)
      ? points.filter((p) => p.timestamp >= minTimestampMs)
      : points;
  if (scoped.length < 2) return { paceMinPerKm: null, speedKmh: null };
  let accMeters = 0;
  let startIdx = scoped.length - 1;
  for (let i = scoped.length - 1; i >= 1; i -= 1) {
    accMeters += haversineDistanceKm(scoped[i - 1], scoped[i]) * 1000;
    startIdx = i - 1;
    if (accMeters >= windowMeters) break;
  }
  const dtSeconds = (scoped[scoped.length - 1].timestamp - scoped[startIdx].timestamp) / 1000;
  const distKm = accMeters / 1000;
  if (dtSeconds <= 1 || distKm < 0.02) {
    return { paceMinPerKm: null, speedKmh: null };
  }
  return {
    paceMinPerKm: calculatePaceMinPerKm(distKm, dtSeconds),
    speedKmh: calculateSpeedKmh(distKm, dtSeconds),
  };
}

export interface KmSplit {
  km: number;
  durationSeconds: number;
  paceMinPerKm: number | null;
  speedKmh: number | null;
}

export function computeKmSplits(points: GpsPoint[]): KmSplit[] {
  if (points.length < 2) return [];
  const splits: KmSplit[] = [];
  let splitDistKm = 0;
  let splitStartTs = points[0].timestamp;

  for (let i = 1; i < points.length; i += 1) {
    const segKm = haversineDistanceKm(points[i - 1], points[i]);
    splitDistKm += segKm;
    if (splitDistKm >= 1.0) {
      const durSec = Math.max(1, Math.round((points[i].timestamp - splitStartTs) / 1000));
      splits.push({
        km: splits.length + 1,
        durationSeconds: durSec,
        paceMinPerKm: calculatePaceMinPerKm(splitDistKm, durSec),
        speedKmh: calculateSpeedKmh(splitDistKm, durSec),
      });
      splitDistKm = 0;
      splitStartTs = points[i].timestamp;
    }
  }
  return splits;
}

export type PaceZone = 'on_target' | 'too_slow' | 'too_fast' | 'none';

/**
 * Evaluates current pace (min/km) against a target pace ± tolerance (in seconds/km).
 * Lower min/km means faster.
 */
export function evaluatePaceZone(
  currentPaceMinPerKm: number | null,
  targetPaceMinPerKm: number | null,
  toleranceSeconds = 15
): PaceZone {
  if (
    currentPaceMinPerKm === null ||
    targetPaceMinPerKm === null ||
    targetPaceMinPerKm <= 0
  ) {
    return 'none';
  }
  const diffSec = (currentPaceMinPerKm - targetPaceMinPerKm) * 60;
  if (diffSec > toleranceSeconds) return 'too_slow';
  if (diffSec < -toleranceSeconds) return 'too_fast';
  return 'on_target';
}

/**
 * Evaluates current speed (km/h) against a target speed ± tolerance (in km/h).
 */
export function evaluateSpeedZone(
  currentSpeedKmh: number | null,
  targetSpeedKmh: number | null,
  toleranceKmh = 2
): PaceZone {
  if (
    currentSpeedKmh === null ||
    targetSpeedKmh === null ||
    targetSpeedKmh <= 0
  ) {
    return 'none';
  }
  const diff = currentSpeedKmh - targetSpeedKmh;
  if (diff < -toleranceKmh) return 'too_slow';
  if (diff > toleranceKmh) return 'too_fast';
  return 'on_target';
}

export function paceMinPerKmToSpeedKmh(paceMinPerKm: number | null): number | null {
  if (paceMinPerKm === null || !Number.isFinite(paceMinPerKm) || paceMinPerKm <= 0) {
    return null;
  }
  return Math.round((60 / paceMinPerKm) * 10) / 10;
}

export function speedKmhToPaceMinPerKm(speedKmh: number | null): number | null {
  if (speedKmh === null || !Number.isFinite(speedKmh) || speedKmh <= 0) {
    return null;
  }
  return Math.round((60 / speedKmh) * 100) / 100;
}

/**
 * Parses plain minutes ("30", "45.5"), "mm:ss" ("30:00"), or "h:mm:ss" ("1:15:00")
 * into positive total minutes.
 */
export function parseDurationToMinutes(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const mins = Number(trimmed);
    return Number.isFinite(mins) && mins > 0 ? mins : null;
  }

  const hms = /^(\d{1,2}):([0-5]\d):([0-5]\d)$/.exec(trimmed);
  if (hms) {
    const mins = Number(hms[1]) * 60 + Number(hms[2]) + Number(hms[3]) / 60;
    return mins > 0 ? mins : null;
  }

  const ms = /^(\d{1,3}):([0-5]\d)$/.exec(trimmed);
  if (ms) {
    const mins = Number(ms[1]) + Number(ms[2]) / 60;
    return mins > 0 ? mins : null;
  }

  return null;
}

export function computeTargetPaceFromGoal(
  distanceKm: number,
  durationMinutes: number
): { paceMinPerKm: number; speedKmh: number } | null {
  if (
    !Number.isFinite(distanceKm) ||
    distanceKm <= 0 ||
    !Number.isFinite(durationMinutes) ||
    durationMinutes <= 0
  ) {
    return null;
  }
  const paceMinPerKm = Math.round((durationMinutes / distanceKm) * 100) / 100;
  const speedKmh = Math.round((distanceKm / (durationMinutes / 60)) * 10) / 10;
  return { paceMinPerKm, speedKmh };
}

export function formatPace(paceMinPerKm: number | null): string {
  if (paceMinPerKm === null || !Number.isFinite(paceMinPerKm) || paceMinPerKm <= 0) {
    return '--:--';
  }
  const mins = Math.floor(paceMinPerKm);
  const secs = Math.round((paceMinPerKm - mins) * 60);
  const adjMins = secs === 60 ? mins + 1 : mins;
  const adjSecs = secs === 60 ? 0 : secs;
  return `${adjMins}:${String(adjSecs).padStart(2, '0')} /km`;
}

export function estimateOutdoorCalories(
  activityType: OutdoorActivityType,
  distanceKm: number,
  weightKg: number
): number {
  const safeWeight = Math.max(35, Number.isFinite(weightKg) ? weightKg : 70);
  const safeDist = Math.max(0, Number.isFinite(distanceKm) ? distanceKm : 0);
  // Rough kcal/kg/km: cycle ~0.42, walk ~0.72, hike ~0.88, run ~1.03
  const factor =
    activityType === 'run'
      ? 1.03
      : activityType === 'hike'
        ? 0.88
        : activityType === 'cycle'
          ? 0.42
          : 0.72;
  return Math.round(safeDist * safeWeight * factor);
}

export function buildSvgPolylinePoints(
  points: GpsPoint[],
  width = 300,
  height = 160,
  padding = 14
): { polyline: string; start?: { x: number; y: number }; end?: { x: number; y: number } } {
  if (points.length === 0) return { polyline: '' };
  if (points.length === 1) {
    const mid = { x: width / 2, y: height / 2 };
    return { polyline: `${mid.x},${mid.y}`, start: mid, end: mid };
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }

  const latSpan = Math.max(0.0001, maxLat - minLat);
  const lngSpan = Math.max(0.0001, maxLng - minLng);
  const drawW = Math.max(10, width - padding * 2);
  const drawH = Math.max(10, height - padding * 2);

  const scale = Math.min(drawW / lngSpan, drawH / latSpan);
  const offsetX = padding + (drawW - lngSpan * scale) / 2;
  const offsetY = padding + (drawH - latSpan * scale) / 2;

  const projected = points.map((p) => ({
    x: Math.round((offsetX + (p.lng - minLng) * scale) * 10) / 10,
    y: Math.round((offsetY + (maxLat - p.lat) * scale) * 10) / 10,
  }));

  return {
    polyline: projected.map((pt) => `${pt.x},${pt.y}`).join(' '),
    start: projected[0],
    end: projected[projected.length - 1],
  };
}

export function buildGoogleMapsRouteUrl(
  points: GpsPoint[],
  activityType: OutdoorActivityType = 'walk',
  maxWaypoints = 6
): string | null {
  if (points.length === 0) return null;
  const travelMode = activityType === 'cycle' ? 'bicycling' : 'walking';
  const fmt = (p: GpsPoint) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;

  if (points.length === 1) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fmt(points[0]))}`;
  }

  const origin = fmt(points[0]);
  const destination = fmt(points[points.length - 1]);
  const inner = points.slice(1, -1);

  const sampled: GpsPoint[] = [];
  if (inner.length <= maxWaypoints) {
    sampled.push(...inner);
  } else if (maxWaypoints > 0) {
    const step = inner.length / maxWaypoints;
    for (let i = 0; i < maxWaypoints; i += 1) {
      sampled.push(inner[Math.floor(i * step)]);
    }
  }

  const params = new URLSearchParams({
    api: '1',
    origin,
    destination,
    travelmode: travelMode,
  });
  if (sampled.length > 0) {
    params.set('waypoints', sampled.map(fmt).join('|'));
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function buildNearbySearchUrl(
  query: 'gyms' | 'parks' | 'trails' | string,
  near?: Pick<GpsPoint, 'lat' | 'lng'>
): string {
  const cleanQuery = query.trim() || 'gyms';
  if (near && Number.isFinite(near.lat) && Number.isFinite(near.lng)) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${cleanQuery} near ${near.lat.toFixed(5)},${near.lng.toFixed(5)}`
    )}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${cleanQuery} near me`
  )}`;
}
