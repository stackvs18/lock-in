import type { Pillar, ReminderKind, Tracker } from '@/types';

/** Everything you do grows one of four areas. */
export const PILLARS: { id: Pillar; label: string; note: string }[] = [
  { id: 'body', label: 'Body', note: 'Sleep, movement, water, food' },
  { id: 'mind', label: 'Mind', note: 'Calm, learning, reading' },
  { id: 'focus', label: 'Focus', note: 'Work, discipline, getting things done' },
  { id: 'soul', label: 'Soul', note: 'Gratitude, people, letting go of vices' },
];

export const PILLAR_LABEL: Record<Pillar, string> = { body: 'Body', mind: 'Mind', focus: 'Focus', soul: 'Soul' };

export const REMINDER_PILLAR: Record<ReminderKind, Pillar> = {
  water: 'body',
  breathe: 'mind',
  eyes: 'body',
  stretch: 'body',
  posture: 'body',
  sleep: 'body',
  meds: 'body',
  custom: 'focus',
};

export type CatalogKind = 'habit' | 'hobby' | 'vice' | 'challenge' | 'quest';

export interface CatalogItem {
  kind: CatalogKind;
  title: string;
  pillar: Pillar;
  note?: string;
  /** Hobby: times a week. */
  perWeek?: number;
  /** Challenge: days. */
  length?: number;
  /** Side quest reward. */
  xp?: number;
}

const habit = (title: string, pillar: Pillar, note?: string): CatalogItem => ({ kind: 'habit', title, pillar, note });
const hobby = (title: string, pillar: Pillar, perWeek: number, note?: string): CatalogItem => ({ kind: 'hobby', title, pillar, perWeek, note });
const vice = (title: string, pillar: Pillar = 'soul', note?: string): CatalogItem => ({ kind: 'vice', title, pillar, note });
const challenge = (title: string, pillar: Pillar, length: number, note: string): CatalogItem => ({ kind: 'challenge', title, pillar, length, note });
const quest = (title: string, pillar: Pillar, xp: number, note?: string): CatalogItem => ({ kind: 'quest', title, pillar, xp, note });

/** The Explore library: one tap adds any of these, and everything can be edited after. */
export const CATALOG: CatalogItem[] = [
  // Daily habits
  habit('Make your bed', 'focus', 'The first win of the day.'),
  habit('Morning sunlight, 10 min', 'body', 'Outside within an hour of waking. Sets your body clock.'),
  habit('8,000 steps', 'body'),
  habit('Read 10 pages', 'mind'),
  habit('Meditate 10 min', 'mind'),
  habit('Plan tomorrow tonight', 'focus', 'Three things that matter most.'),
  habit('No phone in bed', 'focus'),
  habit('Stretch 5 min', 'body'),
  habit('Protein with every meal', 'body'),
  habit('Floss', 'body'),
  habit('Skincare', 'body'),
  habit('Gratitude: 3 things', 'soul'),
  habit('Tidy for 10 min', 'focus'),
  habit('Learn one new word', 'mind'),
  habit('Walk after dinner', 'body'),
  habit('Message someone you care about', 'soul'),
  habit('Deep work block, 90 min', 'focus'),
  habit('In bed by 11', 'body'),
  habit('Cold shower', 'soul'),
  habit('Eat a fruit and a vegetable', 'body'),

  // Hobbies, a few times a week
  hobby('Gym', 'body', 4),
  hobby('Running', 'body', 3),
  hobby('Yoga', 'body', 3),
  hobby('Swimming', 'body', 2),
  hobby('Cycling', 'body', 2),
  hobby('Guitar', 'mind', 3),
  hobby('Drawing', 'mind', 3),
  hobby('Writing', 'mind', 3),
  hobby('Learn a language', 'mind', 5),
  hobby('Chess', 'mind', 3),
  hobby('Cooking something new', 'soul', 1),
  hobby('Photography walk', 'soul', 1),
  hobby('Gardening', 'soul', 2),
  hobby('Dancing', 'body', 2),
  hobby('Coding a side project', 'focus', 3),

  // Vices to quit
  vice('Doomscrolling', 'focus', 'Endless feeds, short videos.'),
  vice('Smoking', 'body'),
  vice('Vaping', 'body'),
  vice('Alcohol', 'body'),
  vice('Junk food', 'body'),
  vice('Added sugar', 'body'),
  vice('Porn', 'soul'),
  vice('Gaming binges', 'focus'),
  vice('Caffeine after 2 PM', 'body'),
  vice('Late-night snacking', 'body'),
  vice('Nail biting', 'soul'),
  vice('Impulse shopping', 'focus'),
  vice('Snoozing the alarm', 'focus'),
  vice('Complaining', 'soul'),

  // Challenges
  challenge('7 days of 10k steps', 'body', 7, 'Every day this week.'),
  challenge('No sugar for 30 days', 'body', 30, 'No added sugar. Fruit is fine.'),
  challenge('30-day push-up ladder', 'body', 30, 'Start at 10, add 3 every day.'),
  challenge('14 days of cold showers', 'soul', 14, 'At least 30 seconds of cold at the end.'),
  challenge('21 days of journaling', 'soul', 21, 'A few lines every night.'),
  challenge('10 days of meditation', 'mind', 10, '10 minutes a day.'),
  challenge('30 days off social media', 'focus', 30, 'Delete the apps for a month.'),
  challenge('Wake at 6 AM for 21 days', 'focus', 21, 'Weekends too.'),
  challenge('7-day evening digital detox', 'focus', 7, 'No screens after 9 PM.'),
  challenge('A book a week for 4 weeks', 'mind', 28, 'About 40 pages a day.'),
  challenge('30 days without takeout', 'body', 30, 'Cook every meal.'),
  challenge('14 days of 2 litres of water', 'body', 14, 'About eight glasses a day.'),

  // Side quests: do once
  quest('Watch a sunrise', 'soul', 50),
  quest('Cook a full meal from scratch', 'body', 60),
  quest('Write a letter to yourself in 5 years', 'soul', 60),
  quest('One whole day without your phone', 'focus', 120),
  quest('Visit somewhere new in your city', 'soul', 60),
  quest('Do a random act of kindness', 'soul', 40),
  quest('Declutter one drawer', 'focus', 30),
  quest('Go for a walk with no music or podcast', 'mind', 40),
  quest('Call someone you haven’t talked to in a year', 'soul', 70),
  quest('Donate 10 things you don’t use', 'soul', 60),
  quest('Hike to a viewpoint', 'body', 90),
  quest('Read a book in one sitting', 'mind', 90),
  quest('Plant something and keep it alive', 'soul', 70),
  quest('Fix something that’s been broken for ages', 'focus', 50),
  quest('Learn 10 phrases in a new language', 'mind', 50),
  quest('Volunteer for a day', 'soul', 120),
  quest('Run 5 km without stopping', 'body', 100),
  quest('Write down 10 goals for this year', 'focus', 50),
  quest('Spend a whole day in nature', 'soul', 90),
  quest('Try a food you’ve never had', 'soul', 30),
  quest('Sleep 8 hours three nights in a row', 'body', 80),
  quest('Finish an online course', 'mind', 150),
];

export const CATALOG_KINDS: { id: CatalogKind; label: string; note: string }[] = [
  { id: 'habit', label: 'Habits', note: 'Small things, every day' },
  { id: 'hobby', label: 'Hobbies', note: 'A few times a week' },
  { id: 'vice', label: 'Quit', note: 'Count the days you stay clean' },
  { id: 'challenge', label: 'Challenges', note: 'A set number of days in a row' },
  { id: 'quest', label: 'Side quests', note: 'Do once, earn big' },
];

export const STARTER_TRACKERS: Omit<Tracker, 'id' | 'createdAt'>[] = [
  { name: 'Sleep', unit: 'h', goal: 8, lowerIsBetter: false, pillar: 'body' },
  { name: 'Steps', unit: 'steps', goal: 8000, lowerIsBetter: false, pillar: 'body' },
  { name: 'Screen time', unit: 'h', goal: 3, lowerIsBetter: true, pillar: 'focus' },
];

export const TRACKER_PRESETS: Omit<Tracker, 'id' | 'createdAt'>[] = [
  ...STARTER_TRACKERS,
  { name: 'Run', unit: 'km', goal: 5, lowerIsBetter: false, pillar: 'body' },
  { name: 'Weight', unit: 'kg', goal: null, lowerIsBetter: false, pillar: 'body' },
  { name: 'Calories', unit: 'kcal', goal: 2200, lowerIsBetter: true, pillar: 'body' },
  { name: 'Spending', unit: '₹', goal: 500, lowerIsBetter: true, pillar: 'focus' },
  { name: 'Study', unit: 'h', goal: 3, lowerIsBetter: false, pillar: 'mind' },
  { name: 'Mood', unit: '/10', goal: null, lowerIsBetter: false, pillar: 'soul' },
];
