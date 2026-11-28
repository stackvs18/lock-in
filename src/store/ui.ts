import { useEffect, useRef } from 'react';
import { create } from 'zustand';

export type Tab = 'today' | 'plan' | 'grow' | 'focus' | 'me';
export type FocusTab = 'timer' | 'breathe' | 'routines';
export type PlanTab = 'tasks' | 'reminders';
export type GrowTab = 'reset' | 'habits' | 'quit' | 'challenges' | 'quests';
export type MeTab = 'stats' | 'journal' | 'track' | 'bucket' | 'settings';

export type Player = { type: 'breathe'; id: string; minutes?: number } | { type: 'routine'; id: string };

interface UIState {
  tab: Tab;
  focusTab: FocusTab;
  planTab: PlanTab;
  growTab: GrowTab;
  meTab: MeTab;
  /** Explore library open, on this kind. */
  explore: string | null;
  /** 66-day reset setup open. */
  resetSetup: boolean;
  /** Journal day open. */
  journalDay: string | null;
  /** Task being edited. */
  task: string | null;
  /** Reminder being edited, or 'new'. */
  reminder: string | null;
  habit: string | null;
  pattern: string | null;
  routine: string | null;
  player: Player | null;
}

export const useUI = create<UIState>(() => ({
  tab: 'today',
  focusTab: 'timer',
  planTab: 'tasks',
  growTab: 'reset',
  meTab: 'stats',
  explore: null,
  resetSetup: false,
  journalDay: null,
  task: null,
  reminder: null,
  habit: null,
  pattern: null,
  routine: null,
  player: null,
}));

export const showTab = (tab: Tab) => {
  useUI.setState({ tab });
  window.scrollTo({ top: 0 });
};

/** Open whatever a notification or reminder link points at. */
export function openRoute(route: string | null | undefined) {
  if (!route) return;
  const [kind, id] = route.split(':');
  if (kind === 'breathe' && id) return useUI.setState({ player: { type: 'breathe', id } });
  if (kind === 'routine' && id) return useUI.setState({ player: { type: 'routine', id } });
  if (kind === 'tasks' || kind === 'reminders') return go('plan', { planTab: kind });
  if (kind === 'settings') return go('me', { meTab: 'settings' });
  if (kind === 'reset') return go('grow', { growTab: 'reset' });
  if (kind === 'today' || kind === 'plan' || kind === 'grow' || kind === 'focus' || kind === 'me') showTab(kind);
}

/** Switch tab and sub-tab together. */
export function go(tab: Tab, sub: Partial<Pick<UIState, 'focusTab' | 'planTab' | 'growTab' | 'meTab'>> = {}) {
  useUI.setState({ tab, ...sub });
  window.scrollTo({ top: 0 });
}

// ---------- layers: sheets and players close with Android back or Escape, top first ----------

const layers: { close: () => void }[] = [];

/** Register an open sheet so the back button closes it. */
export function useLayer(open: boolean, close: () => void) {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => {
    if (!open) return;
    const entry = { close: () => ref.current() };
    layers.push(entry);
    return () => {
      const i = layers.indexOf(entry);
      if (i >= 0) layers.splice(i, 1);
    };
  }, [open]);
}

/** Close the top layer. False when nothing was open. */
export function closeTopLayer(): boolean {
  const top = layers.at(-1);
  if (!top) return false;
  top.close();
  return true;
}
