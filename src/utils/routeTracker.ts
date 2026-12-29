import type { GpsPoint, OutdoorActivityType } from '../types/workout';

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in kilometers between two GPS points
 * using the Haversine formula.
 */
export function haversineDistanceKm(a: Pick<GpsPoint, 'lat' | 'lng'>, b: Pick<GpsPoint, 'lat' | 'lng'>): number {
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
  // Rough kcal/kg/km: walk ~0.72, hike ~0.88, run ~1.03
  const factor =
    activityType === 'run' ? 1.03 : activityType === 'hike' ? 0.88 : 0.72;
  return Math.round(safeDist * safeWeight * factor);
}

/**
 * Projects GPS coordinates into an SVG polyline points string (zero API key, 100% offline).
 */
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

  // Preserve rough aspect ratio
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

/**
 * Samples up to `maxWaypoints` evenly spaced intermediate points so the
 * Google Maps deep link stays compact and valid.
 */
export function buildGoogleMapsRouteUrl(
  points: GpsPoint[],
  activityType: OutdoorActivityType = 'walk',
  maxWaypoints = 6
): string | null {
  if (points.length === 0) return null;
  const travelMode = activityType === 'run' ? 'walking' : 'walking';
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
