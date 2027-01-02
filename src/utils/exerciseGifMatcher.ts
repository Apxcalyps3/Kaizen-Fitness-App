import { STARTER_EXERCISES } from '../data/exercises';

/**
 * Normalizes an exercise name or ID into a singularized comparison key so
 * minor differences like "Archer Pull Up" vs "Archer Pull-Ups" match cleanly.
 */
export function normalizeExerciseKey(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/\s*\((?:male|female)\)\s*/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  if (!cleaned) return '';

  const normalized = cleaned
    .replace(/\bpushups\b/g, 'push up')
    .replace(/\bpushup\b/g, 'push up')
    .replace(/\bpullups\b/g, 'pull up')
    .replace(/\bpullup\b/g, 'pull up')
    .replace(/\bchinups\b/g, 'chin up')
    .replace(/\bchinup\b/g, 'chin up')
    .replace(/\bsitups\b/g, 'sit up')
    .replace(/\bsitup\b/g, 'sit up')
    .split(/\s+/)
    .map((tok) => {
      if (tok.length <= 2) return tok;
      if (tok === 'abs') return tok;
      if (tok === 'crunches' || tok === 'presses' || tok === 'raises') {
        return tok.replace(/es$/, '');
      }
      if (tok.endsWith('es') && (tok.endsWith('ches') || tok.endsWith('shes') || tok.endsWith('sses'))) {
        return tok.slice(0, -2);
      }
      if (tok.endsWith('s') && !tok.endsWith('ss')) {
        return tok.slice(0, -1);
      }
      return tok;
    })
    .join(' ');

  return normalized;
}

const BUNDLED_GIF_MAP = new Map<string, string>();

for (const ex of STARTER_EXERCISES) {
  if (!ex.formGifUrl) continue;
  const nameKey = normalizeExerciseKey(ex.name);
  if (nameKey && !BUNDLED_GIF_MAP.has(nameKey)) {
    BUNDLED_GIF_MAP.set(nameKey, ex.formGifUrl);
  }
  const idKey = normalizeExerciseKey(ex.id.replace(/^ex-/, ''));
  if (idKey && !BUNDLED_GIF_MAP.has(idKey)) {
    BUNDLED_GIF_MAP.set(idKey, ex.formGifUrl);
  }
}

// Curated genuine-equivalent aliases for common online catalog names
const CURATED_GIF_ALIASES: Record<string, string> = {
  'air bike': '/exercises/ex-bicycle-crunches.gif',
  'assault air bike': '/exercises/ex-assault-bike.gif',
  'bicycle crunch': '/exercises/ex-bicycle-crunches.gif',
};

for (const [alias, gifPath] of Object.entries(CURATED_GIF_ALIASES)) {
  const key = normalizeExerciseKey(alias);
  if (key) {
    BUNDLED_GIF_MAP.set(key, gifPath);
  }
}

/**
 * Returns a bundled `/exercises/*.gif` URL when a custom exercise's name
 * matches a built-in exercise (or curated equivalent alias), or `undefined`.
 */
export function matchBundledExerciseGif(name?: string): string | undefined {
  if (!name) return undefined;
  const key = normalizeExerciseKey(name);
  if (!key) return undefined;
  return BUNDLED_GIF_MAP.get(key);
}
