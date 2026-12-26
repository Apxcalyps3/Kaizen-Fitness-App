import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import type {
  Difficulty,
  Exercise,
  MuscleGroup,
  StyleFilter,
} from '../types/workout';
import {
  DIFFICULTIES,
  MUSCLE_GROUPS,
  STYLE_FILTERS,
} from '../types/workout';

interface ExercisePickerModalProps {
  exercises: Exercise[];
  alreadyAddedIds: string[];
  onAdd: (selectedIds: string[]) => void;
  onClose: () => void;
}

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

export const ExercisePickerModal: React.FC<ExercisePickerModalProps> = ({
  exercises,
  alreadyAddedIds,
  onAdd,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<MuscleGroup | 'All'>('All');
  const [selectedStyle, setSelectedStyle] = useState<StyleFilter>('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty | 'All'>('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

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

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirm = () => {
    if (selectedIds.length === 0) return;
    onAdd(selectedIds);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add Exercises"
        className="w-full max-w-md h-[88dvh] sm:h-[80dvh] bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Add Exercises
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {filtered.length} matching · tap to select
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            className="h-10 w-10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 pt-3 pb-2 space-y-2 border-b border-slate-200 dark:border-slate-800">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, base movement (e.g. squat)..."
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950"
            />
          </div>

          {/* Style / Gear filter */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {STYLE_FILTERS.map((style) => {
              const active = selectedStyle === style;
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() => setSelectedStyle(style)}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-emerald-700/40'
                  }`}
                >
                  {style}
                </button>
              );
            })}
          </div>

          {/* Difficulty filter */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(['All', ...DIFFICULTIES] as const).map((diff) => {
              const active = selectedDifficulty === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setSelectedDifficulty(diff)}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                    active
                      ? 'bg-emerald-900 dark:bg-emerald-500 text-white border-emerald-900 dark:border-emerald-500'
                      : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {diff}
                </button>
              );
            })}
          </div>

          {/* Muscle Group filter */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(['All', ...MUSCLE_GROUPS] as const).map((group) => {
              const active = selectedGroup === group;
              return (
                <button
                  key={group}
                  type="button"
                  onClick={() => setSelectedGroup(group)}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                    active
                      ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 border-emerald-700 dark:border-emerald-500 font-semibold'
                      : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {group}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 bg-slate-50 dark:bg-slate-950/60">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-500 dark:text-slate-400">
              No exercises match your search.
            </div>
          ) : (
            filtered.map((ex) => {
              const isSelected = selectedIds.includes(ex.id);
              const isAlreadyInPlan = alreadyAddedIds.includes(ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => toggleSelect(ex.id)}
                  className={`w-full text-left p-3 rounded-2xl border flex items-center justify-between gap-3 transition-colors min-h-[60px] ${
                    isSelected
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-700 dark:border-emerald-500'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-xs'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {ex.name}
                      </span>
                      {isAlreadyInPlan && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0">
                          In plan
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
                    </div>
                  </div>

                  <div
                    className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                      isSelected
                        ? 'bg-emerald-800 dark:bg-emerald-600 border-emerald-800 dark:border-emerald-600 text-white'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-400'
                    }`}
                  >
                    {isSelected ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pb-safe flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[46px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={selectedIds.length === 0}
            className="flex-[1.6] py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 text-white text-sm font-bold min-h-[46px] transition-colors"
          >
            {selectedIds.length === 0
              ? 'Select Exercises'
              : `Add ${selectedIds.length} Exercise${selectedIds.length > 1 ? 's' : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
};
