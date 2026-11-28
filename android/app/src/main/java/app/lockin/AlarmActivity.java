package app.lockin;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.text.TextUtils;
import android.text.format.DateFormat;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import java.lang.ref.WeakReference;
import java.util.Date;

/** The full-screen alarm: over the lock screen, black and white, three choices. */
public class AlarmActivity extends Activity {

    private static WeakReference<AlarmActivity> current = new WeakReference<>(null);
    private Bundle extras = new Bundle();

    /** Close the alarm screen if it's showing this alert (it was answered from the notification). */
    static void closeFor(String key) {
        AlarmActivity a = current.get();
        if (a != null && key.equals(a.extras.getString("key"))) a.runOnUiThread(a::finish);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        current = new WeakReference<>(this);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::dismiss);
        }
        render(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        render(intent);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        dismiss();
    }

    @Override
    protected void onDestroy() {
        if (current.get() == this) current = new WeakReference<>(null);
        super.onDestroy();
    }

    private void dismiss() {
        Alerts.handle(this, Alerts.ACTION_DISMISS, extras);
        finish();
    }

    private void render(Intent intent) {
        extras = intent.getExtras() != null ? intent.getExtras() : new Bundle();
        final int pad = dp(28);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.BLACK);
        root.setPadding(pad, pad, pad, pad);

        String label = extras.getString("label", "Reminder");
        root.addView(text(label.toUpperCase() + "  ·  LOCK IN", 12, 0x80FFFFFF, Typeface.MONOSPACE, 0));

        root.addView(spacer());

        long firedAt = extras.getLong("firedAt", System.currentTimeMillis());
        root.addView(text(DateFormat.getTimeFormat(this).format(new Date(firedAt)), 64, Color.WHITE, Typeface.create("sans-serif-light", Typeface.NORMAL), 0));
        TextView title = text(extras.getString("title", "Reminder"), 34, Color.WHITE, Typeface.create("sans-serif-medium", Typeface.NORMAL), dp(8));
        title.setMaxLines(3);
        title.setEllipsize(TextUtils.TruncateAt.END);
        root.addView(title);
        String note = extras.getString("note", "");
        if (!note.isEmpty()) root.addView(text(note, 18, 0x99FFFFFF, Typeface.DEFAULT, dp(12)));

        root.addView(spacer());

        String route = extras.getString("route", "");
        boolean exercise = route.startsWith("breathe:") || route.startsWith("routine:");

        root.addView(button("Done", true, v -> {
            Alerts.handle(this, Alerts.ACTION_DONE, extras);
            finish();
        }));
        root.addView(button("Snooze " + extras.getInt("snooze", 10) + " min", false, v -> {
            Alerts.handle(this, Alerts.ACTION_SNOOZE, extras);
            finish();
        }));
        if (exercise) root.addView(button(route.startsWith("breathe:") ? "Start breathing" : "Start exercise", false, v -> openApp(route)));
        TextView dismiss = text("Dismiss", 13, 0x80FFFFFF, Typeface.MONOSPACE, dp(8));
        dismiss.setGravity(Gravity.CENTER);
        dismiss.setMinHeight(dp(48));
        dismiss.setOnClickListener(v -> dismiss());
        root.addView(dismiss);

        // Edge to edge on new Android: keep the buttons clear of the system bars.
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
            v.setPadding(pad + bars.left, pad + bars.top, pad + bars.right, pad + bars.bottom);
            return insets;
        });
        setContentView(root);
    }

    private void openApp(String route) {
        Alerts.handle(this, Alerts.ACTION_OPEN, extras);
        final Intent open = Alerts.openAppIntent(this, route);
        if (Build.VERSION.SDK_INT >= 26) {
            KeyguardManager km = getSystemService(KeyguardManager.class);
            if (km != null && km.isKeyguardLocked()) {
                km.requestDismissKeyguard(
                    this,
                    new KeyguardManager.KeyguardDismissCallback() {
                        @Override
                        public void onDismissSucceeded() {
                            startActivity(open);
                            finish();
                        }
                    }
                );
                return;
            }
        }
        startActivity(open);
        finish();
    }

    private int dp(int v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()));
    }

    private View spacer() {
        View v = new View(this);
        v.setLayoutParams(new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
        return v;
    }

    private TextView text(String s, int sp, int color, Typeface face, int top) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setTypeface(face);
        t.setIncludeFontPadding(false);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = top;
        t.setLayoutParams(lp);
        return t;
    }

    private TextView button(String label, boolean solid, View.OnClickListener onClick) {
        TextView b = new TextView(this);
        b.setText(label.toUpperCase());
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        b.setTypeface(Typeface.MONOSPACE);
        b.setGravity(Gravity.CENTER);
        b.setTextColor(solid ? Color.BLACK : Color.WHITE);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(solid ? Color.WHITE : Color.BLACK);
        bg.setStroke(dp(1), solid ? Color.WHITE : 0x33FFFFFF);
        bg.setCornerRadius(dp(30));
        if (!solid) bg.setColor(0x1AFFFFFF);
        b.setBackground(bg);
        b.setClickable(true);
        b.setFocusable(true);
        b.setOnClickListener(onClick);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(60));
        lp.topMargin = dp(12);
        b.setLayoutParams(lp);
        return b;
    }
}
