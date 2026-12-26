import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Globe,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { OFFLINE_FOODS, type FoodItem } from '../data/foods';
import type { SavedMeal } from '../types/workout';
import {
  calculateFoodMacros,
  searchOfflineFoods,
  searchOpenFoodFacts,
  type PortionMode,
} from '../utils/foodSearch';

export interface AppliedFoodMacros {
  name: string;
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
}

interface FoodSearchPickerProps {
  savedMeals: SavedMeal[];
  onApplyMacros: (result: AppliedFoodMacros) => void;
  onSaveOnlineMeal?: (meal: Omit<SavedMeal, 'id'>) => void;
  placeholder?: string;
}

type SelectedEntry =
  | { kind: 'food'; food: FoodItem }
  | { kind: 'meal'; meal: SavedMeal };

const SERVING_PRESETS = [0.5, 1, 1.5, 2] as const;
const GRAM_PRESETS = [50, 100, 150, 200] as const;

export const FoodSearchPicker: React.FC<FoodSearchPickerProps> = ({
  savedMeals,
  onApplyMacros,
  onSaveOnlineMeal,
  placeholder = 'Search 160+ foods to auto-fill macros...',
}) => {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<SelectedEntry | null>(null);
  const [mode, setMode] = useState<PortionMode>('servings');
  const [amountStr, setAmountStr] = useState('1');

  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineResults, setOnlineResults] = useState<FoodItem[] | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  const matchingMeals = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return savedMeals
      .filter((m) => m.name.toLowerCase().includes(q))
      .slice(0, 4);
  }, [query, savedMeals]);

  const matchingFoods = useMemo(
    () => searchOfflineFoods(query, OFFLINE_FOODS, 10),
    [query]
  );

  const emitFood = (food: FoodItem, nextMode: PortionMode, nextAmount: number) => {
    const calc = calculateFoodMacros(food, nextMode, nextAmount);
    onApplyMacros({
      name: food.name,
      calories: calc.calories,
      protein: calc.protein,
      carbs: calc.carbs,
      fat: calc.fat,
    });
  };

  const emitMeal = (meal: SavedMeal, servings: number) => {
    const safe = Number.isFinite(servings) && servings > 0 ? servings : 0;
    const r1 = (n: number) => Math.round(n * 10) / 10;
    onApplyMacros({
      name: meal.name,
      calories: Math.round(meal.calories * safe),
      protein: r1(meal.protein * safe),
      carbs: meal.carbs !== undefined ? r1(meal.carbs * safe) : undefined,
      fat: meal.fat !== undefined ? r1(meal.fat * safe) : undefined,
    });
  };

  const selectFood = (food: FoodItem) => {
    setSelected({ kind: 'food', food });
    setMode('servings');
    setAmountStr('1');
    setQuery('');
    setOnlineResults(null);
    setOnlineError(null);
    emitFood(food, 'servings', 1);
  };

  const selectMeal = (meal: SavedMeal) => {
    setSelected({ kind: 'meal', meal });
    setMode('servings');
    setAmountStr('1');
    setQuery('');
    setOnlineResults(null);
    setOnlineError(null);
    emitMeal(meal, 1);
  };

  const handleModeChange = (nextMode: PortionMode) => {
    if (!selected || selected.kind !== 'food') return;
    setMode(nextMode);
    const defaultAmount = nextMode === 'servings' ? 1 : selected.food.servingGrams;
    setAmountStr(String(defaultAmount));
    emitFood(selected.food, nextMode, defaultAmount);
  };

  const handleAmountChange = (raw: string) => {
    setAmountStr(raw);
    if (!selected) return;
    const num = Number(raw);
    if (raw === '' || Number.isNaN(num)) return;
    if (selected.kind === 'food') {
      emitFood(selected.food, mode, num);
    } else {
      emitMeal(selected.meal, num);
    }
  };

  const handleOnlineSearch = async () => {
    if (query.trim().length < 2) return;
    setOnlineLoading(true);
    setOnlineError(null);
    const res = await searchOpenFoodFacts(query);
    setOnlineLoading(false);
    if (res.error) {
      setOnlineError(res.error);
      setOnlineResults([]);
    } else {
      setOnlineResults(res.items);
    }
  };

  const handleSaveOnlineItem = (food: FoodItem) => {
    if (!onSaveOnlineMeal) return;
    const macros = calculateFoodMacros(food, 'servings', 1);
    onSaveOnlineMeal({
      name: food.name,
      calories: macros.calories,
      protein: macros.protein,
      carbs: macros.carbs,
      fat: macros.fat,
    });
  };

  const currentAmount = Number(amountStr) || 0;
  const computedGrams =
    selected?.kind === 'food'
      ? Math.round(
          (mode === 'servings'
            ? currentAmount * selected.food.servingGrams
            : currentAmount) * 10
        ) / 10
      : null;

  const showDropdown = query.trim().length > 0;

  return (
    <div className="space-y-2.5">
      {/* Live search bar */}
      <div className="relative">
        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          aria-label="Search food database"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (onlineError) setOnlineError(null);
            if (onlineResults !== null) setOnlineResults(null);
          }}
          placeholder={placeholder}
          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-8 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear food search"
            onClick={() => {
              setQuery('');
              setOnlineResults(null);
              setOnlineError(null);
            }}
            className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 absolute right-1.5 top-1/2 -translate-y-1/2"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Filtered offline + saved meals + optional online search */}
      {showDropdown && (
        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-200 dark:divide-slate-800 max-h-64 overflow-y-auto">
          {matchingMeals.map((meal) => (
            <button
              key={`sm-${meal.id}`}
              type="button"
              onClick={() => selectMeal(meal)}
              className="w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {meal.name}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 font-semibold shrink-0">
                    Saved
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {meal.calories} kcal · {meal.protein}g P
                  {meal.carbs !== undefined ? ` · ${meal.carbs}g C` : ''}
                  {meal.fat !== undefined ? ` · ${meal.fat}g F` : ''}
                </span>
              </div>
              <Sparkles className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-400 shrink-0" />
            </button>
          ))}

          {matchingFoods.map((food) => {
            const serving = calculateFoodMacros(food, 'servings', 1);
            return (
              <button
                key={food.id}
                type="button"
                onClick={() => selectFood(food)}
                className="w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {food.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {food.servingLabel} ({food.servingGrams}g) · {serving.calories} kcal ·{' '}
                    {serving.protein}g P
                  </div>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium shrink-0">
                  {food.category}
                </span>
              </button>
            );
          })}

          {onlineResults &&
            onlineResults.map((food) => {
              const serving = calculateFoodMacros(food, 'servings', 1);
              return (
                <div
                  key={food.id}
                  className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-emerald-50/60 dark:hover:bg-emerald-500/10"
                >
                  <button
                    type="button"
                    onClick={() => selectFood(food)}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {food.name}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-500/20 text-sky-900 dark:text-sky-300 font-semibold shrink-0">
                        Online
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {food.servingLabel} · {serving.calories} kcal · {serving.protein}g P
                    </div>
                  </button>
                  {onSaveOnlineMeal && (
                    <button
                      type="button"
                      aria-label={`Save ${food.name} to meals`}
                      onClick={() => handleSaveOnlineItem(food)}
                      className="h-8 px-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-[10px] font-bold text-emerald-900 dark:text-emerald-300 inline-flex items-center gap-1 shrink-0"
                    >
                      <BookmarkPlus className="h-3 w-3" />
                      Save
                    </button>
                  )}
                </div>
              );
            })}

          {matchingMeals.length === 0 &&
            matchingFoods.length === 0 &&
            !onlineLoading &&
            onlineResults === null &&
            !onlineError && (
              <div className="px-3 py-3 text-center text-xs text-slate-500 dark:text-slate-400">
                No match in offline library. Try searching online or enter manually below.
              </div>
            )}

          {onlineResults !== null && onlineResults.length === 0 && !onlineError && (
            <div className="px-3 py-3 text-center text-xs text-slate-500 dark:text-slate-400">
              No online results found for "{query.trim()}".
            </div>
          )}

          {onlineError && (
            <div
              role="status"
              className="px-3 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10"
            >
              {onlineError}
            </div>
          )}

          {query.trim().length >= 2 && (
            <div className="p-2 bg-white dark:bg-slate-900">
              <button
                type="button"
                onClick={handleOnlineSearch}
                disabled={onlineLoading}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-xs font-bold text-emerald-900 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 disabled:opacity-60"
              >
                {onlineLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Searching Open Food Facts...
                  </>
                ) : (
                  <>
                    <Globe className="h-3.5 w-3.5" />
                    Search Online for "{query.trim()}"
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Active Portion Auto-Calculator */}
      {selected && (
        <div className="bg-emerald-50/80 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-500/35 rounded-xl p-3 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-emerald-950 dark:text-emerald-200 truncate">
                {selected.kind === 'food' ? selected.food.name : selected.meal.name}
              </div>
              <div className="text-[11px] text-emerald-800/90 dark:text-emerald-300/80">
                {selected.kind === 'food'
                  ? `${selected.food.servingLabel} = ${selected.food.servingGrams}g${
                      computedGrams !== null ? ` · Total: ${computedGrams}g` : ''
                    }`
                  : `Saved meal · ${selected.meal.calories} kcal per serving`}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {selected.kind === 'food' &&
                selected.food.isOnline &&
                onSaveOnlineMeal && (
                  <button
                    type="button"
                    onClick={() => handleSaveOnlineItem(selected.food)}
                    className="h-7 px-2 rounded-lg bg-emerald-800 dark:bg-emerald-600 text-white text-[10px] font-bold inline-flex items-center gap-1"
                  >
                    <BookmarkPlus className="h-3 w-3" />
                    Save Meal
                  </button>
                )}
              <button
                type="button"
                aria-label="Clear selected food"
                onClick={() => setSelected(null)}
                className="h-7 w-7 rounded-lg flex items-center justify-center text-emerald-900 dark:text-emerald-300 hover:bg-emerald-200/60 dark:hover:bg-emerald-500/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {selected.kind === 'food' && (
            <div className="grid grid-cols-2 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-500/30 rounded-lg p-0.5">
              {(['servings', 'grams'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleModeChange(m)}
                  className={`py-1 rounded-md text-[11px] font-bold capitalize transition-colors ${
                    mode === m
                      ? 'bg-emerald-800 dark:bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              step={mode === 'servings' ? '0.5' : '5'}
              aria-label={mode === 'servings' ? 'Serving count' : 'Weight in grams'}
              value={amountStr}
              onChange={(e) => handleAmountChange(e.target.value)}
              className="w-20 h-8 bg-white dark:bg-slate-950 border border-emerald-300 dark:border-emerald-500/40 rounded-lg px-2 text-center text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800"
            />
            <span className="text-[11px] font-medium text-emerald-900 dark:text-emerald-300 shrink-0">
              {mode === 'servings' ? 'srv' : 'g'}
            </span>
            <div className="flex-1 flex gap-1 overflow-x-auto no-scrollbar justify-end">
              {(mode === 'servings' ? SERVING_PRESETS : GRAM_PRESETS).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAmountChange(String(preset))}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-colors ${
                    Number(amountStr) === preset
                      ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-600'
                      : 'bg-white dark:bg-slate-900 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-500/30'
                  }`}
                >
                  {mode === 'servings' ? `${preset}×` : `${preset}g`}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
