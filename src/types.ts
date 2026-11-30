/** How a reminder gets your attention. */
export type Mode = 'alarm' | 'notification';

/** 'HH:MM', 24-hour. */
export type Clock = string;

/** 'YYYY-MM-DD' in local time. */
export type DateKey = string;

export type Schedule =
  /** Every `every` minutes from `from` to `to` (the window may run past midnight). */
  | { type: 'interval'; every: number; from: Clock; to: Clock }
  /** At fixed times of day. */
  | { type: 'times'; times: Clock[] };

export type ReminderKind = 'water' | 'breathe' | 'eyes' | 'stretch' | 'posture' | 'sleep' | 'meds' | 'custom';

export interface Reminder {
  id: string;
  title: string;
  note: string;
  kind: ReminderKind;
  mode: Mode;
  schedule: Schedule;
  /** Days it runs on, 0 = Sunday. */
  days: number[];
  enabled: boolean;
  /** Times a day to tick it off (8 glasses). 0 = no goal. */
  goal: number;
  /** Minutes. */
  snooze: number;
  /** What tapping it opens: 'breathe:<pattern>' or 'routine:<routine>', or null for the app. */
  link: string | null;
  createdAt: number;
}

export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export interface Task {
  id: string;
  title: string;
  note: string;
  date: DateKey | null;
  time: Clock | null;
  alert: 'none' | Mode;
  repeat: Repeat;
  important: boolean;
  done: boolean;
  doneAt: number | null;
  createdAt: number;
}

/** The four areas everything counts toward. */
export type Pillar = 'body' | 'mind' | 'focus' | 'soul';

export interface Habit {
  id: string;
  title: string;
  /** Days it is due, 0 = Sunday. */
  days: number[];
  createdAt: number;
  pillar?: Pillar;
  /** A hobby: any days, this many times a week. Unset for a daily habit. */
  perWeek?: number;
}

/** Something to quit: counts the days since you last gave in. */
export interface Vice {
  id: string;
  title: string;
  pillar: Pillar;
  /** When the current clean run started (ms). */
  since: number;
  /** Longest clean run, in days. */
  best: number;
  slips: number[];
  createdAt: number;
}

/** A fixed number of days in a row, ticked daily. */
export interface Challenge {
  id: string;
  title: string;
  note: string;
  pillar: Pillar;
  length: number;
  start: DateKey;
  done: DateKey[];
  createdAt: number;
}

/** A one-off thing to do once in your life (or this month). */
export interface Quest {
  id: string;
  title: string;
  note: string;
  pillar: Pillar;
  xp: number;
  done: boolean;
  doneAt: number | null;
  createdAt: number;
}

export interface BucketItem {
  id: string;
  title: string;
  done: boolean;
  doneAt: number | null;
  createdAt: number;
}

export interface JournalEntry {
  /** 1 (awful) to 5 (great). */
  mood: number | null;
  gratitude: string[];
  text: string;
  updatedAt: number;
}

export interface Tracker {
  id: string;
  name: string;
  unit: string;
  /** Daily target, or a limit when lowerIsBetter. */
  goal: number | null;
  lowerIsBetter: boolean;
  pillar: Pillar;
  createdAt: number;
}

export type ResetArea = 'sleep' | 'water' | 'exercise' | 'mind' | 'screen' | 'cold';

/** Answers to the setup questions; the whole program is worked out from these. */
export interface ResetAnswers {
  areas: ResetArea[];
  wake: Clock;
  bedtime: Clock;
  /** Glasses a day now. */
  water: number;
  fitness: 'none' | 'some' | 'regular';
  /** Hours on the phone a day now. */
  screen: number;
}

export interface ResetProgram {
  answers: ResetAnswers;
  start: DateKey;
  /** Miss a day and it starts again from day 1. */
  hard: boolean;
  /** Times hard mode sent you back to day 1. */
  restarts: number;
}

export interface BreathPattern {
  id: string;
  name: string;
  note: string;
  /** Seconds for each phase. */
  inhale: number;
  hold: number;
  exhale: number;
  rest: number;
  builtIn?: boolean;
}

/** How the guide dot moves during an eye exercise step. */
export type Motion = 'none' | 'blink' | 'horizontal' | 'vertical' | 'diagonal' | 'circle' | 'near-far';

export interface RoutineStep {
  id: string;
  title: string;
  detail: string;
  seconds: number;
  motion: Motion;
}

export interface Routine {
  id: string;
  name: string;
  note: string;
  kind: 'eyes' | 'stretch' | 'custom';
  steps: RoutineStep[];
  builtIn?: boolean;
}

export type FocusPhase = 'focus' | 'short' | 'long';

export interface FocusState {
  phase: FocusPhase;
  /** When the running phase ends (ms), or null when stopped or paused. */
  endsAt: number | null;
  /** Seconds left while stopped or paused. */
  remaining: number;
  /** Focus sessions finished in this round (resets after a long break). */
  round: number;
}

export interface DayLog {
  /** Ticks per reminder id. */
  counts: Record<string, number>;
  /** Habit ids done. */
  habits: string[];
  /** Task ids completed. */
  tasks: string[];
  focusMinutes: number;
  focusSessions: number;
  breatheMinutes: number;
  routines: number;
  /** Reset program quest ids done. */
  reset?: string[];
  /** Tracker id → value logged. */
  metrics?: Record<string, number>;
}

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  theme: Theme;
  clock: '12h' | '24h';
  /** Default snooze for tasks and new reminders, minutes. */
  snooze: number;
  /** Seconds an alarm rings before it goes quiet. */
  ringFor: number;
  /** Reminders stay silent until then (ms). */
  pausedUntil: number | null;
  haptics: boolean;
  keepAwake: boolean;
  /** Frosted see-through glass. Off: plain opaque surfaces, no blur, lighter on slow phones. */
  glass: boolean;
  focus: {
    focus: number;
    short: number;
    long: number;
    /** Long break after this many focus sessions. */
    longEvery: number;
    alert: Mode;
    autoStart: boolean;
  };
}

export interface Data {
  version: 1;
  tasks: Task[];
  reminders: Reminder[];
  habits: Habit[];
  patterns: BreathPattern[];
  routines: Routine[];
  settings: Settings;
  days: Record<DateKey, DayLog>;
  focus: FocusState;
  vices: Vice[];
  challenges: Challenge[];
  quests: Quest[];
  bucket: BucketItem[];
  journal: Record<DateKey, JournalEntry>;
  trackers: Tracker[];
  reset: ResetProgram | null;
  /** Your name, for the profile. */
  name: string;
}
