import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CalendarRange,
  ChevronRight,
  ClipboardList,
  Copy,
  Dumbbell,
  Edit3,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PlanGeneratorModal } from '../components/PlanGeneratorModal';
import { ProgramDetailView } from '../components/ProgramDetailView';
import { buildProgramDayPlan, getProgramProgress } from '../data/programs';
import { useFitnessStore } from '../store/useFitnessStore';
import {
  SET_STYLE_LABELS,
  type WorkoutPlan,
  type WorkoutProgram,
} from '../types/workout';
import type { GeneratorOutputMode } from '../utils/planGenerator';
import { summarizePlanFeatures } from '../utils/workoutStructure';

interface PlansPageProps {
  onCreatePlan: () => void;
  onEditPlan: (planId: string) => void;
  onStartWorkout: (planId: string) => void;
  initialSubTab?: 'plans' | 'programs';
  onSubTabChange?: (subTab: 'plans' | 'programs') => void;
  openProgramId?: string | null;
  onOpenProgramIdChange?: (programId: string | null) => void;
  onStartProgramDay?: (
    program: WorkoutProgram,
    dayNumber: number,
    dayPlan: WorkoutPlan
  ) => void;
}

export const PlansPage: React.FC<PlansPageProps> = ({
  onCreatePlan,
  onEditPlan,
  onStartWorkout,
  initialSubTab = 'plans',
  onSubTabChange,
  openProgramId = null,
  onOpenProgramIdChange,
  onStartProgramDay,
}) => {
  const {
    plans,
    programs,
    activeProgram,
    deletePlan,
    duplicatePlan,
    deleteCustomProgram,
    getExerciseById,
    getProgramById,
    settings,
  } = useFitnessStore();

  const [subTab, setSubTab] = useState<'plans' | 'programs'>(initialSubTab);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [localOpenProgramId, setLocalOpenProgramId] = useState<string | null>(
    openProgramId
  );
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [generatorDefaultMode, setGeneratorDefaultMode] =
    useState<GeneratorOutputMode>('weekly_split');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    setLocalOpenProgramId(openProgramId);
  }, [openProgramId]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const handleSetSubTab = (next: 'plans' | 'programs') => {
    setSubTab(next);
    onSubTabChange?.(next);
  };

  const handleSetOpenProgramId = (nextId: string | null) => {
    setLocalOpenProgramId(nextId);
    onOpenProgramIdChange?.(nextId);
  };

  const openGenerator = (mode: GeneratorOutputMode) => {
    setGeneratorDefaultMode(mode);
    setGeneratorOpen(true);
  };

  const openedProgram = localOpenProgramId
    ? getProgramById(localOpenProgramId)
    : undefined;

  const enrolledProgram = activeProgram
    ? getProgramById(activeProgram.programId)
    : undefined;
  const enrolledProgress = enrolledProgram
    ? getProgramProgress(enrolledProgram, activeProgram)
    : null;
  const enrolledNextDay =
    enrolledProgram && enrolledProgress
      ? enrolledProgram.schedule.find(
          (d) => d.dayNumber === enrolledProgress.nextDayNumber
        )
      : undefined;

  return (
    <div className="space-y-4">
      {/* Sub-tab switcher */}
      <div
        role="tablist"
        aria-label="Plans and Programs sections"
        className="grid grid-cols-2 bg-slate-200/70 dark:bg-[#121716] border border-slate-200 dark:border-white/[0.07] rounded-full p-1 gap-1"
      >
        {([
          { id: 'plans', label: 'My Plans', icon: ClipboardList },
          { id: 'programs', label: 'Programs', icon: CalendarRange },
        ] as const).map(({ id, label, icon: Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSetSubTab(id)}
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

      {/* ==================== MY PLANS SUB-TAB ==================== */}
      {subTab === 'plans' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Workout Plans
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {plans.length} plan{plans.length === 1 ? '' : 's'} saved offline
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => openGenerator('weekly_split')}
                className="inline-flex items-center gap-1 px-3 py-2.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-400/35 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-emerald-900 dark:text-emerald-300 text-xs font-bold min-h-[42px] transition-colors shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Generate
              </button>
              <button
                type="button"
                onClick={onCreatePlan}
                className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#04130D] text-xs font-extrabold min-h-[42px] kaizen-glow-cta transition-all shrink-0"
              >
                <Plus className="h-4 w-4" />
                New Plan
              </button>
            </div>
          </div>

          {plans.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3 shadow-xs">
              <div className="h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 flex items-center justify-center mx-auto">
                <Dumbbell className="h-6 w-6 text-emerald-800 dark:text-emerald-400" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                No workout plans yet
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                Create your first routine or use the Smart Generator to build a tailored split offline.
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => openGenerator('weekly_split')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 text-xs font-bold min-h-[44px]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate
                </button>
                <button
                  type="button"
                  onClick={onCreatePlan}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold min-h-[44px]"
                >
                  <Plus className="h-4 w-4" />
                  New Plan
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {plans.map((plan) => {
                const totalSets = plan.exercises.reduce((sum, pe) => sum + pe.sets, 0);
                const previewNames = plan.exercises
                  .slice(0, 3)
                  .map((pe) => getExerciseById(pe.exerciseId)?.name ?? 'Exercise');
                const remainingCount = Math.max(0, plan.exercises.length - 3);
                const isConfirmingDelete = confirmDeleteId === plan.id;
                const features = summarizePlanFeatures(plan.exercises);

                return (
                  <div
                    key={plan.id}
                    className="bg-white dark:bg-[#121716] border border-slate-200 dark:border-white/[0.07] rounded-2xl p-4 space-y-3 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                          {plan.name}
                        </h3>
                        {plan.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {plan.description}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300">
                        {plan.exercises.length} ex · {totalSets} sets
                      </span>
                    </div>

                    {(features.hasSuperset ||
                      features.hasCircuit ||
                      features.specialStyles.length > 0) && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {features.hasSuperset && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-800 dark:bg-emerald-600 text-white">
                            Superset
                          </span>
                        )}
                        {features.hasCircuit && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-900 dark:bg-emerald-500 text-white">
                            Circuit
                          </span>
                        )}
                        {features.specialStyles.map((style) => (
                          <span
                            key={style}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/35 text-amber-900 dark:text-amber-300"
                          >
                            {SET_STYLE_LABELS[style]}
                          </span>
                        ))}
                      </div>
                    )}

                    {plan.scheduledDays.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Calendar className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                        {plan.scheduledDays.map((day) => (
                          <span
                            key={day}
                            className="text-[11px] px-2 py-0.5 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                          >
                            {day}
                          </span>
                        ))}
                      </div>
                    )}

                    {plan.exercises.length > 0 && (
                      <ul className="space-y-1 bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-2.5">
                        {plan.exercises.slice(0, 3).map((pe, idx) => (
                          <li
                            key={pe.id}
                            className="flex items-center justify-between text-xs gap-2"
                          >
                            <span className="text-slate-700 dark:text-slate-300 truncate">
                              {previewNames[idx]}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">
                              {pe.sets} × {pe.reps}
                              {pe.weight !== undefined ? ` · ${pe.weight}${settings.weightUnit}` : ''}
                            </span>
                          </li>
                        ))}
                        {remainingCount > 0 && (
                          <li className="text-[11px] text-slate-500 pt-0.5">
                            +{remainingCount} more exercise{remainingCount > 1 ? 's' : ''}
                          </li>
                        )}
                      </ul>
                    )}

                    {isConfirmingDelete ? (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                          Delete this plan?
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deletePlan(plan.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold min-h-[40px]"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onStartWorkout(plan.id)}
                          disabled={plan.exercises.length === 0}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:bg-slate-200 dark:disabled:bg-[#1E2724] disabled:text-slate-400 dark:disabled:text-slate-500 text-white dark:text-[#04130D] text-sm font-extrabold min-h-[44px] kaizen-glow-cta transition-all"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          Start
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditPlan(plan.id)}
                          aria-label={`Edit ${plan.name}`}
                          className="h-11 w-11 rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicatePlan(plan.id)}
                          aria-label={`Duplicate ${plan.name}`}
                          className="h-11 w-11 rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(plan.id)}
                          aria-label={`Delete ${plan.name}`}
                          className="h-11 w-11 rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:border-rose-300 dark:hover:border-rose-500/40 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== PROGRAMS SUB-TAB ==================== */}
      {subTab === 'programs' &&
        (openedProgram ? (
          <ProgramDetailView
            program={openedProgram}
            onBack={() => handleSetOpenProgramId(null)}
            onStartDay={(dayNumber, dayPlan) => {
              onStartProgramDay?.(openedProgram, dayNumber, dayPlan);
            }}
            onDeleteCustom={(programId) => {
              deleteCustomProgram(programId);
              handleSetOpenProgramId(null);
              showToast('Custom program deleted.');
            }}
          />
        ) : (
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                30-Day Programs
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Structured offline courses with weekly progressive overload
              </p>
            </div>

            {/* Active Program Hero Banner */}
            {enrolledProgram && enrolledProgress && (
              <div className="rounded-3xl border border-emerald-300/80 dark:border-emerald-400/30 bg-gradient-to-br from-emerald-50 via-white to-emerald-100/50 dark:from-[#122D23] dark:via-[#121716] dark:to-[#0C1411] p-4 space-y-3 shadow-sm dark:shadow-[0_8px_28px_-10px_rgba(16,185,129,0.35)]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-800 dark:bg-emerald-500 text-white dark:text-[#04130D]">
                      Active Program
                    </span>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-1.5 leading-snug">
                      {enrolledProgram.name}
                    </h3>
                    {enrolledNextDay && (
                      <p className="text-xs text-emerald-900/80 dark:text-emerald-200/80 mt-0.5">
                        Up next: Day {enrolledNextDay.dayNumber} · {enrolledNextDay.title}
                      </p>
                    )}
                  </div>
                  <span className="text-xs font-extrabold text-emerald-900 dark:text-emerald-300 shrink-0 tabular-nums">
                    Day {enrolledProgress.nextDayNumber}/30
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-emerald-200/80 dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-800 dark:bg-emerald-400 transition-all"
                      style={{ width: `${enrolledProgress.percent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-emerald-900/80 dark:text-emerald-200/80">
                    <span>
                      {enrolledProgress.completedWorkoutDays} /{' '}
                      {enrolledProgress.totalWorkoutDays} workouts completed
                    </span>
                    <span className="font-bold tabular-nums">
                      {enrolledProgress.percent}%
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const dayPlan = buildProgramDayPlan(
                        enrolledProgram,
                        enrolledProgress.nextDayNumber
                      );
                      if (dayPlan) {
                        onStartProgramDay?.(
                          enrolledProgram,
                          enrolledProgress.nextDayNumber,
                          dayPlan
                        );
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-[#04130D] text-xs font-extrabold min-h-[42px] kaizen-glow-cta transition-all"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Start Day {enrolledProgress.nextDayNumber}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetOpenProgramId(enrolledProgram.id)}
                    className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-full bg-white dark:bg-[#171E1C] border border-emerald-300 dark:border-white/[0.1] text-emerald-900 dark:text-emerald-300 text-xs font-bold min-h-[42px] transition-colors"
                  >
                    View 30-Day Grid
                  </button>
                </div>
              </div>
            )}

            {/* Generate Custom 30-Day Program CTA */}
            <button
              type="button"
              onClick={() => openGenerator('program_30')}
              className="w-full rounded-2xl border border-dashed border-emerald-400 dark:border-emerald-500/50 bg-white dark:bg-slate-900 hover:bg-emerald-50/70 dark:hover:bg-emerald-500/10 p-3.5 flex items-center justify-between gap-3 text-left transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 flex items-center justify-center shrink-0">
                  <Sparkles className="h-5 w-5 text-emerald-800 dark:text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    Generate Custom 30-Day Program
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Tailored by days/week, equipment, goal & BMI
                  </div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
            </button>

            {/* Program Cards */}
            <div className="space-y-3">
              {programs.map((program) => {
                const isActive = activeProgram?.programId === program.id;
                const progress = getProgramProgress(program, activeProgram);
                return (
                  <button
                    key={program.id}
                    type="button"
                    onClick={() => handleSetOpenProgramId(program.id)}
                    className={`w-full text-left bg-white dark:bg-[#121716] border rounded-2xl p-4 space-y-2.5 shadow-xs transition-colors hover:border-emerald-500/50 ${
                      isActive
                        ? 'border-emerald-500/70 dark:border-emerald-400/40'
                        : 'border-slate-200 dark:border-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isActive && (
                            <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-800 dark:bg-emerald-600 text-white">
                              Active
                            </span>
                          )}
                          {program.isCustom && (
                            <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-300">
                              Custom
                            </span>
                          )}
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {program.difficulty}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {program.equipmentTag}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {program.name}
                        </h3>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400 shrink-0 mt-1" />
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {program.description}
                    </p>

                    <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300 pt-0.5">
                      <span>
                        {program.daysPerWeek} days/wk · {progress.totalWorkoutDays} workouts
                      </span>
                      {isActive ? (
                        <span className="text-emerald-800 dark:text-emerald-400 font-bold tabular-nums">
                          {progress.percent}% done
                        </span>
                      ) : (
                        <span className="text-emerald-800 dark:text-emerald-400 font-semibold">
                          30 Days
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

      <PlanGeneratorModal
        isOpen={generatorOpen}
        defaultOutputMode={generatorDefaultMode}
        onClose={() => setGeneratorOpen(false)}
        onSavedWeeklySplit={(count) => {
          handleSetSubTab('plans');
          showToast(`Saved ${count} generated workout plan${count === 1 ? '' : 's'}!`);
        }}
        onSavedProgram={(programId) => {
          handleSetSubTab('programs');
          handleSetOpenProgramId(programId);
          showToast('Created & started your 30-Day Program!');
        }}
      />
    </div>
  );
};
