import { WebPlugin } from '@capacitor/core';
import type { LockInPlugin, NativeEvent, NativeStatus, SyncPayload, TestAlert } from '@/native/lockin';
import { toast } from '@/store/toasts';

/**
 * Browser stand-in so the app runs in `npm run dev`. Nothing rings here: alarms and
 * notifications only exist in the Android app.
 */
export class LockInWeb extends WebPlugin implements Omit<LockInPlugin, 'addListener'> {
  private payload: SyncPayload | null = null;

  async sync(payload: SyncPayload) {
    this.payload = payload;
    return { scheduled: payload.reminders.filter((r) => r.enabled).length + payload.oneOffs.length, exact: true };
  }

  async status(): Promise<NativeStatus> {
    return {
      native: false,
      notifications: true,
      exactAlarms: true,
      fullScreen: true,
      batteryUnrestricted: true,
      alarmChannel: true,
      reminderChannel: true,
      sdk: 0,
      manufacturer: 'browser',
      scheduled: {},
    };
  }

  async requestNotifications() {
    return this.status();
  }

  async openSettings() {}

  async test(alert: TestAlert) {
    toast({ title: alert.mode === 'alarm' ? `Alarm: ${alert.title}` : alert.title, body: 'Rings for real in the Android app' });
  }

  async takeEvents(): Promise<{ events: NativeEvent[] }> {
    return { events: [] };
  }

  async takeRoute() {
    return { route: null };
  }

  async vibrate({ ms }: { ms: number }) {
    navigator.vibrate?.(ms);
  }

  async keepAwake() {}

  async exitApp() {}

  async installApk({ url }: { url: string }) {
    window.open(url, '_blank');
    return { status: 'installing' as const };
  }

  /** For debugging in the console. */
  get lastPayload() {
    return this.payload;
  }
}
