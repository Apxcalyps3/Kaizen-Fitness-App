import { afterEach, describe, expect, it, vi } from 'vitest';
import { OFFLINE_FOODS, type FoodItem } from '../data/foods';
import {
  calculateFoodMacros,
  filterFoodsByMacro,
  OFFLINE_ERROR_MESSAGE,
  parseOpenFoodFactsResponse,
  searchOfflineFoods,
  searchOpenFoodFacts,
} from './foodSearch';

describe('OFFLINE_FOODS database', () => {
  it('contains at least 150 curated foods with valid per-100g macros and serving sizes', () => {
    expect(OFFLINE_FOODS.length).toBeGreaterThanOrEqual(150);
    const ids = new Set<string>();
    for (const food of OFFLINE_FOODS) {
      expect(food.name.length).toBeGreaterThan(0);
      expect(food.servingGrams).toBeGreaterThan(0);
      expect(food.per100g.calories).toBeGreaterThanOrEqual(0);
      expect(food.per100g.protein).toBeGreaterThanOrEqual(0);
      expect(food.per100g.carbs).toBeGreaterThanOrEqual(0);
      expect(food.per100g.fat).toBeGreaterThanOrEqual(0);
      expect(ids.has(food.id)).toBe(false);
      ids.add(food.id);
    }
  });
});

describe('calculateFoodMacros', () => {
  const chicken: FoodItem = {
    id: 'test-chicken',
    name: 'Chicken Breast (Cooked)',
    category: 'Protein',
    per100g: { calories: 165, protein: 31, carbs: 0, fat: 3.6 },
    servingLabel: '1 breast',
    servingGrams: 150,
  };

  it('scales macros accurately by serving count', () => {
    expect(calculateFoodMacros(chicken, 'servings', 1)).toEqual({
      grams: 150,
      calories: 248,
      protein: 46.5,
      carbs: 0,
      fat: 5.4,
    });
    expect(calculateFoodMacros(chicken, 'servings', 0.5)).toEqual({
      grams: 75,
      calories: 124,
      protein: 23.3,
      carbs: 0,
      fat: 2.7,
    });
    expect(calculateFoodMacros(chicken, 'servings', 2)).toEqual({
      grams: 300,
      calories: 495,
      protein: 93,
      carbs: 0,
      fat: 10.8,
    });
  });

  it('scales macros accurately by grams and clamps negative/zero amounts', () => {
    expect(calculateFoodMacros(chicken, 'grams', 200)).toEqual({
      grams: 200,
      calories: 330,
      protein: 62,
      carbs: 0,
      fat: 7.2,
    });
    expect(calculateFoodMacros(chicken, 'grams', 0)).toEqual({
      grams: 0,
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    });
    expect(calculateFoodMacros(chicken, 'grams', -50).calories).toBe(0);
  });
});

describe('searchOfflineFoods', () => {
  it('matches multi-word queries and ranks exact/prefix matches first', () => {
    const chickenResults = searchOfflineFoods('chicken breast', OFFLINE_FOODS);
    expect(chickenResults.length).toBeGreaterThan(0);
    expect(chickenResults[0].name).toBe('Chicken Breast (Cooked)');

    const eggResults = searchOfflineFoods('egg', OFFLINE_FOODS);
    expect(eggResults.some((f) => f.name === 'Whole Egg')).toBe(true);

    expect(searchOfflineFoods('   ', OFFLINE_FOODS)).toEqual([]);
  });
});

describe('filterFoodsByMacro', () => {
  it('filters offline foods by high protein, low carb, low calorie, and all', () => {
    expect(filterFoodsByMacro(OFFLINE_FOODS, 'all')).toHaveLength(
      OFFLINE_FOODS.length
    );

    const highProtein = filterFoodsByMacro(OFFLINE_FOODS, 'high_protein');
    expect(highProtein.length).toBeGreaterThan(0);
    expect(highProtein.every((f) => f.per100g.protein >= 15)).toBe(true);

    const lowCarb = filterFoodsByMacro(OFFLINE_FOODS, 'low_carb');
    expect(lowCarb.length).toBeGreaterThan(0);
    expect(lowCarb.every((f) => f.per100g.carbs <= 10)).toBe(true);

    const lowCal = filterFoodsByMacro(OFFLINE_FOODS, 'low_cal');
    expect(lowCal.length).toBeGreaterThan(0);
    expect(lowCal.every((f) => f.per100g.calories <= 100)).toBe(true);
  });
});

describe('Open Food Facts parsing and offline fallback', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parses valid products, handles kJ fallback, and skips missing nutriments', () => {
    const parsed = parseOpenFoodFactsResponse({
      products: [
        {
          code: '12345',
          product_name: 'Protein Bar',
          brands: 'Quest, Extra',
          serving_quantity: 60,
          serving_size: '1 bar (60g)',
          nutriments: {
            'energy-kcal_100g': 333,
            proteins_100g: 33.3,
            carbohydrates_100g: 35,
            fat_100g: 12,
          },
        },
        {
          code: '67890',
          product_name: 'Oat Drink',
          nutriments: {
            energy_100g: 209.2, // ~50 kcal
            proteins_100g: 1,
          },
        },
        {
          code: 'bad-1',
          product_name: 'Missing Nutriments',
        },
        {
          code: 'bad-2',
          product_name: '',
          nutriments: { 'energy-kcal_100g': 100 },
        },
      ],
    });

    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({
      id: 'off-12345',
      name: 'Protein Bar (Quest)',
      servingGrams: 60,
      servingLabel: '1 bar (60g)',
      isOnline: true,
      per100g: { calories: 333, protein: 33.3, carbs: 35, fat: 12 },
    });
    expect(parsed[1]).toMatchObject({
      id: 'off-67890',
      name: 'Oat Drink',
      servingGrams: 100,
      servingLabel: '100g',
      isOnline: true,
      per100g: { calories: 50, protein: 1, carbs: 0, fat: 0 },
    });

    expect(parseOpenFoodFactsResponse(null)).toEqual([]);
    expect(parseOpenFoodFactsResponse({})).toEqual([]);
  });

  it('returns friendly offline message when network request fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const res = await searchOpenFoodFacts('protein bar');
    expect(res.items).toEqual([]);
    expect(res.error).toBe(OFFLINE_ERROR_MESSAGE);
  });

  it('returns friendly offline message on non-OK HTTP status', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(null, { status: 503 })
    );
    const res = await searchOpenFoodFacts('greek yogurt');
    expect(res.items).toEqual([]);
    expect(res.error).toBe(OFFLINE_ERROR_MESSAGE);
  });
});
