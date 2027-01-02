import { Capacitor } from '@capacitor/core';

export const IOS_INSTALL_DISMISSED_KEY = 'kaizen_ios_install_dismissed_v1';

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as NavigatorWithStandalone;
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    try {
      return window.matchMedia('(display-mode: standalone)').matches;
    } catch {
      return false;
    }
  }
  return false;
}

export function isIosDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent ?? '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS 13+ reports Macintosh in UA with multi-touch points
  return (
    window.navigator.platform === 'MacIntel' &&
    (window.navigator.maxTouchPoints ?? 0) > 1
  );
}

export function isIosSafari(): boolean {
  if (typeof window === 'undefined' || isNativeApp()) return false;
  if (!isIosDevice()) return false;
  const ua = window.navigator.userAgent ?? '';
  // Exclude third-party iOS browsers (Chrome, Firefox, Edge, Opera)
  if (/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)) return false;
  return /Safari/i.test(ua);
}

export function isIosInstallBannerDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(IOS_INSTALL_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissIosInstallBanner(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(IOS_INSTALL_DISMISSED_KEY, '1');
  } catch {
    // Storage may be unavailable in private browsing
  }
}

export function shouldShowIosInstallBanner(): boolean {
  return isIosSafari() && !isStandalonePwa() && !isIosInstallBannerDismissed();
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const persist = navigator.storage?.persist;
  if (typeof persist !== 'function') return false;
  try {
    return await persist.call(navigator.storage);
  } catch {
    return false;
  }
}

export function getPlatformDiagnosticLabel(): string {
  if (isNativeApp()) {
    try {
      return Capacitor.getPlatform();
    } catch {
      return 'native';
    }
  }
  if (isStandalonePwa()) {
    return isIosDevice() ? 'ios-pwa' : 'pwa';
  }
  return 'web';
}

export interface ApplySwUpdateOptions {
  updateSW?: ((reloadPage?: boolean) => Promise<void>) | null;
  registration?: ServiceWorkerRegistration | null;
  onReload?: () => void;
  fallbackMs?: number;
}

/**
 * Activates a waiting Service Worker (via Workbox's updateSW and direct
 * SKIP_WAITING postMessage fallback) and guarantees a single page reload.
 */
export async function applyPendingSwUpdate({
  updateSW,
  registration,
  onReload = () => window.location.reload(),
  fallbackMs = 1500,
}: ApplySwUpdateOptions): Promise<() => void> {
  let reloaded = false;
  let fallbackTimer: number | null = null;
  const swContainer =
    typeof navigator !== 'undefined' && 'serviceWorker' in navigator
      ? navigator.serviceWorker
      : undefined;

  const cleanup = () => {
    if (fallbackTimer !== null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    if (swContainer && typeof swContainer.removeEventListener === 'function') {
      swContainer.removeEventListener('controllerchange', handleControllerChange);
    }
  };

  const reloadOnce = () => {
    if (reloaded) return;
    reloaded = true;
    cleanup();
    onReload();
  };

  function handleControllerChange() {
    reloadOnce();
  }

  if (swContainer && typeof swContainer.addEventListener === 'function') {
    swContainer.addEventListener('controllerchange', handleControllerChange);
  }

  if (typeof window !== 'undefined') {
    fallbackTimer = window.setTimeout(reloadOnce, fallbackMs);
  }

  if (updateSW) {
    try {
      await updateSW(true);
    } catch {
      // Fallback below handles waiting worker directly
    }
  }

  // Directly send SKIP_WAITING in case workbox-window missed the waiting worker
  try {
    const reg =
      registration ??
      (swContainer && typeof swContainer.getRegistration === 'function'
        ? await swContainer.getRegistration()
        : null);
    if (reg?.waiting) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
  } catch {
    // Ignore registration lookup errors; fallback timer reloads cleanly
  }

  return cleanup;
}
