package app.lockin;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import org.json.JSONObject;

/** An alarm we set went off: ring it, and line up the next one. */
public class ReminderReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context c, Intent intent) {
        Bundle x = intent.getExtras();
        if (x == null) return;
        String key = x.getString("key", "");
        boolean snoozed = x.getBoolean("snoozed", false);
        long now = System.currentTimeMillis();
        long due = x.getLong("at", now);
        JSONObject p = Store.payload(c);

        if (key.startsWith("r:")) {
            JSONObject r = Scheduler.findReminder(p, key.substring(2));
            if (r == null) return; // deleted since
            if (!snoozed) {
                // Next one first, so the chain carries on even if showing this one fails.
                long next = Scheduler.scheduleReminder(c, p, r, Math.max(now, due) + 1000);
                Store.markScheduled(c, key, next);
            }
            if (!r.optBoolean("enabled", false)) return;
            if (now < p.optLong("pausedUntil", 0)) return;
            // Pick up any edits made since this alarm was set.
            Bundle fresh = Scheduler.extrasFor(r, key, p);
            x.putAll(fresh);
        } else if (!snoozed) {
            Store.markScheduled(c, key, -1);
        }

        Alerts.show(c, x);
        LockInPlugin.emitChanged();
    }
}
