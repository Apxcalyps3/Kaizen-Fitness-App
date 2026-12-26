import type { FoodItem, MacroValues } from '../data/foods';

export type PortionMode = 'servings' | 'grams';

export interface CalculatedMacros extends MacroValues {
  grams: number;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function calculateFoodMacros(
  food: FoodItem,
  mode: PortionMode,
  amount: number
): CalculatedMacros {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const grams =
    mode === 'servings' ? safeAmount * food.servingGrams : safeAmount;
  const factor = grams / 100;

  return {
    grams: round1(grams),
    calories: Math.round(food.per100g.calories * factor),
    protein: round1(food.per100g.protein * factor),
    carbs: round1(food.per100g.carbs * factor),
    fat: round1(food.per100g.fat * factor),
  };
}

export function searchOfflineFoods(
  query: string,
  foods: FoodItem[],
  limit = 12
): FoodItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);

  const scored: { food: FoodItem; score: number }[] = [];
  for (const food of foods) {
    const name = food.name.toLowerCase();
    const cat = food.category.toLowerCase();
    const haystack = `${name} ${cat}`;
    if (!tokens.every((t) => haystack.includes(t))) continue;

    let score = 0;
    if (name === q) score += 100;
    else if (name.startsWith(q)) score += 60;
    else if (name.includes(q)) score += 35;
    else score += 15;
    // Prefer ready-to-eat cooked entries and shorter, cleaner canonical names
    if (name.includes('(cooked')) score += 5;
    score -= name.length * 0.1;

    scored.push({ food, score });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.food);
}

function toNumber(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

export function parseOpenFoodFactsResponse(json: unknown): FoodItem[] {
  if (!json || typeof json !== 'object') return [];
  const products = (json as { products?: unknown }).products;
  if (!Array.isArray(products)) return [];

  const results: FoodItem[] = [];
  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    if (!p || typeof p !== 'object') continue;
    const rec = p as Record<string, unknown>;

    const rawName = typeof rec.product_name === 'string' ? rec.product_name.trim() : '';
    if (!rawName) continue;

    const nutriments =
      rec.nutriments && typeof rec.nutriments === 'object'
        ? (rec.nutriments as Record<string, unknown>)
        : null;
    if (!nutriments) continue;

    let calories = toNumber(nutriments['energy-kcal_100g']);
    if (calories === undefined) {
      const kj = toNumber(nutriments['energy_100g']);
      if (kj !== undefined) calories = kj / 4.184;
    }
    const protein = toNumber(nutriments['proteins_100g']) ?? 0;
    const carbs = toNumber(nutriments['carbohydrates_100g']) ?? 0;
    const fat = toNumber(nutriments['fat_100g']) ?? 0;

    if (calories === undefined) continue;

    const brand =
      typeof rec.brands === 'string' && rec.brands.trim()
        ? rec.brands.split(',')[0].trim()
        : undefined;
    const servingQty = toNumber(rec.serving_quantity);
    const servingGrams = servingQty && servingQty > 0 && servingQty <= 2000 ? Math.round(servingQty) : 100;
    const servingLabel =
      typeof rec.serving_size === 'string' && rec.serving_size.trim()
        ? rec.serving_size.trim()
        : servingGrams === 100
          ? '100g'
          : `1 serving (${servingGrams}g)`;

    const code = typeof rec.code === 'string' && rec.code ? rec.code : `idx-${i}`;
    results.push({
      id: `off-${code}`,
      name: brand && !rawName.toLowerCase().includes(brand.toLowerCase())
        ? `${rawName} (${brand})`
        : rawName,
      brand,
      category: 'Snacks & Drinks',
      per100g: {
        calories: Math.max(0, Math.round(calories)),
        protein: Math.max(0, round1(protein)),
        carbs: Math.max(0, round1(carbs)),
        fat: Math.max(0, round1(fat)),
      },
      servingLabel,
      servingGrams,
      isOnline: true,
    });
  }

  return results;
}

export const OFFLINE_ERROR_MESSAGE =
  "You're offline — use built-in foods or manual entry.";

export async function searchOpenFoodFacts(
  query: string,
  signal?: AbortSignal
): Promise<{ items: FoodItem[]; error?: string }> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return { items: [] };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  if (signal) {
    signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      trimmed
    )}&search_simple=1&action=process&json=1&page_size=10`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      return { items: [], error: OFFLINE_ERROR_MESSAGE };
    }
    const json: unknown = await res.json();
    const items = parseOpenFoodFactsResponse(json);
    return { items };
  } catch {
    return { items: [], error: OFFLINE_ERROR_MESSAGE };
  } finally {
    clearTimeout(timeout);
  }
}
