import { useEffect, useState, type ReactNode } from 'react';
import { Button, Card, Chips, ConfirmButton, Field, Segmented, SectionHead, TextButton, Toggle } from '@/components/ui/kit';
import { cn } from '@/lib/cn';
import { updateNow, useOta, type UpdateResult } from '@/native/ota';
import { LockIn, type SettingsPage as NativePage } from '@/native/lockin';
import { refreshStatus, requestNotifications, useNative } from '@/native/bridge';
import { exportData, importData, startOver, updateSettings, useData } from '@/store/data';
import { toast } from '@/store/toasts';

export function SettingsPanel() {
  const settings = useData((d) => d.settings);

  return (
    <div className="grid gap-10">
      <Ringing />

      <section className="grid gap-6">
        <SectionHead title="Alarms" />
        <Field label="An alarm rings for" hint="Then it goes quiet and stays in your notifications as missed.">
          <Segmented
            label="Ring length"
            value={settings.ringFor}
            options={[
              { value: 30, label: '30 s' },
              { value: 60, label: '1 min' },
              { value: 120, label: '2 min' },
              { value: 300, label: '5 min' },
            ]}
            onChange={(ringFor) => updateSettings({ ringFor })}
          />
        </Field>
        <Field label="Snooze for tasks">
          <Chips options={[5, 10, 15, 30].map((v) => ({ value: v, label: `${v} min` }))} isOn={(v) => settings.snooze === v} onToggle={(snooze) => updateSettings({ snooze })} />
        </Field>
      </section>

      <section className="grid gap-6">
        <SectionHead title="Display" />
        <Field label="Theme">
          <Segmented
            label="Theme"
            value={settings.theme}
            options={[
              { value: 'system', label: 'Phone' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            onChange={(theme) => updateSettings({ theme })}
          />
        </Field>
        <Field label="Clock">
          <Segmented
            label="Clock"
            value={settings.clock}
            options={[
              { value: '12h', label: '2:30 PM' },
              { value: '24h', label: '14:30' },
            ]}
            onChange={(clock) => updateSettings({ clock })}
          />
        </Field>
        <Row title="Vibrate on taps" sub="And at each breath during exercises">
          <Toggle checked={settings.haptics} onChange={(haptics) => updateSettings({ haptics })} label="Vibrate on taps" />
        </Row>
        <Row title="Liquid glass" sub="Frosted see-through look. Turn off for plain black and white that runs faster on older phones">
          <Toggle checked={settings.glass !== false} onChange={(glass) => updateSettings({ glass })} label="Liquid glass" />
        </Row>
        <Row title="Keep the screen on" sub="While the focus timer or an exercise runs">
          <Toggle checked={settings.keepAwake} onChange={(keepAwake) => updateSettings({ keepAwake })} label="Keep the screen on" />
        </Row>
      </section>

      <Backup />
      <About />
    </div>
  );
}

function Row({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children: ReactNode }) {
  return (
    <div className="glass flex items-center justify-between gap-4 rounded-[22px] px-4 py-3.5">
      <span className="min-w-0">
        <span className="block">{title}</span>
        {sub && <span className="block text-[13px] text-muted">{sub}</span>}
      </span>
      {children}
    </div>
  );
}

// ---------- make sure it rings ----------

function Ringing() {
  const status = useNative((s) => s.status);
  useEffect(() => {
    refreshStatus();
  }, []);

  if (!status) return null;
  if (!status.native) {
    return (
      <section className="grid gap-3">
        <SectionHead title="Ringing" />
        <p className="text-muted">You’re in a browser. Alarms and notifications ring in the Android app; here everything else works so you can try it out.</p>
      </section>
    );
  }

  const open = (page: NativePage) => LockIn.openSettings({ page }).catch(() => LockIn.openSettings({ page: 'app' }));
  const items: { ok: boolean; title: string; why: string; fix: () => void; show?: boolean }[] = [
    {
      ok: status.notifications,
      title: 'Notifications',
      why: 'Needed for every reminder and alarm.',
      fix: () =>
        requestNotifications().then(() => {
          // Asked before and refused: Android won't ask again, so open the page instead.
          if (!useNative.getState().status?.notifications) open('notifications');
        }),
    },
    { ok: status.exactAlarms, title: 'Exact alarms', why: 'So reminders ring on the minute, not when Android gets round to it.', fix: () => open('exact'), show: status.sdk >= 31 },
    { ok: status.fullScreen, title: 'Full-screen alarms', why: 'So alarms show over the lock screen and wake the screen.', fix: () => open('fullscreen'), show: status.sdk >= 34 },
    { ok: status.alarmChannel, title: 'Alarm sound', why: 'The Alarms notification channel is turned off.', fix: () => open('channel:alarm') },
    { ok: status.reminderChannel, title: 'Reminder sound', why: 'The Reminders notification channel is turned off.', fix: () => open('channel:reminder') },
    {
      ok: status.batteryUnrestricted,
      title: 'Battery: unrestricted',
      why: `Some phones${/xiaomi|redmi|poco|oppo|vivo|realme|oneplus|samsung|huawei|honor/i.test(status.manufacturer) ? `, ${status.manufacturer} included,` : ''} stop apps in the background. Allow Lock In to run so reminders keep coming.`,
      fix: () => open('battery'),
    },
  ].filter((i) => i.show !== false);
  const problems = items.filter((i) => !i.ok).length;

  return (
    <section className="grid gap-2">
      <SectionHead title="Ringing">
        <span className={cn('text-[12px] font-semibold', problems ? 'text-fg' : 'text-muted')}>{problems ? `${problems} to fix` : 'All set'}</span>
      </SectionHead>
      <Card>
      {items.map((i) => (
        <div key={i.title} className="flex items-center gap-4 border-b border-line py-3.5">
          <span className={cn('size-2 shrink-0 rounded-full', i.ok ? 'bg-fg' : 'bg-line-strong')} />
          <span className="min-w-0 flex-1">
            <span className="block">{i.title}</span>
            {!i.ok && <span className="block text-[13px] leading-snug text-muted">{i.why}</span>}
          </span>
          {i.ok ? <span className="text-[12px] font-semibold text-muted">On</span> : <TextButton className="bg-fg text-bg hover:text-bg" onClick={i.fix}>Fix</TextButton>}
        </div>
      ))}
      </Card>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button variant="glass" onClick={() => open('channel:alarm')}>
          Alarm sound
        </Button>
        <Button variant="glass" onClick={() => open('channel:reminder')}>
          Notification sound
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="glass"
          onClick={() =>
            LockIn.test({ key: 'test:alarm', title: 'Test alarm', note: 'This is how an alarm looks and sounds.', mode: 'alarm', snooze: 5, route: 'today', label: 'Test', ringFor: useData.getState().settings.ringFor })
          }
        >
          Test alarm
        </Button>
        <Button
          variant="glass"
          onClick={() => LockIn.test({ key: 'test:notification', title: 'Test notification', note: 'This is how a reminder looks.', mode: 'notification', snooze: 5, route: 'today', label: 'Test', ringFor: 0 })}
        >
          Test notification
        </Button>
      </div>
      <p className="mt-1 text-[12px] text-faint">Turn the screen off right after “Test alarm” to see the lock-screen alarm.</p>
    </section>
  );
}

// ---------- backup ----------

function Backup() {
  const [restoring, setRestoring] = useState(false);
  const [text, setText] = useState('');

  const copy = async () => {
    const json = exportData();
    try {
      await navigator.clipboard.writeText(json);
      toast({ title: 'Backup copied', body: 'Paste it into a note or a message to yourself' });
    } catch {
      setText(json);
      setRestoring(true);
      toast({ title: 'Copy it from the box below' });
    }
  };

  return (
    <section className="grid gap-4">
      <SectionHead title="Backup" />
      <p className="text-[14px] text-muted">Everything stays on this phone. Copy a backup now and then, or before you switch phones.</p>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="glass" onClick={copy}>
          Copy backup
        </Button>
        <Button variant="glass" onClick={() => setRestoring(!restoring)}>
          Restore
        </Button>
      </div>
      {restoring && (
        <div className="grid gap-3">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder="Paste a backup here" className="glass w-full resize-none rounded-2xl p-4 font-mono text-[12px] outline-none" />
          <ConfirmButton
            confirmLabel="Replaces everything. Tap again"
            className="glass justify-self-start"
            onConfirm={() => {
              try {
                importData(text);
                setText('');
                setRestoring(false);
                toast({ title: 'Restored' });
              } catch (e) {
                toast({ title: 'Couldn’t restore', body: e instanceof Error ? e.message : 'Check the text' });
              }
            }}
          >
            Restore this backup
          </ConfirmButton>
        </div>
      )}
      <ConfirmButton confirmLabel="Deletes everything. Tap again" className="-ml-3 justify-self-start" onConfirm={startOver}>
        Start over
      </ConfirmButton>
    </section>
  );
}

// ---------- about ----------

function About() {
  const ota = useOta();
  const native = useNative((x) => x.status);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<UpdateResult | null>(null);
  const releases = `https://github.com/${__APP_REPO__}/releases/latest`;

  const run = async () => {
    setBusy(true);
    setResult(null);
    setResult(await updateNow());
    setBusy(false);
  };

  const status = busy
    ? ota.state === 'downloading'
      ? `Downloading ${ota.version}…`
      : 'Checking for updates…'
    : result === 'applied'
      ? 'Updating…'
      : result === 'installing'
        ? 'Downloaded. Tap Install (or Update) on the screen Android shows.'
        : result === 'needs-permission'
          ? 'Allow “Install unknown apps” for Lock In, come back, and tap Update again.'
          : result === 'needs-release'
            ? 'A bigger update is coming that needs a new APK. It isn’t released yet.'
            : result === 'error'
              ? `Couldn’t update: ${ota.state === 'error' ? ota.message : 'the download didn’t finish'}. Try again in a minute.`
              : result === 'latest'
                ? 'You’re on the latest version.'
                : ota.state === 'ready'
                  ? `Version ${ota.version} is downloaded. It applies next time you open the app.`
                  : 'The app checks for updates by itself when you open it. Tap below to update right now.';

  return (
    <section className="grid gap-4">
      <SectionHead title="About" />
      <div className="glass flex items-center justify-between gap-4 rounded-[22px] px-4 py-3.5">
        <span className="min-w-0">
          <span className="block font-medium">Lock In {__APP_VERSION__}</span>
          <span className="block text-[12px] text-muted">
            Build {__APP_BUILD__ || 'dev'}
            {native?.native ? ` · native ${native.nativeApi ?? 1}` : ''}
          </span>
        </span>
        <a href={releases} target="_blank" rel="noreferrer" className="press glass rounded-full px-4 py-2 text-[13px] font-semibold">
          Releases
        </a>
      </div>
      <p className="px-1 text-[13px] leading-relaxed text-muted">{status}</p>
      <Button onClick={run} disabled={busy}>
        {busy ? 'Updating…' : 'Update now'}
      </Button>
      <p className="text-[12px] leading-relaxed text-faint">Updates keep your data. Tasks, habits and reminders never leave this phone.</p>
    </section>
  );
}
