import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GITHUB_RELEASES_URL,
  PASSIVE_CHECK_INTERVAL_MS,
  UPDATE_CHECK_STORAGE_KEY,
  checkForAppUpdate,
  compareSemver,
  extractApkAssetUrl,
  getCachedUpdateCheck,
  runPassiveUpdateCheckIfDue,
  saveCachedUpdateCheck,
  shouldRunPassiveUpdateCheck,
  truncateReleaseNotes,
} from './appUpdater';

describe('appUpdater', () => {
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('compareSemver', () => {
    it('detects newer patch, minor, and major versions', () => {
      expect(compareSemver('1.6.0', '1.6.1')).toBe(-1);
      expect(compareSemver('1.6.0', '1.7.0')).toBe(-1);
      expect(compareSemver('1.6.0', '2.0.0')).toBe(-1);
    });

    it('treats equal versions and v-prefixed tags as equal', () => {
      expect(compareSemver('1.6.0', '1.6.0')).toBe(0);
      expect(compareSemver('v1.6.0', '1.6.0')).toBe(0);
      expect(compareSemver('1.6.0', 'V1.6.0')).toBe(0);
      expect(compareSemver('v1.6.0-beta.1', '1.6.0')).toBe(0);
    });

    it('returns 1 when current version is newer than latest', () => {
      expect(compareSemver('1.6.2', '1.6.1')).toBe(1);
      expect(compareSemver('2.0.0', 'v1.9.9')).toBe(1);
    });
  });

  describe('extractApkAssetUrl', () => {
    it('returns the first https .apk asset url', () => {
      const url = extractApkAssetUrl([
        {
          name: 'checksums.txt',
          browser_download_url: 'https://github.com/example/checksums.txt',
        },
        {
          name: 'Kaizen-Fitness-v1.6.1.APK',
          browser_download_url:
            'https://github.com/example/Kaizen-Fitness-v1.6.1.APK',
        },
      ]);
      expect(url).toBe('https://github.com/example/Kaizen-Fitness-v1.6.1.APK');
    });

    it('ignores non-https or missing apk assets', () => {
      expect(
        extractApkAssetUrl([
          {
            name: 'app.apk',
            browser_download_url: 'http://insecure.example/app.apk',
          },
          {
            name: 'source.zip',
            browser_download_url: 'https://github.com/example/source.zip',
          },
        ])
      ).toBeUndefined();
      expect(extractApkAssetUrl(undefined)).toBeUndefined();
    });
  });

  describe('truncateReleaseNotes', () => {
    it('strips basic markdown noise and truncates long bodies', () => {
      const notes = truncateReleaseNotes(
        '## What is new\n\n- Added **Check for Updates**\n- Fixed [bug](https://example.com)',
        40
      );
      expect(notes).toBeDefined();
      expect(notes!.length).toBeLessThanOrEqual(40);
      expect(notes!.endsWith('…')).toBe(true);
    });
  });

  describe('checkForAppUpdate', () => {
    it('returns update_available with apk link when a newer release exists', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          tag_name: 'v1.6.1',
          name: 'Kaizen v1.6.1',
          published_at: '2026-12-30T00:00:00Z',
          body: 'Improved offline updater and bug fixes.',
          html_url:
            'https://github.com/Apxcalyps3/project-kaizen-fitness/releases/tag/v1.6.1',
          assets: [
            {
              name: 'kaizen-fitness-1.6.1.apk',
              browser_download_url:
                'https://github.com/Apxcalyps3/project-kaizen-fitness/releases/download/v1.6.1/kaizen-fitness-1.6.1.apk',
            },
          ],
        }),
      } as Response);

      const result = await checkForAppUpdate({
        currentVersion: '1.6.0',
        fetchImpl: fetchMock as unknown as typeof fetch,
      });

      expect(result.status).toBe('update_available');
      expect(result.latestVersion).toBe('1.6.1');
      expect(result.apkDownloadUrl).toContain('.apk');
      expect(result.releaseNotes).toContain('Improved offline updater');
      expect(getCachedUpdateCheck()?.status).toBe('update_available');
    });

    it('returns up_to_date when release matches current version', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          tag_name: 'v1.6.0',
          html_url: GITHUB_RELEASES_URL,
          assets: [],
        }),
      } as Response);

      const result = await checkForAppUpdate({
        currentVersion: '1.6.0',
        fetchImpl: fetchMock as unknown as typeof fetch,
      });

      expect(result.status).toBe('up_to_date');
      expect(result.latestVersion).toBe('1.6.0');
      expect(result.apkDownloadUrl).toBeUndefined();
    });

    it('treats 404 (no releases published yet) gracefully as up_to_date', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
      } as Response);

      const result = await checkForAppUpdate({
        currentVersion: '1.6.0',
        fetchImpl: fetchMock as unknown as typeof fetch,
      });

      expect(result.status).toBe('up_to_date');
      expect(result.releaseUrl).toBe(GITHUB_RELEASES_URL);
    });

    it('returns error on HTTP 403 rate limit', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
      } as Response);

      const result = await checkForAppUpdate({
        currentVersion: '1.6.0',
        fetchImpl: fetchMock as unknown as typeof fetch,
      });

      expect(result.status).toBe('error');
      expect(result.errorMessage).toMatch(/rate limit/i);
    });

    it('returns offline immediately when navigator.onLine is false', async () => {
      Object.defineProperty(navigator, 'onLine', {
        configurable: true,
        get: () => false,
      });
      const fetchMock = vi.fn();

      const result = await checkForAppUpdate({
        currentVersion: '1.6.0',
        fetchImpl: fetchMock as unknown as typeof fetch,
      });

      expect(result.status).toBe('offline');
      expect(fetchMock).not.toHaveBeenCalled();
      expect(result.errorMessage).toMatch(/offline/i);
    });

    it('returns offline on network TypeError', async () => {
      const fetchMock = vi
        .fn()
        .mockRejectedValue(new TypeError('Failed to fetch'));

      const result = await checkForAppUpdate({
        currentVersion: '1.6.0',
        fetchImpl: fetchMock as unknown as typeof fetch,
      });

      expect(result.status).toBe('offline');
    });
  });

  describe('caching & passive throttling', () => {
    it('persists and retrieves cached update checks', () => {
      const sample = {
        status: 'up_to_date' as const,
        checkedAt: '2026-12-30T02:00:00.000Z',
        currentVersion: '1.6.0',
        latestVersion: '1.6.0',
        releaseUrl: GITHUB_RELEASES_URL,
      };
      saveCachedUpdateCheck(sample);
      expect(localStorage.getItem(UPDATE_CHECK_STORAGE_KEY)).toBeTruthy();
      expect(getCachedUpdateCheck()).toEqual(sample);
    });

    it('throttles passive checks to once every 24 hours', async () => {
      const now = Date.now();
      expect(shouldRunPassiveUpdateCheck(now)).toBe(true);

      saveCachedUpdateCheck({
        status: 'up_to_date',
        checkedAt: new Date(now - 60_000).toISOString(),
        currentVersion: '1.6.0',
        latestVersion: '1.6.0',
        releaseUrl: GITHUB_RELEASES_URL,
      });
      expect(shouldRunPassiveUpdateCheck(now)).toBe(false);

      const fetchMock = vi.fn();
      const passive = await runPassiveUpdateCheckIfDue({
        fetchImpl: fetchMock as unknown as typeof fetch,
      });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(passive?.status).toBe('up_to_date');

      expect(
        shouldRunPassiveUpdateCheck(now + PASSIVE_CHECK_INTERVAL_MS + 1000)
      ).toBe(true);
    });
  });
});
