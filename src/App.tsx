import { useEffect } from 'react';
import { Nav } from '@/components/Nav';
import { Toasts } from '@/components/Toasts';
import { TodayPage } from '@/components/today/TodayPage';
import { PlanPage } from '@/components/plan/PlanPage';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { HabitSheet } from '@/components/tasks/HabitSheet';
import { ReminderSheet } from '@/components/reminders/ReminderSheet';
import { GrowPage } from '@/components/grow/GrowPage';
import { ExploreSheet } from '@/components/grow/ExploreSheet';
import { ResetSetup } from '@/components/grow/ResetSetup';
import { FocusPage } from '@/components/focus/FocusPage';
import { PatternSheet, RoutineSheet } from '@/components/focus/ExerciseSheets';
import { Player } from '@/components/focus/Player';
import { MePage } from '@/components/me/MePage';
import { useFocusWatcher, useTheme } from '@/hooks';
import { enforceHardMode } from '@/store/data';
import { checkOta, markAppReady } from '@/native/ota';
import { useUI, type Tab } from '@/store/ui';

const PAGES: Record<Tab, () => React.ReactNode> = {
  today: TodayPage,
  plan: PlanPage,
  grow: GrowPage,
  focus: FocusPage,
  me: MePage,
};

export function App() {
  useTheme();
  useFocusWatcher();
  const tab = useUI((s) => s.tab);
  const Page = PAGES[tab];

  useEffect(() => {
    // The app drew its first screen: keep this version (an update that can't get here is rolled back).
    markAppReady();
    checkOta();
    enforceHardMode();
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      enforceHardMode();
      checkOta();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  return (
    <>
      <main key={tab} className="mx-auto max-w-[560px] animate-[page-in_280ms_ease-out] px-4" style={{ paddingBottom: 'calc(8rem + var(--safe-bottom))' }}>
        <Page />
      </main>
      <Nav />
      <TaskSheet />
      <HabitSheet />
      <ReminderSheet />
      <PatternSheet />
      <RoutineSheet />
      <ExploreSheet />
      <ResetSetup />
      <Player />
      <Toasts />
    </>
  );
}
