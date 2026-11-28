import type { Clock, DateKey } from '@/types';

export type ClockStyle = '12h' | '24h';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const pad = (n: number) => String(n).padStart(2, '0');

export function dateKey(at: Date | number = new Date()): DateKey {
  const d = new Date(at);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: DateKey, n: number): DateKey {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

export function startOfDay(at: number): Date {
  const d = new Date(at);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function toMinutes(clock: Clock): number {
  const [h, m] = clock.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function fromMinutes(minutes: number): Clock {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** A moment on `day` at `minutes` past its midnight (may run into the next days). */
export function atMinutes(day: Date, minutes: number): number {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + Math.floor(minutes / 1440), Math.floor((minutes % 1440) / 60), minutes % 60).getTime();
}

/** The ms timestamp of a date and time. */
export function at(date: DateKey, time: Clock | null): number {
  return atMinutes(parseDateKey(date), time ? toMinutes(time) : 0);
}

/** "2:30 PM", "10 AM" or "14:30". */
export function formatClock(clock: Clock, style: ClockStyle): string {
  const minutes = toMinutes(clock);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (style === '24h') return `${pad(h)}:${pad(m)}`;
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 || 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${pad(m)} ${suffix}`;
}

export function formatTime(ms: number, style: ClockStyle): string {
  const d = new Date(ms);
  return formatClock(`${pad(d.getHours())}:${pad(d.getMinutes())}`, style);
}

/** "1 h 30 min", "45 min", "2 h". */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h && m) return `${h} h ${m} min`;
  if (h) return `${h} h`;
  return `${m} min`;
}

/** "now", "in 24 min", "in 1 h 54 min", "in 3 days". */
export function fromNow(ms: number, now = Date.now()): string {
  const diff = ms - now;
  if (diff < 45_000) return 'now';
  const minutes = Math.round(diff / MINUTE);
  if (minutes < 60 * 24) return `in ${formatDuration(minutes)}`;
  const days = Math.round(diff / DAY);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

/** "m:ss" or "h:mm:ss" for a countdown. */
export function formatCountdown(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const weekdayName = (day: number) => WEEKDAYS[day];
export const weekdayShort = (day: number) => WEEKDAYS[day].slice(0, 3);
export const weekdayLetter = (day: number) => WEEKDAYS[day][0];

/** "28 November" */
export function longDate(key: DateKey): string {
  const d = parseDateKey(key);
  return `${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`;
}

/** "Today", "Tomorrow", "Yesterday", "Mon 1 Dec", or "1 Dec 2027" in another year. */
export function dayLabel(key: DateKey, today: DateKey): string {
  if (key === today) return 'Today';
  if (key === addDays(today, 1)) return 'Tomorrow';
  if (key === addDays(today, -1)) return 'Yesterday';
  const d = parseDateKey(key);
  const t = parseDateKey(today);
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  if (d.getFullYear() !== t.getFullYear()) return `${base} ${d.getFullYear()}`;
  const diff = Math.round((d.getTime() - t.getTime()) / DAY);
  if (diff > 0 && diff < 7) return `${weekdayShort(d.getDay())} ${base}`;
  return base;
}

/** "Every day", "Weekdays", "Weekends", "Mon, Wed, Fri", "Never". */
export function describeDays(days: number[]): string {
  const set = new Set(days);
  if (set.size === 7) return 'Every day';
  if (set.size === 0) return 'No days';
  const weekdays = [1, 2, 3, 4, 5];
  if (set.size === 5 && weekdays.every((d) => set.has(d))) return 'Weekdays';
  if (set.size === 2 && set.has(0) && set.has(6)) return 'Weekends';
  // Monday first reads more naturally.
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => set.has(d)).map(weekdayShort).join(', ');
}

export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return 'Up late';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
