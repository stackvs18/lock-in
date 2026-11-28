package app.lockin;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Done, Snooze and swipe-away on a notification, and the alarm going quiet. */
public class ActionReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context c, Intent intent) {
        Alerts.handle(c, intent.getAction(), intent.getExtras());
    }
}
