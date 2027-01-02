import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearOnlineCatalogCache,
  cleanCatalogName,
  fetchOnlineCatalog,
  isDeadLegacyOnlineCatalogGifUrl,
  isExerciseAlreadyAdded,
  mapCatalogEntry,
  OFFLINE_CATALOG_ERROR,
  ONLINE_CATALOG_FETCH_ERROR,
  ONLINE_CATALOG_GIF_BASE,
  searchCatalog,
  type RawCatalogExercise,
} from './exerciseCatalog';

const SAMPLE_ENTRIES: RawCatalogExercise[] = [
  {
    id: '0001',
    name: '3/4 sit-up (male)',
    body_part: 'waist',
    equipment: 'body weight',
    target: 'abs',
    secondary_muscles: ['hip flexors', 'lower back'],
    gif_url: 'videos/0001-2gPfomN.gif',
    instruction_steps: {
      en: [
        'Lie flat on your back with knees bent.',
        'Place hands behind your head.',
        'Curl forward to a 45-degree angle.',
      ],
    },
  },
  {
    id: '0025',
    name: 'barbell bench press (female)',
    body_part: 'chest',
    equipment: 'barbell',
    target: 'pectorals',
    secondary_muscles: ['triceps', 'deltoids'],
    gif_url: 'videos/0025-abc.gif',
    instructions: {
      en: 'Lie on the bench and grip the bar. Lower the bar to your chest. Press straight up to lockout.',
    },
  },
  {
    id: '0999',
    name: 'cable lateral raise',
    body_part: 'shoulders',
    equipment: 'cable',
    target: 'delts',
    secondary_muscles: ['traps'],
    gif_url: 'videos/0999-xyz.gif',
  },
];

describe('exerciseCatalog', () => {
  afterEach(() => {
    clearOnlineCatalogCache();
    vi.restoreAllMocks();
  });

  it('cleans titles and strips redundant (male)/(female) suffixes', () => {
    expect(cleanCatalogName('barbell bench press (male)')).toBe('Barbell Bench Press');
    expect(cleanCatalogName('ez barbell curl (female)')).toBe('EZ Barbell Curl');
    expect(cleanCatalogName('l-sit on floor')).toBe('L-Sit on Floor');
  });

  it('maps raw dataset entries accurately to Kaizen format', () => {
    const sitUp = mapCatalogEntry(SAMPLE_ENTRIES[0]);
    expect(sitUp.mapped.name).toBe('3/4 Sit-Up');
    expect(sitUp.mapped.muscleGroup).toBe('Core');
    expect(sitUp.mapped.equipment).toBe('Bodyweight');
    expect(sitUp.mapped.trainingStyle).toBe('Calisthenics');
    expect(sitUp.mapped.primaryMuscles).toEqual(['abs']);
    expect(sitUp.mapped.secondaryMuscles).toContain('lower_back');
    expect(sitUp.mapped.formGifUrl).toBe(
      `${ONLINE_CATALOG_GIF_BASE}videos/0001-2gPfomN.gif`
    );
    expect(sitUp.mapped.steps).toHaveLength(3);
    expect(sitUp.mapped.formTip).toBe('Lie flat on your back with knees bent.');

    const bench = mapCatalogEntry(SAMPLE_ENTRIES[1]);
    expect(bench.mapped.name).toBe('Barbell Bench Press');
    expect(bench.mapped.muscleGroup).toBe('Chest');
    expect(bench.mapped.equipment).toBe('Barbell');
    expect(bench.mapped.trainingStyle).toBe('Strength');
    expect(bench.mapped.primaryMuscles).toEqual(['chest']);
    expect(bench.mapped.secondaryMuscles).toContain('triceps');
    expect(bench.mapped.steps?.length).toBeGreaterThanOrEqual(3);
  });

  it('detects already-added exercises case-insensitively', () => {
    const existing = [{ name: 'Barbell Bench Press' }, { name: 'Pull-Ups' }];
    expect(isExerciseAlreadyAdded('barbell bench press', existing)).toBe(true);
    expect(isExerciseAlreadyAdded('Pull Ups', existing)).toBe(true);
    expect(isExerciseAlreadyAdded('Cable Lateral Raise', existing)).toBe(false);
  });

  it('filters catalog by query and muscle group and respects limit cap', () => {
    const mapped = SAMPLE_ENTRIES.map(mapCatalogEntry);
    const byQuery = searchCatalog(mapped, 'bench barbell', 'All', 25);
    expect(byQuery.totalMatches).toBe(1);
    expect(byQuery.results[0].mapped.name).toBe('Barbell Bench Press');

    const byGroup = searchCatalog(mapped, '', 'Shoulders', 25);
    expect(byGroup.totalMatches).toBe(1);
    expect(byGroup.results[0].mapped.name).toBe('Cable Lateral Raise');

    const capped = searchCatalog(mapped, '', 'All', 2);
    expect(capped.totalMatches).toBe(3);
    expect(capped.results).toHaveLength(2);
  });

  it('caches fetched catalog in memory per session', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => SAMPLE_ENTRIES,
    });

    const first = await fetchOnlineCatalog(fetchMock as unknown as typeof fetch);
    const second = await fetchOnlineCatalog(fetchMock as unknown as typeof fetch);

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (first.ok) {
      expect(first.items).toHaveLength(3);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('distinguishes offline device state from online fetch/HTTP failures', async () => {
    const onLineSpy = vi.spyOn(window.navigator, 'onLine', 'get');

    onLineSpy.mockReturnValue(true);
    const networkFail = vi.fn().mockRejectedValue(new Error('Network down'));
    const res1 = await fetchOnlineCatalog(networkFail as unknown as typeof fetch);
    expect(res1).toEqual({ ok: false, error: ONLINE_CATALOG_FETCH_ERROR });

    const httpFail = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    const res2 = await fetchOnlineCatalog(httpFail as unknown as typeof fetch);
    expect(res2).toEqual({ ok: false, error: ONLINE_CATALOG_FETCH_ERROR });

    onLineSpy.mockReturnValue(false);
    const offlineFail = vi.fn();
    const res3 = await fetchOnlineCatalog(offlineFail as unknown as typeof fetch);
    expect(res3).toEqual({ ok: false, error: OFFLINE_CATALOG_ERROR });
    expect(offlineFail).not.toHaveBeenCalled();
  });

  it('maps live MoveKit schema entries (image webp, array equipment/primaryMuscles, difficulty)', () => {
    const entry: RawCatalogExercise = {
      id: '449',
      slug: 'close-grip-incline-push-up',
      name: 'Incline Push-Up Close-Grip',
      primaryMuscles: ['Chest'],
      secondaryMuscles: ['Triceps'],
      equipment: ['Bodyweight', 'Bench'],
      difficulty: 'beginner',
      description: 'An elevated close-grip push-up targeting chest and triceps.',
      image: 'images/close-grip-incline-push-up.webp',
      video: 'videos/close-grip-incline-push-up.mp4',
      instructions: ['Place hands close together on a bench.', 'Lower chest with control.'],
    };

    const mapped = mapCatalogEntry(entry);
    expect(mapped.mapped.name).toBe('Incline Push-Up Close-Grip');
    expect(mapped.mapped.muscleGroup).toBe('Chest');
    expect(mapped.mapped.primaryMuscles).toEqual(['chest']);
    expect(mapped.mapped.secondaryMuscles).toEqual(['triceps']);
    expect(mapped.mapped.difficulty).toBe('Beginner');
    expect(mapped.mapped.formGifUrl).toBe(
      `${ONLINE_CATALOG_GIF_BASE}images/close-grip-incline-push-up.webp`
    );
    expect(mapped.mapped.steps).toEqual([
      'Place hands close together on a bench.',
      'Lower chest with control.',
    ]);
  });

  it('detects dead legacy ExerciseDB videos/*.gif URLs without flagging live webp images', () => {
    expect(
      isDeadLegacyOnlineCatalogGifUrl(
        'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/0001-2gPfomN.gif'
      )
    ).toBe(true);
    expect(
      isDeadLegacyOnlineCatalogGifUrl(
        'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/images/close-grip-incline-push-up.webp'
      )
    ).toBe(false);
    expect(isDeadLegacyOnlineCatalogGifUrl('/exercises/ex-bench-press.gif')).toBe(false);
  });
});
