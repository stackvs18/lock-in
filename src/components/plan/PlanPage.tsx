import { PageHeader } from '@/components/Nav';
import { TodoPanel } from '@/components/tasks/TasksPage';
import { RemindersPanel } from '@/components/reminders/RemindersPage';
import { Segmented } from '@/components/ui/kit';
import { useUI, type PlanTab } from '@/store/ui';

const TABS: { value: PlanTab; label: string }[] = [
  { value: 'tasks', label: 'Tasks' },
  { value: 'reminders', label: 'Reminders' },
];

export function PlanPage() {
  const tab = useUI((s) => s.planTab);
  return (
    <div className="grid gap-7">
      <div>
        <PageHeader label="Plan" title={tab === 'tasks' ? 'Tasks' : 'Reminders'} />
        <Segmented label="Tasks or reminders" className="mt-5" value={tab} options={TABS} onChange={(planTab) => useUI.setState({ planTab })} />
      </div>
      {tab === 'tasks' ? <TodoPanel /> : <RemindersPanel />}
    </div>
  );
}
