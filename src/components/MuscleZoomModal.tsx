import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ZoomIn, ZoomOut } from 'lucide-react';
import type { TargetMuscle } from '../types/workout';
import { TARGET_MUSCLE_LABELS } from '../types/workout';
import type { PlanIntensity } from '../utils/planInsights';
import { MuscleDiagram } from './MuscleDiagram';

interface MuscleZoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  classification?: string;
  intensity?: PlanIntensity;
  primaryMuscles: TargetMuscle[];
  secondaryMuscles?: TargetMuscle[];
}

const ZOOM_STEPS = [1, 1.4, 1.8] as const;

function intensityBadgeClasses(intensity: PlanIntensity): string {
  if (intensity === 'High') {
    return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/35 text-rose-800 dark:text-rose-300';
  }
  if (intensity === 'Moderate') {
    return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/35 text-amber-800 dark:text-amber-300';
  }
  return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-300';
}

export const MuscleZoomModal: React.FC<MuscleZoomModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  classification,
  intensity,
  primaryMuscles,
  secondaryMuscles = [],
}) => {
  const [zoomIndex, setZoomIndex] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setZoomIndex(0);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const zoom = ZOOM_STEPS[zoomIndex];
  const uniqueSecondary = secondaryMuscles.filter(
    (m) => !primaryMuscles.includes(m)
  );

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Target muscles for ${title}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.08] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0 space-y-1">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            )}
            {(classification || intensity) && (
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                {classification && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-200">
                    {classification}
                  </span>
                )}
                {intensity && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${intensityBadgeClasses(
                      intensity
                    )}`}
                  >
                    {intensity} Intensity
                  </span>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label="Close target muscles view"
            onClick={onClose}
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-kaizen-inset text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-50/70 dark:bg-kaizen-inset/60 border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {zoom > 1 ? 'Scroll to pan · Tap % to reset' : 'Overall target muscles'}
          </span>
          <div className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.08] p-0.5">
            <button
              type="button"
              aria-label="Zoom out"
              disabled={zoomIndex === 0}
              onClick={() => setZoomIndex((i) => Math.max(0, i - 1))}
              className="h-7 w-7 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-35"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Reset zoom"
              onClick={() => setZoomIndex(0)}
              className="min-w-[44px] px-2 h-7 rounded-full text-[11px] font-extrabold text-emerald-800 dark:text-emerald-300 tabular-nums hover:bg-emerald-50 dark:hover:bg-emerald-500/15"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              disabled={zoomIndex === ZOOM_STEPS.length - 1}
              onClick={() =>
                setZoomIndex((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))
              }
              className="h-7 w-7 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-35"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Zoomable Diagram Body */}
        <div className="flex-1 overflow-y-auto p-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] space-y-4">
          <div className="overflow-auto rounded-xl">
            <div
              className="mx-auto transition-[width] duration-200 ease-out"
              style={{ width: `${Math.round(zoom * 100)}%` }}
            >
              <MuscleDiagram
                primaryMuscles={primaryMuscles}
                secondaryMuscles={uniqueSecondary}
                showBadges={false}
              />
            </div>
          </div>

          {/* Muscle Breakdown Pills */}
          <div className="space-y-2.5">
            {primaryMuscles.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                  Primary Targets ({primaryMuscles.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {primaryMuscles.map((m) => (
                    <span
                      key={m}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink"
                    >
                      {TARGET_MUSCLE_LABELS[m]}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {uniqueSecondary.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Secondary Targets ({uniqueSecondary.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {uniqueSecondary.map((m) => (
                    <span
                      key={m}
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30"
                    >
                      {TARGET_MUSCLE_LABELS[m]}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
