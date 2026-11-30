import { useState } from 'react';
import { ArrowRight, Eye, Minus, Plus, StretchHorizontal, Wind, Timer as TimerIcon, type LucideIcon } from 'lucide-react';
import { PageHeader } from '@/components/Nav';
import { TaskRow } from '@/components/tasks/TaskRow';
import { HabitCheck, habitDueToday } from '@/components/tasks/HabitsPanel';
import { ResetQuestList, dayContext } from '@/components/grow/GrowPage';
import { Button, Card, Ring, SectionHead, TextButton, fieldClass } from '@/components/ui/kit';
import { PermissionCard, PausedBanner } from '@/components/reminders/Banners';
import { useNow } from '@/hooks';
import { cn } from '@/lib/cn';
import { RESET_DAYS, isQuestDone, questsFor, resetDay } from '@/lib/reset';
import { firesToday } from '@/lib/schedule';
import { parseQuickAdd } from '@/lib/tasks';
import { dateKey, formatDuration, formatTime, fromNow, greeting, longDate, weekdayName } from '@/lib/time';
import { upcoming } from '@/lib/upcoming';
import { useUpdate } from '@/lib/update';
import { computeXp } from '@/lib/xp';
import { haptic } from '@/native/bridge';
import { installApk } from '@/native/ota';
import { addTask, bumpCount, dayLog, useData } from '@/store/data';
import { go, useUI } from '@/store/ui';

export function TodayPage() {
  const now = useNow();
  const data = useData();
  const today = dateKey(now);
  const log = dayLog(data, today);
  const weekday = new Date(now).getDay();
  const clock = data.settings.clock;

  const openTasks = data.tasks.filter((t) => !t.done && t.date != null && t.date <= today);
  const doneToday = data.tasks.filter((t) => log.tasks.includes(t.id));
  const habits = data.habits.filter((h) => habitDueToday(h, today));
  const habitsDone = habits.filter((h) => log.habits.includes(h.id)).length;
  const counters = data.reminders.filter((r) => r.goal > 0 && r.days.includes(weekday));

  const resetDayN = data.reset ? resetDay(data.reset.start, today) : 0;
  const resetQuests = data.reset && resetDayN <= RESET_DAYS ? questsFor(data.reset.answers, resetDayN, clock) : [];
  const ctx = dayContext(data)(today);
  const resetDone = resetQuests.filter((q) => isQuestDone(q, ctx)).length;

  const total = openTasks.length + doneToday.length + habits.length + counters.length + resetQuests.length;
  const score = total
    ? (doneToday.length + habitsDone + resetDone + counters.reduce((s, r) => s + Math.min(1, (log.counts[r.id] ?? 0) / r.goal), 0)) / total
    : 0;

  const xp = computeXp(data, now);
  const next = upcoming(data, now);
  const paused = data.settings.pausedUntil != null && data.settings.pausedUntil > now;

  return (
    <div className="grid gap-7">
      <PageHeader label={`${weekdayName(weekday)} · ${longDate(today)}`} title={`${greeting(new Date(now))}${data.name.trim() ? `, ${data.name.trim().split(' ')[0]}` : ''}`} />

      <button type="button" onClick={() => go('me', { meTab: 'stats' })} className="press glass flex items-center gap-5 rounded-[30px] p-5 text-left">
        <Ring value={total ? score : 0} size={96} stroke={9}>
          <span className="display text-[24px] tabular-nums">{Math.round(score * 100)}%</span>
        </Ring>
        <div className="min-w-0 flex-1">
          <div className="text-[17px] font-semibold">Locked in today</div>
          <div className="mt-1 text-[13px] leading-snug text-muted">
            {total
              ? [
                  resetQuests.length ? `${resetDone}/${resetQuests.length} quests` : null,
                  openTasks.length + doneToday.length ? `${doneToday.length}/${openTasks.length + doneToday.length} tasks` : null,
                  habits.length ? `${habitsDone}/${habits.length} habits` : null,
                  ...counters.map((r) => `${log.counts[r.id] ?? 0}/${r.goal} ${r.title.replace(/^drink\s+/i, '').toLowerCase()}`),
                ]
                  .filter(Boolean)
                  .join(' · ')
              : 'Nothing due yet. Add a task or a habit.'}
          </div>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-raised px-3 py-1 text-[12px] font-semibold">
            Level {xp.level} · +{xp.today} XP today
          </div>
        </div>
      </button>

      <UpdateBanner />
      <PermissionCard />
      {paused && <PausedBanner />}

      {data.reset && resetDayN <= RESET_DAYS ? (
        <section>
          <SectionHead title={`66-day reset · Day ${resetDayN}`}>
            <TextButton onClick={() => go('grow', { growTab: 'reset' })}>
              {resetDone}/{resetQuests.length}
            </TextButton>
          </SectionHead>
          <ResetQuestList quests={resetQuests} />
        </section>
      ) : (
        !data.reset && (
          <section className="glass rounded-[30px] p-5">
            <span className="label">New</span>
            <div className="mt-2 text-[20px] font-semibold tracking-[-0.02em]">Start your 66-day reset</div>
            <p className="mt-1 text-[14px] text-muted">A daily plan for sleep, water, exercise and focus, built from a few questions.</p>
            <Button className="mt-4 w-full" onClick={() => useUI.setState({ resetSetup: true })}>
              Build my plan
            </Button>
          </section>
        )
      )}

      {counters.length > 0 && (
        <section>
          <SectionHead title="Counts" />
          <Card>
            {counters.map((r) => {
              const count = log.counts[r.id] ?? 0;
              const slots = firesToday(r, now).length;
              return (
                <div key={r.id} className="flex items-center gap-3 border-b border-line py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="truncate font-medium">{r.title}</span>
                      <span className="text-[13px] text-muted tabular-nums">
                        {count}/{r.goal}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {Array.from({ length: Math.max(r.goal, count) }, (_, i) => (
                        <span key={i} className={cn('h-2 w-4 rounded-full transition-colors', i < count ? 'bg-fg' : 'bg-line-strong')} />
                      ))}
                    </div>
                    {slots > 0 && r.goal > slots && <div className="mt-1 text-[12px] text-faint">Only {slots} reminders today for a goal of {r.goal}</div>}
                  </div>
                  <button type="button" aria-label={`One less ${r.title}`} disabled={count === 0} onClick={() => bumpCount(r.id, -1)} className="press glass grid size-11 place-items-center rounded-full disabled:opacity-30">
                    <Minus className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`One more ${r.title}`}
                    onClick={() => {
                      haptic(20);
                      bumpCount(r.id, 1);
                    }}
                    className="press grid size-11 place-items-center rounded-full bg-fg text-bg"
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
              );
            })}
          </Card>
        </section>
      )}

      {habits.length > 0 && (
        <section>
          <SectionHead title="Habits">
            <TextButton onClick={() => go('grow', { growTab: 'habits' })}>Edit</TextButton>
          </SectionHead>
          <div className="flex flex-wrap gap-2">
            {habits.map((h) => (
              <HabitCheck key={h.id} habit={h} today={today} done={log.habits.includes(h.id)} />
            ))}
          </div>
        </section>
      )}

      <section>
        <SectionHead title="Today’s tasks">
          <TextButton onClick={() => go('plan', { planTab: 'tasks' })}>All tasks</TextButton>
        </SectionHead>
        <QuickAddToday />
        {openTasks.length + doneToday.length > 0 && (
          <Card className="mt-3">
            {openTasks.map((t) => (
              <TaskRow key={t.id} task={t} today={today} showDate={t.date !== today} />
            ))}
            {doneToday.map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
          </Card>
        )}
      </section>

      <section>
        <SectionHead title="Next up">
          <TextButton onClick={() => go('plan', { planTab: 'reminders' })}>Reminders</TextButton>
        </SectionHead>
        {next.length ? (
          <Card>
            {next.map((n) => (
              <div key={n.key} className="flex items-baseline gap-4 border-b border-line py-3.5">
                <span className="w-[68px] shrink-0 text-[14px] font-semibold tabular-nums">{formatTime(n.at, clock)}</span>
                <span className="min-w-0 flex-1 truncate">{n.title}</span>
                <span className="shrink-0 text-[12px] text-muted">{fromNow(n.at, now)}</span>
              </div>
            ))}
          </Card>
        ) : (
          <p className="card py-4 text-muted">{paused ? 'Reminders are paused.' : 'Nothing rings in the next 24 hours.'}</p>
        )}
      </section>

      <section>
        <SectionHead title="Quick reset" />
        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              ['Breathe', '1 minute, box', Wind, () => useUI.setState({ player: { type: 'breathe', id: 'box', minutes: 1 } })],
              ['Eye exercises', '2½ minutes', Eye, () => useUI.setState({ player: { type: 'routine', id: 'eye-reset' } })],
              ['20-20-20', 'Rest your eyes', ArrowRight, () => useUI.setState({ player: { type: 'routine', id: 'eyes-202020' } })],
              ['Desk stretch', '3 minutes', StretchHorizontal, () => useUI.setState({ player: { type: 'routine', id: 'desk-stretch' } })],
              ['Focus', `${data.settings.focus.focus} min timer`, TimerIcon, () => go('focus', { focusTab: 'timer' })],
            ] as [string, string, LucideIcon, () => void][]
          ).map(([label, sub, Icon, run]) => (
            <button key={label} type="button" onClick={run} className="press glass flex min-h-[104px] flex-col justify-between rounded-[24px] p-4 text-left last:col-span-2 last:min-h-0 last:flex-row last:items-center">
              <Icon className="size-5" />
              <span>
                <span className="block font-semibold">{label}</span>
                <span className="block text-[12px] text-muted">{sub}</span>
              </span>
            </button>
          ))}
        </div>
        <TodayStats log={log} />
      </section>

      <p className="text-center text-[11px] text-faint">Lock In {__APP_VERSION__}</p>
    </div>
  );
}

/** A newer version is on GitHub: one tap to download it. Installs over the top, data stays. */
function UpdateBanner() {
  const update = useUpdate();
  if (!update) return null;
  return (
    <button type="button" onClick={() => installApk(update.url)} className="press flex w-full items-center justify-between gap-4 rounded-full bg-fg py-2 pr-2 pl-5 text-left text-bg">
      <span className="text-[14px]">Lock In {update.version} is out</span>
      <span className="shrink-0 rounded-full bg-bg px-4 py-2 text-[13px] font-semibold text-fg">Update</span>
    </button>
  );
}

function TodayStats({ log }: { log: ReturnType<typeof dayLog> }) {
  const parts = [
    log.focusSessions ? `Focused ${formatDuration(log.focusMinutes)} (${log.focusSessions} session${log.focusSessions === 1 ? '' : 's'})` : null,
    log.breatheMinutes ? `Breathed ${formatDuration(log.breatheMinutes)}` : null,
    log.routines ? `${log.routines} exercise${log.routines === 1 ? '' : 's'}` : null,
  ].filter(Boolean);
  if (!parts.length) return null;
  return <p className="mt-3 px-1 text-[12px] text-muted">{parts.join(' · ')}</p>;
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
      className="flex items-center gap-2"
    >
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a task for today" enterKeyHint="done" className={fieldClass} />
      {text.trim() && (
        <button type="submit" className="press h-12 shrink-0 rounded-full bg-fg px-5 text-[14px] font-semibold text-bg">
          Add
        </button>
      )}
    </form>
  );
}
