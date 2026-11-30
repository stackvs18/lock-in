import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { Mode, Schedule } from '@/types';

/** The Android side: android/app/src/main/java/app/lockin/LockInPlugin.java */

export interface NativeReminder {
  id: string;
  title: string;
  note: string;
  mode: Mode;
  schedule: Schedule;
  days: number[];
  enabled: boolean;
  snooze: number;
  route: string;
  label: string;
}

export interface NativeOneOff {
  /** 'task:<id>' or 'focus' */
  id: string;
  title: string;
  note: string;
  mode: Mode;
  at: number;
  snooze: number;
  route: string;
  label: string;
}

export interface SyncPayload {
  pausedUntil: number;
  ringFor: number;
  reminders: NativeReminder[];
  oneOffs: NativeOneOff[];
}

export interface NativeStatus {
  native: boolean;
  /** Missing on builds before over-the-air updates. */
  nativeApi?: number;
  notifications: boolean;
  exactAlarms: boolean;
  fullScreen: boolean;
  batteryUnrestricted: boolean;
  alarmChannel: boolean;
  reminderChannel: boolean;
  sdk: number;
  manufacturer: string;
  /** key → next time it rings (ms). */
  scheduled: Record<string, number>;
}

export interface NativeEvent {
  key: string;
  action: 'done' | 'snooze' | 'dismiss' | 'open';
  at: number;
}

export type SettingsPage = 'app' | 'notifications' | 'exact' | 'fullscreen' | 'battery' | 'channel:alarm' | 'channel:reminder';

export interface TestAlert {
  key: string;
  title: string;
  note: string;
  mode: Mode;
  snooze: number;
  route: string;
  label: string;
  ringFor: number;
}

export interface LockInPlugin {
  sync(payload: SyncPayload): Promise<{ scheduled: number; exact: boolean }>;
  status(): Promise<NativeStatus>;
  requestNotifications(): Promise<NativeStatus>;
  openSettings(options: { page: SettingsPage }): Promise<void>;
  test(alert: TestAlert): Promise<void>;
  takeEvents(): Promise<{ events: NativeEvent[] }>;
  takeRoute(): Promise<{ route?: string | null }>;
  vibrate(options: { ms: number }): Promise<void>;
  keepAwake(options: { on: boolean }): Promise<void>;
  exitApp(): Promise<void>;
  /** Native 3+. Downloads the APK and opens Android's installer. */
  installApk(options: { url: string }): Promise<{ status: 'installing' | 'needs-permission' }>;
  addListener(event: 'changed' | 'back', fn: () => void): Promise<PluginListenerHandle>;
  addListener(event: 'route', fn: (data: { route: string }) => void): Promise<PluginListenerHandle>;
}

export const isNative = Capacitor.isNativePlatform();

export const LockIn = registerPlugin<LockInPlugin>('LockIn', {
  web: () => import('./web').then((m) => new m.LockInWeb()),
});
