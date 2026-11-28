import { useState } from 'react';
import { ArrowRight, Minus, Plus } from 'lucide-react';
import { PageHeader } from '@/components/Nav';
import { TaskRow } from '@/components/tasks/TaskRow';
import { HabitCheck } from '@/components/tasks/HabitsPanel';
import { Meter, SectionHead, TextButton, fieldClass } from '@/components/ui/kit';
import { PermissionCard, PausedBanner } from '@/components/reminders/Banners';
import { useNow } from '@/hooks';
import { cn } from '@/lib/cn';
import { firesToday } from '@/lib/schedule';
import { isDueOn, parseQuickAdd } from '@/lib/tasks';
import { dateKey, formatDuration, formatTime, fromNow, greeting, longDate, weekdayName } from '@/lib/time';
import { upcoming } from '@/lib/upcoming';
import { useUpdate } from '@/lib/update';
import { haptic } from '@/native/bridge';
import { addTask, bumpCount, dayLog, useData } from '@/store/data';
import { showTab, useUI } from '@/store/ui';

export function TodayPage() {
  const now = useNow();
  const data = useData();
  const today = dateKey(now);
  const log = dayLog(data, today);
  const weekday = new Date(now).getDay();
  const clock = data.settings.clock;

  const openTasks = data.tasks.filter((t) => !t.done && t.date != null && t.date <= today);
  const doneToday = data.tasks.filter((t) => log.tasks.includes(t.id));
  const habits = data.habits.filter((h) => isDueOn(h, today));
  const habitsDone = habits.filter((h) => log.habits.includes(h.id)).length;
  const counters = data.reminders.filter((r) => r.goal > 0 && r.days.includes(weekday));

  const total = openTasks.length + doneToday.length + habits.length + counters.length;
  const score = total
    ? (doneToday.length + habitsDone + counters.reduce((s, r) => s + Math.min(1, (log.counts[r.id] ?? 0) / r.goal), 0)) / total
    : 0;

  const next = upcoming(data, now);
  const paused = data.settings.pausedUntil != null && data.settings.pausedUntil > now;

  return (
    <div className="grid gap-10">
      <PageHeader label={`${weekdayName(weekday)} · ${longDate(today)}`} title={greeting(new Date(now))} />

      <section>
        {total > 0 ? (
          <>
            <div className="flex items-end justify-between gap-4">
              <span className="display text-[64px] tabular-nums">{Math.round(score * 100)}%</span>
              <span className="pb-2 text-right font-mono text-[11px] leading-relaxed text-muted uppercase">Locked in today</span>
            </div>
            <Meter value={score} className="mt-3" />
            <p className="mt-3 font-mono text-[11px] text-muted">
              {[
                openTasks.length + doneToday.length ? `${doneToday.length}/${openTasks.length + doneToday.length} tasks` : null,
                habits.length ? `${habitsDone}/${habits.length} habits` : null,
                ...counters.map((r) => `${log.counts[r.id] ?? 0}/${r.goal} ${r.title.replace(/^drink\s+/i, '').toLowerCase()}`),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </>
        ) : (
          <p className="text-muted">Nothing due today yet. Add a task, a habit, or a reminder with a daily goal and it counts here.</p>
        )}
      </section>

      <UpdateBanner />
      <PermissionCard />
      {paused && <PausedBanner />}

      {counters.length > 0 && (
        <section>
          <SectionHead title="Counts" />
          <div className="grid">
            {counters.map((r) => {
              const count = log.counts[r.id] ?? 0;
              const slots = firesToday(r, now).length;
              return (
                <div key={r.id} className="flex items-center gap-4 border-b border-line py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{r.title}</div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {Array.from({ length: Math.max(r.goal, count) }, (_, i) => (
                        <span key={i} className={cn('h-1.5 w-4', i < count ? 'bg-fg' : 'bg-line-strong')} />
                      ))}
                    </div>
                    {slots > 0 && r.goal > slots && <div className="mt-1 text-[12px] text-faint">Only {slots} reminders today for a goal of {r.goal}</div>}
                  </div>
                  <span className="font-mono text-[13px] tabular-nums">
                    {count}/{r.goal}
                  </span>
                  <div className="flex">
                    <button type="button" aria-label={`One less ${r.title}`} disabled={count === 0} onClick={() => bumpCount(r.id, -1)} className="grid size-10 place-items-center border border-line-strong text-muted disabled:opacity-30">
                      <Minus className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`One more ${r.title}`}
                      onClick={() => {
                        haptic(20);
                        bumpCount(r.id, 1);
                      }}
                      className="grid size-10 place-items-center border border-l-0 border-fg bg-fg text-bg"
                    >
                      <Plus className="size-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <SectionHead title="Next up">
          <TextButton onClick={() => showTab('reminders')}>Reminders</TextButton>
        </SectionHead>
        {next.length ? (
          <div>
            {next.map((n) => (
              <div key={n.key} className="flex items-baseline gap-4 border-b border-line py-3">
                <span className="w-[72px] shrink-0 font-mono text-[13px] tabular-nums">{formatTime(n.at, clock)}</span>
                <span className="min-w-0 flex-1 truncate">{n.title}</span>
                <span className="shrink-0 font-mono text-[11px] text-muted">{fromNow(n.at, now)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-3 text-muted">{paused ? 'Reminders are paused.' : 'Nothing rings in the next 24 hours.'}</p>
        )}
      </section>

      <section>
        <SectionHead title="Today’s tasks">
          <TextButton onClick={() => showTab('tasks')}>All tasks</TextButton>
        </SectionHead>
        <QuickAddToday />
        {openTasks.map((t) => (
          <TaskRow key={t.id} task={t} today={today} showDate={t.date !== today} />
        ))}
        {doneToday.map((t) => (
          <TaskRow key={t.id} task={t} today={today} />
        ))}
        {openTasks.length + doneToday.length === 0 && <p className="py-3 text-muted">Clear. Type above to add one for today.</p>}
      </section>

      {habits.length > 0 && (
        <section>
          <SectionHead title="Habits">
            <TextButton onClick={() => (useUI.setState({ tasksTab: 'habits' }), showTab('tasks'))}>Edit</TextButton>
          </SectionHead>
          <div className="flex flex-wrap gap-2">
            {habits.map((h) => (
              <HabitCheck key={h.id} habit={h} today={today} done={log.habits.includes(h.id)} />
            ))}
          </div>
        </section>
      )}

      <section>
        <SectionHead title="Reset" />
        <div>
          {[
            { label: 'Breathe for a minute', sub: 'Box breathing, 4-4-4-4', run: () => useUI.setState({ player: { type: 'breathe', id: 'box', minutes: 1 } }) },
            { label: 'Eye exercises', sub: 'Two and a half minutes', run: () => useUI.setState({ player: { type: 'routine', id: 'eye-reset' } }) },
            { label: '20-20-20', sub: 'Look far away for 20 seconds', run: () => useUI.setState({ player: { type: 'routine', id: 'eyes-202020' } }) },
            { label: 'Desk stretch', sub: 'Three minutes from your chair', run: () => useUI.setState({ player: { type: 'routine', id: 'desk-stretch' } }) },
          ].map((x) => (
            <button key={x.label} type="button" onClick={x.run} className="flex w-full items-center gap-4 border-b border-line py-3.5 text-left">
              <span className="min-w-0 flex-1">
                <span className="block">{x.label}</span>
                <span className="block text-[13px] text-muted">{x.sub}</span>
              </span>
              <ArrowRight className="size-4 text-faint" />
            </button>
          ))}
        </div>
        <TodayStats log={log} />
      </section>

      <p className="font-mono text-[10px] text-faint uppercase">Lock In {__APP_VERSION__}</p>
    </div>
  );
}

/** A newer version is on GitHub: one tap to download it. Installs over the top, data stays. */
function UpdateBanner() {
  const update = useUpdate();
  if (!update) return null;
  return (
    <a href={update.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-4 bg-fg px-4 py-3 text-bg">
      <span className="text-[14px]">Lock In {update.version} is out</span>
      <span className="shrink-0 font-mono text-[12px] uppercase underline underline-offset-4">Download</span>
    </a>
  );
}

function TodayStats({ log }: { log: ReturnType<typeof dayLog> }) {
  const parts = [
    log.focusSessions ? `Focused ${formatDuration(log.focusMinutes)} (${log.focusSessions} session${log.focusSessions === 1 ? '' : 's'})` : null,
    log.breatheMinutes ? `Breathed ${formatDuration(log.breatheMinutes)}` : null,
    log.routines ? `${log.routines} exercise${log.routines === 1 ? '' : 's'}` : null,
  ].filter(Boolean);
  if (!parts.length) return null;
  return <p className="mt-4 font-mono text-[11px] text-muted">{parts.join(' · ')}</p>;
}

function QuickAddToday() {
  const [text, setText] = useState('');
  const today = dateKey();
  const submit = () => {
    if (!text.trim()) return;
    const parsed = parseQuickAdd(text);
    addTask({ title: parsed.title, date: parsed.date ?? today, time: parsed.time, alert: parsed.time ? 'notification' : 'none' });
    haptic(15);
    setText('');
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex items-center gap-3"
    >
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a task for today" enterKeyHint="done" className={fieldClass} />
      {text.trim() && (
        <button type="submit" className="h-9 shrink-0 font-mono text-[12px] uppercase">
          Add
        </button>
      )}
    </form>
  );
}
