import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { create } from 'zustand';
import { LockIn, isNative } from '@/native/lockin';
import { toast } from '@/store/toasts';
import { checkForUpdate, useUpdate } from '@/lib/update';

/*
 * Over-the-air updates. Every push to main publishes the built web app to GitHub Pages
 * (ota/latest.json + a zip). The phone checks it, downloads in the background, and switches to it the
 * next time the app opens. Data stays: it's the same app origin. A bundle that fails to start rolls
 * back on its own (notifyAppReady never arrives).
 *
 * Changes to Java code still need a new APK. NATIVE_API says which native build this web code needs;
 * bump it together with LockInPlugin.NATIVE_API whenever the web code starts using new native code.
 */
export const NATIVE_API = 2;

const [owner, repo] = __APP_REPO__.split('/');
export const OTA_MANIFEST = `https://${owner}.github.io/${repo}/ota/latest.json`;

interface Manifest {
  build: number;
  version: string;
  url: string;
  nativeApi: number;
  /** SHA-256 of the zip, hex. The updater won't install without it. */
  checksum: string;
}

type OtaState =
  | { state: 'idle' | 'checking' | 'latest' }
  | { state: 'error'; message: string }
  | { state: 'downloading' | 'needs-apk'; version: string }
  | { state: 'ready'; version: string; bundleId: string };

export const useOta = create<OtaState>(() => ({ state: 'idle' }));

/** Tell the updater this code started fine, so it doesn't roll back. */
export function markAppReady() {
  if (!isNative) return;
  CapacitorUpdater.notifyAppReady().catch(() => {});
}

let lastCheck = 0;

/** Look for a newer build and get it ready for the next open. Quiet unless something is ready. */
export async function checkOta(force = false, quiet = false): Promise<void> {
  if (!isNative) return;
  if (!force && Date.now() - lastCheck < 30 * 60_000) return;
  lastCheck = Date.now();
  if (useOta.getState().state === 'ready') return;
  useOta.setState({ state: 'checking' }, true);
  try {
    const res = await fetch(`${OTA_MANIFEST}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`manifest ${res.status}`);
    const m = (await res.json()) as Manifest;
    if (!(m.build > __APP_BUILD__)) return useOta.setState({ state: 'latest' }, true);

    const status = await LockIn.status();
    if ((status.nativeApi ?? 1) < m.nativeApi) return useOta.setState({ state: 'needs-apk', version: m.version }, true);

    const { bundles } = await CapacitorUpdater.list();
    let bundle = bundles.find((b) => b.version === m.version && b.status === 'success');
    if (!bundle) {
      useOta.setState({ state: 'downloading', version: m.version }, true);
      bundle = await CapacitorUpdater.download({ url: m.url, version: m.version, checksum: m.checksum });
    }
    await CapacitorUpdater.next({ id: bundle.id });
    useOta.setState({ state: 'ready', version: m.version, bundleId: bundle.id }, true);
    if (!quiet) toast({ title: 'Update ready', body: 'Applies next time you open the app', action: { label: 'Restart now', run: applyOta }, duration: 10_000 });
  } catch (e) {
    console.warn('Lock In: update check failed', e);
    const message = e instanceof Error ? e.message : String(e);
    useOta.setState({ state: 'error', message: /fetch|network|manifest/i.test(message) ? 'Couldn’t reach the update server.' : message }, true);
  }
}

/** Switch to the downloaded update right away (reloads the app). */
export function applyOta() {
  const s = useOta.getState();
  if (s.state === 'ready') CapacitorUpdater.set({ id: s.bundleId }).catch(() => {});
}

export type UpdateResult = 'applied' | 'installing' | 'needs-permission' | 'latest' | 'needs-release' | 'error';

/**
 * The "Check for updates" button: get the newest version on screen in one tap.
 * A web update is downloaded and applied straight away (the app reloads). A new APK is downloaded
 * and handed to Android's installer, which asks you to confirm.
 */
export async function updateNow(): Promise<UpdateResult> {
  await checkOta(true, true);
  const web = useOta.getState();
  if (web.state === 'ready') {
    applyOta();
    return 'applied';
  }
  const hasApk = await checkForUpdate().catch(() => false);
  const apk = useUpdate.getState();
  if (hasApk && apk) return installApk(apk.url);
  if (web.state === 'needs-apk') return 'needs-release';
  return web.state === 'error' ? 'error' : 'latest';
}

/** Download an APK and open the installer (older builds without the downloader open the link instead). */
export async function installApk(url: string): Promise<UpdateResult> {
  const status = await LockIn.status().catch(() => null);
  if (!isNative || (status?.nativeApi ?? 1) < 3) {
    window.open(url, '_blank');
    return 'installing';
  }
  try {
    const r = await LockIn.installApk({ url });
    return r.status;
  } catch {
    return 'error';
  }
}
