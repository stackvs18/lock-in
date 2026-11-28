import { useEffect, useState, type ReactNode } from 'react';
import { PageHeader } from '@/components/Nav';
import { Button, Chips, ConfirmButton, Field, Segmented, SectionHead, TextButton, Toggle } from '@/components/ui/kit';
import { cn } from '@/lib/cn';
import { LockIn, type SettingsPage as NativePage } from '@/native/lockin';
import { refreshStatus, requestNotifications, useNative } from '@/native/bridge';
import { exportData, importData, startOver, updateSettings, useData } from '@/store/data';
import { toast } from '@/store/toasts';

export function SettingsPage() {
  const settings = useData((d) => d.settings);

  return (
    <div className="grid gap-12">
      <PageHeader label="Lock In" title="Settings" />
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
    <div className="flex items-center justify-between gap-4">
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
        <span className={cn('font-mono text-[11px] uppercase', problems ? 'text-fg' : 'text-muted')}>{problems ? `${problems} to fix` : 'All set'}</span>
      </SectionHead>
      {items.map((i) => (
        <div key={i.title} className="flex items-center gap-4 border-b border-line py-3">
          <span className={cn('size-2 shrink-0 rounded-full', i.ok ? 'bg-fg' : 'border border-fg')} />
          <span className="min-w-0 flex-1">
            <span className="block">{i.title}</span>
            {!i.ok && <span className="block text-[13px] leading-snug text-muted">{i.why}</span>}
          </span>
          {i.ok ? <span className="font-mono text-[11px] text-muted uppercase">On</span> : <TextButton className="text-fg underline underline-offset-4" onClick={i.fix}>Fix</TextButton>}
        </div>
      ))}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={() => open('channel:alarm')}>
          Alarm sound
        </Button>
        <Button variant="outline" onClick={() => open('channel:reminder')}>
          Notification sound
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="outline"
          onClick={() =>
            LockIn.test({ key: 'test:alarm', title: 'Test alarm', note: 'This is how an alarm looks and sounds.', mode: 'alarm', snooze: 5, route: 'today', label: 'Test', ringFor: useData.getState().settings.ringFor })
          }
        >
          Test alarm
        </Button>
        <Button
          variant="outline"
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
        <Button variant="outline" onClick={copy}>
          Copy backup
        </Button>
        <Button variant="outline" onClick={() => setRestoring(!restoring)}>
          Restore
        </Button>
      </div>
      {restoring && (
        <div className="grid gap-3">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder="Paste a backup here" className="w-full resize-none border border-line-strong bg-transparent p-3 font-mono text-[12px] outline-none focus:border-fg" />
          <ConfirmButton
            confirmLabel="Replaces everything. Tap again"
            className="justify-self-start border border-line-strong"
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
  const [check, setCheck] = useState<{ state: 'idle' | 'checking' | 'latest' | 'error' } | { state: 'update'; version: string; url: string }>({ state: 'idle' });
  const releases = `https://github.com/${__APP_REPO__}/releases/latest`;

  const run = async () => {
    setCheck({ state: 'checking' });
    try {
      const res = await fetch(`https://api.github.com/repos/${__APP_REPO__}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) throw new Error(String(res.status));
      const release = (await res.json()) as { tag_name: string; html_url: string; assets?: { name: string; browser_download_url: string }[] };
      const latest = release.tag_name.replace(/^v/, '');
      const apk = release.assets?.find((a) => a.name.endsWith('.apk'));
      setCheck(newer(latest, __APP_VERSION__) ? { state: 'update', version: latest, url: apk?.browser_download_url ?? release.html_url } : { state: 'latest' });
    } catch {
      setCheck({ state: 'error' });
    }
  };

  return (
    <section className="grid gap-4">
      <SectionHead title="About" />
      <div className="flex items-baseline justify-between gap-4">
        <span>Lock In {__APP_VERSION__}</span>
        <a href={releases} target="_blank" rel="noreferrer" className="font-mono text-[12px] text-muted uppercase underline underline-offset-4">
          Releases
        </a>
      </div>
      {check.state === 'update' ? (
        <a href={check.url} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center justify-center bg-fg font-mono text-[12px] text-bg uppercase">
          Download {check.version}
        </a>
      ) : (
        <Button variant="outline" onClick={run} disabled={check.state === 'checking'}>
          {check.state === 'checking' ? 'Checking…' : check.state === 'latest' ? 'You have the latest' : check.state === 'error' ? 'Couldn’t check. Try again' : 'Check for updates'}
        </Button>
      )}
      <p className="text-[12px] leading-relaxed text-faint">Install updates over the top: your data stays. Tasks, habits and reminders never leave this phone.</p>
    </section>
  );
}

/** "1.2.0" > "1.1.9"; dev builds ("1.0.0-dev.12") count as their base version. */
function newer(a: string, b: string): boolean {
  const parse = (v: string) => v.split('-')[0].split('.').map((n) => Number(n) || 0);
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return false;
}
