import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { BreathPattern, Routine } from '@/types';
import { Button, Chips, Meter, TextButton } from '@/components/ui/kit';
import { useElapsed } from '@/hooks';
import { cn } from '@/lib/cn';
import { formatCountdown, formatDuration } from '@/lib/time';
import { haptic, keepAwake } from '@/native/bridge';
import { logBreathing, logRoutine, useData } from '@/store/data';
import { useLayer, useUI } from '@/store/ui';

export function Player() {
  const player = useUI((s) => s.player);
  const pattern = useData((d) => (player?.type === 'breathe' ? d.patterns.find((p) => p.id === player.id) : undefined));
  const routine = useData((d) => (player?.type === 'routine' ? d.routines.find((r) => r.id === player.id) : undefined));
  const close = () => useUI.setState({ player: null });
  useLayer(player != null, close);

  useEffect(() => {
    if (!player) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
      keepAwake(false);
    };
  }, [player]);

  if (!player) return null;
  const key = `${player.type}:${player.id}`;
  return (
    <div className="pt-safe pb-safe fixed inset-0 z-50 flex flex-col bg-bg">
      {pattern && <BreathePlayer key={key} pattern={pattern} presetMinutes={player.type === 'breathe' ? player.minutes : undefined} close={close} />}
      {routine && <RoutinePlayer key={key} routine={routine} close={close} />}
      {!pattern && !routine && (
        <Frame label="Not found" close={close}>
          <p className="px-5 text-muted">That exercise was deleted.</p>
        </Frame>
      )}
    </div>
  );
}

function Frame({ label, close, children }: { label: ReactNode; close: () => void; children: ReactNode }) {
  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between px-5">
        <span className="label truncate">{label}</span>
        <TextButton className="text-fg" onClick={close}>
          Close
        </TextButton>
      </header>
      <div className="mx-auto flex min-h-0 w-full max-w-[560px] flex-1 flex-col">{children}</div>
    </>
  );
}

// ---------- breathing ----------

type Phase = { kind: 'in' | 'hold' | 'out' | 'rest'; seconds: number };
const PHASE_LABEL = { in: 'Breathe in', hold: 'Hold', out: 'Breathe out', rest: 'Hold' };
const PHASE_SHORT = { in: 'In', hold: 'Hold', out: 'Out', rest: 'Hold' };
const MIN_SCALE = 0.32;
const ease = (p: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, p)))) / 2;

function BreathePlayer({ pattern, presetMinutes, close }: { pattern: BreathPattern; presetMinutes?: number; close: () => void }) {
  const [minutes, setMinutes] = useState(presetMinutes ?? 2);
  const [stage, setStage] = useState<'setup' | 'running' | 'done'>(presetMinutes ? 'running' : 'setup');
  const [paused, setPaused] = useState(false);
  const running = stage === 'running' && !paused;
  const [elapsedMs, resetElapsed] = useElapsed(running, 33);
  const lastPhase = useRef(-1);

  const phases: Phase[] = (
    [
      { kind: 'in', seconds: pattern.inhale },
      { kind: 'hold', seconds: pattern.hold },
      { kind: 'out', seconds: pattern.exhale },
      { kind: 'rest', seconds: pattern.rest },
    ] as Phase[]
  ).filter((p) => p.seconds > 0);
  const cycle = phases.reduce((s, p) => s + p.seconds, 0) || 1;
  // Whole breaths only, so it always ends on an out-breath.
  const totalSeconds = Math.max(1, Math.ceil((minutes * 60) / cycle)) * cycle;
  const elapsed = elapsedMs / 1000;

  let t = elapsed % cycle;
  let index = 0;
  while (index < phases.length - 1 && t >= phases[index].seconds) {
    t -= phases[index].seconds;
    index++;
  }
  const phase = phases[index];
  const progress = t / phase.seconds;
  const scale =
    phase.kind === 'in' ? MIN_SCALE + (1 - MIN_SCALE) * ease(progress) : phase.kind === 'hold' ? 1 : phase.kind === 'out' ? 1 - (1 - MIN_SCALE) * ease(progress) : MIN_SCALE;
  const phaseNumber = Math.floor(elapsed / cycle) * phases.length + index;

  useEffect(() => {
    keepAwake(stage === 'running');
  }, [stage]);

  useEffect(() => {
    if (stage !== 'running') return;
    if (elapsed >= totalSeconds) {
      logBreathing(totalSeconds / 60);
      haptic(250);
      setStage('done');
      return;
    }
    if (phaseNumber !== lastPhase.current) {
      if (lastPhase.current !== -1) haptic(25);
      lastPhase.current = phaseNumber;
    }
  }, [elapsed, totalSeconds, phaseNumber, stage]);

  const start = () => {
    resetElapsed();
    lastPhase.current = -1;
    setPaused(false);
    setStage('running');
  };

  const end = () => {
    if (elapsed >= 20) logBreathing(Math.round(elapsed / 6) / 10);
    close();
  };

  return (
    <Frame label={`Breathe · ${pattern.name}`} close={stage === 'running' ? end : close}>
      {stage === 'setup' && (
        <div className="flex flex-1 flex-col justify-between px-5 pb-6">
          <div className="pt-6">
            <h2 className="display text-[44px]">{pattern.name}</h2>
            {pattern.note && <p className="mt-3 text-muted">{pattern.note}</p>}
            <p className="mt-6 font-mono text-[12px] text-muted">
              {phases.map((p) => `${PHASE_SHORT[p.kind]} ${p.seconds}s`).join(' · ')}
            </p>
          </div>
          <div className="grid gap-5">
            <span className="label">How long</span>
            <Chips options={[1, 2, 3, 5, 10].map((v) => ({ value: v, label: `${v} min` }))} isOn={(v) => v === minutes} onToggle={setMinutes} />
            <Button className="h-14 w-full" onClick={start}>
              Start
            </Button>
          </div>
        </div>
      )}

      {stage === 'running' && (
        <div className="flex flex-1 flex-col items-center justify-between px-5 pb-6">
          <div />
          <div className="relative grid size-[min(78vw,320px)] place-items-center rounded-full border border-line-strong">
            <div className="absolute inset-0 rounded-full bg-fg" style={{ transform: `scale(${scale})` }} />
            <span className="relative font-mono text-[28px] text-white tabular-nums mix-blend-difference">{Math.max(1, Math.ceil(phase.seconds - t))}</span>
          </div>
          <div className="grid w-full gap-6 text-center">
            <p className="display text-[36px]">{paused ? 'Paused' : PHASE_LABEL[phase.kind]}</p>
            <Meter value={elapsed / totalSeconds} />
            <div className="flex items-center justify-between font-mono text-[12px] text-muted">
              <span>{formatCountdown(totalSeconds - elapsed)} left</span>
              <div className="flex gap-6">
                <TextButton className="text-fg" onClick={() => setPaused(!paused)}>
                  {paused ? 'Resume' : 'Pause'}
                </TextButton>
                <TextButton onClick={end}>End</TextButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {stage === 'done' && <Done title="Nicely done" body={`${formatDuration(totalSeconds / 60)} of ${pattern.name.toLowerCase()}.`} again={start} close={close} />}
    </Frame>
  );
}

// ---------- routines ----------

const GET_READY = 3;

function RoutinePlayer({ routine, close }: { routine: Routine; close: () => void }) {
  const steps = routine.steps;
  const [index, setIndex] = useState(-1); // -1 = get ready
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState(false);
  const running = !paused && !done;
  const [elapsedMs, resetElapsed] = useElapsed(running, 100);
  const elapsed = elapsedMs / 1000;
  const step = index >= 0 ? steps[index] : null;
  const length = step ? step.seconds : GET_READY;

  const go = (i: number) => {
    resetElapsed();
    if (i >= steps.length) {
      logRoutine();
      haptic(250);
      setDone(true);
      return;
    }
    haptic(30);
    setIndex(Math.max(0, i));
  };

  useEffect(() => {
    keepAwake(!done);
  }, [done]);

  useEffect(() => {
    if (running && elapsed >= length) go(index + 1);
  }, [elapsed, length, running]);

  const restart = () => {
    resetElapsed();
    setIndex(-1);
    setPaused(false);
    setDone(false);
  };

  if (done) {
    return (
      <Frame label={routine.name} close={close}>
        <Done title="Done" body={routine.kind === 'eyes' ? 'Your eyes thank you.' : 'Loosened up. Back to it.'} again={restart} close={close} />
      </Frame>
    );
  }

  const next = steps[index + 1];
  const motion = step?.motion ?? 'none';
  const showGuide = routine.kind === 'eyes' && motion !== 'none';

  return (
    <Frame label={step ? `${routine.name} · ${index + 1} of ${steps.length}` : routine.name} close={close}>
      <div className="flex flex-1 flex-col px-5 pb-6">
        <div className={cn('relative my-4 grid flex-1 place-items-center overflow-hidden', paused && 'paused-anim')}>
          {showGuide ? (
            <div className="relative size-[280px]">
              <div className="absolute inset-0 border border-line" />
              <div className={cn('absolute top-1/2 left-1/2 -mt-3 -ml-3 size-6 rounded-full bg-fg', `eye-dot-${motion}`)} />
            </div>
          ) : (
            <span className="display text-[120px] leading-none tabular-nums">{Math.max(1, Math.ceil(length - elapsed))}</span>
          )}
        </div>

        <div className="grid gap-3">
          <span className="label">{step ? 'Now' : 'Get ready'}</span>
          <h2 className="display text-[34px]">{step ? step.title : steps[0]?.title}</h2>
          <p className="min-h-12 text-muted">{step ? step.detail : 'Starting in a moment.'}</p>
          <div className="mt-2 flex items-center justify-between font-mono text-[12px]">
            <span className="tabular-nums">{formatCountdown(length - elapsed)}</span>
            {next && step && <span className="truncate text-faint">Next: {next.title}</span>}
          </div>
          <Meter value={elapsed / length} />
          <div className="mt-3 grid grid-cols-3 gap-3">
            <Button variant="outline" disabled={index <= 0} onClick={() => go(index - 1)}>
              Back
            </Button>
            <Button onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</Button>
            <Button variant="outline" onClick={() => go(index + 1)}>
              Next
            </Button>
          </div>
        </div>
      </div>
    </Frame>
  );
}

function Done({ title, body, again, close }: { title: string; body: string; again: () => void; close: () => void }) {
  return (
    <div className="flex flex-1 flex-col justify-between px-5 pb-6">
      <div className="pt-16">
        <h2 className="display text-[56px]">{title}</h2>
        <p className="mt-3 text-muted">{body}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={again}>
          Again
        </Button>
        <Button onClick={close}>Close</Button>
      </div>
    </div>
  );
}
