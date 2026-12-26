import React from 'react';
import { ClipboardList, Dumbbell, History, Scale, Settings } from 'lucide-react';

export type NavTab = 'plans' | 'exercises' | 'body' | 'history' | 'settings';

interface LayoutProps {
  activeTab: NavTab;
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
  { id: 'body', label: 'Body', icon: Scale },
  { id: 'history', label: 'History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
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
    <div className="min-h-dvh bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex justify-center transition-colors">
      <div className="w-full max-w-md min-h-dvh flex flex-col bg-slate-50 dark:bg-slate-950 sm:border-x sm:border-slate-200 dark:sm:border-slate-800 sm:shadow-sm transition-colors">
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 pt-safe pb-3 transition-colors">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <div
                  aria-hidden="true"
                  className="flex flex-col items-center justify-center leading-none gap-[1px] shrink-0 select-none"
                >
                  <span className="text-[15px] font-extrabold leading-none bg-gradient-to-b from-emerald-700 via-emerald-800 to-emerald-950 dark:from-emerald-200 dark:via-emerald-400 dark:to-emerald-500 bg-clip-text text-transparent dark:drop-shadow-[0_0_6px_rgba(16,185,129,0.45)]">
                    改
                  </span>
                  <span className="text-[15px] font-extrabold leading-none bg-gradient-to-b from-emerald-700 via-emerald-800 to-emerald-950 dark:from-emerald-200 dark:via-emerald-400 dark:to-emerald-500 bg-clip-text text-transparent dark:drop-shadow-[0_0_6px_rgba(16,185,129,0.45)]">
                    善
                  </span>
                </div>
                <div className="min-w-0">
                  <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>
            </div>
            {headerRight && <div className="shrink-0">{headerRight}</div>}
          </div>
        </header>

        <main className={`flex-1 px-4 py-4 ${hideNav ? 'pb-safe' : 'pb-24'}`}>
          {children}
        </main>

        {!hideNav && (
          <nav
            aria-label="Primary navigation"
            className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe transition-colors"
          >
            <div className="grid grid-cols-5 px-1.5 pt-2 gap-0.5">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectTab(id)}
                    className={`flex flex-col items-center justify-center gap-0.5 py-2 rounded-xl min-h-[52px] transition-colors ${
                      isActive
                        ? 'text-emerald-900 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-500/30'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-900 border border-transparent'
                    }`}
                  >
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
