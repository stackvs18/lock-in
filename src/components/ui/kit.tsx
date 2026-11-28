import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { weekdayLetter } from '@/lib/time';
import { useLayer } from '@/store/ui';

/** Rounded glass field. */
export const fieldClass =
  'glass h-12 w-full rounded-2xl px-4 text-[15px] outline-none transition-[box-shadow,border-color] placeholder:text-faint focus:border-line-strong focus:ring-2 focus:ring-fg/15';

// ---------- buttons ----------

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'solid' | 'glass' | 'outline' | 'text' };

export function Button({ variant = 'solid', className, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'press inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold disabled:pointer-events-none disabled:opacity-35',
        variant === 'solid' && 'bg-fg text-bg shadow-[0_8px_24px_-10px_rgb(0_0_0/0.45)]',
        (variant === 'glass' || variant === 'outline') && 'glass text-fg',
        variant === 'text' && 'h-10 px-3 text-muted',
        className,
      )}
      {...rest}
    />
  );
}

/** A small text action, like "+ Add". */
export function TextButton({ className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cn('press h-9 rounded-full px-3 text-[13px] font-semibold text-muted hover:text-fg disabled:opacity-35', className)} {...rest} />;
}

// ---------- check ----------

export function CheckCircle({ checked, onChange, label, size = 'md' }: { checked: boolean; onChange: () => void; label: string; size?: 'md' | 'lg' }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} onClick={onChange} className="press -m-2 grid shrink-0 place-items-center p-2">
      <span
        className={cn(
          'grid place-items-center rounded-full border-[1.5px] transition-colors duration-200',
          size === 'lg' ? 'size-8' : 'size-6',
          checked ? 'border-fg bg-fg text-bg' : 'border-line-strong bg-raised text-transparent',
        )}
      >
        <Check className={size === 'lg' ? 'size-4' : 'size-3.5'} strokeWidth={3} />
      </span>
    </button>
  );
}

// ---------- toggle ----------

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className="-m-1.5 shrink-0 p-1.5">
      <span className={cn('relative block h-[30px] w-[50px] rounded-full transition-colors duration-200', checked ? 'bg-fg' : 'bg-line-strong')}>
        <span
          className={cn(
            'absolute top-[3px] left-[3px] size-6 rounded-full shadow-[0_2px_6px_rgb(0_0_0/0.25)] transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]',
            checked ? 'translate-x-5 bg-bg' : 'bg-white',
          )}
        />
      </span>
    </button>
  );
}

// ---------- tabs ----------

interface TabsProps<T extends string | number> {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  className?: string;
  label?: string;
}

/** Glass pill with a highlight that slides to the chosen option. */
export function Segmented<T extends string | number>({ value, options, onChange, className, label }: TabsProps<T>) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="radiogroup" aria-label={label} className={cn('glass relative flex rounded-full p-1', className)}>
      <span
        aria-hidden
        className="absolute top-1 bottom-1 rounded-full bg-fg shadow-[0_4px_14px_-4px_rgb(0_0_0/0.4)] transition-[left] duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)]"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, left: `calc(0.25rem + (100% - 0.5rem) / ${options.length} * ${index})` }}
      />
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn('relative z-10 h-10 min-w-0 flex-1 truncate rounded-full font-semibold transition-colors duration-200', options.length > 4 ? 'px-1 text-[12px]' : 'px-2 text-[13px]', o.value === value ? 'text-bg' : 'text-muted')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Section switcher at the top of a page. Same look as Segmented. */
export const TextTabs = Segmented;

/** Wrapping pills, several may be on. */
export function Chips<T extends string | number>({ options, isOn, onToggle, className }: { options: { value: T; label: ReactNode }[]; isOn: (v: T) => boolean; onToggle: (v: T) => void; className?: string }) {
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={isOn(o.value)}
          onClick={() => onToggle(o.value)}
          className={cn('press h-10 min-w-10 rounded-full px-4 text-[13px] font-semibold', isOn(o.value) ? 'bg-fg text-bg' : 'glass text-muted')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** M T W T F S S circles. */
export function DayPicker({ days, onChange }: { days: number[]; onChange: (days: number[]) => void }) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const set = new Set(days);
  const toggle = (d: number) => onChange(set.has(d) ? days.filter((x) => x !== d) : [...days, d].sort());
  return (
    <div className="grid gap-3">
      <div className="flex justify-between gap-1.5">
        {order.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={set.has(d)}
            onClick={() => toggle(d)}
            className={cn('press grid aspect-square w-full max-w-11 place-items-center rounded-full text-[13px] font-semibold', set.has(d) ? 'bg-fg text-bg' : 'glass text-muted')}
          >
            {weekdayLetter(d)}
          </button>
        ))}
      </div>
      <div className="flex gap-1">
        <TextButton onClick={() => onChange([0, 1, 2, 3, 4, 5, 6])}>Every day</TextButton>
        <TextButton onClick={() => onChange([1, 2, 3, 4, 5])}>Weekdays</TextButton>
        <TextButton onClick={() => onChange([0, 6])}>Weekends</TextButton>
      </div>
    </div>
  );
}

// ---------- stepper ----------

export function Stepper({ value, onChange, min = 0, max = 999, step = 1, format, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; format?: (v: number) => ReactNode; label: string }) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  return (
    <div className="glass flex items-center rounded-full p-1" role="group" aria-label={label}>
      <button type="button" aria-label={`Less ${label}`} disabled={value <= min} onClick={() => onChange(clamp(value - step))} className="press grid size-10 place-items-center rounded-full bg-raised text-fg disabled:opacity-30">
        <Minus className="size-4" />
      </button>
      <span className="min-w-14 flex-1 text-center text-[14px] font-semibold tabular-nums">{format ? format(value) : value}</span>
      <button type="button" aria-label={`More ${label}`} disabled={value >= max} onClick={() => onChange(clamp(value + step))} className="press grid size-10 place-items-center rounded-full bg-raised text-fg disabled:opacity-30">
        <Plus className="size-4" />
      </button>
    </div>
  );
}

// ---------- confirm ----------

/** First tap arms it, second tap within 3s runs it. No dialogs. */
export function ConfirmButton({ onConfirm, children, confirmLabel = 'Tap again to confirm', className }: { onConfirm: () => void; children: ReactNode; confirmLabel?: string; className?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      onClick={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        onConfirm();
      }}
      className={cn('press h-10 rounded-full px-4 text-[13px] font-semibold', armed ? 'bg-fg text-bg' : 'text-muted', className)}
    >
      {armed ? confirmLabel : children}
    </button>
  );
}

// ---------- layout ----------

export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('grid gap-2.5', className)}>
      <span className="label px-1">{label}</span>
      {children}
      {hint && <span className="px-1 text-[13px] leading-snug text-muted">{hint}</span>}
    </div>
  );
}

export function SectionHead({ title, children, className }: { title: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-2 flex h-9 items-center justify-between gap-4 px-1', className)}>
      <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-muted">{title}</h2>
      {children}
    </div>
  );
}

/** Glass card for a group of rows. Rows inside use `border-b border-line`; the last loses it. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('card', className)}>{children}</div>;
}

export function Badge({ children, outline, className }: { children: ReactNode; outline?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[10px] leading-none font-semibold tracking-[0.02em] uppercase', outline ? 'bg-raised text-muted' : 'bg-fg text-bg', className)}>
      {children}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="card py-5 text-[14px] leading-relaxed text-muted">{children}</p>;
}

/** Rounded bar that fills. */
export function Meter({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-line', className)}>
      <div className="h-full rounded-full bg-fg transition-[width] duration-500 ease-out" style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }} />
    </div>
  );
}

/** Progress ring. */
export function Ring({ value, size = 64, stroke = 6, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line-strong)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--fg)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: 'stroke-dashoffset 600ms ease-out' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

// ---------- sheet ----------

/** Bottom sheet of glass. Back button, Escape and the backdrop close it. */
export function Sheet({ open, onClose, title, action, children }: { open: boolean; onClose: () => void; title: ReactNode; action?: ReactNode; children: ReactNode }) {
  useLayer(open, onClose);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px]" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        className="glass-strong relative flex max-h-[92dvh] w-full max-w-[560px] animate-[sheet-up_320ms_cubic-bezier(0.22,1,0.36,1)] flex-col rounded-t-[32px]"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line-strong" />
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 px-5">
          <span className="text-[15px] font-semibold">{title}</span>
          <div className="flex items-center gap-2">
            {action}
            <button type="button" onClick={onClose} className="press h-9 rounded-full bg-fg px-4 text-[13px] font-semibold text-bg">
              Done
            </button>
          </div>
        </header>
        <div className="pb-safe min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
          <div className="grid gap-7 pt-1 pb-8">{children}</div>
        </div>
      </section>
    </div>
  );
}
