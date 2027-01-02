import type { AddCustomExerciseInput } from '../store/useFitnessStore';
import { normalizeExerciseKey } from './exerciseGifMatcher';
import type {
  Difficulty,
  Equipment,
  Exercise,
  MuscleGroup,
  TargetMuscle,
  TrainingStyle,
} from '../types/workout';

export const ONLINE_CATALOG_URL =
  'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/data/exercises.json';

export const ONLINE_CATALOG_GIF_BASE =
  'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/';

const DEAD_LEGACY_CATALOG_GIF_RE =
  /^https?:\/\/raw\.githubusercontent\.com\/hasaneyldrm\/exercises-dataset\/main\/videos\/.*\.gif$/i;

/**
 * Returns true if the URL points to the retired ExerciseDB `videos/*.gif`
 * path that now returns HTTP 404 after the upstream MoveKit migration.
 */
export function isDeadLegacyOnlineCatalogGifUrl(url?: string): boolean {
  if (!url) return false;
  return DEAD_LEGACY_CATALOG_GIF_RE.test(url.trim());
}

export const OFFLINE_CATALOG_ERROR =
  "You're offline — use your 196 built-in exercises or + Custom.";

export const ONLINE_CATALOG_FETCH_ERROR =
  "Couldn't reach the online exercise catalog right now. Tap Retry or use your 196 built-in exercises.";

export interface RawCatalogExercise {
  id: string;
  slug?: string;
  name: string;
  body_part?: string;
  bodyPart?: string;
  equipment?: string | string[];
  target?: string;
  primaryMuscles?: string[];
  primary_muscles?: string[];
  secondary_muscles?: string[];
  secondaryMuscles?: string[];
  difficulty?: string;
  description?: string;
  gif_url?: string;
  image?: string;
  video?: string;
  instructions?: { en?: string } | string[];
  instruction_steps?: { en?: string[] } | string[];
}

export interface OnlineCatalogItem {
  catalogId: string;
  rawName: string;
  bodyPart: string;
  mapped: AddCustomExerciseInput;
}

const PRESERVED_ACRONYMS: Record<string, string> = {
  ez: 'EZ',
  'ez-bar': 'EZ-Bar',
  rdl: 'RDL',
  trx: 'TRX',
  db: 'DB',
  bb: 'BB',
  kb: 'KB',
  ohp: 'OHP',
  hiit: 'HIIT',
  'v-up': 'V-Up',
  'v-ups': 'V-Ups',
  'l-sit': 'L-Sit',
  't-bar': 'T-Bar',
  's-s': 'S-S',
};

const LOWERCASE_WORDS = new Set(['of', 'the', 'and', 'on', 'in', 'to', 'with', 'for', 'at', 'by', 'a', 'an']);

function titleCaseToken(token: string, isFirst: boolean): string {
  const lower = token.toLowerCase();
  if (PRESERVED_ACRONYMS[lower]) return PRESERVED_ACRONYMS[lower];
  if (!isFirst && LOWERCASE_WORDS.has(lower)) return lower;
  return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
}

export function cleanCatalogName(raw: string): string {
  const stripped = raw
    .replace(/\s*\((?:male|female)\)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!stripped) return 'Unnamed Exercise';

  const words = stripped.split(' ');
  return words
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (PRESERVED_ACRONYMS[lower]) return PRESERVED_ACRONYMS[lower];
      // Preserve parenthetical wrappers cleanly e.g. "(wide-grip)"
      if (word.startsWith('(') && word.length > 1) {
        return '(' + titleCaseToken(word.slice(1), true);
      }
      if (word.includes('-')) {
        return word
          .split('-')
          .map((part, pIdx) => (part ? titleCaseToken(part, idx === 0 || pIdx === 0) : ''))
          .join('-');
      }
      return titleCaseToken(word, idx === 0);
    })
    .join(' ');
}

function mapMuscleGroup(bodyPart: string, target: string): MuscleGroup {
  const bp = bodyPart.toLowerCase().trim();
  if (bp === 'chest') return 'Chest';
  if (bp === 'back') return 'Back';
  if (bp === 'upper legs' || bp === 'lower legs') return 'Legs';
  if (bp === 'shoulders' || bp === 'neck') return 'Shoulders';
  if (bp === 'upper arms' || bp === 'lower arms') return 'Arms';
  if (bp === 'waist') return 'Core';
  if (bp === 'cardio') return 'Cardio';

  const t = target.toLowerCase().trim();
  if (t.includes('pector')) return 'Chest';
  if (t.includes('lat') || t.includes('back') || t.includes('trap') || t.includes('spine')) return 'Back';
  if (t.includes('quad') || t.includes('hamstring') || t.includes('glute') || t.includes('calv') || t.includes('adductor') || t.includes('abductor')) return 'Legs';
  if (t.includes('delt') || t.includes('shoulder')) return 'Shoulders';
  if (t.includes('bicep') || t.includes('tricep') || t.includes('forearm')) return 'Arms';
  if (t.includes('ab') || t.includes('oblique') || t.includes('serratus')) return 'Core';
  if (t.includes('cardio')) return 'Cardio';
  return 'Core';
}

function mapMuscleName(raw: string): TargetMuscle[] {
  const m = raw.toLowerCase().trim();
  if (m === 'pectorals' || m === 'chest' || m === 'upper chest') return ['chest'];
  if (m === 'lats' || m === 'latissimus dorsi') return ['lats'];
  if (m === 'upper back' || m === 'rhomboids' || m === 'traps' || m === 'trapezius' || m === 'levator scapulae' || m === 'back' || m === 'sternocleidomastoid') {
    return ['upper_back'];
  }
  if (m === 'spine' || m === 'lower back') return ['lower_back'];
  if (m === 'delts' || m === 'deltoids' || m === 'shoulders' || m === 'rotator cuff') {
    return ['front_delts', 'side_delts'];
  }
  if (m === 'rear deltoids' || m === 'rear delts') return ['rear_delts'];
  if (m === 'biceps' || m === 'brachialis') return ['biceps'];
  if (m === 'triceps') return ['triceps'];
  if (m === 'forearms' || m === 'grip muscles' || m === 'hands' || m === 'wrist extensors' || m === 'wrist flexors' || m === 'wrists') {
    return ['forearms'];
  }
  if (m === 'abs' || m === 'abdominals' || m === 'lower abs' || m === 'core' || m === 'serratus anterior') {
    return ['abs'];
  }
  if (m === 'obliques') return ['obliques'];
  if (m === 'quads' || m === 'quadriceps' || m === 'hip flexors' || m === 'inner thighs' || m === 'groin') {
    return ['quads'];
  }
  if (m === 'hamstrings') return ['hamstrings'];
  if (m === 'glutes' || m === 'abductors' || m === 'adductors') return ['glutes'];
  if (m === 'calves' || m === 'soleus' || m === 'ankle stabilizers' || m === 'ankles' || m === 'feet' || m === 'shins') {
    return ['calves'];
  }
  if (m === 'cardiovascular system') return ['quads', 'calves'];
  return [];
}

function defaultPrimaryForGroup(group: MuscleGroup): TargetMuscle[] {
  switch (group) {
    case 'Chest':
      return ['chest'];
    case 'Back':
      return ['lats', 'upper_back'];
    case 'Legs':
      return ['quads', 'glutes'];
    case 'Shoulders':
      return ['front_delts', 'side_delts'];
    case 'Arms':
      return ['biceps'];
    case 'Core':
      return ['abs'];
    case 'Cardio':
      return ['quads', 'calves'];
  }
}

export function mapCatalogEquipment(rawEq: string, rawName = ''): Equipment {
  const eq = rawEq.toLowerCase().trim();
  const nm = rawName.toLowerCase();

  if (eq === 'barbell' || eq === 'olympic barbell' || eq === 'ez barbell' || eq === 'trap bar') {
    return 'Barbell';
  }
  if (eq === 'dumbbell') return 'Dumbbell';
  if (eq === 'kettlebell') return 'Kettlebell';
  if (eq === 'cable') return 'Cable';
  if (eq === 'band' || eq === 'resistance band') return 'Resistance Band';
  if (eq === 'medicine ball' || eq === 'stability ball' || eq === 'bosu ball') {
    return 'Medicine / Swiss Ball';
  }
  if (eq === 'weighted') return 'Grip / Weighted';
  if (eq === 'roller' || eq === 'wheel roller' || eq === 'rope' || eq === 'tire') {
    return 'Home / Mobility';
  }
  if (
    eq === 'leverage machine' ||
    eq === 'smith machine' ||
    eq === 'sled machine' ||
    eq === 'elliptical machine' ||
    eq === 'stationary bike' ||
    eq === 'stepmill machine' ||
    eq === 'skierg machine' ||
    eq === 'upper body ergometer' ||
    eq === 'hammer' ||
    eq === 'assisted'
  ) {
    return 'Machine';
  }
  if (eq === 'body weight' || !eq) {
    if (nm.includes('pull-up') || nm.includes('pull up') || nm.includes('chin-up') || nm.includes('hanging')) {
      return 'Pull-Up Bar';
    }
    if (nm.includes('ring')) return 'Rings / Straps';
    if (nm.includes('parallel bar') || nm.includes('dip')) return 'Parallel Bars';
    return 'Bodyweight';
  }
  return 'Bodyweight';
}

function inferTrainingStyle(
  muscleGroup: MuscleGroup,
  equipment: Equipment,
  rawName: string
): TrainingStyle {
  const nm = rawName.toLowerCase();
  if (muscleGroup === 'Cardio') return 'Cardio';
  if (nm.includes('stretch') || nm.includes('roller') || nm.includes('mobility') || nm.includes('foam')) {
    return 'Mobility';
  }
  if (
    nm.includes('jump') ||
    nm.includes('plyo') ||
    nm.includes('clap') ||
    nm.includes('burpee') ||
    nm.includes('slam') ||
    nm.includes('hop')
  ) {
    return 'Plyometrics';
  }
  if (
    equipment === 'Bodyweight' ||
    equipment === 'Pull-Up Bar' ||
    equipment === 'Parallel Bars' ||
    equipment === 'Rings / Straps'
  ) {
    return 'Calisthenics';
  }
  return 'Strength';
}

function inferDifficulty(
  rawName: string,
  equipment: Equipment,
  trainingStyle: TrainingStyle
): Difficulty {
  const nm = rawName.toLowerCase();
  if (
    nm.includes('planche') ||
    nm.includes('lever') ||
    nm.includes('human flag') ||
    nm.includes('pistol') ||
    nm.includes('muscle up') ||
    nm.includes('muscle-up') ||
    nm.includes('one arm') ||
    nm.includes('one-arm') ||
    nm.includes('handstand') ||
    nm.includes('snatch') ||
    nm.includes('archer')
  ) {
    return 'Advanced';
  }
  if (
    trainingStyle === 'Mobility' ||
    equipment === 'Machine' ||
    equipment === 'Resistance Band' ||
    nm.includes('assisted') ||
    nm.includes('seated') ||
    nm.includes('kneeling')
  ) {
    return 'Beginner';
  }
  return 'Intermediate';
}

function extractSteps(raw: RawCatalogExercise): string[] {
  if (Array.isArray(raw.instruction_steps)) {
    return raw.instruction_steps.map((s) => s.trim()).filter(Boolean).slice(0, 4);
  }
  if (raw.instruction_steps && Array.isArray(raw.instruction_steps.en)) {
    return raw.instruction_steps.en.map((s) => s.trim()).filter(Boolean).slice(0, 4);
  }
  if (Array.isArray(raw.instructions)) {
    return raw.instructions.map((s) => s.trim()).filter(Boolean).slice(0, 4);
  }
  const text = raw.instructions?.en;
  if (typeof text === 'string' && text.trim()) {
    return text
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);
  }
  return [];
}

function mapPrimaryMuscleToGroup(rawPrimary: string[]): MuscleGroup | null {
  for (const raw of rawPrimary) {
    const m = raw.toLowerCase().trim();
    if (m.includes('chest') || m.includes('pector')) return 'Chest';
    if (m.includes('lat') || m.includes('back') || m.includes('trap') || m.includes('rhomboid') || m.includes('spine')) return 'Back';
    if (m.includes('quad') || m.includes('hamstring') || m.includes('glute') || m.includes('calv') || m.includes('adductor') || m.includes('abductor') || m.includes('hip')) return 'Legs';
    if (m.includes('shoulder') || m.includes('delt') || m.includes('neck')) return 'Shoulders';
    if (m.includes('bicep') || m.includes('tricep') || m.includes('forearm') || m.includes('brachialis')) return 'Arms';
    if (m.includes('ab') || m.includes('oblique') || m.includes('core') || m.includes('serratus')) return 'Core';
    if (m.includes('cardio')) return 'Cardio';
  }
  return null;
}

function normalizeRawEquipment(rawEq?: string | string[]): string {
  if (!rawEq) return '';
  if (typeof rawEq === 'string') return rawEq;
  const cleaned = rawEq.map((e) => e.trim()).filter(Boolean);
  if (cleaned.length === 0) return '';
  const nonBodyweight = cleaned.find((e) => {
    const lower = e.toLowerCase();
    return lower !== 'bodyweight' && lower !== 'body weight' && lower !== 'none';
  });
  return nonBodyweight || cleaned[0];
}

function normalizeRawDifficulty(raw?: string): Difficulty | null {
  if (!raw) return null;
  const d = raw.toLowerCase().trim();
  if (d === 'beginner') return 'Beginner';
  if (d === 'intermediate') return 'Intermediate';
  if (d === 'advanced') return 'Advanced';
  return null;
}

export function mapCatalogEntry(raw: RawCatalogExercise): OnlineCatalogItem {
  const rawName = (raw.name || '').trim();
  const cleanName = cleanCatalogName(rawName);
  const bodyPart = (raw.body_part || raw.bodyPart || '').trim();
  const primaryArray = raw.primaryMuscles ?? raw.primary_muscles ?? [];
  const target = (raw.target || primaryArray[0] || '').trim();
  const muscleGroup =
    (bodyPart ? mapMuscleGroup(bodyPart, target) : null) ||
    (primaryArray.length > 0 ? mapPrimaryMuscleToGroup(primaryArray) : null) ||
    mapMuscleGroup(bodyPart, target);
  const equipmentStr = normalizeRawEquipment(raw.equipment);
  const equipment = mapCatalogEquipment(equipmentStr, rawName);
  const trainingStyle = inferTrainingStyle(muscleGroup, equipment, rawName);
  const difficulty =
    normalizeRawDifficulty(raw.difficulty) ??
    inferDifficulty(rawName, equipment, trainingStyle);

  const primarySet = new Set<TargetMuscle>();
  if (primaryArray.length > 0) {
    for (const p of primaryArray) {
      for (const mapped of mapMuscleName(p)) primarySet.add(mapped);
    }
  } else if (target) {
    for (const mapped of mapMuscleName(target)) primarySet.add(mapped);
  }
  if (primarySet.size === 0) {
    for (const m of defaultPrimaryForGroup(muscleGroup)) primarySet.add(m);
  }
  const primaryMuscles = [...primarySet];

  const secondaryRaw = raw.secondary_muscles ?? raw.secondaryMuscles ?? [];
  const secondarySet = new Set<TargetMuscle>();
  for (const s of secondaryRaw) {
    for (const mapped of mapMuscleName(s)) {
      if (!primarySet.has(mapped)) secondarySet.add(mapped);
    }
  }
  const secondaryMuscles = [...secondarySet];

  const steps = extractSteps(raw);
  const description = typeof raw.description === 'string' ? raw.description.trim() : '';
  const formTip =
    steps[0] ||
    description ||
    `Perform ${cleanName} with controlled tempo and full range of motion.`;

  const relMedia = (raw.gif_url || raw.image || '').trim().replace(/^\/+/, '');
  const formGifUrl = relMedia
    ? relMedia.startsWith('http://') || relMedia.startsWith('https://')
      ? relMedia
      : `${ONLINE_CATALOG_GIF_BASE}${relMedia}`
    : undefined;

  return {
    catalogId: String(raw.id),
    rawName,
    bodyPart: bodyPart || primaryArray[0] || muscleGroup,
    mapped: {
      name: cleanName,
      muscleGroup,
      equipment,
      trainingStyle,
      difficulty,
      formTip,
      steps: steps.length > 0 ? steps : undefined,
      primaryMuscles,
      secondaryMuscles: secondaryMuscles.length > 0 ? secondaryMuscles : undefined,
      formGifUrl,
    },
  };
}

export function isExerciseAlreadyAdded(
  itemName: string,
  existingExercises: Pick<Exercise, 'name'>[]
): boolean {
  const needle = normalizeExerciseKey(itemName);
  if (!needle) return false;
  return existingExercises.some((ex) => normalizeExerciseKey(ex.name) === needle);
}

export function searchCatalog(
  items: OnlineCatalogItem[],
  query: string,
  muscleGroup: MuscleGroup | 'All' = 'All',
  limit = 25
): { results: OnlineCatalogItem[]; totalMatches: number } {
  const tokens = query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const matched: OnlineCatalogItem[] = [];
  for (const item of items) {
    if (muscleGroup !== 'All' && item.mapped.muscleGroup !== muscleGroup) {
      continue;
    }
    if (tokens.length > 0) {
      const haystack = `${item.mapped.name} ${item.rawName} ${item.mapped.equipment} ${item.mapped.muscleGroup} ${item.bodyPart}`.toLowerCase();
      if (!tokens.every((tok) => haystack.includes(tok))) continue;
    }
    matched.push(item);
  }

  return {
    results: matched.slice(0, limit),
    totalMatches: matched.length,
  };
}

let cachedCatalog: OnlineCatalogItem[] | null = null;

export function clearOnlineCatalogCache(): void {
  cachedCatalog = null;
}

export async function fetchOnlineCatalog(
  fetchFn: typeof fetch = fetch
): Promise<{ ok: true; items: OnlineCatalogItem[] } | { ok: false; error: string }> {
  if (cachedCatalog) {
    return { ok: true, items: cachedCatalog };
  }
  const isOffline = () =>
    typeof navigator !== 'undefined' && navigator.onLine === false;

  if (isOffline()) {
    return { ok: false, error: OFFLINE_CATALOG_ERROR };
  }
  try {
    const res = await fetchFn(ONLINE_CATALOG_URL);
    if (!res.ok) {
      return {
        ok: false,
        error: isOffline() ? OFFLINE_CATALOG_ERROR : ONLINE_CATALOG_FETCH_ERROR,
      };
    }
    const raw: unknown = await res.json();
    if (!Array.isArray(raw)) {
      return {
        ok: false,
        error: isOffline() ? OFFLINE_CATALOG_ERROR : ONLINE_CATALOG_FETCH_ERROR,
      };
    }
    const mapped = raw
      .filter((entry): entry is RawCatalogExercise =>
        Boolean(entry) && typeof entry === 'object' && typeof (entry as RawCatalogExercise).name === 'string'
      )
      .map(mapCatalogEntry)
      .sort((a, b) => a.mapped.name.localeCompare(b.mapped.name));
    cachedCatalog = mapped;
    return { ok: true, items: mapped };
  } catch {
    return {
      ok: false,
      error: isOffline() ? OFFLINE_CATALOG_ERROR : ONLINE_CATALOG_FETCH_ERROR,
    };
  }
}
