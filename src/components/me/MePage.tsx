import { useState } from 'react';
import { User } from 'lucide-react';
import { PageHeader } from '@/components/Nav';
import { SettingsPanel } from '@/components/settings/SettingsPage';
import { Button, Card, CheckCircle, Chips, ConfirmButton, Empty, Field, Meter, SectionHead, Segmented, TextButton, fieldClass } from '@/components/ui/kit';
import { useNow } from '@/hooks';
import { cn } from '@/lib/cn';
import { PILLARS, TRACKER_PRESETS } from '@/lib/catalog';
import { resetDay, RESET_DAYS } from '@/lib/reset';
import { addDays, dateKey, dayLabel, formatDuration, parseDateKey, weekdayLetter } from '@/lib/time';
import { computeXp } from '@/lib/xp';
import { haptic } from '@/native/bridge';
import { addBucket, addTracker, deleteBucket, deleteTracker, logMetric, setName, toggleBucket, updateJournal, useData } from '@/store/data';
import { useUI, type MeTab } from '@/store/ui';

const TABS: { value: MeTab; label: string }[] = [
  { value: 'stats', label: 'You' },
  { value: 'journal', label: 'Journal' },
  { value: 'track', label: 'Track' },
  { value: 'bucket', label: 'Bucket' },
  { value: 'settings', label: 'Settings' },
];

const TITLES: Record<MeTab, string> = { stats: 'You', journal: 'Journal', track: 'Trackers', bucket: 'Bucket list', settings: 'Settings' };

export function MePage() {
  const tab = useUI((s) => s.meTab);
  return (
    <div className="grid gap-7">
      <div>
        <PageHeader label="Me" title={TITLES[tab]} />
        <Segmented label="Me sections" className="mt-5" value={tab} options={TABS} onChange={(meTab) => useUI.setState({ meTab })} />
      </div>
      {tab === 'stats' && <Stats />}
      {tab === 'journal' && <Journal />}
      {tab === 'track' && <Track />}
      {tab === 'bucket' && <Bucket />}
      {tab === 'settings' && <SettingsPanel />}
    </div>
  );
}

// ---------- you ----------

function Stats() {
  const now = useNow(60_000);
  const data = useData();
  const xp = computeXp(data, now);
  const today = dateKey(now);
  const maxPillar = Math.max(1, ...Object.values(xp.pillars));
  const days = Object.values(data.days);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const maxDay = Math.max(1, ...week.map((d) => xp.perDay[d] ?? 0));
  const tiles: [string, string][] = [
    [data.reset ? `${Math.min(resetDay(data.reset.start, today), RESET_DAYS)}/${RESET_DAYS}` : '—', 'Reset day'],
    [String(days.reduce((s, l) => s + (l.tasks?.length ?? 0), 0)), 'Tasks done'],
    [formatDuration(days.reduce((s, l) => s + (l.focusMinutes ?? 0), 0)), 'Focused'],
    [formatDuration(days.reduce((s, l) => s + (l.breatheMinutes ?? 0), 0)), 'Breathing'],
    [String(Object.keys(data.journal).length), 'Journal days'],
    [String(data.quests.filter((q) => q.done).length), 'Quests done'],
  ];

  return (
    <div className="grid gap-6">
      <section className="glass rounded-[30px] p-5">
        <div className="flex items-center gap-4">
          <div className="grid size-16 shrink-0 place-items-center rounded-full bg-fg text-[26px] font-semibold text-bg">{data.name.trim() ? data.name.trim()[0].toUpperCase() : <User className="size-7" />}</div>
          <div className="min-w-0 flex-1">
            <input value={data.name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="w-full bg-transparent text-[20px] font-semibold outline-none placeholder:text-faint" />
            <div className="mt-0.5 text-[13px] text-muted">
              Level {xp.level} · {xp.rank}
            </div>
          </div>
        </div>
        <div className="mt-5 flex items-end justify-between">
          <span className="display text-[40px] tabular-nums">{xp.total.toLocaleString()}</span>
          <span className="pb-2 text-[12px] text-muted">
            XP · {xp.span - xp.into} to level {xp.level + 1}
          </span>
        </div>
        <Meter value={xp.into / xp.span} className="mt-2" />
        <div className="mt-3 flex gap-4 text-[12px] text-muted">
          <span>+{xp.today} today</span>
          <span>+{xp.week} this week</span>
        </div>
      </section>

      <section>
        <SectionHead title="Your four areas" />
        <Card className="py-2">
          {PILLARS.map((p) => (
            <div key={p.id} className="border-b border-line py-3">
              <div className="flex items-baseline justify-between">
                <span className="font-medium">{p.label}</span>
                <span className="text-[12px] text-muted tabular-nums">{xp.pillars[p.id].toLocaleString()} XP</span>
              </div>
              <Meter value={xp.pillars[p.id] / maxPillar} className="mt-2 h-1.5" />
              <div className="mt-1.5 text-[12px] text-faint">{p.note}</div>
            </div>
          ))}
        </Card>
      </section>

      <section>
        <SectionHead title="This week" />
        <div className="glass flex h-36 items-end justify-between gap-2 rounded-[26px] px-5 pt-5 pb-3">
          {week.map((d) => {
            const v = xp.perDay[d] ?? 0;
            return (
              <div key={d} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <span className="text-[10px] text-muted tabular-nums">{v || ''}</span>
                <div className={cn('w-full max-w-7 rounded-full', d === today ? 'bg-fg' : 'bg-line-strong')} style={{ height: `${Math.max(6, (v / maxDay) * 72)}px` }} />
                <span className={cn('text-[10px] font-semibold', d === today ? 'text-fg' : 'text-faint')}>{weekdayLetter(parseDateKey(d).getDay())}</span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-3 gap-2.5">
        {tiles.map(([v, l]) => (
          <div key={l} className="glass rounded-[22px] px-3 py-4">
            <div className="truncate text-[18px] font-semibold tabular-nums">{v}</div>
            <div className="mt-0.5 text-[11px] text-muted">{l}</div>
          </div>
        ))}
      </div>
      <p className="px-1 text-[12px] leading-relaxed text-faint">
        XP comes from everything you do: tasks, habits, reset quests, water and breaks, focus sessions, breathing, exercises, journaling, challenges, side quests and clean days.
      </p>
    </div>
  );
}

// ---------- journal ----------

const MOODS = ['Awful', 'Bad', 'Okay', 'Good', 'Great'];

function Journal() {
  const now = useNow(60_000);
  const today = dateKey(now);
  const journal = useData((d) => d.journal);
  const day = useUI((s) => s.journalDay) ?? today;
  const entry = journal[day] ?? { mood: null, gratitude: ['', '', ''], text: '', updatedAt: 0 };
  const past = Object.entries(journal)
    .filter(([k, e]) => k !== day && (e.text.trim() || e.gratitude.some((g) => g.trim()) || e.mood != null))
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 30);

  return (
    <div className="grid gap-6">
      <section className="glass grid gap-5 rounded-[30px] p-5">
        <div className="flex items-center justify-between">
          <span className="text-[17px] font-semibold">{dayLabel(day, today)}</span>
          {day !== today && <TextButton onClick={() => useUI.setState({ journalDay: null })}>Back to today</TextButton>}
        </div>
        <Field label="Mood">
          <Chips options={MOODS.map((m, i) => ({ value: i + 1, label: m }))} isOn={(v) => entry.mood === v} onToggle={(mood) => updateJournal(day, { mood: entry.mood === mood ? null : mood })} />
        </Field>
        <Field label="Three things I’m grateful for">
          <div className="grid gap-2">
            {[0, 1, 2].map((i) => (
              <input
                key={i}
                value={entry.gratitude[i] ?? ''}
                onChange={(e) => {
                  const g = [...entry.gratitude];
                  while (g.length < 3) g.push('');
                  g[i] = e.target.value;
                  updateJournal(day, { gratitude: g });
                }}
                placeholder={['Something small', 'Someone', 'Something about today'][i]}
                className={fieldClass}
              />
            ))}
          </div>
        </Field>
        <Field label="Notes">
          <textarea
            value={entry.text}
            onChange={(e) => updateJournal(day, { text: e.target.value })}
            rows={5}
            placeholder="What happened, what you’re thinking, what you’ll do tomorrow…"
            className="glass field-sizing-content min-h-32 w-full resize-none rounded-2xl p-4 leading-relaxed outline-none"
          />
        </Field>
      </section>

      {past.length > 0 && (
        <section>
          <SectionHead title="Earlier" />
          <Card>
            {past.map(([k, e]) => (
              <button key={k} type="button" onClick={() => useUI.setState({ journalDay: k })} className="flex w-full items-start gap-3 border-b border-line py-3.5 text-left">
                <span className="w-20 shrink-0 text-[13px] font-semibold">{dayLabel(k, today)}</span>
                <span className="min-w-0 flex-1">
                  {e.mood != null && <span className="block text-[12px] text-muted">{MOODS[e.mood - 1]}</span>}
                  <span className="block truncate text-[14px] text-muted">{e.text.trim() || e.gratitude.filter((g) => g.trim()).join(', ')}</span>
                </span>
              </button>
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}

// ---------- trackers ----------

function Track() {
  const now = useNow(60_000);
  const today = dateKey(now);
  const data = useData();
  const [adding, setAdding] = useState(false);
  const [name, setNameText] = useState('');
  const [unit, setUnit] = useState('');
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const existing = new Set(data.trackers.map((t) => t.name.toLowerCase()));

  return (
    <div className="grid gap-4">
      {data.trackers.length === 0 && <Empty>Track anything with a number: sleep, steps, spending, weight. Log it once a day.</Empty>}
      {data.trackers.map((t) => {
        const value = data.days[today]?.metrics?.[t.id];
        const values = week.map((d) => data.days[d]?.metrics?.[t.id]);
        const max = Math.max(t.goal ?? 0, ...values.map((v) => v ?? 0), 1);
        const hit = value != null && t.goal != null && (t.lowerIsBetter ? value <= t.goal : value >= t.goal);
        return (
          <section key={t.id} className="glass rounded-[26px] p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-semibold">{t.name}</div>
                <div className="mt-0.5 text-[12px] text-muted">
                  {t.goal != null ? `${t.lowerIsBetter ? 'Under' : 'Goal'} ${t.goal.toLocaleString()} ${t.unit}` : t.unit}
                  {hit ? ' · hit today' : ''}
                </div>
              </div>
              <ConfirmButton onConfirm={() => deleteTracker(t.id)} confirmLabel="Remove?" className="-mt-1 -mr-2 h-8 px-3">
                Remove
              </ConfirmButton>
            </div>
            <div className="mt-4 flex items-end gap-4">
              <label className="glass flex h-14 flex-1 items-center gap-2 rounded-2xl px-4">
                <input
                  type="number"
                  inputMode="decimal"
                  value={value ?? ''}
                  onChange={(e) => logMetric(t.id, e.target.value === '' ? null : Number(e.target.value), today)}
                  placeholder="Today"
                  className="w-full min-w-0 bg-transparent text-[22px] font-semibold tabular-nums outline-none placeholder:text-[15px] placeholder:font-normal placeholder:text-faint"
                />
                <span className="shrink-0 text-[13px] text-muted">{t.unit}</span>
              </label>
              <div className="flex h-14 items-end gap-1" aria-label="Last 7 days">
                {values.map((v, i) => (
                  <span key={week[i]} title={`${week[i]}: ${v ?? '—'}`} className={cn('w-2.5 rounded-full', week[i] === today ? 'bg-fg' : 'bg-line-strong')} style={{ height: `${Math.max(4, ((v ?? 0) / max) * 52)}px` }} />
                ))}
              </div>
            </div>
          </section>
        );
      })}

      {adding ? (
        <section className="glass grid gap-4 rounded-[26px] p-5">
          <span className="font-semibold">Add a tracker</span>
          <Chips
            options={TRACKER_PRESETS.filter((p) => !existing.has(p.name.toLowerCase())).map((p) => ({ value: p.name, label: p.name }))}
            isOn={() => false}
            onToggle={(n) => {
              const p = TRACKER_PRESETS.find((x) => x.name === n)!;
              addTracker(p);
              haptic(15);
              setAdding(false);
            }}
          />
          <div className="grid grid-cols-[1fr_7rem] gap-2">
            <input value={name} onChange={(e) => setNameText(e.target.value)} placeholder="Or your own: name" className={fieldClass} />
            <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Unit" className={fieldClass} />
          </div>
          <div className="flex gap-2">
            <Button
              className="flex-1"
              disabled={!name.trim()}
              onClick={() => {
                addTracker({ name: name.trim(), unit: unit.trim(), goal: null, lowerIsBetter: false, pillar: 'body' });
                setNameText('');
                setUnit('');
                setAdding(false);
              }}
            >
              Add
            </Button>
            <Button variant="glass" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        </section>
      ) : (
        <Button variant="glass" onClick={() => setAdding(true)}>
          + Add a tracker
        </Button>
      )}
    </div>
  );
}

// ---------- bucket list ----------

function Bucket() {
  const bucket = useData((d) => d.bucket);
  const [text, setText] = useState('');
  const open = bucket.filter((b) => !b.done);
  const done = bucket.filter((b) => b.done);
  const row = (b: (typeof bucket)[number]) => (
    <div key={b.id} className="flex items-center gap-3.5 border-b border-line py-3.5">
      <CheckCircle checked={b.done} label={b.title} onChange={() => (haptic(b.done ? 8 : 40), toggleBucket(b.id))} />
      <span className={cn('min-w-0 flex-1 leading-snug', b.done && 'text-muted line-through')}>{b.title}</span>
      <ConfirmButton onConfirm={() => deleteBucket(b.id)} confirmLabel="×?" className="h-8 px-2">
        ×
      </ConfirmButton>
    </div>
  );
  return (
    <div className="grid gap-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          addBucket(text.trim());
          haptic(15);
          setText('');
        }}
        className="flex items-center gap-2"
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Before I die I want to…" enterKeyHint="done" className={fieldClass} />
        {text.trim() && (
          <button type="submit" className="press h-12 shrink-0 rounded-full bg-fg px-5 text-[14px] font-semibold text-bg">
            Add
          </button>
        )}
      </form>
      {open.length === 0 && done.length === 0 && <Empty>The big ones. See the northern lights, learn to surf, run a marathon. Each one ticked is worth 50 XP.</Empty>}
      {open.length > 0 && <Card>{open.map(row)}</Card>}
      {done.length > 0 && (
        <section>
          <SectionHead title={`Done · ${done.length}`} />
          <Card>{done.map(row)}</Card>
        </section>
      )}
    </div>
  );
}
