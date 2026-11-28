import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { weekdayLetter } from '@/lib/time';
import { useLayer } from '@/store/ui';

/** Underline field: no box, just a hairline that darkens on focus. */
export const fieldClass =
  'h-11 w-full border-0 border-b border-line bg-transparent px-0 text-[15px] outline-none transition-colors placeholder:text-faint focus:border-fg';

// ---------- buttons ----------

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'solid' | 'outline' | 'text' };

export function Button({ variant = 'solid', className, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex h-11 shrink-0 items-center justify-center gap-2 px-5 font-mono text-[12px] uppercase transition-colors disabled:pointer-events-none disabled:opacity-30',
        variant === 'solid' && 'bg-fg text-bg active:opacity-80',
        variant === 'outline' && 'border border-line-strong text-fg active:bg-raised',
        variant === 'text' && 'h-9 px-0 text-muted active:text-fg',
        className,
      )}
      {...rest}
    />
  );
}

/** A small mono text action, like "+ Add". */
export function TextButton({ className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cn('h-9 font-mono text-[12px] text-muted uppercase transition-colors active:text-fg hover:text-fg', className)} {...rest} />;
}

// ---------- check ----------

export function CheckCircle({ checked, onChange, label, size = 'md' }: { checked: boolean; onChange: () => void; label: string; size?: 'md' | 'lg' }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className="-m-2 grid shrink-0 place-items-center p-2"
    >
      <span
        className={cn(
          'grid place-items-center rounded-full border transition-colors',
          size === 'lg' ? 'size-7' : 'size-[22px]',
          checked ? 'border-fg bg-fg text-bg' : 'border-line-strong text-transparent',
        )}
      >
        <Check className={size === 'lg' ? 'size-4' : 'size-3.5'} strokeWidth={2.5} />
      </span>
    </button>
  );
}

// ---------- toggle ----------

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="-m-2 shrink-0 p-2"
    >
      <span className={cn('relative block h-[22px] w-10 rounded-full border transition-colors duration-150', checked ? 'border-fg bg-fg' : 'border-line-strong bg-transparent')}>
        <span
          className={cn(
            'absolute top-1/2 left-[3px] size-[14px] -translate-y-1/2 rounded-full transition-transform duration-150',
            checked ? 'translate-x-[18px] bg-bg' : 'bg-faint',
          )}
        />
      </span>
    </button>
  );
}

// ---------- text tabs ----------

interface TabsProps<T extends string> {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  className?: string;
  label?: string;
}

/** Row of mono words; the chosen one is ink, the rest are faint. */
export function TextTabs<T extends string>({ value, options, onChange, className, label }: TabsProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('no-scrollbar flex gap-x-5 overflow-x-auto', className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'h-9 shrink-0 font-mono text-[12px] whitespace-nowrap uppercase transition-colors',
            option.value === value ? 'text-fg underline underline-offset-[6px]' : 'text-faint',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Boxed choices for settings inside sheets: one row, equal widths. */
export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex border border-line-strong">
      {options.map((o, i) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'h-10 min-w-0 flex-1 px-2 font-mono text-[12px] uppercase transition-colors',
            i > 0 && 'border-l border-line-strong',
            o.value === value ? 'bg-fg text-bg' : 'text-muted',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Wrapping chips, several may be on. */
export function Chips<T extends string | number>({ options, isOn, onToggle, className }: { options: { value: T; label: ReactNode }[]; isOn: (v: T) => boolean; onToggle: (v: T) => void; className?: string }) {
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={isOn(o.value)}
          onClick={() => onToggle(o.value)}
          className={cn('h-9 min-w-9 border px-3 font-mono text-[12px] transition-colors', isOn(o.value) ? 'border-fg bg-fg text-bg' : 'border-line-strong text-muted')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** S M T W T F S, Monday first. */
export function DayPicker({ days, onChange }: { days: number[]; onChange: (days: number[]) => void }) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const set = new Set(days);
  const toggle = (d: number) => onChange(set.has(d) ? days.filter((x) => x !== d) : [...days, d].sort());
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-7 gap-1.5">
        {order.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={set.has(d)}
            onClick={() => toggle(d)}
            className={cn('h-10 border font-mono text-[12px] transition-colors', set.has(d) ? 'border-fg bg-fg text-bg' : 'border-line-strong text-muted')}
          >
            {weekdayLetter(d)}
          </button>
        ))}
      </div>
      <div className="flex gap-4">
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
    <div className="flex items-center border border-line-strong" role="group" aria-label={label}>
      <button type="button" aria-label={`Less ${label}`} disabled={value <= min} onClick={() => onChange(clamp(value - step))} className="grid size-10 place-items-center text-muted disabled:opacity-30">
        <Minus className="size-4" />
      </button>
      <span className="min-w-16 flex-1 text-center font-mono text-[13px] tabular-nums">{format ? format(value) : value}</span>
      <button type="button" aria-label={`More ${label}`} disabled={value >= max} onClick={() => onChange(clamp(value + step))} className="grid size-10 place-items-center text-muted disabled:opacity-30">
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
      className={cn('h-10 px-3 font-mono text-[12px] uppercase transition-colors', armed ? 'bg-fg text-bg' : 'text-muted', className)}
    >
      {armed ? confirmLabel : children}
    </button>
  );
}

// ---------- layout ----------

export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('grid gap-2', className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="text-[13px] leading-snug text-muted">{hint}</span>}
    </div>
  );
}

export function SectionHead({ title, children, className }: { title: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex h-9 items-center justify-between gap-4', className)}>
      <h2 className="label">{title}</h2>
      {children}
    </div>
  );
}

/** Inverted tag for states that need attention. */
export function Badge({ children, outline, className }: { children: ReactNode; outline?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex h-[18px] shrink-0 items-center px-1.5 font-mono text-[10px] leading-none uppercase', outline ? 'border border-line-strong text-muted' : 'bg-fg text-bg', className)}>
      {children}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-[14px] leading-relaxed text-muted">{children}</p>;
}

/** Thin line that fills. */
export function Meter({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn('h-[3px] w-full bg-line', className)}>
      <div className="h-full bg-fg transition-[width] duration-300" style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }} />
    </div>
  );
}

// ---------- sheet ----------

/** Bottom sheet. Back button, Escape and the backdrop close it. */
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
      <div className="absolute inset-0 bg-fg/15" onClick={onClose} />
      <section role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} className="relative flex max-h-[92dvh] w-full max-w-[560px] flex-col border-t border-line-strong bg-bg">
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 px-5">
          <span className="label">{title}</span>
          <div className="flex items-center gap-5">
            {action}
            <TextButton onClick={onClose} className="text-fg">
              Done
            </TextButton>
          </div>
        </header>
        <div className="pb-safe min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
          <div className="grid gap-7 pt-1 pb-8">{children}</div>
        </div>
      </section>
    </div>
  );
}
