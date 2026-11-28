import { useState } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import type { BreathPattern, Motion, Routine, RoutineStep } from '@/types';
import { Button, ConfirmButton, Field, Segmented, Sheet, Stepper, TextButton, fieldClass } from '@/components/ui/kit';
import { cn } from '@/lib/cn';
import { newId } from '@/lib/presets';
import { formatCountdown } from '@/lib/time';
import { deletePattern, deleteRoutine, savePattern, saveRoutine, useData } from '@/store/data';
import { useUI } from '@/store/ui';

// ---------- breathing pattern ----------

export function PatternSheet() {
  const id = useUI((s) => s.pattern);
  const existing = useData((d) => d.patterns.find((p) => p.id === id));
  const close = () => useUI.setState({ pattern: null });
  return id ? <PatternEditor key={id} initial={existing} close={close} /> : null;
}

function PatternEditor({ initial, close }: { initial?: BreathPattern; close: () => void }) {
  const [p, setP] = useState<Omit<BreathPattern, 'id'> & { id?: string }>(
    initial && !initial.builtIn ? initial : { name: '', note: '', inhale: 4, hold: 2, exhale: 6, rest: 0 },
  );
  const save = () => {
    if (p.name.trim()) savePattern({ ...p, name: p.name.trim(), builtIn: false });
    close();
  };
  const cycle = p.inhale + p.hold + p.exhale + p.rest;
  return (
    <Sheet open onClose={save} title={p.id ? 'Breathing pattern' : 'New breathing pattern'}>
      <input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="Name, like “Before sleep”" autoFocus={!p.id} className="w-full bg-transparent text-[24px] font-semibold tracking-[-0.03em] outline-none placeholder:font-normal" />
      <input value={p.note} onChange={(e) => setP({ ...p, note: e.target.value })} placeholder="What it’s for (optional)" className={fieldClass} />
      <div className="grid grid-cols-2 gap-4">
        {(
          [
            ['inhale', 'Breathe in', 1],
            ['hold', 'Hold', 0],
            ['exhale', 'Breathe out', 1],
            ['rest', 'Hold empty', 0],
          ] as const
        ).map(([key, label, min]) => (
          <Field key={key} label={label}>
            <Stepper label={label} value={p[key]} min={min} max={30} onChange={(v) => setP({ ...p, [key]: v })} format={(v) => `${v} s`} />
          </Field>
        ))}
      </div>
      <p className="px-1 text-[12px] text-muted">
        One breath is {cycle} seconds, about {Math.round((60 / cycle) * 10) / 10} a minute.
      </p>
      <div className="flex items-center justify-between border-t border-line pt-4">
        {p.id ? (
          <ConfirmButton
            className="-ml-3"
            onConfirm={() => {
              close();
              deletePattern(p.id!);
            }}
          >
            Delete
          </ConfirmButton>
        ) : (
          <span />
        )}
        <Button onClick={save} disabled={!p.name.trim()}>
          Save
        </Button>
      </div>
    </Sheet>
  );
}

// ---------- routine ----------

const MOTIONS: { value: Motion; label: string }[] = [
  { value: 'none', label: 'No guide' },
  { value: 'blink', label: 'Blink' },
  { value: 'horizontal', label: 'Side to side' },
  { value: 'vertical', label: 'Up and down' },
  { value: 'diagonal', label: 'Diagonals' },
  { value: 'circle', label: 'Circles' },
  { value: 'near-far', label: 'Near and far' },
];

export function RoutineSheet() {
  const id = useUI((s) => s.routine);
  const existing = useData((d) => d.routines.find((r) => r.id === id));
  const close = () => useUI.setState({ routine: null });
  return id ? <RoutineEditor key={id} initial={existing} close={close} /> : null;
}

const blankStep = (): RoutineStep => ({ id: newId(), title: '', detail: '', seconds: 30, motion: 'none' });

function RoutineEditor({ initial, close }: { initial?: Routine; close: () => void }) {
  const [r, setR] = useState<Omit<Routine, 'id'> & { id?: string }>(() => {
    if (!initial) return { name: '', note: '', kind: 'custom', steps: [blankStep()] };
    if (initial.builtIn) return { ...initial, id: undefined, builtIn: false, name: `${initial.name} (mine)`, steps: initial.steps.map((s) => ({ ...s, id: newId() })) };
    return initial;
  });
  const steps = r.steps;
  const setStep = (i: number, patch: Partial<RoutineStep>) => setR({ ...r, steps: steps.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const move = (i: number, d: number) => {
    const next = [...steps];
    const [s] = next.splice(i, 1);
    next.splice(i + d, 0, s);
    setR({ ...r, steps: next });
  };
  const valid = r.name.trim() && steps.some((s) => s.title.trim());
  const save = () => {
    if (valid) saveRoutine({ ...r, name: r.name.trim(), steps: steps.filter((s) => s.title.trim()) });
    close();
  };
  const total = steps.reduce((t, s) => t + s.seconds, 0);

  return (
    <Sheet open onClose={save} title={r.id ? 'Exercise routine' : 'New exercise routine'}>
      <input value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} placeholder="Name, like “Morning mobility”" autoFocus={!r.id} className="w-full bg-transparent text-[24px] font-semibold tracking-[-0.03em] outline-none placeholder:font-normal" />
      <input value={r.note} onChange={(e) => setR({ ...r, note: e.target.value })} placeholder="Short description (optional)" className={fieldClass} />
      <Field label="Type" hint={r.kind === 'eyes' ? 'Eye routines can show a moving dot to follow.' : undefined}>
        <Segmented
          label="Type"
          value={r.kind}
          options={[
            { value: 'eyes', label: 'Eyes' },
            { value: 'stretch', label: 'Stretch' },
            { value: 'custom', label: 'Other' },
          ]}
          onChange={(kind) => setR({ ...r, kind })}
        />
      </Field>

      <Field label={`Steps · ${steps.length} · ${formatCountdown(total)}`}>
        <div className="grid gap-3">
          {steps.map((s, i) => (
            <div key={s.id} className="glass grid gap-2 rounded-[22px] p-3">
              <div className="flex items-center gap-2">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-raised text-[11px] font-semibold">{i + 1}</span>
                <input value={s.title} onChange={(e) => setStep(i, { title: e.target.value })} placeholder="Step name" className={cn(fieldClass, 'h-9 flex-1')} />
                <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="grid size-8 place-items-center text-muted disabled:opacity-25">
                  <ArrowUp className="size-4" />
                </button>
                <button type="button" aria-label="Move down" disabled={i === steps.length - 1} onClick={() => move(i, 1)} className="grid size-8 place-items-center text-muted disabled:opacity-25">
                  <ArrowDown className="size-4" />
                </button>
                <button type="button" aria-label="Remove step" disabled={steps.length === 1} onClick={() => setR({ ...r, steps: steps.filter((_, j) => j !== i) })} className="grid size-8 place-items-center text-muted disabled:opacity-25">
                  <X className="size-4" />
                </button>
              </div>
              <input value={s.detail} onChange={(e) => setStep(i, { detail: e.target.value })} placeholder="How to do it (optional)" className={cn(fieldClass, 'h-9 text-[14px]')} />
              <div className="grid grid-cols-[1fr_auto] items-center gap-3">
                <Stepper label="seconds" value={s.seconds} min={5} max={600} step={5} onChange={(seconds) => setStep(i, { seconds })} format={formatCountdown} />
                {r.kind === 'eyes' && (
                  <select value={s.motion} onChange={(e) => setStep(i, { motion: e.target.value as Motion })} className="glass h-12 rounded-full px-3 text-[13px] font-medium" aria-label="Guide">
                    {MOTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          ))}
          <TextButton className="justify-self-start text-fg" onClick={() => setR({ ...r, steps: [...steps, blankStep()] })}>
            + Add step
          </TextButton>
        </div>
      </Field>

      <div className="flex items-center justify-between border-t border-line pt-4">
        {r.id ? (
          <ConfirmButton
            className="-ml-3"
            onConfirm={() => {
              close();
              deleteRoutine(r.id!);
            }}
          >
            Delete
          </ConfirmButton>
        ) : (
          <span />
        )}
        <Button onClick={save} disabled={!valid}>
          Save
        </Button>
      </div>
    </Sheet>
  );
}
