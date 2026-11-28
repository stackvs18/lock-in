import { create } from 'zustand';

/** A newer release on GitHub, found by checking at launch or from Settings. */
export const useUpdate = create<{ version: string; url: string } | null>(() => null);

const LAST_CHECK = 'lockin:update-checked';

/** "1.2.0" > "1.1.9"; dev builds ("1.0.0-dev.12") count as their base version. */
export function newer(a: string, b: string): boolean {
  const parse = (v: string) => v.split('-')[0].split('.').map((n) => Number(n) || 0);
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return false;
}

/** Ask GitHub for the latest release. True when there's a newer one (it lands in useUpdate). */
export async function checkForUpdate(): Promise<boolean> {
  const res = await fetch(`https://api.github.com/repos/${__APP_REPO__}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(String(res.status));
  const release = (await res.json()) as { tag_name: string; html_url: string; assets?: { name: string; browser_download_url: string }[] };
  localStorage.setItem(LAST_CHECK, String(Date.now()));
  const latest = release.tag_name.replace(/^v/, '');
  if (!newer(latest, __APP_VERSION__)) {
    useUpdate.setState(null, true);
    return false;
  }
  // Prefer the versioned file (LockIn-1.2.0.apk): a fresh name means the phone can't open an older download.
  const apks = release.assets?.filter((a) => a.name.endsWith('.apk')) ?? [];
  const apk = apks.find((a) => a.name.includes(latest)) ?? apks[0];
  useUpdate.setState({ version: latest, url: apk?.browser_download_url ?? release.html_url }, true);
  return true;
}

/** At launch, at most every few hours, quietly. Never throws. */
export function checkForUpdateNow() {
  try {
    const last = Number(localStorage.getItem(LAST_CHECK) ?? 0);
    if (Date.now() - last < 4 * 60 * 60 * 1000) return;
  } catch {
    return;
  }
  checkForUpdate().catch(() => {});
}
