import { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { PageHeader } from '@/components/Nav';
import { Button, Card, Field, Ring, Segmented, SectionHead, Stepper, TextButton, TextTabs, Toggle } from '@/components/ui/kit';
import { useNow } from '@/hooks';
import { cn } from '@/lib/cn';
import { dateKey, formatCountdown, formatDuration } from '@/lib/time';
import { haptic, keepAwake } from '@/native/bridge';
import { dayLog, finishFocusPhase, pauseFocus, resetFocus, setFocusPhase, startFocus, updateFocusSettings, useData } from '@/store/data';
import { useUI, type FocusTab } from '@/store/ui';
import type { FocusPhase } from '@/types';

const TABS: { value: FocusTab; label: string }[] = [
  { value: 'timer', label: 'Timer' },
  { value: 'breathe', label: 'Breathe' },
  { value: 'routines', label: 'Exercises' },
];

const PHASES: { value: FocusPhase; label: string }[] = [
  { value: 'focus', label: 'Focus' },
  { value: 'short', label: 'Short break' },
  { value: 'long', label: 'Long break' },
];

export function FocusPage() {
  const tab = useUI((s) => s.focusTab);
  return (
    <div className="grid gap-8">
      <div>
        <PageHeader label="Lock In" title={tab === 'timer' ? 'Focus' : tab === 'breathe' ? 'Breathe' : 'Exercises'} />
        <TextTabs label="Focus sections" className="mt-5" value={tab} options={TABS} onChange={(focusTab) => useUI.setState({ focusTab })} />
      </div>
      {tab === 'timer' && <Timer />}
      {tab === 'breathe' && <BreatheList />}
      {tab === 'routines' && <RoutineList />}
    </div>
  );
}

function Timer() {
  const now = useNow(250);
  const focus = useData((d) => d.focus);
  const settings = useData((d) => d.settings);
  // Select the stored days, then build the log: a selector that makes a new object every call loops forever.
  const days = useData((d) => d.days);
  const log = dayLog({ days }, dateKey(now));
  const running = focus.endsAt != null;
  const length = settings.focus[focus.phase] * 60;
  // The ticking `now` can be up to a tick old; read the real clock so Start doesn't flash 25:01.
  const left = running ? Math.min(length, Math.max(0, (focus.endsAt! - Math.max(now, Date.now())) / 1000)) : focus.remaining;
  const { longEvery } = settings.focus;

  useEffect(() => {
    keepAwake(running);
    return () => keepAwake(false);
  }, [running]);

  return (
    <div className="grid gap-10">
      <section className="glass rounded-[32px] p-5">
        <div className="flex items-center justify-between">
          <span className="label">{focus.phase === 'focus' ? `Session ${(focus.round % longEvery) + 1} of ${longEvery}` : focus.phase === 'short' ? 'Short break' : 'Long break'}</span>
          <div className="flex gap-1.5" aria-label={`${focus.round % longEvery} of ${longEvery} done this round`}>
            {Array.from({ length: longEvery }, (_, i) => (
              <span key={i} className={cn('size-2.5 rounded-full bg-line-strong', i < focus.round % longEvery || (focus.phase === 'long' && i < longEvery) ? 'bg-fg' : '')} />
            ))}
          </div>
        </div>
        <div className="mt-5 flex justify-center">
          <Ring value={1 - left / length} size={252} stroke={10}>
            <div className="text-center">
              <div className="display text-[64px] leading-none tabular-nums">{formatCountdown(left)}</div>
              <div className="mt-2 text-[13px] text-muted">{running ? 'Locked in' : left < length ? 'Paused' : 'Ready'}</div>
            </div>
          </Ring>
        </div>
        <div className="mt-6 grid grid-cols-[1fr_auto_auto] gap-3">
          <Button
            onClick={() => {
              haptic(20);
              if (running) pauseFocus();
              else startFocus();
            }}
          >
            {running ? 'Pause' : left < length ? 'Resume' : 'Start'}
          </Button>
          <Button variant="glass" onClick={resetFocus} disabled={!running && left >= length}>
            Reset
          </Button>
          <Button variant="glass" onClick={() => finishFocusPhase(true)}>
            Skip
          </Button>
        </div>
        <TextTabs label="Phase" className="mt-6 justify-center" value={focus.phase} options={PHASES} onChange={setFocusPhase} />
        <p className="mt-4 text-center text-[12px] text-muted">
          {log.focusSessions ? `Today: ${log.focusSessions} session${log.focusSessions === 1 ? '' : 's'} · ${formatDuration(log.focusMinutes)} focused` : 'No focus sessions yet today'}
        </p>
      </section>

      <section className="grid gap-6">
        <SectionHead title="Timer settings" />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Focus">
            <Stepper label="focus minutes" value={settings.focus.focus} min={5} max={180} step={5} onChange={(focus) => updateFocusSettings({ focus })} format={(v) => `${v} min`} />
          </Field>
          <Field label="Short break">
            <Stepper label="short break minutes" value={settings.focus.short} min={1} max={30} onChange={(short) => updateFocusSettings({ short })} format={(v) => `${v} min`} />
          </Field>
          <Field label="Long break">
            <Stepper label="long break minutes" value={settings.focus.long} min={5} max={60} step={5} onChange={(long) => updateFocusSettings({ long })} format={(v) => `${v} min`} />
          </Field>
          <Field label="Long break after">
            <Stepper label="sessions before a long break" value={settings.focus.longEvery} min={2} max={8} onChange={(longEvery) => updateFocusSettings({ longEvery })} format={(v) => `${v} sessions`} />
          </Field>
        </div>
        <Field label="When time is up">
          <Segmented
            label="When time is up"
            value={settings.focus.alert}
            options={[
              { value: 'alarm', label: 'Alarm' },
              { value: 'notification', label: 'Notification' },
            ]}
            onChange={(alert) => updateFocusSettings({ alert })}
          />
        </Field>
        <div className="glass flex items-center justify-between gap-4 rounded-[22px] px-4 py-3.5">
          <span>
            <span className="block">Start the next one by itself</span>
            <span className="block text-[13px] text-muted">Break starts when focus ends, and the other way round</span>
          </span>
          <Toggle checked={settings.focus.autoStart} onChange={(autoStart) => updateFocusSettings({ autoStart })} label="Auto start" />
        </div>
      </section>
    </div>
  );
}

function BreatheList() {
  const patterns = useData((d) => d.patterns);
  return (
    <section>
      <Card>
      {patterns.map((p) => (
        <div key={p.id} className="flex items-center gap-3 border-b border-line">
          <button type="button" onClick={() => useUI.setState({ player: { type: 'breathe', id: p.id } })} className="flex min-w-0 flex-1 items-center gap-4 py-4 text-left">
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{p.name}</span>
              <span className="mt-0.5 block text-[12px] text-muted tabular-nums">{[p.inhale, p.hold, p.exhale, p.rest].join(' · ')}</span>
              {p.note && <span className="mt-1 block text-[13px] text-muted">{p.note}</span>}
            </span>
            <ArrowRight className="size-4 shrink-0 text-faint" />
          </button>
          {!p.builtIn && <TextButton onClick={() => useUI.setState({ pattern: p.id })}>Edit</TextButton>}
        </div>
      ))}
      </Card>
      <p className="mt-3 px-1 text-[12px] text-faint">Seconds: in · hold · out · hold</p>
      <Button variant="glass" className="mt-6 w-full" onClick={() => useUI.setState({ pattern: 'new' })}>
        + New breathing pattern
      </Button>
    </section>
  );
}

function RoutineList() {
  const routines = useData((d) => d.routines);
  return (
    <section>
      <Card>
      {routines.map((r) => {
        const seconds = r.steps.reduce((s, x) => s + x.seconds, 0);
        return (
          <div key={r.id} className="flex items-center gap-3 border-b border-line">
            <button type="button" onClick={() => useUI.setState({ player: { type: 'routine', id: r.id } })} className="flex min-w-0 flex-1 items-center gap-4 py-4 text-left">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{r.name}</span>
                <span className="mt-0.5 block text-[12px] text-muted">
                  {r.kind === 'eyes' ? 'Eyes' : r.kind === 'stretch' ? 'Stretch' : 'Custom'} · {r.steps.length} step{r.steps.length === 1 ? '' : 's'} · {formatCountdown(seconds)}
                </span>
                {r.note && <span className="mt-1 block text-[13px] text-muted">{r.note}</span>}
              </span>
              <ArrowRight className="size-4 shrink-0 text-faint" />
            </button>
            <TextButton onClick={() => useUI.setState({ routine: r.id })}>{r.builtIn ? 'Copy' : 'Edit'}</TextButton>
          </div>
        );
      })}
      </Card>
      <Button variant="glass" className="mt-6 w-full" onClick={() => useUI.setState({ routine: 'new' })}>
        + New exercise routine
      </Button>
    </section>
  );
}
