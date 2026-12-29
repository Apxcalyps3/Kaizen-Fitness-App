import type { OutdoorActivityType, OutdoorRoute } from '../types/workout';
import { haversineDistanceKm } from './routeTracker';

export const STRAVA_UPLOAD_URL = 'https://www.strava.com/upload/select';

const ACTIVITY_TO_STRAVA_TYPE: Record<OutdoorActivityType, string> = {
  run: 'running',
  walk: 'walking',
  hike: 'hiking',
  cycle: 'cycling',
};

const ACTIVITY_TO_TCX_SPORT: Record<OutdoorActivityType, 'Running' | 'Biking' | 'Other'> = {
  run: 'Running',
  cycle: 'Biking',
  walk: 'Other',
  hike: 'Other',
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildGpxXml(route: OutdoorRoute): string {
  const stravaType = ACTIVITY_TO_STRAVA_TYPE[route.activityType] ?? 'workout';
  const name = escapeXml(route.name || `Kaizen ${route.activityType}`);
  const startIso = route.startedAt || new Date().toISOString();

  const trkpts = route.points
    .map((p) => {
      const ele =
        typeof p.altitude === 'number' && Number.isFinite(p.altitude)
          ? `<ele>${p.altitude.toFixed(1)}</ele>`
          : '';
      const time = new Date(p.timestamp || Date.now()).toISOString();
      return `      <trkpt lat="${p.lat.toFixed(7)}" lon="${p.lng.toFixed(7)}">${ele}<time>${time}</time></trkpt>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Kaizen Fitness" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${name}</name>
    <time>${escapeXml(startIso)}</time>
  </metadata>
  <trk>
    <name>${name}</name>
    <type>${stravaType}</type>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`;
}

export async function exportRouteGpx(
  route: OutdoorRoute
): Promise<{ ok: boolean; method: 'share' | 'download'; filename: string }> {
  const xml = buildGpxXml(route);
  const slug = (route.name || 'kaizen-route')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const filename = `${slug || 'kaizen-route'}.gpx`;

  try {
    const file = new File([xml], filename, { type: 'application/gpx+xml' });
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        title: route.name,
        text: `Kaizen ${route.activityType} route (${route.distanceKm.toFixed(2)} km)`,
        files: [file],
      });
      return { ok: true, method: 'share', filename };
    }
  } catch {
    // Fall back to browser download
  }

  const blob = new Blob([xml], { type: 'application/gpx+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { ok: true, method: 'download', filename };
}

export function buildTcxXml(route: OutdoorRoute): string {
  const sport = ACTIVITY_TO_TCX_SPORT[route.activityType] ?? 'Other';
  const startIso = route.startedAt || new Date().toISOString();
  const totalTimeSeconds = Math.max(0, Math.round(route.durationSeconds || 0));
  const totalDistanceMeters = Math.max(0, (route.distanceKm || 0) * 1000);
  const calories = Math.max(0, Math.round(route.caloriesBurned || 0));
  const notes = escapeXml(route.name || `Kaizen ${route.activityType}`);

  let cumulativeMeters = 0;
  const trackpoints = route.points
    .map((p, idx) => {
      if (idx > 0) {
        cumulativeMeters += haversineDistanceKm(route.points[idx - 1], p) * 1000;
      }
      const time = new Date(p.timestamp || Date.now()).toISOString();
      const alt =
        typeof p.altitude === 'number' && Number.isFinite(p.altitude)
          ? `\n            <AltitudeMeters>${p.altitude.toFixed(1)}</AltitudeMeters>`
          : '';
      return `          <Trackpoint>
            <Time>${time}</Time>
            <Position>
              <LatitudeDegrees>${p.lat.toFixed(7)}</LatitudeDegrees>
              <LongitudeDegrees>${p.lng.toFixed(7)}</LongitudeDegrees>
            </Position>${alt}
            <DistanceMeters>${cumulativeMeters.toFixed(1)}</DistanceMeters>
          </Trackpoint>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
  <Activities>
    <Activity Sport="${sport}">
      <Id>${escapeXml(startIso)}</Id>
      <Lap StartTime="${escapeXml(startIso)}">
        <TotalTimeSeconds>${totalTimeSeconds.toFixed(1)}</TotalTimeSeconds>
        <DistanceMeters>${totalDistanceMeters.toFixed(1)}</DistanceMeters>
        <Calories>${calories}</Calories>
        <Intensity>Active</Intensity>
        <TriggerMethod>Manual</TriggerMethod>
        <Track>
${trackpoints}
        </Track>
      </Lap>
      <Notes>${notes}</Notes>
    </Activity>
  </Activities>
</TrainingCenterDatabase>`;
}

export async function exportRouteTcx(
  route: OutdoorRoute
): Promise<{ ok: boolean; method: 'share' | 'download'; filename: string }> {
  const xml = buildTcxXml(route);
  const slug = (route.name || 'kaizen-route')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const filename = `${slug || 'kaizen-route'}.tcx`;

  try {
    const file = new File([xml], filename, { type: 'application/vnd.garmin.tcx+xml' });
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        title: route.name,
        text: `Kaizen ${route.activityType} route (${route.distanceKm.toFixed(2)} km)`,
        files: [file],
      });
      return { ok: true, method: 'share', filename };
    }
  } catch {
    // Fall back to browser download
  }

  const blob = new Blob([xml], { type: 'application/vnd.garmin.tcx+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { ok: true, method: 'download', filename };
}
