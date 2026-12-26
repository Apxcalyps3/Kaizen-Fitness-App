import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Search, Trash2, X } from 'lucide-react';
import { ExerciseFormGif } from '../components/ExerciseFormGif';
import { MuscleDiagram } from '../components/MuscleDiagram';
import { useFitnessStore } from '../store/useFitnessStore';
import type {
  Difficulty,
  Equipment,
  Exercise,
  MuscleGroup,
  StyleFilter,
  TargetMuscle,
  TrainingStyle,
} from '../types/workout';
import {
  DIFFICULTIES,
  EQUIPMENT_LIST,
  MUSCLE_GROUPS,
  STYLE_FILTERS,
  TARGET_MUSCLES,
  TARGET_MUSCLE_LABELS,
  TRAINING_STYLES,
} from '../types/workout';

function matchesStyleFilter(ex: Exercise, filter: StyleFilter): boolean {
  if (filter === 'All') return true;
  if (filter === 'Bodyweight') return ex.equipment === 'Bodyweight';
  if (filter === 'Equipment') return ex.equipment !== 'Bodyweight';
  return ex.trainingStyle === filter;
}

function difficultyBadgeClass(diff: Difficulty): string {
  switch (diff) {
    case 'Beginner':
      return 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30';
    case 'Intermediate':
      return 'bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30';
    case 'Advanced':
      return 'bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-500/35';
  }
}

export const ExercisesPage: React.FC = () => {
  const { exercises, addCustomExercise, deleteCustomExercise } = useFitnessStore();
  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<MuscleGroup | 'All'>('All');
  const [selectedStyle, setSelectedStyle] = useState<StyleFilter>('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty | 'All'>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState<MuscleGroup>('Chest');
  const [newEquipment, setNewEquipment] = useState<Equipment>('Dumbbell');
  const [newStyle, setNewStyle] = useState<TrainingStyle>('Strength');
  const [newDifficulty, setNewDifficulty] = useState<Difficulty>('Intermediate');
  const [newTip, setNewTip] = useState('');
  const [newGifUrl, setNewGifUrl] = useState('');
  const [newPrimary, setNewPrimary] = useState<TargetMuscle[]>(['chest']);
  const [newSecondary, setNewSecondary] = useState<TargetMuscle[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (selectedGroup !== 'All' && ex.muscleGroup !== selectedGroup) return false;
      if (!matchesStyleFilter(ex, selectedStyle)) return false;
      if (selectedDifficulty !== 'All' && ex.difficulty !== selectedDifficulty) {
        return false;
      }
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        ex.trainingStyle.toLowerCase().includes(q) ||
        ex.difficulty.toLowerCase().includes(q) ||
        (ex.baseMovement?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [exercises, search, selectedGroup, selectedStyle, selectedDifficulty]);

  const togglePrimary = (muscle: TargetMuscle) => {
    setNewPrimary((prev) =>
      prev.includes(muscle) ? prev.filter((m) => m !== muscle) : [...prev, muscle]
    );
    setNewSecondary((prev) => prev.filter((m) => m !== muscle));
  };

  const toggleSecondary = (muscle: TargetMuscle) => {
    if (newPrimary.includes(muscle)) return;
    setNewSecondary((prev) =>
      prev.includes(muscle) ? prev.filter((m) => m !== muscle) : [...prev, muscle]
    );
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setFormError('Please enter an exercise name.');
      return;
    }
    addCustomExercise({
      name: newName,
      muscleGroup: newGroup,
      equipment: newEquipment,
      trainingStyle: newStyle,
      difficulty: newDifficulty,
      formTip: newTip,
      primaryMuscles: newPrimary,
      secondaryMuscles: newSecondary,
      formGifUrl: newGifUrl || undefined,
    });
    setNewName('');
    setNewGroup('Chest');
    setNewEquipment('Dumbbell');
    setNewStyle('Strength');
    setNewDifficulty('Intermediate');
    setNewTip('');
    setNewGifUrl('');
    setNewPrimary(['chest']);
    setNewSecondary([]);
    setFormError(null);
    setModalOpen(false);
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Exercise Library
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filtered.length === exercises.length
              ? `${exercises.length} exercises with demos & muscle maps`
              : `Showing ${filtered.length} of ${exercises.length} exercises`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-bold min-h-[44px] shrink-0 shadow-xs"
        >
          <Plus className="h-4 w-4" />
          Custom
        </button>
      </div>

      <div className="relative">
        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, movement (squat, row, plank)..."
          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 shadow-xs"
        />
      </div>

      <div className="space-y-2">
        {/* Style / Gear filter chips */}
        <div
          aria-label="Filter by training style or gear"
          className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        >
          {STYLE_FILTERS.map((style) => {
            const active = selectedStyle === style;
            return (
              <button
                key={style}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedStyle(style)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-emerald-700/40'
                }`}
              >
                {style}
              </button>
            );
          })}
        </div>

        {/* Difficulty filter chips */}
        <div
          aria-label="Filter by difficulty"
          className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        >
          {(['All', ...DIFFICULTIES] as const).map((diff) => {
            const active = selectedDifficulty === diff;
            return (
              <button
                key={diff}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedDifficulty(diff)}
                className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                  active
                    ? 'bg-emerald-900 dark:bg-emerald-500 text-white border-emerald-900 dark:border-emerald-500'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-emerald-700/40'
                }`}
              >
                {diff}
              </button>
            );
          })}
        </div>

        {/* Muscle group filter chips */}
        <div
          aria-label="Filter by muscle group"
          className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1"
        >
          {(['All', ...MUSCLE_GROUPS] as const).map((group) => {
            const active = selectedGroup === group;
            return (
              <button
                key={group}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedGroup(group)}
                className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                  active
                    ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 border-emerald-700 dark:border-emerald-500 font-semibold'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {group}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No exercises match your filters.
          </div>
        ) : (
          filtered.map((ex) => {
            const isExpanded = expandedId === ex.id;
            return (
              <div
                key={ex.id}
                className={`bg-white dark:bg-slate-900 border rounded-2xl overflow-hidden shadow-xs transition-colors ${
                  isExpanded
                    ? 'border-emerald-700/60 dark:border-emerald-500/60'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="p-3 flex items-center gap-3">
                  <ExerciseFormGif
                    src={ex.formGifUrl}
                    alt={ex.name}
                    size="thumbnail"
                  />
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedId(isExpanded ? null : ex.id)}
                    className="flex-1 min-w-0 text-left flex items-center justify-between gap-2 min-h-[60px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {ex.name}
                        </span>
                        {ex.isCustom && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40 font-semibold shrink-0">
                            Custom
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300 font-semibold">
                          {ex.muscleGroup}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-medium">
                          {ex.trainingStyle}
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-md border font-semibold ${difficultyBadgeClass(
                            ex.difficulty
                          )}`}
                        >
                          {ex.difficulty}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {ex.equipment}
                        </span>
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-emerald-800 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="px-3.5 pb-3.5 pt-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-3">
                    <MuscleDiagram
                      primaryMuscles={ex.primaryMuscles}
                      secondaryMuscles={ex.secondaryMuscles}
                    />

                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                      <span className="text-[11px] uppercase tracking-wider text-emerald-900 dark:text-emerald-300 font-semibold">
                        Form Tip
                      </span>
                      <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                        {ex.formTip}
                      </p>
                    </div>

                    {ex.isCustom && (
                      <button
                        type="button"
                        onClick={() => deleteCustomExercise(ex.id)}
                        className="inline-flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 font-medium py-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete custom exercise
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm">
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Add Custom Exercise"
            onSubmit={handleAddCustom}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl p-4 pb-safe space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Custom Exercise
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label
                htmlFor="custom-ex-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Exercise Name *
              </label>
              <input
                id="custom-ex-name"
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="e.g., Planche Lean"
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
              />
              {formError && <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{formError}</p>}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="custom-ex-group"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Muscle Group
                </label>
                <select
                  id="custom-ex-group"
                  value={newGroup}
                  onChange={(e) => setNewGroup(e.target.value as MuscleGroup)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
                >
                  {MUSCLE_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="custom-ex-eq"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Equipment
                </label>
                <select
                  id="custom-ex-eq"
                  value={newEquipment}
                  onChange={(e) => setNewEquipment(e.target.value as Equipment)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
                >
                  {EQUIPMENT_LIST.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="custom-ex-style"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Style
                </label>
                <select
                  id="custom-ex-style"
                  value={newStyle}
                  onChange={(e) => setNewStyle(e.target.value as TrainingStyle)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
                >
                  {TRAINING_STYLES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="custom-ex-diff"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Difficulty
                </label>
                <select
                  id="custom-ex-diff"
                  value={newDifficulty}
                  onChange={(e) => setNewDifficulty(e.target.value as Difficulty)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Primary Muscles
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TARGET_MUSCLES.map((m) => {
                  const active = newPrimary.includes(m);
                  return (
                    <button
                      key={`pm-${m}`}
                      type="button"
                      onClick={() => togglePrimary(m)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                        active
                          ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-600'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {TARGET_MUSCLE_LABELS[m]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Secondary Muscles (optional)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TARGET_MUSCLES.map((m) => {
                  const isPrimary = newPrimary.includes(m);
                  const active = newSecondary.includes(m);
                  return (
                    <button
                      key={`sm-${m}`}
                      type="button"
                      disabled={isPrimary}
                      onClick={() => toggleSecondary(m)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                        isPrimary
                          ? 'bg-slate-100 dark:bg-slate-900 text-slate-300 dark:text-slate-600 border-slate-100 dark:border-slate-800 cursor-not-allowed'
                          : active
                            ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-500/40'
                            : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      {TARGET_MUSCLE_LABELS[m]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="custom-ex-gif"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Form GIF URL (optional)
              </label>
              <input
                id="custom-ex-gif"
                type="url"
                value={newGifUrl}
                onChange={(e) => setNewGifUrl(e.target.value)}
                placeholder="https://example.com/demo.gif"
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
              />
            </div>

            <div>
              <label
                htmlFor="custom-ex-tip"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Form Tip (optional)
              </label>
              <textarea
                id="custom-ex-tip"
                rows={2}
                value={newTip}
                onChange={(e) => setNewTip(e.target.value)}
                placeholder="Brief cue for good technique..."
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex-1 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[46px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-[1.5] py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-bold min-h-[46px]"
              >
                Add Exercise
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
