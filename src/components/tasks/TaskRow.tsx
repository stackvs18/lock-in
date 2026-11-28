import { AlarmClock, Bell, Repeat, Star } from 'lucide-react';
import type { Task } from '@/types';
import { CheckCircle } from '@/components/ui/kit';
import { cn } from '@/lib/cn';
import { REPEAT_LABELS } from '@/lib/tasks';
import { dayLabel, formatClock } from '@/lib/time';
import { haptic } from '@/native/bridge';
import { toggleTask, useData } from '@/store/data';
import { useUI } from '@/store/ui';

export function TaskRow({ task, today, showDate = false }: { task: Task; today: string; showDate?: boolean }) {
  const clock = useData((d) => d.settings.clock);
  const overdue = !task.done && task.date != null && task.date < today;
  const meta: React.ReactNode[] = [];
  if (showDate && task.date) meta.push(<span key="d" className={cn(overdue && 'text-fg')}>{dayLabel(task.date, today)}</span>);
  if (task.time) meta.push(<span key="t">{formatClock(task.time, clock)}</span>);
  if (task.repeat !== 'none')
    meta.push(
      <span key="r" className="inline-flex items-center gap-1">
        <Repeat className="size-3" />
        {REPEAT_LABELS[task.repeat]}
      </span>,
    );
  if (task.alert !== 'none' && task.time)
    meta.push(task.alert === 'alarm' ? <AlarmClock key="a" className="size-3" aria-label="Alarm" /> : <Bell key="a" className="size-3" aria-label="Notification" />);

  return (
    <div className="flex items-start gap-3.5 border-b border-line py-3.5">
      <div className="pt-px">
        <CheckCircle
          checked={task.done}
          label={task.done ? `Mark ${task.title} not done` : `Mark ${task.title} done`}
          onChange={() => {
            haptic(task.done ? 8 : 20);
            toggleTask(task.id);
          }}
        />
      </div>
      <button type="button" onClick={() => useUI.setState({ task: task.id })} className="min-w-0 flex-1 text-left">
        <span className={cn('flex items-start gap-2 leading-snug', task.done && 'text-faint line-through')}>
          <span className="min-w-0 break-words">{task.title}</span>
          {task.important && !task.done && <Star className="mt-[3px] size-3.5 shrink-0 fill-current" aria-label="Important" />}
        </span>
        {(meta.length > 0 || task.note) && !task.done && (
          <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[11px] text-muted">
            {meta}
            {task.note && <span className="min-w-0 truncate font-sans text-[12px] text-faint">{task.note}</span>}
          </span>
        )}
      </button>
    </div>
  );
}
