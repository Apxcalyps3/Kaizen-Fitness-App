import type { FoodCategory, FoodItem, MacroValues } from '../data/foods';

export type PortionMode = 'servings' | 'grams';
export type MacroFilter = 'all' | 'high_protein' | 'low_carb' | 'low_cal';

export interface CalculatedMacros extends MacroValues {
  grams: number;
}

export function filterFoodsByCategory(
  foods: FoodItem[],
  category: FoodCategory | 'All'
): FoodItem[] {
  if (category === 'All') return foods;
  return foods.filter((f) => f.category === category);
}

export function getFoodVisual(
  food: Pick<FoodItem, 'name' | 'category'>
): { emoji: string; bgClass: string } {
  const n = food.name.toLowerCase();
  if (/sinigang|tinola|bulalo|nilaga|kare-kare|monggo|arroz caldo|champorado/.test(n)) {
    return { emoji: '🍲', bgClass: 'bg-amber-100 dark:bg-amber-500/20' };
  }
  if (/pancit/.test(n)) return { emoji: '🍜', bgClass: 'bg-orange-100 dark:bg-orange-500/20' };
  if (/lumpia/.test(n)) return { emoji: '🥟', bgClass: 'bg-amber-100 dark:bg-amber-500/20' };
  if (/tortang talong/.test(n)) return { emoji: '🍆', bgClass: 'bg-purple-100 dark:bg-purple-500/20' };
  if (/pandesal/.test(n)) return { emoji: '🥖', bgClass: 'bg-amber-100 dark:bg-amber-500/20' };
  if (/halo-halo|taho/.test(n)) return { emoji: '🍧', bgClass: 'bg-pink-100 dark:bg-pink-500/20' };
  if (/turon/.test(n)) return { emoji: '🍌', bgClass: 'bg-yellow-100 dark:bg-yellow-500/20' };
  if (/sisig|bistek|pinakbet|laing|lechon/.test(n)) {
    return { emoji: '🥘', bgClass: 'bg-rose-100 dark:bg-rose-500/20' };
  }
  if (/tapsilog|bangusilog|tosilog|longsilog|sinangag/.test(n)) {
    return { emoji: '🍚', bgClass: 'bg-stone-100 dark:bg-stone-700/50' };
  }
  if (/adobo|inasal/.test(n)) return { emoji: '🍗', bgClass: 'bg-amber-100 dark:bg-amber-500/20' };
  if (/bangus/.test(n)) return { emoji: '🐟', bgClass: 'bg-sky-100 dark:bg-sky-500/20' };
  if (/tapa/.test(n)) return { emoji: '🥩', bgClass: 'bg-rose-100 dark:bg-rose-500/20' };
  if (/chicken|turkey|duck/.test(n)) return { emoji: '🍗', bgClass: 'bg-amber-100 dark:bg-amber-500/20' };
  if (/beef|steak|pork|bacon|ham|lamb|jerky/.test(n)) return { emoji: '🥩', bgClass: 'bg-rose-100 dark:bg-rose-500/20' };
  if (/salmon|tuna|fish|cod|tilapia|sardine|trout|mackerel/.test(n)) return { emoji: '🐟', bgClass: 'bg-sky-100 dark:bg-sky-500/20' };
  if (/shrimp|prawn|crab|scallop|squid/.test(n)) return { emoji: '🦐', bgClass: 'bg-orange-100 dark:bg-orange-500/20' };
  if (/egg/.test(n)) return { emoji: '🥚', bgClass: 'bg-amber-50 dark:bg-amber-500/20' };
  if (/milk|yogurt|kefir|whey|casein|shake|protein powder/.test(n)) return { emoji: '🥛', bgClass: 'bg-slate-100 dark:bg-slate-700/50' };
  if (/cheese|cottage/.test(n)) return { emoji: '🧀', bgClass: 'bg-yellow-100 dark:bg-yellow-500/20' };
  if (/rice|oat|quinoa|pasta|noodle|couscous|barley/.test(n)) return { emoji: '🍚', bgClass: 'bg-stone-100 dark:bg-stone-700/50' };
  if (/bread|toast|bagel|tortilla|wrap|pita/.test(n)) return { emoji: '🍞', bgClass: 'bg-amber-100 dark:bg-amber-500/20' };
  if (/potato|yam|fries/.test(n)) return { emoji: '🥔', bgClass: 'bg-orange-100 dark:bg-orange-500/20' };
  if (/tofu|tempeh|edamame|bean|lentil|chickpea/.test(n)) return { emoji: '🫘', bgClass: 'bg-emerald-100 dark:bg-emerald-500/20' };
  if (/avocado/.test(n)) return { emoji: '🥑', bgClass: 'bg-emerald-100 dark:bg-emerald-500/20' };
  if (/almond|walnut|peanut|cashew|pecan|pistachio|nut|seed|chia|flax/.test(n)) return { emoji: '🥜', bgClass: 'bg-amber-100 dark:bg-amber-500/20' };
  if (/oil|butter|ghee/.test(n)) return { emoji: '🧈', bgClass: 'bg-yellow-100 dark:bg-yellow-500/20' };
  if (/banana/.test(n)) return { emoji: '🍌', bgClass: 'bg-yellow-100 dark:bg-yellow-500/20' };
  if (/apple|pear/.test(n)) return { emoji: '🍎', bgClass: 'bg-rose-100 dark:bg-rose-500/20' };
  if (/berr|strawberr|blueberr|raspberr/.test(n)) return { emoji: '🫐', bgClass: 'bg-indigo-100 dark:bg-indigo-500/20' };
  if (/orange|mango|pineapple|grape|melon|kiwi|peach|fruit/.test(n)) return { emoji: '🍊', bgClass: 'bg-orange-100 dark:bg-orange-500/20' };
  if (/broccoli|spinach|kale|lettuce|cucumber|zucchini|asparagus|green|cabbage|pepper|carrot|onion|tomato|mushroom|corn/.test(n)) {
    return { emoji: '🥦', bgClass: 'bg-emerald-100 dark:bg-emerald-500/20' };
  }
  if (/coffee|tea|espresso|matcha/.test(n)) return { emoji: '☕', bgClass: 'bg-stone-200 dark:bg-stone-700/60' };
  if (/chocolate|cookie|bar|honey|jam|syrup/.test(n)) return { emoji: '🍫', bgClass: 'bg-amber-100 dark:bg-amber-500/20' };

  switch (food.category) {
    case 'Protein': return { emoji: '🍖', bgClass: 'bg-rose-100 dark:bg-rose-500/20' };
    case 'Dairy & Eggs': return { emoji: '🥛', bgClass: 'bg-sky-100 dark:bg-sky-500/20' };
    case 'Carbs': return { emoji: '🌾', bgClass: 'bg-amber-100 dark:bg-amber-500/20' };
    case 'Fats & Nuts': return { emoji: '🥜', bgClass: 'bg-yellow-100 dark:bg-yellow-500/20' };
    case 'Fruits': return { emoji: '🍓', bgClass: 'bg-pink-100 dark:bg-pink-500/20' };
    case 'Vegetables': return { emoji: '🥬', bgClass: 'bg-emerald-100 dark:bg-emerald-500/20' };
    default: return { emoji: '🍽️', bgClass: 'bg-slate-100 dark:bg-slate-800' };
  }
}

export function filterFoodsByMacro(
  foods: FoodItem[],
  filter: MacroFilter
): FoodItem[] {
  switch (filter) {
    case 'high_protein':
      return foods.filter((f) => f.per100g.protein >= 15);
    case 'low_carb':
      return foods.filter((f) => f.per100g.carbs <= 10);
    case 'low_cal':
      return foods.filter((f) => f.per100g.calories <= 100);
    default:
      return foods;
  }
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
