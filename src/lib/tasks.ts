import type { DateKey, Habit, Repeat, Task } from '@/types';
import { addDays, dateKey, parseDateKey, toMinutes } from '@/lib/time';

// ---------- grouping ----------

export interface TaskGroups {
  overdue: Task[];
  today: Task[];
  tomorrow: Task[];
  upcoming: Task[];
  someday: Task[];
  done: Task[];
}

const byWhen = (a: Task, b: Task) =>
  (a.date ?? '9999').localeCompare(b.date ?? '9999') ||
  (a.time ? toMinutes(a.time) : 9999) - (b.time ? toMinutes(b.time) : 9999) ||
  Number(b.important) - Number(a.important) ||
  a.createdAt - b.createdAt;

export function groupTasks(tasks: Task[], today: DateKey): TaskGroups {
  const tomorrow = addDays(today, 1);
  const groups: TaskGroups = { overdue: [], today: [], tomorrow: [], upcoming: [], someday: [], done: [] };
  for (const t of [...tasks].sort(byWhen)) {
    if (t.done) groups.done.push(t);
    else if (!t.date) groups.someday.push(t);
    else if (t.date < today) groups.overdue.push(t);
    else if (t.date === today) groups.today.push(t);
    else if (t.date === tomorrow) groups.tomorrow.push(t);
    else groups.upcoming.push(t);
  }
  groups.done.sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  return groups;
}

// ---------- repeats ----------

export function nextDate(date: DateKey, repeat: Repeat): DateKey {
  switch (repeat) {
    case 'daily':
      return addDays(date, 1);
    case 'weekly':
      return addDays(date, 7);
    case 'weekdays': {
      let next = addDays(date, 1);
      while ([0, 6].includes(parseDateKey(next).getDay())) next = addDays(next, 1);
      return next;
    }
    case 'monthly': {
      const d = parseDateKey(date);
      const day = d.getDate();
      const target = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      target.setDate(Math.min(day, last));
      return dateKey(target);
    }
    default:
      return date;
  }
}

/**
 * Ticking a task. A repeating one moves to its next date after today instead of being done,
 * so a daily task ticked late doesn't come back as overdue.
 */
export function completeTask(task: Task, today: DateKey, now = Date.now()): Task {
  if (task.repeat === 'none') return { ...task, done: true, doneAt: now };
  let next = nextDate(task.date ?? today, task.repeat);
  while (next <= today) next = nextDate(next, task.repeat);
  return { ...task, date: next, done: false, doneAt: null };
}

export const REPEAT_LABELS: Record<Repeat, string> = {
  none: 'Once',
  daily: 'Daily',
  weekdays: 'Weekdays',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

// ---------- quick add ----------

const WEEKDAY_WORDS: [RegExp, number][] = [
  [/^sun(day)?$/, 0],
  [/^mon(day)?$/, 1],
  [/^tue(s|sday)?$/, 2],
  [/^wed(nesday)?$/, 3],
  [/^thu(r|rs|rsday)?$/, 4],
  [/^fri(day)?$/, 5],
  [/^sat(urday)?$/, 6],
];

export interface QuickAdd {
  title: string;
  date: DateKey | null;
  time: string | null;
}

/**
 * "Call mom tomorrow 5pm" → title "Call mom", tomorrow, 17:00.
 * Understands today/tonight/tomorrow/weekday names and 5pm, 5:30 pm, 17:30, "at 9", at the end.
 */
export function parseQuickAdd(text: string, now = new Date()): QuickAdd {
  const today = dateKey(now);
  let rest = text.trim();
  let date: DateKey | null = null;
  let time: string | null = null;

  for (let pass = 0; pass < 3; pass++) {
    let m: RegExpMatchArray | null;
    if (!time && (m = rest.match(/\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i))) {
      let h = Number(m[1]) % 12;
      if (m[3].toLowerCase() === 'pm') h += 12;
      const min = Number(m[2] ?? 0);
      if (Number(m[1]) <= 12 && min < 60) {
        time = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
        rest = rest.slice(0, m.index).trimEnd();
        continue;
      }
    }
    if (!time && (m = rest.match(/\s+(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)$/i))) {
      time = `${m[1].padStart(2, '0')}:${m[2]}`;
      rest = rest.slice(0, m.index).trimEnd();
      continue;
    }
    if (!time && (m = rest.match(/\s+at\s+(\d{1,2})$/i))) {
      let h = Number(m[1]);
      if (h >= 1 && h <= 23) {
        // "at 5" in the afternoon reads as 5 PM; 8 to 11 stay as morning.
        if (h >= 1 && h <= 7) h += 12;
        time = `${String(h).padStart(2, '0')}:00`;
        rest = rest.slice(0, m.index).trimEnd();
        continue;
      }
    }
    if (!date && (m = rest.match(/\s+(today|tonight|tomorrow|tmrw|tmr)$/i))) {
      const word = m[1].toLowerCase();
      date = word === 'today' || word === 'tonight' ? today : addDays(today, 1);
      if (word === 'tonight' && !time) time = '21:00';
      rest = rest.slice(0, m.index).trimEnd();
      continue;
    }
    if (!date && (m = rest.match(/\s+(?:on\s+)?([a-z]+)$/i))) {
      const word = m[1].toLowerCase();
      const hit = WEEKDAY_WORDS.find(([re]) => re.test(word));
      if (hit) {
        const diff = (hit[1] - now.getDay() + 7) % 7;
        date = addDays(today, diff);
        rest = rest.slice(0, m.index).trimEnd();
        continue;
      }
    }
    break;
  }

  if (!rest) return { title: text.trim(), date: null, time: null };
  if (time && !date) {
    // A time on its own means the next time it comes round.
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    date = toMinutes(time) > nowMinutes ? today : addDays(today, 1);
  }
  return { title: rest, date, time };
}

// ---------- habits ----------

/** Days in a row the habit was done, counting back from today (or yesterday if today isn't done yet). */
export function streak(habit: Habit, isDone: (day: DateKey) => boolean, today: DateKey): number {
  if (habit.days.length === 0) return 0;
  let count = 0;
  let day = today;
  if (!isDone(today)) day = addDays(today, -1);
  for (let i = 0; i < 400; i++) {
    const due = habit.days.includes(parseDateKey(day).getDay());
    if (due) {
      if (!isDone(day)) break;
      count++;
    }
    day = addDays(day, -1);
  }
  return count;
}

export const isDueOn = (habit: Habit, day: DateKey) => habit.days.includes(parseDateKey(day).getDay());
