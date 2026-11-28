import type { Data, Pillar } from '@/types';
import { REMINDER_PILLAR } from '@/lib/catalog';
import { questsFor, resetDay, RESET_DAYS } from '@/lib/reset';
import { addDays, dateKey } from '@/lib/time';

/*
 * XP is worked out from what you've logged, never stored, so undoing something takes its XP back
 * and nothing drifts. Each source also feeds one of the four areas.
 */

export const XP = {
  task: 10,
  habit: 10,
  resetQuest: 15,
  count: 3,
  focusSession: 25,
  breatheMinute: 3,
  routine: 10,
  journal: 10,
  metric: 2,
  challengeDay: 10,
  challengeDone: 100,
  cleanDay: 5,
  bucket: 50,
};

export interface XpSummary {
  total: number;
  today: number;
  week: number;
  /** XP earned on each day. */
  perDay: Record<string, number>;
  pillars: Record<Pillar, number>;
  level: number;
  /** XP into this level, and the size of the level. */
  into: number;
  span: number;
  rank: string;
}

/** XP needed to reach a level: 0, 100, 300, 600, 1000… */
export const levelStart = (level: number) => 50 * level * (level - 1);

export function levelFor(xp: number): number {
  let level = 1;
  while (levelStart(level + 1) <= xp) level++;
  return level;
}

const RANKS: [number, string][] = [
  [1, 'Starter'],
  [3, 'Steady'],
  [5, 'Focused'],
  [8, 'Disciplined'],
  [12, 'Relentless'],
  [17, 'Unshakeable'],
  [23, 'Locked in'],
];

export const rankFor = (level: number) => [...RANKS].reverse().find(([l]) => level >= l)![1];

export function computeXp(d: Data, now = Date.now()): XpSummary {
  const pillars: Record<Pillar, number> = { body: 0, mind: 0, focus: 0, soul: 0 };
  const today = dateKey(now);
  const weekStart = addDays(today, -6);
  let total = 0;
  let todayXp = 0;
  let week = 0;
  const perDay: Record<string, number> = {};
  const add = (pillar: Pillar, xp: number, day?: string) => {
    if (!xp) return;
    pillars[pillar] += xp;
    total += xp;
    if (day) perDay[day] = (perDay[day] ?? 0) + xp;
    if (day === today) todayXp += xp;
    if (day && day >= weekStart && day <= today) week += xp;
  };

  const habitPillar = new Map(d.habits.map((h) => [h.id, h.pillar ?? 'mind'] as const));
  const reminderInfo = new Map(d.reminders.map((r) => [r.id, r] as const));
  const trackerPillar = new Map(d.trackers.map((t) => [t.id, t.pillar] as const));

  for (const [day, log] of Object.entries(d.days)) {
    add('focus', (log.tasks?.length ?? 0) * XP.task, day);
    for (const id of log.habits ?? []) add(habitPillar.get(id) ?? 'mind', XP.habit, day);
    for (const [id, n] of Object.entries(log.counts ?? {})) {
      const r = reminderInfo.get(id);
      const capped = Math.min(n, r?.goal ? r.goal : 10);
      add(r ? REMINDER_PILLAR[r.kind] : 'body', capped * XP.count, day);
    }
    add('focus', (log.focusSessions ?? 0) * XP.focusSession, day);
    add('mind', Math.round((log.breatheMinutes ?? 0) * XP.breatheMinute), day);
    add('body', (log.routines ?? 0) * XP.routine, day);
    for (const id of Object.keys(log.metrics ?? {})) add(trackerPillar.get(id) ?? 'body', XP.metric, day);
    if (d.reset && log.reset?.length) {
      const n = resetDay(d.reset.start, day);
      if (n >= 1 && n <= RESET_DAYS) {
        const quests = questsFor(d.reset.answers, n);
        for (const q of quests) if (log.reset.includes(q.id)) add(q.pillar, XP.resetQuest, day);
      }
    }
  }

  for (const [day, entry] of Object.entries(d.journal)) {
    if (entry.text.trim() || entry.gratitude.some((g) => g.trim()) || entry.mood != null) add('soul', XP.journal, day);
  }

  for (const c of d.challenges) {
    for (const day of c.done) add(c.pillar, XP.challengeDay, day);
    if (c.done.length >= c.length) add(c.pillar, XP.challengeDone);
  }

  for (const q of d.quests) if (q.done) add(q.pillar, q.xp, q.doneAt ? dateKey(q.doneAt) : undefined);

  for (const v of d.vices) {
    const clean = Math.floor((now - v.since) / 86_400_000);
    add(v.pillar, (clean + v.best) * XP.cleanDay);
  }

  for (const b of d.bucket) if (b.done) add('soul', XP.bucket, b.doneAt ? dateKey(b.doneAt) : undefined);

  const level = levelFor(total);
  return {
    total,
    today: todayXp,
    week,
    perDay,
    pillars,
    level,
    into: total - levelStart(level),
    span: levelStart(level + 1) - levelStart(level),
    rank: rankFor(level),
  };
}
