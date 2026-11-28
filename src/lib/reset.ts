import type { DateKey, DayLog, JournalEntry, Pillar, Reminder, ResetAnswers, ResetArea, ResetProgram } from '@/types';
import { addDays, formatClock, formatDuration, fromMinutes, parseDateKey, toMinutes, type ClockStyle } from '@/lib/time';

/*
 * The 66-day reset: a program worked out from a few answers. Every day has a short list of quests
 * that get a little harder each week. Nothing is stored per day except which quests you ticked,
 * so the plan for any day can always be rebuilt from the answers.
 */

export const RESET_DAYS = 66;

export interface ResetQuest {
  id: string;
  area: ResetArea | 'journal';
  pillar: Pillar;
  title: string;
  detail: string;
  /** Ticks itself from what you did elsewhere in the app. */
  auto?: { kind: 'water' | 'breathe' | 'journal'; target: number };
}

export const AREA_LABELS: Record<ResetArea, string> = {
  sleep: 'Sleep',
  water: 'Water',
  exercise: 'Exercise',
  mind: 'Mind',
  screen: 'Screen time',
  cold: 'Cold showers',
};

export const AREA_NOTES: Record<ResetArea, string> = {
  sleep: 'A steady bedtime and wake time, moved earlier bit by bit',
  water: 'Up to eight glasses a day',
  exercise: 'Push-ups and walking, building to 100 a day',
  mind: 'Breathing, meditation and reading',
  screen: 'Less scrolling, phone-free mornings',
  cold: 'Finish showers cold, a few seconds more each week',
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
const roundTo = (n: number, step: number) => Math.max(step, Math.round(n / step) * step);

/** Minutes after noon, so a bedtime past midnight still counts as later. */
const afterNoon = (clock: string) => (toMinutes(clock) - 720 + 1440) % 1440;

/** Day number (1-based) of `today` in a program started on `start`. */
export function resetDay(start: DateKey, today: DateKey): number {
  return Math.round((parseDateKey(today).getTime() - parseDateKey(start).getTime()) / 86_400_000) + 1;
}

export function questsFor(a: ResetAnswers, day: number, clock: ClockStyle = '12h'): ResetQuest[] {
  const t = (day - 1) / (RESET_DAYS - 1);
  const has = (x: ResetArea) => a.areas.includes(x);
  const out: ResetQuest[] = [];

  if (has('sleep')) {
    // Aim for eight hours before the wake time; move bedtime 15 minutes earlier every four days.
    const goal = afterNoon(fromMinutes(toMinutes(a.wake) - 480));
    const now = afterNoon(a.bedtime);
    const shift = Math.min(Math.max(0, now - goal), 15 * Math.floor((day - 1) / 4));
    const bed = fromMinutes(now - shift + 720);
    out.push({ id: 'bed', area: 'sleep', pillar: 'body', title: `Lights out by ${formatClock(bed, clock)}`, detail: 'Same time every night, weekends too.' });
    out.push({ id: 'wake', area: 'sleep', pillar: 'focus', title: `Up at ${formatClock(a.wake, clock)}, no snooze`, detail: 'Feet on the floor at the first alarm.' });
    if (day >= 8) {
      const mins = day < 29 ? 30 : day < 50 ? 45 : 60;
      out.push({ id: 'winddown', area: 'sleep', pillar: 'mind', title: `No screens ${mins} min before bed`, detail: 'Read, stretch, or just lie down.' });
    }
  }

  if (has('water')) {
    const start = Math.min(8, Math.max(3, a.water + 1));
    const glasses = Math.round(lerp(start, 8, (day - 1) / 28));
    out.push({ id: 'water', area: 'water', pillar: 'body', title: `Drink ${glasses} glasses of water`, detail: 'Ticks itself when your water count gets there.', auto: { kind: 'water', target: glasses } });
  }

  if (has('exercise')) {
    const [p0, p1] = a.fitness === 'none' ? [5, 50] : a.fitness === 'some' ? [15, 80] : [30, 100];
    const [w0, w1] = a.fitness === 'none' ? [10, 40] : a.fitness === 'some' ? [20, 45] : [30, 60];
    out.push({ id: 'pushups', area: 'exercise', pillar: 'body', title: `${roundTo(lerp(p0, p1, t), 5)} push-ups`, detail: 'Split them into sets through the day. Knees down is fine.' });
    out.push({ id: 'walk', area: 'exercise', pillar: 'body', title: `Walk or run ${roundTo(lerp(w0, w1, t), 5)} min`, detail: 'Outside if you can.' });
  }

  if (has('mind')) {
    const minutes = Math.round(lerp(2, 15, t));
    out.push({ id: 'breathe', area: 'mind', pillar: 'mind', title: `Breathe or meditate ${minutes} min`, detail: 'Ticks itself after a breathing session in Focus.', auto: { kind: 'breathe', target: minutes } });
    if (day >= 3) out.push({ id: 'read', area: 'mind', pillar: 'mind', title: `Read ${roundTo(lerp(5, 25, t), 5)} pages`, detail: 'A real book, not a feed.' });
  }

  if (has('screen')) {
    const startLimit = Math.min(180, Math.max(60, a.screen * 30));
    const limit = roundTo(lerp(startLimit, 30, t), 15);
    out.push({ id: 'social', area: 'screen', pillar: 'focus', title: `Under ${formatDuration(limit)} on social apps`, detail: 'Check your phone’s screen time tonight.' });
    if (day >= 15) {
      const free = day < 40 ? 30 : 60;
      out.push({ id: 'morning', area: 'screen', pillar: 'focus', title: `Phone-free first ${free} min of the day`, detail: 'No feeds, no messages until then.' });
    }
  }

  if (has('cold')) {
    const seconds = roundTo(lerp(15, 180, t), 15);
    out.push({ id: 'cold', area: 'cold', pillar: 'soul', title: `End your shower with ${seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min${seconds % 60 ? ` ${seconds % 60} s` : ''}`} cold`, detail: 'Breathe slowly through it.' });
  }

  out.push({ id: 'gratitude', area: 'journal', pillar: 'soul', title: 'Write 3 things you’re grateful for', detail: 'Ticks itself when you fill them in the journal.', auto: { kind: 'journal', target: 3 } });
  return out;
}

export interface DayContext {
  log: DayLog | undefined;
  journal: JournalEntry | undefined;
  reminders: Reminder[];
}

export function isQuestDone(q: ResetQuest, ctx: DayContext): boolean {
  if (ctx.log?.reset?.includes(q.id)) return true;
  if (!q.auto) return false;
  if (q.auto.kind === 'water') {
    const glasses = ctx.reminders.filter((r) => r.kind === 'water').reduce((s, r) => s + (ctx.log?.counts[r.id] ?? 0), 0);
    return glasses >= q.auto.target;
  }
  if (q.auto.kind === 'breathe') return (ctx.log?.breatheMinutes ?? 0) >= q.auto.target;
  return (ctx.journal?.gratitude ?? []).filter((g) => g.trim()).length >= q.auto.target;
}

export interface ResetState {
  day: number;
  finished: boolean;
  /** Days fully done so far (before today), and today if it's done. */
  completeDays: number;
  /** Complete days in a row up to yesterday (or today if done). */
  streak: number;
  /** Per day so far: true done, false missed. */
  history: boolean[];
}

export function resetState(p: ResetProgram, today: DateKey, ctxFor: (day: DateKey) => DayContext): ResetState {
  const day = resetDay(p.start, today);
  const history: boolean[] = [];
  for (let d = 1; d <= Math.min(day, RESET_DAYS); d++) {
    const key = addDays(p.start, d - 1);
    history.push(questsFor(p.answers, d).every((q) => isQuestDone(q, ctxFor(key))));
  }
  let streak = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i]) streak++;
    else if (i === history.length - 1 && day <= RESET_DAYS) continue; // today isn't over yet
    else break;
  }
  return { day, finished: day > RESET_DAYS, completeDays: history.filter(Boolean).length, streak, history };
}

/** Hard mode: the first past day that wasn't finished, if any. */
export function firstMissedDay(p: ResetProgram, today: DateKey, ctxFor: (day: DateKey) => DayContext): number | null {
  const day = Math.min(resetDay(p.start, today), RESET_DAYS + 1);
  for (let d = 1; d < day; d++) {
    if (!questsFor(p.answers, d).every((q) => isQuestDone(q, ctxFor(addDays(p.start, d - 1))))) return d;
  }
  return null;
}
