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
