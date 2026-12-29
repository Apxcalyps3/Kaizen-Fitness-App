import { useEffect, useState } from 'react';

export interface NetworkStatus {
  online: boolean;
  label: string;
  supported: boolean;
}

export interface BatteryStatus {
  level: number; // 0-100 integer
  charging: boolean;
  supported: boolean;
}

interface NetworkInformationLike extends EventTarget {
  type?: string;
  effectiveType?: string;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

import type { TimeFormat } from '../types/workout';

export function formatLiveTime(
  date: Date,
  timeFormat: TimeFormat = '12h'
): string {
  const hour12 = timeFormat === '12h';
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12,
    }).format(date);
  } catch {
    const rawH = date.getHours();
    const m = String(date.getMinutes()).padStart(2, '0');
    const s = String(date.getSeconds()).padStart(2, '0');
    if (hour12) {
      const suffix = rawH >= 12 ? 'PM' : 'AM';
      const h12 = rawH % 12 || 12;
      return `${h12}:${m}:${s} ${suffix}`;
    }
    return `${String(rawH).padStart(2, '0')}:${m}:${s}`;
  }
}

export function getCurrentTimeHHMM(date: Date = new Date()): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function combineDateAndTimeToIso(
  dateKey: string,
  timeHHMM?: string
): string {
  const dateMatch = dateKey.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch) return new Date().toISOString();
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);

  const now = new Date();
  let hours = now.getHours();
  let minutes = now.getMinutes();
  if (timeHHMM) {
    const timeMatch = timeHHMM.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
    if (timeMatch) {
      hours = Number(timeMatch[1]);
      minutes = Number(timeMatch[2]);
    }
  }

  const dt = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (Number.isNaN(dt.getTime())) return new Date().toISOString();
  return dt.toISOString();
}

export function formatLoggedTime(
  isoString: string | undefined,
  timeFormat: TimeFormat = '12h'
): string {
  if (!isoString) return '';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  const hour12 = timeFormat === '12h';
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      hour12,
    }).format(dt);
  } catch {
    const rawH = dt.getHours();
    const m = String(dt.getMinutes()).padStart(2, '0');
    if (hour12) {
      const suffix = rawH >= 12 ? 'PM' : 'AM';
      return `${rawH % 12 || 12}:${m} ${suffix}`;
    }
    return `${String(rawH).padStart(2, '0')}:${m}`;
  }
}

export function formatLiveDate(date: Date): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toDateString();
  }
}

function getConnection(): NetworkInformationLike | undefined {
  if (typeof navigator === 'undefined') return undefined;
  const nav = navigator as Navigator & {
    connection?: NetworkInformationLike;
    mozConnection?: NetworkInformationLike;
    webkitConnection?: NetworkInformationLike;
  };
  return nav.connection ?? nav.mozConnection ?? nav.webkitConnection;
}

function readNetworkStatus(): NetworkStatus {
  if (typeof navigator === 'undefined') {
    return { online: true, label: 'Online', supported: false };
  }
  const online = navigator.onLine !== false;
  if (!online) {
    return { online: false, label: 'Offline', supported: true };
  }
  const conn = getConnection();
  if (!conn) {
    return { online: true, label: 'Online', supported: false };
  }
  const type = (conn.type ?? '').toLowerCase();
  const effective = (conn.effectiveType ?? '').toLowerCase();

  let label = 'Online';
  if (type === 'wifi') label = 'Wi-Fi';
  else if (type === 'ethernet') label = 'Ethernet';
  else if (type === 'cellular') {
    label = effective === '4g' ? '4G' : effective === '3g' ? '3G' : effective === '2g' ? '2G' : 'Data';
  } else if (effective === '4g') {
    label = '4G';
  } else if (effective === '3g') {
    label = '3G';
  } else if (effective === '2g' || effective === 'slow-2g') {
    label = '2G';
  } else if (type === 'none') {
    return { online: false, label: 'Offline', supported: true };
  }

  return { online: true, label, supported: true };
}

export function useDeviceStatus(): {
  now: Date;
  network: NetworkStatus;
  battery: BatteryStatus;
} {
  const [now, setNow] = useState<Date>(() => new Date());
  const [network, setNetwork] = useState<NetworkStatus>(() => readNetworkStatus());
  const [battery, setBattery] = useState<BatteryStatus>({
    level: 0,
    charging: false,
    supported: false,
  });

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncNetwork = () => setNetwork(readNetworkStatus());
    window.addEventListener('online', syncNetwork);
    window.addEventListener('offline', syncNetwork);
    const conn = getConnection();
    conn?.addEventListener('change', syncNetwork);
    syncNetwork();
    return () => {
      window.removeEventListener('online', syncNetwork);
      window.removeEventListener('offline', syncNetwork);
      conn?.removeEventListener('change', syncNetwork);
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<BatteryManagerLike>;
    };
    if (typeof nav.getBattery !== 'function') return;

    let disposed = false;
    let manager: BatteryManagerLike | null = null;
    const syncBattery = () => {
      if (!manager || disposed) return;
      setBattery({
        level: Math.max(0, Math.min(100, Math.round(manager.level * 100))),
        charging: Boolean(manager.charging),
        supported: true,
      });
    };

    nav
      .getBattery()
      .then((bm) => {
        if (disposed) return;
        manager = bm;
        syncBattery();
        bm.addEventListener('levelchange', syncBattery);
        bm.addEventListener('chargingchange', syncBattery);
      })
      .catch(() => {
        // Battery API unavailable or blocked
      });

    return () => {
      disposed = true;
      if (manager) {
        manager.removeEventListener('levelchange', syncBattery);
        manager.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, []);

  return { now, network, battery };
}
