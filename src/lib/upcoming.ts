import type { Data, Reminder } from '@/types';
import { nextFire } from '@/lib/schedule';
import { DAY, at } from '@/lib/time';

export interface Upcoming {
  key: string;
  title: string;
  at: number;
  kind: 'reminder' | 'task' | 'focus';
  alarm: boolean;
}

/** Next time a reminder rings, after any pause. */
export function reminderNext(r: Reminder, d: Pick<Data, 'settings'>, now: number): number | null {
  if (!r.enabled) return null;
  return nextFire(r, Math.max(now, d.settings.pausedUntil ?? 0));
}

/** What rings next across reminders, timed tasks and the focus timer. */
export function upcoming(d: Data, now: number, within = DAY, limit = 4): Upcoming[] {
  const out: Upcoming[] = [];
  for (const r of d.reminders) {
    const t = reminderNext(r, d, now);
    if (t != null && t - now <= within) out.push({ key: `r:${r.id}`, title: r.title || 'Reminder', at: t, kind: 'reminder', alarm: r.mode === 'alarm' });
  }
  for (const task of d.tasks) {
    if (task.done || !task.date || !task.time) continue;
    const t = at(task.date, task.time);
    if (t > now && t - now <= within) out.push({ key: `task:${task.id}`, title: task.title, at: t, kind: 'task', alarm: task.alert === 'alarm' });
  }
  if (d.focus.endsAt && d.focus.endsAt > now) {
    out.push({ key: 'focus', title: d.focus.phase === 'focus' ? 'Focus session ends' : 'Break ends', at: d.focus.endsAt, kind: 'focus', alarm: d.settings.focus.alert === 'alarm' });
  }
  return out.sort((a, b) => a.at - b.at).slice(0, limit);
}
