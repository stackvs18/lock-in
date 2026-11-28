import { useEffect, useRef } from 'react';
import { create } from 'zustand';

export type Tab = 'today' | 'tasks' | 'reminders' | 'focus' | 'settings';
export type FocusTab = 'timer' | 'breathe' | 'routines';
export type TasksTab = 'todo' | 'habits';

export type Player = { type: 'breathe'; id: string; minutes?: number } | { type: 'routine'; id: string };

interface UIState {
  tab: Tab;
  focusTab: FocusTab;
  tasksTab: TasksTab;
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
  tasksTab: 'todo',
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
  if (kind === 'today' || kind === 'tasks' || kind === 'reminders' || kind === 'focus' || kind === 'settings') showTab(kind);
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
