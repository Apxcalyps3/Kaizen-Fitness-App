import React, { useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Settings } from 'lucide-react';
import { Layout, type NavTab } from './components/Layout';
import { ActiveWorkoutPage } from './pages/ActiveWorkoutPage';
import { BodyPage } from './pages/BodyPage';
import { ExercisesPage } from './pages/ExercisesPage';
import { HistoryPage } from './pages/HistoryPage';
import { HomePage } from './pages/HomePage';
import { PlanEditorPage } from './pages/PlanEditorPage';
import { PlansPage } from './pages/PlansPage';
import { SettingsPage } from './pages/SettingsPage';
import { FitnessProvider, useFitnessStore } from './store/useFitnessStore';
import type { WorkoutPlan } from './types/workout';
import { syncScheduledReminders } from './utils/notifications';

type Screen =
  | { mode: 'tab'; tab: NavTab }
  | { mode: 'settings' }
  | { mode: 'editor'; planId?: string }
  | {
      mode: 'workout';
      planId: string;
      returnTab?: 'home' | 'plans';
      overridePlan?: WorkoutPlan;
      programContext?: { programId: string; programName: string; dayNumber: number };
    };

const KaizenApp: React.FC = () => {
  const { settings, plans } = useFitnessStore();
  const [screen, setScreen] = useState<Screen>({ mode: 'tab', tab: 'home' });
  const lastTabRef = useRef<NavTab>('home');
  const [historyExpandedLogId, setHistoryExpandedLogId] = useState<string | null>(null);
  const [bodyTargetDate, setBodyTargetDate] = useState<string | undefined>(undefined);
  const [plansSubTab, setPlansSubTab] = useState<'plans' | 'programs'>('plans');
  const [openProgramId, setOpenProgramId] = useState<string | null>(null);

  useEffect(() => {
    if (screen.mode === 'tab') {
      lastTabRef.current = screen.tab;
    }
  }, [screen]);

  // Sync theme class on <html>, browser theme-color, and Android status bar
  useEffect(() => {
    const isDark = settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#090C0B' : '#ffffff');
    }

    try {
      StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
      StatusBar.setBackgroundColor({ color: isDark ? '#090C0B' : '#ffffff' }).catch(() => {});
    } catch {
      // Running in browser
    }
  }, [settings.theme]);

  // Keep scheduled local reminders in sync with plans & notification settings
  useEffect(() => {
    void syncScheduledReminders(plans, settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    plans,
    settings.workoutRemindersEnabled,
    settings.workoutReminderTime,
    settings.dailyCheckInEnabled,
    settings.dailyCheckInTime,
  ]);

  // Handle Android hardware back button safely
  useEffect(() => {
    let listenerHandle: { remove: () => Promise<void> } | null = null;
    try {
      CapApp.addListener('backButton', () => {
        setScreen((current) => {
          if (current.mode === 'editor') {
            return { mode: 'tab', tab: 'plans' };
          }
          if (current.mode === 'workout') {
            return { mode: 'tab', tab: current.returnTab ?? 'home' };
          }
          if (current.mode === 'settings') {
            return { mode: 'tab', tab: 'home' };
          }
          if (current.tab !== 'home') {
            return { mode: 'tab', tab: 'home' };
          }
          CapApp.minimizeApp().catch(() => {});
          return current;
        });
      })
        .then((handle) => {
          listenerHandle = handle;
        })
        .catch(() => {});
    } catch {
      // Not running inside Capacitor native shell
    }

    return () => {
      listenerHandle?.remove().catch(() => {});
    };
  }, []);

  const activeTab: NavTab | null = screen.mode === 'tab' ? screen.tab : null;
  const hideNav = screen.mode === 'editor' || screen.mode === 'workout';
  const isSettingsActive = screen.mode === 'settings';

  const subtitle =
    screen.mode === 'workout'
      ? screen.programContext
        ? `Day ${screen.programContext.dayNumber} · Active Session`
        : 'Active Session'
      : screen.mode === 'editor'
        ? 'Plan Builder'
        : screen.mode === 'settings'
          ? 'Settings'
          : screen.tab === 'home'
            ? 'Daily Overview'
            : screen.tab === 'body'
              ? 'Body & Nutrition'
              : 'Daily Improvement';

  const headerRight = !hideNav ? (
    <button
      type="button"
      aria-label="Settings"
      aria-pressed={isSettingsActive}
      title="Settings"
      onClick={() =>
        setScreen((current) =>
          current.mode === 'settings'
            ? { mode: 'tab', tab: lastTabRef.current }
            : { mode: 'settings' }
        )
      }
      className={`h-11 w-11 rounded-full flex items-center justify-center transition-all ${
        isSettingsActive
          ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-[#04130D] border border-emerald-800 dark:border-emerald-400 shadow-xs dark:shadow-[0_0_16px_rgba(16,185,129,0.4)]'
          : 'bg-slate-100/90 dark:bg-[#171E1C] border border-slate-200/80 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-[#1E2724] hover:text-emerald-800 dark:hover:text-emerald-300'
      }`}
    >
      <Settings className="h-5 w-5" />
    </button>
  ) : undefined;

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={(tab) => {
        if (tab !== 'history') setHistoryExpandedLogId(null);
        if (tab !== 'body') setBodyTargetDate(undefined);
        setScreen({ mode: 'tab', tab });
      }}
      subtitle={subtitle}
      headerRight={headerRight}
      hideNav={hideNav}
    >
      {screen.mode === 'tab' && screen.tab === 'home' && (
        <HomePage
          onStartWorkout={(planId) =>
            setScreen({ mode: 'workout', planId, returnTab: 'home' })
          }
          onStartProgramDay={(program, dayNumber, dayPlan) => {
            setPlansSubTab('programs');
            setOpenProgramId(program.id);
            setScreen({
              mode: 'workout',
              planId: dayPlan.id,
              returnTab: 'home',
              overridePlan: dayPlan,
              programContext: {
                programId: program.id,
                programName: program.name,
                dayNumber,
              },
            });
          }}
          onOpenPlans={() => {
            setPlansSubTab('plans');
            setScreen({ mode: 'tab', tab: 'plans' });
          }}
          onOpenPrograms={(programId) => {
            setPlansSubTab('programs');
            setOpenProgramId(programId ?? null);
            setScreen({ mode: 'tab', tab: 'plans' });
          }}
          onOpenHistory={(logId) => {
            setHistoryExpandedLogId(logId ?? null);
            setScreen({ mode: 'tab', tab: 'history' });
          }}
          onOpenBody={(dateKey) => {
            setBodyTargetDate(dateKey);
            setScreen({ mode: 'tab', tab: 'body' });
          }}
        />
      )}

      {screen.mode === 'tab' && screen.tab === 'plans' && (
        <PlansPage
          onCreatePlan={() => setScreen({ mode: 'editor' })}
          onEditPlan={(planId) => setScreen({ mode: 'editor', planId })}
          onStartWorkout={(planId) =>
            setScreen({ mode: 'workout', planId, returnTab: 'plans' })
          }
          initialSubTab={plansSubTab}
          onSubTabChange={setPlansSubTab}
          openProgramId={openProgramId}
          onOpenProgramIdChange={setOpenProgramId}
          onStartProgramDay={(program, dayNumber, dayPlan) => {
            setPlansSubTab('programs');
            setOpenProgramId(program.id);
            setScreen({
              mode: 'workout',
              planId: dayPlan.id,
              returnTab: 'plans',
              overridePlan: dayPlan,
              programContext: {
                programId: program.id,
                programName: program.name,
                dayNumber,
              },
            });
          }}
        />
      )}

      {screen.mode === 'tab' && screen.tab === 'exercises' && <ExercisesPage />}
      {screen.mode === 'tab' && screen.tab === 'body' && (
        <BodyPage initialDate={bodyTargetDate} />
      )}
      {screen.mode === 'tab' && screen.tab === 'history' && (
        <HistoryPage initialExpandedLogId={historyExpandedLogId} />
      )}
      {screen.mode === 'settings' && <SettingsPage />}

      {screen.mode === 'editor' && (
        <PlanEditorPage
          planId={screen.planId}
          onCancel={() => setScreen({ mode: 'tab', tab: 'plans' })}
          onSaved={() => setScreen({ mode: 'tab', tab: 'plans' })}
        />
      )}

      {screen.mode === 'workout' && (
        <ActiveWorkoutPage
          planId={screen.planId}
          overridePlan={screen.overridePlan}
          programContext={screen.programContext}
          onExit={() =>
            setScreen({ mode: 'tab', tab: screen.returnTab ?? 'plans' })
          }
          onGoHistory={() => {
            setHistoryExpandedLogId(null);
            setScreen({ mode: 'tab', tab: 'history' });
          }}
        />
      )}
    </Layout>
  );
};

export const App: React.FC = () => {
  return (
    <FitnessProvider>
      <KaizenApp />
    </FitnessProvider>
  );
};

export default App;
