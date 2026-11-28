import { Nav } from '@/components/Nav';
import { Toasts } from '@/components/Toasts';
import { TodayPage } from '@/components/today/TodayPage';
import { TasksPage } from '@/components/tasks/TasksPage';
import { TaskSheet } from '@/components/tasks/TaskSheet';
import { HabitSheet } from '@/components/tasks/HabitSheet';
import { RemindersPage } from '@/components/reminders/RemindersPage';
import { ReminderSheet } from '@/components/reminders/ReminderSheet';
import { FocusPage } from '@/components/focus/FocusPage';
import { PatternSheet, RoutineSheet } from '@/components/focus/ExerciseSheets';
import { Player } from '@/components/focus/Player';
import { SettingsPage } from '@/components/settings/SettingsPage';
import { useFocusWatcher, useTheme } from '@/hooks';
import { useUI, type Tab } from '@/store/ui';

const PAGES: Record<Tab, () => React.ReactNode> = {
  today: TodayPage,
  tasks: TasksPage,
  reminders: RemindersPage,
  focus: FocusPage,
  settings: SettingsPage,
};

export function App() {
  useTheme();
  useFocusWatcher();
  const tab = useUI((s) => s.tab);
  const Page = PAGES[tab];

  return (
    <>
      <main className="mx-auto max-w-[560px] px-5" style={{ paddingBottom: 'calc(6rem + var(--safe-bottom))' }}>
        <Page />
      </main>
      <Nav />
      <TaskSheet />
      <HabitSheet />
      <ReminderSheet />
      <PatternSheet />
      <RoutineSheet />
      <Player />
      <Toasts />
    </>
  );
}
