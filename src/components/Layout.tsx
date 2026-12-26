import React from 'react';
import { ClipboardList, Dumbbell, History, Settings } from 'lucide-react';

export type NavTab = 'plans' | 'exercises' | 'history' | 'settings';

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
    <div className="min-h-dvh bg-slate-950 text-slate-100 flex justify-center">
      <div className="w-full max-w-md min-h-dvh flex flex-col bg-slate-950 sm:border-x sm:border-slate-900">
        <header className="sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80 px-4 pt-safe pb-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <Dumbbell className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-lg font-bold tracking-tight text-white truncate">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="text-xs text-slate-400 truncate">{subtitle}</p>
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
            className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-slate-950/95 backdrop-blur-md border-t border-slate-800/80 pb-safe"
          >
            <div className="grid grid-cols-4 px-2 pt-2">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectTab(id)}
                    className={`flex flex-col items-center justify-center gap-1 py-2 rounded-xl min-h-[52px] transition-colors ${
                      isActive
                        ? 'text-emerald-400 bg-emerald-500/10'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="text-[11px] font-medium">{label}</span>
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
