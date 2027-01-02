import React from 'react';
import { ClipboardList, Dumbbell, History, Home, Scale } from 'lucide-react';

export type NavTab = 'home' | 'plans' | 'exercises' | 'body' | 'history';

interface LayoutProps {
  activeTab: NavTab | null;
  onSelectTab: (tab: NavTab) => void;
  title?: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  hideNav?: boolean;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'plans', label: 'Plans', icon: ClipboardList },
  { id: 'exercises', label: 'Exercises', icon: Dumbbell },
  { id: 'home', label: 'Home', icon: Home },
  { id: 'body', label: 'Body', icon: Scale },
  { id: 'history', label: 'History', icon: History },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onSelectTab,
  title = 'Kaizen',
  headerRight,
  children,
  hideNav = false,
}) => {
  return (
    <div className="min-h-dvh bg-kaizen-backdrop text-slate-900 dark:text-[#edf9f1] flex justify-center">
      <div className="relative w-full max-w-md min-h-dvh flex flex-col bg-kaizen-canvas sm:border-x sm:border-slate-200 dark:sm:border-emerald-400/[0.12] sm:shadow-sm overflow-x-clip">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-60 kaizen-ambient-glow"
        />

        <header className="sticky top-0 z-30 bg-kaizen-chrome/90 dark:bg-kaizen-canvas/88 backdrop-blur-xl border-b border-slate-200/80 dark:border-emerald-400/[0.12] px-safe pt-safe pb-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <div
                  aria-hidden="true"
                  className="flex flex-col items-center justify-center leading-none gap-[1px] shrink-0 select-none"
                >
                  <span className="font-kaizen-kanji font-normal text-[18px] leading-[0.95] bg-gradient-to-b from-emerald-700 via-emerald-800 to-emerald-950 dark:from-emerald-300 dark:via-emerald-400 dark:to-emerald-500 bg-clip-text text-transparent">
                    改
                  </span>
                  <span className="font-kaizen-kanji font-normal text-[18px] leading-[0.95] bg-gradient-to-b from-emerald-700 via-emerald-800 to-emerald-950 dark:from-emerald-300 dark:via-emerald-400 dark:to-emerald-500 bg-clip-text text-transparent">
                    善
                  </span>
                </div>
                <div className="min-w-0">
                  <h1 className="font-kaizen-brand font-normal text-[22px] leading-tight tracking-normal pr-1 text-slate-900 dark:text-white truncate">
                    {title}
                  </h1>
                </div>
              </div>
            </div>
            {headerRight && <div className="shrink-0">{headerRight}</div>}
          </div>
        </header>

        <main className={`relative flex-1 px-safe py-4 ${hideNav ? 'pb-safe' : 'pb-[calc(6rem+env(safe-area-inset-bottom))]'}`}>
          {children}
        </main>

        {!hideNav && (
          <nav
            aria-label="Primary navigation"
            className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-kaizen-chrome/94 backdrop-blur-xl border-t border-slate-200/80 dark:border-emerald-400/[0.12] pb-safe"
          >
            <div className="grid grid-cols-5 px-2 pt-1.5 gap-1 items-end">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
                if (id === 'home') {
                  return (
                    <div key={id} className="flex flex-col items-center justify-end pb-0.5">
                      <button
                        type="button"
                        aria-label="Home"
                        onClick={() => onSelectTab(id)}
                        className={`-mt-5 h-14 w-14 mx-auto rounded-full flex items-center justify-center border-4 border-kaizen-chrome transition-all active:scale-95 ${
                          isActive
                            ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink shadow-lg shadow-emerald-900/25 dark:shadow-md'
                            : 'bg-emerald-950 dark:bg-[#12261b] text-emerald-50 dark:text-emerald-200 shadow-md ring-1 ring-emerald-200 dark:ring-emerald-400/[0.2] hover:bg-emerald-800 dark:hover:bg-emerald-500/25'
                        }`}
                      >
                        <Icon className="h-6 w-6" />
                      </button>
                      <span
                        className={`text-[10px] font-bold leading-tight mt-0.5 ${
                          isActive
                            ? 'text-emerald-900 dark:text-emerald-300'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {label}
                      </span>
                    </div>
                  );
                }
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectTab(id)}
                    className={`relative flex flex-col items-center justify-center gap-0.5 py-2 rounded-2xl min-h-[52px] transition-all ${
                      isActive
                        ? 'text-emerald-900 dark:text-emerald-300 bg-emerald-50/90 dark:bg-emerald-500/12 border border-emerald-200/80 dark:border-emerald-400/25'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-white/[0.04] border border-transparent'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0.5 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full bg-emerald-800 dark:bg-emerald-400"
                      />
                    )}
                    <Icon className="h-[18px] w-[18px]" />
                    <span className="text-[10px] font-semibold leading-tight truncate max-w-full">
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
};
