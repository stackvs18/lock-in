import { useState } from 'react';
import { X } from 'lucide-react';
import type { Reminder, Schedule } from '@/types';
import { Presets } from '@/components/reminders/RemindersPage';
import { Button, Chips, ConfirmButton, DayPicker, Field, Segmented, Sheet, Stepper, TextButton, Toggle, fieldClass } from '@/components/ui/kit';
import { useNow } from '@/hooks';
import { cn } from '@/lib/cn';
import { routeFor, KIND_LABELS } from '@/lib/presets';
import { firesToday, spacedTimes } from '@/lib/schedule';
import { formatClock, formatDuration, formatTime, toMinutes } from '@/lib/time';
import { reminderNext } from '@/lib/upcoming';
import { LockIn } from '@/native/lockin';
import { deleteReminder, updateReminder, useData } from '@/store/data';
import { toast } from '@/store/toasts';
import { useUI } from '@/store/ui';

const QUICK_INTERVALS = [15, 30, 45, 60, 90, 120, 180];

export function ReminderSheet() {
  const id = useUI((s) => s.reminder);
  const reminder = useData((d) => d.reminders.find((r) => r.id === id));
  const close = () => useUI.setState({ reminder: null });
  const enabled = reminder?.enabled ?? false;
  return (
    <Sheet
      open={id != null}
      onClose={close}
      title={id === 'new' ? 'New reminder' : 'Reminder'}
      action={reminder && <Toggle checked={enabled} onChange={(v) => updateReminder(reminder.id, { enabled: v })} label="Reminder on" />}
    >
      {id === 'new' && <Presets />}
      {reminder && <ReminderForm r={reminder} close={close} />}
    </Sheet>
  );
}

function ReminderForm({ r, close }: { r: Reminder; close: () => void }) {
  const now = useNow(30_000);
  const data = useData();
  const { clock, ringFor } = data.settings;
  const set = (patch: Partial<Reminder>) => updateReminder(r.id, patch);
  const setSchedule = (s: Schedule) => set({ schedule: s });
  const s = r.schedule;

  const today = firesToday(r, now);
  const next = reminderNext(r, data, now);

  // Remember the other schedule type's settings while switching between them.
  const [lastInterval, setLastInterval] = useState<Extract<Schedule, { type: 'interval' }>>(s.type === 'interval' ? s : { type: 'interval', every: 60, from: '09:00', to: '21:00' });
  const [lastTimes, setLastTimes] = useState<Extract<Schedule, { type: 'times' }>>(s.type === 'times' ? s : { type: 'times', times: ['10:00', '12:00', '14:00', '16:00'] });

  return (
    <>
      <div className="grid gap-3">
        <input
          value={r.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="Name it, like “Drink water”"
          autoFocus={!r.title}
          className="w-full bg-transparent text-[24px] leading-tight font-semibold tracking-[-0.03em] outline-none placeholder:font-normal"
        />
        <input value={r.note} onChange={(e) => set({ note: e.target.value })} placeholder="Message on the alarm (optional)" className={fieldClass} />
      </div>

      <Field
        label="Rings as"
        hint={
          r.mode === 'alarm'
            ? `A full-screen alarm that rings for up to ${ringFor < 60 ? `${ringFor} s` : formatDuration(ringFor / 60)}, even on silent. Done or snooze stops it.`
            : 'A notification with a sound. Tick it off or snooze it from the notification.'
        }
      >
        <Segmented
          label="Rings as"
          value={r.mode}
          options={[
            { value: 'alarm', label: 'Alarm' },
            { value: 'notification', label: 'Notification' },
          ]}
          onChange={(mode) => set({ mode })}
        />
      </Field>

      <Field label="Repeats">
        <Segmented
          label="Repeats"
          value={s.type}
          options={[
            { value: 'interval', label: 'Every…' },
            { value: 'times', label: 'At set times' },
          ]}
          onChange={(type) => {
            if (type === s.type) return;
            if (s.type === 'interval') setLastInterval(s);
            else setLastTimes(s);
            setSchedule(type === 'interval' ? lastInterval : lastTimes);
          }}
        />
      </Field>

      {s.type === 'interval' ? <IntervalEditor s={s} onChange={setSchedule} /> : <TimesEditor s={s} onChange={setSchedule} clock={clock} />}

      <Field label="Days">
        <DayPicker days={r.days} onChange={(days) => set({ days })} />
      </Field>

      <Field label={today.length ? `Today · ${today.length} time${today.length === 1 ? '' : 's'}` : 'Today'} hint={next ? `Next: ${formatTime(next, clock)}${r.enabled ? '' : ' once you turn it on'}` : 'It won’t ring. Pick at least one day and time.'}>
        {today.length > 0 ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[12px] tabular-nums">
            {today.map((t) => (
              <span key={t} className={cn(t <= now ? 'text-faint line-through' : 'text-fg')}>
                {formatTime(t, clock)}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-[14px] text-muted">Not today.</span>
        )}
      </Field>

      <Field label="Daily goal" hint="Count it on Today: 8 glasses of water, 2 pills. Tapping Done on the alarm adds one.">
        <Stepper label="goal" value={r.goal} min={0} max={30} onChange={(goal) => set({ goal })} format={(v) => (v ? `${v} a day` : 'Off')} />
      </Field>

      <Field label="Snooze for">
        <Chips options={[5, 10, 15, 30, 60].map((v) => ({ value: v, label: `${v} min` }))} isOn={(v) => r.snooze === v} onToggle={(snooze) => set({ snooze })} />
      </Field>

      <LinkField r={r} onChange={(link) => set({ link })} />

      <div className="grid gap-3 border-t border-line pt-5">
        <Button
          variant="outline"
          onClick={() => {
            // A test key, so pressing Done on the test doesn't count toward the goal.
            LockIn.test({ key: `test:${r.id}`, title: r.title || 'Reminder', note: r.note, mode: r.mode, snooze: r.snooze, route: routeFor(r), label: KIND_LABELS[r.kind], ringFor })
              .then(() => toast({ title: r.mode === 'alarm' ? 'Alarm sent' : 'Notification sent', body: 'This is how it will look' }))
              .catch(() => toast({ title: 'Couldn’t test it', body: 'Check notifications are allowed in Settings' }));
          }}
        >
          Try it now
        </Button>
        <ConfirmButton
          className="-ml-3 justify-self-start"
          onConfirm={() => {
            close();
            deleteReminder(r.id);
          }}
        >
          Delete reminder
        </ConfirmButton>
      </div>
    </>
  );
}

function IntervalEditor({ s, onChange }: { s: Extract<Schedule, { type: 'interval' }>; onChange: (s: Schedule) => void }) {
  return (
    <>
      <Field label="Every">
        <Chips options={QUICK_INTERVALS.map((v) => ({ value: v, label: formatDuration(v).replace(' min', 'm').replace(' h', 'h') }))} isOn={(v) => s.every === v} onToggle={(every) => onChange({ ...s, every })} />
        <Stepper label="interval" value={s.every} min={5} max={720} step={5} onChange={(every) => onChange({ ...s, every })} format={formatDuration} />
      </Field>
      <Field label="Between" hint="It rings at the start time, then every interval until the end. Same start and end means all day.">
        <div className="flex items-center gap-4">
          <input type="time" required value={s.from} onChange={(e) => e.target.value && onChange({ ...s, from: e.target.value })} className={fieldClass} aria-label="From" />
          <span className="text-faint">to</span>
          <input type="time" required value={s.to} onChange={(e) => e.target.value && onChange({ ...s, to: e.target.value })} className={fieldClass} aria-label="To" />
        </div>
      </Field>
    </>
  );
}

function TimesEditor({ s, onChange, clock }: { s: Extract<Schedule, { type: 'times' }>; onChange: (s: Schedule) => void; clock: '12h' | '24h' }) {
  const [adding, setAdding] = useState('');
  const [fill, setFill] = useState<{ from: string; to: string; step: number } | null>(null);
  const sorted = [...s.times].sort((a, b) => toMinutes(a) - toMinutes(b));
  const add = (t: string) => t && !s.times.includes(t) && onChange({ ...s, times: [...s.times, t] });

  return (
    <Field label={`Times · ${s.times.length}`}>
      <div className="flex flex-wrap gap-2">
        {sorted.map((t) => (
          <span key={t} className="inline-flex h-9 items-center gap-1 border border-fg pr-1 pl-3 font-mono text-[12px]">
            {formatClock(t, clock)}
            <button type="button" aria-label={`Remove ${t}`} onClick={() => onChange({ ...s, times: s.times.filter((x) => x !== t) })} className="grid size-7 place-items-center text-muted">
              <X className="size-3.5" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex items-center gap-4">
        <input type="time" value={adding} onChange={(e) => setAdding(e.target.value)} className={fieldClass} aria-label="Time to add" />
        <TextButton
          className="text-fg"
          disabled={!adding}
          onClick={() => {
            add(adding);
            setAdding('');
          }}
        >
          + Add time
        </TextButton>
      </div>
      {fill ? (
        <div className="grid gap-3 border border-line-strong p-3">
          <span className="label">Fill evenly</span>
          <div className="flex items-center gap-3">
            <input type="time" value={fill.from} onChange={(e) => e.target.value && setFill({ ...fill, from: e.target.value })} className={fieldClass} aria-label="First time" />
            <span className="text-faint">to</span>
            <input type="time" value={fill.to} onChange={(e) => e.target.value && setFill({ ...fill, to: e.target.value })} className={fieldClass} aria-label="Last time" />
          </div>
          <Stepper label="gap" value={fill.step} min={15} max={720} step={15} onChange={(step) => setFill({ ...fill, step })} format={(v) => `every ${formatDuration(v)}`} />
          <p className="font-mono text-[11px] text-muted">{spacedTimes(fill.from, fill.to, fill.step).map((t) => formatClock(t, clock)).join(', ')}</p>
          <div className="flex gap-3">
            <Button
              className="flex-1"
              onClick={() => {
                onChange({ ...s, times: spacedTimes(fill.from, fill.to, fill.step) });
                setFill(null);
              }}
            >
              Use these times
            </Button>
            <Button variant="outline" onClick={() => setFill(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <TextButton className="justify-self-start" onClick={() => setFill({ from: '10:00', to: '16:00', step: 120 })}>
          Fill evenly, like 10, 12, 2, 4
        </TextButton>
      )}
    </Field>
  );
}

function LinkField({ r, onChange }: { r: Reminder; onChange: (link: string | null) => void }) {
  const patterns = useData((d) => d.patterns);
  const routines = useData((d) => d.routines);
  return (
    <Field label="Tapping it opens" hint="Start the exercise straight from the alarm or notification.">
      <select value={r.link ?? ''} onChange={(e) => onChange(e.target.value || null)} className={cn(fieldClass, 'appearance-none')}>
        <option value="">The app</option>
        <optgroup label="Breathing">
          {patterns.map((p) => (
            <option key={p.id} value={`breathe:${p.id}`}>
              Breathe · {p.name}
            </option>
          ))}
        </optgroup>
        <optgroup label="Exercises">
          {routines.map((x) => (
            <option key={x.id} value={`routine:${x.id}`}>
              {x.name}
            </option>
          ))}
        </optgroup>
      </select>
    </Field>
  );
}
