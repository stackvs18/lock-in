import { describe, expect, it } from 'vitest';
import { firstMissedDay, isQuestDone, questsFor, resetDay, resetState } from '@/lib/reset';
import { levelFor, levelStart } from '@/lib/xp';
import type { ResetAnswers, ResetProgram } from '@/types';

const answers: ResetAnswers = { areas: ['sleep', 'water', 'exercise', 'mind', 'screen', 'cold'], wake: '06:30', bedtime: '00:30', water: 3, fitness: 'none', screen: 5 };

describe('questsFor', () => {
  it('starts easy and gets harder', () => {
    const d1 = questsFor(answers, 1);
    const d66 = questsFor(answers, 66);
    const title = (qs: typeof d1, id: string) => qs.find((q) => q.id === id)?.title;
    expect(title(d1, 'pushups')).toBe('5 push-ups');
    expect(title(d66, 'pushups')).toBe('50 push-ups');
    expect(title(d1, 'water')).toBe('Drink 4 glasses of water');
    expect(title(d66, 'water')).toBe('Drink 8 glasses of water');
    expect(title(d1, 'cold')).toContain('15 s');
    expect(title(d66, 'cold')).toContain('3 min');
  });
  it('moves bedtime earlier toward eight hours before waking', () => {
    expect(questsFor(answers, 1).find((q) => q.id === 'bed')?.title).toBe('Lights out by 12:30 AM');
    expect(questsFor(answers, 5).find((q) => q.id === 'bed')?.title).toBe('Lights out by 12:15 AM');
    expect(questsFor(answers, 66).find((q) => q.id === 'bed')?.title).toBe('Lights out by 10:30 PM');
  });
  it('only includes chosen areas, plus gratitude', () => {
    expect(questsFor({ ...answers, areas: ['water'] }, 1).map((q) => q.id)).toEqual(['water', 'gratitude']);
  });
});

describe('progress', () => {
  const p: ResetProgram = { answers: { ...answers, areas: ['water'] }, start: '2026-11-26', hard: true, restarts: 0 };
  const done = new Set(['2026-11-26']);
  const ctx = (day: string) => ({
    log: { counts: {}, habits: [], tasks: [], focusMinutes: 0, focusSessions: 0, breatheMinutes: 0, routines: 0, reset: done.has(day) ? ['water'] : [] },
    journal: done.has(day) ? { mood: null, gratitude: ['a', 'b', 'c'], text: '', updatedAt: 0 } : undefined,
    reminders: [],
  });

  it('counts days', () => {
    expect(resetDay('2026-11-26', '2026-11-28')).toBe(3);
  });
  it('finds the first missed day for hard mode', () => {
    expect(firstMissedDay(p, '2026-11-28', ctx)).toBe(2);
    expect(firstMissedDay(p, '2026-11-27', ctx)).toBeNull();
  });
  it('tracks the streak without counting today against it', () => {
    const s = resetState(p, '2026-11-27', ctx);
    expect(s.history).toEqual([true, false]);
    expect(s.streak).toBe(1);
  });
  it('auto-ticks gratitude from the journal', () => {
    const q = questsFor(p.answers, 1).find((x) => x.id === 'gratitude')!;
    expect(isQuestDone(q, ctx('2026-11-26'))).toBe(true);
  });
});

describe('levels', () => {
  it('grows level by level', () => {
    expect([levelStart(1), levelStart(2), levelStart(3), levelStart(4)]).toEqual([0, 100, 300, 600]);
    expect(levelFor(0)).toBe(1);
    expect(levelFor(299)).toBe(2);
    expect(levelFor(300)).toBe(3);
  });
});
