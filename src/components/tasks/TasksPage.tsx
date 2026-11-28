import { useState } from 'react';
import { TaskRow } from '@/components/tasks/TaskRow';
import { Card, ConfirmButton, Empty, SectionHead, TextButton, fieldClass } from '@/components/ui/kit';
import { useNow } from '@/hooks';
import { groupTasks, parseQuickAdd } from '@/lib/tasks';
import { dateKey, dayLabel, formatClock } from '@/lib/time';
import { haptic } from '@/native/bridge';
import { addTask, clearDone, useData } from '@/store/data';
import { useUI } from '@/store/ui';
import type { Task } from '@/types';

export function TodoPanel() {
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
              <Card>
                {list.map((t) => (
                  <TaskRow key={t.id} task={t} today={today} showDate={showDate} />
                ))}
              </Card>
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
          {showDone && (
            <Card>
              {g.done.map((t) => (
                <TaskRow key={t.id} task={t} today={today} />
              ))}
            </Card>
          )}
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
          <button type="button" onClick={() => submit(true)} className="press glass h-12 shrink-0 rounded-full px-4 text-[14px] font-semibold text-muted">
            More
          </button>
        )}
        {parsed && (
          <button type="submit" className="press h-12 shrink-0 rounded-full bg-fg px-5 text-[14px] font-semibold text-bg">
            Add
          </button>
        )}
      </div>
      <p className="mt-2 h-4 px-1 text-[12px] text-muted">
        {parsed && (parsed.date || parsed.time)
          ? [parsed.date ? dayLabel(parsed.date, today) : null, parsed.time ? `${formatClock(parsed.time, clock)}, with a notification` : null].filter(Boolean).join(' · ')
          : ''}
      </p>
    </form>
  );
}
