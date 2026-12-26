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
  { id: 'home', label: 'Home', icon: Home },
  { id: 'plans', label: 'Plans', icon: ClipboardList },
  { id: 'exercises', label: 'Exercises', icon: Dumbbell },
  { id: 'body', label: 'Body', icon: Scale },
  { id: 'history', label: 'History', icon: History },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onSelectTab,
  title = 'Kaizen',
  subtitle,
  headerRight,
  children,
  hideNav = false,
}) => {
  return (
    <div className="min-h-dvh bg-slate-100 dark:bg-[#050706] text-slate-900 dark:text-[#F1F5F3] flex justify-center transition-colors">
      <div className="relative w-full max-w-md min-h-dvh flex flex-col bg-slate-50 dark:bg-[#090C0B] sm:border-x sm:border-slate-200 dark:sm:border-white/[0.07] sm:shadow-sm overflow-x-clip transition-colors">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-60 kaizen-ambient-glow"
        />

        <header className="sticky top-0 z-30 bg-white/85 dark:bg-[#090C0B]/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/[0.07] px-4 pt-safe pb-3 transition-colors">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <div
                  aria-hidden="true"
                  className="flex flex-col items-center justify-center leading-none gap-[1px] shrink-0 select-none"
                >
                  <span className="text-[15px] font-extrabold leading-none bg-gradient-to-b from-emerald-700 via-emerald-800 to-emerald-950 dark:from-emerald-200 dark:via-emerald-400 dark:to-emerald-500 bg-clip-text text-transparent dark:drop-shadow-[0_0_8px_rgba(16,185,129,0.55)]">
                    改
                  </span>
                  <span className="text-[15px] font-extrabold leading-none bg-gradient-to-b from-emerald-700 via-emerald-800 to-emerald-950 dark:from-emerald-200 dark:via-emerald-400 dark:to-emerald-500 bg-clip-text text-transparent dark:drop-shadow-[0_0_8px_rgba(16,185,129,0.55)]">
                    善
                  </span>
                </div>
                <div className="min-w-0">
                  <h1 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>
            </div>
            {headerRight && <div className="shrink-0">{headerRight}</div>}
          </div>
        </header>

        <main className={`relative z-10 flex-1 px-4 py-4 ${hideNav ? 'pb-safe' : 'pb-24'}`}>
          {children}
        </main>

        {!hideNav && (
          <nav
            aria-label="Primary navigation"
            className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-white/92 dark:bg-[#0C110F]/92 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/[0.07] pb-safe transition-colors"
          >
            <div className="grid grid-cols-5 px-2 pt-1.5 gap-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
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
                        className="absolute top-0.5 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full bg-emerald-800 dark:bg-emerald-400 dark:shadow-[0_0_8px_rgba(52,211,153,0.8)]"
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
