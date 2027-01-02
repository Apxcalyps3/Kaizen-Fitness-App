import React, { useState } from 'react';
import { PlusSquare, Share, X } from 'lucide-react';
import { dismissIosInstallBanner, shouldShowIosInstallBanner } from '../utils/pwa';

export const IosInstallBanner: React.FC = () => {
  const [visible, setVisible] = useState<boolean>(() => shouldShowIosInstallBanner());

  if (!visible) return null;

  const handleDismiss = () => {
    dismissIosInstallBanner();
    setVisible(false);
  };

  return (
    <aside
      role="status"
      aria-label="Install Kaizen on iOS"
      className="fixed left-1/2 -translate-x-1/2 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 w-[calc(100%-1.5rem)] max-w-md rounded-2xl bg-kaizen-surface/95 backdrop-blur-xl border border-emerald-300/70 dark:border-emerald-500/35 shadow-lg p-3"
    >
      <div className="flex items-start gap-2.5">
        <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-800 dark:text-emerald-300">
          <PlusSquare className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 text-xs leading-snug">
          <div className="font-bold text-slate-900 dark:text-white">
            Install Kaizen on your iPhone
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 flex flex-wrap items-center gap-1">
            <span>Tap</span>
            <Share className="h-3.5 w-3.5 inline text-emerald-700 dark:text-emerald-400" aria-label="Share" />
            <span className="font-semibold">Share</span>
            <span>then</span>
            <span className="font-semibold">&ldquo;Add to Home Screen&rdquo;</span>
          </p>
        </div>
        <button
          type="button"
          aria-label="Dismiss install banner"
          onClick={handleDismiss}
          className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
};
