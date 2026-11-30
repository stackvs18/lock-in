import { useEffect, useRef, useState } from 'react';
import { setBarsDark, haptic } from '@/native/bridge';
import { finishFocusPhase, useData } from '@/store/data';
import { toast } from '@/store/toasts';

/** Re-render every `ms` so "in 24 min" stays true. */
export function useNow(ms = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    const onVisible = () => document.visibilityState === 'visible' && setNow(Date.now());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ms]);
  return now;
}

/** Light, dark or follow the phone. */
export function useTheme() {
  const theme = useData((d) => d.settings.theme);
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      setBarsDark(dark);
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  const glass = useData((d) => d.settings.glass);
  useEffect(() => {
    document.documentElement.dataset.glass = glass === false ? 'off' : 'on';
  }, [glass]);
}

/** Finishes the focus timer when it runs out, whichever page is open (or when the app comes back). */
export function useFocusWatcher() {
  useEffect(() => {
    const check = () => {
      const { focus } = useData.getState();
      if (!focus.endsAt || focus.endsAt > Date.now()) return;
      const wasFocus = focus.phase === 'focus';
      const next = finishFocusPhase();
      haptic(400);
      toast({ title: wasFocus ? 'Focus session done' : 'Break over', body: wasFocus ? (next === 'long' ? 'Take a long break' : 'Take a short break') : 'Back to it' });
    };
    check();
    const id = setInterval(check, 1000);
    return () => clearInterval(id);
  }, []);
}

/** Milliseconds a session has been running, paused when `running` is false. */
export function useElapsed(running: boolean, tick = 100): [number, () => void] {
  const acc = useRef(0);
  const since = useRef<number | null>(null);
  const [, force] = useState(0);

  useEffect(() => {
    if (!running) return;
    since.current = performance.now();
    const id = setInterval(() => force((n) => n + 1), tick);
    return () => {
      clearInterval(id);
      if (since.current != null) acc.current += performance.now() - since.current;
      since.current = null;
    };
  }, [running, tick]);

  const elapsed = acc.current + (since.current != null ? performance.now() - since.current : 0);
  const reset = () => {
    acc.current = 0;
    since.current = since.current != null ? performance.now() : null;
    force((n) => n + 1);
  };
  return [elapsed, reset];
}
