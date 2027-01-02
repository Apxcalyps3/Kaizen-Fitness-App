import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Trophy, X } from 'lucide-react';
import { useFitnessStore } from '../store/useFitnessStore';
import { AchievementsGrid } from './AchievementsGrid';

interface AchievementsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { markAchievementsSeen } = useFitnessStore();

  useEffect(() => {
    if (isOpen) {
      markAchievementsSeen();
    }
  }, [isOpen, markAchievementsSeen]);

  if (!isOpen) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Achievements & Milestones"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90dvh] bg-white dark:bg-kaizen-surface border border-slate-200 dark:border-white/[0.08] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/35 flex items-center justify-center shrink-0">
              <Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Achievements
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close achievements"
            onClick={onClose}
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
          <AchievementsGrid />
        </div>
      </div>
    </div>,
    document.body
  );
};
