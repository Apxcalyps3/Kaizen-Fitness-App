import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import type { GpsPoint } from '../types/workout';

export type LocationPermissionResult = 'granted' | 'denied' | 'prompt';

export interface LocationErrorInfo {
  code: 'permission_denied' | 'unavailable' | 'timeout' | 'unsupported' | 'unknown';
  message: string;
}

export function isNativeLocationAvailable(): boolean {
  try {
    return (
      Capacitor.isNativePlatform() &&
      Capacitor.isPluginAvailable('Geolocation')
    );
  } catch {
    return false;
  }
}

function mapLocationError(err: unknown): LocationErrorInfo {
  const msg =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message: unknown }).message)
      : '';
  const code =
    err && typeof err === 'object' && 'code' in err
      ? Number((err as { code: unknown }).code)
      : 0;

  if (code === 1 || /denied|permission/i.test(msg)) {
    return {
      code: 'permission_denied',
      message: 'Location permission denied. Enable GPS access to track your route.',
    };
  }
  if (code === 2 || /unavailable|disabled|location services/i.test(msg)) {
    return {
      code: 'unavailable',
      message: 'GPS signal unavailable. Make sure Location Services are turned on.',
    };
  }
  if (code === 3 || /timeout/i.test(msg)) {
    return {
      code: 'timeout',
      message: 'Timed out waiting for a GPS fix. Move near a window or outdoors.',
    };
  }
  return {
    code: 'unknown',
    message: msg || 'Could not read GPS location.',
  };
}

export async function checkAndRequestLocationPermission(): Promise<LocationPermissionResult> {
  if (isNativeLocationAvailable()) {
    try {
      const current = await Geolocation.checkPermissions();
      if (current.location === 'granted' || current.coarseLocation === 'granted') {
        return 'granted';
      }
      const requested = await Geolocation.requestPermissions({
        permissions: ['location', 'coarseLocation'],
      });
      if (
        requested.location === 'granted' ||
        requested.coarseLocation === 'granted'
      ) {
        return 'granted';
      }
      return 'denied';
    } catch {
      return 'denied';
    }
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return 'denied';
  }
  return 'granted';
}

function toGpsPoint(pos: {
  coords: {
    latitude: number;
    longitude: number;
    accuracy?: number | null;
    altitude?: number | null;
  };
  timestamp?: number;
}): GpsPoint {
  return {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    timestamp: pos.timestamp || Date.now(),
    accuracy:
      typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy)
        ? pos.coords.accuracy
        : undefined,
    altitude:
      typeof pos.coords.altitude === 'number' && Number.isFinite(pos.coords.altitude)
        ? pos.coords.altitude
        : undefined,
  };
}

/**
 * Fetches an immediate initial GPS fix: tries high accuracy first,
 * then falls back to low accuracy / cached position so indoor launches still center quickly.
 */
export async function getCurrentLocationFix(): Promise<{
  point?: GpsPoint;
  error?: LocationErrorInfo;
}> {
  if (isNativeLocationAvailable()) {
    const perm = await checkAndRequestLocationPermission();
    if (perm !== 'granted') {
      return {
        error: {
          code: 'permission_denied',
          message: 'Location permission denied. Tap Retry / Grant Location to enable GPS.',
        },
      };
    }
    try {
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 15000,
      });
      return { point: toGpsPoint(pos) };
    } catch {
      try {
        const fallback = await Geolocation.getCurrentPosition({
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 60000,
        });
        return { point: toGpsPoint(fallback) };
      } catch (err) {
        return { error: mapLocationError(err) };
      }
    }
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return {
      error: {
        code: 'unsupported',
        message: 'Geolocation is not supported in this browser.',
      },
    };
  }

  const getWeb = (options: PositionOptions) =>
    new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, options);
    });

  try {
    const pos = await getWeb({
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 15000,
    });
    return { point: toGpsPoint(pos) };
  } catch {
    try {
      const fallback = await getWeb({
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 60000,
      });
      return { point: toGpsPoint(fallback) };
    } catch (err) {
      return { error: mapLocationError(err) };
    }
  }
}

export async function watchLocation(
  onPoint: (point: GpsPoint) => void,
  onError: (err: LocationErrorInfo) => void
): Promise<() => void> {
  if (isNativeLocationAvailable()) {
    const perm = await checkAndRequestLocationPermission();
    if (perm !== 'granted') {
      onError({
        code: 'permission_denied',
        message: 'Location permission denied. Tap Retry / Grant Location to enable GPS.',
      });
      return () => {};
    }

    const watchId = await Geolocation.watchPosition(
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 2000 },
      (position, err) => {
        if (err) {
          onError(mapLocationError(err));
          return;
        }
        if (position) {
          onPoint(toGpsPoint(position));
        }
      }
    );

    return () => {
      void Geolocation.clearWatch({ id: watchId }).catch(() => {});
    };
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    onError({
      code: 'unsupported',
      message: 'Geolocation is not supported in this browser.',
    });
    return () => {};
  }

  const watchId = navigator.geolocation.watchPosition(
    (position) => onPoint(toGpsPoint(position)),
    (err) => onError(mapLocationError(err)),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 2000 }
  );

  return () => {
    try {
      navigator.geolocation.clearWatch(watchId);
    } catch {
      // Ignore
    }
  };
}
