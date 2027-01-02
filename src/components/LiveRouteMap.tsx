import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Compass, LocateFixed } from 'lucide-react';
import type { GpsPoint } from '../types/workout';

interface LiveRouteMapProps {
  points: GpsPoint[];
  currentLocation?: GpsPoint | null;
  svgRoute: {
    polyline: string;
    start?: { x: number; y: number };
    end?: { x: number; y: number };
  };
  isDark: boolean;
  tracking: boolean;
  mapsApiKey?: string;
  heightClass?: string;
}

const DEFAULT_CENTER: [number, number] = [14.5995, 120.9842];

const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export const LiveRouteMap: React.FC<LiveRouteMapProps> = ({
  points,
  currentLocation,
  svgRoute,
  isDark: _isDark,
  tracking,
  mapsApiKey,
  heightClass = 'h-56',
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);
  const startMarkerRef = useRef<L.CircleMarker | null>(null);
  const liveMarkerRef = useRef<L.Marker | null>(null);
  const tileLoadedRef = useRef(false);
  const tileErrorCountRef = useRef(0);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [tileFailed, setTileFailed] = useState(false);
  const [autoFollow, setAutoFollow] = useState(true);

  const lastPoint =
    points.length > 0 ? points[points.length - 1] : currentLocation ?? undefined;
  const useGoogleEmbed = Boolean(mapsApiKey && isOnline && lastPoint);
  const showLeafletMap = isOnline && !useGoogleEmbed && !tileFailed;

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      tileLoadedRef.current = false;
      tileErrorCountRef.current = 0;
      setTileFailed(false);
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Initialize Leaflet map with keyless natural-color OpenStreetMap tiles (zero greenscale CSS filter)
  useEffect(() => {
    if (!showLeafletMap) return;
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    tileLoadedRef.current = false;
    tileErrorCountRef.current = 0;

    const initialCenter: [number, number] = lastPoint
      ? [lastPoint.lat, lastPoint.lng]
      : DEFAULT_CENTER;

    const map = L.map(container, {
      center: initialCenter,
      zoom: lastPoint ? 16 : 12,
      zoomControl: false,
      attributionControl: true,
    });

    const tileLayer = L.tileLayer(OSM_TILE_URL, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });

    tileLayer.on('tileload', () => {
      tileLoadedRef.current = true;
      tileErrorCountRef.current = 0;
      setTileFailed(false);
    });

    tileLayer.on('tileerror', () => {
      if (tileLoadedRef.current) return;
      tileErrorCountRef.current += 1;
      if (tileErrorCountRef.current >= 4) {
        setTileFailed(true);
      }
    });

    tileLayerRef.current = tileLayer.addTo(map);

    polylineRef.current = L.polyline([], {
      color: '#3b7d5d',
      weight: 4.5,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(map);

    map.on('dragstart', () => setAutoFollow(false));
    mapRef.current = map;

    const invalidateTimer = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(invalidateTimer);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      polylineRef.current = null;
      startMarkerRef.current = null;
      liveMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLeafletMap]);

  // Update route polyline and pulsing live user-location marker
  useEffect(() => {
    const map = mapRef.current;
    const poly = polylineRef.current;
    if (!map || !poly) return;

    const latLngs: [number, number][] = points.map((p) => [p.lat, p.lng]);
    poly.setLatLngs(latLngs);

    if (points.length >= 1) {
      const first = points[0];
      if (!startMarkerRef.current) {
        startMarkerRef.current = L.circleMarker([first.lat, first.lng], {
          radius: 5,
          color: '#ffffff',
          weight: 2,
          fillColor: '#2e664b',
          fillOpacity: 1,
        }).addTo(map);
      } else {
        startMarkerRef.current.setLatLng([first.lat, first.lng]);
      }
    }

    const focusPoint =
      points.length > 0 ? points[points.length - 1] : currentLocation;

    if (focusPoint) {
      const pulseIcon = L.divIcon({
        className: 'kaizen-live-marker',
        html: `<div style="position:relative;width:18px;height:18px;display:flex;align-items:center;justify-content:center;">
          ${tracking || Boolean(currentLocation) ? '<span style="position:absolute;inset:-4px;border-radius:9999px;background:rgba(59,125,93,0.35);animation:ping 1.6s cubic-bezier(0,0,0.2,1) infinite;"></span>' : ''}
          <span style="width:12px;height:12px;border-radius:9999px;background:#3b7d5d;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></span>
        </div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      if (!liveMarkerRef.current) {
        liveMarkerRef.current = L.marker([focusPoint.lat, focusPoint.lng], {
          icon: pulseIcon,
        }).addTo(map);
      } else {
        liveMarkerRef.current.setLatLng([focusPoint.lat, focusPoint.lng]);
        liveMarkerRef.current.setIcon(pulseIcon);
      }

      if (autoFollow) {
        map.setView([focusPoint.lat, focusPoint.lng], Math.max(map.getZoom(), 16), {
          animate: true,
        });
      }
    }
  }, [points, currentLocation, tracking, autoFollow]);

  const handleRecenter = () => {
    setAutoFollow(true);
    const map = mapRef.current;
    if (map && lastPoint) {
      map.setView([lastPoint.lat, lastPoint.lng], 16, { animate: true });
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-kaizen-canvas overflow-hidden relative">
      {useGoogleEmbed && lastPoint ? (
        <iframe
          title="Google Maps live route preview"
          className={`w-full ${heightClass} border-0`}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          src={`https://www.google.com/maps/embed/v1/view?key=${encodeURIComponent(mapsApiKey!)}&center=${lastPoint.lat},${lastPoint.lng}&zoom=16`}
        />
      ) : showLeafletMap ? (
        <div className={`relative ${heightClass} w-full`}>
          <div
            ref={mapContainerRef}
            className="h-full w-full z-0"
            aria-label="Live interactive GPS route map"
          />
          {!lastPoint && (
            <div className="pointer-events-none absolute inset-x-3 top-3 z-[400] text-center">
              <span className="inline-block px-3 py-1 rounded-full bg-white/95 dark:bg-kaizen-surface/95 border border-slate-200 dark:border-white/[0.1] text-[11px] font-semibold text-slate-700 dark:text-slate-200 shadow-xs">
                Waiting for GPS signal...
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={handleRecenter}
            aria-label="Re-center map on current location"
            title="Re-center"
            className={`absolute bottom-7 right-2.5 z-[400] h-9 w-9 rounded-full border shadow-md flex items-center justify-center transition-colors ${
              autoFollow
                ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink border-emerald-700 dark:border-emerald-400'
                : 'bg-white/95 dark:bg-kaizen-surface/95 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
            }`}
          >
            <LocateFixed className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <svg
          viewBox="0 0 320 160"
          className="w-full h-48 block"
          role="img"
          aria-label="Offline GPS route polyline preview"
        >
          <defs>
            <pattern id="kaizen-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800/80"
                strokeWidth="0.7"
              />
            </pattern>
          </defs>
          <rect width="320" height="160" fill="url(#kaizen-grid)" />
          {points.length >= 2 && (
            <polyline
              points={svgRoute.polyline}
              fill="none"
              stroke="#3b7d5d"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {svgRoute.start && (
            <circle cx={svgRoute.start.x} cy={svgRoute.start.y} r="5" fill="#3b7d5d" stroke="#fff" strokeWidth="1.5" />
          )}
          {svgRoute.end && points.length >= 2 && (
            <circle cx={svgRoute.end.x} cy={svgRoute.end.y} r="5" fill="#7da056" stroke="#fff" strokeWidth="1.5" />
          )}
          {points.length === 0 && (
            <text
              x="160"
              y="84"
              textAnchor="middle"
              className="fill-slate-400 dark:fill-slate-500 text-[11px] font-medium"
            >
              Offline mode — GPS polyline will draw here
            </text>
          )}
        </svg>
      )}
      <div className="px-3 py-1.5 bg-white/95 dark:bg-kaizen-surface/95 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
        <span>{points.length} GPS pts recorded</span>
        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
          <Compass className="h-3 w-3" />
          {useGoogleEmbed
            ? 'Google Maps Live'
            : showLeafletMap
              ? 'Natural Map · OSM'
              : 'Offline SVG Fallback'}
        </span>
      </div>
    </div>
  );
};
