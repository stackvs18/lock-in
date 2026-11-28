import { useState } from 'react';
import { Check } from 'lucide-react';
import type { Habit } from '@/types';
import { CheckCircle, Empty, fieldClass } from '@/components/ui/kit';
import { useNow } from '@/hooks';
import { cn } from '@/lib/cn';
import { isDueOn, streak } from '@/lib/tasks';
import { addDays, dateKey, describeDays, parseDateKey, weekdayLetter } from '@/lib/time';
import { haptic } from '@/native/bridge';
import { addHabit, toggleHabit, useData } from '@/store/data';
import { useUI } from '@/store/ui';

export function HabitsPanel() {
  const now = useNow(60_000);
  const habits = useData((d) => d.habits);
  const days = useData((d) => d.days);
  const today = dateKey(now);
  const [text, setText] = useState('');
  const isDone = (id: string) => (day: string) => days[day]?.habits.includes(id) ?? false;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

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
        className="flex items-center gap-3"
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a habit, like “Read 20 pages”" enterKeyHint="done" className={fieldClass} />
        {text.trim() && (
          <button type="submit" className="h-9 shrink-0 font-mono text-[12px] uppercase">
            Add
          </button>
        )}
      </form>

      {habits.length === 0 ? (
        <Empty>Habits are things you do every day, or on some days. Tick them off from Today and keep the streak going.</Empty>
      ) : (
        <div>
          <div className="flex justify-end gap-1 pb-1">
            {week.map((d) => (
              <span key={d} className={cn('w-4 text-center font-mono text-[10px]', d === today ? 'text-fg' : 'text-faint')}>
                {weekdayLetter(parseDateKey(d).getDay())}
              </span>
            ))}
          </div>
          {habits.map((h) => {
            const done = isDone(h.id);
            const s = streak(h, done, today);
            const dueToday = isDueOn(h, today);
            return (
              <div key={h.id} className="flex items-center gap-3.5 border-b border-line py-3.5">
                {dueToday ? (
                  <CheckCircle
                    checked={done(today)}
                    label={`${h.title} today`}
                    onChange={() => {
                      haptic(done(today) ? 8 : 20);
                      toggleHabit(h.id, today);
                    }}
                  />
                ) : (
                  <span className="grid size-[22px] shrink-0 place-items-center text-faint">·</span>
                )}
                <button type="button" onClick={() => useUI.setState({ habit: h.id })} className="min-w-0 flex-1 text-left">
                  <span className="block truncate">{h.title}</span>
                  <span className="mt-0.5 block font-mono text-[11px] text-muted">
                    {s > 0 ? `${s} day streak · ` : ''}
                    {describeDays(h.days)}
                  </span>
                </button>
                <div className="flex gap-1" aria-label="Last 7 days">
                  {week.map((d) => {
                    const due = isDueOn(h, d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-label={`${h.title} on ${d}`}
                        aria-pressed={done(d)}
                        onClick={() => toggleHabit(h.id, d)}
                        className={cn('size-4 border', done(d) ? 'border-fg bg-fg' : due ? 'border-line-strong' : 'border-transparent bg-line')}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
          <p className="mt-3 text-[12px] text-faint">Tap a square to fix a past day.</p>
        </div>
      )}
    </div>
  );
}

/** Compact chip used on Today. */
export function HabitCheck({ habit, today, done }: { habit: Habit; today: string; done: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={done}
      onClick={() => {
        haptic(done ? 8 : 20);
        toggleHabit(habit.id, today);
      }}
      className={cn('inline-flex h-10 items-center gap-2 border px-3 text-[14px] transition-colors', done ? 'border-fg bg-fg text-bg' : 'border-line-strong')}
    >
      {done && <Check className="size-3.5" strokeWidth={2.5} />}
      {habit.title}
    </button>
  );
}
