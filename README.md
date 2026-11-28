# Lock In

**A monochrome, liquid-glass Android app for levelling up your life.** A personalised 66-day reset, tasks, habits and hobbies, things to quit, challenges and side quests, reminders that ring like real alarms, a focus timer, breathing and eye exercises, a journal and trackers, all earning XP across four areas: Body, Mind, Focus and Soul.

APKs: every push to `main` builds one under [Actions](https://github.com/stackvs18/lock-in/actions) (open the latest run, then *Artifacts*). Public releases are published only when asked for.

- **66-day reset.** A few questions (what to fix, wake and bed times, water, fitness, screen time) build a daily list of quests that get a little harder each week: bedtime moves earlier, push-ups climb to 100, cold showers get longer. Water, breathing and gratitude quests tick themselves. Hard mode sends you back to day 1 if you miss a day.
- **Levels and XP.** Everything you do earns XP in one of four areas. Level up, see your areas grow, and a week of activity at a glance.
- **Grow.** Daily habits with streaks, hobbies a few times a week, quit counters (days clean, best run), multi-day challenges and one-off side quests, plus an Explore library of 90+ ideas you can add with one tap.
- **Journal, trackers, bucket list.** Mood, three things you're grateful for and notes each day; log sleep, steps, screen time, spending or anything with a number.

- **Reminders that actually get you.** *Drink water every 1 h 30 min from 8 AM to 10 PM.* *Breathe at 10 AM, 1 PM, 4 PM and 7 PM.* Each one rings as a **full-screen alarm** (over the lock screen, even on silent, until you answer it) or as a **notification**. Repeat on an interval inside a time window, or at set times, on the days you pick. Snooze, pause everything for an hour, or until tomorrow morning.
- **Counts toward something.** Give a reminder a daily goal (8 glasses) and every *Done* on the alarm ticks one off on Today.
- **Tasks.** Type *Call mom tomorrow 5pm* and it gets the date, the time and a notification. Repeat daily, on weekdays, weekly or monthly; mark important; add a note; get an alarm instead of a notification if it really matters.
- **Habits** with streaks and a 7-day strip you can fix by tapping.
- **Focus timer.** Focus, short break, long break after every 4. Rings when time's up even with the app closed.
- **Breathe.** Box breathing, 4-7-8, coherent, long exhale, or your own pattern, with a circle to follow.
- **Eye exercises and stretches.** 20-20-20, a guided eye routine with a dot to follow, a desk stretch, or routines you build yourself. A reminder can open straight into one.
- **Today.** One number for how locked in you are, what rings next, today's tasks, habits and counts.
- **Private.** Everything stays on the phone. No account, no tracking. Copy a backup from Settings.

## Install

1. On your phone, download the APK from the latest [Actions](https://github.com/stackvs18/lock-in/actions) run (or a release, when there is one).
2. Open the downloaded file. Android asks to allow installs from your browser or Files app the first time: allow it.
3. Open Lock In and allow notifications.
4. In **Me → Settings → Ringing**, fix anything that isn't *On*. On Xiaomi, Oppo, Vivo, Realme, OnePlus and Samsung phones, set **Battery** to *Unrestricted*, or the phone may stop reminders in the background.
5. Tap **Test alarm**, then turn the screen off, to see what an alarm looks like.

Updates install over the top and keep your data. Settings → About → *Check for updates* tells you when there's a new one.

## How reminders work

| Setting | What it does |
| --- | --- |
| Rings as: **Alarm** | Full-screen over the lock screen, alarm sound on the alarm volume (rings on silent), loops until you tap Done or Snooze, then goes quiet after the ring length in Settings and stays as *Missed*. |
| Rings as: **Notification** | A normal notification with sound, with Done and Snooze buttons. |
| **Every…** | Every interval from the start time to the end time: every 1 h 30 min from 8 AM to 10 PM rings at 8:00, 9:30, 11:00 … 9:30 PM. The window can run past midnight; same start and end means all day. |
| **At set times** | Exactly the times you list. *Fill evenly* makes 10, 12, 2, 4 in one go. |
| **Days** | Which days it runs. |
| **Daily goal** | Shows a counter on Today. *Done* on the alarm adds one. |
| **Tapping it opens** | Start a breathing pattern or exercise straight from the alarm. |

Alarms are set with Android's alarm clock API (`setAlarmClock`), so Doze doesn't delay them, and they're set again after a reboot, an app update, or a time zone change.

## Build it yourself

Needs Node 22.18+, JDK 21 and the Android SDK (Android Studio installs both).

```bash
npm install
npm run dev              # the app in a browser at http://127.0.0.1:5180 (alarms only ring on Android)
npm test                 # schedule and task logic
npm run android:sync     # build the web app and copy it into android/
npm run android:open     # open in Android Studio, then Run
```

`?route=focus`, `?route=breathe:box` or `?route=routine:eye-reset` in the dev URL opens that page.

### Code map

| Where | What |
| --- | --- |
| `src/` | The app: React, Tailwind, Zustand. Data lives in `localStorage` on the phone. |
| `src/lib/schedule.ts` | When a reminder rings next. Mirrored in `Scheduler.java`, keep them in step (tests in `schedule.test.ts`). |
| `src/native/bridge.ts` | Sends reminders, timed tasks and the focus timer to Android whenever they change; pulls back what you pressed on alarms. |
| `android/app/src/main/java/app/lockin/` | `LockInPlugin` (the bridge), `Scheduler` (AlarmManager), `Alerts` (channels, notifications, buttons), `AlarmActivity` (the full-screen alarm), receivers for firing, buttons and reboot. |

## Releases

GitHub Actions (`.github/workflows/android.yml`) builds an APK on every push (download it from the run's *Artifacts*). To publish a release:

```bash
npm version 1.1.0 --no-git-tag-version   # bump package.json
git commit -am "Release 1.1.0"
git tag v1.1.0 && git push && git push --tags
```

The tag build attaches `LockIn.apk` to a new GitHub Release, which is what the download link above points at.

### Signing

Release APKs are signed with a key kept out of the repo, passed to CI as secrets: `LOCKIN_KEYSTORE_BASE64` (the `.jks` file, base64), `LOCKIN_KEYSTORE_PASSWORD` and `LOCKIN_KEY_PASSWORD` (the key alias is `lockin`). **Back the key up.** Android only installs an update over an app signed with the same key; lose it and everyone has to uninstall (and lose their data) to update. Without the secrets, CI builds a debug APK instead.
