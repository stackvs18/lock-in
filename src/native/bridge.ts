import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { LockIn, isNative, type NativeOneOff, type NativeStatus, type SyncPayload } from '@/native/lockin';
import { KIND_LABELS, routeFor } from '@/lib/presets';
import { at, dateKey } from '@/lib/time';
import { addChallenge, addHabit, addQuest, addTask, addVice, applyNativeEvents, startReset, useData } from '@/store/data';
import { closeTopLayer, openRoute, showTab, useUI } from '@/store/ui';
import { create } from 'zustand';
import type { Data } from '@/types';

/** Everything Android needs to ring on time with the app closed. */
export function buildPayload(d: Data, now = Date.now()): SyncPayload {
  const oneOffs: NativeOneOff[] = [];
  for (const t of d.tasks) {
    if (t.done || t.alert === 'none' || !t.date || !t.time) continue;
    const when = at(t.date, t.time);
    if (when <= now) continue;
    oneOffs.push({ id: `task:${t.id}`, title: t.title, note: t.note || 'Task due', mode: t.alert, at: when, snooze: d.settings.snooze, route: 'tasks', label: 'Task' });
  }
  if (d.focus.endsAt && d.focus.endsAt > now) {
    const focusing = d.focus.phase === 'focus';
    oneOffs.push({
      id: 'focus',
      title: focusing ? 'Focus session done' : 'Break over',
      note: focusing ? 'Nice work. Take a break.' : 'Back to it. Lock in.',
      mode: d.settings.focus.alert,
      at: d.focus.endsAt,
      snooze: 5,
      route: 'focus',
      label: 'Focus',
    });
  }
  return {
    pausedUntil: d.settings.pausedUntil ?? 0,
    ringFor: d.settings.ringFor,
    reminders: d.reminders.map((r) => ({
      id: r.id,
      title: r.title || 'Reminder',
      note: r.note,
      mode: r.mode,
      schedule: r.schedule,
      days: r.days,
      enabled: r.enabled,
      snooze: r.snooze,
      route: routeFor(r),
      label: KIND_LABELS[r.kind],
    })),
    oneOffs,
  };
}

// ---------- status ----------

export const useNative = create<{ status: NativeStatus | null }>(() => ({ status: null }));

export async function refreshStatus() {
  try {
    useNative.setState({ status: await LockIn.status() });
  } catch {
    // Older native build without the method: leave it.
  }
}

export async function requestNotifications() {
  useNative.setState({ status: await LockIn.requestNotifications() });
}

// ---------- haptics, screen ----------

export function haptic(ms = 12) {
  if (!useData.getState().settings.haptics) return;
  LockIn.vibrate({ ms }).catch(() => {});
}

export function keepAwake(on: boolean) {
  if (on && !useData.getState().settings.keepAwake) return;
  LockIn.keepAwake({ on }).catch(() => {});
}

export function setBarsDark(dark: boolean) {
  if (!isNative) return;
  SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
}

// ---------- wiring ----------

let timer: ReturnType<typeof setTimeout> | undefined;
let lastSent = '';

function scheduleSync(delay = 400) {
  clearTimeout(timer);
  timer = setTimeout(sync, delay);
}

async function sync() {
  const payload = buildPayload(useData.getState());
  const json = JSON.stringify(payload);
  if (json === lastSent) return;
  lastSent = json;
  try {
    await LockIn.sync(payload);
    refreshStatus();
  } catch (e) {
    lastSent = '';
    console.error('Lock In: could not schedule reminders', e);
  }
}

async function pullEvents() {
  try {
    const { events } = await LockIn.takeEvents();
    if (events.length) applyNativeEvents(events);
  } catch {
    /* web or old build */
  }
}

/** Keep Android's alarms in step with the data, and bring back what happened while the app was closed. */
export function startBridge() {
  pullEvents();
  sync();
  refreshStatus();

  useData.subscribe((state, prev) => {
    if (state.reminders !== prev.reminders || state.tasks !== prev.tasks || state.settings !== prev.settings || state.focus !== prev.focus) {
      scheduleSync();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    pullEvents();
    // Past alerts drop out of the payload; a fresh sync also repairs anything the system cleared.
    lastSent = '';
    scheduleSync(50);
    refreshStatus();
  });

  if (!isNative) {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeTopLayer();
    });
    // In the browser, ?route=focus, ?route=breathe:box or ?route=sheet:reminder opens that page (handy for previews).
    previewRoute(new URLSearchParams(location.search).get('route'));
    return;
  }

  LockIn.addListener('changed', () => pullEvents());
  LockIn.addListener('route', ({ route }) => openRoute(route));
  LockIn.addListener('back', () => {
    if (closeTopLayer()) return;
    if (useUI.getState().tab !== 'today') return showTab('today');
    LockIn.exitApp();
  });
  LockIn.takeRoute()
    .then(({ route }) => openRoute(route))
    .catch(() => {});

  // First launch: ask for notifications straight away, since nothing can ring without them.
  LockIn.status()
    .then((s) => {
      if (s.notifications || localStorage.getItem(ASKED_KEY)) return;
      localStorage.setItem(ASKED_KEY, '1');
      return requestNotifications();
    })
    .catch(() => {});
}

const ASKED_KEY = 'lockin:asked-notifications';

/** Browser only: open screens that normally take a few taps, so each can be checked directly. */
function previewRoute(route: string | null) {
  const d = useData.getState();
  switch (route) {
    case 'sheet:reminder':
      return useUI.setState({ tab: 'plan', planTab: 'reminders', reminder: d.reminders[0]?.id ?? 'new' });
    case 'sheet:new-reminder':
      return useUI.setState({ tab: 'plan', planTab: 'reminders', reminder: 'new' });
    case 'sheet:task':
      return useUI.setState({ tab: 'plan', planTab: 'tasks', task: d.tasks[0]?.id ?? addTask({ title: 'Preview task', date: dateKey(), time: '17:00', alert: 'alarm', repeat: 'daily' }) });
    case 'sheet:habit':
      if (!d.habits.length) addHabit('Read 20 pages');
      return useUI.setState({ tab: 'grow', growTab: 'habits', habit: useData.getState().habits[0].id });
    case 'sheet:pattern':
      return useUI.setState({ tab: 'focus', focusTab: 'breathe', pattern: 'new' });
    case 'sheet:routine':
      return useUI.setState({ tab: 'focus', focusTab: 'routines', routine: 'eye-reset' });
    case 'grow:habits':
      return useUI.setState({ tab: 'grow', growTab: 'habits' });
    case 'grow:quit':
      if (!d.vices.length) addVice('Doomscrolling', 'focus');
      return useUI.setState({ tab: 'grow', growTab: 'quit' });
    case 'grow:challenges':
      if (!d.challenges.length) addChallenge({ title: '30-day push-up ladder', pillar: 'body', length: 30, note: 'Start at 10, add 3 every day.' });
      return useUI.setState({ tab: 'grow', growTab: 'challenges' });
    case 'grow:quests':
      if (!d.quests.length) addQuest({ title: 'Watch a sunrise', pillar: 'soul', xp: 50 });
      return useUI.setState({ tab: 'grow', growTab: 'quests' });
    case 'grow:reset-active':
      if (!d.reset) startReset({ areas: ['sleep', 'water', 'exercise', 'mind', 'screen', 'cold'], wake: '06:30', bedtime: '00:30', water: 3, fitness: 'some', screen: 5 }, false);
      return useUI.setState({ tab: 'grow', growTab: 'reset' });
    case 'reset-setup':
      return useUI.setState({ resetSetup: true });
    case 'explore':
      return useUI.setState({ tab: 'grow', explore: 'habit' });
    case 'me:journal':
    case 'me:track':
    case 'me:bucket':
    case 'me:settings':
      return useUI.setState({ tab: 'me', meTab: route.slice(3) as 'journal' });
    case 'focus:breathe':
      return useUI.setState({ tab: 'focus', focusTab: 'breathe' });
    case 'focus:routines':
      return useUI.setState({ tab: 'focus', focusTab: 'routines' });
    case 'breathe:running':
      return useUI.setState({ player: { type: 'breathe', id: 'box', minutes: 1 } });
    default:
      return openRoute(route);
  }
}
