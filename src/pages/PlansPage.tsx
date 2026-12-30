import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Copy,
  Dumbbell,
  Edit3,
  Layers,
  Pencil,
  Play,
  Plus,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import { MuscleDiagram } from '../components/MuscleDiagram';
import { MuscleZoomModal } from '../components/MuscleZoomModal';
import { PlanShareModal } from '../components/PlanShareModal';
import { ProgramDetailView } from '../components/ProgramDetailView';

const PlanGeneratorModal = lazy(() =>
  import('../components/PlanGeneratorModal').then((m) => ({
    default: m.PlanGeneratorModal,
  }))
);
import { buildProgramDayPlan, getProgramProgress } from '../data/programs';
import { useFitnessStore } from '../store/useFitnessStore';
import {
  SET_STYLE_LABELS,
  TARGET_MUSCLE_LABELS,
  type TargetMuscle,
  type WorkoutPlan,
  type WorkoutProgram,
} from '../types/workout';
import type { GeneratorOutputMode } from '../utils/planGenerator';
import {
  analyzePlanInsights,
  type PlanIntensity,
} from '../utils/planInsights';
import { getLocalDateKey } from '../utils/nutrition';
import { evaluateConcurrentInterference } from '../utils/readinessGate';
import { computeFractionalWeeklyVolume } from '../utils/workoutProgramming';
import { summarizePlanFeatures } from '../utils/workoutStructure';

function intensityBadgeClasses(intensity: PlanIntensity): string {
  if (intensity === 'High') {
    return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/35 text-rose-800 dark:text-rose-300';
  }
  if (intensity === 'Moderate') {
    return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/35 text-amber-800 dark:text-amber-300';
  }
  return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-300';
}

interface PlansPageProps {
  onCreatePlan: () => void;
  onEditPlan: (planId: string) => void;
  onStartWorkout: (planId: string) => void;
  initialSubTab?: 'plans' | 'routines' | 'programs';
  onSubTabChange?: (subTab: 'plans' | 'routines' | 'programs') => void;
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
  initialSubTab = 'routines',
  onSubTabChange,
  openProgramId = null,
  onOpenProgramIdChange,
  onStartProgramDay,
}) => {
  const {
    plans,
    routines,
    programs,
    activeProgram,
    renamePlan,
    togglePlanActive,
    deletePlan,
    duplicatePlan,
    importSharedPlan,
    createRoutine,
    updateRoutine,
    deleteRoutine,
    toggleRoutineActive,
    deleteCustomProgram,
    getExerciseById,
    getProgramById,
    swapPlanExercise,
    exercises,
    settings,
    bodyProfile,
    outdoorRoutes,
  } = useFitnessStore();

  const todayKey = getLocalDateKey();
  const todayRoutes = outdoorRoutes.filter((r) => r.completedAt.slice(0, 10) === todayKey);
  const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const todayDayLabel = weekdayNames[new Date().getDay()];
  const todayActivePlans = plans.filter(
    (p) => p.isActive !== false && p.scheduledDays.includes(todayDayLabel)
  );
  const concurrentAlert = evaluateConcurrentInterference({
    todayPlans: todayActivePlans,
    todayRoutes,
    bodyProfile,
    difficulty: 'Intermediate',
    getExerciseById,
  });

  const [subTab, setSubTab] = useState<'plans' | 'routines' | 'programs'>(initialSubTab);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [renamingPlanId, setRenamingPlanId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [showRoutineForm, setShowRoutineForm] = useState(false);
  const [editingRoutineId, setEditingRoutineId] = useState<string | null>(null);
  const [routineName, setRoutineName] = useState('');
  const [routineDesc, setRoutineDesc] = useState('');
  const [routinePlanIds, setRoutinePlanIds] = useState<string[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>([]);
  const [quickGroupName, setQuickGroupName] = useState('');
  const [quickGroupDesc, setQuickGroupDesc] = useState('');
  const [localOpenProgramId, setLocalOpenProgramId] = useState<string | null>(
    openProgramId
  );
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [shareModal, setShareModal] = useState<
    { mode: 'export'; plan: WorkoutPlan } | { mode: 'import' } | null
  >(null);
  const [generatorDefaultMode, setGeneratorDefaultMode] =
    useState<GeneratorOutputMode>('weekly_split');
  const [toast, setToast] = useState<string | null>(null);
  const [expandedRoutinePlanKeys, setExpandedRoutinePlanKeys] = useState<string[]>([]);
  const [expandedPlanIds, setExpandedPlanIds] = useState<string[]>([]);
  const [routineSwapTarget, setRoutineSwapTarget] = useState<{
    planId: string;
    plannedExerciseId: string;
    currentExerciseId: string;
    muscleGroup: NonNullable<ReturnType<typeof getExerciseById>>['muscleGroup'];
  } | null>(null);
  const toggleRoutinePlanExpanded = (key: string) => {
    setExpandedRoutinePlanKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };
  const togglePlanExercisesExpanded = (planId: string) => {
    setExpandedPlanIds((prev) =>
      prev.includes(planId) ? prev.filter((id) => id !== planId) : [...prev, planId]
    );
  };
  const [zoomTarget, setZoomTarget] = useState<{
    title: string;
    subtitle?: string;
    classification: string;
    intensity: PlanIntensity;
    primaryMuscles: TargetMuscle[];
    secondaryMuscles: TargetMuscle[];
  } | null>(null);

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

  const handleSetSubTab = (next: 'plans' | 'routines' | 'programs') => {
    setSubTab(next);
    onSubTabChange?.(next);
  };

  const resetRoutineForm = () => {
    setShowRoutineForm(false);
    setEditingRoutineId(null);
    setRoutineName('');
    setRoutineDesc('');
    setRoutinePlanIds([]);
  };

  const resetSelectMode = () => {
    setSelectMode(false);
    setSelectedPlanIds([]);
    setQuickGroupName('');
    setQuickGroupDesc('');
  };

  const toggleSelectPlan = (planId: string) => {
    setSelectedPlanIds((curr) =>
      curr.includes(planId) ? curr.filter((id) => id !== planId) : [...curr, planId]
    );
  };

  const handleGroupSelectedPlans = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickGroupName.trim();
    if (!trimmed || selectedPlanIds.length === 0) return;
    createRoutine({
      name: trimmed,
      description: quickGroupDesc,
      planIds: selectedPlanIds,
    });
    const count = selectedPlanIds.length;
    resetSelectMode();
    handleSetSubTab('routines');
    showToast(`Grouped ${count} plan${count === 1 ? '' : 's'} into "${trimmed}".`);
  };

  const handleSaveRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineName.trim() || routinePlanIds.length === 0) return;
    if (editingRoutineId) {
      updateRoutine(editingRoutineId, {
        name: routineName,
        description: routineDesc,
        planIds: routinePlanIds,
      });
      showToast('Routine updated.');
    } else {
      createRoutine({
        name: routineName,
        description: routineDesc,
        planIds: routinePlanIds,
      });
      showToast('Routine created.');
    }
    resetRoutineForm();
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
        aria-label="Routines, Programs and Full Plan List sections"
        className="grid grid-cols-[1fr_1fr_1.25fr] bg-slate-200/70 dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-full p-1 gap-1"
      >
        {([
          { id: 'routines', label: 'Routines', icon: Layers },
          { id: 'programs', label: 'Programs', icon: CalendarRange },
          { id: 'plans', label: 'Full Plan List', icon: ClipboardList },
        ] as const).map(({ id, label, icon: Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSetSubTab(id)}
              className={`inline-flex items-center justify-center gap-1 px-1.5 py-2 rounded-full text-[11px] font-bold whitespace-nowrap transition-all min-h-[38px] ${
                active
                  ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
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
                Full Plan List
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
                className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[42px] kaizen-glow-cta transition-all shrink-0"
              >
                <Plus className="h-4 w-4" />
                New Plan
              </button>
            </div>
          </div>

          {!selectMode && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShareModal({ mode: 'import' })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-kaizen-surface hover:border-emerald-500/50 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition-colors"
              >
                <Upload className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-400" />
                Import Plan
              </button>
              {plans.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectMode(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-kaizen-surface hover:border-emerald-500/50 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <Layers className="h-3.5 w-3.5 text-emerald-800 dark:text-emerald-400" />
                  Select Plans to Group into Routine
                </button>
              )}
            </div>
          )}

          {plans.length > 0 && selectMode && (
            <form
              onSubmit={handleGroupSelectedPlans}
              className="bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-400/70 dark:border-emerald-500/40 rounded-2xl p-3.5 space-y-2.5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-emerald-950 dark:text-emerald-200">
                  {selectedPlanIds.length} of {plans.length} selected
                </span>
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPlanIds(
                        selectedPlanIds.length === plans.length
                          ? []
                          : plans.map((p) => p.id)
                      )
                    }
                    className="text-emerald-800 dark:text-emerald-300 hover:underline"
                  >
                    {selectedPlanIds.length === plans.length ? 'Clear' : 'Select All'}
                  </button>
                  <button
                    type="button"
                    onClick={resetSelectMode}
                    className="text-slate-500 dark:text-slate-400 hover:underline"
                  >
                    Cancel
                  </button>
                </div>
              </div>
              <input
                type="text"
                aria-label="New routine name"
                value={quickGroupName}
                onChange={(e) => setQuickGroupName(e.target.value)}
                placeholder="Routine name (e.g., Push / Pull / Legs)"
                className="w-full bg-white dark:bg-slate-950 border border-emerald-300 dark:border-emerald-500/40 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-400"
              />
              <input
                type="text"
                aria-label="New routine description"
                value={quickGroupDesc}
                onChange={(e) => setQuickGroupDesc(e.target.value)}
                placeholder="Optional description"
                className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-400"
              />
              <button
                type="submit"
                disabled={!quickGroupName.trim() || selectedPlanIds.length === 0}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold disabled:opacity-45 min-h-[40px]"
              >
                <Layers className="h-3.5 w-3.5" />
                Group {selectedPlanIds.length || ''} Plan{selectedPlanIds.length === 1 ? '' : 's'} into Routine
              </button>
            </form>
          )}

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
                const remainingCount = Math.max(0, plan.exercises.length - 3);
                const isExercisesExpanded = expandedPlanIds.includes(plan.id);
                const visibleExercises = isExercisesExpanded
                  ? plan.exercises
                  : plan.exercises.slice(0, 3);
                const hasWarmupOrCooldown =
                  Boolean(plan.warmupExercises?.length) ||
                  Boolean(plan.cooldownExercises?.length);
                const canToggleExercises = remainingCount > 0 || hasWarmupOrCooldown;
                const isConfirmingDelete = confirmDeleteId === plan.id;
                const features = summarizePlanFeatures(plan.exercises);
                const isPlanActive = plan.isActive !== false;
                const isSelected = selectedPlanIds.includes(plan.id);
                const insights = analyzePlanInsights(plan, getExerciseById);

                return (
                  <div
                    key={plan.id}
                    onClick={selectMode ? () => toggleSelectPlan(plan.id) : undefined}
                    role={selectMode ? 'checkbox' : undefined}
                    aria-checked={selectMode ? isSelected : undefined}
                    className={`bg-white dark:bg-kaizen-surface border rounded-2xl p-4 space-y-3 shadow-xs transition-all ${
                      selectMode ? 'cursor-pointer select-none' : ''
                    } ${
                      selectMode && isSelected
                        ? 'border-emerald-600 dark:border-emerald-400 ring-2 ring-emerald-600/30 dark:ring-emerald-400/30'
                        : isPlanActive
                          ? 'border-slate-200 dark:border-white/[0.07]'
                          : 'border-dashed border-slate-300 dark:border-slate-700 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      {selectMode && (
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-emerald-800 dark:bg-emerald-500 border-emerald-800 dark:border-emerald-400 text-white dark:text-kaizen-cta-ink'
                              : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-950'
                          }`}
                        >
                          {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        {renamingPlanId === plan.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (renameDraft.trim()) {
                                renamePlan(plan.id, renameDraft.trim());
                                showToast('Plan renamed.');
                              }
                              setRenamingPlanId(null);
                            }}
                            className="flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              autoFocus
                              aria-label="New plan name"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  setRenamingPlanId(null);
                                }
                              }}
                              className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-950 border border-emerald-600 dark:border-emerald-400 rounded-lg px-2.5 py-1 text-sm font-bold text-slate-900 dark:text-white focus:outline-none"
                            />
                            <button
                              type="submit"
                              aria-label="Save plan name"
                              className="h-8 w-8 rounded-lg bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink flex items-center justify-center shrink-0"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="Cancel rename"
                              onClick={() => setRenamingPlanId(null)}
                              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 flex items-center justify-center shrink-0"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </form>
                        ) : (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                              {plan.name}
                            </h3>
                            <button
                              type="button"
                              aria-label={`Rename ${plan.name}`}
                              title="Rename plan"
                              onClick={() => {
                                setRenamingPlanId(plan.id);
                                setRenameDraft(plan.name);
                              }}
                              className="h-7 w-7 rounded-lg text-slate-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] flex items-center justify-center shrink-0"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {!isPlanActive && (
                              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 shrink-0">
                                Paused
                              </span>
                            )}
                          </div>
                        )}
                        {plan.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {plan.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isPlanActive}
                          aria-label={`${isPlanActive ? 'Deactivate' : 'Activate'} ${plan.name}`}
                          onClick={() => togglePlanActive(plan.id)}
                          title={isPlanActive ? 'Active on calendar & reminders' : 'Paused (hidden from calendar & reminders)'}
                          className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                            isPlanActive
                              ? 'bg-emerald-800 dark:bg-emerald-500'
                              : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                        >
                          <div
                            className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                              isPlanActive ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300">
                            {plan.exercises.length} ex · {totalSets} sets
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-200">
                            {insights.classification}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${intensityBadgeClasses(
                              insights.intensity
                            )}`}
                          >
                            {insights.intensity} Intensity
                          </span>
                        </div>
                        {insights.primaryMuscles.length > 0 && (
                          <div className="flex items-center gap-1 flex-wrap">
                            {insights.primaryMuscles.slice(0, 4).map((m) => (
                              <span
                                key={m}
                                className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/25"
                              >
                                {TARGET_MUSCLE_LABELS[m]}
                              </span>
                            ))}
                          </div>
                        )}
                        {!isPlanActive && (
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Hidden from calendar & alerts · still startable
                          </span>
                        )}
                      </div>
                      {insights.primaryMuscles.length > 0 && (
                        <button
                          type="button"
                          aria-label={`Zoom target muscles for ${plan.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomTarget({
                              title: plan.name,
                              subtitle: `${plan.exercises.length} exercises · ${totalSets} sets`,
                              classification: insights.classification,
                              intensity: insights.intensity,
                              primaryMuscles: insights.primaryMuscles,
                              secondaryMuscles: insights.secondaryMuscles,
                            });
                          }}
                          className="group relative shrink-0 rounded-2xl cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                        >
                          <MuscleDiagram
                            compact
                            primaryMuscles={insights.primaryMuscles}
                            secondaryMuscles={insights.secondaryMuscles}
                          />
                          <span
                            aria-hidden="true"
                            className="absolute bottom-1 right-1 h-5 w-5 rounded-full bg-white/95 dark:bg-kaizen-surface/95 border border-slate-200 dark:border-white/[0.12] text-emerald-800 dark:text-emerald-300 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform"
                          >
                            <ZoomIn className="h-3 w-3" />
                          </span>
                        </button>
                      )}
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
                      <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-2.5 space-y-2">
                        {isExercisesExpanded && Boolean(plan.warmupExercises?.length) && (
                          <div className="space-y-1 pb-2 border-b border-slate-200/70 dark:border-slate-800/80">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                              Warm-Up ({plan.warmupExercises!.length})
                            </div>
                            <ul className="space-y-1">
                              {plan.warmupExercises!.map((pe) => {
                                const ex = getExerciseById(pe.exerciseId);
                                return (
                                  <li
                                    key={pe.id}
                                    className="flex items-center justify-between text-xs gap-2"
                                  >
                                    <span className="text-slate-600 dark:text-slate-400 truncate">
                                      {ex?.name ?? 'Unknown Exercise'}
                                    </span>
                                    <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0 tabular-nums">
                                      {pe.sets} × {pe.reps}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}

                        <ul className="space-y-1.5">
                          {visibleExercises.map((pe) => {
                            const ex = getExerciseById(pe.exerciseId);
                            return (
                              <li
                                key={pe.id}
                                className="flex items-center justify-between text-xs gap-2"
                              >
                                <span className="text-slate-700 dark:text-slate-300 truncate min-w-0">
                                  {ex?.name ?? 'Unknown Exercise'}
                                </span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                                    {pe.sets} × {pe.reps}
                                    {pe.weight !== undefined ? ` · ${pe.weight}${settings.weightUnit}` : ''}
                                  </span>
                                  {isExercisesExpanded && ex && !selectMode && (
                                    <button
                                      type="button"
                                      aria-label={`Swap ${ex.name}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setRoutineSwapTarget({
                                          planId: plan.id,
                                          plannedExerciseId: pe.id,
                                          currentExerciseId: pe.exerciseId,
                                          muscleGroup: ex.muscleGroup,
                                        });
                                      }}
                                      className="h-6 w-6 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-kaizen-surface text-slate-500 dark:text-slate-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:border-emerald-500/40 flex items-center justify-center transition-colors"
                                    >
                                      <ArrowLeftRight className="h-3 w-3" />
                                    </button>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>

                        {isExercisesExpanded && Boolean(plan.cooldownExercises?.length) && (
                          <div className="space-y-1 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                              Cool-Down ({plan.cooldownExercises!.length})
                            </div>
                            <ul className="space-y-1">
                              {plan.cooldownExercises!.map((pe) => {
                                const ex = getExerciseById(pe.exerciseId);
                                return (
                                  <li
                                    key={pe.id}
                                    className="flex items-center justify-between text-xs gap-2"
                                  >
                                    <span className="text-slate-600 dark:text-slate-400 truncate">
                                      {ex?.name ?? 'Unknown Exercise'}
                                    </span>
                                    <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0 tabular-nums">
                                      {pe.sets} × {pe.reps}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}

                        {canToggleExercises && (
                          <button
                            type="button"
                            aria-expanded={isExercisesExpanded}
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePlanExercisesExpanded(plan.id);
                            }}
                            className="w-full pt-1.5 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-center gap-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300 transition-colors"
                          >
                            <span>
                              {isExercisesExpanded
                                ? 'Show fewer exercises'
                                : remainingCount > 0
                                  ? `View all ${plan.exercises.length} exercises (+${remainingCount} more)`
                                  : 'View warm-up & cool-down'}
                            </span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform duration-200 ${
                                isExercisesExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                        )}
                      </div>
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
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => onStartWorkout(plan.id)}
                          disabled={plan.exercises.length === 0}
                          className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:bg-slate-200 dark:disabled:bg-[#1E2724] disabled:text-slate-400 dark:disabled:text-slate-500 text-white dark:text-kaizen-cta-ink text-sm font-extrabold min-h-[40px] kaizen-glow-cta transition-all"
                        >
                          <Play className="h-4 w-4 fill-current shrink-0" />
                          Start
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditPlan(plan.id)}
                          aria-label={`Edit ${plan.name}`}
                          className="h-10 w-10 shrink-0 rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShareModal({ mode: 'export', plan })}
                          aria-label={`Export ${plan.name}`}
                          title="Export plan"
                          className="h-10 w-10 shrink-0 rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 hover:border-emerald-400/60 text-slate-700 dark:text-slate-200 hover:text-emerald-800 dark:hover:text-emerald-300 flex items-center justify-center"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicatePlan(plan.id)}
                          aria-label={`Duplicate ${plan.name}`}
                          className="h-10 w-10 shrink-0 rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(plan.id)}
                          aria-label={`Delete ${plan.name}`}
                          className="h-10 w-10 shrink-0 rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:border-rose-300 dark:hover:border-rose-500/40 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center"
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

      {/* ==================== ROUTINES SUB-TAB ==================== */}
      {subTab === 'routines' && (
        <div className="space-y-4">
          {concurrentAlert.level !== 'none' && (
            <div
              role="alert"
              className={`rounded-2xl border p-3 text-xs space-y-1 ${
                concurrentAlert.level === 'red'
                  ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/40 text-rose-900 dark:text-rose-200'
                  : 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-200'
              }`}
            >
              <div className="font-bold">{concurrentAlert.headline}</div>
              <p className="text-[11px] leading-snug opacity-90">
                {concurrentAlert.recommendation}
              </p>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Routines
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Group related workout plans together
              </p>
            </div>
            {!showRoutineForm && (
              <button
                type="button"
                onClick={() => setShowRoutineForm(true)}
                className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[42px] shrink-0"
              >
                <Plus className="h-4 w-4" />
                New Routine
              </button>
            )}
          </div>

          {showRoutineForm && (
            <form
              onSubmit={handleSaveRoutine}
              className="bg-white dark:bg-kaizen-surface border border-emerald-300/80 dark:border-emerald-500/35 rounded-2xl p-4 space-y-3 shadow-xs"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingRoutineId ? 'Edit Routine' : 'Create Routine'}
              </h3>
              <input
                type="text"
                aria-label="Routine name"
                value={routineName}
                onChange={(e) => setRoutineName(e.target.value)}
                placeholder="e.g., Push / Pull / Legs Split"
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-400"
              />
              <input
                type="text"
                aria-label="Routine description"
                value={routineDesc}
                onChange={(e) => setRoutineDesc(e.target.value)}
                placeholder="Optional note (e.g., 4-week strength block)"
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-400"
              />
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Select Plans to Group ({routinePlanIds.length})
                </span>
                {plans.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Create a workout plan first to add it to a routine.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {plans.map((p) => {
                      const checked = routinePlanIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() =>
                            setRoutinePlanIds((curr) =>
                              curr.includes(p.id)
                                ? curr.filter((id) => id !== p.id)
                                : [...curr, p.id]
                            )
                          }
                          className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition-colors ${
                            checked
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-semibold'
                              : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span className="truncate">{p.name}</span>
                          {checked && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={resetRoutineForm}
                  className="flex-1 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!routineName.trim() || routinePlanIds.length === 0}
                  className="flex-1 py-2 rounded-xl bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-xs font-bold disabled:opacity-45"
                >
                  {editingRoutineId ? 'Save Routine' : 'Create Routine'}
                </button>
              </div>
            </form>
          )}

          {routines.length === 0 && !showRoutineForm ? (
            <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl p-8 text-center space-y-2.5">
              <div className="h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 flex items-center justify-center mx-auto">
                <Layers className="h-6 w-6 text-emerald-800 dark:text-emerald-400" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                No routines yet
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                Group workout plans into a routine to toggle an entire split active or paused in one tap.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {routines
                .filter((routine) => routine.id !== editingRoutineId)
                .map((routine) => {
                const isRoutineActive = routine.isActive !== false;
                const groupedPlans = routine.planIds
                  .map((pid) => plans.find((p) => p.id === pid))
                  .filter((p): p is WorkoutPlan => Boolean(p));
                const allRoutineExercises = groupedPlans.flatMap((p) => p.exercises);
                const totalRoutineSets = allRoutineExercises.reduce((sum, pe) => sum + pe.sets, 0);
                const routineInsights =
                  allRoutineExercises.length > 0
                    ? analyzePlanInsights(
                        {
                          name: routine.name,
                          exercises: allRoutineExercises,
                        },
                        getExerciseById
                      )
                    : null;

                return (
                  <div
                    key={routine.id}
                    className={`bg-white dark:bg-kaizen-surface border rounded-2xl p-4 space-y-3 shadow-xs ${
                      isRoutineActive
                        ? 'border-slate-200 dark:border-white/[0.07]'
                        : 'border-dashed border-slate-300 dark:border-slate-700 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                            {routine.name}
                          </h3>
                          {!isRoutineActive && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 shrink-0">
                              Paused
                            </span>
                          )}
                        </div>
                        {routine.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {routine.description}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isRoutineActive}
                        aria-label={`${isRoutineActive ? 'Pause' : 'Activate'} ${routine.name} routine`}
                        onClick={() => toggleRoutineActive(routine.id)}
                        className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                          isRoutineActive
                            ? 'bg-emerald-800 dark:bg-emerald-500'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <div
                          className={`h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                            isRoutineActive ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    {routineInsights && routineInsights.primaryMuscles.length > 0 && (
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300">
                              {groupedPlans.length} plan{groupedPlans.length === 1 ? '' : 's'} · {totalRoutineSets} sets
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-200">
                              {routineInsights.classification}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${intensityBadgeClasses(
                                routineInsights.intensity
                              )}`}
                            >
                              {routineInsights.intensity} Intensity
                            </span>
                          </div>
                          <div className="flex items-center gap-1 flex-wrap">
                            {routineInsights.primaryMuscles.slice(0, 4).map((m) => (
                              <span
                                key={m}
                                className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/25"
                              >
                                {TARGET_MUSCLE_LABELS[m]}
                              </span>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Zoom target muscles for ${routine.name}`}
                          onClick={() =>
                            setZoomTarget({
                              title: routine.name,
                              subtitle: `${groupedPlans.length} plan${groupedPlans.length === 1 ? '' : 's'} · ${allRoutineExercises.length} exercises · ${totalRoutineSets} sets`,
                              classification: routineInsights.classification,
                              intensity: routineInsights.intensity,
                              primaryMuscles: routineInsights.primaryMuscles,
                              secondaryMuscles: routineInsights.secondaryMuscles,
                            })
                          }
                          className="group relative shrink-0 rounded-2xl cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                        >
                          <MuscleDiagram
                            compact
                            primaryMuscles={routineInsights.primaryMuscles}
                            secondaryMuscles={routineInsights.secondaryMuscles}
                          />
                          <span
                            aria-hidden="true"
                            className="absolute bottom-1 right-1 h-5 w-5 rounded-full bg-white/95 dark:bg-kaizen-surface/95 border border-slate-200 dark:border-white/[0.12] text-emerald-800 dark:text-emerald-300 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform"
                          >
                            <ZoomIn className="h-3 w-3" />
                          </span>
                        </button>
                      </div>
                    )}

                    {groupedPlans.length > 0 && (
                      <div className="rounded-xl bg-slate-50/80 dark:bg-kaizen-inset/70 border border-slate-200/80 dark:border-white/[0.06] p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            Weekly Fractional Sets
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            1.0 direct · 0.5 indirect
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {computeFractionalWeeklyVolume(
                            groupedPlans,
                            getExerciseById,
                            'Intermediate'
                          ).map((mv) => (
                            <span
                              key={mv.muscleGroup}
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border tabular-nums ${
                                mv.status === 'high'
                                  ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/35 text-amber-900 dark:text-amber-300'
                                  : mv.status === 'low'
                                    ? 'bg-white dark:bg-kaizen-surface border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                                    : 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                              }`}
                            >
                              {mv.muscleGroup} {mv.fractionalSets}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      {groupedPlans.map((p) => {
                        const rowKey = `${routine.id}:${p.id}`;
                        const isExpanded = expandedRoutinePlanKeys.includes(rowKey);
                        return (
                          <div
                            key={p.id}
                            className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 overflow-hidden"
                          >
                            <div className="flex items-center justify-between gap-2 px-3 py-2">
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                onClick={() => toggleRoutinePlanExpanded(rowKey)}
                                className="flex-1 min-w-0 flex items-center gap-2 text-left"
                              >
                                <ChevronDown
                                  className={`h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                                    isExpanded ? 'rotate-180 text-emerald-700 dark:text-emerald-400' : ''
                                  }`}
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                    {p.name}
                                  </div>
                                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                    {p.scheduledDays.length > 0 ? p.scheduledDays.join(', ') : 'Unscheduled'} · {p.exercises.length} ex
                                  </div>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => onStartWorkout(p.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink text-[11px] font-bold shrink-0"
                              >
                                <Play className="h-3 w-3 fill-current" />
                                Start
                              </button>
                            </div>
                            {isExpanded && (
                              <div className="border-t border-slate-200/70 dark:border-slate-800/80 px-3 py-2 space-y-1.5">
                                {p.exercises.length === 0 ? (
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    No exercises in this plan yet.
                                  </p>
                                ) : (
                                  <ul className="space-y-1.5">
                                    {p.exercises.map((pe) => {
                                      const exObj = getExerciseById(pe.exerciseId);
                                      return (
                                        <li
                                          key={pe.id}
                                          className="flex items-center justify-between gap-2 text-[11px]"
                                        >
                                          <span className="text-slate-700 dark:text-slate-200 truncate flex-1 min-w-0">
                                            {exObj?.name ?? 'Exercise'}
                                          </span>
                                          <span className="text-slate-500 dark:text-slate-400 font-medium tabular-nums shrink-0">
                                            {pe.sets} × {pe.reps}
                                            {pe.weight !== undefined ? ` · ${pe.weight}${settings.weightUnit}` : ''}
                                          </span>
                                          <button
                                            type="button"
                                            aria-label={`Swap ${exObj?.name ?? 'exercise'} in ${p.name}`}
                                            title="Swap exercise"
                                            onClick={() =>
                                              setRoutineSwapTarget({
                                                planId: p.id,
                                                plannedExerciseId: pe.id,
                                                currentExerciseId: pe.exerciseId,
                                                muscleGroup: exObj?.muscleGroup ?? 'Chest',
                                              })
                                            }
                                            className="h-6 w-6 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-kaizen-surface text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0 hover:border-emerald-500/50"
                                          >
                                            <ArrowLeftRight className="h-3 w-3" />
                                          </button>
                                        </li>
                                      );
                                    })}
                                  </ul>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                      <button
                        type="button"
                        aria-label={`Edit ${routine.name}`}
                        onClick={() => {
                          setEditingRoutineId(routine.id);
                          setRoutineName(routine.name);
                          setRoutineDesc(routine.description ?? '');
                          setRoutinePlanIds([...routine.planIds]);
                          setShowRoutineForm(true);
                        }}
                        className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${routine.name}`}
                        onClick={() => {
                          deleteRoutine(routine.id);
                          showToast('Routine deleted.');
                        }}
                        className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 hover:text-rose-500 inline-flex items-center gap-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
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
              <div className="rounded-3xl border border-emerald-300/80 dark:border-emerald-400/25 bg-gradient-to-br from-emerald-50 via-white to-emerald-100/50 dark:from-[#122019] dark:via-kaizen-surface dark:to-[#0C1411] p-4 space-y-3 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink">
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
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[42px] kaizen-glow-cta transition-all"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Start Day {enrolledProgress.nextDayNumber}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetOpenProgramId(enrolledProgram.id)}
                    className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-full bg-white dark:bg-kaizen-elevated border border-emerald-300 dark:border-white/[0.1] text-emerald-900 dark:text-emerald-300 text-xs font-bold min-h-[42px] transition-colors"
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
                const allProgramExercises = program.templates.flatMap(
                  (t) => t.exercises
                );
                const progInsights =
                  allProgramExercises.length > 0
                    ? analyzePlanInsights(
                        {
                          name: program.name,
                          exercises: allProgramExercises,
                        },
                        getExerciseById
                      )
                    : null;

                return (
                  <div
                    key={program.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSetOpenProgramId(program.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSetOpenProgramId(program.id);
                      }
                    }}
                    className={`w-full text-left bg-white dark:bg-kaizen-surface border rounded-2xl p-4 space-y-2.5 shadow-xs transition-colors hover:border-emerald-500/50 cursor-pointer ${
                      isActive
                        ? 'border-emerald-500/70 dark:border-emerald-400/40'
                        : 'border-slate-200 dark:border-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1.5">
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
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {program.description}
                        </p>
                        {progInsights && progInsights.primaryMuscles.length > 0 && (
                          <div className="flex items-center gap-1 flex-wrap pt-0.5">
                            {progInsights.primaryMuscles.slice(0, 4).map((m) => (
                              <span
                                key={m}
                                className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/25"
                              >
                                {TARGET_MUSCLE_LABELS[m]}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                        {progInsights && progInsights.primaryMuscles.length > 0 && (
                          <button
                            type="button"
                            aria-label={`Zoom target muscles for ${program.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setZoomTarget({
                                title: program.name,
                                subtitle: `${program.daysPerWeek} days/wk · ${progress.totalWorkoutDays} workouts · 30 Days`,
                                classification: progInsights.classification,
                                intensity: progInsights.intensity,
                                primaryMuscles: progInsights.primaryMuscles,
                                secondaryMuscles: progInsights.secondaryMuscles,
                              });
                            }}
                            className="group relative shrink-0 rounded-2xl cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                          >
                            <MuscleDiagram
                              compact
                              primaryMuscles={progInsights.primaryMuscles}
                              secondaryMuscles={progInsights.secondaryMuscles}
                            />
                            <span
                              aria-hidden="true"
                              className="absolute bottom-1 right-1 h-5 w-5 rounded-full bg-white/95 dark:bg-kaizen-surface/95 border border-slate-200 dark:border-white/[0.12] text-emerald-800 dark:text-emerald-300 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform"
                            >
                              <ZoomIn className="h-3 w-3" />
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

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
                  </div>
                );
              })}
            </div>
          </div>
        ))}

      <Suspense fallback={null}>
        {generatorOpen && (
          <PlanGeneratorModal
            isOpen={generatorOpen}
            defaultOutputMode={generatorDefaultMode}
            onClose={() => setGeneratorOpen(false)}
            onSavedWeeklySplit={(count) => {
              handleSetSubTab('plans');
              showToast(`Saved ${count} generated workout plan${count === 1 ? '' : 's'}!`);
            }}
            onSavedRoutine={(routineName, planCount) => {
              handleSetSubTab('routines');
              showToast(`Compiled ${planCount} plan${planCount === 1 ? '' : 's'} into "${routineName}"!`);
            }}
            onSavedProgram={(programId) => {
              handleSetSubTab('programs');
              handleSetOpenProgramId(programId);
              showToast('Created & started your 30-Day Program!');
            }}
          />
        )}
      </Suspense>
      {routineSwapTarget && (
        <ExercisePickerModal
          exercises={exercises}
          alreadyAddedIds={
            plans
              .find((pl) => pl.id === routineSwapTarget.planId)
              ?.exercises.map((e) => e.exerciseId) ?? []
          }
          swapMode={{
            currentExerciseId: routineSwapTarget.currentExerciseId,
            muscleGroup: routineSwapTarget.muscleGroup,
          }}
          onSwapSelect={(newExerciseId) => {
            swapPlanExercise(
              routineSwapTarget.planId,
              routineSwapTarget.plannedExerciseId,
              newExerciseId
            );
            const nextName = getExerciseById(newExerciseId)?.name ?? 'exercise';
            showToast(`Swapped to ${nextName}.`);
            setRoutineSwapTarget(null);
          }}
          onAdd={() => {}}
          onClose={() => setRoutineSwapTarget(null)}
        />
      )}
      <MuscleZoomModal
        isOpen={Boolean(zoomTarget)}
        onClose={() => setZoomTarget(null)}
        title={zoomTarget?.title ?? ''}
        subtitle={zoomTarget?.subtitle}
        classification={zoomTarget?.classification}
        intensity={zoomTarget?.intensity}
        primaryMuscles={zoomTarget?.primaryMuscles ?? []}
        secondaryMuscles={zoomTarget?.secondaryMuscles ?? []}
      />
      {shareModal && (
        <PlanShareModal
          mode={shareModal.mode}
          plan={shareModal.mode === 'export' ? shareModal.plan : null}
          exercises={exercises}
          existingPlans={plans}
          onClose={() => setShareModal(null)}
          onImported={(importedPlan, newCustomExercises) => {
            const res = importSharedPlan(importedPlan, newCustomExercises);
            if (res.ok) {
              const exNote =
                res.addedExercisesCount && res.addedExercisesCount > 0
                  ? ` (+${res.addedExercisesCount} custom exercise${res.addedExercisesCount === 1 ? '' : 's'})`
                  : '';
              showToast(`Imported "${res.planName}"${exNote}.`);
            } else {
              showToast(res.error ?? 'Could not import plan.');
            }
          }}
        />
      )}
    </div>
  );
};
