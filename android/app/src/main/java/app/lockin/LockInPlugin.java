package app.lockin;

import android.Manifest;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.view.WindowManager;
import androidx.activity.OnBackPressedCallback;
import androidx.core.content.FileProvider;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The bridge between the web app (src/native/lockin.ts) and Android. */
@CapacitorPlugin(name = "LockIn", permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) })
public class LockInPlugin extends Plugin {

    /**
     * What this native build can do. Over-the-air web updates that need newer native code ask for a
     * higher number and wait for a new APK. Keep in step with NATIVE_API in src/native/ota.ts.
     */
    static final int NATIVE_API = 3; // 3: installApk

    private static WeakReference<LockInPlugin> instance = new WeakReference<>(null);

    /** Tell the app something happened (an alert was answered) so it can pull the events. */
    static void emitChanged() {
        LockInPlugin p = instance.get();
        if (p != null) p.notifyListeners("changed", new JSObject());
    }

    @Override
    public void load() {
        instance = new WeakReference<>(this);
        Alerts.ensureChannels(getContext());
        getActivity()
            .runOnUiThread(() ->
                getActivity()
                    .getOnBackPressedDispatcher()
                    .addCallback(
                        getActivity(),
                        new OnBackPressedCallback(true) {
                            @Override
                            public void handleOnBackPressed() {
                                // The app closes its sheets first and decides when to leave.
                                notifyListeners("back", new JSObject());
                            }
                        }
                    )
            );
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        String route = intent.getStringExtra("route");
        if (route == null) return;
        intent.removeExtra("route");
        JSObject data = new JSObject();
        data.put("route", route);
        notifyListeners("route", data, true);
    }

    @PluginMethod
    public void sync(PluginCall call) {
        Store.setPayload(getContext(), call.getData().toString());
        int count = Scheduler.rescheduleAll(getContext());
        JSObject ret = new JSObject();
        ret.put("scheduled", count);
        ret.put("exact", Scheduler.canExact(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(status());
    }

    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "notificationsAnswered");
        } else {
            call.resolve(status());
        }
    }

    @PermissionCallback
    private void notificationsAnswered(PluginCall call) {
        call.resolve(status());
    }

    private JSObject status() {
        Context c = getContext();
        Alerts.ensureChannels(c);
        JSObject s = new JSObject();
        s.put("native", true);
        s.put("nativeApi", NATIVE_API);
        s.put("notifications", NotificationManagerCompat.from(c).areNotificationsEnabled());
        s.put("exactAlarms", Scheduler.canExact(c));
        boolean fullScreen = true;
        if (Build.VERSION.SDK_INT >= 34) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            fullScreen = nm != null && nm.canUseFullScreenIntent();
        }
        s.put("fullScreen", fullScreen);
        PowerManager pm = c.getSystemService(PowerManager.class);
        s.put("batteryUnrestricted", pm != null && pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        s.put("alarmChannel", Alerts.channelOn(c, Alerts.CH_ALARM));
        s.put("reminderChannel", Alerts.channelOn(c, Alerts.CH_REMINDER));
        s.put("sdk", Build.VERSION.SDK_INT);
        s.put("manufacturer", Build.MANUFACTURER);
        try {
            s.put("scheduled", JSObject.fromJSONObject(Store.scheduled(c)));
        } catch (JSONException e) {
            s.put("scheduled", new JSObject());
        }
        return s;
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        String page = call.getString("page", "app");
        Context c = getContext();
        String pkg = c.getPackageName();
        Intent appDetails = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
        Intent i;
        switch (page) {
            case "notifications":
                i = Build.VERSION.SDK_INT >= 26 ? new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg) : appDetails;
                break;
            case "exact":
                i = Build.VERSION.SDK_INT >= 31 ? new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + pkg)) : appDetails;
                break;
            case "fullscreen":
                i = Build.VERSION.SDK_INT >= 34 ? new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + pkg)) : appDetails;
                break;
            case "battery":
                i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + pkg));
                break;
            case "channel:alarm":
            case "channel:reminder":
                i = Build.VERSION.SDK_INT >= 26
                    ? new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, pkg)
                        .putExtra(Settings.EXTRA_CHANNEL_ID, page.equals("channel:alarm") ? Alerts.CH_ALARM : Alerts.CH_REMINDER)
                    : appDetails;
                break;
            default:
                i = appDetails;
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getActivity().startActivity(i);
        } catch (ActivityNotFoundException | SecurityException e) {
            try {
                getActivity().startActivity(appDetails.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (Exception ignored) {}
        }
        call.resolve();
    }

    /** Ring or notify right now, exactly as the real thing would. */
    @PluginMethod
    public void test(PluginCall call) {
        Bundle b = new Bundle();
        b.putString("key", call.getString("key", "test"));
        b.putString("title", call.getString("title", "Test"));
        b.putString("note", call.getString("note", ""));
        b.putString("mode", call.getString("mode", "notification"));
        b.putString("route", call.getString("route", "today"));
        b.putString("label", call.getString("label", "Test"));
        b.putInt("snooze", call.getInt("snooze", 5));
        b.putInt("ringFor", call.getInt("ringFor", 60));
        Alerts.show(getContext(), b);
        call.resolve();
    }

    @PluginMethod
    public void takeEvents(PluginCall call) {
        JSONArray events = Store.takeEvents(getContext());
        JSArray out = new JSArray();
        for (int i = 0; i < events.length(); i++) {
            JSONObject e = events.optJSONObject(i);
            if (e != null) out.put(e);
        }
        JSObject ret = new JSObject();
        ret.put("events", out);
        call.resolve(ret);
    }

    @PluginMethod
    public void takeRoute(PluginCall call) {
        JSObject ret = new JSObject();
        Intent intent = getActivity().getIntent();
        if (intent != null) {
            String route = intent.getStringExtra("route");
            intent.removeExtra("route");
            ret.put("route", route);
        }
        call.resolve(ret);
    }

    @PluginMethod
    @SuppressWarnings("deprecation")
    public void vibrate(PluginCall call) {
        int ms = Math.max(1, Math.min(2000, call.getInt("ms", 20)));
        Context c = getContext();
        Vibrator v;
        if (Build.VERSION.SDK_INT >= 31) {
            VibratorManager vm = c.getSystemService(VibratorManager.class);
            v = vm != null ? vm.getDefaultVibrator() : null;
        } else {
            v = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
        }
        if (v != null && v.hasVibrator()) {
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
            else v.vibrate(ms);
        }
        call.resolve();
    }

    @PluginMethod
    public void keepAwake(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity()
            .runOnUiThread(() -> {
                if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        call.resolve();
    }

    /**
     * Download a new APK and hand it to Android's installer. Android always asks you to confirm the
     * install; the first time it also asks to let Lock In install apps.
     */
    @PluginMethod
    public void installApk(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("Bad update link");
            return;
        }
        Context c = getContext();
        if (Build.VERSION.SDK_INT >= 26 && !c.getPackageManager().canRequestPackageInstalls()) {
            Intent allow = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + c.getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                getActivity().startActivity(allow);
            } catch (Exception ignored) {}
            JSObject ret = new JSObject();
            ret.put("status", "needs-permission");
            call.resolve(ret);
            return;
        }
        new Thread(() -> {
            try {
                File dir = new File(c.getCacheDir(), "updates");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("No space for the download");
                File apk = new File(dir, "LockIn-update.apk");
                download(url, apk);
                Uri uri = FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", apk);
                Intent install = new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().startActivity(install);
                JSObject ret = new JSObject();
                ret.put("status", "installing");
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Download failed: " + e.getMessage());
            }
        }).start();
    }

    /** GET with redirects (GitHub sends release files from another host). */
    private static void download(String url, File to) throws Exception {
        String next = url;
        for (int hop = 0; hop < 6; hop++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(next).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(20_000);
            conn.setReadTimeout(60_000);
            int code = conn.getResponseCode();
            if (code >= 300 && code < 400) {
                next = conn.getHeaderField("Location");
                conn.disconnect();
                if (next == null || !next.startsWith("https://")) throw new Exception("Bad redirect");
                continue;
            }
            if (code != 200) throw new Exception("HTTP " + code);
            try (InputStream in = conn.getInputStream(); OutputStream out = new FileOutputStream(to)) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            } finally {
                conn.disconnect();
            }
            return;
        }
        throw new Exception("Too many redirects");
    }

    @PluginMethod
    public void exitApp(PluginCall call) {
        getActivity().moveTaskToBack(true);
        call.resolve();
    }
}
