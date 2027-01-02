import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Download, ExternalLink, Trash2, X } from 'lucide-react';
import type { OutdoorRoute } from '../types/workout';
import { formatDuration } from '../utils/feedback';
import {
  buildGoogleMapsRouteUrl,
  buildSvgPolylinePoints,
  computeKmSplits,
  formatPace,
} from '../utils/routeTracker';
import { STRAVA_UPLOAD_URL, exportRouteGpx, exportRouteTcx } from '../utils/stravaExport';
import { LiveRouteMap } from './LiveRouteMap';

interface SavedRouteDetailModalProps {
  route: OutdoorRoute | null;
  isDark: boolean;
  onClose: () => void;
  onDelete: (id: string) => void;
}

export const SavedRouteDetailModal: React.FC<SavedRouteDetailModalProps> = ({
  route,
  isDark,
  onClose,
  onDelete,
}) => {
  const svgRoute = useMemo(
    () => (route ? buildSvgPolylinePoints(route.points, 320, 160, 16) : { polyline: '' }),
    [route]
  );
  const splits = useMemo(() => (route ? computeKmSplits(route.points) : []), [route]);

  if (!route) return null;

  const isCycling = route.activityType === 'cycle';
  const mapsUrl = buildGoogleMapsRouteUrl(route.points, route.activityType);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={route.name}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.08] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {route.name}
            </h2>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold">
              {route.activityType} · {route.completedAt.slice(0, 10)}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close route details"
            onClick={onClose}
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-kaizen-inset flex items-center justify-center text-slate-500 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] space-y-3">
          <LiveRouteMap
            points={route.points}
            svgRoute={svgRoute}
            isDark={isDark}
            tracking={false}
            heightClass="h-52"
          />

          <div className="grid grid-cols-4 gap-1 rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.06] p-2.5 text-center">
            <div>
              <div className="text-[9px] uppercase font-bold text-slate-400">Dist</div>
              <div className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300 tabular-nums">
                {route.distanceKm.toFixed(2)} km
              </div>
            </div>
            <div>
              <div className="text-[9px] uppercase font-bold text-slate-400">Time</div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
                {formatDuration(route.durationSeconds)}
              </div>
            </div>
            <div>
              <div className="text-[9px] uppercase font-bold text-slate-400">
                {isCycling ? 'Speed' : 'Pace'}
              </div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
                {isCycling
                  ? `${(route.avgSpeedKmh ?? 0).toFixed(1)} km/h`
                  : formatPace(route.avgPaceMinPerKm)}
              </div>
            </div>
            <div>
              <div className="text-[9px] uppercase font-bold text-slate-400">Burn</div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
                {route.caloriesBurned} kcal
              </div>
            </div>
          </div>

          {splits.length > 0 && (
            <div className="rounded-2xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] p-3 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                Per-km Splits
              </div>
              {splits.map((s) => (
                <div
                  key={s.km}
                  className="flex items-center justify-between text-[11px] tabular-nums"
                >
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    KM {s.km}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {formatDuration(s.durationSeconds)}
                  </span>
                  <span className="font-bold text-emerald-800 dark:text-emerald-300">
                    {isCycling
                      ? `${(s.speedKmh ?? 0).toFixed(1)} km/h`
                      : formatPace(s.paceMinPerKm)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void exportRouteGpx(route)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[42px]"
            >
              <Download className="h-3.5 w-3.5" />
              Export GPX / Strava
            </button>
            <button
              type="button"
              onClick={() => void exportRouteTcx(route)}
              className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-full border border-emerald-700/40 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 text-xs font-bold text-emerald-900 dark:text-emerald-200 min-h-[42px]"
            >
              <Download className="h-3.5 w-3.5" />
              TCX
            </button>
            <a
              href={STRAVA_UPLOAD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-full border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-kaizen-inset text-xs font-bold text-slate-700 dark:text-slate-200 min-h-[42px]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Strava
            </a>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
            {mapsUrl ? (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 dark:text-emerald-400 hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open in Google Maps
              </a>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => {
                onDelete(route.id);
                onClose();
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Route
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
