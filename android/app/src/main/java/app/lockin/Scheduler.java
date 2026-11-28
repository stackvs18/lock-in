package app.lockin;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Iterator;
import java.util.List;
import java.util.TreeSet;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Turns reminder rules into AlarmManager alarms. Only the next ring of each reminder is set; when
 * it fires, ReminderReceiver sets the one after. The same rules live in src/lib/schedule.ts.
 */
final class Scheduler {

    static final String ACTION_FIRE = "app.lockin.FIRE";

    private Scheduler() {}

    static boolean canExact(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager am = c.getSystemService(AlarmManager.class);
        return am != null && am.canScheduleExactAlarms();
    }

    /** Cancel everything we set, then set it all again from the stored payload. */
    static synchronized int rescheduleAll(Context c) {
        JSONObject p = Store.payload(c);
        JSONObject previous = Store.scheduled(c);
        Iterator<String> old = previous.keys();
        while (old.hasNext()) cancel(c, old.next());

        JSONObject now = new JSONObject();
        long t = System.currentTimeMillis();

        JSONArray reminders = p.optJSONArray("reminders");
        if (reminders != null) {
            for (int i = 0; i < reminders.length(); i++) {
                JSONObject r = reminders.optJSONObject(i);
                if (r == null) continue;
                long at = scheduleReminder(c, p, r, t);
                if (at > 0) put(now, "r:" + r.optString("id"), at);
            }
        }

        JSONArray oneOffs = p.optJSONArray("oneOffs");
        if (oneOffs != null) {
            for (int i = 0; i < oneOffs.length(); i++) {
                JSONObject o = oneOffs.optJSONObject(i);
                if (o == null) continue;
                String key = o.optString("id");
                long at = o.optLong("at", 0);
                if (key.isEmpty() || at <= t) continue;
                set(c, key, at, extrasFor(o, key, p), o.optString("mode", "notification"));
                put(now, key, at);
            }
        }

        Store.setScheduled(c, now);
        return now.length();
    }

    /** Set the next ring of one reminder after `from`. Returns when, or -1 if it won't ring. */
    static long scheduleReminder(Context c, JSONObject p, JSONObject r, long from) {
        String key = "r:" + r.optString("id");
        if (!r.optBoolean("enabled", false)) {
            cancel(c, key);
            return -1;
        }
        long next = nextFire(r, Math.max(from, p.optLong("pausedUntil", 0)));
        if (next <= 0) return -1;
        set(c, key, next, extrasFor(r, key, p), r.optString("mode", "notification"));
        return next;
    }

    static JSONObject findReminder(JSONObject p, String id) {
        JSONArray reminders = p.optJSONArray("reminders");
        if (reminders == null) return null;
        for (int i = 0; i < reminders.length(); i++) {
            JSONObject r = reminders.optJSONObject(i);
            if (r != null && id.equals(r.optString("id"))) return r;
        }
        return null;
    }

    /** What the alert shows. Travels with the alarm so it can ring without the app. */
    static Bundle extrasFor(JSONObject item, String key, JSONObject p) {
        Bundle b = new Bundle();
        b.putString("key", key);
        b.putString("title", item.optString("title", "Reminder"));
        b.putString("note", item.optString("note", ""));
        b.putString("mode", item.optString("mode", "notification"));
        b.putString("route", item.optString("route", "today"));
        b.putString("label", item.optString("label", "Reminder"));
        b.putInt("snooze", item.optInt("snooze", 10));
        b.putInt("ringFor", p.optInt("ringFor", 60));
        return b;
    }

    static void snooze(Context c, Bundle extras) {
        int minutes = Math.max(1, extras.getInt("snooze", 10));
        Bundle b = new Bundle(extras);
        b.putBoolean("snoozed", true);
        String key = extras.getString("key", "");
        set(c, "snooze:" + key, System.currentTimeMillis() + minutes * 60_000L, b, extras.getString("mode", "notification"));
    }

    private static Intent fireIntent(Context c, String alarmKey) {
        // The data URI makes each alarm its own PendingIntent, so they can be replaced and cancelled one by one.
        return new Intent(c, ReminderReceiver.class).setAction(ACTION_FIRE).setData(Uri.parse("lockin://fire/" + Uri.encode(alarmKey)));
    }

    static void set(Context c, String alarmKey, long at, Bundle extras, String mode) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        Intent intent = fireIntent(c, alarmKey).putExtras(extras).putExtra("at", at);
        PendingIntent pi = PendingIntent.getBroadcast(c, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        try {
            if (canExact(c)) {
                if ("alarm".equals(mode)) {
                    // An alarm clock alarm: never delayed by Doze, and shows the alarm icon.
                    Intent show = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    PendingIntent showPi = PendingIntent.getActivity(c, 1, show, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                    am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showPi), pi);
                } else {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                }
                return;
            }
        } catch (SecurityException ignored) {
            // Permission pulled between the check and the call: fall through to an inexact alarm.
        }
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    }

    static void cancel(Context c, String alarmKey) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, 0, fireIntent(c, alarmKey), PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (pi != null) {
            if (am != null) am.cancel(pi);
            pi.cancel();
        }
    }

    private static void put(JSONObject o, String key, long value) {
        try {
            o.put(key, value);
        } catch (JSONException ignored) {}
    }

    // ---------- rules ----------

    static int toMinutes(String hhmm) {
        try {
            String[] parts = hhmm.split(":");
            return Integer.parseInt(parts[0].trim()) * 60 + Integer.parseInt(parts[1].trim());
        } catch (Exception e) {
            return -1;
        }
    }

    /** Minutes past midnight of the day a window starts on; past 1440 runs into the next day. */
    static int[] windowMinutes(JSONObject s) {
        List<Integer> out = new ArrayList<>();
        if ("times".equals(s.optString("type"))) {
            TreeSet<Integer> set = new TreeSet<>();
            JSONArray times = s.optJSONArray("times");
            if (times != null) {
                for (int i = 0; i < times.length(); i++) {
                    int m = toMinutes(times.optString(i, ""));
                    if (m >= 0 && m < 1440) set.add(m);
                }
            }
            out.addAll(set);
        } else {
            int every = Math.max(1, (int) Math.round(s.optDouble("every", 60)));
            int from = toMinutes(s.optString("from", "09:00"));
            int to = toMinutes(s.optString("to", "21:00"));
            if (from >= 0 && to >= 0) {
                // Same start and end means all day, so the end is left out (it would repeat the start).
                int end = to > from ? to : to < from ? to + 1440 : from + 1440;
                boolean inclusive = to != from;
                for (int m = from; inclusive ? m <= end : m < end; m += every) out.add(m);
            }
        }
        int[] result = new int[out.size()];
        for (int i = 0; i < result.length; i++) result[i] = out.get(i);
        return result;
    }

    /** The first ring strictly after `from`, or -1. */
    static long nextFire(JSONObject r, long from) {
        JSONObject s = r.optJSONObject("schedule");
        JSONArray dayList = r.optJSONArray("days");
        if (s == null || dayList == null) return -1;
        boolean[] days = new boolean[7];
        for (int i = 0; i < dayList.length(); i++) {
            int d = dayList.optInt(i, -1);
            if (d >= 0 && d < 7) days[d] = true;
        }
        int[] minutes = windowMinutes(s);
        if (minutes.length == 0) return -1;

        Calendar base = Calendar.getInstance();
        base.setTimeInMillis(from);
        base.set(Calendar.HOUR_OF_DAY, 0);
        base.set(Calendar.MINUTE, 0);
        base.set(Calendar.SECOND, 0);
        base.set(Calendar.MILLISECOND, 0);

        long best = -1;
        for (int d = -1; d <= 8; d++) {
            Calendar day = (Calendar) base.clone();
            day.add(Calendar.DAY_OF_MONTH, d);
            if (!days[day.get(Calendar.DAY_OF_WEEK) - 1]) continue; // Calendar.SUNDAY is 1
            for (int m : minutes) {
                Calendar t = (Calendar) day.clone();
                t.add(Calendar.DAY_OF_MONTH, m / 1440);
                t.set(Calendar.HOUR_OF_DAY, (m % 1440) / 60);
                t.set(Calendar.MINUTE, m % 60);
                long ms = t.getTimeInMillis();
                if (ms > from && (best < 0 || ms < best)) best = ms;
            }
        }
        return best;
    }
}
