import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Download,
  FileJson,
  Share2,
  Upload,
  X,
} from 'lucide-react';
import type { Exercise, WorkoutPlan } from '../types/workout';
import {
  buildImportPlanTemplate,
  exportPlanToJson,
  parseImportedPlanJson,
} from '../utils/planShare';

interface PlanShareModalProps {
  mode: 'export' | 'import';
  plan?: WorkoutPlan | null;
  exercises: Exercise[];
  existingPlans: WorkoutPlan[];
  onClose: () => void;
  onImported: (plan: WorkoutPlan, customExercises: Exercise[]) => void;
}

export const PlanShareModal: React.FC<PlanShareModalProps> = ({
  mode,
  plan,
  exercises,
  existingPlans,
  onClose,
  onImported,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawJson, setRawJson] = useState('');
  const [copied, setCopied] = useState(false);
  const [templateCopied, setTemplateCopied] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const exportData = useMemo(() => {
    if (mode !== 'export' || !plan) return null;
    return exportPlanToJson(plan, exercises);
  }, [mode, plan, exercises]);

  const totalExportSets = useMemo(() => {
    if (!plan) return 0;
    return plan.exercises.reduce((sum, pe) => sum + pe.sets, 0);
  }, [plan]);

  const parsedImport = useMemo(() => {
    if (mode !== 'import' || !rawJson.trim()) return null;
    return parseImportedPlanJson(rawJson, exercises, existingPlans);
  }, [mode, rawJson, exercises, existingPlans]);

  const totalImportSets = useMemo(() => {
    if (!parsedImport || !parsedImport.ok) return 0;
    return parsedImport.plan.exercises.reduce((sum, pe) => sum + pe.sets, 0);
  }, [parsedImport]);

  const handleDownloadJson = () => {
    if (!exportData) return;
    const blob = new Blob([exportData.json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportData.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTemplate = () => {
    const template = buildImportPlanTemplate();
    const blob = new Blob([template.json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = template.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyTemplate = async () => {
    const template = buildImportPlanTemplate();
    try {
      await navigator.clipboard.writeText(template.json);
      setTemplateCopied(true);
      window.setTimeout(() => setTemplateCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in insecure contexts
    }
  };

  const handleCopyJson = async () => {
    if (!exportData) return;
    try {
      await navigator.clipboard.writeText(exportData.json);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in insecure contexts
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);
    try {
      const text = await file.text();
      setRawJson(text);
    } catch {
      setFileError('Could not read the selected file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmImport = () => {
    if (!parsedImport || !parsedImport.ok) return;
    onImported(parsedImport.plan, parsedImport.newCustomExercises);
    onClose();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'export' ? 'Export Plan' : 'Import Plan'}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.08] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 flex items-center justify-center shrink-0">
              {mode === 'export' ? (
                <Share2 className="h-4 w-4 text-emerald-800 dark:text-emerald-300" />
              ) : (
                <Upload className="h-4 w-4 text-emerald-800 dark:text-emerald-300" />
              )}
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {mode === 'export' ? 'Export Workout Plan' : 'Import Workout Plan'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close plan share modal"
            onClick={onClose}
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] space-y-3.5">
          {mode === 'export' && plan && exportData && (
            <>
              <div className="rounded-2xl bg-emerald-50/70 dark:bg-kaizen-inset border border-emerald-200/80 dark:border-emerald-500/25 p-3.5 space-y-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FileJson className="h-4 w-4 text-emerald-800 dark:text-emerald-400 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {plan.name}
                  </h3>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center pt-1">
                  <div className="rounded-xl bg-white/90 dark:bg-kaizen-surface border border-slate-200/80 dark:border-white/[0.07] py-2 px-1">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {plan.exercises.length}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      Exercises
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/90 dark:bg-kaizen-surface border border-slate-200/80 dark:border-white/[0.07] py-2 px-1">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {totalExportSets}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      Total Sets
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/90 dark:bg-kaizen-surface border border-slate-200/80 dark:border-white/[0.07] py-2 px-1">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {exportData.customExercisesCount}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      Custom Ex.
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug pt-0.5">
                  Bundles this plan and any custom exercises it uses in a portable offline JSON file (<span className="font-mono text-[10px]">{exportData.filename}</span>).
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[44px] transition-colors"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  Download .json
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyJson()}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full border border-slate-300 dark:border-white/[0.12] bg-slate-50 dark:bg-kaizen-inset hover:border-emerald-500/50 text-slate-800 dark:text-white text-xs font-bold min-h-[44px] transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 shrink-0" />
                      Copy JSON
                    </>
                  )}
                </button>
              </div>
            </>
          )}

          {mode === 'import' && (
            <>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-emerald-500/60 dark:border-emerald-400/50 bg-emerald-50/60 dark:bg-emerald-500/10 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 text-xs font-bold min-h-[44px] transition-colors"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  Upload .json File
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {fileError && (
                  <p role="alert" className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                    {fileError}
                  </p>
                )}

                <div className="rounded-xl bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.07] px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Need a template?
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleDownloadTemplate}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-kaizen-cta-ink text-[10px] font-bold min-h-[28px] transition-colors"
                    >
                      <Download className="h-3 w-3 shrink-0" />
                      Download Template
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyTemplate()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-kaizen-surface hover:border-emerald-500/50 text-slate-700 dark:text-slate-200 text-[10px] font-bold min-h-[28px] transition-colors"
                    >
                      {templateCopied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-700 dark:text-emerald-400 shrink-0" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 shrink-0" />
                          Copy Template
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="kaizen-plan-import-json"
                  className="text-[11px] font-bold text-slate-700 dark:text-slate-300"
                >
                  Or paste plan JSON
                </label>
                <textarea
                  id="kaizen-plan-import-json"
                  rows={5}
                  value={rawJson}
                  onChange={(e) => setRawJson(e.target.value)}
                  placeholder='{"type": "kaizen-plan", "schemaVersion": 1, ...}'
                  className="w-full bg-slate-50 dark:bg-kaizen-inset border border-slate-200 dark:border-white/[0.08] rounded-xl px-3 py-2 text-[11px] font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-400 resize-none"
                />
              </div>

              {parsedImport && !parsedImport.ok && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300"
                >
                  {parsedImport.error}
                </div>
              )}

              {parsedImport && parsedImport.ok && (
                <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-500/12 border border-emerald-300 dark:border-emerald-500/35 p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Ready to Import
                    </span>
                    <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      {parsedImport.plan.exercises.length} ex · {totalImportSets} sets
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {parsedImport.plan.name}
                  </div>
                  {parsedImport.renamedFrom && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      Renamed from &ldquo;{parsedImport.renamedFrom}&rdquo; to avoid overwriting your existing plan.
                    </p>
                  )}
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {parsedImport.newCustomExercises.length > 0
                      ? `Adds ${parsedImport.newCustomExercises.length} new custom exercise${parsedImport.newCustomExercises.length === 1 ? '' : 's'}.`
                      : parsedImport.reusedCustomExercisesCount > 0
                        ? `Matches ${parsedImport.reusedCustomExercisesCount} existing custom exercise${parsedImport.reusedCustomExercisesCount === 1 ? '' : 's'} (no duplicates).`
                        : 'Uses built-in exercises only.'}
                  </p>
                </div>
              )}

              <button
                type="button"
                disabled={!parsedImport || !parsedImport.ok}
                onClick={handleConfirmImport}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-500 dark:hover:bg-emerald-400 disabled:opacity-45 text-white dark:text-kaizen-cta-ink text-xs font-extrabold min-h-[44px] transition-colors"
              >
                <Download className="h-4 w-4 shrink-0" />
                Import Plan
              </button>

              <p className="text-[10px] text-center text-slate-500 dark:text-slate-400">
                Always creates a new plan — never overwrites existing plans, history, or vitals.
              </p>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
