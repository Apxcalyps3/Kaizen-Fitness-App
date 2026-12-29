import React from 'react';
import {
  BACK_OUTLINE_PATH,
  BODY_BACK_PARTS,
  BODY_FRONT_PARTS,
  FRONT_OUTLINE_PATH,
  type BodyAnatomyPart,
} from '../data/bodyAnatomy';
import type { TargetMuscle } from '../types/workout';
import { TARGET_MUSCLE_LABELS } from '../types/workout';

interface MuscleDiagramProps {
  primaryMuscles: TargetMuscle[];
  secondaryMuscles?: TargetMuscle[];
  compact?: boolean;
  showBadges?: boolean;
}

interface DiagramPalette {
  primaryFill: string;
  primaryStroke: string;
  secondaryFill: string;
  secondaryStroke: string;
  inactiveFill: string;
  structuralFill: string;
  hairFill: string;
  seamStroke: string;
  outlineStroke: string;
}

const LIGHT_PALETTE: DiagramPalette = {
  primaryFill: '#065f46',
  primaryStroke: '#064e3b',
  secondaryFill: '#6ee7b7',
  secondaryStroke: '#10b981',
  inactiveFill: '#e2e8f0',
  structuralFill: '#cbd5e1',
  hairFill: '#94a3b8',
  seamStroke: '#ffffff',
  outlineStroke: '#94a3b8',
};

const FRONT_SLUG_MAP: Record<string, TargetMuscle[]> = {
  chest: ['chest'],
  obliques: ['obliques'],
  abs: ['abs'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  trapezius: ['upper_back'],
  deltoids: ['front_delts', 'side_delts'],
  quadriceps: ['quads'],
  calves: ['calves'],
  forearm: ['forearms'],
};

const BACK_SLUG_MAP: Record<string, TargetMuscle[]> = {
  trapezius: ['upper_back'],
  'upper-back': ['upper_back', 'lats'],
  deltoids: ['rear_delts', 'side_delts'],
  triceps: ['triceps'],
  'lower-back': ['lower_back'],
  forearm: ['forearms'],
  gluteal: ['glutes'],
  hamstring: ['hamstrings'],
  calves: ['calves'],
};

const STRUCTURAL_SLUGS = new Set(['head', 'hair', 'hands', 'feet', 'knees', 'ankles']);

function resolvePartStyle(
  slug: string,
  map: Record<string, TargetMuscle[]>,
  primarySet: Set<TargetMuscle>,
  secondarySet: Set<TargetMuscle>,
  palette: DiagramPalette
): { fill: string; stroke: string; strokeWidth: number } {
  const mapped = map[slug];
  if (mapped) {
    if (mapped.some((m) => primarySet.has(m))) {
      return {
        fill: palette.primaryFill,
        stroke: palette.primaryStroke,
        strokeWidth: 3.5,
      };
    }
    if (mapped.some((m) => secondarySet.has(m))) {
      return {
        fill: palette.secondaryFill,
        stroke: palette.secondaryStroke,
        strokeWidth: 3,
      };
    }
  }

  if (slug === 'hair') {
    return { fill: palette.hairFill, stroke: palette.hairFill, strokeWidth: 1.5 };
  }
  if (STRUCTURAL_SLUGS.has(slug)) {
    return { fill: palette.structuralFill, stroke: palette.seamStroke, strokeWidth: 2 };
  }
  return { fill: palette.inactiveFill, stroke: palette.seamStroke, strokeWidth: 2.5 };
}

function renderParts(
  parts: BodyAnatomyPart[],
  map: Record<string, TargetMuscle[]>,
  primarySet: Set<TargetMuscle>,
  secondarySet: Set<TargetMuscle>,
  palette: DiagramPalette,
  side: 'front' | 'back'
) {
  return parts.map((part) => {
    const { fill, stroke, strokeWidth } = resolvePartStyle(
      part.slug,
      map,
      primarySet,
      secondarySet,
      palette
    );
    const allPaths = [
      ...(part.path.common ?? []),
      ...(part.path.left ?? []),
      ...(part.path.right ?? []),
    ];
    return (
      <g key={`${side}-${part.slug}`}>
        {allPaths.map((d, idx) => (
          <path
            key={`${side}-${part.slug}-${idx}`}
            d={d}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
      </g>
    );
  });
}

export const MuscleDiagram: React.FC<MuscleDiagramProps> = ({
  primaryMuscles,
  secondaryMuscles = [],
  compact = false,
  showBadges = true,
}) => {
  const palette = LIGHT_PALETTE;

  const primarySet = new Set(primaryMuscles);
  const secondarySet = new Set(
    secondaryMuscles.filter((m) => !primarySet.has(m))
  );
  const uniqueSecondary = Array.from(secondarySet);

  if (compact) {
    return (
      <div
        className="flex items-center justify-center gap-1 rounded-2xl bg-white border border-slate-200 dark:border-white/[0.12] px-1.5 py-1.5 shrink-0"
        aria-label="Target muscle visual"
      >
        <svg
          viewBox="0 0 724 1448"
          className="w-[38px] h-[76px]"
          role="img"
          aria-label="Front muscles"
        >
          {renderParts(
            BODY_FRONT_PARTS,
            FRONT_SLUG_MAP,
            primarySet,
            secondarySet,
            palette,
            'front'
          )}
          <path
            d={FRONT_OUTLINE_PATH}
            fill="none"
            stroke={palette.outlineStroke}
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <svg
          viewBox="724 0 724 1448"
          className="w-[38px] h-[76px]"
          role="img"
          aria-label="Back muscles"
        >
          {renderParts(
            BODY_BACK_PARTS,
            BACK_SLUG_MAP,
            primarySet,
            secondarySet,
            palette,
            'back'
          )}
          <path
            d={BACK_OUTLINE_PATH}
            fill="none"
            stroke={palette.outlineStroke}
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
          Target Muscles
        </span>
        <div className="flex items-center gap-2.5 text-[10px] font-medium text-slate-600 dark:text-slate-300 shrink-0">
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span
              className="h-2.5 w-2.5 rounded-full inline-block shrink-0"
              style={{ backgroundColor: palette.primaryFill }}
            />
            Primary
          </span>
          {uniqueSecondary.length > 0 && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <span
                className="h-2.5 w-2.5 rounded-full inline-block border border-emerald-500 shrink-0"
                style={{ backgroundColor: palette.secondaryFill }}
              />
              Secondary
            </span>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl p-2.5 border border-slate-200/80 dark:border-white/[0.1]">
        <div className="grid grid-cols-2 gap-3 items-center py-1">
          {/* FRONT VIEW */}
          <div className="flex flex-col items-center">
            <svg
              viewBox="0 0 724 1448"
              className="w-full max-w-[120px] h-auto"
              role="img"
              aria-label="Front anatomical muscle diagram"
            >
              {renderParts(
                BODY_FRONT_PARTS,
                FRONT_SLUG_MAP,
                primarySet,
                secondarySet,
                palette,
                'front'
              )}
              <path
                d={FRONT_OUTLINE_PATH}
                fill="none"
                stroke={palette.outlineStroke}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 mt-1">
              Front
            </span>
          </div>

          {/* BACK VIEW */}
          <div className="flex flex-col items-center">
            <svg
              viewBox="724 0 724 1448"
              className="w-full max-w-[120px] h-auto"
              role="img"
              aria-label="Back anatomical muscle diagram"
            >
              {renderParts(
                BODY_BACK_PARTS,
                BACK_SLUG_MAP,
                primarySet,
                secondarySet,
                palette,
                'back'
              )}
              <path
                d={BACK_OUTLINE_PATH}
                fill="none"
                stroke={palette.outlineStroke}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 mt-1">
              Back
            </span>
          </div>
        </div>
      </div>

      {/* Muscle badges */}
      {showBadges && (
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          {primaryMuscles.map((m) => (
            <span
              key={`p-${m}`}
              className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-800 dark:bg-emerald-600 text-white font-semibold"
            >
              {TARGET_MUSCLE_LABELS[m]}
            </span>
          ))}
          {uniqueSecondary.map((m) => (
            <span
              key={`s-${m}`}
              className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-200 font-medium"
            >
              {TARGET_MUSCLE_LABELS[m]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
