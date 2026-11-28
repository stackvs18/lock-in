import { create } from 'zustand';

export interface Toast {
  id: number;
  title: string;
  body?: string;
  action?: { label: string; run: () => void };
  duration?: number;
}

interface ToastState {
  toasts: Toast[];
  dismiss: (id: number) => void;
}

let seq = 0;

export const useToasts = create<ToastState>((set) => ({
  toasts: [],
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function toast(t: Omit<Toast, 'id'>) {
  const id = ++seq;
  // One at a time reads better on a phone.
  useToasts.setState((s) => ({ toasts: [...s.toasts.slice(-1), { ...t, id }] }));
  return id;
}
