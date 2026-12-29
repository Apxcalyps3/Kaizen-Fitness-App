import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUp,
  Link2,
  Minus,
  Plus,
  Save,
  Trash2,
  Unlink2,
} from 'lucide-react';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import { useFitnessStore } from '../store/useFitnessStore';
import type { PlannedExercise, SetStyle } from '../types/workout';
import {
  DAYS_OF_WEEK,
  REST_PRESETS,
  SET_STYLES,
  SET_STYLE_LABELS,
} from '../types/workout';
import { generateId } from '../utils/feedback';
import {
  assignGroupLabels,
  linkAdjacentExercises,
  normalizeExerciseGroups,
  unlinkExerciseFromGroup,
} from '../utils/workoutStructure';

interface PlanEditorPageProps {
  planId?: string;
  onCancel: () => void;
  onSaved: () => void;
}

const STYLE_HINTS: Partial<Record<SetStyle, string>> = {
  dropset: 'Use "+ Drop" during the workout to add immediate drop sets without rest.',
  pyramid: 'Comma-separated targets (e.g., 12, 10, 8) pre-fill each set row.',
  amrap: 'Last set is tagged AMRAP — log max clean reps completed.',
  timed: 'Runs a countdown work timer before starting rest.',
};

export const PlanEditorPage: React.FC<PlanEditorPageProps> = ({
  planId,
  onCancel,
  onSaved,
}) => {
  const {
    exercises,
    plans,
    settings,
    getExerciseById,
    createPlan,
    updatePlan,
  } = useFitnessStore();

  const existingPlan = planId ? plans.find((p) => p.id === planId) : undefined;

  const [name, setName] = useState(existingPlan?.name ?? '');
  const [description, setDescription] = useState(existingPlan?.description ?? '');
  const [scheduledDays, setScheduledDays] = useState<string[]>(
    existingPlan?.scheduledDays ?? []
  );
  const [plannedExercises, setPlannedExercises] = useState<PlannedExercise[]>(
    existingPlan?.exercises.map((pe) => ({ ...pe })) ?? []
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [swapTarget, setSwapTarget] = useState<{
    entryId: string;
    currentExerciseId: string;
    muscleGroup: NonNullable<ReturnType<typeof getExerciseById>>['muscleGroup'];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const blocks = useMemo(
    () => assignGroupLabels(plannedExercises),
    [plannedExercises]
  );

  const toggleDay = (day: string) => {
    setScheduledDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleAddExercises = (exerciseIds: string[]) => {
    const newEntries: PlannedExercise[] = exerciseIds.map((exerciseId) => ({
      id: generateId('pe'),
      exerciseId,
      sets: 3,
      reps: '10',
      restSeconds: settings.defaultRestSeconds,
    }));
    setPlannedExercises((prev) => [...prev, ...newEntries]);
  };

  const updateEntry = (id: string, patch: Partial<PlannedExercise>) => {
    setPlannedExercises((prev) =>
      prev.map((pe) => (pe.id === id ? { ...pe, ...patch } : pe))
    );
  };

  const handleSetStyleChange = (pe: PlannedExercise, nextStyle: SetStyle) => {
    const patch: Partial<PlannedExercise> = {
      setStyle: nextStyle === 'standard' ? undefined : nextStyle,
    };
    if (nextStyle === 'pyramid' && !pe.reps.includes(',')) {
      patch.reps = '12, 10, 8';
    } else if (nextStyle === 'timed') {
      const work = pe.workSeconds ?? 40;
      patch.workSeconds = work;
      patch.reps = `${work}s`;
    } else if (nextStyle === 'amrap' && pe.reps.trim() === '10') {
      patch.reps = 'AMRAP';
      patch.workSeconds = undefined;
    } else {
      patch.workSeconds = undefined;
    }
    updateEntry(pe.id, patch);
  };

  const removeEntry = (id: string) => {
    setPlannedExercises((prev) =>
      normalizeExerciseGroups(prev.filter((pe) => pe.id !== id))
    );
  };

  const moveEntry = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= plannedExercises.length) return;
    setPlannedExercises((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return normalizeExerciseGroups(copy);
    });
  };

  const handleLinkNext = (index: number) => {
    setPlannedExercises((prev) => linkAdjacentExercises(prev, index, index + 1));
  };

  const handleUnlink = (index: number) => {
    setPlannedExercises((prev) => unlinkExerciseFromGroup(prev, index));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a plan name.');
      return;
    }
    setError(null);
    const payload = {
      name,
      description,
      scheduledDays,
      exercises: normalizeExerciseGroups(plannedExercises),
    };
    if (existingPlan) {
      updatePlan(existingPlan.id, payload);
    } else {
      createPlan(payload);
    }
    onSaved();
  };

  const renderExerciseCard = (
    pe: PlannedExercise,
    idx: number,
    options?: { subLabel?: string; inGroup?: boolean }
  ) => {
    const ex = getExerciseById(pe.exerciseId);
    const activeStyle: SetStyle = pe.setStyle ?? 'standard';
    const hint = STYLE_HINTS[activeStyle];

    return (
      <div
        key={pe.id}
        className={`bg-white dark:bg-slate-900 border rounded-2xl p-3.5 space-y-3 ${
          options?.inGroup
            ? 'border-slate-200 dark:border-slate-800'
            : 'border-slate-200 dark:border-slate-800 shadow-xs'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {options?.subLabel ? (
                <span className="text-[11px] font-extrabold px-1.5 py-0.5 rounded-md bg-emerald-800 dark:bg-emerald-600 text-white shrink-0">
                  {options.subLabel}
                </span>
              ) : (
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-400 shrink-0">
                  #{idx + 1}
                </span>
              )}
              <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {ex?.name ?? 'Unknown Exercise'}
              </h4>
            </div>
            {ex && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {ex.muscleGroup} · {ex.equipment}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {options?.inGroup && (
              <button
                type="button"
                onClick={() => handleUnlink(idx)}
                aria-label={`Unlink ${ex?.name ?? 'exercise'} from group`}
                title="Unlink"
                className="h-8 px-2 rounded-lg border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 flex items-center gap-1 text-[10px] font-bold"
              >
                <Unlink2 className="h-3.5 w-3.5" />
                Unlink
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setSwapTarget({
                  entryId: pe.id,
                  currentExerciseId: pe.exerciseId,
                  muscleGroup: ex?.muscleGroup ?? 'Chest',
                })
              }
              aria-label={`Swap ${ex?.name ?? 'exercise'}`}
              title="Swap exercise"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 flex items-center justify-center"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => moveEntry(idx, -1)}
              disabled={idx === 0}
              aria-label="Move exercise up"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => moveEntry(idx, 1)}
              disabled={idx === plannedExercises.length - 1}
              aria-label="Move exercise down"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => removeEntry(pe.id)}
              aria-label="Remove exercise"
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-300 dark:hover:border-rose-500/40 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center justify-center"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Set Style Selector */}
        <div className="space-y-1.5">
          <div className="flex gap-1 overflow-x-auto no-scrollbar pb-0.5">
            {SET_STYLES.map((st) => {
              const active = activeStyle === st;
              return (
                <button
                  key={st}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSetStyleChange(pe, st)}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-emerald-700/40'
                  }`}
                >
                  {SET_STYLE_LABELS[st]}
                </button>
              );
            })}
          </div>
          {hint && (
            <p className="text-[11px] text-emerald-900 dark:text-emerald-300/90 bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 rounded-lg px-2.5 py-1.5">
              {hint}
            </p>
          )}
        </div>

        {/* Sets / Reps or Work / Weight */}
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[11px] text-slate-500 dark:text-slate-400 font-medium mb-1">
              Sets
            </label>
            <div className="flex items-center bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <button
                type="button"
                aria-label={`Decrease sets for ${ex?.name ?? 'exercise'}`}
                onClick={() =>
                  updateEntry(pe.id, { sets: Math.max(1, pe.sets - 1) })
                }
                className="h-10 w-8 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 shrink-0"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input
                type="number"
                min={1}
                max={20}
                aria-label={`Sets for ${ex?.name ?? 'exercise'}`}
                value={pe.sets}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  updateEntry(pe.id, {
                    sets: Number.isNaN(val) ? 1 : Math.max(1, Math.min(20, val)),
                  });
                }}
                className="w-full text-center bg-transparent text-sm font-semibold text-slate-900 dark:text-white focus:outline-none min-w-0"
              />
              <button
                type="button"
                aria-label={`Increase sets for ${ex?.name ?? 'exercise'}`}
                onClick={() =>
                  updateEntry(pe.id, { sets: Math.min(20, pe.sets + 1) })
                }
                className="h-10 w-8 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {activeStyle === 'timed' ? (
            <div>
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 font-medium mb-1">
                Work (sec)
              </label>
              <input
                type="number"
                min={5}
                max={600}
                step={5}
                aria-label={`Work seconds for ${ex?.name ?? 'exercise'}`}
                value={pe.workSeconds ?? 40}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  const safe = Number.isNaN(val) ? 40 : Math.max(5, Math.min(600, val));
                  updateEntry(pe.id, { workSeconds: safe, reps: `${safe}s` });
                }}
                className="w-full h-10 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 text-center text-sm font-semibold text-emerald-900 dark:text-emerald-300 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
              />
            </div>
          ) : (
            <div>
              <label className="block text-[11px] text-slate-500 dark:text-slate-400 font-medium mb-1">
                {activeStyle === 'pyramid' ? 'Reps (csv)' : 'Reps / Time'}
              </label>
              <input
                type="text"
                aria-label={`Reps for ${ex?.name ?? 'exercise'}`}
                value={pe.reps}
                onChange={(e) => updateEntry(pe.id, { reps: e.target.value })}
                placeholder={activeStyle === 'pyramid' ? '12, 10, 8' : '8-12'}
                className="w-full h-10 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 text-center text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] text-slate-500 dark:text-slate-400 font-medium mb-1">
              Weight ({settings.weightUnit})
            </label>
            <input
              type="number"
              min={0}
              step="0.5"
              aria-label={`Weight for ${ex?.name ?? 'exercise'}`}
              value={pe.weight ?? ''}
              onChange={(e) => {
                const raw = e.target.value;
                updateEntry(pe.id, {
                  weight: raw === '' ? undefined : Math.max(0, Number(raw)),
                });
              }}
              placeholder="BW"
              className="w-full h-10 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 text-center text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
            />
          </div>
        </div>

        {/* Rest Time */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {options?.inGroup ? 'Round Rest Time' : 'Rest Time'}
            </span>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={0}
                max={600}
                step={5}
                aria-label={`Rest seconds for ${ex?.name ?? 'exercise'}`}
                value={pe.restSeconds}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  updateEntry(pe.id, {
                    restSeconds: Number.isNaN(val) ? 0 : Math.max(0, Math.min(600, val)),
                  });
                }}
                className="w-16 h-7 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-center text-xs font-semibold text-emerald-900 dark:text-emerald-300 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
              />
              <span className="text-[11px] text-slate-500 dark:text-slate-400">sec</span>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {REST_PRESETS.map((preset) => {
              const active = pe.restSeconds === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateEntry(pe.id, { restSeconds: preset })}
                  className={`py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-emerald-100 dark:bg-emerald-500/20 border-emerald-700 dark:border-emerald-500 text-emerald-900 dark:text-emerald-200'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {preset}s
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white min-h-[44px] px-2 -ml-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          {existingPlan ? 'Edit Plan' : 'New Workout Plan'}
        </h2>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-bold min-h-[44px]"
        >
          <Save className="h-4 w-4" />
          Save
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs">
        <div>
          <label
            htmlFor="plan-name"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
          >
            {existingPlan ? 'Plan Name (Rename)' : 'Plan Name'} *
          </label>
          <input
            id="plan-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g., Push Day, Full Body A"
            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
          />
          {error && <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{error}</p>}
        </div>

        <div>
          <label
            htmlFor="plan-desc"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
          >
            Notes / Description (optional)
          </label>
          <input
            id="plan-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Focus on progressive overload..."
            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
          />
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Scheduled Days
          </span>
          <div className="grid grid-cols-7 gap-1.5">
            {DAYS_OF_WEEK.map((day) => {
              const active = scheduledDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`py-2 rounded-xl text-xs font-semibold border min-h-[40px] transition-colors ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Exercises ({plannedExercises.length})
          </h3>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-xs font-semibold min-h-[40px]"
          >
            <Plus className="h-4 w-4" />
            Add Exercise
          </button>
        </div>

        {plannedExercises.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-6 text-center space-y-2">
            <p className="text-sm text-slate-700 dark:text-slate-300 font-medium">
              No exercises added yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tap "Add Exercise" to pick movements, link supersets, and set styles.
            </p>
          </div>
        ) : (
          blocks.map((block, bIdx) => {
            const lastIndexInBlock =
              block.kind === 'group'
                ? block.members[block.members.length - 1].index
                : block.index;
            const hasNextExercise = lastIndexInBlock < plannedExercises.length - 1;
            const nextLinkLabel =
              block.kind === 'group' ? 'Add Next to Circuit' : 'Link Superset';

            return (
              <div key={block.kind === 'group' ? block.groupId : block.item.id} className="space-y-2">
                {block.kind === 'group' ? (
                  <div className="bg-emerald-50/40 dark:bg-emerald-950/25 border border-emerald-300/70 dark:border-emerald-700/60 border-l-4 border-l-emerald-800 dark:border-l-emerald-500 rounded-2xl p-2.5 space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                        <Link2 className="h-3.5 w-3.5" />
                        {block.label}
                      </span>
                      <span className="text-[10px] font-medium text-emerald-800/80 dark:text-emerald-400/80">
                        {block.members.length} exercises · rest after round
                      </span>
                    </div>
                    {block.members.map((m) =>
                      renderExerciseCard(m.item, m.index, {
                        subLabel: m.subLabel,
                        inGroup: true,
                      })
                    )}
                  </div>
                ) : (
                  renderExerciseCard(block.item, block.index)
                )}

                {hasNextExercise && bIdx < blocks.length - 1 && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => handleLinkNext(lastIndexInBlock)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-dashed border-emerald-700/50 dark:border-emerald-500/40 bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 text-[10px] font-bold text-emerald-800 dark:text-emerald-300 transition-colors"
                    >
                      <Link2 className="h-3 w-3" />
                      {nextLinkLabel}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}

        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="w-full py-3 rounded-2xl border border-dashed border-emerald-700/60 dark:border-emerald-500/50 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 text-sm font-semibold inline-flex items-center justify-center gap-1.5 min-h-[48px]"
        >
          <Plus className="h-4 w-4" />
          Add Exercise
        </button>
      </div>

      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[48px]"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="flex-[1.5] py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-bold min-h-[48px]"
        >
          {existingPlan ? 'Save Changes' : 'Create Plan'}
        </button>
      </div>

      {pickerOpen && (
        <ExercisePickerModal
          exercises={exercises}
          alreadyAddedIds={plannedExercises.map((pe) => pe.exerciseId)}
          onAdd={handleAddExercises}
          onClose={() => setPickerOpen(false)}
        />
      )}

      {swapTarget && (
        <ExercisePickerModal
          exercises={exercises}
          alreadyAddedIds={plannedExercises.map((pe) => pe.exerciseId)}
          swapMode={{
            currentExerciseId: swapTarget.currentExerciseId,
            muscleGroup: swapTarget.muscleGroup,
          }}
          onSwapSelect={(newExerciseId) => {
            setPlannedExercises((prev) =>
              prev.map((pe) =>
                pe.id === swapTarget.entryId
                  ? { ...pe, exerciseId: newExerciseId }
                  : pe
              )
            );
            setSwapTarget(null);
          }}
          onAdd={() => {}}
          onClose={() => setSwapTarget(null)}
        />
      )}
    </form>
  );
};
