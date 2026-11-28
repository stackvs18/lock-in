import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { haptic } from '@/native/bridge';
import { showTab, useUI, type Tab } from '@/store/ui';

const TABS: { value: Tab; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'tasks', label: 'Tasks' },
  { value: 'reminders', label: 'Reminders' },
  { value: 'focus', label: 'Focus' },
  { value: 'settings', label: 'Settings' },
];

export function Nav() {
  const tab = useUI((s) => s.tab);
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg">
      <div className="mx-auto grid max-w-[560px] grid-cols-5">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            aria-current={tab === t.value ? 'page' : undefined}
            onClick={() => {
              if (tab !== t.value) haptic(8);
              showTab(t.value);
            }}
            className={cn('h-14 font-mono text-[12px] transition-colors', tab === t.value ? 'text-fg underline underline-offset-[6px]' : 'text-faint')}
          >
            {t.label}
          </button>
        ))}
      </div>
    </nav>
  );
}

export function PageHeader({ label, title, sub, action }: { label: string; title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="pt-safe">
      <div className="flex h-14 items-center justify-between gap-4">
        <span className="label">{label}</span>
        {action}
      </div>
      <h1 className="display mt-3 text-[44px]">{title}</h1>
      {sub && <p className="mt-2 text-muted">{sub}</p>}
    </header>
  );
}
