import type {
  ActivityLevel,
  BiologicalSex,
  NutritionGoal,
  WeightUnit,
} from '../types/workout';

const KG_TO_LBS = 2.2046226218;

export function kgToLbs(kg: number): number {
  return kg * KG_TO_LBS;
}

export function lbsToKg(lbs: number): number {
  return lbs / KG_TO_LBS;
}

export function cmToFtIn(cm: number): { feet: number; inches: number } {
  const totalInches = cm / 2.54;
  let feet = Math.floor(totalInches / 12);
  let inches = Math.round(totalInches - feet * 12);
  if (inches === 12) {
    feet += 1;
    inches = 0;
  }
  return { feet, inches };
}

export function ftInToCm(feet: number, inches: number): number {
  return (feet * 12 + inches) * 2.54;
}

export function formatWeight(weightKg: number, unit: WeightUnit): string {
  const val = unit === 'lbs' ? kgToLbs(weightKg) : weightKg;
  return `${Math.round(val * 10) / 10} ${unit}`;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

export function formatDisplayDate(dateKey: string): string {
  const today = getLocalDateKey();
  if (dateKey === today) return 'Today';
  if (dateKey === shiftDateKey(today, -1)) return 'Yesterday';
  if (dateKey === shiftDateKey(today, 1)) return 'Tomorrow';
  try {
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(dt);
  } catch {
    return dateKey;
  }
}

export interface ActivityOption {
  id: ActivityLevel;
  label: string;
  description: string;
  multiplier: number;
}

export const ACTIVITY_LEVEL_OPTIONS: ActivityOption[] = [
  {
    id: 'sedentary',
    label: 'Sedentary',
    description: 'Desk job, little exercise',
    multiplier: 1.2,
  },
  {
    id: 'light',
    label: 'Light',
    description: '1–3 workouts / week',
    multiplier: 1.375,
  },
  {
    id: 'moderate',
    label: 'Moderate',
    description: '3–5 workouts / week',
    multiplier: 1.55,
  },
  {
    id: 'active',
    label: 'Active',
    description: '6–7 workouts / week',
    multiplier: 1.725,
  },
  {
    id: 'very_active',
    label: 'Very Active',
    description: 'Hard training or physical job',
    multiplier: 1.9,
  },
];

export type BmiCategory = 'Underweight' | 'Normal' | 'Overweight' | 'Obese';

export function calculateBmi(weightKg: number, heightCm: number): number {
  if (weightKg <= 0 || heightCm <= 0) return 0;
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

export function calculateAgeFromBirthDate(
  birthDate: string | undefined,
  referenceDate: Date = new Date()
): number | null {
  if (!birthDate || typeof birthDate !== 'string') return null;
  const match = birthDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dob = new Date(year, month - 1, day);
  if (
    dob.getFullYear() !== year ||
    dob.getMonth() !== month - 1 ||
    dob.getDate() !== day
  ) {
    return null;
  }
  if (dob.getTime() > referenceDate.getTime()) return null;

  let age = referenceDate.getFullYear() - year;
  const mDiff = referenceDate.getMonth() - (month - 1);
  if (mDiff < 0 || (mDiff === 0 && referenceDate.getDate() < day)) {
    age -= 1;
  }
  if (!Number.isFinite(age) || age < 10 || age > 120) return null;
  return age;
}

export function getBmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
}

export function getBmiScalePercent(bmi: number): number {
  const min = 15;
  const max = 38;
  const clamped = Math.max(min, Math.min(max, bmi));
  return ((clamped - min) / (max - min)) * 100;
}

export interface NutritionTargetInput {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: BiologicalSex;
  activityLevel: ActivityLevel;
  goal: NutritionGoal;
}

export interface NutritionTargets {
  bmr: number;
  tdee: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export function calculateNutritionTargets(
  input: NutritionTargetInput
): NutritionTargets {
  const weight = Math.max(20, input.weightKg);
  const height = Math.max(100, input.heightCm);
  const age = Math.max(13, Math.min(110, input.age));

  // Mifflin-St Jeor BMR formula
  const baseBmr = 10 * weight + 6.25 * height - 5 * age;
  const bmr = Math.round(input.sex === 'male' ? baseBmr + 5 : baseBmr - 161);

  const option =
    ACTIVITY_LEVEL_OPTIONS.find((opt) => opt.id === input.activityLevel) ??
    ACTIVITY_LEVEL_OPTIONS[2];
  const tdee = Math.round(bmr * option.multiplier);

  let calories = tdee;
  if (input.goal === 'cut') {
    calories = Math.max(1200, tdee - 400);
  } else if (input.goal === 'bulk') {
    calories = tdee + 300;
  }

  const proteinPerKg = input.goal === 'cut' ? 2.0 : 1.8;
  const protein = Math.round(weight * proteinPerKg);
  const fat = Math.round((calories * 0.25) / 9);
  const remainingCalories = Math.max(0, calories - protein * 4 - fat * 9);
  const carbs = Math.round(remainingCalories / 4);

  return { bmr, tdee, calories, protein, carbs, fat };
}
