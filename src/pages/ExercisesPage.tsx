import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Globe,
  Plus,
  Search,
  Star,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { ExerciseFormGif } from '../components/ExerciseFormGif';
import { MuscleDiagram } from '../components/MuscleDiagram';
import { OnlineCatalogModal } from '../components/OnlineCatalogModal';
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
import { computeExerciseStats, findSimilarExercises } from '../utils/exerciseStats';
import { exportExerciseLibraryToJson } from '../utils/planShare';

function matchesStyleFilter(
  ex: Exercise,
  filter: StyleFilter,
  favoriteSet: Set<string>
): boolean {
  if (filter === 'All') return true;
  if (filter === 'Favorites') return favoriteSet.has(ex.id);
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

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export const ExercisesPage: React.FC = () => {
  const {
    exercises,
    plans,
    logs,
    settings,
    favoriteExerciseIds,
    toggleFavoriteExercise,
    addCustomExercise,
    updateCustomExercise,
    deleteCustomExercise,
    addExerciseToPlan,
  } = useFitnessStore();

  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<MuscleGroup | 'All'>('All');
  const [selectedStyle, setSelectedStyle] = useState<StyleFilter>('All');
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | 'All'>('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty | 'All'>('All');
  const [selectedTarget, setSelectedTarget] = useState<TargetMuscle | 'All'>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Add-to-Plan modal state
  const [addToPlanExercise, setAddToPlanExercise] = useState<Exercise | null>(null);

  // Online Catalog modal state
  const [onlineCatalogOpen, setOnlineCatalogOpen] = useState(false);
  const [onlineCatalogQuery, setOnlineCatalogQuery] = useState('');

  // Add / Edit Custom Exercise modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState<MuscleGroup>('Chest');
  const [newEquipment, setNewEquipment] = useState<Equipment>('Dumbbell');
  const [newStyle, setNewStyle] = useState<TrainingStyle>('Strength');
  const [newDifficulty, setNewDifficulty] = useState<Difficulty>('Intermediate');
  const [newBaseMovement, setNewBaseMovement] = useState('');
  const [newTip, setNewTip] = useState('');
  const [newStepsText, setNewStepsText] = useState('');
  const [newCommonMistake, setNewCommonMistake] = useState('');
  const [newGifUrl, setNewGifUrl] = useState('');
  const [newPrimary, setNewPrimary] = useState<TargetMuscle[]>(['chest']);
  const [newSecondary, setNewSecondary] = useState<TargetMuscle[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const favoriteSet = useMemo(
    () => new Set(favoriteExerciseIds),
    [favoriteExerciseIds]
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = exercises.filter((ex) => {
      if (selectedGroup !== 'All' && ex.muscleGroup !== selectedGroup) return false;
      if (!matchesStyleFilter(ex, selectedStyle, favoriteSet)) return false;
      if (selectedEquipment !== 'All' && ex.equipment !== selectedEquipment) {
        return false;
      }
      if (selectedDifficulty !== 'All' && ex.difficulty !== selectedDifficulty) {
        return false;
      }
      if (selectedTarget !== 'All') {
        const hitsTarget =
          ex.primaryMuscles.includes(selectedTarget) ||
          (ex.secondaryMuscles?.includes(selectedTarget) ?? false);
        if (!hitsTarget) return false;
      }
      if (!q) return true;
      const matchesTargetLabel = [...ex.primaryMuscles, ...(ex.secondaryMuscles ?? [])].some(
        (m) => TARGET_MUSCLE_LABELS[m].toLowerCase().includes(q)
      );
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().includes(q) ||
        ex.trainingStyle.toLowerCase().includes(q) ||
        ex.difficulty.toLowerCase().includes(q) ||
        (ex.baseMovement?.toLowerCase().includes(q) ?? false) ||
        matchesTargetLabel
      );
    });

    // Pin favorited exercises to the top
    const favs: Exercise[] = [];
    const rest: Exercise[] = [];
    for (const ex of list) {
      if (favoriteSet.has(ex.id)) favs.push(ex);
      else rest.push(ex);
    }
    favs.sort((a, b) => a.name.localeCompare(b.name));
    rest.sort((a, b) => a.name.localeCompare(b.name));
    return [...favs, ...rest];
  }, [
    exercises,
    search,
    selectedGroup,
    selectedStyle,
    selectedEquipment,
    selectedDifficulty,
    selectedTarget,
    favoriteSet,
  ]);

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

  const openCreateModal = () => {
    setEditingId(null);
    setNewName('');
    setNewGroup('Chest');
    setNewEquipment('Dumbbell');
    setNewStyle('Strength');
    setNewDifficulty('Intermediate');
    setNewBaseMovement('');
    setNewTip('');
    setNewStepsText('');
    setNewCommonMistake('');
    setNewGifUrl('');
    setNewPrimary(['chest']);
    setNewSecondary([]);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (ex: Exercise) => {
    setEditingId(ex.id);
    setNewName(ex.name);
    setNewGroup(ex.muscleGroup);
    setNewEquipment(ex.equipment);
    setNewStyle(ex.trainingStyle);
    setNewDifficulty(ex.difficulty);
    setNewBaseMovement(ex.baseMovement ?? '');
    setNewTip(ex.formTip);
    setNewStepsText((ex.steps ?? []).join('\n'));
    setNewCommonMistake(ex.commonMistake ?? '');
    setNewGifUrl(ex.formGifUrl ?? '');
    setNewPrimary([...ex.primaryMuscles]);
    setNewSecondary(ex.secondaryMuscles ? [...ex.secondaryMuscles] : []);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setFormError('Please enter an exercise name.');
      return;
    }
    const parsedSteps = newStepsText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const payload = {
      name: newName,
      muscleGroup: newGroup,
      equipment: newEquipment,
      trainingStyle: newStyle,
      difficulty: newDifficulty,
      baseMovement: newBaseMovement || undefined,
      formTip: newTip,
      steps: parsedSteps.length > 0 ? parsedSteps : undefined,
      commonMistake: newCommonMistake || undefined,
      primaryMuscles: newPrimary,
      secondaryMuscles: newSecondary,
      formGifUrl: newGifUrl || undefined,
    };

    if (editingId) {
      updateCustomExercise(editingId, payload);
      showToast(`Updated "${newName.trim()}"`);
    } else {
      addCustomExercise(payload);
      showToast(`Added "${newName.trim()}"`);
    }

    setModalOpen(false);
    setEditingId(null);
  };

  const handleJumpToExercise = (target: Exercise) => {
    const isCurrentlyVisible = filtered.some((ex) => ex.id === target.id);
    if (!isCurrentlyVisible) {
      setSearch('');
      setSelectedGroup('All');
      setSelectedStyle('All');
      setSelectedEquipment('All');
      setSelectedDifficulty('All');
      setSelectedTarget('All');
    }
    setExpandedId(target.id);
    window.setTimeout(() => {
      document
        .getElementById(`exercise-card-${target.id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleAddToPlan = (planId: string, planName: string) => {
    if (!addToPlanExercise) return;
    addExerciseToPlan(planId, addToPlanExercise.id);
    showToast(`Added ${addToPlanExercise.name} to ${planName}`);
    setAddToPlanExercise(null);
  };

  const handleExportLibrary = () => {
    const res = exportExerciseLibraryToJson(exercises);
    const blob = new Blob([res.json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = res.filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${res.totalCount} exercises (${res.filename}).`);
  };

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white leading-tight">
            Exercise Library
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filtered.length === exercises.length
              ? `${exercises.length} exercises with demos, PRs & guides`
              : `Showing ${filtered.length} of ${exercises.length} exercises`}
          </p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleExportLibrary}
            aria-label="Export exercise library"
            title="Export exercise library (.json)"
            className="h-[42px] w-[42px] rounded-full bg-white dark:bg-[#151B19] hover:bg-emerald-50 dark:hover:bg-emerald-500/15 border border-slate-200 dark:border-white/[0.1] text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0 transition-colors"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setOnlineCatalogQuery('');
              setOnlineCatalogOpen(true);
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-white dark:bg-[#151B19] hover:bg-emerald-50 dark:hover:bg-emerald-500/15 border border-slate-200 dark:border-white/[0.1] text-emerald-800 dark:text-emerald-300 text-xs font-bold min-h-[42px] shrink-0 transition-colors"
          >
            <Globe className="h-3.5 w-3.5" />
            Online
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-sm font-extrabold min-h-[42px] shrink-0 kaizen-glow-cta transition-all"
          >
            <Plus className="h-4 w-4" />
            Custom
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="px-3 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/40 text-xs font-semibold text-emerald-900 dark:text-emerald-300"
        >
          {toast}
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, movement (squat, row, plank)..."
          className="w-full bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-full pl-9 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-400 shadow-xs"
        />
      </div>

      {/* Multi-Facet Filters */}
      <div className="space-y-2">
        {/* Style / Gear / Favorites filter chips */}
        <div className="relative">
          <div
            aria-label="Filter by training style or gear"
            className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5 pr-6"
          >
            {STYLE_FILTERS.map((style) => {
              const active = selectedStyle === style;
              return (
                <button
                  key={style}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedStyle(style)}
                  className={`shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink border-emerald-800 dark:border-emerald-400 font-bold'
                      : 'bg-white dark:bg-kaizen-surface text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/[0.07] hover:border-emerald-700/40'
                  }`}
                >
                  {style === 'Favorites' && (
                    <Star
                      className={`h-3 w-3 ${
                        active ? 'fill-amber-300 text-amber-300' : 'text-amber-500'
                      }`}
                    />
                  )}
                  {style}
                  {style === 'Favorites' && favoriteExerciseIds.length > 0 && (
                    <span className="text-[10px] opacity-80">
                      ({favoriteExerciseIds.length})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-kaizen-canvas to-transparent"
          />
        </div>

        {/* Equipment, Difficulty & Target Muscle dropdowns */}
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Filter by equipment"
            value={selectedEquipment}
            onChange={(e) => setSelectedEquipment(e.target.value as Equipment | 'All')}
            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 shadow-xs"
          >
            <option value="All">All Equipment</option>
            {EQUIPMENT_LIST.map((eq) => (
              <option key={eq} value={eq}>
                {eq}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by difficulty"
            value={selectedDifficulty}
            onChange={(e) => setSelectedDifficulty(e.target.value as Difficulty | 'All')}
            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 shadow-xs"
          >
            <option value="All">All Difficulties</option>
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <div className="col-span-2 flex items-center gap-2">
            <select
              aria-label="Filter by target muscle"
              value={selectedTarget}
              onChange={(e) => setSelectedTarget(e.target.value as TargetMuscle | 'All')}
              className="flex-1 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500 shadow-xs"
            >
              <option value="All">All Target Muscles</option>
              {TARGET_MUSCLES.map((m) => (
                <option key={m} value={m}>
                  {TARGET_MUSCLE_LABELS[m]}
                </option>
              ))}
            </select>
            {(selectedEquipment !== 'All' ||
              selectedDifficulty !== 'All' ||
              selectedTarget !== 'All' ||
              selectedGroup !== 'All' ||
              selectedStyle !== 'All' ||
              search.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedGroup('All');
                  setSelectedStyle('All');
                  setSelectedEquipment('All');
                  setSelectedDifficulty('All');
                  setSelectedTarget('All');
                }}
                className="shrink-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-kaizen-elevated text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-emerald-700/50 hover:text-emerald-800 dark:hover:text-emerald-300"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Muscle group filter chips */}
        <div className="relative">
          <div
            aria-label="Filter by muscle group"
            className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 pr-6"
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
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-kaizen-canvas to-transparent"
          />
        </div>
      </div>

      {/* Exercise Cards */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {selectedStyle === 'Favorites'
              ? 'No favorite exercises yet. Tap the star icon on any exercise to pin it here.'
              : 'No exercises match your filters.'}
            {selectedStyle !== 'Favorites' && (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => {
                    setOnlineCatalogQuery(search.trim());
                    setOnlineCatalogOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold transition-colors"
                >
                  <Globe className="h-3.5 w-3.5" />
                  Search Online Catalog
                </button>
              </div>
            )}
          </div>
        ) : (
          filtered.map((ex) => {
            const isExpanded = expandedId === ex.id;
            const isFav = favoriteSet.has(ex.id);
            const stats = isExpanded ? computeExerciseStats(ex.id, logs) : null;
            const similar = isExpanded ? findSimilarExercises(ex, exercises, 6) : [];

            return (
              <div
                key={ex.id}
                id={`exercise-card-${ex.id}`}
                style={{
                  contentVisibility: 'auto',
                  containIntrinsicSize: 'auto 88px',
                }}
                className={`bg-white dark:bg-kaizen-surface border rounded-2xl overflow-hidden shadow-xs transition-colors ${
                  isExpanded
                    ? 'border-emerald-700/70 dark:border-emerald-400/50'
                    : 'border-slate-200 dark:border-white/[0.07]'
                }`}
              >
                <div className="p-3 flex items-center gap-2.5">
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
                      <div className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                        {ex.name}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        {ex.isCustom && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40 font-semibold shrink-0">
                            Custom
                          </span>
                        )}
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300 font-semibold">
                          {ex.muscleGroup}
                        </span>
                        {ex.trainingStyle !== ex.muscleGroup && (
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-md border font-medium ${
                              ex.trainingStyle === 'Mobility'
                                ? 'bg-sky-50 dark:bg-sky-500/10 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-500/30'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {ex.trainingStyle}
                          </span>
                        )}
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-md border font-semibold ${difficultyBadgeClass(
                            ex.difficulty
                          )}`}
                        >
                          {ex.difficulty}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100/80 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/[0.07] font-medium">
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

                  <button
                    type="button"
                    aria-label={isFav ? `Unfavorite ${ex.name}` : `Favorite ${ex.name}`}
                    aria-pressed={isFav}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavoriteExercise(ex.id);
                    }}
                    className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        isFav
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  </button>
                </div>

                {isExpanded && stats && (
                  <div className="px-3.5 pb-3.5 pt-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-3">
                    <MuscleDiagram
                      primaryMuscles={ex.primaryMuscles}
                      secondaryMuscles={ex.secondaryMuscles}
                    />

                    {/* Personal Records Mini-Card */}
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-emerald-900 dark:text-emerald-300 font-semibold">
                        <Trophy className="h-3.5 w-3.5" />
                        Personal Records
                      </div>
                      {stats.totalCompletedSets === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No sessions logged yet
                        </p>
                      ) : (
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-2">
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              Best Weight
                            </div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                              {stats.bestWeight !== undefined
                                ? `${stats.bestWeight} ${settings.weightUnit}`
                                : 'BW'}
                            </div>
                          </div>
                          <div className="bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 rounded-lg p-2">
                            <div className="text-[10px] text-emerald-900 dark:text-emerald-300">
                              Best Set
                            </div>
                            <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200 mt-0.5 tabular-nums">
                              {stats.bestSet
                                ? stats.bestSet.weight !== undefined
                                  ? `${stats.bestSet.weight}×${stats.bestSet.reps}`
                                  : `${stats.bestSet.rawReps} reps`
                                : '—'}
                            </div>
                          </div>
                          <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-2">
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              Last Trained
                            </div>
                            <div className="text-[11px] font-bold text-slate-900 dark:text-white mt-0.5">
                              {stats.lastTrainedAt
                                ? formatShortDate(stats.lastTrainedAt)
                                : '—'}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* How to Perform */}
                    {ex.steps && ex.steps.length > 0 && (
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-1.5">
                        <span className="text-[11px] uppercase tracking-wider text-emerald-900 dark:text-emerald-300 font-semibold">
                          How to Perform
                        </span>
                        <ol className="list-decimal list-inside space-y-1 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          {ex.steps.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {/* Common Mistake */}
                    {ex.commonMistake && (
                      <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl p-3 flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                          <span className="font-bold">Watch out for: </span>
                          {ex.commonMistake}
                        </p>
                      </div>
                    )}

                    {/* Form Tip */}
                    {ex.formTip && (
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                        <span className="text-[11px] uppercase tracking-wider text-emerald-900 dark:text-emerald-300 font-semibold">
                          Form Tip
                        </span>
                        <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                          {ex.formTip}
                        </p>
                      </div>
                    )}

                    {/* Similar / Variations */}
                    {similar.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                          Similar / Variations
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {similar.map((sim) => (
                            <button
                              key={sim.id}
                              type="button"
                              onClick={() => handleJumpToExercise(sim)}
                              className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-700 dark:hover:border-emerald-500 hover:text-emerald-900 dark:hover:text-emerald-300 transition-colors"
                            >
                              {sim.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="flex items-center gap-2 pt-1 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setAddToPlanExercise(ex)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold min-h-[40px]"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        + Add to Plan
                      </button>

                      {ex.isCustom && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(ex)}
                            className="inline-flex items-center gap-1 py-2.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-700 dark:hover:border-emerald-500 min-h-[40px]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${ex.name}`}
                            onClick={() => {
                              deleteCustomExercise(ex.id);
                              setExpandedId(null);
                            }}
                            className="inline-flex items-center gap-1 py-2.5 px-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 text-xs font-semibold text-rose-700 dark:text-rose-300 min-h-[40px]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add to Plan Modal */}
      {addToPlanExercise && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setAddToPlanExercise(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add to Plan"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl p-4 pb-safe space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Add to Plan
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {addToPlanExercise.name} · 3 sets × 10 reps
                </p>
              </div>
              <button
                type="button"
                aria-label="Close plan selector"
                onClick={() => setAddToPlanExercise(null)}
                className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {plans.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                No workout plans yet. Create a plan on the Plans tab first.
              </p>
            ) : (
              <div className="space-y-2 max-h-[50dvh] overflow-y-auto">
                {plans.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => handleAddToPlan(plan.id, plan.name)}
                    className="w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-emerald-700 dark:hover:border-emerald-500 flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {plan.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {plan.exercises.length} exercise
                        {plan.exercises.length === 1 ? '' : 's'}
                      </div>
                    </div>
                    <Plus className="h-4 w-4 text-emerald-800 dark:text-emerald-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Create / Edit Custom Exercise Modal */}
      {modalOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm">
          <form
            role="dialog"
            aria-modal="true"
            aria-label={editingId ? 'Edit Custom Exercise' : 'Add Custom Exercise'}
            onSubmit={handleSaveCustom}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingId ? 'Edit Custom Exercise' : 'Custom Exercise'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingId(null);
                }}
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
              {formError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  {formError}
                </p>
              )}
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
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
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
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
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
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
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
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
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
              <label
                htmlFor="custom-ex-base"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Base Movement (optional, for variations)
              </label>
              <input
                id="custom-ex-base"
                type="text"
                value={newBaseMovement}
                onChange={(e) => setNewBaseMovement(e.target.value)}
                placeholder="e.g., Squat, Bench Press, Push-Up"
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
              />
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
                htmlFor="custom-ex-steps"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Execution Steps (optional, one per line)
              </label>
              <textarea
                id="custom-ex-steps"
                rows={3}
                value={newStepsText}
                onChange={(e) => setNewStepsText(e.target.value)}
                placeholder={'Set up with braced core\nLower with control\nDrive back up smoothly'}
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="custom-ex-mistake"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Common Mistake (optional)
              </label>
              <input
                id="custom-ex-mistake"
                type="text"
                value={newCommonMistake}
                onChange={(e) => setNewCommonMistake(e.target.value)}
                placeholder="e.g., Arching lower back under fatigue"
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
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
                className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-800 dark:focus:border-emerald-500"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingId(null);
                }}
                className="flex-1 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[46px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-[1.5] py-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-bold min-h-[46px]"
              >
                {editingId ? 'Save Changes' : 'Add Exercise'}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
      {/* Online Exercise Catalog Modal */}
      <OnlineCatalogModal
        open={onlineCatalogOpen}
        initialQuery={onlineCatalogQuery}
        existingExercises={exercises}
        onClose={() => setOnlineCatalogOpen(false)}
        onImport={(input) => {
          addCustomExercise(input);
          showToast(`Imported "${input.name}"`);
        }}
      />
    </div>
  );
};
