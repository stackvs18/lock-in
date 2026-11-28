import { PausedBanner, PauseControl, PermissionCard } from '@/components/reminders/Banners';
import { Badge, Button, Card, Empty, SectionHead, Toggle } from '@/components/ui/kit';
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

export function RemindersPanel() {
  const now = useNow();
  const data = useData();
  const { reminders, settings } = data;
  const today = dateKey(now);
  const paused = settings.pausedUntil != null && settings.pausedUntil > now;

  return (
    <div className="grid gap-8">
      <Button onClick={() => useUI.setState({ reminder: 'new' })}>+ New reminder</Button>

      <PermissionCard />
      {paused ? (
        <PausedBanner />
      ) : (
        reminders.length > 0 && (
          <div className="-my-3 flex justify-start">
            <PauseControl />
          </div>
        )
      )}

      {reminders.length === 0 && <Empty>No reminders yet. Start from one below, then change anything.</Empty>}
      {reminders.length > 0 && (
      <Card>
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
                <span className="mt-1 block text-[12px] text-faint">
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
      </Card>
      )}

      <Presets />
    </div>
  );
}

export function Presets({ onPick }: { onPick?: (id: string) => void }) {
  const kinds = Object.keys(REMINDER_PRESETS) as ReminderKind[];
  return (
    <section>
      <SectionHead title="Start from" />
      <div className="grid grid-cols-2 gap-2.5">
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
              className="press glass flex min-h-[72px] flex-col items-start justify-center rounded-[22px] px-4 py-3 text-left"
            >
              <span className="text-[14px] font-medium">{kind === 'custom' ? 'Your own' : p.title}</span>
              <span className="mt-1 text-[11px] font-medium text-muted">{kind === 'custom' ? 'Blank' : `${KIND_LABELS[kind]} · ${p.mode === 'alarm' ? 'Alarm' : 'Notify'}`}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
