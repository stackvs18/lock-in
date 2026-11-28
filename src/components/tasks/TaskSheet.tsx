import type { Repeat, Task } from '@/types';
import { Chips, ConfirmButton, Field, Segmented, Sheet, TextButton, Toggle, fieldClass } from '@/components/ui/kit';
import { cn } from '@/lib/cn';
import { REPEAT_LABELS } from '@/lib/tasks';
import { addDays, dateKey } from '@/lib/time';
import { deleteTask, toggleTask, updateTask, useData } from '@/store/data';
import { useUI } from '@/store/ui';

const REPEATS: Repeat[] = ['none', 'daily', 'weekdays', 'weekly', 'monthly'];

export function TaskSheet() {
  const id = useUI((s) => s.task);
  const task = useData((d) => d.tasks.find((t) => t.id === id));
  const close = () => useUI.setState({ task: null });
  return (
    <Sheet open={!!task} onClose={close} title="Task">
      {task && <TaskForm task={task} close={close} />}
    </Sheet>
  );
}

function TaskForm({ task, close }: { task: Task; close: () => void }) {
  const today = dateKey();
  const set = (patch: Partial<Task>) => updateTask(task.id, patch);
  const quickDates: { value: string; label: string }[] = [
    { value: today, label: 'Today' },
    { value: addDays(today, 1), label: 'Tomorrow' },
    { value: addDays(today, 7), label: 'Next week' },
  ];

  return (
    <>
      <textarea
        value={task.title}
        onChange={(e) => set({ title: e.target.value.replace(/\n/g, ' ') })}
        onBlur={() => !task.title.trim() && set({ title: 'Untitled' })}
        rows={1}
        placeholder="What needs doing?"
        className="field-sizing-content w-full resize-none bg-transparent text-[24px] leading-tight font-semibold tracking-[-0.03em] outline-none"
      />

      <Field label="Date">
        <Chips
          options={[...quickDates, { value: '', label: 'No date' }]}
          isOn={(v) => (v === '' ? task.date == null : task.date === v)}
          onToggle={(v) => set(v === '' ? { date: null, time: null, alert: 'none', repeat: 'none' } : { date: v })}
        />
        <input type="date" value={task.date ?? ''} onChange={(e) => set({ date: e.target.value || null })} className={fieldClass} aria-label="Pick a date" />
      </Field>

      <Field label="Time" hint={!task.date ? 'Pick a date first.' : undefined}>
        <div className="flex items-center gap-4">
          <input type="time" disabled={!task.date} value={task.time ?? ''} onChange={(e) => set({ time: e.target.value || null, alert: e.target.value && task.alert === 'none' ? 'notification' : task.alert })} className={cn(fieldClass, 'flex-1 disabled:opacity-40')} aria-label="Pick a time" />
          {task.time && <TextButton onClick={() => set({ time: null, alert: 'none' })}>No time</TextButton>}
        </div>
      </Field>

      <Field label="Alert" hint={!task.time ? 'Set a time to get an alert.' : task.alert === 'alarm' ? 'Rings over the lock screen until you stop it.' : undefined}>
        <div className={cn(!task.time && 'pointer-events-none opacity-40')}>
          <Segmented
            label="Alert"
            value={task.time ? task.alert : 'none'}
            options={[
              { value: 'none', label: 'None' },
              { value: 'notification', label: 'Notify' },
              { value: 'alarm', label: 'Alarm' },
            ]}
            onChange={(alert) => set({ alert })}
          />
        </div>
      </Field>

      <Field label="Repeat">
        <Chips options={REPEATS.map((r) => ({ value: r, label: REPEAT_LABELS[r] }))} isOn={(r) => task.repeat === r} onToggle={(repeat) => set({ repeat, date: task.date ?? today })} />
      </Field>

      <div className="flex items-center justify-between gap-4">
        <span className="label">Important</span>
        <Toggle checked={task.important} onChange={(important) => set({ important })} label="Important" />
      </div>

      <Field label="Note">
        <textarea value={task.note} onChange={(e) => set({ note: e.target.value })} rows={3} placeholder="Details, links, anything" className="field-sizing-content min-h-20 w-full resize-none border-b border-line bg-transparent py-2 outline-none focus:border-fg" />
      </Field>

      <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
        <ConfirmButton
          className="-ml-3"
          onConfirm={() => {
            close();
            deleteTask(task.id);
          }}
        >
          Delete
        </ConfirmButton>
        <TextButton
          className="text-fg"
          onClick={() => {
            toggleTask(task.id);
            close();
          }}
        >
          {task.done ? 'Mark not done' : 'Mark done'}
        </TextButton>
      </div>
    </>
  );
}
