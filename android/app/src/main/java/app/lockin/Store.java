package app.lockin;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** What the app last told us to ring, what we set with AlarmManager, and what you did with each alert. */
final class Store {

    private static final String PREFS = "lockin";
    private static final String PAYLOAD = "payload";
    private static final String SCHEDULED = "scheduled";
    private static final String EVENTS = "events";
    private static final int MAX_EVENTS = 500;

    private Store() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static JSONObject object(Context c, String name) {
        String raw = prefs(c).getString(name, null);
        if (raw == null) return new JSONObject();
        try {
            return new JSONObject(raw);
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    static JSONObject payload(Context c) {
        return object(c, PAYLOAD);
    }

    static void setPayload(Context c, String json) {
        prefs(c).edit().putString(PAYLOAD, json).commit();
    }

    /** key → next ring time in ms. */
    static synchronized JSONObject scheduled(Context c) {
        return object(c, SCHEDULED);
    }

    static synchronized void setScheduled(Context c, JSONObject scheduled) {
        prefs(c).edit().putString(SCHEDULED, scheduled.toString()).commit();
    }

    static synchronized void markScheduled(Context c, String key, long at) {
        JSONObject s = scheduled(c);
        try {
            if (at > 0) s.put(key, at);
            else s.remove(key);
        } catch (JSONException ignored) {}
        setScheduled(c, s);
    }

    private static JSONArray events(Context c) {
        String raw = prefs(c).getString(EVENTS, null);
        if (raw == null) return new JSONArray();
        try {
            return new JSONArray(raw);
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    static synchronized void addEvent(Context c, String key, String action) {
        JSONArray all = events(c);
        try {
            JSONObject e = new JSONObject();
            e.put("key", key);
            e.put("action", action);
            e.put("at", System.currentTimeMillis());
            all.put(e);
        } catch (JSONException ignored) {}
        if (all.length() > MAX_EVENTS) {
            JSONArray trimmed = new JSONArray();
            for (int i = all.length() - MAX_EVENTS; i < all.length(); i++) trimmed.put(all.opt(i));
            all = trimmed;
        }
        prefs(c).edit().putString(EVENTS, all.toString()).commit();
    }

    /** Hand the events to the app once, then forget them. */
    static synchronized JSONArray takeEvents(Context c) {
        JSONArray all = events(c);
        prefs(c).edit().remove(EVENTS).commit();
        return all;
    }
}
