import { useState } from 'react';
import { Flame, Plus, Sparkles } from 'lucide-react';
import { PageHeader } from '@/components/Nav';
import { HabitsPanel } from '@/components/tasks/HabitsPanel';
import { Badge, Button, Card, CheckCircle, ConfirmButton, Empty, Meter, Ring, SectionHead, Segmented, TextButton, fieldClass } from '@/components/ui/kit';
import { useNow } from '@/hooks';
import { cn } from '@/lib/cn';
import { PILLAR_LABEL } from '@/lib/catalog';
import { RESET_DAYS, isQuestDone, questsFor, resetDay, resetState, type ResetQuest } from '@/lib/reset';
import { addDays, dateKey } from '@/lib/time';
import { haptic } from '@/native/bridge';
import {
  addQuest,
  addVice,
  deleteChallenge,
  deleteQuest,
  deleteVice,
  endReset,
  restartChallenge,
  slipVice,
  toggleChallengeDay,
  toggleQuest,
  toggleResetQuest,
  useData,
} from '@/store/data';
import { useUI, type GrowTab } from '@/store/ui';
import type { Data } from '@/types';

const TABS: { value: GrowTab; label: string }[] = [
  { value: 'reset', label: 'Reset' },
  { value: 'habits', label: 'Habits' },
  { value: 'quit', label: 'Quit' },
  { value: 'challenges', label: 'Goals' },
  { value: 'quests', label: 'Quests' },
];

const TITLES: Record<GrowTab, string> = { reset: '66-day reset', habits: 'Habits', quit: 'Quit', challenges: 'Challenges', quests: 'Side quests' };

export function GrowPage() {
  const tab = useUI((s) => s.growTab);
  return (
    <div className="grid gap-7">
      <div>
        <PageHeader
          label="Grow"
          title={TITLES[tab]}
          action={
            <TextButton className="glass text-fg" onClick={() => useUI.setState({ explore: tab === 'quit' ? 'vice' : tab === 'challenges' ? 'challenge' : tab === 'quests' ? 'quest' : 'habit' })}>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="size-3.5" /> Explore
              </span>
            </TextButton>
          }
        />
        <Segmented label="Grow sections" className="mt-5" value={tab} options={TABS} onChange={(growTab) => useUI.setState({ growTab })} />
      </div>
      {tab === 'reset' && <ResetPanel />}
      {tab === 'habits' && <HabitsPanel />}
      {tab === 'quit' && <QuitPanel />}
      {tab === 'challenges' && <ChallengesPanel />}
      {tab === 'quests' && <QuestsPanel />}
    </div>
  );
}

// ---------- 66-day reset ----------

export const dayContext = (d: Data) => (day: string) => ({ log: d.days[day], journal: d.journal[day], reminders: d.reminders });

export function ResetPanel() {
  const now = useNow(60_000);
  const data = useData();
  const today = dateKey(now);
  const p = data.reset;

  if (!p) {
    return (
      <div className="grid gap-5">
        <section className="glass rounded-[30px] p-6">
          <span className="label">66 days</span>
          <h2 className="display mt-3 text-[32px]">Reset your life, one day at a time.</h2>
          <p className="mt-3 text-muted">
            It takes about 66 days for a new habit to stick. Answer a few questions and Lock In builds you a daily plan for sleep, water, exercise, your mind, screen time and cold showers. Each week it gets a little harder.
          </p>
          <Button className="mt-6 w-full" onClick={() => useUI.setState({ resetSetup: true })}>
            Build my 66-day plan
          </Button>
        </section>
        <div className="grid grid-cols-3 gap-2.5 text-center">
          {[
            ['66', 'days'],
            ['6', 'areas'],
            ['1', 'plan, just for you'],
          ].map(([n, l]) => (
            <div key={l} className="glass rounded-[22px] px-2 py-4">
              <div className="display text-[28px]">{n}</div>
              <div className="mt-1 text-[11px] text-muted">{l}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const state = resetState(p, today, dayContext(data));
  const quests = state.finished ? [] : questsFor(p.answers, state.day, data.settings.clock);
  const ctx = dayContext(data)(today);
  const doneCount = quests.filter((q) => isQuestDone(q, ctx)).length;

  return (
    <div className="grid gap-6">
      <section className="glass rounded-[30px] p-5">
        <div className="flex items-center gap-5">
          <Ring value={Math.min(state.day, RESET_DAYS) / RESET_DAYS} size={92} stroke={8}>
            <div className="text-center leading-none">
              <div className="display text-[26px]">{Math.min(state.day, RESET_DAYS)}</div>
              <div className="mt-1 text-[10px] text-muted">of {RESET_DAYS}</div>
            </div>
          </Ring>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[17px] font-semibold">{state.finished ? 'Reset complete' : `Day ${state.day}`}</span>
              {p.hard && <Badge>Hard</Badge>}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[13px] text-muted">
              <Flame className="size-4" /> {state.streak} day streak
            </div>
            <div className="mt-1 text-[13px] text-muted">
              {state.completeDays} perfect day{state.completeDays === 1 ? '' : 's'}
              {p.restarts ? ` · ${p.restarts} restart${p.restarts === 1 ? '' : 's'}` : ''}
            </div>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-11 gap-1.5" aria-label="66 days">
          {Array.from({ length: RESET_DAYS }, (_, i) => {
            const day = i + 1;
            const past = day < state.day;
            const done = state.history[i];
            return (
              <span
                key={day}
                title={`Day ${day}`}
                className={cn(
                  'aspect-square rounded-[6px]',
                  done ? 'bg-fg' : day === state.day ? 'ring-2 ring-fg ring-inset' : past ? 'bg-line-strong' : 'bg-line',
                )}
              />
            );
          })}
        </div>
      </section>

      {state.finished ? (
        <Empty>66 days. You did it. Keep the habits that stuck, or build a new plan.</Empty>
      ) : (
        <section>
          <SectionHead title={`Today · ${doneCount}/${quests.length}`}>
            <span className="text-[12px] text-faint">+15 XP each</span>
          </SectionHead>
          <ResetQuestList quests={quests} />
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <TextButton onClick={() => useUI.setState({ resetSetup: true })}>Change my plan</TextButton>
        <ConfirmButton onConfirm={endReset} confirmLabel="End it? Tap again">
          End program
        </ConfirmButton>
      </div>
    </div>
  );
}

export function ResetQuestList({ quests }: { quests: ResetQuest[] }) {
  const data = useData();
  const today = dateKey();
  const ctx = dayContext(data)(today);
  return (
    <Card>
      {quests.map((q) => {
        const done = isQuestDone(q, ctx);
        const autoDone = done && !ctx.log?.reset?.includes(q.id);
        return (
          <div key={q.id} className="flex items-start gap-3.5 border-b border-line py-3.5">
            <div className="pt-0.5">
              <CheckCircle
                checked={done}
                label={q.title}
                onChange={() => {
                  if (autoDone) return;
                  haptic(done ? 8 : 20);
                  toggleResetQuest(q.id, today);
                }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className={cn('font-medium leading-snug', done && 'text-muted line-through')}>{q.title}</div>
              <div className="mt-0.5 text-[12px] text-muted">
                {q.detail} · {PILLAR_LABEL[q.pillar]}
              </div>
            </div>
          </div>
        );
      })}
    </Card>
  );
}

// ---------- quit ----------

function QuitPanel() {
  const now = useNow(60_000);
  const vices = useData((d) => d.vices);
  const [text, setText] = useState('');
  return (
    <div className="grid gap-5">
      <AddRow placeholder="Something to quit, like “Doomscrolling”" value={text} onChange={setText} onAdd={() => (addVice(text.trim()), setText(''))} />
      {vices.length === 0 && <Empty>Pick something you want to stop. Lock In counts the days you stay clean, and keeps your best run even if you slip.</Empty>}
      {vices.map((v) => {
        const ms = now - v.since;
        const days = Math.floor(ms / 86_400_000);
        const hours = Math.floor((ms % 86_400_000) / 3_600_000);
        const best = Math.max(v.best, days);
        return (
          <section key={v.id} className="glass rounded-[26px] p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate font-semibold">{v.title}</div>
                <div className="mt-0.5 text-[12px] text-muted">
                  Best {best} day{best === 1 ? '' : 's'} · {PILLAR_LABEL[v.pillar]}
                  {v.slips.length ? ` · ${v.slips.length} slip${v.slips.length === 1 ? '' : 's'}` : ''}
                </div>
              </div>
              <ConfirmButton onConfirm={() => deleteVice(v.id)} confirmLabel="Remove?" className="-mt-1 -mr-2 h-8 px-3">
                Remove
              </ConfirmButton>
            </div>
            <div className="mt-4 flex items-end justify-between gap-4">
              <div>
                <span className="display text-[52px] tabular-nums">{days}</span>
                <span className="ml-2 text-muted">{days === 1 ? 'day' : 'days'} clean</span>
                <div className="text-[12px] text-faint">and {hours} h</div>
              </div>
              <Button variant="glass" className="h-10 px-4 text-[13px]" onClick={() => slipVice(v.id)}>
                I slipped
              </Button>
            </div>
            <Meter value={best ? days / best : 0} className="mt-4" />
          </section>
        );
      })}
    </div>
  );
}

// ---------- challenges ----------

function ChallengesPanel() {
  const now = useNow(60_000);
  const challenges = useData((d) => d.challenges);
  const today = dateKey(now);
  return (
    <div className="grid gap-5">
      <Button onClick={() => useUI.setState({ explore: 'challenge' })}>
        <Plus className="size-4" /> Pick a challenge
      </Button>
      {challenges.length === 0 && <Empty>Challenges run for a set number of days. Tick each day off and finish the run for a big XP bonus.</Empty>}
      {challenges.map((c) => {
        const dayN = Math.min(c.length, resetDay(c.start, today));
        const doneToday = c.done.includes(today);
        const complete = c.done.length >= c.length;
        return (
          <section key={c.id} className="glass rounded-[26px] p-5">
            <div className="flex items-start gap-3.5">
              <CheckCircle
                size="lg"
                checked={doneToday}
                label={`${c.title} today`}
                onChange={() => {
                  haptic(doneToday ? 8 : 25);
                  toggleChallengeDay(c.id, today);
                }}
              />
              <div className="min-w-0 flex-1">
                <div className="font-semibold leading-snug">{c.title}</div>
                <div className="mt-0.5 text-[12px] text-muted">
                  {complete ? 'Complete' : `Day ${Math.max(1, dayN)} of ${c.length}`} · {c.done.length} done · {PILLAR_LABEL[c.pillar]}
                </div>
                {c.note && <div className="mt-1 text-[13px] text-muted">{c.note}</div>}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-1">
              {Array.from({ length: c.length }, (_, i) => {
                const day = addDays(c.start, i);
                return <span key={i} className={cn('size-3.5 rounded-[4px]', c.done.includes(day) ? 'bg-fg' : day < today ? 'bg-line-strong' : day === today ? 'ring-[1.5px] ring-fg ring-inset' : 'bg-line')} />;
              })}
            </div>
            <div className="mt-3 flex justify-end gap-1">
              <TextButton onClick={() => restartChallenge(c.id)}>Restart</TextButton>
              <ConfirmButton onConfirm={() => deleteChallenge(c.id)} confirmLabel="Remove?">
                Remove
              </ConfirmButton>
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ---------- side quests ----------

function QuestsPanel() {
  const quests = useData((d) => d.quests);
  const [text, setText] = useState('');
  const open = quests.filter((q) => !q.done);
  const done = quests.filter((q) => q.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const row = (q: (typeof quests)[number]) => (
    <div key={q.id} className="flex items-center gap-3.5 border-b border-line py-3.5">
      <CheckCircle
        checked={q.done}
        label={q.title}
        onChange={() => {
          haptic(q.done ? 8 : 30);
          toggleQuest(q.id);
        }}
      />
      <div className="min-w-0 flex-1">
        <div className={cn('font-medium leading-snug', q.done && 'text-muted line-through')}>{q.title}</div>
        <div className="mt-0.5 text-[12px] text-muted">{PILLAR_LABEL[q.pillar]}</div>
      </div>
      <Badge outline={q.done}>+{q.xp} XP</Badge>
      <ConfirmButton onConfirm={() => deleteQuest(q.id)} confirmLabel="×?" className="h-8 px-2">
        ×
      </ConfirmButton>
    </div>
  );
  return (
    <div className="grid gap-5">
      <AddRow placeholder="Your own quest, like “Learn to juggle”" value={text} onChange={setText} onAdd={() => (addQuest({ title: text.trim(), pillar: 'soul' }), setText(''))} />
      {open.length === 0 && <Empty>Side quests are one-off adventures: watch a sunrise, a day without your phone, cook from scratch. Find some in Explore.</Empty>}
      {open.length > 0 && <Card>{open.map(row)}</Card>}
      {done.length > 0 && (
        <section>
          <SectionHead title={`Completed · ${done.length}`} />
          <Card>{done.map(row)}</Card>
        </section>
      )}
    </div>
  );
}

function AddRow({ placeholder, value, onChange, onAdd }: { placeholder: string; value: string; onChange: (v: string) => void; onAdd: () => void }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim()) return;
        haptic(15);
        onAdd();
      }}
      className="flex items-center gap-2"
    >
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} enterKeyHint="done" className={fieldClass} />
      {value.trim() && (
        <button type="submit" className="press h-12 shrink-0 rounded-full bg-fg px-5 text-[14px] font-semibold text-bg">
          Add
        </button>
      )}
    </form>
  );
}
