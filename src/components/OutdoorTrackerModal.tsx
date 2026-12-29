import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ExternalLink,
  Flame,
  Footprints,
  MapPin,
  Navigation,
  Play,
  Square,
  X,
} from 'lucide-react';
import { LiveRouteMap } from './LiveRouteMap';
import { useFitnessStore } from '../store/useFitnessStore';
import type { GpsPoint, OutdoorActivityType } from '../types/workout';
import { formatDuration } from '../utils/feedback';
import {
  buildGoogleMapsRouteUrl,
  buildNearbySearchUrl,
  buildSvgPolylinePoints,
  calculatePaceMinPerKm,
  calculateRouteDistanceKm,
  estimateOutdoorCalories,
  formatPace,
} from '../utils/routeTracker';

interface OutdoorTrackerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSavedRoute?: (name: string, distanceKm: number) => void;
}

const ACTIVITY_OPTIONS: { id: OutdoorActivityType; label: string }[] = [
  { id: 'run', label: 'Run' },
  { id: 'walk', label: 'Walk' },
  { id: 'hike', label: 'Hike' },
];

export const OutdoorTrackerModal: React.FC<OutdoorTrackerModalProps> = ({
  isOpen,
  onClose,
  onSavedRoute,
}) => {
  const { settings, weightEntries, addOutdoorRoute } = useFitnessStore();
  const isDark = settings.theme === 'dark';
  const latestWeightKg = weightEntries[0]?.weightKg ?? 70;
  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim();

  const [activityType, setActivityType] = useState<OutdoorActivityType>('run');
  const [tracking, setTracking] = useState(false);
  const [points, setPoints] = useState<GpsPoint[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [routeName, setRouteName] = useState('');
  const watchIdRef = useRef<number | null>(null);
  const startedAtRef = useRef<string | null>(null);

  const distanceKm = useMemo(() => calculateRouteDistanceKm(points), [points]);
  const paceMinPerKm = useMemo(
    () => calculatePaceMinPerKm(distanceKm, elapsedSeconds),
    [distanceKm, elapsedSeconds]
  );
  const caloriesBurned = useMemo(
    () => estimateOutdoorCalories(activityType, distanceKm, latestWeightKg),
    [activityType, distanceKm, latestWeightKg]
  );
  const svgRoute = useMemo(
    () => buildSvgPolylinePoints(points, 320, 160, 16),
    [points]
  );
  const mapsRouteUrl = useMemo(
    () => buildGoogleMapsRouteUrl(points, activityType),
    [points, activityType]
  );

  const lastPoint = points.length > 0 ? points[points.length - 1] : undefined;

  const stopWatch = () => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setTracking(false);
  };

  useEffect(() => {
    if (!tracking) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [tracking]);

  useEffect(() => {
    if (!isOpen) {
      stopWatch();
    }
    return () => stopWatch();
  }, [isOpen]);

  const handleStart = () => {
    setGpsError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('Geolocation is not available on this device/browser. You can still launch Google Maps below.');
      return;
    }
    startedAtRef.current = new Date().toISOString();
    setPoints([]);
    setElapsedSeconds(0);
    setTracking(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const next: GpsPoint = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          timestamp: pos.timestamp || Date.now(),
        };
        setPoints((curr) => {
          const prev = curr[curr.length - 1];
          // Filter tiny GPS jitter (< ~3m)
          if (prev) {
            const delta = calculateRouteDistanceKm([prev, next]);
            if (delta < 0.003) return curr;
          }
          return [...curr, next];
        });
      },
      (err) => {
        if (err.code === 1) {
          setGpsError('Location permission denied. Enable GPS access in device settings to record routes.');
        } else if (err.code === 2) {
          setGpsError('GPS signal unavailable. Try moving outdoors or check device location mode.');
        } else {
          setGpsError('Location request timed out. Retrying signal...');
        }
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 12000 }
    );
  };

  const handleSave = () => {
    stopWatch();
    const label =
      routeName.trim() ||
      `Outdoor ${activityType === 'run' ? 'Run' : activityType === 'hike' ? 'Hike' : 'Walk'}`;
    addOutdoorRoute({
      name: label,
      activityType,
      startedAt: startedAtRef.current ?? new Date().toISOString(),
      completedAt: new Date().toISOString(),
      durationSeconds: elapsedSeconds,
      distanceKm,
      avgPaceMinPerKm: paceMinPerKm,
      caloriesBurned,
      points,
    });
    onSavedRoute?.(label, distanceKm);
    setRouteName('');
    setPoints([]);
    setElapsedSeconds(0);
    onClose();
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Outdoor GPS Tracker"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92dvh] bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.08] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 flex items-center justify-center shrink-0">
              <Navigation className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Outdoor GPS Tracker
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Live interactive route map · Google Maps deep links
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close outdoor tracker"
            onClick={onClose}
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Activity Type */}
          <div className="grid grid-cols-3 gap-1.5">
            {ACTIVITY_OPTIONS.map((opt) => {
              const active = activityType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={tracking}
                  onClick={() => setActivityType(opt.id)}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink border-emerald-800 dark:border-emerald-400'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Live Interactive Location Map with Frosted Bottom Stat Dock (Pace Pal inspired, 100% greenscale) */}
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-emerald-400/20">
            <LiveRouteMap
              points={points}
              svgRoute={svgRoute}
              isDark={isDark}
              tracking={tracking}
              mapsApiKey={mapsApiKey}
            />
            <div className="relative z-[500] grid grid-cols-4 divide-x divide-slate-200/80 dark:divide-white/[0.1] bg-kaizen-chrome/90 backdrop-blur-md border-t border-slate-200/80 dark:border-emerald-400/20 py-2.5 px-1">
              <div className="text-center px-1 min-w-0">
                <div className="text-[9px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold">Time</div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5 truncate">
                  {formatDuration(elapsedSeconds)}
                </div>
              </div>
              <div className="text-center px-1 min-w-0">
                <div className="text-[9px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold">Distance</div>
                <div className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5 truncate">
                  {distanceKm.toFixed(2)} km
                </div>
              </div>
              <div className="text-center px-1 min-w-0">
                <div className="text-[9px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold inline-flex items-center justify-center gap-0.5">
                  <Footprints className="h-2.5 w-2.5 text-emerald-700 dark:text-emerald-400" /> Pace
                </div>
                <div className="text-xs font-extrabold text-emerald-800 dark:text-emerald-400 tabular-nums mt-0.5 truncate">
                  {formatPace(paceMinPerKm)}
                </div>
              </div>
              <div className="text-center px-1 min-w-0">
                <div className="text-[9px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold inline-flex items-center justify-center gap-0.5">
                  <Flame className="h-2.5 w-2.5 text-amber-700 dark:text-amber-400" /> Burn
                </div>
                <div className="text-xs font-extrabold text-amber-700 dark:text-amber-400 tabular-nums mt-0.5 truncate">
                  {caloriesBurned} kcal
                </div>
              </div>
            </div>
          </div>

          {gpsError && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/35 text-xs text-amber-900 dark:text-amber-200">
              {gpsError}
            </div>
          )}

          {!tracking && (points.length > 0 || elapsedSeconds > 0) && (
            <input
              type="text"
              value={routeName}
              onChange={(e) => setRouteName(e.target.value)}
              placeholder="Name this route (optional, e.g. Morning Park Loop)"
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
            />
          )}

          {/* Tracking Actions */}
          <div className="flex gap-2">
            {!tracking ? (
              <button
                type="button"
                onClick={handleStart}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[44px]"
              >
                <Play className="h-4 w-4 fill-current" />
                {elapsedSeconds > 0 ? 'Restart Tracking' : 'Start Tracking'}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopWatch}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold min-h-[44px]"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop Tracking
              </button>
            )}
            {!tracking && (points.length > 0 || elapsedSeconds > 0) && (
              <button
                type="button"
                onClick={handleSave}
                className="px-5 py-2.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[44px]"
              >
                Save Route
              </button>
            )}
          </div>

          {/* 1-Tap Google Maps Deep Links */}
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Google Maps Launcher
            </div>
            {mapsRouteUrl && (
              <a
                href={mapsRouteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-xs font-bold text-emerald-900 dark:text-emerald-300"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Route in Google Maps
              </a>
            )}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { q: 'gyms', label: 'Gyms' },
                  { q: 'parks', label: 'Parks' },
                  { q: 'trails', label: 'Trails' },
                ] as const
              ).map(({ q, label }) => (
                <a
                  key={q}
                  href={buildNearbySearchUrl(q, lastPoint)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:border-emerald-500/50"
                >
                  <MapPin className="h-3 w-3 text-emerald-700 dark:text-emerald-400" />
                  {label}
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
