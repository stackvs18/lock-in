import { useEffect, useState } from 'react';
import { Button, TextButton } from '@/components/ui/kit';
import { useNow } from '@/hooks';
import { DAY, HOUR, formatTime, startOfDay } from '@/lib/time';
import { LockIn } from '@/native/lockin';
import { refreshStatus, requestNotifications, useNative } from '@/native/bridge';
import { pauseReminders, useData } from '@/store/data';
import { showTab } from '@/store/ui';

/** Shown on Today when Android would stop reminders from ringing. */
export function PermissionCard() {
  const status = useNative((s) => s.status);
  useEffect(() => {
    refreshStatus();
  }, []);
  if (!status?.native) return null;

  if (!status.notifications) {
    return (
      <section className="border border-fg p-4">
        <p className="font-medium">Reminders can’t ring yet</p>
        <p className="mt-1 text-[14px] text-muted">Lock In needs permission to show notifications and alarms.</p>
        <Button className="mt-4 w-full" onClick={() => requestNotifications().catch(() => LockIn.openSettings({ page: 'notifications' }))}>
          Allow notifications
        </Button>
      </section>
    );
  }
  if (!status.exactAlarms || !status.fullScreen || !status.alarmChannel) {
    return (
      <section className="border border-line-strong p-4">
        <p className="font-medium">Alarms may be late or silent</p>
        <p className="mt-1 text-[14px] text-muted">
          {!status.exactAlarms ? 'Exact alarms are off, so Android can delay them.' : !status.alarmChannel ? 'The Alarms channel is turned off.' : 'Full-screen alarms are off, so alarms show as a notification instead of over the lock screen.'}
        </p>
        <Button variant="outline" className="mt-4 w-full" onClick={() => showTab('settings')}>
          Fix in Settings
        </Button>
      </section>
    );
  }
  return null;
}

export function PausedBanner() {
  const now = useNow();
  const until = useData((d) => d.settings.pausedUntil);
  const clock = useData((d) => d.settings.clock);
  if (!until || until <= now) return null;
  const forever = until - now > 300 * DAY;
  const tomorrow = startOfDay(now).getTime() + DAY;
  const when = forever ? 'until you resume' : until >= tomorrow + DAY ? `until ${new Date(until).toLocaleDateString()}` : `until ${until >= tomorrow ? 'tomorrow ' : ''}${formatTime(until, clock)}`;
  return (
    <section className="flex items-center justify-between gap-4 bg-fg px-4 py-3 text-bg">
      <span className="text-[14px]">Reminders paused {when}</span>
      <button type="button" onClick={() => pauseReminders(null)} className="h-8 shrink-0 font-mono text-[12px] uppercase underline underline-offset-4">
        Resume
      </button>
    </section>
  );
}

/** "Pause all" with a few lengths. */
export function PauseControl() {
  const [open, setOpen] = useState(false);
  const paused = useData((d) => d.settings.pausedUntil != null && d.settings.pausedUntil > Date.now());
  if (paused) return null;
  const pause = (until: number) => {
    pauseReminders(until);
    setOpen(false);
  };
  /** The next 7 AM: later today if it's still night, otherwise tomorrow. */
  const morning = () => {
    const today7 = startOfDay(Date.now()).getTime() + 7 * HOUR;
    return Date.now() < today7 ? today7 : today7 + DAY;
  };
  if (!open) return <TextButton onClick={() => setOpen(true)}>Pause all</TextButton>;
  return (
    <div className="flex flex-wrap items-center gap-x-4">
      <span className="label">Pause for</span>
      <TextButton className="text-fg" onClick={() => pause(Date.now() + HOUR)}>
        1 h
      </TextButton>
      <TextButton className="text-fg" onClick={() => pause(Date.now() + 3 * HOUR)}>
        3 h
      </TextButton>
      <TextButton className="text-fg" onClick={() => pause(morning())}>
        Till 7 AM
      </TextButton>
      <TextButton className="text-fg" onClick={() => pause(Date.now() + 3650 * DAY)}>
        Until I resume
      </TextButton>
      <TextButton onClick={() => setOpen(false)}>×</TextButton>
    </div>
  );
}
