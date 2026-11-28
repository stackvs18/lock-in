import { useState } from 'react';
import { Check } from 'lucide-react';
import type { DateKey, Habit } from '@/types';
import { Button, Card, CheckCircle, Empty, SectionHead, fieldClass } from '@/components/ui/kit';
import { useNow } from '@/hooks';
import { cn } from '@/lib/cn';
import { PILLAR_LABEL } from '@/lib/catalog';
import { isDueOn, streak } from '@/lib/tasks';
import { addDays, dateKey, describeDays, parseDateKey, weekdayLetter } from '@/lib/time';
import { haptic } from '@/native/bridge';
import { addHabit, toggleHabit, useData } from '@/store/data';
import { useUI } from '@/store/ui';

/** Monday of the week `day` is in. */
export const weekStart = (day: DateKey) => addDays(day, -((parseDateKey(day).getDay() + 6) % 7));

/** Hobbies count any day; daily habits only on their days. */
export const habitDueToday = (h: Habit, day: DateKey) => (h.perWeek ? true : isDueOn(h, day));

export function HabitsPanel() {
  const now = useNow(60_000);
  const habits = useData((d) => d.habits);
  const days = useData((d) => d.days);
  const today = dateKey(now);
  const [text, setText] = useState('');
  const isDone = (id: string) => (day: string) => days[day]?.habits.includes(id) ?? false;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const daily = habits.filter((h) => !h.perWeek);
  const hobbies = habits.filter((h) => h.perWeek);

  const rows = (list: Habit[]) => (
    <Card>
      {list.map((h) => {
        const done = isDone(h.id);
        const monday = weekStart(today);
        const thisWeek = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((d) => d <= today && done(d)).length;
        const s = h.perWeek ? 0 : streak(h, done, today);
        const due = habitDueToday(h, today);
        return (
          <div key={h.id} className="flex items-center gap-3.5 border-b border-line py-3.5">
            {due ? (
              <CheckCircle
                checked={done(today)}
                label={`${h.title} today`}
                onChange={() => {
                  haptic(done(today) ? 8 : 20);
                  toggleHabit(h.id, today);
                }}
              />
            ) : (
              <span className="grid size-6 shrink-0 place-items-center text-faint">·</span>
            )}
            <button type="button" onClick={() => useUI.setState({ habit: h.id })} className="min-w-0 flex-1 text-left">
              <span className="block truncate font-medium">{h.title}</span>
              <span className="mt-0.5 block text-[12px] text-muted">
                {h.perWeek ? `${thisWeek}/${h.perWeek} this week` : `${s > 0 ? `${s} day streak · ` : ''}${describeDays(h.days)}`} · {PILLAR_LABEL[h.pillar ?? 'mind']}
              </span>
            </button>
            <div className="flex gap-1" aria-label="Last 7 days">
              {week.map((d) => {
                const isDue = habitDueToday(h, d);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-label={`${h.title} on ${d}`}
                    aria-pressed={done(d)}
                    onClick={() => toggleHabit(h.id, d)}
                    className={cn('size-4 rounded-[5px] transition-colors', done(d) ? 'bg-fg' : isDue ? 'border border-line-strong' : 'bg-line')}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </Card>
  );

  return (
    <div className="grid gap-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          addHabit(text.trim());
          haptic(15);
          setText('');
        }}
        className="flex items-center gap-2"
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a habit, like “Read 20 pages”" enterKeyHint="done" className={fieldClass} />
        {text.trim() && (
          <button type="submit" className="press h-12 shrink-0 rounded-full bg-fg px-5 text-[14px] font-semibold text-bg">
            Add
          </button>
        )}
      </form>

      {habits.length === 0 ? (
        <Empty>Habits are small things you do every day. Hobbies are things you do a few times a week. Add your own above, or pick from Explore.</Empty>
      ) : (
        <>
          <div className="-mb-4 flex justify-end gap-1 px-4">
            {week.map((d) => (
              <span key={d} className={cn('w-4 text-center text-[10px] font-semibold', d === today ? 'text-fg' : 'text-faint')}>
                {weekdayLetter(parseDateKey(d).getDay())}
              </span>
            ))}
          </div>
          {daily.length > 0 && (
            <section>
              <SectionHead title="Daily habits" />
              {rows(daily)}
            </section>
          )}
          {hobbies.length > 0 && (
            <section>
              <SectionHead title="Hobbies" />
              {rows(hobbies)}
            </section>
          )}
          <p className="px-1 text-[12px] text-faint">Tap a square to fix a past day.</p>
        </>
      )}
      <Button variant="glass" onClick={() => useUI.setState({ explore: 'habit' })}>
        Explore habits and hobbies
      </Button>
    </div>
  );
}

/** Compact pill used on Today. */
export function HabitCheck({ habit, today, done }: { habit: Habit; today: string; done: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={done}
      onClick={() => {
        haptic(done ? 8 : 20);
        toggleHabit(habit.id, today);
      }}
      className={cn('press inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-medium', done ? 'bg-fg text-bg' : 'glass')}
    >
      {done && <Check className="size-4" strokeWidth={3} />}
      {habit.title}
    </button>
  );
}
