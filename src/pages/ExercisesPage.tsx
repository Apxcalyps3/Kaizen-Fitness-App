import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Search, Trash2, X } from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import type { Equipment, MuscleGroup } from '../types/workout';
import { EQUIPMENT_LIST, MUSCLE_GROUPS } from '../types/workout';

export const ExercisesPage: React.FC = () => {
  const { exercises, addCustomExercise, deleteCustomExercise } = useFitnessStore();
  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<MuscleGroup | 'All'>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState<MuscleGroup>('Chest');
  const [newEquipment, setNewEquipment] = useState<Equipment>('Dumbbell');
  const [newTip, setNewTip] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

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
      formTip: newTip,
    });
    setNewName('');
    setNewGroup('Chest');
    setNewEquipment('Dumbbell');
    setNewTip('');
    setFormError(null);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Exercise Library</h2>
          <p className="text-xs text-slate-400">
            {exercises.length} exercises available
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold min-h-[44px] shrink-0"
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
          placeholder="Search exercises or equipment..."
          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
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
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              {group}
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
            No exercises match your filter.
          </div>
        ) : (
          filtered.map((ex) => {
            const isExpanded = expandedId === ex.id;
            return (
              <div
                key={ex.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : ex.id)}
                  className="w-full text-left p-3.5 flex items-center justify-between gap-3 min-h-[60px]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white truncate">
                        {ex.name}
                      </span>
                      {ex.isCustom && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-medium shrink-0">
                          Custom
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-emerald-300 font-medium">
                        {ex.muscleGroup}
                      </span>
                      <span className="text-[11px] text-slate-400">{ex.equipment}</span>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                  )}
                </button>

                {isExpanded && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-800/80 bg-slate-950/50 space-y-2.5">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                        Form Tip
                      </span>
                      <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                        {ex.formTip}
                      </p>
                    </div>
                    {ex.isCustom && (
                      <button
                        type="button"
                        onClick={() => deleteCustomExercise(ex.id)}
                        className="inline-flex items-center gap-1.5 text-xs text-rose-400 hover:text-rose-300 font-medium py-1"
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
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm">
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Add Custom Exercise"
            onSubmit={handleAddCustom}
            className="w-full max-w-md bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl p-4 pb-safe space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="text-base font-bold text-white">Custom Exercise</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label
                htmlFor="custom-ex-name"
                className="block text-xs font-medium text-slate-300 mb-1"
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
                placeholder="e.g., Bulgarian Split Squat"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
              {formError && <p className="text-xs text-rose-400 mt-1">{formError}</p>}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="custom-ex-group"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Muscle Group
                </label>
                <select
                  id="custom-ex-group"
                  value={newGroup}
                  onChange={(e) => setNewGroup(e.target.value as MuscleGroup)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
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
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Equipment
                </label>
                <select
                  id="custom-ex-eq"
                  value={newEquipment}
                  onChange={(e) => setNewEquipment(e.target.value as Equipment)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {EQUIPMENT_LIST.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="custom-ex-tip"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Form Tip (optional)
              </label>
              <textarea
                id="custom-ex-tip"
                rows={2}
                value={newTip}
                onChange={(e) => setNewTip(e.target.value)}
                placeholder="Brief cue for good technique..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex-1 py-3 rounded-xl border border-slate-700 text-sm font-medium text-slate-200 hover:bg-slate-800 min-h-[46px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-[1.5] py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold min-h-[46px]"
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
