import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IOS_INSTALL_DISMISSED_KEY,
  dismissIosInstallBanner,
  getPlatformDiagnosticLabel,
  isIosSafari,
  isStandalonePwa,
  requestPersistentStorage,
  shouldShowIosInstallBanner,
} from './pwa';

const IPHONE_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';
const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

function setNavigatorProps(overrides: {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  standalone?: boolean;
}) {
  if (overrides.userAgent !== undefined) {
    Object.defineProperty(window.navigator, 'userAgent', {
      value: overrides.userAgent,
      configurable: true,
    });
  }
  if (overrides.platform !== undefined) {
    Object.defineProperty(window.navigator, 'platform', {
      value: overrides.platform,
      configurable: true,
    });
  }
  if (overrides.maxTouchPoints !== undefined) {
    Object.defineProperty(window.navigator, 'maxTouchPoints', {
      value: overrides.maxTouchPoints,
      configurable: true,
    });
  }
  Object.defineProperty(window.navigator, 'standalone', {
    value: overrides.standalone,
    configurable: true,
  });
}

describe('pwa utils', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setNavigatorProps({
      userAgent: IPHONE_SAFARI_UA,
      platform: 'iPhone',
      maxTouchPoints: 5,
      standalone: false,
    });
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('detects iOS Safari and excludes Chrome on iOS and Android', () => {
    expect(isIosSafari()).toBe(true);

    setNavigatorProps({ userAgent: IPHONE_CHROME_UA, platform: 'iPhone' });
    expect(isIosSafari()).toBe(false);

    setNavigatorProps({ userAgent: ANDROID_UA, platform: 'Linux armv8l' });
    expect(isIosSafari()).toBe(false);
  });

  it('detects standalone PWA via navigator.standalone and display-mode media query', () => {
    expect(isStandalonePwa()).toBe(false);

    setNavigatorProps({ standalone: true });
    expect(isStandalonePwa()).toBe(true);
    expect(getPlatformDiagnosticLabel()).toBe('ios-pwa');

    setNavigatorProps({ standalone: false });
    window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: true,
      media: '(display-mode: standalone)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    expect(isStandalonePwa()).toBe(true);
  });

  it('controls the iOS install banner and persists dismissal', () => {
    expect(shouldShowIosInstallBanner()).toBe(true);
    dismissIosInstallBanner();
    expect(window.localStorage.getItem(IOS_INSTALL_DISMISSED_KEY)).toBe('1');
    expect(shouldShowIosInstallBanner()).toBe(false);
  });

  it('safely requests persistent storage when supported', async () => {
    const persistMock = vi.fn().mockResolvedValue(true);
    Object.defineProperty(window.navigator, 'storage', {
      value: { persist: persistMock },
      configurable: true,
    });
    expect(await requestPersistentStorage()).toBe(true);
    expect(persistMock).toHaveBeenCalledTimes(1);

    Object.defineProperty(window.navigator, 'storage', {
      value: undefined,
      configurable: true,
    });
    expect(await requestPersistentStorage()).toBe(false);
  });
});
