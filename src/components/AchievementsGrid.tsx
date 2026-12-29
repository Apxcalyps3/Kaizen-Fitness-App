import React from 'react';
import {
  Award,
  Dumbbell,
  Flame,
  Footprints,
  Map,
  Trophy,
  Utensils,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENTS, type AchievementDefinition } from '../data/achievements';
import { useFitnessStore } from '../store/useFitnessStore';

function renderIcon(icon: AchievementDefinition['icon'], className: string) {
  switch (icon) {
    case 'flame':
      return <Flame className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'dumbbell':
      return <Dumbbell className={className} />;
    case 'footprints':
      return <Footprints className={className} />;
    case 'map':
      return <Map className={className} />;
    case 'utensils':
      return <Utensils className={className} />;
    case 'zap':
      return <Zap className={className} />;
    default:
      return <Award className={className} />;
  }
}

export const AchievementsGrid: React.FC = () => {
  const {
    logs,
    stepEntries,
    outdoorRoutes,
    calorieLogs,
    exercisePRs,
    unlockedAchievements,
    getExerciseById,
    settings,
  } = useFitnessStore();

  const unlockedSet = new Set(unlockedAchievements.map((u) => u.id));
  const prList = Object.values(exercisePRs)
    .sort((a, b) => b.achievedAt.localeCompare(a.achievedAt))
    .slice(0, 6);

  return (
    <div className="space-y-4">
      {/* PR Highlights */}
      {prList.length > 0 && (
        <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl p-4 space-y-2.5 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            <Trophy className="h-3.5 w-3.5" />
            Personal Records ({Object.keys(exercisePRs).length})
          </div>
          <div className="grid grid-cols-2 gap-2">
            {prList.map((pr) => {
              const ex = getExerciseById(pr.exerciseId);
              return (
                <div
                  key={pr.exerciseId}
                  className="rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-2.5 min-w-0"
                >
                  <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                    {ex?.name ?? pr.exerciseId}
                  </div>
                  <div className="text-xs font-extrabold text-amber-900 dark:text-amber-300 mt-0.5 tabular-nums">
                    {pr.maxWeightKg > 0
                      ? `${pr.maxWeightKg} ${settings.weightUnit}`
                      : `${pr.maxReps} reps`}
                  </div>
                  {pr.estimated1RM > 0 && (
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Est. 1RM: {pr.estimated1RM} {settings.weightUnit}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Achievements Grid */}
      <div className="bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.07] rounded-2xl p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-slate-900 dark:text-white">
            Achievements
          </span>
          <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-400">
            {unlockedSet.size} / {ACHIEVEMENTS.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {ACHIEVEMENTS.map((def) => {
            const current = def.getProgress({
              logs,
              stepEntries,
              outdoorRoutes,
              calorieLogs,
              exercisePRs,
            });
            const isUnlocked = unlockedSet.has(def.id) || current >= def.target;
            const pct = Math.min(100, Math.round((current / def.target) * 100));

            return (
              <div
                key={def.id}
                className={`rounded-xl border p-3 flex items-start gap-3 transition-colors ${
                  isUnlocked
                    ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/35'
                    : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div
                  className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isUnlocked
                      ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {renderIcon(def.icon, 'h-4 w-4')}
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {def.title}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {Math.min(current, def.target).toLocaleString()} / {def.target.toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {def.description}
                  </p>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isUnlocked
                          ? 'bg-emerald-700 dark:bg-emerald-400'
                          : 'bg-slate-400 dark:bg-slate-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
