package app.lockin;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Android forgets every alarm on reboot, and times shift when the clock or time zone changes.
 * Set them all again from what the app last saved.
 */
public class BootReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context c, Intent intent) {
        Scheduler.rescheduleAll(c);
    }
}
