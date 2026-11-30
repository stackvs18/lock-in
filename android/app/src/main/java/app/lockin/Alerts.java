package app.lockin;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import android.text.format.DateFormat;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.util.Arrays;
import java.util.Date;

/** Posting alarms and notifications, and what their buttons do. */
final class Alerts {

    static final String CH_ALARM = "alarms_v1";
    static final String CH_REMINDER = "reminders_v1";
    static final String CH_MISSED = "missed_v1";

    static final String ACTION_DONE = "app.lockin.DONE";
    static final String ACTION_SNOOZE = "app.lockin.SNOOZE";
    static final String ACTION_DISMISS = "app.lockin.DISMISS";
    static final String ACTION_OPEN = "app.lockin.OPEN";
    static final String ACTION_QUIET = "app.lockin.QUIET";

    private static final long[] ALARM_VIBRATION = { 0, 700, 500, 700, 500 };
    private static final long[] REMINDER_VIBRATION = { 0, 250, 150, 250 };

    /** Graphite, the app icon's colour, behind the small icon in the notification shade. */
    private static final int ACCENT = 0xFF2C2C2E;
    private static Bitmap largeIcon;

    private Alerts() {}

    /** The full app icon, shown as the notification's picture (the small icon can only be one colour). */
    static Bitmap appIcon(Context c) {
        if (largeIcon != null) return largeIcon;
        try {
            Drawable d = ContextCompat.getDrawable(c, R.mipmap.ic_launcher);
            if (d == null) return null;
            int px = Math.round(64 * c.getResources().getDisplayMetrics().density);
            Bitmap b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
            d.setBounds(0, 0, px, px);
            d.draw(new Canvas(b));
            largeIcon = b;
        } catch (Exception ignored) {}
        return largeIcon;
    }

    static void ensureChannels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;

        NotificationChannel alarm = new NotificationChannel(CH_ALARM, "Alarms", NotificationManager.IMPORTANCE_HIGH);
        alarm.setDescription("Reminders set to ring like an alarm, over the lock screen");
        alarm.setSound(
            alarmSound(),
            new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
        );
        alarm.enableVibration(true);
        alarm.setVibrationPattern(ALARM_VIBRATION);
        alarm.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        alarm.setBypassDnd(true);

        NotificationChannel reminder = new NotificationChannel(CH_REMINDER, "Reminders", NotificationManager.IMPORTANCE_HIGH);
        reminder.setDescription("Reminders and tasks set to notify");
        reminder.enableVibration(true);
        reminder.setVibrationPattern(REMINDER_VIBRATION);
        reminder.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);

        NotificationChannel missed = new NotificationChannel(CH_MISSED, "Missed alarms", NotificationManager.IMPORTANCE_LOW);
        missed.setDescription("Alarms that rang out without an answer");
        missed.setSound(null, null);

        nm.createNotificationChannels(Arrays.asList(alarm, reminder, missed));
    }

    static boolean channelOn(Context c, String id) {
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return false;
        NotificationChannel ch = nm.getNotificationChannel(id);
        return ch == null || ch.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    static Uri alarmSound() {
        Uri u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (u == null) u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        if (u == null) u = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        return u;
    }

    static int notificationId(String key) {
        return key.hashCode();
    }

    /** Ring or notify now. */
    static void show(Context c, Bundle x) {
        ensureChannels(c);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;

        String key = x.getString("key", "lockin");
        boolean alarm = "alarm".equals(x.getString("mode"));
        String title = x.getString("title", "Reminder");
        String note = x.getString("note", "");
        int snooze = x.getInt("snooze", 10);
        long now = System.currentTimeMillis();
        x.putLong("firedAt", now);
        int id = notificationId(key);

        String when = DateFormat.getTimeFormat(c).format(new Date(now));
        String text = note.isEmpty() ? x.getString("label", "Reminder") + " · " + when : note;

        NotificationCompat.Builder b = new NotificationCompat.Builder(c, alarm ? CH_ALARM : CH_REMINDER)
            .setSmallIcon(R.drawable.ic_stat_lockin)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setWhen(now)
            .setShowWhen(true)
            .setColor(ACCENT)
            .setLargeIcon(appIcon(c))
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(alarm ? NotificationCompat.CATEGORY_ALARM : NotificationCompat.CATEGORY_REMINDER)
            .setPriority(alarm ? NotificationCompat.PRIORITY_MAX : NotificationCompat.PRIORITY_HIGH)
            .addAction(0, "Done", action(c, ACTION_DONE, x, id))
            .addAction(0, "Snooze " + snooze + " min", action(c, ACTION_SNOOZE, x, id))
            .setDeleteIntent(action(c, ACTION_DISMISS, x, id));

        if (alarm) {
            PendingIntent full = PendingIntent.getActivity(c, id, alarmIntent(c, x), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            b.setFullScreenIntent(full, true)
                .setContentIntent(full)
                .setOngoing(true)
                .setAutoCancel(false)
                // Before Android 8 the sound and vibration come from here, not the channel.
                .setSound(alarmSound(), AudioManager.STREAM_ALARM)
                .setVibrate(ALARM_VIBRATION);
        } else {
            b.setContentIntent(openApp(c, x.getString("route", "today"), id)).setAutoCancel(true).setDefaults(NotificationCompat.DEFAULT_ALL);
        }

        Notification n = b.build();
        // Insistent: the sound loops until you answer it (or it goes quiet).
        if (alarm) n.flags |= Notification.FLAG_INSISTENT;
        nm.notify(id, n);
        if (alarm) scheduleQuiet(c, x, Math.max(10, x.getInt("ringFor", 60)));
    }

    /** After ringFor seconds an unanswered alarm stops ringing and stays as a missed notification. */
    private static void scheduleQuiet(Context c, Bundle x, int seconds) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (am == null) return;
        String key = x.getString("key", "");
        Intent i = new Intent(c, ActionReceiver.class).setAction(ACTION_QUIET).setData(Uri.parse("lockin://quiet/" + Uri.encode(key))).putExtras(x);
        PendingIntent pi = PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long at = System.currentTimeMillis() + seconds * 1000L;
        try {
            if (Scheduler.canExact(c)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } catch (SecurityException e) {
            am.set(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    private static boolean isShowing(NotificationManager nm, int id) {
        try {
            for (StatusBarNotification s : nm.getActiveNotifications()) if (s.getId() == id) return true;
        } catch (Exception ignored) {}
        return false;
    }

    private static void showMissed(Context c, Bundle x) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        String key = x.getString("key", "");
        int id = notificationId(key);
        String when = DateFormat.getTimeFormat(c).format(new Date(x.getLong("firedAt", System.currentTimeMillis())));
        Notification n = new NotificationCompat.Builder(c, CH_MISSED)
            .setSmallIcon(R.drawable.ic_stat_lockin)
            .setContentTitle(x.getString("title", "Reminder"))
            .setContentText("Missed · rang at " + when)
            .setColor(ACCENT)
            .setLargeIcon(appIcon(c))
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(openApp(c, x.getString("route", "today"), id))
            .setAutoCancel(true)
            .setSilent(true)
            .addAction(0, "Done", action(c, ACTION_DONE, x, id))
            .addAction(0, "Snooze " + x.getInt("snooze", 10) + " min", action(c, ACTION_SNOOZE, x, id))
            .build();
        nm.notify(id, n);
    }

    /** A button on the notification or the alarm screen was pressed. */
    static void handle(Context c, String action, Bundle x) {
        if (action == null || x == null) return;
        String key = x.getString("key", "");
        int id = notificationId(key);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        switch (action) {
            case ACTION_DONE:
                if (nm != null) nm.cancel(id);
                AlarmActivity.closeFor(key);
                Store.addEvent(c, key, "done");
                break;
            case ACTION_SNOOZE:
                if (nm != null) nm.cancel(id);
                AlarmActivity.closeFor(key);
                Scheduler.snooze(c, x);
                Store.addEvent(c, key, "snooze");
                break;
            case ACTION_DISMISS:
                if (nm != null) nm.cancel(id);
                AlarmActivity.closeFor(key);
                Store.addEvent(c, key, "dismiss");
                break;
            case ACTION_OPEN:
                if (nm != null) nm.cancel(id);
                Store.addEvent(c, key, "open");
                break;
            case ACTION_QUIET:
                // Only if this same ring is still going.
                if (nm != null && isShowing(nm, id) && "alarm".equals(x.getString("mode"))) {
                    AlarmActivity.closeFor(key);
                    showMissed(c, x);
                }
                return;
            default:
                return;
        }
        LockInPlugin.emitChanged();
    }

    private static PendingIntent action(Context c, String action, Bundle x, int id) {
        Intent i = new Intent(c, ActionReceiver.class)
            .setAction(action)
            .setData(Uri.parse("lockin://" + action + "/" + Uri.encode(x.getString("key", ""))))
            .putExtras(x);
        return PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static Intent alarmIntent(Context c, Bundle x) {
        return new Intent(c, AlarmActivity.class)
            .setData(Uri.parse("lockin://alarm/" + Uri.encode(x.getString("key", ""))))
            .putExtras(x)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
    }

    static Intent openAppIntent(Context c, String route) {
        // No data URI here: Capacitor would treat it as a link to load.
        return new Intent(c, MainActivity.class).putExtra("route", route).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }

    private static PendingIntent openApp(Context c, String route, int id) {
        return PendingIntent.getActivity(c, id, openAppIntent(c, route), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
