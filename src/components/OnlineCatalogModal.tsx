import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  ChevronUp,
  CloudOff,
  Globe,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { MuscleDiagram } from './MuscleDiagram';
import type { AddCustomExerciseInput } from '../store/useFitnessStore';
import type { Exercise, MuscleGroup } from '../types/workout';
import { MUSCLE_GROUPS } from '../types/workout';
import { resolvePublicAssetUrl } from '../utils/assetUrl';
import {
  fetchOnlineCatalog,
  isExerciseAlreadyAdded,
  searchCatalog,
  type OnlineCatalogItem,
} from '../utils/exerciseCatalog';

const GIF_EMERALD_FILTER = 'hue-rotate(150deg) saturate(0.9) contrast(1.08)';

interface OnlineCatalogModalProps {
  open: boolean;
  initialQuery?: string;
  existingExercises: Exercise[];
  onClose: () => void;
  onImport: (input: AddCustomExerciseInput) => void;
}

export const OnlineCatalogModal: React.FC<OnlineCatalogModalProps> = ({
  open,
  initialQuery = '',
  existingExercises,
  onClose,
  onImport,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup | 'All'>('All');
  const [items, setItems] = useState<OnlineCatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importedIds, setImportedIds] = useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadCatalog = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchOnlineCatalog();
    if (res.ok) {
      setItems(res.items);
    } else {
      setError(res.error);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!open) {
      setExpandedId(null);
      return;
    }
    setQuery(initialQuery);
    setExpandedId(null);
    void loadCatalog();
  }, [open, initialQuery]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const { results, totalMatches } = useMemo(
    () => searchCatalog(items, query, muscleGroup, 25),
    [items, query, muscleGroup]
  );

  if (!open || typeof document === 'undefined') return null;

  const handleImport = (item: OnlineCatalogItem) => {
    onImport(item.mapped);
    setImportedIds((prev) => {
      const next = new Set(prev);
      next.add(item.catalogId);
      return next;
    });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search Online Exercise Catalog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-[88dvh] sm:h-[82dvh] flex flex-col bg-white dark:bg-[#0F1412] border-t sm:border border-slate-200 dark:border-white/[0.08] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3 border-b border-slate-200 dark:border-white/[0.07] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center text-emerald-800 dark:text-emerald-400 shrink-0">
              <Globe className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Online Exercise Catalog
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {items.length > 0
                  ? `${items.length.toLocaleString()} exercises · 1-tap import`
                  : 'Browse & import exercises on demand'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close online catalog"
            onClick={onClose}
            className="h-9 w-9 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search & Body-Part Filter */}
        <div className="px-4 pt-3 pb-2.5 space-y-2.5 border-b border-slate-200/80 dark:border-white/[0.06] shrink-0">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search online catalog (e.g. cable fly, squat)..."
              aria-label="Search online catalog"
              className="w-full bg-slate-50 dark:bg-[#151B19] border border-slate-200 dark:border-white/[0.08] rounded-xl pl-9 pr-8 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-400"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear online search"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {(['All', ...MUSCLE_GROUPS] as const).map((group) => {
              const active = muscleGroup === group;
              return (
                <button
                  key={group}
                  type="button"
                  onClick={() => setMuscleGroup(group)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-colors shrink-0 ${
                    active
                      ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink border-emerald-800 dark:border-emerald-500'
                      : 'bg-white dark:bg-[#151B19] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/[0.08] hover:border-emerald-400/50'
                  }`}
                >
                  {group}
                </button>
              );
            })}
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto px-4 py-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-2">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2.5 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-700 dark:text-emerald-400" />
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Loading online exercise catalog...
              </p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-10 px-4 text-center rounded-2xl bg-slate-50 dark:bg-[#151B19] border border-slate-200 dark:border-white/[0.07] gap-3">
              <div className="h-11 w-11 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center text-amber-700 dark:text-amber-400">
                <CloudOff className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void loadCatalog()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-bold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          ) : results.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500 dark:text-slate-400">
              No online exercises match "{query}".
            </div>
          ) : (
            <>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 pb-0.5">
                {totalMatches > results.length
                  ? `Showing top ${results.length} of ${totalMatches.toLocaleString()} matches — refine search to narrow`
                  : `${totalMatches.toLocaleString()} match${totalMatches === 1 ? '' : 'es'}`}
              </p>
              {results.map((item) => {
                const alreadyAdded =
                  importedIds.has(item.catalogId) ||
                  isExerciseAlreadyAdded(item.mapped.name, existingExercises);
                const isExpanded = expandedId === item.catalogId;
                return (
                  <div
                    key={item.catalogId}
                    className={`rounded-2xl bg-white dark:bg-kaizen-surface border overflow-hidden transition-colors ${
                      isExpanded
                        ? 'border-emerald-700/70 dark:border-emerald-400/50'
                        : 'border-slate-200 dark:border-white/[0.07]'
                    }`}
                  >
                    <div className="p-2.5 flex items-center gap-2.5">
                      <div className="h-14 w-14 rounded-xl bg-white border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                        {item.mapped.formGifUrl ? (
                          <img
                            src={resolvePublicAssetUrl(item.mapped.formGifUrl)}
                            alt={`${item.mapped.name} preview`}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            style={
                              /\.gif(\?|$)/i.test(item.mapped.formGifUrl)
                                ? { filter: GIF_EMERALD_FILTER }
                                : undefined
                            }
                            className={`max-h-full max-w-full ${
                              /\.gif(\?|$)/i.test(item.mapped.formGifUrl)
                                ? 'object-contain'
                                : 'h-full w-full object-cover'
                            }`}
                          />
                        ) : (
                          <Globe className="h-5 w-5 text-slate-400" />
                        )}
                      </div>

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedId(isExpanded ? null : item.catalogId)
                        }
                        className="flex-1 min-w-0 text-left flex items-center justify-between gap-1.5 min-h-[52px]"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {item.mapped.name}
                          </div>
                          <div className="flex items-center gap-1 mt-1 flex-wrap">
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300 font-semibold">
                              {item.mapped.muscleGroup}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 font-medium">
                              {item.mapped.equipment}
                            </span>
                          </div>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                        )}
                      </button>

                      {alreadyAdded ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-300 text-[11px] font-bold shrink-0">
                          <Check className="h-3.5 w-3.5" />
                          Added
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleImport(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-[11px] font-extrabold min-h-[34px] shrink-0 transition-colors"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Import
                        </button>
                      )}
                    </div>

                    {isExpanded && (
                      <div className="border-t border-slate-200 dark:border-white/[0.07] px-3 pb-3 pt-2.5 space-y-2.5 bg-slate-50/70 dark:bg-kaizen-inset">
                        <MuscleDiagram
                          primaryMuscles={item.mapped.primaryMuscles ?? []}
                          secondaryMuscles={item.mapped.secondaryMuscles}
                        />
                        <div className="rounded-xl bg-white dark:bg-kaizen-surface border border-slate-200/80 dark:border-white/[0.07] p-3 space-y-1.5">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                            How to Perform
                          </h4>
                          {item.mapped.steps && item.mapped.steps.length > 0 ? (
                            <ol className="list-decimal list-inside space-y-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                              {item.mapped.steps.map((step, idx) => (
                                <li key={idx}>{step}</li>
                              ))}
                            </ol>
                          ) : (
                            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                              {item.mapped.formTip}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
