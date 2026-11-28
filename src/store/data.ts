import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BreathPattern, Data, DateKey, DayLog, FocusPhase, Habit, Reminder, Routine, Settings, Task } from '@/types';
import { BUILT_IN_PATTERNS, BUILT_IN_ROUTINES, DEFAULT_SETTINGS, REMINDER_PRESETS, STARTER_REMINDERS, newId, type ReminderDraft } from '@/lib/presets';
import { completeTask } from '@/lib/tasks';
import { dateKey } from '@/lib/time';
import { toast } from '@/store/toasts';

export const STORAGE_KEY = 'lockin:data';

const emptyDay = (): DayLog => ({ counts: {}, habits: [], tasks: [], focusMinutes: 0, focusSessions: 0, breatheMinutes: 0, routines: 0 });

function fresh(): Data {
  const now = Date.now();
  return {
    version: 1,
    tasks: [],
    reminders: STARTER_REMINDERS.map((kind, i) => ({ ...REMINDER_PRESETS[kind], id: newId(), createdAt: now + i })),
    habits: [],
    patterns: BUILT_IN_PATTERNS,
    routines: BUILT_IN_ROUTINES,
    settings: DEFAULT_SETTINGS,
    days: {},
    focus: { phase: 'focus', endsAt: null, remaining: DEFAULT_SETTINGS.focus.focus * 60, round: 0 },
  };
}

export const useData = create<Data>()(
  persist(() => fresh(), {
    name: STORAGE_KEY,
    version: 1,
    // Built-in exercises always come from the app, so updates to them reach old installs.
    merge: (persisted, current) => {
      const p = persisted as Partial<Data> | undefined;
      if (!p) return current;
      return {
        ...current,
        ...p,
        settings: { ...current.settings, ...p.settings, focus: { ...current.settings.focus, ...p.settings?.focus } },
        patterns: [...BUILT_IN_PATTERNS, ...(p.patterns ?? []).filter((x) => !x.builtIn)],
        routines: [...BUILT_IN_ROUTINES, ...(p.routines ?? []).filter((x) => !x.builtIn)],
      };
    },
  }),
);

const set = useData.setState;
const get = useData.getState;

/** Change one day's log. */
function updateDay(day: DateKey, fn: (log: DayLog) => DayLog) {
  set((d) => ({ days: { ...d.days, [day]: fn({ ...emptyDay(), ...d.days[day] }) } }));
}

export const dayLog = (d: Pick<Data, 'days'>, day: DateKey): DayLog => ({ ...emptyDay(), ...d.days[day] });

/** Snapshot now, offer to put it back. */
function withUndo(title: string, change: () => void) {
  const before = get();
  change();
  toast({ title, action: { label: 'Undo', run: () => set(before) } });
}

// ---------- tasks ----------

export function addTask(t: Partial<Task> & { title: string }): string {
  const id = newId();
  const task: Task = { note: '', date: null, time: null, alert: 'none', repeat: 'none', important: false, done: false, doneAt: null, ...t, id, createdAt: Date.now() };
  set((d) => ({ tasks: [...d.tasks, task] }));
  return id;
}

export const updateTask = (id: string, patch: Partial<Task>) =>
  set((d) => ({ tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

export function toggleTask(id: string) {
  const task = get().tasks.find((t) => t.id === id);
  if (!task) return;
  const today = dateKey();
  if (task.done) {
    updateTask(id, { done: false, doneAt: null });
    updateDay(dateKey(task.doneAt ?? Date.now()), (l) => ({ ...l, tasks: l.tasks.filter((x) => x !== id) }));
    return;
  }
  const before = get();
  const next = completeTask(task, today);
  set((d) => ({ tasks: d.tasks.map((t) => (t.id === id ? next : t)) }));
  updateDay(today, (l) => ({ ...l, tasks: [...l.tasks.filter((x) => x !== id), id] }));
  // A repeating task moves on instead of staying ticked, so undo is the way back.
  if (task.repeat !== 'none') toast({ title: 'Done', body: 'Moved to its next date', action: { label: 'Undo', run: () => set(before) } });
}

export const deleteTask = (id: string) => withUndo('Task deleted', () => set((d) => ({ tasks: d.tasks.filter((t) => t.id !== id) })));

export const clearDone = () => withUndo('Cleared done tasks', () => set((d) => ({ tasks: d.tasks.filter((t) => !t.done) })));

// ---------- habits ----------

export function addHabit(title: string, days = [0, 1, 2, 3, 4, 5, 6]) {
  const habit: Habit = { id: newId(), title, days, createdAt: Date.now() };
  set((d) => ({ habits: [...d.habits, habit] }));
}

export const updateHabit = (id: string, patch: Partial<Habit>) =>
  set((d) => ({ habits: d.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)) }));

export const deleteHabit = (id: string) => withUndo('Habit deleted', () => set((d) => ({ habits: d.habits.filter((h) => h.id !== id) })));

export function toggleHabit(id: string, day: DateKey = dateKey()) {
  updateDay(day, (l) => ({ ...l, habits: l.habits.includes(id) ? l.habits.filter((x) => x !== id) : [...l.habits, id] }));
}

// ---------- reminders ----------

export function addReminder(draft: ReminderDraft): string {
  const id = newId();
  set((d) => ({ reminders: [...d.reminders, { ...draft, id, createdAt: Date.now() }] }));
  return id;
}

export const updateReminder = (id: string, patch: Partial<Reminder>) =>
  set((d) => ({ reminders: d.reminders.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));

export const deleteReminder = (id: string) =>
  withUndo('Reminder deleted', () => set((d) => ({ reminders: d.reminders.filter((r) => r.id !== id) })));

/** +1 glass of water (or -1). */
export function bumpCount(id: string, delta: number, day: DateKey = dateKey()) {
  updateDay(day, (l) => ({ ...l, counts: { ...l.counts, [id]: Math.max(0, (l.counts[id] ?? 0) + delta) } }));
}

export const pauseReminders = (until: number | null) => updateSettings({ pausedUntil: until });

// ---------- exercises ----------

export function savePattern(p: Omit<BreathPattern, 'id'> & { id?: string }): string {
  const id = p.id ?? newId();
  set((d) => ({ patterns: d.patterns.some((x) => x.id === id) ? d.patterns.map((x) => (x.id === id ? { ...p, id } : x)) : [...d.patterns, { ...p, id }] }));
  return id;
}

export const deletePattern = (id: string) => withUndo('Pattern deleted', () => set((d) => ({ patterns: d.patterns.filter((p) => p.id !== id) })));

export function saveRoutine(r: Omit<Routine, 'id'> & { id?: string }): string {
  const id = r.id ?? newId();
  set((d) => ({ routines: d.routines.some((x) => x.id === id) ? d.routines.map((x) => (x.id === id ? { ...r, id } : x)) : [...d.routines, { ...r, id }] }));
  return id;
}

export const deleteRoutine = (id: string) => withUndo('Routine deleted', () => set((d) => ({ routines: d.routines.filter((r) => r.id !== id) })));

export function logBreathing(minutes: number) {
  if (minutes <= 0) return;
  updateDay(dateKey(), (l) => ({ ...l, breatheMinutes: Math.round((l.breatheMinutes + minutes) * 10) / 10 }));
}

export const logRoutine = () => updateDay(dateKey(), (l) => ({ ...l, routines: l.routines + 1 }));

// ---------- focus timer ----------

const phaseSeconds = (s: Settings, phase: FocusPhase) => s.focus[phase] * 60;

export function startFocus() {
  const { focus } = get();
  if (focus.endsAt) return;
  set({ focus: { ...focus, endsAt: Date.now() + focus.remaining * 1000 } });
}

export function pauseFocus() {
  const { focus } = get();
  if (!focus.endsAt) return;
  set({ focus: { ...focus, endsAt: null, remaining: Math.max(1, Math.round((focus.endsAt - Date.now()) / 1000)) } });
}

export function setFocusPhase(phase: FocusPhase) {
  const { focus, settings } = get();
  set({ focus: { ...focus, phase, endsAt: null, remaining: phaseSeconds(settings, phase) } });
}

export const resetFocus = () => setFocusPhase(get().focus.phase);

/** Finish the current phase (on time, or skipped) and line up the next one. */
export function finishFocusPhase(skipped = false) {
  const { focus, settings } = get();
  let round = focus.round;
  let next: FocusPhase;
  if (focus.phase === 'focus') {
    if (!skipped) {
      const minutes = settings.focus.focus;
      updateDay(dateKey(), (l) => ({ ...l, focusMinutes: l.focusMinutes + minutes, focusSessions: l.focusSessions + 1 }));
    }
    round = skipped ? round : round + 1;
    next = round > 0 && round % settings.focus.longEvery === 0 && !skipped ? 'long' : 'short';
  } else {
    if (focus.phase === 'long') round = 0;
    next = 'focus';
  }
  const remaining = phaseSeconds(settings, next);
  const autoStart = settings.focus.autoStart && !skipped;
  set({ focus: { phase: next, round, remaining, endsAt: autoStart ? Date.now() + remaining * 1000 : null } });
  return next;
}

// ---------- settings & data ----------

export function updateSettings(patch: Partial<Settings>) {
  set((d) => ({ settings: { ...d.settings, ...patch } }));
}

export function updateFocusSettings(patch: Partial<Settings['focus']>) {
  const before = get();
  const focus = { ...before.settings.focus, ...patch };
  set({ settings: { ...before.settings, focus } });
  // A stopped timer shows the new length straight away.
  if (!before.focus.endsAt) set({ focus: { ...before.focus, remaining: focus[before.focus.phase] * 60 } });
}

/** What the Android side reports: "done" on a reminder or task from its notification or alarm. */
export function applyNativeEvents(events: { key: string; action: string; at: number }[]) {
  for (const e of events) {
    if (e.action !== 'done') continue;
    if (e.key.startsWith('r:')) bumpCount(e.key.slice(2), 1, dateKey(e.at));
    if (e.key.startsWith('task:')) {
      const id = e.key.slice(5);
      const t = get().tasks.find((x) => x.id === id);
      if (t && !t.done) toggleTask(id);
    }
  }
}

export function exportData(): string {
  const { version, tasks, reminders, habits, patterns, routines, settings, days } = get();
  return JSON.stringify({ app: 'lock-in', version, tasks, reminders, habits, patterns: patterns.filter((p) => !p.builtIn), routines: routines.filter((r) => !r.builtIn), settings, days });
}

export function importData(text: string) {
  const parsed = JSON.parse(text) as Partial<Data> & { app?: string };
  if (parsed.app !== 'lock-in' || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.reminders)) {
    throw new Error('That is not a Lock In backup.');
  }
  const base = fresh();
  set({
    ...base,
    tasks: parsed.tasks,
    reminders: parsed.reminders,
    habits: parsed.habits ?? [],
    patterns: [...BUILT_IN_PATTERNS, ...(parsed.patterns ?? []).filter((p) => !p.builtIn)],
    routines: [...BUILT_IN_ROUTINES, ...(parsed.routines ?? []).filter((r) => !r.builtIn)],
    settings: { ...base.settings, ...parsed.settings, focus: { ...base.settings.focus, ...parsed.settings?.focus } },
    days: parsed.days ?? {},
  });
}

export function startOver() {
  set(fresh());
}
