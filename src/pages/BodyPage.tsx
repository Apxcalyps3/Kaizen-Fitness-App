import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Bike,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardPlus,
  Droplets,
  ExternalLink,
  Flame,
  Footprints,
  HeartPulse,
  Minus,
  Navigation,
  Plus,
  Scale,
  Trash2,
  User,
} from 'lucide-react';
import { BmiTrendChart } from '../components/BmiTrendChart';
import { CalorieBarChart } from '../components/CalorieBarChart';
import { CyclingCalendar } from '../components/CyclingCalendar';
import { DailyCyclingCard } from '../components/DailyCyclingCard';
import { DailyStepsCard } from '../components/DailyStepsCard';
import { FoodSearchPicker, type AppliedFoodMacros } from '../components/FoodSearchPicker';
import { HealthVitalsSection } from '../components/HealthVitalsSection';
import { MusicBar } from '../components/MusicBar';
import { StepCalendar } from '../components/StepCalendar';
import { WeightTrendChart } from '../components/WeightTrendChart';

const OutdoorTrackerModal = lazy(() =>
  import('../components/OutdoorTrackerModal').then((m) => ({
    default: m.OutdoorTrackerModal,
  }))
);
const SavedRouteDetailModal = lazy(() =>
  import('../components/SavedRouteDetailModal').then((m) => ({
    default: m.SavedRouteDetailModal,
  }))
);
import { getLastNDateKeys } from '../utils/steps';
import {
  combineDateAndTimeToIso,
  formatLoggedTime,
  getCurrentTimeHHMM,
} from '../utils/deviceStatus';
import { buildGoogleMapsRouteUrl, formatPace } from '../utils/routeTracker';
import { useFitnessStore } from '../store/useFitnessStore';
import type {
  ActivityLevel,
  BiologicalSex,
  BloodType,
  NutritionGoal,
  OutdoorRoute,
  SavedMeal,
} from '../types/workout';
import {
  ACTIVITY_LEVEL_OPTIONS,
  calculateAgeFromBirthDate,
  calculateBmi,
  calculateNutritionTargets,
  cmToFtIn,
  formatDisplayDate,
  formatWeight,
  ftInToCm,
  getBmiCategory,
  getLocalDateKey,
  kgToLbs,
  lbsToKg,
  shiftDateKey,
  type BmiCategory,
} from '../utils/nutrition';

function bmiBadgeClasses(category: BmiCategory): string {
  switch (category) {
    case 'Normal':
      return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-300';
    case 'Underweight':
      return 'bg-sky-50 dark:bg-sky-500/15 border-sky-300 dark:border-sky-500/35 text-sky-900 dark:text-sky-300';
    case 'Overweight':
      return 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/35 text-amber-900 dark:text-amber-300';
    default:
      return 'bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/35 text-rose-900 dark:text-rose-300';
  }
}
import { writeNutritionEntry, writeWeightEntry } from '../utils/healthConnect';

const BLOOD_TYPES: BloodType[] = [
  'unknown',
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
];

type BodySubTab = 'steps' | 'health' | 'nutrition';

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
    stepEntries,
    waterLogs,
    outdoorRoutes,
    updateBodyProfile,
    addWeightEntry,
    deleteWeightEntry,
    addSavedMeal,
    toggleFavoriteMeal,
    deleteSavedMeal,
    addCalorieLog,
    deleteCalorieLog,
    addWaterIntake,
    setStepsForDate,
    deleteOutdoorRoute,
  } = useFitnessStore();

  const isDark = settings.theme === 'dark';
  const todayKey = useMemo(() => getLocalDateKey(), []);
  const [subTab, setSubTab] = useState<BodySubTab>('nutrition');
  const [stepsView, setStepsView] = useState<'steps' | 'cycling'>('steps');
  const [selectedRoute, setSelectedRoute] = useState<OutdoorRoute | null>(null);
  const [showMacroEditor, setShowMacroEditor] = useState(false);
  const [showMoreBiometrics, setShowMoreBiometrics] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(initialDate ?? todayKey);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const carbsTarget =
    bodyProfile.dailyCarbsTarget && bodyProfile.dailyCarbsTarget > 0
      ? bodyProfile.dailyCarbsTarget
      : Math.max(100, Math.round((bodyProfile.dailyCalorieTarget * 0.45) / 4));
  const fatTarget =
    bodyProfile.dailyFatTarget && bodyProfile.dailyFatTarget > 0
      ? bodyProfile.dailyFatTarget
      : Math.max(40, Math.round((bodyProfile.dailyCalorieTarget * 0.25) / 9));
  const waterTargetMl = bodyProfile.dailyWaterTargetMl ?? 2500;
  const waterTodayMl =
    waterLogs.find((w) => w.date === selectedDate)?.amountMl ?? 0;
  const waterPct = Math.min(100, Math.round((waterTodayMl / Math.max(250, waterTargetMl)) * 100));

  useEffect(() => {
    if (initialDate) {
      setSelectedDate(initialDate);
      setSubTab('nutrition');
    }
  }, [initialDate]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  // --- Log Food Form ---
  const [foodName, setFoodName] = useState('');
  const [foodCals, setFoodCals] = useState('');
  const [foodProtein, setFoodProtein] = useState('');
  const [foodCarbs, setFoodCarbs] = useState('');
  const [foodFat, setFoodFat] = useState('');
  const [foodTime, setFoodTime] = useState<string>(() => getCurrentTimeHHMM());
  const [foodError, setFoodError] = useState<string | null>(null);

  // --- Tracker: Weight Check-in ---
  const [showWeightForm, setShowWeightForm] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [weightDate, setWeightDate] = useState(todayKey);
  const [weightTime, setWeightTime] = useState<string>(() => getCurrentTimeHHMM());
  const [weightNote, setWeightNote] = useState('');
  const [heightUnit, setHeightUnit] = useState<'cm' | 'ft'>('cm');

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

  // 14-day calorie history for CalorieBarChart
  const recentCalorieDays = useMemo(() => {
    const caloriesByDate = new Map<string, number>();
    for (const entry of calorieLogs) {
      caloriesByDate.set(
        entry.date,
        (caloriesByDate.get(entry.date) ?? 0) + entry.calories
      );
    }
    return getLastNDateKeys(14, todayKey).map((date) => ({
      date,
      calories: Math.round(caloriesByDate.get(date) ?? 0),
    }));
  }, [calorieLogs, todayKey]);

  const avgLoggedCalories = useMemo(() => {
    const logged = recentCalorieDays.filter((d) => d.calories > 0);
    if (logged.length === 0) return 0;
    return Math.round(logged.reduce((s, d) => s + d.calories, 0) / logged.length);
  }, [recentCalorieDays]);

  // Derived latest weight & BMI
  const latestWeightEntry = weightEntries[0];
  const prevWeightEntry = weightEntries[1];
  const latestWeightKg = latestWeightEntry?.weightKg ?? 0;
  const derivedAge = bodyProfile.birthDate
    ? calculateAgeFromBirthDate(bodyProfile.birthDate)
    : null;
  const effectiveAge = derivedAge ?? bodyProfile.age;
  const currentBmi = latestWeightEntry
    ? calculateBmi(latestWeightEntry.weightKg, bodyProfile.heightCm)
    : 0;
  const currentBmiCategory = currentBmi > 0 ? getBmiCategory(currentBmi) : null;
  const liveTargets =
    latestWeightKg > 0 && bodyProfile.heightCm > 0
      ? calculateNutritionTargets({
          weightKg: latestWeightKg,
          heightCm: bodyProfile.heightCm,
          age: effectiveAge,
          sex: bodyProfile.sex,
          activityLevel: bodyProfile.activityLevel,
          goal: bodyProfile.goal,
        })
      : null;
  const heightFtIn = cmToFtIn(bodyProfile.heightCm || 170);
  const weightDeltaKg =
    latestWeightEntry && prevWeightEntry
      ? latestWeightEntry.weightKg - prevWeightEntry.weightKg
      : null;

  const resetFoodForm = () => {
    setFoodName('');
    setFoodCals('');
    setFoodProtein('');
    setFoodCarbs('');
    setFoodFat('');
    setFoodTime(getCurrentTimeHHMM());
    setFoodError(null);
  };

  const applyFoodToTracker = (macros: AppliedFoodMacros) => {
    setFoodName(macros.name);
    setFoodCals(String(macros.calories));
    setFoodProtein(String(macros.protein));
    setFoodCarbs(macros.carbs !== undefined ? String(macros.carbs) : '');
    setFoodFat(macros.fat !== undefined ? String(macros.fat) : '');
    if (foodError) setFoodError(null);
  };

  const handleSaveOnlineToMeals = (meal: Omit<SavedMeal, 'id'>) => {
    addSavedMeal(meal);
    showToast(
      meal.isFavorite
        ? `Pinned "${meal.name}" to top of catalog`
        : `Saved "${meal.name}" to catalog`
    );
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
      loggedAt: combineDateAndTimeToIso(selectedDate, foodTime),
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
    const loggedLabel = foodName.trim();
    resetFoodForm();
    showToast(`Logged ${loggedLabel}`);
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
      loggedAt: combineDateAndTimeToIso(targetDate, weightTime),
      note: weightNote,
    });
    if (settings.healthConnectAutoSync && settings.syncWeight) {
      void writeWeightEntry({ date: targetDate, weightKg });
    }
    setWeightInput('');
    setWeightTime(getCurrentTimeHHMM());
    setWeightNote('');
    setShowWeightForm(false);
    showToast('Weight check-in saved.');
  };

  const inputClass =
    'w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950';

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Health & Nutrition
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Steps calendar, outdoor GPS routes, food catalog & meals
        </p>
      </div>

      {/* 3-Way Sub-tab switcher: Steps | Health | Nutrition */}
      <div
        role="tablist"
        aria-label="Steps, Health and Nutrition sections"
        className="grid grid-cols-3 bg-slate-200/70 dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-full p-1 gap-1"
      >
        {([
          { id: 'steps', label: 'Steps', icon: Footprints },
          { id: 'health', label: 'Health', icon: HeartPulse },
          { id: 'nutrition', label: 'Nutrition', icon: Flame },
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
                  ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink shadow-xs'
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

      {/* ==================== NUTRITION SUB-TAB ==================== */}
      {subTab === 'nutrition' && (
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

          {/* Daily Summary — Consumed · Calorie Ring · Remaining (Fitness Tracker App inspired, 100% greenscale) */}
          <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Daily Nutrition
                </h3>
              </div>
              <span
                className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                  remainingCalories >= 0
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-400/35 text-emerald-900 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-300'
                }`}
              >
                Target {bodyProfile.dailyCalorieTarget.toLocaleString()} kcal
              </span>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              {/* Consumed */}
              <div className="text-center min-w-0">
                <div className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums leading-tight truncate">
                  {totals.calories.toLocaleString()}
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  Consumed
                </div>
              </div>

              {/* Circular Calorie Progress Ring */}
              <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle
                    cx="48"
                    cy="48"
                    r="38"
                    fill="none"
                    stroke={isDark ? 'rgba(255,255,255,0.08)' : '#e4f4ca'}
                    strokeWidth="9"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r="38"
                    fill="none"
                    stroke={
                      remainingCalories < 0
                        ? isDark
                          ? '#4ca364'
                          : '#206d36'
                        : isDark
                          ? '#7da056'
                          : '#4d7c0f'
                    }
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 38}
                    strokeDashoffset={2 * Math.PI * 38 * (1 - Math.min(1, caloriePct / 100))}
                    className="transition-all duration-300"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
                  <span className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {Math.round(caloriePct)}%
                  </span>
                  <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    kcal
                  </span>
                </div>
              </div>

              {/* Remaining */}
              <div className="text-center min-w-0">
                <div
                  className={`text-xl font-extrabold tabular-nums leading-tight truncate ${
                    remainingCalories >= 0
                      ? 'text-emerald-800 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {Math.abs(remainingCalories).toLocaleString()}
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  {remainingCalories >= 0 ? 'Remaining' : 'Over target'}
                </div>
              </div>
            </div>

            {/* 3 Macro Progress Bars */}
            <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-200/80 dark:border-white/[0.06]">
              {/* Protein */}
              <div className="space-y-1 min-w-0">
                <div className="flex items-baseline justify-between gap-1 text-[10px]">
                  <span className="font-bold text-slate-700 dark:text-slate-200">Protein</span>
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums truncate">
                    {totals.protein}/{bodyProfile.dailyProteinTarget}g
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-700 dark:bg-emerald-400 transition-all duration-300"
                    style={{ width: `${proteinPct}%` }}
                  />
                </div>
              </div>

              {/* Carbs */}
              <div className="space-y-1 min-w-0">
                <div className="flex items-baseline justify-between gap-1 text-[10px]">
                  <span className="font-bold text-slate-700 dark:text-slate-200">Carbs</span>
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums truncate">
                    {totals.carbs}/{carbsTarget}g
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-600 dark:bg-amber-400 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (totals.carbs / Math.max(1, carbsTarget)) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              {/* Fat */}
              <div className="space-y-1 min-w-0">
                <div className="flex items-baseline justify-between gap-1 text-[10px]">
                  <span className="font-bold text-slate-700 dark:text-slate-200">Fat</span>
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums truncate">
                    {totals.fat}/{fatTarget}g
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-teal-700 dark:bg-teal-400 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (totals.fat / Math.max(1, fatTarget)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Macro Split Presets & Editable Targets */}
            <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.06] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 flex-wrap">
                  {([
                    { label: 'Balanced', p: 0.3, c: 0.45, f: 0.25 },
                    { label: 'High Protein', p: 0.4, c: 0.35, f: 0.25 },
                    { label: 'Low Carb', p: 0.4, c: 0.2, f: 0.4 },
                  ] as const).map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        const cals = bodyProfile.dailyCalorieTarget;
                        updateBodyProfile({
                          dailyProteinTarget: Math.round((cals * preset.p) / 4),
                          dailyCarbsTarget: Math.round((cals * preset.c) / 4),
                          dailyFatTarget: Math.round((cals * preset.f) / 9),
                        });
                        showToast(`Applied ${preset.label} macro targets`);
                      }}
                      className="px-2 py-1 rounded-full bg-slate-100 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.08] text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:border-emerald-500/50"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowMacroEditor((v) => !v)}
                  className="text-[10px] font-bold text-emerald-800 dark:text-emerald-400 shrink-0"
                >
                  {showMacroEditor ? 'Done' : 'Edit'}
                </button>
              </div>
              {showMacroEditor && (
                <div className="grid grid-cols-3 gap-1.5">
                  <label className="text-[10px] text-slate-500 dark:text-slate-400 space-y-0.5">
                    <span>Protein (g)</span>
                    <input
                      type="number"
                      min={20}
                      max={400}
                      value={bodyProfile.dailyProteinTarget}
                      onChange={(e) =>
                        updateBodyProfile({
                          dailyProteinTarget: Math.max(20, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full h-8 rounded-lg bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-slate-800 px-2 text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </label>
                  <label className="text-[10px] text-slate-500 dark:text-slate-400 space-y-0.5">
                    <span>Carbs (g)</span>
                    <input
                      type="number"
                      min={20}
                      max={600}
                      value={carbsTarget}
                      onChange={(e) =>
                        updateBodyProfile({
                          dailyCarbsTarget: Math.max(20, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full h-8 rounded-lg bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-slate-800 px-2 text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </label>
                  <label className="text-[10px] text-slate-500 dark:text-slate-400 space-y-0.5">
                    <span>Fat (g)</span>
                    <input
                      type="number"
                      min={15}
                      max={250}
                      value={fatTarget}
                      onChange={(e) =>
                        updateBodyProfile({
                          dailyFatTarget: Math.max(15, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full h-8 rounded-lg bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-slate-800 px-2 text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Daily Hydration Card */}
          <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Droplets className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Daily Hydration
                </h3>
              </div>
              <span className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300 tabular-nums">
                {waterTodayMl.toLocaleString()} / {waterTargetMl.toLocaleString()} ml ({waterPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-700 dark:bg-emerald-400 transition-all duration-300"
                style={{ width: `${waterPct}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => addWaterIntake(selectedDate, -250)}
                className="inline-flex items-center justify-center gap-1 py-2 rounded-full border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-kaizen-inset text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <Minus className="h-3.5 w-3.5" />
                250 ml
              </button>
              <button
                type="button"
                onClick={() => addWaterIntake(selectedDate, 250)}
                className="inline-flex items-center justify-center gap-1 py-2 rounded-full bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-xs font-extrabold"
              >
                <Plus className="h-3.5 w-3.5" />
                250 ml
              </button>
              <button
                type="button"
                onClick={() => addWaterIntake(selectedDate, 500)}
                className="inline-flex items-center justify-center gap-1 py-2 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-xs font-bold text-emerald-900 dark:text-emerald-200"
              >
                <Plus className="h-3.5 w-3.5" />
                500 ml
              </button>
            </div>
          </div>

          {/* 14-Day Calorie Intake Graph */}
          <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Calorie Trend
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {avgLoggedCalories > 0
                    ? `14-day avg: ${avgLoggedCalories.toLocaleString()} kcal`
                    : 'Last 14 days · Tap a day to view'}
                </p>
              </div>
              <span className="shrink-0 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 tabular-nums">
                Target {bodyProfile.dailyCalorieTarget.toLocaleString()} kcal
              </span>
            </div>

            <CalorieBarChart
              days={recentCalorieDays}
              target={bodyProfile.dailyCalorieTarget}
              isDark={isDark}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
            />

            <div className="flex items-center justify-center gap-4 text-[10px] font-medium text-slate-500 dark:text-slate-400 pt-0.5">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-emerald-800 dark:bg-emerald-500" />
                Within target
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-amber-700 dark:bg-amber-400" />
                Over target
              </span>
            </div>
          </div>

          {/* Log Food Form */}
          <form
            onSubmit={handleQuickAddFood}
            className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-3 shadow-xs"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Log Food
            </h3>

            <FoodSearchPicker
              savedMeals={savedMeals}
              onApplyMacros={applyFoodToTracker}
              onSaveOnlineMeal={handleSaveOnlineToMeals}
              onToggleFavoriteMeal={toggleFavoriteMeal}
              onDeleteMeal={deleteSavedMeal}
            />

            <input
              type="text"
              aria-label="Food name"
              value={foodName}
              onChange={(e) => {
                setFoodName(e.target.value);
                if (foodError) setFoodError(null);
              }}
              placeholder="Meal or food name (e.g., Chicken Adobo)"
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

            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="food-time-input"
                className="text-[11px] font-medium text-slate-600 dark:text-slate-300 shrink-0"
              >
                Meal Time
              </label>
              <input
                id="food-time-input"
                type="time"
                aria-label="Meal time"
                value={foodTime}
                onChange={(e) => setFoodTime(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-white tabular-nums focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-sm font-extrabold min-h-[42px] inline-flex items-center justify-center gap-1.5 kaizen-glow-cta transition-all"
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
                        {formatLoggedTime(entry.loggedAt, settings.timeFormat) && (
                          <span className="ml-1.5 text-slate-400 dark:text-slate-500 tabular-nums">
                            · {formatLoggedTime(entry.loggedAt, settings.timeFormat)}
                          </span>
                        )}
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

          {/* Saved Outdoor Routes & Steps live under Health tab */}
        </div>
      )}

      {/* ==================== STEPS & CYCLING SUB-TAB ==================== */}
      {subTab === 'steps' && (
        <div className="space-y-4">
          {/* Inner Steps | Cycling pill toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-slate-100 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07]">
            <button
              type="button"
              aria-pressed={stepsView === 'steps'}
              onClick={() => setStepsView('steps')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-full text-xs font-bold transition-all min-h-[36px] ${
                stepsView === 'steps'
                  ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Footprints className="h-3.5 w-3.5" />
              Steps
            </button>
            <button
              type="button"
              aria-pressed={stepsView === 'cycling'}
              onClick={() => setStepsView('cycling')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-full text-xs font-bold transition-all min-h-[36px] ${
                stepsView === 'cycling'
                  ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Bike className="h-3.5 w-3.5" />
              Cycling
            </button>
          </div>

          <MusicBar compact onStatus={showToast} />

          {stepsView === 'steps' ? (
            <>
              <DailyStepsCard
                selectedDate={selectedDate}
                todayKey={todayKey}
                isDark={isDark}
                onToast={showToast}
              />

              <StepCalendar
                stepEntries={stepEntries}
                dailyTarget={bodyProfile.dailyStepTarget}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                onSetStepsForDate={(dateKey, steps) => {
                  setStepsForDate(dateKey, steps, 'manual');
                  showToast(`Updated ${dateKey}: ${steps.toLocaleString()} steps`);
                }}
              />
            </>
          ) : (
            <>
              <DailyCyclingCard selectedDate={selectedDate} />
              <CyclingCalendar
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
              />
            </>
          )}

          {/* Live Visual Map Tracker */}
          <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl p-4 flex items-center justify-between gap-3 shadow-xs">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Outdoor GPS Tracker
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live GPS map for runs, walks, hikes &amp; cycling + Strava GPX export
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTrackerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold shrink-0 min-h-[42px]"
            >
              <Navigation className="h-3.5 w-3.5" />
              Track
            </button>
          </div>

          {outdoorRoutes.length > 0 && (
            <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl p-4 space-y-2.5 shadow-xs">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Saved Outdoor Routes ({outdoorRoutes.length})
              </div>
              <div className="space-y-2">
                {outdoorRoutes.slice(0, 8).map((route) => {
                  const mapsUrl = buildGoogleMapsRouteUrl(route.points, route.activityType);
                  const isCycle = route.activityType === 'cycle';
                  return (
                    <div
                      key={route.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedRoute(route)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {route.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {route.distanceKm.toFixed(2)} km ·{' '}
                          {isCycle
                            ? `${(route.avgSpeedKmh ?? 0).toFixed(1)} km/h`
                            : formatPace(route.avgPaceMinPerKm)}{' '}
                          · {route.caloriesBurned} kcal
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        {mapsUrl && (
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${route.name} in Google Maps`}
                            className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-emerald-700 dark:text-emerald-400"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          aria-label={`Delete ${route.name}`}
                          onClick={() => deleteOutdoorRoute(route.id)}
                          className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== HEALTH SUB-TAB ==================== */}
      {subTab === 'health' && (
        <div className="space-y-4">
          {/* Profile & Biometrics (moved from Settings) */}
          <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-3xl p-4 space-y-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center shrink-0">
                  <User className="h-4.5 w-4.5 text-emerald-800 dark:text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    Profile & Biometrics
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Powers BMI, calorie targets & historical logs
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-0.5 shrink-0">
                {(['cm', 'ft'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setHeightUnit(u)}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold ${
                      heightUnit === u
                        ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {u === 'cm' ? 'cm' : 'ft/in'}
                  </button>
                ))}
              </div>
            </div>

            {/* Auto-Calculated BMI Banner */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Auto-Calculated BMI
                </div>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {currentBmi > 0 ? currentBmi.toFixed(1) : '—'}
                  </span>
                  {liveTargets && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      BMR {liveTargets.bmr} · TDEE {liveTargets.tdee}
                    </span>
                  )}
                </div>
              </div>
              {currentBmiCategory ? (
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-full border shrink-0 ${bmiBadgeClasses(
                    currentBmiCategory
                  )}`}
                >
                  {currentBmiCategory}
                </span>
              ) : (
                <span className="text-[10px] text-slate-400 text-right max-w-[110px]">
                  Log weight below to compute BMI
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="health-birthdate"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
                >
                  Birthdate
                </label>
                <input
                  id="health-birthdate"
                  type="date"
                  value={bodyProfile.birthDate ?? ''}
                  onChange={(e) => {
                    updateBodyProfile({ birthDate: e.target.value || undefined });
                  }}
                  className={inputClass}
                />
              </div>
              <div>
                <label
                  htmlFor="health-age"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
                >
                  Age {derivedAge !== null ? '(Auto)' : ''}
                </label>
                <input
                  id="health-age"
                  type="number"
                  min={13}
                  max={110}
                  disabled={derivedAge !== null}
                  value={effectiveAge}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    if (!Number.isNaN(v)) {
                      updateBodyProfile({ age: Math.max(13, Math.min(110, v)) });
                    }
                  }}
                  className={`${inputClass} tabular-nums disabled:opacity-75`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {heightUnit === 'cm' ? (
                <div>
                  <label
                    htmlFor="health-height-cm"
                    className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Height (cm)
                  </label>
                  <input
                    id="health-height-cm"
                    type="number"
                    min={100}
                    max={250}
                    value={Math.round(bodyProfile.heightCm)}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v) && v >= 100 && v <= 250) {
                        updateBodyProfile({ heightCm: v });
                      }
                    }}
                    className={`${inputClass} tabular-nums`}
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
                      value={heightFtIn.feet}
                      onChange={(e) => {
                        const ft = parseInt(e.target.value, 10);
                        if (!Number.isNaN(ft)) {
                          updateBodyProfile({ heightCm: Math.round(ftInToCm(ft, heightFtIn.inches)) });
                        }
                      }}
                      className={`${inputClass} px-2 tabular-nums`}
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
                      value={heightFtIn.inches}
                      onChange={(e) => {
                        const inc = parseInt(e.target.value, 10);
                        if (!Number.isNaN(inc)) {
                          updateBodyProfile({
                            heightCm: Math.round(ftInToCm(heightFtIn.feet, Math.max(0, Math.min(11, inc)))),
                          });
                        }
                      }}
                      className={`${inputClass} px-2 tabular-nums`}
                    />
                  </div>
                </div>
              )}

              <div>
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Gender
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['male', 'female'] as BiologicalSex[]).map((sex) => (
                    <button
                      key={sex}
                      type="button"
                      onClick={() => updateBodyProfile({ sex, gender: sex })}
                      className={`py-2 rounded-xl text-xs font-semibold border capitalize ${
                        bodyProfile.sex === sex
                          ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink border-emerald-800 dark:border-emerald-400'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {sex}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="health-activity-level"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
                >
                  Activity Level
                </label>
                <div className="relative">
                  <select
                    id="health-activity-level"
                    value={bodyProfile.activityLevel}
                    onChange={(e) =>
                      updateBodyProfile({ activityLevel: e.target.value as ActivityLevel })
                    }
                    className={`${inputClass} appearance-none pr-8`}
                  >
                    {ACTIVITY_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none h-4 w-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="health-fitness-goal"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
                >
                  Fitness Goal
                </label>
                <div className="relative">
                  <select
                    id="health-fitness-goal"
                    value={bodyProfile.goal}
                    onChange={(e) =>
                      updateBodyProfile({
                        goal: e.target.value as NutritionGoal,
                        fitnessGoal: e.target.value as NutritionGoal,
                      })
                    }
                    className={`${inputClass} appearance-none pr-8`}
                  >
                    <option value="cut">Cut (-400 kcal)</option>
                    <option value="maintain">Maintain</option>
                    <option value="bulk">Bulk (+300 kcal)</option>
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none h-4 w-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <Droplets className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <label
                    htmlFor="health-blood-type"
                    className="block text-xs font-bold text-slate-900 dark:text-white leading-tight"
                  >
                    Blood Type
                  </label>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                    Stored offline on your device
                  </span>
                </div>
              </div>
              <div className="relative shrink-0 w-28">
                <select
                  id="health-blood-type"
                  aria-label="Blood type"
                  value={bodyProfile.bloodType ?? 'unknown'}
                  onChange={(e) =>
                    updateBodyProfile({ bloodType: e.target.value as BloodType })
                  }
                  className="w-full min-h-[36px] appearance-none rounded-xl bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-slate-800 pl-3 pr-8 py-2 leading-normal text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
                >
                  {BLOOD_TYPES.map((bt) => (
                    <option key={bt} value={bt}>
                      {bt === 'unknown' ? 'Unknown' : bt}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none h-3.5 w-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!latestWeightEntry) {
                  setShowWeightForm(true);
                  return;
                }
                addWeightEntry({
                  date: todayKey,
                  weightKg: latestWeightEntry.weightKg,
                  heightCm: bodyProfile.heightCm,
                  age: effectiveAge,
                  note: 'Biometrics snapshot',
                });
                showToast('Biometrics snapshot logged.');
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-xs font-bold text-emerald-900 dark:text-emerald-300"
            >
              <ClipboardPlus className="h-3.5 w-3.5" />
              Log Today&apos;s Snapshot (Weight · Height · BMI · Age)
            </button>

            <div className="pt-2 border-t border-slate-200/80 dark:border-white/[0.06] space-y-3">
              <button
                type="button"
                aria-expanded={showMoreBiometrics}
                onClick={() => setShowMoreBiometrics((v) => !v)}
                className="w-full flex items-center justify-between gap-2 py-1 text-left"
              >
                <div className="min-w-0">
                  <span className="block text-xs font-bold text-emerald-800 dark:text-emerald-400">
                    {showMoreBiometrics ? 'Show Less' : 'View More'}
                  </span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    Blood Pressure · Heart Rate · Sleep · Vitals
                  </span>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0 transition-transform ${
                    showMoreBiometrics ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showMoreBiometrics && <HealthVitalsSection />}
            </div>
          </div>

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
                <div>
                  <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                    Time
                  </label>
                  <input
                    type="time"
                    aria-label="Check-in time"
                    value={weightTime}
                    onChange={(e) => setWeightTime(e.target.value)}
                    className={`${inputClass} tabular-nums`}
                  />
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

            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Weight Trend ({settings.weightUnit})
                  </span>
                </div>
                <WeightTrendChart
                  entries={weightEntries}
                  unit={settings.weightUnit}
                  isDark={isDark}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    BMI Trend
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 tabular-nums">
                    Normal 18.5–24.9
                  </span>
                </div>
                <BmiTrendChart
                  entries={weightEntries}
                  fallbackHeightCm={bodyProfile.heightCm}
                  isDark={isDark}
                />
              </div>
            </div>

            {weightEntries.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Historical Biometrics Log ({weightEntries.length})
                </div>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {weightEntries.map((entry) => {
                    const entryHeightCm = entry.heightCm ?? bodyProfile.heightCm;
                    const entryBmi =
                      entry.bmi ??
                      (entryHeightCm > 0
                        ? calculateBmi(entry.weightKg, entryHeightCm)
                        : 0);
                    const entryBmiCat = entryBmi > 0 ? getBmiCategory(entryBmi) : null;
                    const heightDisplay =
                      entry.heightCm && entry.heightCm > 0
                        ? heightUnit === 'ft'
                          ? (() => {
                              const { feet, inches } = cmToFtIn(entry.heightCm!);
                              return `${feet}'${inches}"`;
                            })()
                          : `${Math.round(entry.heightCm)} cm`
                        : '—';

                    return (
                      <li
                        key={entry.id}
                        className="py-2.5 flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                              {entry.date}
                            </span>
                            {formatLoggedTime(entry.loggedAt, settings.timeFormat) && (
                              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                                {formatLoggedTime(entry.loggedAt, settings.timeFormat)}
                              </span>
                            )}
                            {entryBmiCat && (
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${bmiBadgeClasses(
                                  entryBmiCat
                                )}`}
                              >
                                BMI {entryBmi.toFixed(1)} · {entryBmiCat}
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                            <span>Wt: <strong>{formatWeight(entry.weightKg, settings.weightUnit)}</strong></span>
                            <span>Ht: <strong>{heightDisplay}</strong></span>
                            <span>Age: <strong>{entry.age ?? '—'}</strong></span>
                          </div>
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
                          className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {trackerOpen && (
          <OutdoorTrackerModal
            isOpen={trackerOpen}
            initialActivity={stepsView === 'cycling' ? 'cycle' : 'run'}
            onClose={() => setTrackerOpen(false)}
          />
        )}
      </Suspense>
      <Suspense fallback={null}>
        {selectedRoute && (
          <SavedRouteDetailModal
            route={selectedRoute}
            isDark={isDark}
            onClose={() => setSelectedRoute(null)}
            onDelete={(id) => {
              deleteOutdoorRoute(id);
              showToast('Deleted route');
            }}
          />
        )}
      </Suspense>
    </div>
  );
};
