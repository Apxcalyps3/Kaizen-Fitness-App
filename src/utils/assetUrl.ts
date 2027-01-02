const EXTERNAL_OR_INLINE_PREFIX = /^(https?:|data:|blob:)/i;

/**
 * Resolves a public asset path (e.g. `/exercises/ex-bench-press.gif`) against
 * Vite's configured `BASE_URL` so assets work both at `/` (local/Android APK)
 * and under a subpath (e.g. `/project-kaizen-fitness/` on GitHub Pages).
 */
export function resolvePublicAssetUrl(
  path?: string,
  baseUrl: string = import.meta.env.BASE_URL ?? '/'
): string | undefined {
  if (!path) return undefined;
  const trimmed = path.trim();
  if (!trimmed) return undefined;
  if (EXTERNAL_OR_INLINE_PREFIX.test(trimmed)) return trimmed;

  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;

  // Already prefixed with the non-root base URL
  if (normalizedBase !== '/' && trimmed.startsWith(normalizedBase)) {
    return trimmed;
  }

  const relative = trimmed.replace(/^\/+/, '');
  return `${normalizedBase}${relative}`;
}
