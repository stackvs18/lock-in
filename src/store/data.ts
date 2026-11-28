import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BreathPattern, Data, DateKey, DayLog, FocusPhase, Habit, JournalEntry, Pillar, Reminder, ResetAnswers, Routine, Settings, Task, Tracker } from '@/types';
import { BUILT_IN_PATTERNS, BUILT_IN_ROUTINES, DEFAULT_SETTINGS, REMINDER_PRESETS, STARTER_REMINDERS, newId, type ReminderDraft } from '@/lib/presets';
import { STARTER_TRACKERS } from '@/lib/catalog';
import { firstMissedDay } from '@/lib/reset';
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
    vices: [],
    challenges: [],
    quests: [],
    bucket: [],
    journal: {},
    trackers: STARTER_TRACKERS.map((t, i) => ({ ...t, id: newId(), createdAt: now + i })),
    reset: null,
    name: '',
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
  const { focus: _focus, patterns, routines, ...rest } = get();
  return JSON.stringify({ app: 'lock-in', ...rest, patterns: patterns.filter((p) => !p.builtIn), routines: routines.filter((r) => !r.builtIn) });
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
    vices: parsed.vices ?? [],
    challenges: parsed.challenges ?? [],
    quests: parsed.quests ?? [],
    bucket: parsed.bucket ?? [],
    journal: parsed.journal ?? {},
    trackers: parsed.trackers ?? base.trackers,
    reset: parsed.reset ?? null,
    name: parsed.name ?? '',
  });
}

export function startOver() {
  set(fresh());
}

// ---------- habits & hobbies: area and weekly target ----------

export function addHabitFrom(item: { title: string; pillar: Pillar; perWeek?: number; days?: number[] }) {
  const habit: Habit = { id: newId(), title: item.title, days: item.days ?? [0, 1, 2, 3, 4, 5, 6], pillar: item.pillar, perWeek: item.perWeek, createdAt: Date.now() };
  set((d) => ({ habits: [...d.habits, habit] }));
}

// ---------- quit (vices) ----------

export function addVice(title: string, pillar: Pillar = 'soul') {
  set((d) => ({ vices: [...d.vices, { id: newId(), title, pillar, since: Date.now(), best: 0, slips: [], createdAt: Date.now() }] }));
}

/** Gave in: the clean run starts again, the best run is kept. */
export function slipVice(id: string) {
  const before = get();
  set((d) => ({
    vices: d.vices.map((v) => {
      if (v.id !== id) return v;
      const run = Math.floor((Date.now() - v.since) / 86_400_000);
      return { ...v, best: Math.max(v.best, run), since: Date.now(), slips: [...v.slips, Date.now()] };
    }),
  }));
  toast({ title: 'Counter reset', body: 'Day 1 again. You’ve got this.', action: { label: 'Undo', run: () => set(before) } });
}

export const renameVice = (id: string, title: string) => set((d) => ({ vices: d.vices.map((v) => (v.id === id ? { ...v, title } : v)) }));
export const deleteVice = (id: string) => withUndo('Removed', () => set((d) => ({ vices: d.vices.filter((v) => v.id !== id) })));

// ---------- challenges ----------

export function addChallenge(c: { title: string; note?: string; pillar: Pillar; length: number }) {
  set((d) => ({ challenges: [...d.challenges, { id: newId(), title: c.title, note: c.note ?? '', pillar: c.pillar, length: c.length, start: dateKey(), done: [], createdAt: Date.now() }] }));
}

export function toggleChallengeDay(id: string, day: DateKey = dateKey()) {
  set((d) => ({ challenges: d.challenges.map((c) => (c.id === id ? { ...c, done: c.done.includes(day) ? c.done.filter((x) => x !== day) : [...c.done, day] } : c)) }));
}

export const restartChallenge = (id: string) => set((d) => ({ challenges: d.challenges.map((c) => (c.id === id ? { ...c, start: dateKey(), done: [] } : c)) }));
export const deleteChallenge = (id: string) => withUndo('Challenge removed', () => set((d) => ({ challenges: d.challenges.filter((c) => c.id !== id) })));

// ---------- side quests ----------

export function addQuest(q: { title: string; note?: string; pillar: Pillar; xp?: number }) {
  set((d) => ({ quests: [...d.quests, { id: newId(), title: q.title, note: q.note ?? '', pillar: q.pillar, xp: q.xp ?? 50, done: false, doneAt: null, createdAt: Date.now() }] }));
}

export const toggleQuest = (id: string) =>
  set((d) => ({ quests: d.quests.map((q) => (q.id === id ? { ...q, done: !q.done, doneAt: q.done ? null : Date.now() } : q)) }));
export const deleteQuest = (id: string) => withUndo('Quest removed', () => set((d) => ({ quests: d.quests.filter((q) => q.id !== id) })));

// ---------- bucket list ----------

export const addBucket = (title: string) => set((d) => ({ bucket: [...d.bucket, { id: newId(), title, done: false, doneAt: null, createdAt: Date.now() }] }));
export const toggleBucket = (id: string) =>
  set((d) => ({ bucket: d.bucket.map((b) => (b.id === id ? { ...b, done: !b.done, doneAt: b.done ? null : Date.now() } : b)) }));
export const deleteBucket = (id: string) => withUndo('Removed', () => set((d) => ({ bucket: d.bucket.filter((b) => b.id !== id) })));

// ---------- journal ----------

export function updateJournal(day: DateKey, patch: Partial<JournalEntry>) {
  set((d) => {
    const current: JournalEntry = d.journal[day] ?? { mood: null, gratitude: ['', '', ''], text: '', updatedAt: 0 };
    return { journal: { ...d.journal, [day]: { ...current, ...patch, updatedAt: Date.now() } } };
  });
}

// ---------- trackers ----------

export function addTracker(t: Omit<Tracker, 'id' | 'createdAt'>) {
  set((d) => ({ trackers: [...d.trackers, { ...t, id: newId(), createdAt: Date.now() }] }));
}

export const updateTracker = (id: string, patch: Partial<Tracker>) => set((d) => ({ trackers: d.trackers.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
export const deleteTracker = (id: string) => withUndo('Tracker removed', () => set((d) => ({ trackers: d.trackers.filter((t) => t.id !== id) })));

export function logMetric(id: string, value: number | null, day: DateKey = dateKey()) {
  updateDay(day, (l) => {
    const metrics = { ...l.metrics };
    if (value == null || Number.isNaN(value)) delete metrics[id];
    else metrics[id] = value;
    return { ...l, metrics };
  });
}

// ---------- 66-day reset ----------

export function startReset(answers: ResetAnswers, hard: boolean) {
  set({ reset: { answers, start: dateKey(), hard, restarts: 0 } });
}

export const endReset = () => withUndo('Reset program ended', () => set({ reset: null }));

export function toggleResetQuest(questId: string, day: DateKey = dateKey()) {
  updateDay(day, (l) => {
    const done = l.reset ?? [];
    return { ...l, reset: done.includes(questId) ? done.filter((x) => x !== questId) : [...done, questId] };
  });
}

/** Hard mode: a missed day sends you back to day 1. Run when the app opens. */
export function enforceHardMode() {
  const d = get();
  if (!d.reset?.hard) return;
  const today = dateKey();
  const missed = firstMissedDay(d.reset, today, (day) => ({ log: d.days[day], journal: d.journal[day], reminders: d.reminders }));
  if (missed == null) return;
  set({ reset: { ...d.reset, start: today, restarts: d.reset.restarts + 1 } });
  toast({ title: `Hard mode: day ${missed} was missed`, body: 'Back to day 1. Lock in.', duration: 8000 });
}

export const setName = (name: string) => set({ name });
