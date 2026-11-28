import { useState } from 'react';
import { ArrowLeft, Brain, Droplet, Dumbbell, Moon, ShowerHead, Smartphone, type LucideIcon } from 'lucide-react';
import type { ResetAnswers, ResetArea } from '@/types';
import { Button, Card, Chips, Field, Segmented, TextButton, fieldClass } from '@/components/ui/kit';
import { cn } from '@/lib/cn';
import { REMINDER_PRESETS } from '@/lib/presets';
import { AREA_LABELS, AREA_NOTES, questsFor } from '@/lib/reset';
import { fromMinutes, toMinutes } from '@/lib/time';
import { haptic } from '@/native/bridge';
import { addReminder, startReset, updateReminder, useData } from '@/store/data';
import { useLayer, useUI } from '@/store/ui';

const AREAS: { id: ResetArea; icon: LucideIcon }[] = [
  { id: 'sleep', icon: Moon },
  { id: 'water', icon: Droplet },
  { id: 'exercise', icon: Dumbbell },
  { id: 'mind', icon: Brain },
  { id: 'screen', icon: Smartphone },
  { id: 'cold', icon: ShowerHead },
];

const DEFAULTS: ResetAnswers = { areas: ['sleep', 'water', 'exercise', 'mind', 'screen'], wake: '06:30', bedtime: '00:00', water: 4, fitness: 'some', screen: 5 };
const QUEST_REMINDER = 'Your reset quests';

type Step = 'intro' | 'areas' | 'sleep' | 'water' | 'fitness' | 'screen' | 'mode' | 'preview';

/** A few questions, then a 66-day plan. Full screen, one question at a time. */
export function ResetSetup() {
  const open = useUI((s) => s.resetSetup);
  const close = () => useUI.setState({ resetSetup: false });
  useLayer(open, close);
  if (!open) return null;
  return (
    <div className="pt-safe pb-safe fixed inset-0 z-50 overflow-y-auto bg-bg">
      <SetupFlow close={close} />
    </div>
  );
}

function SetupFlow({ close }: { close: () => void }) {
  const existing = useData((d) => d.reset);
  const clock = useData((d) => d.settings.clock);
  const [a, setA] = useState<ResetAnswers>(existing?.answers ?? DEFAULTS);
  const [hard, setHard] = useState(existing?.hard ?? false);
  const steps: Step[] = [
    'intro',
    'areas',
    ...(a.areas.includes('sleep') ? (['sleep'] as Step[]) : []),
    ...(a.areas.includes('water') ? (['water'] as Step[]) : []),
    ...(a.areas.includes('exercise') ? (['fitness'] as Step[]) : []),
    ...(a.areas.includes('screen') ? (['screen'] as Step[]) : []),
    'mode',
    'preview',
  ];
  const [i, setI] = useState(existing ? 1 : 0);
  const step = steps[Math.min(i, steps.length - 1)];
  const next = () => (haptic(10), setI(Math.min(steps.length - 1, i + 1)));
  const back = () => (i === 0 ? close() : setI(i - 1));

  const start = () => {
    // Changing the plan keeps your day count; only a first start begins at day 1.
    if (existing) useData.setState({ reset: { ...existing, answers: a, hard } });
    else startReset(a, hard);
    // A morning nudge with the day's list, 30 minutes after waking.
    const time = fromMinutes(toMinutes(a.wake) + 30);
    const reminders = useData.getState().reminders;
    const mine = reminders.find((r) => r.title === QUEST_REMINDER);
    if (mine) updateReminder(mine.id, { schedule: { type: 'times', times: [time] }, enabled: true });
    else addReminder({ ...REMINDER_PRESETS.custom, title: QUEST_REMINDER, note: 'Open Lock In to see today’s list.', schedule: { type: 'times', times: [time] }, link: 'reset' });
    haptic(60);
    useUI.setState({ resetSetup: false, tab: 'grow', growTab: 'reset' });
  };

  return (
    <div className="mx-auto flex min-h-full max-w-[560px] flex-col px-5 pb-8">
      <header className="flex h-14 items-center justify-between">
        <button type="button" onClick={back} aria-label="Back" className="press glass grid size-10 place-items-center rounded-full">
          <ArrowLeft className="size-4" />
        </button>
        <div className="flex gap-1.5">
          {steps.map((s, n) => (
            <span key={s} className={cn('h-1.5 rounded-full transition-all duration-300', n === i ? 'w-6 bg-fg' : n < i ? 'w-1.5 bg-fg' : 'w-1.5 bg-line-strong')} />
          ))}
        </div>
        <TextButton onClick={close}>Close</TextButton>
      </header>

      <div key={step} className="flex flex-1 animate-[page-in_320ms_ease-out] flex-col gap-6 pt-6">
        {step === 'intro' && (
          <>
            <span className="label">Your 66-day reset</span>
            <h1 className="display text-[40px]">Let’s build your plan.</h1>
            <p className="text-muted">A few quick questions about how you live now. Lock In turns them into a daily list of small quests that get a little harder every week, so the habits actually stick.</p>
            <Card className="py-2">
              {['Takes about a minute', 'Starts where you are, not where you wish you were', 'Change it any time'].map((t) => (
                <div key={t} className="border-b border-line py-3 text-[15px]">
                  {t}
                </div>
              ))}
            </Card>
          </>
        )}

        {step === 'areas' && (
          <>
            <h1 className="display text-[32px]">What do you want to fix?</h1>
            <p className="text-muted">Pick as many as you like. You can always change this.</p>
            <div className="grid grid-cols-2 gap-2.5">
              {AREAS.map(({ id, icon: Icon }) => {
                const on = a.areas.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setA({ ...a, areas: on ? a.areas.filter((x) => x !== id) : [...a.areas, id] })}
                    className={cn('press flex min-h-[124px] flex-col items-start justify-between rounded-[24px] p-4 text-left', on ? 'bg-fg text-bg' : 'glass')}
                  >
                    <Icon className="size-6" />
                    <span>
                      <span className="block font-semibold">{AREA_LABELS[id]}</span>
                      <span className={cn('mt-0.5 block text-[12px] leading-snug', on ? 'opacity-70' : 'text-muted')}>{AREA_NOTES[id]}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {step === 'sleep' && (
          <>
            <h1 className="display text-[32px]">Your sleep</h1>
            <Field label="I want to wake up at">
              <input type="time" value={a.wake} onChange={(e) => e.target.value && setA({ ...a, wake: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="These days I usually fall asleep at" hint="Bedtime moves 15 minutes earlier every few days until you get 8 hours.">
              <input type="time" value={a.bedtime} onChange={(e) => e.target.value && setA({ ...a, bedtime: e.target.value })} className={fieldClass} />
            </Field>
          </>
        )}

        {step === 'water' && (
          <>
            <h1 className="display text-[32px]">How much water do you drink a day?</h1>
            <Chips
              options={[
                { value: 2, label: '1–2 glasses' },
                { value: 4, label: '3–4 glasses' },
                { value: 6, label: '5–6 glasses' },
                { value: 8, label: '7+ glasses' },
              ]}
              isOn={(v) => a.water === v}
              onToggle={(water) => setA({ ...a, water })}
            />
          </>
        )}

        {step === 'fitness' && (
          <>
            <h1 className="display text-[32px]">How active are you right now?</h1>
            <div className="grid gap-2.5">
              {(
                [
                  ['none', 'Barely', 'Mostly sitting, little exercise'],
                  ['some', 'Sometimes', 'A workout or a long walk now and then'],
                  ['regular', 'Regularly', 'Exercise most weeks'],
                ] as const
              ).map(([v, title, note]) => (
                <button key={v} type="button" onClick={() => setA({ ...a, fitness: v })} className={cn('press rounded-[22px] p-4 text-left', a.fitness === v ? 'bg-fg text-bg' : 'glass')}>
                  <span className="block font-semibold">{title}</span>
                  <span className={cn('mt-0.5 block text-[13px]', a.fitness === v ? 'opacity-70' : 'text-muted')}>{note}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 'screen' && (
          <>
            <h1 className="display text-[32px]">Hours on your phone a day?</h1>
            <p className="text-muted">Check Settings → Digital Wellbeing if you’re not sure. No judgement.</p>
            <Chips
              options={[
                { value: 2, label: 'Under 2 h' },
                { value: 3, label: '2–4 h' },
                { value: 5, label: '4–6 h' },
                { value: 7, label: '6 h or more' },
              ]}
              isOn={(v) => a.screen === v}
              onToggle={(screen) => setA({ ...a, screen })}
            />
          </>
        )}

        {step === 'mode' && (
          <>
            <h1 className="display text-[32px]">How strict?</h1>
            <Segmented
              label="Mode"
              value={hard ? 'hard' : 'normal'}
              options={[
                { value: 'normal', label: 'Normal' },
                { value: 'hard', label: 'Hard mode' },
              ]}
              onChange={(v) => setHard(v === 'hard')}
            />
            <p className="text-muted">
              {hard
                ? 'Miss a single day and you go back to day 1. Brutal, and it works.'
                : 'Missed days stay missed, and you carry on with the next one. Good for a first run.'}
            </p>
          </>
        )}

        {step === 'preview' && (
          <>
            <span className="label">Your plan</span>
            <h1 className="display text-[32px]">{existing ? 'Your updated plan.' : 'Day 1 starts today.'}</h1>
            <PreviewDay title="Day 1" quests={questsFor(a, 1, clock).map((q) => q.title)} />
            <PreviewDay title="Day 66" quests={questsFor(a, 66, clock).map((q) => q.title)} />
            <p className="text-[13px] text-muted">A morning reminder lists the day’s quests. Water, breathing and gratitude tick themselves when you do them in the app.</p>
          </>
        )}

        <div className="mt-auto pt-4">
          {step === 'preview' ? (
            <Button className="w-full" onClick={start}>
              {existing ? 'Save my plan' : 'Start day 1'}
            </Button>
          ) : (
            <Button className="w-full" onClick={next} disabled={step === 'areas' && a.areas.length === 0}>
              {step === 'intro' ? 'Let’s go' : 'Next'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function PreviewDay({ title, quests }: { title: string; quests: string[] }) {
  return (
    <section>
      <div className="mb-2 px-1 text-[13px] font-semibold text-muted">{title}</div>
      <Card>
        {quests.map((q) => (
          <div key={q} className="border-b border-line py-3 text-[15px]">
            {q}
          </div>
        ))}
      </Card>
    </section>
  );
}
