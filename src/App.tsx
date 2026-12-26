import React, { useEffect, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Layout, type NavTab } from './components/Layout';
import { ActiveWorkoutPage } from './pages/ActiveWorkoutPage';
import { BodyPage } from './pages/BodyPage';
import { ExercisesPage } from './pages/ExercisesPage';
import { HistoryPage } from './pages/HistoryPage';
import { PlanEditorPage } from './pages/PlanEditorPage';
import { PlansPage } from './pages/PlansPage';
import { SettingsPage } from './pages/SettingsPage';
import { FitnessProvider, useFitnessStore } from './store/useFitnessStore';

type Screen =
  | { mode: 'tab'; tab: NavTab }
  | { mode: 'editor'; planId?: string }
  | { mode: 'workout'; planId: string };

const KaizenApp: React.FC = () => {
  const { settings } = useFitnessStore();
  const [screen, setScreen] = useState<Screen>({ mode: 'tab', tab: 'plans' });

  // Sync theme class on <html>, browser theme-color, and Android status bar
  useEffect(() => {
    const isDark = settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#020617' : '#ffffff');
    }

    try {
      StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
      StatusBar.setBackgroundColor({ color: isDark ? '#020617' : '#ffffff' }).catch(() => {});
    } catch {
      // Running in browser
    }
  }, [settings.theme]);

  // Handle Android hardware back button safely
  useEffect(() => {
    let listenerHandle: { remove: () => Promise<void> } | null = null;
    try {
      CapApp.addListener('backButton', () => {
        setScreen((current) => {
          if (current.mode === 'editor' || current.mode === 'workout') {
            return { mode: 'tab', tab: 'plans' };
          }
          if (current.tab !== 'plans') {
            return { mode: 'tab', tab: 'plans' };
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

  const activeTab: NavTab = screen.mode === 'tab' ? screen.tab : 'plans';
  const hideNav = screen.mode !== 'tab';

  const subtitle =
    screen.mode === 'workout'
      ? 'Active Session'
      : screen.mode === 'editor'
        ? 'Plan Builder'
        : screen.tab === 'body'
          ? 'Body & Nutrition'
          : 'Daily Improvement';

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={(tab) => setScreen({ mode: 'tab', tab })}
      subtitle={subtitle}
      hideNav={hideNav}
    >
      {screen.mode === 'tab' && screen.tab === 'plans' && (
        <PlansPage
          onCreatePlan={() => setScreen({ mode: 'editor' })}
          onEditPlan={(planId) => setScreen({ mode: 'editor', planId })}
          onStartWorkout={(planId) => setScreen({ mode: 'workout', planId })}
        />
      )}

      {screen.mode === 'tab' && screen.tab === 'exercises' && <ExercisesPage />}
      {screen.mode === 'tab' && screen.tab === 'body' && <BodyPage />}
      {screen.mode === 'tab' && screen.tab === 'history' && <HistoryPage />}
      {screen.mode === 'tab' && screen.tab === 'settings' && <SettingsPage />}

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
          onExit={() => setScreen({ mode: 'tab', tab: 'plans' })}
          onGoHistory={() => setScreen({ mode: 'tab', tab: 'history' })}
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
