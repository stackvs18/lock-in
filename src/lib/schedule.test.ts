import { describe, expect, it } from 'vitest';
import { describeSchedule, firesToday, nextFire, spacedTimes, windowMinutes } from '@/lib/schedule';
import type { Schedule } from '@/types';

const ALL = [0, 1, 2, 3, 4, 5, 6];
// Saturday 28 Nov 2026, local time.
const day = (h: number, m = 0, d = 28) => new Date(2026, 10, d, h, m).getTime();

describe('windowMinutes', () => {
  it('steps from start to end inclusive', () => {
    const s: Schedule = { type: 'interval', every: 90, from: '08:00', to: '22:00' };
    const mins = windowMinutes(s);
    expect(mins[0]).toBe(8 * 60);
    expect(mins.at(-1)).toBe(21 * 60 + 30);
    expect(mins).toHaveLength(10);
  });
  it('runs past midnight when the end is before the start', () => {
    expect(windowMinutes({ type: 'interval', every: 60, from: '22:00', to: '01:00' })).toEqual([1320, 1380, 1440, 1500]);
  });
  it('treats same start and end as all day without repeating the start', () => {
    const mins = windowMinutes({ type: 'interval', every: 360, from: '06:00', to: '06:00' });
    expect(mins).toEqual([360, 720, 1080, 1440]);
  });
  it('sorts and dedupes fixed times', () => {
    expect(windowMinutes({ type: 'times', times: ['14:00', '10:00', '10:00'] })).toEqual([600, 840]);
  });
});

describe('nextFire', () => {
  const water = { schedule: { type: 'interval', every: 90, from: '08:00', to: '22:00' } as Schedule, days: ALL };

  it('finds the next step in the window', () => {
    expect(nextFire(water, day(9, 10))).toBe(day(9, 30));
  });
  it('is strictly after the given moment', () => {
    expect(nextFire(water, day(9, 30))).toBe(day(11));
  });
  it('moves to tomorrow after the window closes', () => {
    expect(nextFire(water, day(21, 45))).toBe(day(8, 0, 29));
  });
  it('skips days that are off', () => {
    // 28 Nov 2026 is a Saturday; weekdays only means Monday 30th.
    expect(nextFire({ ...water, days: [1, 2, 3, 4, 5] }, day(23))).toBe(day(8, 0, 30));
  });
  it('picks up the overnight window that started yesterday', () => {
    const night = { schedule: { type: 'interval', every: 60, from: '22:00', to: '02:00' } as Schedule, days: [5] }; // Friday
    expect(nextFire(night, day(0, 30))).toBe(day(1));
  });
  it('works with fixed times', () => {
    const r = { schedule: { type: 'times', times: ['10:00', '12:00', '14:00', '16:00'] } as Schedule, days: ALL };
    expect(nextFire(r, day(12, 1))).toBe(day(14));
    expect(nextFire(r, day(17))).toBe(day(10, 0, 29));
  });
  it('returns null with no days', () => {
    expect(nextFire({ ...water, days: [] }, day(9))).toBeNull();
  });
});

describe('firesToday', () => {
  it('lists the fires that land today only', () => {
    const r = { schedule: { type: 'times', times: ['10:00', '16:00'] } as Schedule, days: ALL };
    expect(firesToday(r, day(12))).toEqual([day(10), day(16)]);
  });
});

describe('describeSchedule', () => {
  it('reads naturally', () => {
    expect(describeSchedule({ type: 'interval', every: 90, from: '08:00', to: '22:00' }, '12h')).toBe('Every 1 h 30 min, 8 AM to 10 PM');
    expect(describeSchedule({ type: 'times', times: ['14:00', '10:00'] }, '12h')).toBe('10 AM, 2 PM');
    expect(describeSchedule({ type: 'times', times: ['10:00'] }, '24h')).toBe('10:00');
  });
  it('makes evenly spaced times', () => {
    expect(spacedTimes('10:00', '16:00', 120)).toEqual(['10:00', '12:00', '14:00', '16:00']);
  });
});
