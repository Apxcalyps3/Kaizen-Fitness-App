import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Flame,
  Plus,
  Scale,
  Trash2,
  Utensils,
} from 'lucide-react';
import { DailyStepsCard } from '../components/DailyStepsCard';
import { FoodSearchPicker, type AppliedFoodMacros } from '../components/FoodSearchPicker';
import { WeightTrendChart } from '../components/WeightTrendChart';
import { useFitnessStore } from '../store/useFitnessStore';
import type {
  ActivityLevel,
  BiologicalSex,
  NutritionGoal,
  SavedMeal,
} from '../types/workout';
import {
  ACTIVITY_LEVEL_OPTIONS,
  calculateBmi,
  calculateNutritionTargets,
  cmToFtIn,
  formatDisplayDate,
  formatWeight,
  ftInToCm,
  getBmiCategory,
  getBmiScalePercent,
  getLocalDateKey,
  kgToLbs,
  lbsToKg,
  shiftDateKey,
} from '../utils/nutrition';
import { writeNutritionEntry, writeWeightEntry } from '../utils/healthConnect';

type BodySubTab = 'tracker' | 'calculator' | 'meals';

function bmiBadgeClasses(category: ReturnType<typeof getBmiCategory>): string {
  switch (category) {
    case 'Normal':
      return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-300';
    case 'Underweight':
      return 'bg-sky-50 dark:bg-sky-500/15 border-sky-300 dark:border-sky-500/35 text-sky-900 dark:text-sky-300';
    case 'Overweight':
      return 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/35 text-amber-900 dark:text-amber-300';
    case 'Obese':
      return 'bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/35 text-rose-900 dark:text-rose-300';
  }
}

interface BodyPageProps {
  initialDate?: string;
}

export const BodyPage: React.FC<BodyPageProps> = ({ initialDate }) => {
  const {
    settings,
    bodyProfile,
    weightEntries,
    savedMeals,
    calorieLogs,
    updateBodyProfile,
    addWeightEntry,
    deleteWeightEntry,
    addSavedMeal,
    updateSavedMeal,
    deleteSavedMeal,
    addCalorieLog,
    deleteCalorieLog,
  } = useFitnessStore();

  const isDark = settings.theme === 'dark';
  const todayKey = useMemo(() => getLocalDateKey(), []);
  const [subTab, setSubTab] = useState<BodySubTab>('tracker');
  const [selectedDate, setSelectedDate] = useState<string>(initialDate ?? todayKey);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (initialDate) {
      setSelectedDate(initialDate);
      setSubTab('tracker');
    }
  }, [initialDate]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  // --- Tracker: Quick-Add Food ---
  const [foodName, setFoodName] = useState('');
  const [foodCals, setFoodCals] = useState('');
  const [foodProtein, setFoodProtein] = useState('');
  const [foodCarbs, setFoodCarbs] = useState('');
  const [foodFat, setFoodFat] = useState('');
  const [foodError, setFoodError] = useState<string | null>(null);

  // --- Tracker: Weight Check-in ---
  const [showWeightForm, setShowWeightForm] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [weightDate, setWeightDate] = useState(todayKey);
  const [weightNote, setWeightNote] = useState('');

  // --- Calculator State ---
  const latestWeightKg = weightEntries[0]?.weightKg ?? 70;
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ft'>('cm');
  const [calcHeightCm, setCalcHeightCm] = useState(String(Math.round(bodyProfile.heightCm)));
  const initialFtIn = cmToFtIn(bodyProfile.heightCm);
  const [calcFeet, setCalcFeet] = useState(String(initialFtIn.feet));
  const [calcInches, setCalcInches] = useState(String(initialFtIn.inches));
  const [calcWeight, setCalcWeight] = useState(() => {
    const val = settings.weightUnit === 'lbs' ? kgToLbs(latestWeightKg) : latestWeightKg;
    return String(Math.round(val * 10) / 10);
  });
  const [calcAge, setCalcAge] = useState(String(bodyProfile.age));
  const [calcSex, setCalcSex] = useState<BiologicalSex>(bodyProfile.sex);
  const [calcActivity, setCalcActivity] = useState<ActivityLevel>(bodyProfile.activityLevel);
  const [calcGoal, setCalcGoal] = useState<NutritionGoal>(bodyProfile.goal);

  // --- Meals State ---
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [mealName, setMealName] = useState('');
  const [mealCals, setMealCals] = useState('');
  const [mealProtein, setMealProtein] = useState('');
  const [mealCarbs, setMealCarbs] = useState('');
  const [mealFat, setMealFat] = useState('');
  const [mealError, setMealError] = useState<string | null>(null);

  // Derived daily nutrition totals
  const dailyEntries = useMemo(
    () => calorieLogs.filter((c) => c.date === selectedDate),
    [calorieLogs, selectedDate]
  );

  const totals = useMemo(() => {
    return dailyEntries.reduce(
      (acc, e) => ({
        calories: acc.calories + e.calories,
        protein: Math.round((acc.protein + e.protein) * 10) / 10,
        carbs: Math.round((acc.carbs + (e.carbs ?? 0)) * 10) / 10,
        fat: Math.round((acc.fat + (e.fat ?? 0)) * 10) / 10,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [dailyEntries]);

  const caloriePct =
    bodyProfile.dailyCalorieTarget > 0
      ? Math.min(100, (totals.calories / bodyProfile.dailyCalorieTarget) * 100)
      : 0;
  const proteinPct =
    bodyProfile.dailyProteinTarget > 0
      ? Math.min(100, (totals.protein / bodyProfile.dailyProteinTarget) * 100)
      : 0;
  const remainingCalories = bodyProfile.dailyCalorieTarget - totals.calories;

  // Derived latest weight & BMI
  const latestWeightEntry = weightEntries[0];
  const prevWeightEntry = weightEntries[1];
  const currentBmi = latestWeightEntry
    ? calculateBmi(latestWeightEntry.weightKg, bodyProfile.heightCm)
    : 0;
  const weightDeltaKg =
    latestWeightEntry && prevWeightEntry
      ? latestWeightEntry.weightKg - prevWeightEntry.weightKg
      : null;

  // Calculator derived metrics
  const effectiveHeightCm =
    heightUnit === 'cm'
      ? Math.max(100, Number(calcHeightCm) || bodyProfile.heightCm)
      : Math.max(
          100,
          ftInToCm(Number(calcFeet) || 0, Number(calcInches) || 0)
        );
  const effectiveWeightKg =
    settings.weightUnit === 'lbs'
      ? lbsToKg(Math.max(40, Number(calcWeight) || kgToLbs(latestWeightKg)))
      : Math.max(20, Number(calcWeight) || latestWeightKg);
  const calcBmi = calculateBmi(effectiveWeightKg, effectiveHeightCm);
  const calcBmiCategory = getBmiCategory(calcBmi);
  const calcBmiPercent = getBmiScalePercent(calcBmi);
  const calcTargets = calculateNutritionTargets({
    weightKg: effectiveWeightKg,
    heightCm: effectiveHeightCm,
    age: Number(calcAge) || bodyProfile.age,
    sex: calcSex,
    activityLevel: calcActivity,
    goal: calcGoal,
  });

  const handleSwitchHeightUnit = (nextUnit: 'cm' | 'ft') => {
    if (nextUnit === heightUnit) return;
    if (nextUnit === 'ft') {
      const { feet, inches } = cmToFtIn(Number(calcHeightCm) || bodyProfile.heightCm);
      setCalcFeet(String(feet));
      setCalcInches(String(inches));
    } else {
      const cm = Math.round(ftInToCm(Number(calcFeet) || 5, Number(calcInches) || 8));
      setCalcHeightCm(String(cm));
    }
    setHeightUnit(nextUnit);
  };

  const handleSaveTargets = () => {
    updateBodyProfile({
      age: Math.max(13, Math.min(110, Math.round(Number(calcAge) || 26))),
      sex: calcSex,
      heightCm: Math.round(effectiveHeightCm * 10) / 10,
      activityLevel: calcActivity,
      goal: calcGoal,
      dailyCalorieTarget: calcTargets.calories,
      dailyProteinTarget: calcTargets.protein,
    });
    showToast(
      `Saved target: ${calcTargets.calories} kcal · ${calcTargets.protein}g protein`
    );
  };

  const applyFoodToTracker = (macros: AppliedFoodMacros) => {
    setFoodName(macros.name);
    setFoodCals(String(macros.calories));
    setFoodProtein(String(macros.protein));
    setFoodCarbs(macros.carbs !== undefined ? String(macros.carbs) : '');
    setFoodFat(macros.fat !== undefined ? String(macros.fat) : '');
    if (foodError) setFoodError(null);
  };

  const applyFoodToMealForm = (macros: AppliedFoodMacros) => {
    setMealName(macros.name);
    setMealCals(String(macros.calories));
    setMealProtein(String(macros.protein));
    setMealCarbs(macros.carbs !== undefined ? String(macros.carbs) : '');
    setMealFat(macros.fat !== undefined ? String(macros.fat) : '');
    if (mealError) setMealError(null);
  };

  const handleSaveOnlineToMeals = (meal: Omit<SavedMeal, 'id'>) => {
    addSavedMeal(meal);
    showToast(`Saved "${meal.name}" to Meals`);
  };

  const handleQuickAddFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!foodName.trim() || foodCals === '') {
      setFoodError('Enter a meal name and calories.');
      return;
    }
    const calories = Number(foodCals) || 0;
    const protein = Number(foodProtein) || 0;
    const carbs = foodCarbs === '' ? undefined : Number(foodCarbs);
    const fat = foodFat === '' ? undefined : Number(foodFat);
    addCalorieLog({
      date: selectedDate,
      name: foodName,
      calories,
      protein,
      carbs,
      fat,
    });
    if (settings.healthConnectAutoSync && settings.syncNutrition) {
      void writeNutritionEntry({
        name: foodName.trim(),
        date: selectedDate,
        calories,
        protein,
        carbs,
        fat,
      });
    }
    setFoodName('');
    setFoodCals('');
    setFoodProtein('');
    setFoodCarbs('');
    setFoodFat('');
    setFoodError(null);
    showToast(`Logged ${foodName.trim()}`);
  };

  const handleQuickLogMeal = (meal: SavedMeal, dateKey: string = selectedDate) => {
    addCalorieLog({
      date: dateKey,
      name: meal.name,
      calories: meal.calories,
      protein: meal.protein,
      carbs: meal.carbs,
      fat: meal.fat,
    });
    if (settings.healthConnectAutoSync && settings.syncNutrition) {
      void writeNutritionEntry({
        name: meal.name,
        date: dateKey,
        calories: meal.calories,
        protein: meal.protein,
        carbs: meal.carbs,
        fat: meal.fat,
      });
    }
    showToast(`Logged ${meal.name} (${meal.calories} kcal)`);
  };

  const handleSaveWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(weightInput);
    if (!weightInput || Number.isNaN(numeric) || numeric <= 0) return;
    const weightKg = settings.weightUnit === 'lbs' ? lbsToKg(numeric) : numeric;
    const targetDate = weightDate || selectedDate;
    addWeightEntry({
      date: targetDate,
      weightKg,
      note: weightNote,
    });
    if (settings.healthConnectAutoSync && settings.syncWeight) {
      void writeWeightEntry({ date: targetDate, weightKg });
    }
    setWeightInput('');
    setWeightNote('');
    setShowWeightForm(false);
    showToast('Weight check-in saved.');
  };

  const handleSaveMealForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mealName.trim() || mealCals === '') {
      setMealError('Enter a meal name and calories.');
      return;
    }
    const payload = {
      name: mealName,
      calories: Number(mealCals) || 0,
      protein: Number(mealProtein) || 0,
      carbs: mealCarbs === '' ? undefined : Number(mealCarbs),
      fat: mealFat === '' ? undefined : Number(mealFat),
    };
    if (editingMealId) {
      updateSavedMeal(editingMealId, payload);
      showToast(`Updated ${mealName.trim()}`);
    } else {
      addSavedMeal(payload);
      showToast(`Saved ${mealName.trim()}`);
    }
    setEditingMealId(null);
    setMealName('');
    setMealCals('');
    setMealProtein('');
    setMealCarbs('');
    setMealFat('');
    setMealError(null);
  };

  const startEditMeal = (meal: SavedMeal) => {
    setEditingMealId(meal.id);
    setMealName(meal.name);
    setMealCals(String(meal.calories));
    setMealProtein(String(meal.protein));
    setMealCarbs(meal.carbs !== undefined ? String(meal.carbs) : '');
    setMealFat(meal.fat !== undefined ? String(meal.fat) : '');
    setMealError(null);
  };

  const inputClass =
    'w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950';

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Body & Nutrition
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Offline BMI, TDEE, weight trend & calorie tracking
        </p>
      </div>

      {/* Sub-tab switcher */}
      <div
        role="tablist"
        aria-label="Body and Nutrition sections"
        className="grid grid-cols-3 bg-slate-200/70 dark:bg-[#121716] border border-slate-200 dark:border-white/[0.07] rounded-full p-1 gap-1"
      >
        {([
          { id: 'tracker', label: 'Tracker', icon: Flame },
          { id: 'calculator', label: 'Calculator', icon: Calculator },
          { id: 'meals', label: 'Meals', icon: Utensils },
        ] as const).map(({ id, label, icon: Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(id)}
              className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-full text-xs font-bold transition-all min-h-[38px] ${
                active
                  ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-[#04130D] shadow-xs dark:shadow-[0_0_16px_rgba(16,185,129,0.35)]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      {toast && (
        <div
          role="status"
          className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-xs font-semibold text-emerald-900 dark:text-emerald-300 text-center"
        >
          {toast}
        </div>
      )}

      {/* ==================== TRACKER SUB-TAB ==================== */}
      {subTab === 'tracker' && (
        <div className="space-y-4">
          {/* Date Switcher */}
          <div className="flex items-center justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-2 py-1.5 shadow-xs">
            <button
              type="button"
              aria-label="Previous day"
              onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
              className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-center">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {formatDisplayDate(selectedDate)}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {selectedDate}
              </div>
            </div>
            <button
              type="button"
              aria-label="Next day"
              onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
              className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Daily Summary — Macro Stat Cards */}
          <div className="bg-white dark:bg-[#121716] border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Daily Nutrition
              </h3>
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  remainingCalories >= 0
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-400/35 text-emerald-900 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-300'
                }`}
              >
                {remainingCalories >= 0
                  ? `${remainingCalories} kcal left`
                  : `${Math.abs(remainingCalories)} kcal over`}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {/* Calories Tile */}
              <div className="rounded-2xl bg-slate-50 dark:bg-[#171E1C] border border-slate-200/80 dark:border-white/[0.06] p-2.5 flex flex-col justify-between gap-2 min-w-0">
                <span className="h-7 w-7 rounded-xl bg-amber-50 dark:bg-amber-500/15 flex items-center justify-center shrink-0">
                  <Flame className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                </span>
                <div className="min-w-0">
                  <div className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                    {totals.calories.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                    / {bodyProfile.dailyCalorieTarget.toLocaleString()} kcal
                  </div>
                </div>
                <div className="h-1 w-full bg-slate-200 dark:bg-white/[0.08] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      remainingCalories < 0
                        ? 'bg-rose-600'
                        : 'bg-amber-600 dark:bg-amber-400'
                    }`}
                    style={{ width: `${caloriePct}%` }}
                  />
                </div>
              </div>

              {/* Protein Tile */}
              <div className="rounded-2xl bg-slate-50 dark:bg-[#171E1C] border border-slate-200/80 dark:border-white/[0.06] p-2.5 flex flex-col justify-between gap-2 min-w-0">
                <span className="h-7 w-7 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 flex items-center justify-center shrink-0">
                  <Scale className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-400" />
                </span>
                <div className="min-w-0">
                  <div className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                    {totals.protein}g
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                    / {bodyProfile.dailyProteinTarget}g P
                  </div>
                </div>
                <div className="h-1 w-full bg-slate-200 dark:bg-white/[0.08] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-700 dark:bg-emerald-400 rounded-full transition-all duration-300"
                    style={{ width: `${proteinPct}%` }}
                  />
                </div>
              </div>

              {/* Carbs / Fat Tile */}
              <div className="rounded-2xl bg-slate-50 dark:bg-[#171E1C] border border-slate-200/80 dark:border-white/[0.06] p-2.5 flex flex-col justify-between gap-2 min-w-0">
                <span className="h-7 w-7 rounded-xl bg-teal-50 dark:bg-teal-500/15 flex items-center justify-center shrink-0">
                  <Utensils className="h-3.5 w-3.5 text-teal-800 dark:text-teal-300" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                    {totals.carbs}g
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                    C · {totals.fat}g F
                  </div>
                </div>
                <div className="h-1 w-full bg-slate-200 dark:bg-white/[0.08] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-teal-700 dark:bg-teal-400 rounded-full transition-all duration-300"
                    style={{ width: totals.carbs > 0 || totals.fat > 0 ? '100%' : '0%' }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Quick-Add Food + Saved Meals Chips */}
          <form
            onSubmit={handleQuickAddFood}
            className="bg-white dark:bg-[#121716] border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-3 shadow-xs"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Quick-Add Food
            </h3>

            <FoodSearchPicker
              savedMeals={savedMeals}
              onApplyMacros={applyFoodToTracker}
              onSaveOnlineMeal={handleSaveOnlineToMeals}
            />

            {savedMeals.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  1-Tap Saved Meals
                </span>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {savedMeals.map((meal) => (
                    <button
                      key={meal.id}
                      type="button"
                      onClick={() => handleQuickLogMeal(meal)}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-[11px] font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-500/25"
                    >
                      <Plus className="h-3 w-3" />
                      {meal.name} · {meal.calories}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <input
              type="text"
              aria-label="Food name"
              value={foodName}
              onChange={(e) => {
                setFoodName(e.target.value);
                if (foodError) setFoodError(null);
              }}
              placeholder="Meal or food name (e.g., Greek Yogurt)"
              className={inputClass}
            />

            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                  kcal *
                </label>
                <input
                  type="number"
                  min={0}
                  aria-label="Food calories"
                  value={foodCals}
                  onChange={(e) => {
                    setFoodCals(e.target.value);
                    if (foodError) setFoodError(null);
                  }}
                  placeholder="350"
                  className={`${inputClass} px-2 text-center`}
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                  Protein (g)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  aria-label="Food protein"
                  value={foodProtein}
                  onChange={(e) => setFoodProtein(e.target.value)}
                  placeholder="25"
                  className={`${inputClass} px-2 text-center`}
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                  Carbs (g)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  aria-label="Food carbs"
                  value={foodCarbs}
                  onChange={(e) => setFoodCarbs(e.target.value)}
                  placeholder="—"
                  className={`${inputClass} px-2 text-center`}
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                  Fat (g)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  aria-label="Food fat"
                  value={foodFat}
                  onChange={(e) => setFoodFat(e.target.value)}
                  placeholder="—"
                  className={`${inputClass} px-2 text-center`}
                />
              </div>
            </div>

            {foodError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{foodError}</p>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#04130D] text-sm font-extrabold min-h-[42px] inline-flex items-center justify-center gap-1.5 kaizen-glow-cta transition-all"
            >
              <Plus className="h-4 w-4" />
              Log Food
            </button>
          </form>

          {/* Daily Food Log List */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Food Log ({dailyEntries.length})
            </h3>
            {dailyEntries.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                No entries logged for {formatDisplayDate(selectedDate).toLowerCase()}.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {dailyEntries.map((entry) => (
                  <li
                    key={entry.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {entry.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {entry.calories} kcal · {entry.protein}g P
                        {entry.carbs !== undefined ? ` · ${entry.carbs}g C` : ''}
                        {entry.fat !== undefined ? ` · ${entry.fat}g F` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete ${entry.name}`}
                      onClick={() => deleteCalorieLog(entry.id)}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <DailyStepsCard
            selectedDate={selectedDate}
            todayKey={todayKey}
            isDark={isDark}
            onToast={showToast}
          />

          {/* Body Weight Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Body Weight
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWeightDate(selectedDate);
                  setShowWeightForm((v) => !v);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-[11px] font-semibold text-emerald-900 dark:text-emerald-300"
              >
                <Plus className="h-3.5 w-3.5" />
                Check-In
              </button>
            </div>

            {latestWeightEntry && (
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Latest
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {formatWeight(latestWeightEntry.weightKg, settings.weightUnit)}
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Change
                  </div>
                  <div className="text-sm font-bold text-emerald-900 dark:text-emerald-300 mt-0.5 tabular-nums">
                    {weightDeltaKg === null
                      ? '—'
                      : `${weightDeltaKg >= 0 ? '+' : ''}${
                          Math.round(
                            (settings.weightUnit === 'lbs'
                              ? kgToLbs(weightDeltaKg)
                              : weightDeltaKg) * 10
                          ) / 10
                        } ${settings.weightUnit}`}
                  </div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    BMI
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {currentBmi > 0 ? currentBmi.toFixed(1) : '—'}
                  </div>
                </div>
              </div>
            )}

            {showWeightForm && (
              <form
                onSubmit={handleSaveWeight}
                className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2"
              >
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                      Weight ({settings.weightUnit}) *
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min={20}
                      aria-label="Check-in weight"
                      value={weightInput}
                      onChange={(e) => setWeightInput(e.target.value)}
                      placeholder={settings.weightUnit === 'lbs' ? '160' : '72.5'}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      aria-label="Check-in date"
                      value={weightDate}
                      onChange={(e) => setWeightDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
                <input
                  type="text"
                  aria-label="Weight note"
                  value={weightNote}
                  onChange={(e) => setWeightNote(e.target.value)}
                  placeholder="Optional note (e.g., morning fasted)"
                  className={inputClass}
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowWeightForm(false)}
                    className="flex-1 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    Save Weight
                  </button>
                </div>
              </form>
            )}

            <WeightTrendChart
              entries={weightEntries}
              unit={settings.weightUnit}
              isDark={isDark}
            />

            {weightEntries.length > 0 && (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 pt-1">
                {weightEntries.slice(0, 5).map((entry) => (
                  <li
                    key={entry.id}
                    className="py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                        {formatWeight(entry.weightKg, settings.weightUnit)}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 ml-2">
                        {entry.date}
                      </span>
                      {entry.note && (
                        <span className="block text-[11px] text-slate-400 dark:text-slate-500">
                          {entry.note}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete weight entry ${entry.date}`}
                      onClick={() => deleteWeightEntry(entry.id)}
                      className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* ==================== CALCULATOR SUB-TAB ==================== */}
      {subTab === 'calculator' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Body Metrics
              </h3>
              <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-0.5">
                {(['cm', 'ft'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => handleSwitchHeightUnit(u)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                      heightUnit === u
                        ? 'bg-emerald-800 dark:bg-emerald-600 text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {u === 'cm' ? 'cm' : 'ft/in'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {heightUnit === 'cm' ? (
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Height (cm)
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={250}
                    value={calcHeightCm}
                    onChange={(e) => setCalcHeightCm(e.target.value)}
                    className={inputClass}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Feet
                    </label>
                    <input
                      type="number"
                      min={3}
                      max={8}
                      value={calcFeet}
                      onChange={(e) => setCalcFeet(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Inches
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={11}
                      value={calcInches}
                      onChange={(e) => setCalcInches(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Weight ({settings.weightUnit})
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={20}
                  value={calcWeight}
                  onChange={(e) => setCalcWeight(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Age
                </label>
                <input
                  type="number"
                  min={13}
                  max={110}
                  value={calcAge}
                  onChange={(e) => setCalcAge(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Sex
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['male', 'female'] as const).map((sex) => (
                    <button
                      key={sex}
                      type="button"
                      onClick={() => setCalcSex(sex)}
                      className={`py-2 rounded-xl text-xs font-semibold border capitalize ${
                        calcSex === sex
                          ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-600'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {sex}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="activity-level"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
              >
                Activity Level
              </label>
              <select
                id="activity-level"
                value={calcActivity}
                onChange={(e) => setCalcActivity(e.target.value as ActivityLevel)}
                className={inputClass}
              >
                {ACTIVITY_LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} — {opt.description}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Goal
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'cut', label: 'Cut (-400)' },
                  { id: 'maintain', label: 'Maintain' },
                  { id: 'bulk', label: 'Bulk (+300)' },
                ] as const).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setCalcGoal(g.id)}
                    className={`py-2 rounded-xl text-xs font-semibold border ${
                      calcGoal === g.id
                        ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-600'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* BMI Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Body Mass Index (BMI)
                </div>
                <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {calcBmi.toFixed(1)}
                </div>
              </div>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-full border ${bmiBadgeClasses(
                  calcBmiCategory
                )}`}
              >
                {calcBmiCategory}
              </span>
            </div>

            <div className="relative pt-2 pb-1">
              <div className="h-2.5 w-full rounded-full overflow-hidden flex">
                <div className="bg-sky-400 w-[15%]" />
                <div className="bg-emerald-700 w-[28%]" />
                <div className="bg-amber-400 w-[22%]" />
                <div className="bg-rose-500 w-[35%]" />
              </div>
              <div
                aria-hidden="true"
                className="absolute top-1 h-4.5 w-1.5 rounded-full bg-slate-900 dark:bg-white border border-white dark:border-slate-900 shadow-sm -translate-x-1/2"
                style={{ left: `${calcBmiPercent}%` }}
              />
              <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500 mt-1.5">
                <span>15</span>
                <span>18.5</span>
                <span>25</span>
                <span>30</span>
                <span>38+</span>
              </div>
            </div>
          </div>

          {/* TDEE & Macros Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Daily Calories & Macros
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">BMR</div>
                <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  {calcTargets.bmr} kcal
                </div>
              </div>
              <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">TDEE</div>
                <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  {calcTargets.tdee} kcal
                </div>
              </div>
            </div>

            <div className="bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 rounded-xl p-3 text-center">
              <div className="text-[11px] font-semibold text-emerald-900 dark:text-emerald-300 uppercase tracking-wider">
                Recommended Daily Target
              </div>
              <div className="text-2xl font-extrabold text-emerald-900 dark:text-emerald-200 tabular-nums mt-0.5">
                {calcTargets.calories} kcal
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Protein
                </div>
                <div className="text-sm font-bold text-emerald-900 dark:text-emerald-300 tabular-nums">
                  {calcTargets.protein}g
                </div>
              </div>
              <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Carbs
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  {calcTargets.carbs}g
                </div>
              </div>
              <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-2.5">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Fat
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  {calcTargets.fat}g
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveTargets}
              className="w-full py-3 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#04130D] text-sm font-extrabold min-h-[46px] inline-flex items-center justify-center gap-1.5 kaizen-glow-cta transition-all"
            >
              <BookmarkPlus className="h-4 w-4" />
              Save as Daily Target
            </button>
          </div>
        </div>
      )}

      {/* ==================== MEALS SUB-TAB ==================== */}
      {subTab === 'meals' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveMealForm}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {editingMealId ? 'Edit Saved Meal' : 'New Saved Meal'}
            </h3>

            <FoodSearchPicker
              savedMeals={savedMeals}
              onApplyMacros={applyFoodToMealForm}
              onSaveOnlineMeal={handleSaveOnlineToMeals}
              placeholder="Search food to auto-fill meal macros..."
            />

            <input
              type="text"
              aria-label="Saved meal name"
              value={mealName}
              onChange={(e) => {
                setMealName(e.target.value);
                if (mealError) setMealError(null);
              }}
              placeholder="e.g., Chicken & Rice"
              className={inputClass}
            />

            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                  kcal *
                </label>
                <input
                  type="number"
                  min={0}
                  aria-label="Saved meal calories"
                  value={mealCals}
                  onChange={(e) => {
                    setMealCals(e.target.value);
                    if (mealError) setMealError(null);
                  }}
                  placeholder="620"
                  className={`${inputClass} px-2 text-center`}
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                  Protein
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  aria-label="Saved meal protein"
                  value={mealProtein}
                  onChange={(e) => setMealProtein(e.target.value)}
                  placeholder="48"
                  className={`${inputClass} px-2 text-center`}
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                  Carbs
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  aria-label="Saved meal carbs"
                  value={mealCarbs}
                  onChange={(e) => setMealCarbs(e.target.value)}
                  placeholder="—"
                  className={`${inputClass} px-2 text-center`}
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                  Fat
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  aria-label="Saved meal fat"
                  value={mealFat}
                  onChange={(e) => setMealFat(e.target.value)}
                  placeholder="—"
                  className={`${inputClass} px-2 text-center`}
                />
              </div>
            </div>

            {mealError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{mealError}</p>
            )}

            <div className="flex gap-2">
              {editingMealId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMealId(null);
                    setMealName('');
                    setMealCals('');
                    setMealProtein('');
                    setMealCarbs('');
                    setMealFat('');
                    setMealError(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="flex-[1.6] py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#04130D] text-sm font-extrabold min-h-[42px] kaizen-glow-cta transition-all"
              >
                {editingMealId ? 'Update Meal' : 'Save Meal'}
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {savedMeals.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No saved meals yet. Create your go-to meals above for 1-tap logging.
              </div>
            ) : (
              savedMeals.map((meal) => (
                <div
                  key={meal.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 space-y-2.5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {meal.name}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {meal.calories} kcal · {meal.protein}g P
                        {meal.carbs !== undefined ? ` · ${meal.carbs}g C` : ''}
                        {meal.fat !== undefined ? ` · ${meal.fat}g F` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleQuickLogMeal(meal, todayKey)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold min-h-[38px]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Log Today
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${meal.name}`}
                      onClick={() => startEditMeal(meal)}
                      className="h-9.5 w-9.5 rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${meal.name}`}
                      onClick={() => deleteSavedMeal(meal.id)}
                      className="h-9.5 w-9.5 rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center justify-center"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
