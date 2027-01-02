import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { HelpCircle, Settings, Trophy } from 'lucide-react';
import { AchievementsModal } from './components/AchievementsModal';
import { IosInstallBanner } from './components/IosInstallBanner';
import { Layout, type NavTab } from './components/Layout';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { HomePage } from './pages/HomePage';
import { PlansPage } from './pages/PlansPage';
import { FitnessProvider, useFitnessStore } from './store/useFitnessStore';
import type { WorkoutPlan } from './types/workout';
import {
  getCachedUpdateCheck,
  runPassiveUpdateCheckIfDue,
} from './utils/appUpdater';
import { syncScheduledReminders } from './utils/notifications';
import { isNativeApp, requestPersistentStorage } from './utils/pwa';

const AboutHelpModal = lazy(() =>
  import('./components/AboutHelpModal').then((m) => ({ default: m.AboutHelpModal }))
);
const ActiveWorkoutPage = lazy(() =>
  import('./pages/ActiveWorkoutPage').then((m) => ({ default: m.ActiveWorkoutPage }))
);
const BodyPage = lazy(() =>
  import('./pages/BodyPage').then((m) => ({ default: m.BodyPage }))
);
const ExercisesPage = lazy(() =>
  import('./pages/ExercisesPage').then((m) => ({ default: m.ExercisesPage }))
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const PlanEditorPage = lazy(() =>
  import('./pages/PlanEditorPage').then((m) => ({ default: m.PlanEditorPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

const LazyFallback: React.FC = () => (
  <div className="py-12 flex items-center justify-center">
    <div className="h-7 w-7 rounded-full border-2 border-emerald-200 dark:border-emerald-500/25 border-t-emerald-800 dark:border-t-emerald-400 animate-spin" />
  </div>
);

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
  const { settings, plans, routines, unlockedAchievements, seenAchievementIds } =
    useFitnessStore();
  const unreadAchievementsCount = unlockedAchievements.filter(
    (a) => !seenAchievementIds.includes(a.id)
  ).length;
  const [screen, setScreen] = useState<Screen>({ mode: 'tab', tab: 'home' });
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [aboutHelpOpen, setAboutHelpOpen] = useState(false);
  const isNative = isNativeApp();
  const [hasUpdateAvailable, setHasUpdateAvailable] = useState(
    () => isNative && getCachedUpdateCheck()?.status === 'update_available'
  );
  const lastTabRef = useRef<NavTab>('home');
  const [historyExpandedLogId, setHistoryExpandedLogId] = useState<string | null>(null);
  const [bodyTargetDate, setBodyTargetDate] = useState<string | undefined>(undefined);
  const [plansSubTab, setPlansSubTab] = useState<'plans' | 'routines' | 'programs'>(
    () => (routines.length > 0 ? 'routines' : 'plans')
  );
  const [openProgramId, setOpenProgramId] = useState<string | null>(null);

  useEffect(() => {
    if (screen.mode === 'tab') {
      lastTabRef.current = screen.tab;
    }
  }, [screen]);

  // Request persistent storage on startup so iOS Safari / browsers preserve workout logs
  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  // Sync theme class on <html>, browser theme-color, and native status bar
  useEffect(() => {
    const isDark = settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#07140d' : '#f2f8f4');
    }

    if (!isNative) return;
    try {
      StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
      StatusBar.setBackgroundColor({ color: isDark ? '#07140d' : '#f2f8f4' }).catch(() => {});
    } catch {
      // Running in browser
    }
  }, [settings.theme, isNative]);

  // Throttled passive check for Android APK updates (skipped on web / iOS PWA)
  useEffect(() => {
    if (!isNative) return;
    let cancelled = false;
    void runPassiveUpdateCheckIfDue().then((res) => {
      if (!cancelled && res) {
        setHasUpdateAvailable(res.status === 'update_available');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isNative]);

  // Keep scheduled local reminders in sync with plans & notification settings
  useEffect(() => {
    if (!isNative) return;
    void syncScheduledReminders(plans, settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isNative,
    plans,
    settings.workoutRemindersEnabled,
    settings.workoutReminderTime,
    settings.dailyCheckInEnabled,
    settings.dailyCheckInTime,
  ]);

  // Handle Android hardware back button safely
  useEffect(() => {
    if (!isNative) return;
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
  }, [isNative]);

  const activeTab: NavTab | null = screen.mode === 'tab' ? screen.tab : null;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen.mode, activeTab]);
  const hideNav = screen.mode === 'editor' || screen.mode === 'workout';
  const isSettingsActive = screen.mode === 'settings';

  const headerRight = !hideNav ? (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label={
          hasUpdateAvailable ? 'About & Help (update available)' : 'About & Help'
        }
        title={
          hasUpdateAvailable ? 'About & Help · Update available' : 'About & Help'
        }
        onClick={() => setAboutHelpOpen(true)}
        className="relative h-11 w-11 rounded-full flex items-center justify-center transition-all bg-slate-100/90 dark:bg-kaizen-elevated border border-slate-200/80 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-[#1E2724] hover:text-emerald-800 dark:hover:text-emerald-300"
      >
        <HelpCircle className="h-5 w-5" />
        {hasUpdateAvailable && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400 ring-2 ring-white dark:ring-kaizen-elevated"
          />
        )}
      </button>
      <button
        type="button"
        aria-label="Achievements"
        title="Achievements"
        onClick={() => setAchievementsOpen(true)}
        className="relative h-11 w-11 rounded-full flex items-center justify-center transition-all bg-slate-100/90 dark:bg-kaizen-elevated border border-slate-200/80 dark:border-white/[0.08] text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15"
      >
        <Trophy className="h-5 w-5" />
        {unreadAchievementsCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-extrabold leading-[18px] text-center shadow-xs">
            {unreadAchievementsCount}
          </span>
        )}
      </button>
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
            ? 'bg-emerald-800 dark:bg-emerald-500 text-white dark:text-kaizen-cta-ink border border-emerald-800 dark:border-emerald-400 shadow-xs'
            : 'bg-slate-100/90 dark:bg-kaizen-elevated border border-slate-200/80 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-[#1E2724] hover:text-emerald-800 dark:hover:text-emerald-300'
        }`}
      >
        <Settings className="h-5 w-5" />
      </button>
    </div>
  ) : undefined;

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={(tab) => {
        if (tab !== 'history') setHistoryExpandedLogId(null);
        if (tab !== 'body') setBodyTargetDate(undefined);
        setScreen({ mode: 'tab', tab });
      }}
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

      <Suspense fallback={<LazyFallback />}>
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
            onGoHome={() => setScreen({ mode: 'tab', tab: 'home' })}
            onGoHistory={() => {
              setHistoryExpandedLogId(null);
              setScreen({ mode: 'tab', tab: 'history' });
            }}
          />
        )}
      </Suspense>
      <AchievementsModal
        isOpen={achievementsOpen}
        onClose={() => setAchievementsOpen(false)}
      />
      <Suspense fallback={null}>
        {aboutHelpOpen && (
          <AboutHelpModal
            isOpen={aboutHelpOpen}
            onClose={() => setAboutHelpOpen(false)}
            onUpdateStatusChange={setHasUpdateAvailable}
          />
        )}
      </Suspense>
      {!isNative && (
        <>
          <PwaUpdateBanner />
          <IosInstallBanner />
        </>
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
