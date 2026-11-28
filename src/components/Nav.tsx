import type { ReactNode } from 'react';
import { CircleUser, House, ListChecks, Sprout, Timer, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { haptic } from '@/native/bridge';
import { showTab, useUI, type Tab } from '@/store/ui';

const TABS: { value: Tab; label: string; icon: LucideIcon }[] = [
  { value: 'today', label: 'Today', icon: House },
  { value: 'plan', label: 'Plan', icon: ListChecks },
  { value: 'grow', label: 'Grow', icon: Sprout },
  { value: 'focus', label: 'Focus', icon: Timer },
  { value: 'me', label: 'Me', icon: CircleUser },
];

/** Floating glass bar. A pill slides under the current tab; taps spring. */
export function Nav() {
  const tab = useUI((s) => s.tab);
  const index = Math.max(0, TABS.findIndex((t) => t.value === tab));
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-4" style={{ paddingBottom: 'calc(var(--safe-bottom) + 12px)' }}>
      <div className="glass-strong pointer-events-auto relative mx-auto grid h-[68px] max-w-[440px] grid-cols-5 rounded-full p-1.5">
        <span
          aria-hidden
          className="absolute top-1.5 bottom-1.5 rounded-full bg-fg shadow-[0_6px_18px_-6px_rgb(0_0_0/0.5)] transition-[left] duration-[420ms] ease-[cubic-bezier(0.34,1.45,0.64,1)]"
          style={{ width: 'calc((100% - 0.75rem) / 5)', left: `calc(0.375rem + (100% - 0.75rem) / 5 * ${index})` }}
        />
        {TABS.map(({ value, label, icon: Icon }) => {
          const active = tab === value;
          return (
            <button
              key={value}
              type="button"
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                if (!active) haptic(8);
                showTab(value);
              }}
              className={cn(
                'relative z-10 flex flex-col items-center justify-center gap-0.5 rounded-full transition-[color,transform] duration-300 active:scale-90',
                active ? 'text-bg' : 'text-muted',
              )}
            >
              <Icon className={cn('size-[21px] transition-transform duration-300', active && 'scale-110')} strokeWidth={active ? 2.4 : 2} />
              <span className="text-[10px] font-semibold tracking-[0.01em]">{label}</span>
            </button>
          );
        })}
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
      <h1 className="display mt-1 text-[40px]">{title}</h1>
      {sub && <p className="mt-2 text-muted">{sub}</p>}
    </header>
  );
}
