import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Compass, LocateFixed } from 'lucide-react';
import type { GpsPoint } from '../types/workout';

interface LiveRouteMapProps {
  points: GpsPoint[];
  svgRoute: {
    polyline: string;
    start?: { x: number; y: number };
    end?: { x: number; y: number };
  };
  isDark: boolean;
  tracking: boolean;
  mapsApiKey?: string;
}

const DEFAULT_CENTER: [number, number] = [14.5995, 120.9842]; // Neutral default before first GPS fix

export const LiveRouteMap: React.FC<LiveRouteMapProps> = ({
  points,
  svgRoute,
  isDark,
  tracking,
  mapsApiKey,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);
  const startMarkerRef = useRef<L.CircleMarker | null>(null);
  const liveMarkerRef = useRef<L.Marker | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [autoFollow, setAutoFollow] = useState(true);

  const lastPoint = points.length > 0 ? points[points.length - 1] : undefined;
  const useGoogleEmbed = Boolean(mapsApiKey && isOnline && lastPoint);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Initialize Leaflet map (zero API key, interactive CartoDB Light/Dark tiles)
  useEffect(() => {
    if (!isOnline || useGoogleEmbed) return;
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const initialCenter: [number, number] = lastPoint
      ? [lastPoint.lat, lastPoint.lng]
      : DEFAULT_CENTER;

    const map = L.map(container, {
      center: initialCenter,
      zoom: lastPoint ? 16 : 12,
      zoomControl: false,
      attributionControl: true,
    });

    const tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    polylineRef.current = L.polyline([], {
      color: '#10b981',
      weight: 4,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(map);

    map.on('dragstart', () => setAutoFollow(false));
    mapRef.current = map;

    // Ensure proper layout after modal portal mounts
    window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      polylineRef.current = null;
      startMarkerRef.current = null;
      liveMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, useGoogleEmbed]);

  // Swap light/dark tile styling cleanly without reloading OSM tiles
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;
    const pane = container.querySelector('.leaflet-tile-pane') as HTMLElement | null;
    if (pane) {
      pane.style.filter = isDark
        ? 'grayscale(100%) invert(100%) sepia(55%) hue-rotate(92deg) saturate(145%) brightness(0.88) contrast(0.95)'
        : 'grayscale(100%) sepia(35%) hue-rotate(85deg) saturate(145%) brightness(0.98)';
    }
  }, [isDark, isOnline, useGoogleEmbed]);

  // Update route polyline and pulsing live marker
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
          fillColor: '#059669',
          fillOpacity: 1,
        }).addTo(map);
      } else {
        startMarkerRef.current.setLatLng([first.lat, first.lng]);
      }

      const curr = points[points.length - 1];
      const pulseIcon = L.divIcon({
        className: 'kaizen-live-marker',
        html: `<div style="position:relative;width:18px;height:18px;display:flex;align-items:center;justify-content:center;">
          ${tracking ? '<span style="position:absolute;inset:-4px;border-radius:9999px;background:rgba(16,185,129,0.35);animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></span>' : ''}
          <span style="width:12px;height:12px;border-radius:9999px;background:#10b981;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></span>
        </div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      if (!liveMarkerRef.current) {
        liveMarkerRef.current = L.marker([curr.lat, curr.lng], { icon: pulseIcon }).addTo(map);
      } else {
        liveMarkerRef.current.setLatLng([curr.lat, curr.lng]);
        liveMarkerRef.current.setIcon(pulseIcon);
      }

      if (autoFollow) {
        map.setView([curr.lat, curr.lng], Math.max(map.getZoom(), 16), {
          animate: true,
        });
      }
    }
  }, [points, tracking, autoFollow]);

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
          className="w-full h-56 border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          src={`https://www.google.com/maps/embed/v1/view?key=${encodeURIComponent(mapsApiKey!)}&center=${lastPoint.lat},${lastPoint.lng}&zoom=16`}
        />
      ) : isOnline ? (
        <div className="relative h-56 w-full">
          <div
            ref={mapContainerRef}
            className="h-full w-full z-0"
            aria-label="Live interactive GPS route map"
          />
          {!lastPoint && (
            <div className="pointer-events-none absolute inset-x-3 top-3 z-[400] text-center">
              <span className="inline-block px-3 py-1 rounded-full bg-white/90 dark:bg-kaizen-surface/90 border border-slate-200 dark:border-white/[0.1] text-[11px] font-semibold text-slate-700 dark:text-slate-200 shadow-xs">
                Tap Start Tracking to lock onto your live GPS position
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
              stroke="#10b981"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {svgRoute.start && (
            <circle cx={svgRoute.start.x} cy={svgRoute.start.y} r="5" fill="#10b981" stroke="#fff" strokeWidth="1.5" />
          )}
          {svgRoute.end && points.length >= 2 && (
            <circle cx={svgRoute.end.x} cy={svgRoute.end.y} r="5" fill="#f59e0b" stroke="#fff" strokeWidth="1.5" />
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
            : isOnline
              ? 'Live Map (OpenStreetMap)'
              : 'Offline SVG Fallback'}
        </span>
      </div>
    </div>
  );
};
