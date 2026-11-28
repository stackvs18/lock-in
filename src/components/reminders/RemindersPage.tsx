import { PageHeader } from '@/components/Nav';
import { PausedBanner, PauseControl, PermissionCard } from '@/components/reminders/Banners';
import { Badge, Empty, SectionHead, TextButton, Toggle } from '@/components/ui/kit';
import { useNow } from '@/hooks';
import { cn } from '@/lib/cn';
import { KIND_LABELS, REMINDER_PRESETS } from '@/lib/presets';
import { describeReminder } from '@/lib/schedule';
import { dateKey, dayLabel, formatTime, fromNow } from '@/lib/time';
import { reminderNext } from '@/lib/upcoming';
import { haptic } from '@/native/bridge';
import { addReminder, updateReminder, useData } from '@/store/data';
import { useUI } from '@/store/ui';
import type { ReminderKind } from '@/types';

export function RemindersPage() {
  const now = useNow();
  const data = useData();
  const { reminders, settings } = data;
  const today = dateKey(now);
  const paused = settings.pausedUntil != null && settings.pausedUntil > now;

  return (
    <div className="grid gap-8">
      <PageHeader
        label="Lock In"
        title="Reminders"
        action={
          <TextButton className="text-fg" onClick={() => useUI.setState({ reminder: 'new' })}>
            + New
          </TextButton>
        }
      />

      <PermissionCard />
      {paused ? (
        <PausedBanner />
      ) : (
        reminders.length > 0 && (
          <div className="-mb-4 flex justify-start">
            <PauseControl />
          </div>
        )
      )}

      <section>
        {reminders.length === 0 && <Empty>No reminders yet. Start from one below, then change anything.</Empty>}
        {reminders.map((r) => {
          const next = reminderNext(r, data, now);
          return (
            <div key={r.id} className="flex items-center gap-4 border-b border-line py-4">
              <button type="button" onClick={() => useUI.setState({ reminder: r.id })} className={cn('min-w-0 flex-1 text-left', !r.enabled && 'opacity-45')}>
                <span className="flex items-center gap-2">
                  <span className="truncate font-medium">{r.title || 'Untitled'}</span>
                  {r.mode === 'alarm' ? <Badge>Alarm</Badge> : <Badge outline>Notify</Badge>}
                </span>
                <span className="mt-1 block text-[13px] leading-snug text-muted">{describeReminder(r, settings.clock)}</span>
                <span className="mt-1 block font-mono text-[11px] text-faint">
                  {!r.enabled ? 'Off' : next == null ? 'Never rings: pick some days or times' : `Next ${dateKey(next) === today ? '' : `${dayLabel(dateKey(next), today)} `}${formatTime(next, settings.clock)} · ${fromNow(next, now)}`}
                </span>
              </button>
              <Toggle
                checked={r.enabled}
                label={`${r.title} on`}
                onChange={(enabled) => {
                  haptic(10);
                  updateReminder(r.id, { enabled });
                }}
              />
            </div>
          );
        })}
      </section>

      <Presets />
    </div>
  );
}

export function Presets({ onPick }: { onPick?: (id: string) => void }) {
  const kinds = Object.keys(REMINDER_PRESETS) as ReminderKind[];
  return (
    <section>
      <SectionHead title="Start from" />
      <div className="grid grid-cols-2 gap-2">
        {kinds.map((kind) => {
          const p = REMINDER_PRESETS[kind];
          return (
            <button
              key={kind}
              type="button"
              onClick={() => {
                const id = addReminder({ ...p, title: p.title || 'New reminder' });
                haptic(15);
                useUI.setState({ reminder: id });
                onPick?.(id);
              }}
              className="flex min-h-16 flex-col items-start justify-center border border-line-strong px-3 py-2.5 text-left active:bg-raised"
            >
              <span className="text-[14px] font-medium">{kind === 'custom' ? 'Your own' : p.title}</span>
              <span className="mt-0.5 font-mono text-[10px] text-muted uppercase">{kind === 'custom' ? 'Blank' : `${KIND_LABELS[kind]} · ${p.mode === 'alarm' ? 'Alarm' : 'Notify'}`}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
