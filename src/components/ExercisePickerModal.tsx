import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import type { Exercise, MuscleGroup } from '../types/workout';
import { MUSCLE_GROUPS } from '../types/workout';

interface ExercisePickerModalProps {
  exercises: Exercise[];
  alreadyAddedIds: string[];
  onAdd: (selectedIds: string[]) => void;
  onClose: () => void;
}

export const ExercisePickerModal: React.FC<ExercisePickerModalProps> = ({
  exercises,
  alreadyAddedIds,
  onAdd,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<MuscleGroup | 'All'>('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (selectedGroup !== 'All' && ex.muscleGroup !== selectedGroup) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q)
      );
    });
  }, [exercises, search, selectedGroup]);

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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add Exercises"
        className="w-full max-w-md h-[88dvh] sm:h-[80dvh] bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-white">Add Exercises</h2>
            <p className="text-xs text-slate-400">
              Tap one or more exercises to add to your plan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            className="h-10 w-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 pt-3 pb-2 space-y-3 border-b border-slate-800/80">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search exercises or equipment..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {(['All', ...MUSCLE_GROUPS] as const).map((group) => {
              const active = selectedGroup === group;
              return (
                <button
                  key={group}
                  type="button"
                  onClick={() => setSelectedGroup(group)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {group}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-400">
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
                      ? 'bg-emerald-500/10 border-emerald-500/60'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white truncate">
                        {ex.name}
                      </span>
                      {isAlreadyInPlan && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 shrink-0">
                          In plan
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-emerald-300 font-medium">
                        {ex.muscleGroup}
                      </span>
                      <span className="text-[11px] text-slate-400">{ex.equipment}</span>
                    </div>
                  </div>

                  <div
                    className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                      isSelected
                        ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                        : 'border-slate-700 text-slate-400'
                    }`}
                  >
                    {isSelected ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="p-4 border-t border-slate-800 bg-slate-900 pb-safe flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-xl border border-slate-700 text-sm font-medium text-slate-200 hover:bg-slate-800 min-h-[46px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={selectedIds.length === 0}
            className="flex-[1.6] py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-sm font-bold min-h-[46px] transition-colors"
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
