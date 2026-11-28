import type { Reminder, Schedule } from '@/types';
import { atMinutes, describeDays, formatClock, formatDuration, startOfDay, toMinutes, type ClockStyle } from '@/lib/time';

/*
 * The same rules live in android/.../Scheduler.java, which is what actually rings while the app
 * is closed. This copy shows "next at 2:30 PM" and today's list in the app. Keep them in step.
 */

type Timed = Pick<Reminder, 'schedule' | 'days'>;

/** Minutes past midnight of the day a window starts on. Values past 1440 run into the next day. */
export function windowMinutes(schedule: Schedule): number[] {
  if (schedule.type === 'times') {
    return [...new Set(schedule.times.map(toMinutes))].sort((a, b) => a - b);
  }
  const every = Math.max(1, Math.round(schedule.every));
  const from = toMinutes(schedule.from);
  const to = toMinutes(schedule.to);
  // Same start and end means all day, so the end is left out (it would repeat the start).
  const end = to > from ? to : to < from ? to + 1440 : from + 1440;
  const inclusive = to !== from;
  const out: number[] = [];
  for (let m = from; inclusive ? m <= end : m < end; m += every) out.push(m);
  return out;
}

/** Fires for the window that starts on the day containing `day`. */
export function firesForDay(r: Timed, day: Date): number[] {
  if (!r.days.includes(day.getDay())) return [];
  return windowMinutes(r.schedule).map((m) => atMinutes(day, m));
}

/** The first fire strictly after `from` (ms), or null if it never fires. */
export function nextFire(r: Timed, from: number): number | null {
  const today = startOfDay(from);
  let best: number | null = null;
  for (let d = -1; d <= 8; d++) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d);
    for (const t of firesForDay(r, day)) {
      if (t > from && (best == null || t < best)) best = t;
    }
  }
  return best;
}

/** Every fire that lands on the calendar day of `now`, earliest first. */
export function firesToday(r: Timed, now: number): number[] {
  const today = startOfDay(now);
  const start = today.getTime();
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1).getTime();
  const out: number[] = [];
  for (const d of [-1, 0]) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d);
    for (const t of firesForDay(r, day)) if (t >= start && t < end) out.push(t);
  }
  return out.sort((a, b) => a - b);
}

/** "Every 1 h 30 min, 8 AM to 10 PM" or "10 AM, 12 PM, 2 PM". */
export function describeSchedule(schedule: Schedule, clock: ClockStyle): string {
  if (schedule.type === 'times') {
    if (schedule.times.length === 0) return 'No times set';
    const sorted = [...schedule.times].sort((a, b) => toMinutes(a) - toMinutes(b));
    const shown = sorted.slice(0, 4).map((t) => formatClock(t, clock));
    return sorted.length > 4 ? `${shown.join(', ')} +${sorted.length - 4}` : shown.join(', ');
  }
  const every = `Every ${formatDuration(schedule.every)}`;
  if (schedule.from === schedule.to) return `${every}, all day`;
  return `${every}, ${formatClock(schedule.from, clock)} to ${formatClock(schedule.to, clock)}`;
}

export function describeReminder(r: Reminder, clock: ClockStyle): string {
  return `${describeSchedule(r.schedule, clock)} · ${describeDays(r.days)}`;
}

/** Fixed times from a start to an end, a step apart: the "10, 12, 2, 4" helper. */
export function spacedTimes(from: string, to: string, stepMinutes: number): string[] {
  return windowMinutes({ type: 'interval', every: stepMinutes, from, to }).map((m) => {
    const x = m % 1440;
    return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
  });
}
