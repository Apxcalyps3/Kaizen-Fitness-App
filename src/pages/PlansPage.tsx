import React, { useState } from 'react';
import {
  Calendar,
  Copy,
  Dumbbell,
  Edit3,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';

interface PlansPageProps {
  onCreatePlan: () => void;
  onEditPlan: (planId: string) => void;
  onStartWorkout: (planId: string) => void;
}

export const PlansPage: React.FC<PlansPageProps> = ({
  onCreatePlan,
  onEditPlan,
  onStartWorkout,
}) => {
  const { plans, deletePlan, duplicatePlan, getExerciseById, settings } = useFitnessStore();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Workout Plans
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {plans.length} plan{plans.length === 1 ? '' : 's'} saved offline on device
          </p>
        </div>
        <button
          type="button"
          onClick={onCreatePlan}
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-bold min-h-[44px] transition-colors shrink-0 shadow-xs"
        >
          <Plus className="h-4 w-4" />
          New Plan
        </button>
      </div>

      {plans.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3 shadow-xs">
          <div className="h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 flex items-center justify-center mx-auto">
            <Dumbbell className="h-6 w-6 text-emerald-800 dark:text-emerald-400" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            No workout plans yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
            Create your first routine by picking exercises and setting your target sets, reps, and rest times.
          </p>
          <button
            type="button"
            onClick={onCreatePlan}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-bold min-h-[44px]"
          >
            <Plus className="h-4 w-4" />
            Create First Plan
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {plans.map((plan) => {
            const totalSets = plan.exercises.reduce((sum, pe) => sum + pe.sets, 0);
            const previewNames = plan.exercises
              .slice(0, 3)
              .map((pe) => getExerciseById(pe.exerciseId)?.name ?? 'Exercise');
            const remainingCount = Math.max(0, plan.exercises.length - 3);
            const isConfirmingDelete = confirmDeleteId === plan.id;

            return (
              <div
                key={plan.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                      {plan.name}
                    </h3>
                    {plan.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                        {plan.description}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-300">
                    {plan.exercises.length} ex · {totalSets} sets
                  </span>
                </div>

                {plan.scheduledDays.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Calendar className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
                    {plan.scheduledDays.map((day) => (
                      <span
                        key={day}
                        className="text-[11px] px-2 py-0.5 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                      >
                        {day}
                      </span>
                    ))}
                  </div>
                )}

                {plan.exercises.length > 0 && (
                  <ul className="space-y-1 bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800/80 rounded-xl p-2.5">
                    {plan.exercises.slice(0, 3).map((pe, idx) => (
                      <li
                        key={pe.id}
                        className="flex items-center justify-between text-xs gap-2"
                      >
                        <span className="text-slate-700 dark:text-slate-300 truncate">
                          {previewNames[idx]}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">
                          {pe.sets} × {pe.reps}
                          {pe.weight !== undefined ? ` · ${pe.weight}${settings.weightUnit}` : ''}
                        </span>
                      </li>
                    ))}
                    {remainingCount > 0 && (
                      <li className="text-[11px] text-slate-500 pt-0.5">
                        +{remainingCount} more exercise{remainingCount > 1 ? 's' : ''}
                      </li>
                    )}
                  </ul>
                )}

                {isConfirmingDelete ? (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                      Delete this plan?
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deletePlan(plan.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold min-h-[40px]"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onStartWorkout(plan.id)}
                      disabled={plan.exercises.length === 0}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 text-white text-sm font-bold min-h-[44px] transition-colors"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Start
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditPlan(plan.id)}
                      aria-label={`Edit ${plan.name}`}
                      className="h-11 w-11 rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicatePlan(plan.id)}
                      aria-label={`Duplicate ${plan.name}`}
                      className="h-11 w-11 rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(plan.id)}
                      aria-label={`Delete ${plan.name}`}
                      className="h-11 w-11 rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:border-rose-300 dark:hover:border-rose-500/40 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
