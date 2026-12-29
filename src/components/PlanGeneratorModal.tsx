import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { RefreshCw, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import {
  DAYS_OF_WEEK,
  DIFFICULTIES,
  type Difficulty,
  type Equipment,
  type NutritionGoal,
  type TrainingFocus,
} from '../types/workout';
import { calculateBmi } from '../utils/nutrition';
import {
  RESEARCH_BLUEPRINTS,
  generateSmartPlans,
  getDefaultScheduledDays,
  shouldSuggestLowImpact,
  type GeneratorCategory,
  type GeneratorDuration,
  type GeneratorOutputMode,
} from '../utils/planGenerator';
import { VOLUME_TARGETS_BY_LEVEL } from '../utils/workoutProgramming';

const MULTI_EQUIPMENT_OPTIONS: { id: Equipment; label: string }[] = [
  { id: 'Bodyweight', label: 'Bodyweight' },
  { id: 'Dumbbell', label: 'Dumbbells' },
  { id: 'Barbell', label: 'Barbell' },
  { id: 'Kettlebell', label: 'Kettlebell' },
  { id: 'Bench / Box', label: 'Bench / Box' },
  { id: 'Pull-Up Bar', label: 'Pull-Up Bar' },
  { id: 'Parallel Bars', label: 'Parallettes' },
  { id: 'Resistance Band', label: 'Bands' },
  { id: 'Rings / Straps', label: 'Rings' },
  { id: 'Cable', label: 'Cable' },
  { id: 'Machine', label: 'Machine' },
  { id: 'Grip / Weighted', label: 'Weight Straps' },
];

const CATEGORY_OPTIONS: { id: GeneratorCategory; label: string }[] = [
  { id: 'strength', label: 'Strength' },
  { id: 'hiit_tabata', label: 'HIIT / Tabata' },
  { id: 'yoga_flexibility', label: 'Yoga / Flex' },
  { id: 'active_mobility', label: 'Active Mobility' },
];

interface PlanGeneratorModalProps {
  isOpen: boolean;
  defaultOutputMode?: GeneratorOutputMode;
  onClose: () => void;
  onSavedWeeklySplit: (count: number) => void;
  onSavedRoutine?: (routineName: string, planCount: number) => void;
  onSavedProgram: (programId: string) => void;
}

const GOAL_OPTIONS: { id: NutritionGoal; label: string }[] = [
  { id: 'cut', label: 'Cut' },
  { id: 'maintain', label: 'Maintain' },
  { id: 'bulk', label: 'Bulk' },
];

export const PlanGeneratorModal: React.FC<PlanGeneratorModalProps> = ({
  isOpen,
  defaultOutputMode = 'weekly_split',
  onClose,
  onSavedWeeklySplit,
  onSavedRoutine,
  onSavedProgram,
}) => {
  const {
    exercises,
    bodyProfile,
    weightEntries,
    settings,
    getExerciseById,
    saveGeneratedPlans,
    createRoutine,
    saveCustomProgram,
  } = useFitnessStore();

  const latestBmi = useMemo(() => {
    const latestKg = weightEntries[0]?.weightKg ?? 0;
    return calculateBmi(latestKg, bodyProfile.heightCm);
  }, [weightEntries, bodyProfile.heightCm]);

  const [outputMode, setOutputMode] =
    useState<GeneratorOutputMode>(defaultOutputMode);
  const [daysPerWeek, setDaysPerWeek] = useState<number>(4);
  const [scheduledDays, setScheduledDays] = useState<string[]>(() =>
    getDefaultScheduledDays(4)
  );
  const [durationMinutes, setDurationMinutes] = useState<GeneratorDuration>(45);
  const [goal, setGoal] = useState<NutritionGoal>(bodyProfile.goal);
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment[]>(
    () =>
      settings.availableEquipment.length > 0
        ? [...settings.availableEquipment]
        : ['Bodyweight', 'Dumbbell']
  );
  const [category, setCategory] = useState<GeneratorCategory>('strength');
  const [trainingFocus, setTrainingFocus] = useState<TrainingFocus>('balanced');
  const [difficulty, setDifficulty] = useState<Difficulty>('Intermediate');
  const [lowImpact, setLowImpact] = useState<boolean>(() =>
    shouldSuggestLowImpact(latestBmi, 'Intermediate')
  );
  const [seed, setSeed] = useState<number>(1);
  const [customName, setCustomName] = useState<string>('');
  const [saveAs, setSaveAs] = useState<'plans_only' | 'routine'>('plans_only');
  const [routineNameInput, setRoutineNameInput] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    setOutputMode(defaultOutputMode);
    setGoal(bodyProfile.goal);
    setLowImpact(shouldSuggestLowImpact(latestBmi, difficulty));
    // Only reset defaults when opening the modal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, defaultOutputMode, bodyProfile.goal]);

  const handleChangeDays = (nextDays: number) => {
    setDaysPerWeek(nextDays);
    setScheduledDays(getDefaultScheduledDays(nextDays));
  };

  const handleToggleWeekday = (day: string) => {
    setScheduledDays((curr) => {
      if (curr.includes(day)) {
        if (curr.length <= 1) return curr;
        return curr.filter((d) => d !== day);
      }
      if (curr.length >= daysPerWeek) {
        return [...curr.slice(1), day];
      }
      return DAYS_OF_WEEK.filter((d) => curr.includes(d) || d === day);
    });
  };

  const handleDifficultyChange = (nextDiff: Difficulty) => {
    setDifficulty(nextDiff);
    if (shouldSuggestLowImpact(latestBmi, nextDiff)) {
      setLowImpact(true);
    }
  };

  const preview = useMemo(
    () =>
      generateSmartPlans(
        {
          daysPerWeek,
          scheduledDays,
          durationMinutes,
          goal,
          availableEquipment: selectedEquipment,
          category,
          trainingFocus,
          difficulty,
          lowImpact,
          outputMode,
          seed,
          customName,
        },
        exercises
      ),
    [
      daysPerWeek,
      scheduledDays,
      durationMinutes,
      goal,
      selectedEquipment,
      category,
      trainingFocus,
      difficulty,
      lowImpact,
      outputMode,
      seed,
      customName,
      exercises,
    ]
  );

  if (!isOpen) return null;

  const suggestReason =
    latestBmi >= 30
      ? `Recommended for BMI ${latestBmi.toFixed(1)}`
      : difficulty === 'Beginner'
        ? 'Recommended for Beginners'
        : null;

  const handleSave = () => {
    if (outputMode === 'weekly_split') {
      const created = saveGeneratedPlans(preview.plans);
      if (saveAs === 'routine') {
        const finalName = routineNameInput.trim() || preview.splitLabel;
        createRoutine({
          name: finalName,
          description: `${created.length}-day ${goal} split`,
          planIds: created.map((p) => p.id),
        });
        if (onSavedRoutine) {
          onSavedRoutine(finalName, created.length);
        } else {
          onSavedWeeklySplit(created.length);
        }
        onClose();
        return;
      }
      onSavedWeeklySplit(created.length);
      onClose();
      return;
    }
    const saved = saveCustomProgram(preview.program, true);
    onSavedProgram(saved.id);
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Smart Plan Generator"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full max-w-md max-h-[92dvh] bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.08] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 flex items-center justify-center shrink-0">
              <Sparkles className="h-4 w-4 text-emerald-800 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Smart Plan Generator
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                100% offline · tailored to your profile
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close generator"
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* 1-Tap Research Blueprints */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              Research Blueprints
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {RESEARCH_BLUEPRINTS.map((bp) => (
                <button
                  key={bp.id}
                  type="button"
                  onClick={() => {
                    setDaysPerWeek(bp.daysPerWeek);
                    setScheduledDays(getDefaultScheduledDays(bp.daysPerWeek));
                    setDurationMinutes(bp.durationMinutes);
                    setSelectedEquipment([...bp.availableEquipment]);
                    setDifficulty(bp.difficulty);
                    setTrainingFocus(bp.trainingFocus);
                    setGoal(bp.goal);
                    setLowImpact(bp.lowImpact);
                    setCategory('strength');
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-emerald-500/60 px-2 py-2 text-left transition-colors min-w-0"
                >
                  <div className="text-[10px] font-bold text-slate-900 dark:text-white truncate">
                    {bp.label}
                  </div>
                  <div className="text-[9px] text-emerald-800 dark:text-emerald-400 font-semibold truncate">
                    {bp.subtitle}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Output Mode */}
          <div className="grid grid-cols-2 bg-slate-100 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] rounded-full p-1 gap-1">
            {([
              { id: 'weekly_split', label: 'Weekly Split' },
              { id: 'program_30', label: '30-Day Program' },
            ] as const).map(({ id, label }) => {
              const active = outputMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setOutputMode(id)}
                  className={`py-2 rounded-full text-xs font-bold transition-all ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {outputMode === 'weekly_split' && (
            <div className="space-y-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
              <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                Save Generated Split As
              </span>
              <div className="grid grid-cols-2 bg-white dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.08] rounded-full p-1 gap-1">
                {([
                  { id: 'plans_only', label: 'Plans Only' },
                  { id: 'routine', label: 'Compile to Routine' },
                ] as const).map(({ id, label }) => {
                  const active = saveAs === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSaveAs(id)}
                      className={`py-1.5 rounded-full text-[11px] font-bold transition-all ${
                        active
                          ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              {saveAs === 'routine' && (
                <input
                  type="text"
                  aria-label="Routine name"
                  value={routineNameInput}
                  onChange={(e) => setRoutineNameInput(e.target.value)}
                  placeholder={preview.splitLabel}
                  className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
                />
              )}
            </div>
          )}

          {outputMode === 'program_30' && (
            <div className="space-y-1">
              <label
                htmlFor="gen-program-name"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Program Name (optional)
              </label>
              <input
                id="gen-program-name"
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={preview.program.name}
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
              />
            </div>
          )}

          {/* Days per week */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Days per Week
              </span>
              <span className="text-emerald-800 dark:text-emerald-400 font-semibold">
                {preview.splitLabel}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[2, 3, 4, 5, 6].map((n) => {
                const active = daysPerWeek === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => handleChangeDays(n)}
                    className={`py-2 rounded-xl text-xs font-bold border min-h-[38px] transition-colors ${
                      active
                        ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-500'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {n}d
                  </button>
                );
              })}
            </div>

            {outputMode === 'weekly_split' && (
              <div className="grid grid-cols-7 gap-1 pt-1">
                {DAYS_OF_WEEK.map((day) => {
                  const active = scheduledDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => handleToggleWeekday(day)}
                      className={`py-1.5 rounded-lg text-[10px] font-bold border transition-colors ${
                        active
                          ? 'bg-emerald-50 dark:bg-emerald-500/20 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                          : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Session Duration */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Session Duration
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {([30, 45, 60] as GeneratorDuration[]).map((mins) => {
                const active = durationMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationMinutes(mins)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border min-h-[40px] flex flex-col items-center justify-center leading-tight transition-colors ${
                      active
                        ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-500'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <span>{mins} min</span>
                    {mins === 30 && (
                      <span
                        className={`text-[9px] font-semibold ${
                          active
                            ? 'text-emerald-100'
                            : 'text-emerald-800 dark:text-emerald-400'
                        }`}
                      >
                        Supersets
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Goal */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Goal
              </span>
              {latestBmi > 0 && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Current BMI: {latestBmi.toFixed(1)}
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {GOAL_OPTIONS.map((opt) => {
                const active = goal === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGoal(opt.id)}
                    className={`py-2 rounded-xl text-xs font-bold border min-h-[38px] transition-colors ${
                      active
                        ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-500'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Training Focus */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Training Focus
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { id: 'hypertrophy', label: 'Hypertrophy' },
                { id: 'balanced', label: 'Balanced' },
                { id: 'strength', label: 'Strength' },
              ] as const).map((opt) => {
                const active = trainingFocus === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTrainingFocus(opt.id)}
                    className={`py-2 rounded-xl text-[11px] font-bold border min-h-[36px] transition-colors ${
                      active
                        ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink border-emerald-800 dark:border-emerald-400'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Training Category */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Training Style
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {CATEGORY_OPTIONS.map((opt) => {
                const active = category === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCategory(opt.id)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border min-h-[36px] transition-colors ${
                      active
                        ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink border-emerald-800 dark:border-emerald-400'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Equipment Multi-Select (No Preset Tiers) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Your Available Equipment
              </span>
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {selectedEquipment.length} selected
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MULTI_EQUIPMENT_OPTIONS.map((opt) => {
                const active = selectedEquipment.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setSelectedEquipment((curr) => {
                        if (curr.includes(opt.id)) {
                          const next = curr.filter((e) => e !== opt.id);
                          return next.length > 0 ? next : ['Bodyweight'];
                        }
                        return [...curr, opt.id];
                      });
                    }}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${
                      active
                        ? 'bg-emerald-800 dark:bg-emerald-500 border-emerald-800 dark:border-emerald-400 text-white dark:text-kaizen-cta-ink'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-500/40'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty */}
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Experience Level
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {DIFFICULTIES.map((lvl) => {
                const active = difficulty === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => handleDifficultyChange(lvl)}
                    className={`py-2 rounded-xl text-xs font-bold border min-h-[38px] transition-colors ${
                      active
                        ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-500'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {lvl}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Low-Impact Toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={lowImpact}
            onClick={() => setLowImpact((prev) => !prev)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3 flex items-center justify-between gap-3 text-left"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <ShieldCheck className="h-4.5 w-4.5 text-emerald-800 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Joint-Friendly / Low-Impact
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Skips jumps & burpees
                  {suggestReason ? ` · ${suggestReason}` : ''}
                </div>
              </div>
            </div>
            <div
              className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                lowImpact
                  ? 'bg-emerald-800 dark:bg-emerald-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  lowImpact ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </div>
          </button>

          {/* Live Preview */}
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Live Preview
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {outputMode === 'program_30'
                  ? `30 days · ${preview.program.schedule.filter((d) => d.type === 'workout').length} workouts`
                  : `${preview.plans.length} plans`}
              </span>
            </div>

            {/* Weekly Fractional Volume Summary */}
            <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-500/10 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="font-bold text-emerald-950 dark:text-emerald-200">
                  Weekly Fractional Sets ({difficulty})
                </span>
                <span className="font-semibold text-emerald-800 dark:text-emerald-300 tabular-nums">
                  Target {VOLUME_TARGETS_BY_LEVEL[difficulty].min}–{VOLUME_TARGETS_BY_LEVEL[difficulty].max}/wk
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {preview.fractionalVolume.map((mv) => (
                  <div
                    key={mv.muscleGroup}
                    className={`rounded-lg border px-2 py-1 text-center ${
                      mv.status === 'high'
                        ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/35 text-amber-900 dark:text-amber-300'
                        : mv.status === 'low'
                          ? 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                          : 'bg-white dark:bg-kaizen-surface border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                    }`}
                  >
                    <div className="text-[9px] font-semibold truncate">
                      {mv.muscleGroup}
                    </div>
                    <div className="text-[11px] font-extrabold tabular-nums">
                      {mv.fractionalSets}
                      <span className="text-[8px] font-medium opacity-75"> sets</span>
                    </div>
                  </div>
                ))}
              </div>
              {preview.movementAudit.hints[0] && (
                <p className="text-[10px] leading-snug text-emerald-900/85 dark:text-emerald-200/85">
                  {preview.movementAudit.hints[0]}
                </p>
              )}
              {VOLUME_TARGETS_BY_LEVEL[difficulty].deloadNote && (
                <p className="text-[9px] leading-snug text-slate-600 dark:text-slate-400">
                  {VOLUME_TARGETS_BY_LEVEL[difficulty].deloadNote}
                </p>
              )}
            </div>

            <div className="space-y-2">
              {preview.plans.map((plan, idx) => (
                <div
                  key={`${plan.name}-${idx}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {plan.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {plan.exercises.some((pe) => pe.groupType === 'superset') && (
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-800 dark:bg-emerald-600 text-white">
                          Superset
                        </span>
                      )}
                      {outputMode === 'weekly_split' && plan.scheduledDays[0] && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                          {plan.scheduledDays[0]}
                        </span>
                      )}
                    </div>
                  </div>
                  <ul className="space-y-0.5">
                    {plan.exercises.map((pe) => {
                      const ex = getExerciseById(pe.exerciseId);
                      return (
                        <li
                          key={pe.id}
                          className="flex items-center justify-between text-[11px] gap-2"
                        >
                          <span className="text-slate-700 dark:text-slate-300 truncate">
                            {ex?.name ?? pe.exerciseId}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                            {pe.sets} × {pe.reps}
                            {pe.targetRir ? ` · RIR ${pe.targetRir}` : ''} · {pe.restSeconds}s
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-white/[0.07] bg-white dark:bg-kaizen-surface flex items-center gap-2 shrink-0 pb-safe">
          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border border-slate-300 dark:border-white/[0.1] bg-slate-50 dark:bg-kaizen-elevated hover:bg-slate-100 dark:hover:bg-[#1E2724] text-xs font-bold text-slate-700 dark:text-slate-200 min-h-[44px] shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Shuffle
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[44px] kaizen-glow-cta transition-all"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {outputMode === 'weekly_split'
              ? saveAs === 'routine'
                ? `Compile to Routine (${preview.plans.length})`
                : `Save ${preview.plans.length} Plans`
              : 'Save & Start 30-Day Program'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
