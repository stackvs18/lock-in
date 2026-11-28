import { useState } from 'react';
import { PageHeader } from '@/components/Nav';
import { TaskRow } from '@/components/tasks/TaskRow';
import { HabitsPanel } from '@/components/tasks/HabitsPanel';
import { ConfirmButton, Empty, SectionHead, TextButton, TextTabs, fieldClass } from '@/components/ui/kit';
import { useNow } from '@/hooks';
import { groupTasks, parseQuickAdd } from '@/lib/tasks';
import { dateKey, dayLabel, formatClock } from '@/lib/time';
import { haptic } from '@/native/bridge';
import { addTask, clearDone, useData } from '@/store/data';
import { useUI, type TasksTab } from '@/store/ui';
import type { Task } from '@/types';

const TABS: { value: TasksTab; label: string }[] = [
  { value: 'todo', label: 'To-do' },
  { value: 'habits', label: 'Habits' },
];

export function TasksPage() {
  const tab = useUI((s) => s.tasksTab);
  return (
    <div className="grid gap-8">
      <div>
        <PageHeader label="Lock In" title={tab === 'todo' ? 'Tasks' : 'Habits'} />
        <TextTabs label="Tasks or habits" className="mt-5" value={tab} options={TABS} onChange={(tasksTab) => useUI.setState({ tasksTab })} />
      </div>
      {tab === 'todo' ? <TodoPanel /> : <HabitsPanel />}
    </div>
  );
}

function TodoPanel() {
  const now = useNow(60_000);
  const tasks = useData((d) => d.tasks);
  const today = dateKey(now);
  const g = groupTasks(tasks, today);
  const [showDone, setShowDone] = useState(false);

  const sections: [string, Task[], boolean][] = [
    ['Overdue', g.overdue, true],
    ['Today', g.today, false],
    ['Tomorrow', g.tomorrow, false],
    ['Upcoming', g.upcoming, true],
    ['Someday', g.someday, false],
  ];
  const open = sections.reduce((n, [, list]) => n + list.length, 0);

  return (
    <div className="grid gap-8">
      <QuickAdd />
      {sections.map(
        ([title, list, showDate]) =>
          list.length > 0 && (
            <section key={title}>
              <SectionHead title={`${title} · ${list.length}`} />
              {list.map((t) => (
                <TaskRow key={t.id} task={t} today={today} showDate={showDate} />
              ))}
            </section>
          ),
      )}
      {open === 0 && <Empty>No tasks. Add one above. A date and time at the end works too: “Pay rent friday 10am”.</Empty>}
      {g.done.length > 0 && (
        <section>
          <SectionHead title={`Done · ${g.done.length}`}>
            <div className="flex items-center gap-4">
              {showDone && <ConfirmButton onConfirm={clearDone}>Clear</ConfirmButton>}
              <TextButton onClick={() => setShowDone(!showDone)}>{showDone ? 'Hide' : 'Show'}</TextButton>
            </div>
          </SectionHead>
          {showDone && g.done.map((t) => <TaskRow key={t.id} task={t} today={today} />)}
        </section>
      )}
    </div>
  );
}

function QuickAdd() {
  const [text, setText] = useState('');
  const clock = useData((d) => d.settings.clock);
  const parsed = text.trim() ? parseQuickAdd(text) : null;
  const today = dateKey();

  const submit = (openAfter = false) => {
    if (!parsed) return;
    const id = addTask({ title: parsed.title, date: parsed.date, time: parsed.time, alert: parsed.time ? 'notification' : 'none' });
    haptic(15);
    setText('');
    if (openAfter) useUI.setState({ task: id });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="flex items-center gap-3">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a task" enterKeyHint="done" className={fieldClass} />
        {parsed && (
          <button type="button" onClick={() => submit(true)} className="h-9 shrink-0 font-mono text-[12px] text-muted uppercase">
            More
          </button>
        )}
        {parsed && (
          <button type="submit" className="h-9 shrink-0 font-mono text-[12px] uppercase">
            Add
          </button>
        )}
      </div>
      <p className="mt-2 h-4 font-mono text-[11px] text-muted">
        {parsed && (parsed.date || parsed.time)
          ? [parsed.date ? dayLabel(parsed.date, today) : null, parsed.time ? `${formatClock(parsed.time, clock)}, with a notification` : null].filter(Boolean).join(' · ')
          : ''}
      </p>
    </form>
  );
}
