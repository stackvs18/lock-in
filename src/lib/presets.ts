import type { BreathPattern, Reminder, ReminderKind, Routine, Settings } from '@/types';

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const WEEKDAYS = [1, 2, 3, 4, 5];

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 12) : Math.random().toString(36).slice(2, 14);

export type ReminderDraft = Omit<Reminder, 'id' | 'createdAt'>;

export const KIND_LABELS: Record<ReminderKind, string> = {
  water: 'Water',
  breathe: 'Breathe',
  eyes: 'Eyes',
  stretch: 'Stretch',
  posture: 'Posture',
  sleep: 'Sleep',
  meds: 'Medicine',
  custom: 'Custom',
};

/** Starting points for new reminders. Everything can be changed after. */
export const REMINDER_PRESETS: Record<ReminderKind, ReminderDraft> = {
  water: {
    title: 'Drink water',
    note: 'A full glass. Small sips count too.',
    kind: 'water',
    mode: 'alarm',
    schedule: { type: 'interval', every: 90, from: '08:00', to: '22:00' },
    days: ALL_DAYS,
    enabled: true,
    goal: 8,
    snooze: 10,
    link: null,
  },
  breathe: {
    title: 'Breathe',
    note: 'One minute of slow box breathing.',
    kind: 'breathe',
    mode: 'notification',
    schedule: { type: 'times', times: ['10:00', '13:00', '16:00', '19:00'] },
    days: ALL_DAYS,
    enabled: true,
    goal: 0,
    snooze: 10,
    link: 'breathe:box',
  },
  eyes: {
    title: 'Rest your eyes',
    note: 'Look at something 20 feet away for 20 seconds.',
    kind: 'eyes',
    mode: 'notification',
    schedule: { type: 'interval', every: 60, from: '09:00', to: '21:00' },
    days: ALL_DAYS,
    enabled: true,
    goal: 0,
    snooze: 10,
    link: 'routine:eyes-202020',
  },
  stretch: {
    title: 'Stretch',
    note: 'Stand up, roll your shoulders, loosen your neck.',
    kind: 'stretch',
    mode: 'notification',
    schedule: { type: 'interval', every: 120, from: '10:00', to: '20:00' },
    days: ALL_DAYS,
    enabled: true,
    goal: 0,
    snooze: 15,
    link: 'routine:desk-stretch',
  },
  posture: {
    title: 'Sit up straight',
    note: 'Shoulders back, feet flat, screen at eye level.',
    kind: 'posture',
    mode: 'notification',
    schedule: { type: 'interval', every: 45, from: '09:00', to: '21:00' },
    days: WEEKDAYS,
    enabled: true,
    goal: 0,
    snooze: 10,
    link: null,
  },
  sleep: {
    title: 'Wind down',
    note: 'Screens off, lights low. Bed in 30 minutes.',
    kind: 'sleep',
    mode: 'alarm',
    schedule: { type: 'times', times: ['22:30'] },
    days: ALL_DAYS,
    enabled: true,
    goal: 0,
    snooze: 10,
    link: 'breathe:478',
  },
  meds: {
    title: 'Take medicine',
    note: '',
    kind: 'meds',
    mode: 'alarm',
    schedule: { type: 'times', times: ['09:00', '21:00'] },
    days: ALL_DAYS,
    enabled: true,
    goal: 2,
    snooze: 5,
    link: null,
  },
  custom: {
    title: '',
    note: '',
    kind: 'custom',
    mode: 'notification',
    schedule: { type: 'interval', every: 60, from: '09:00', to: '21:00' },
    days: ALL_DAYS,
    enabled: true,
    goal: 0,
    snooze: 10,
    link: null,
  },
};

/** What a fresh install starts with: the ones you asked for, all editable. */
export const STARTER_REMINDERS: ReminderKind[] = ['water', 'breathe', 'eyes', 'stretch'];

export const BUILT_IN_PATTERNS: BreathPattern[] = [
  { id: 'box', name: 'Box breathing', note: 'Steady and calm. Good before work or a hard talk.', inhale: 4, hold: 4, exhale: 4, rest: 4, builtIn: true },
  { id: '478', name: '4-7-8', note: 'Slows everything down. Good for sleep.', inhale: 4, hold: 7, exhale: 8, rest: 0, builtIn: true },
  { id: 'coherent', name: 'Coherent', note: 'Even in and out, about six breaths a minute.', inhale: 5, hold: 0, exhale: 5, rest: 0, builtIn: true },
  { id: 'relax', name: 'Long exhale', note: 'Breathing out for longer than in settles you quickly.', inhale: 4, hold: 0, exhale: 6, rest: 0, builtIn: true },
];

export const BUILT_IN_ROUTINES: Routine[] = [
  {
    id: 'eyes-202020',
    name: '20-20-20',
    note: 'Every 20 minutes, look 20 feet away for 20 seconds.',
    kind: 'eyes',
    builtIn: true,
    steps: [
      { id: 'far', title: 'Look far away', detail: 'Find something at least 20 feet (6 m) away. A window is best. Let your eyes rest on it.', seconds: 20, motion: 'none' },
      { id: 'blink', title: 'Blink slowly', detail: 'Ten slow, full blinks to wet your eyes again.', seconds: 10, motion: 'blink' },
    ],
  },
  {
    id: 'eye-reset',
    name: 'Eye exercises',
    note: 'Two and a half minutes. Keep your head still, move only your eyes.',
    kind: 'eyes',
    builtIn: true,
    steps: [
      { id: 'blink', title: 'Blink', detail: 'Blink slowly and fully. Follow the dot.', seconds: 15, motion: 'blink' },
      { id: 'side', title: 'Side to side', detail: 'Follow the dot left and right. Head still.', seconds: 20, motion: 'horizontal' },
      { id: 'updown', title: 'Up and down', detail: 'Follow the dot up and down.', seconds: 20, motion: 'vertical' },
      { id: 'diag', title: 'Diagonals', detail: 'Corner to corner, slowly.', seconds: 20, motion: 'diagonal' },
      { id: 'circle', title: 'Circles', detail: 'Trace a slow, wide circle with your eyes.', seconds: 20, motion: 'circle' },
      { id: 'focus', title: 'Near and far', detail: 'Hold a thumb at arm’s length. Focus on it, then on something far away. Switch with the dot.', seconds: 30, motion: 'near-far' },
      { id: 'palm', title: 'Palming', detail: 'Rub your palms warm and cup them over closed eyes. No pressure. Just breathe.', seconds: 30, motion: 'none' },
    ],
  },
  {
    id: 'desk-stretch',
    name: 'Desk stretch',
    note: 'Three minutes, mostly from your chair.',
    kind: 'stretch',
    builtIn: true,
    steps: [
      { id: 'neck-l', title: 'Neck, left', detail: 'Tilt your left ear toward your left shoulder. Let the right shoulder drop.', seconds: 15, motion: 'none' },
      { id: 'neck-r', title: 'Neck, right', detail: 'Now the right ear to the right shoulder.', seconds: 15, motion: 'none' },
      { id: 'rolls', title: 'Shoulder rolls', detail: 'Big slow circles backwards with both shoulders.', seconds: 20, motion: 'none' },
      { id: 'chest', title: 'Chest opener', detail: 'Hands behind your back, fingers laced. Squeeze the shoulder blades and lift your chest.', seconds: 20, motion: 'none' },
      { id: 'back', title: 'Upper back', detail: 'Arms straight out in front, hands together. Round your back and push away.', seconds: 20, motion: 'none' },
      { id: 'wrists', title: 'Wrists', detail: 'Arm out, palm up. Gently pull the fingers down with the other hand. Swap halfway.', seconds: 30, motion: 'none' },
      { id: 'twist-l', title: 'Twist, left', detail: 'Sit tall and turn your chest to the left, holding the chair.', seconds: 15, motion: 'none' },
      { id: 'twist-r', title: 'Twist, right', detail: 'And to the right.', seconds: 15, motion: 'none' },
      { id: 'reach', title: 'Stand and reach', detail: 'Stand up, reach both arms overhead, and take a deep breath.', seconds: 20, motion: 'none' },
    ],
  },
];

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  clock: '12h',
  snooze: 10,
  ringFor: 60,
  pausedUntil: null,
  haptics: true,
  keepAwake: true,
  glass: true,
  focus: { focus: 25, short: 5, long: 15, longEvery: 4, alert: 'alarm', autoStart: false },
};

/** Where tapping a reminder takes you when it has no exercise attached. */
export function routeFor(r: Pick<Reminder, 'link' | 'kind'>): string {
  if (r.link) return r.link;
  return 'today';
}
