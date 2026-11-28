import { describe, expect, it } from 'vitest';
import { completeTask, groupTasks, nextDate, parseQuickAdd, streak } from '@/lib/tasks';
import type { Habit, Task } from '@/types';

// Saturday 28 Nov 2026, 3 PM.
const NOW = new Date(2026, 10, 28, 15, 0);

const task = (over: Partial<Task>): Task => ({
  id: Math.random().toString(36),
  title: 't',
  note: '',
  date: null,
  time: null,
  alert: 'none',
  repeat: 'none',
  important: false,
  done: false,
  doneAt: null,
  createdAt: 0,
  ...over,
});

describe('parseQuickAdd', () => {
  it('reads tomorrow and a time', () => {
    expect(parseQuickAdd('Call mom tomorrow 5pm', NOW)).toEqual({ title: 'Call mom', date: '2026-11-29', time: '17:00' });
    expect(parseQuickAdd('Call mom 5:30 pm tomorrow', NOW)).toEqual({ title: 'Call mom', date: '2026-11-29', time: '17:30' });
  });
  it('reads 24-hour times and "at"', () => {
    expect(parseQuickAdd('Gym at 18:30', NOW)).toEqual({ title: 'Gym', date: '2026-11-28', time: '18:30' });
    expect(parseQuickAdd('Gym at 6', NOW)).toEqual({ title: 'Gym', date: '2026-11-28', time: '18:00' });
  });
  it('puts a time that has passed on tomorrow', () => {
    expect(parseQuickAdd('Standup 10am', NOW)).toEqual({ title: 'Standup', date: '2026-11-29', time: '10:00' });
  });
  it('reads weekdays', () => {
    expect(parseQuickAdd('Submit report monday', NOW).date).toBe('2026-11-30');
    expect(parseQuickAdd('Laundry sat', NOW).date).toBe('2026-11-28');
  });
  it('leaves plain titles alone', () => {
    expect(parseQuickAdd('Read 20 pages', NOW)).toEqual({ title: 'Read 20 pages', date: null, time: null });
    expect(parseQuickAdd('tomorrow', NOW)).toEqual({ title: 'tomorrow', date: null, time: null });
  });
});

describe('repeats', () => {
  it('steps dates', () => {
    expect(nextDate('2026-11-27', 'weekdays')).toBe('2026-11-30');
    expect(nextDate('2026-01-31', 'monthly')).toBe('2026-02-28');
    expect(nextDate('2026-11-28', 'weekly')).toBe('2026-12-05');
  });
  it('moves a late daily task past today', () => {
    const t = completeTask(task({ date: '2026-11-25', repeat: 'daily' }), '2026-11-28');
    expect(t.date).toBe('2026-11-29');
    expect(t.done).toBe(false);
  });
  it('marks one-off tasks done', () => {
    expect(completeTask(task({}), '2026-11-28', 5).doneAt).toBe(5);
  });
});

describe('groupTasks', () => {
  it('sorts into sections', () => {
    const g = groupTasks(
      [task({ date: '2026-11-27' }), task({ date: '2026-11-28' }), task({ date: '2026-11-29' }), task({ date: '2026-12-10' }), task({}), task({ done: true })],
      '2026-11-28',
    );
    expect([g.overdue, g.today, g.tomorrow, g.upcoming, g.someday, g.done].map((x) => x.length)).toEqual([1, 1, 1, 1, 1, 1]);
  });
});

describe('streak', () => {
  const habit: Habit = { id: 'h', title: 'Read', days: [0, 1, 2, 3, 4, 5, 6], createdAt: 0 };
  it('counts back from yesterday when today is open', () => {
    const done = new Set(['2026-11-27', '2026-11-26']);
    expect(streak(habit, (d) => done.has(d), '2026-11-28')).toBe(2);
  });
  it('skips days the habit is not due', () => {
    const weekdays = { ...habit, days: [1, 2, 3, 4, 5] };
    const done = new Set(['2026-11-27', '2026-11-26']); // Fri, Thu; today is Saturday
    expect(streak(weekdays, (d) => done.has(d), '2026-11-28')).toBe(2);
  });
});
