export const APP_VERSION =
  typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__
    ? __APP_VERSION__
    : '1.6.0';
export const APP_VERSION_LABEL = `v${APP_VERSION}`;

export const GITHUB_RELEASES_URL =
  'https://github.com/Apxcalyps3/project-kaizen-fitness/releases';
export const GITHUB_RELEASES_API_URL =
  'https://api.github.com/repos/Apxcalyps3/project-kaizen-fitness/releases/latest';

export const UPDATE_CHECK_STORAGE_KEY = 'kaizen_update_check_v1';
export const PASSIVE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

export type UpdateCheckStatus =
  | 'up_to_date'
  | 'update_available'
  | 'offline'
  | 'error';

export interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  published_at?: string;
  body?: string | null;
  html_url?: string;
  assets?: GitHubReleaseAsset[];
}

export interface UpdateCheckResult {
  status: UpdateCheckStatus;
  checkedAt: string;
  currentVersion: string;
  latestVersion?: string;
  releaseName?: string;
  publishedAt?: string;
  releaseNotes?: string;
  releaseUrl: string;
  apkDownloadUrl?: string;
  errorMessage?: string;
}

export interface CheckForUpdateOptions {
  currentVersion?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  persist?: boolean;
}

function normalizeVersionParts(raw: string): [number, number, number] {
  const cleaned = raw.trim().replace(/^[vV]/, '').split(/[-+]/)[0] ?? '';
  const segments = cleaned.split('.');
  const parse = (value?: string) => {
    const n = Number.parseInt(value ?? '0', 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };
  return [parse(segments[0]), parse(segments[1]), parse(segments[2])];
}

export function stripVersionPrefix(raw: string): string {
  return raw.trim().replace(/^[vV]/, '');
}

export function compareSemver(current: string, latest: string): -1 | 0 | 1 {
  const a = normalizeVersionParts(current);
  const b = normalizeVersionParts(latest);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] < b[i]) return -1;
    if (a[i] > b[i]) return 1;
  }
  return 0;
}

export function extractApkAssetUrl(
  assets?: GitHubReleaseAsset[]
): string | undefined {
  if (!Array.isArray(assets)) return undefined;
  for (const asset of assets) {
    const name = asset?.name?.trim().toLowerCase() ?? '';
    const url = asset?.browser_download_url?.trim() ?? '';
    if (name.endsWith('.apk') && url.startsWith('https://')) {
      return url;
    }
  }
  return undefined;
}

export function truncateReleaseNotes(
  body?: string | null,
  maxLength = 240
): string | undefined {
  if (!body) return undefined;
  const cleaned = body
    .replace(/\r\n/g, '\n')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/[*_`]+/g, '')
    .replace(/\n{2,}/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
  if (!cleaned) return undefined;
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

export function getCachedUpdateCheck(): UpdateCheckResult | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(UPDATE_CHECK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UpdateCheckResult>;
    if (
      !parsed ||
      typeof parsed.checkedAt !== 'string' ||
      typeof parsed.currentVersion !== 'string' ||
      typeof parsed.releaseUrl !== 'string' ||
      !['up_to_date', 'update_available', 'offline', 'error'].includes(
        String(parsed.status)
      )
    ) {
      return null;
    }
    return parsed as UpdateCheckResult;
  } catch {
    return null;
  }
}

export function saveCachedUpdateCheck(result: UpdateCheckResult): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(UPDATE_CHECK_STORAGE_KEY, JSON.stringify(result));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function shouldRunPassiveUpdateCheck(nowMs: number = Date.now()): boolean {
  const cached = getCachedUpdateCheck();
  if (!cached) return true;
  const lastMs = Date.parse(cached.checkedAt);
  if (Number.isNaN(lastMs)) return true;
  return nowMs - lastMs >= PASSIVE_CHECK_INTERVAL_MS;
}

export function formatLastChecked(iso: string | undefined): string {
  if (!iso) return 'Never checked';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Never checked';
  return dt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export async function checkForAppUpdate(
  options: CheckForUpdateOptions = {}
): Promise<UpdateCheckResult> {
  const currentVersion = stripVersionPrefix(
    options.currentVersion ?? APP_VERSION
  );
  const timeoutMs = options.timeoutMs ?? 8000;
  const fetchImpl =
    options.fetchImpl ??
    (typeof fetch === 'function' ? fetch.bind(globalThis) : undefined);
  const persist = options.persist !== false;
  const checkedAt = new Date().toISOString();

  const finalize = (result: UpdateCheckResult): UpdateCheckResult => {
    if (persist) saveCachedUpdateCheck(result);
    return result;
  };

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return finalize({
      status: 'offline',
      checkedAt,
      currentVersion,
      releaseUrl: GITHUB_RELEASES_URL,
      errorMessage:
        'You appear to be offline. Kaizen continues working 100% offline.',
    });
  }

  if (!fetchImpl) {
    return finalize({
      status: 'error',
      checkedAt,
      currentVersion,
      releaseUrl: GITHUB_RELEASES_URL,
      errorMessage:
        'Update checks are unavailable in this environment. Kaizen works 100% offline.',
    });
  }

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId =
    controller && timeoutMs > 0
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    const response = await fetchImpl(GITHUB_RELEASES_API_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
      },
      signal: controller?.signal,
    });

    if (response.status === 404) {
      return finalize({
        status: 'up_to_date',
        checkedAt,
        currentVersion,
        latestVersion: currentVersion,
        releaseUrl: GITHUB_RELEASES_URL,
      });
    }

    if (response.status === 403 || response.status === 429) {
      return finalize({
        status: 'error',
        checkedAt,
        currentVersion,
        releaseUrl: GITHUB_RELEASES_URL,
        errorMessage:
          'GitHub rate limit reached. Try again later — Kaizen continues working 100% offline.',
      });
    }

    if (!response.ok) {
      return finalize({
        status: 'error',
        checkedAt,
        currentVersion,
        releaseUrl: GITHUB_RELEASES_URL,
        errorMessage: `Could not reach GitHub Releases (HTTP ${response.status}). Kaizen continues working 100% offline.`,
      });
    }

    let data: GitHubReleaseResponse;
    try {
      data = (await response.json()) as GitHubReleaseResponse;
    } catch {
      return finalize({
        status: 'error',
        checkedAt,
        currentVersion,
        releaseUrl: GITHUB_RELEASES_URL,
        errorMessage:
          'Received an invalid response from GitHub. Kaizen continues working 100% offline.',
      });
    }

    const rawTag = typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
    const latestVersion = rawTag ? stripVersionPrefix(rawTag) : currentVersion;
    const releaseUrl =
      typeof data.html_url === 'string' && data.html_url.startsWith('https://')
        ? data.html_url
        : GITHUB_RELEASES_URL;
    const apkDownloadUrl = extractApkAssetUrl(data.assets);
    const releaseName =
      typeof data.name === 'string' && data.name.trim()
        ? data.name.trim()
        : rawTag || `v${latestVersion}`;
    const publishedAt =
      typeof data.published_at === 'string' ? data.published_at : undefined;
    const releaseNotes = truncateReleaseNotes(data.body);

    const hasUpdate = rawTag
      ? compareSemver(currentVersion, latestVersion) < 0
      : false;

    return finalize({
      status: hasUpdate ? 'update_available' : 'up_to_date',
      checkedAt,
      currentVersion,
      latestVersion,
      releaseName,
      publishedAt,
      releaseNotes,
      releaseUrl,
      apkDownloadUrl,
    });
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === 'AbortError' || /abort/i.test(err.message));
    const isOffline =
      (typeof navigator !== 'undefined' && navigator.onLine === false) ||
      err instanceof TypeError;

    if (isOffline && !isAbort) {
      return finalize({
        status: 'offline',
        checkedAt,
        currentVersion,
        releaseUrl: GITHUB_RELEASES_URL,
        errorMessage:
          'Could not connect right now. Kaizen continues working 100% offline.',
      });
    }

    return finalize({
      status: isAbort ? 'offline' : 'error',
      checkedAt,
      currentVersion,
      releaseUrl: GITHUB_RELEASES_URL,
      errorMessage: isAbort
        ? 'Update check timed out. Kaizen continues working 100% offline.'
        : 'Could not check for updates right now. Kaizen continues working 100% offline.',
    });
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}

export async function runPassiveUpdateCheckIfDue(
  options: Omit<CheckForUpdateOptions, 'persist'> = {}
): Promise<UpdateCheckResult | null> {
  const cached = getCachedUpdateCheck();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return cached;
  }
  if (!shouldRunPassiveUpdateCheck()) {
    return cached;
  }
  return checkForAppUpdate({ ...options, persist: true });
}
