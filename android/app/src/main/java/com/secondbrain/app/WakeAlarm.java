package com.secondbrain.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.util.Log;
import java.util.Iterator;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class WakeAlarm {
    static final String FIRE = "com.secondbrain.app.WAKE_FIRE";
    static final String DISMISS = "com.secondbrain.app.WAKE_DISMISS";
    static final String SNOOZE = "com.secondbrain.app.WAKE_SNOOZE";
    static final String EXPIRE = "com.secondbrain.app.WAKE_EXPIRE";
    static final String CHANNEL = "second-brain-wake";
    static final String OWNER = "owner";
    static final String SESSION = "sessionId";
    static final String GENERATION = "generation";
    static final long SNOOZE_MS = 10 * 60_000L;
    static final long RING_MS = 10 * 60_000L;

    private WakeAlarm() {}

    private static SharedPreferences storage(Context context) {
        return context.createDeviceProtectedStorageContext().getSharedPreferences("second-brain-wake", Context.MODE_PRIVATE);
    }

    private static JSONObject load(Context context) throws JSONException {
        return new JSONObject(storage(context).getString("state", "{}"));
    }

    private static void write(Context context, JSONObject state) {
        if (!storage(context).edit().putString("state", state.toString()).commit()) {
            throw new IllegalStateException("Android could not save your alarm state.");
        }
    }

    private static JSONObject records(JSONObject root, String key) throws JSONException {
        JSONObject value = root.optJSONObject(key);
        if (value == null) {
            value = new JSONObject();
            root.put(key, value);
        }
        return value;
    }

    static void validateOwner(String owner) {
        if ("local".equals(owner)) return;
        if (owner == null || !owner.matches("[a-fA-F0-9-]{36}")) throw new IllegalArgumentException("Invalid alarm workspace.");
        UUID.fromString(owner);
    }

    static void channel(Context context) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Wake-up alarms", NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("Wake-up alarm controls");
        channel.setSound(null, null); // The foreground service plays the alarm on the alarm audio stream.
        channel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        manager.createNotificationChannel(channel);
    }

    static boolean exactAllowed(Context context) {
        return Build.VERSION.SDK_INT < 31 || context.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    static boolean notificationsAllowed(Context context) {
        return context.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    static boolean channelAllowed(Context context) {
        channel(context);
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationChannel value = context.getSystemService(NotificationManager.class).getNotificationChannel(CHANNEL);
        return value != null && value.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    static boolean ready(Context context) {
        return exactAllowed(context) && notificationsAllowed(context) && channelAllowed(context);
    }

    static Intent intent(Context context, String action, JSONObject alarm) {
        String owner = alarm.optString(OWNER);
        String id = alarm.optString(SESSION);
        int generation = alarm.optInt(GENERATION);
        return new Intent(context, WakeAlarmReceiver.class).setAction(action)
            .setData(new Uri.Builder().scheme("secondbrain").authority("wake").appendPath(owner)
                .appendPath(id).appendPath(Integer.toString(generation)).appendPath(action).build())
            .putExtra(OWNER, owner).putExtra(SESSION, id).putExtra(GENERATION, generation);
    }

    static PendingIntent action(Context context, String action, JSONObject alarm) {
        return PendingIntent.getBroadcast(context, 0, intent(context, action, alarm),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent showApp(Context context, JSONObject alarm) {
        Intent intent = new Intent(context, MainActivity.class).setAction(Intent.ACTION_VIEW)
            .setData(new Uri.Builder().scheme("secondbrain").authority("sleep").appendPath(alarm.optString(SESSION)).build())
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent openApp(Context context, JSONObject alarm) {
        return showApp(context, alarm);
    }

    private static void cancelSystem(Context context, JSONObject alarm) {
        AlarmManager manager = context.getSystemService(AlarmManager.class);
        manager.cancel(action(context, FIRE, alarm));
        manager.cancel(action(context, EXPIRE, alarm));
    }

    private static void register(Context context, JSONObject state, JSONObject alarm) throws JSONException {
        if (alarm.getLong("wakeAt") <= System.currentTimeMillis()) {
            cancelSystem(context, alarm);
            alarm.put("status", "missed");
        } else if (!ready(context)) {
            cancelSystem(context, alarm);
            alarm.put("status", "blocked");
        } else {
            try {
                AlarmManager manager = context.getSystemService(AlarmManager.class);
                manager.setAlarmClock(new AlarmManager.AlarmClockInfo(alarm.getLong("wakeAt"), showApp(context, alarm)),
                    action(context, FIRE, alarm));
                alarm.put("status", "armed");
            } catch (RuntimeException error) {
                alarm.put("status", "blocked");
                Log.w("WakeAlarm", "Alarm scheduling failed", error);
            }
        }
        write(context, state);
    }

    static synchronized JSONObject arm(Context context, String owner, String session, long bedtime, long wake, String zone) throws JSONException {
        validateOwner(owner);
        UUID.fromString(session);
        if (!java.util.Arrays.asList(java.util.TimeZone.getAvailableIDs()).contains(zone)
            || bedtime <= 0 || wake <= System.currentTimeMillis() || wake <= bedtime) {
            throw new IllegalArgumentException("Choose a valid future wake time.");
        }
        JSONObject state = load(context);
        JSONObject alarms = records(state, "alarms");
        JSONObject previous = alarms.optJSONObject(owner);
        if (previous != null && session.equals(previous.optString(SESSION)) && "dismissed".equals(previous.optString("status"))) {
            throw new IllegalStateException("This night already has a recorded alarm dismissal.");
        }
        JSONObject alarm = new JSONObject().put(OWNER, owner).put(SESSION, session)
            .put(GENERATION, previous == null ? 1 : previous.optInt(GENERATION) + 1)
            .put("bedtimeAt", bedtime).put("wakeAt", wake).put("zone", zone).put("status", "requested");
        alarms.put(owner, alarm);
        write(context, state);
        if (previous != null) {
            cancelSystem(context, previous);
            WakeAlarmService.stopIfRinging(context, previous);
        }
        register(context, state, alarm);
        return alarm;
    }

    static synchronized JSONObject status(Context context, String owner) throws JSONException {
        validateOwner(owner);
        JSONObject state = load(context);
        JSONObject alarm = records(state, "alarms").optJSONObject(owner);
        if (alarm == null) return new JSONObject().put("status", "idle");
        String value = alarm.optString("status");
        if ("requested".equals(value) || ("blocked".equals(value) && ready(context))) register(context, state, alarm);
        else if ("armed".equals(value) && !ready(context)) {
            cancelSystem(context, alarm);
            alarm.put("status", "blocked");
            write(context, state);
        } else if ((("armed".equals(value) || "blocked".equals(value)) && alarm.optLong("wakeAt") + 60_000L < System.currentTimeMillis())
            || ("ringing".equals(value) && alarm.optLong("wakeAt") + RING_MS < System.currentTimeMillis())) {
            alarm.put("status", "missed");
            write(context, state);
        }
        return alarm;
    }

    static synchronized void cancel(Context context, String owner, String session) throws JSONException {
        validateOwner(owner);
        JSONObject state = load(context);
        JSONObject alarms = records(state, "alarms");
        JSONObject alarm = alarms.optJSONObject(owner);
        if (alarm == null || !session.equals(alarm.optString(SESSION))) return;
        alarms.remove(owner);
        write(context, state);
        cancelSystem(context, alarm);
        WakeAlarmService.stopIfRinging(context, alarm);
    }

    static synchronized void recover(Context context, boolean reboot) throws JSONException {
        JSONObject state = load(context);
        JSONObject alarms = records(state, "alarms");
        Iterator<String> owners = alarms.keys();
        while (owners.hasNext()) {
            JSONObject alarm = alarms.getJSONObject(owners.next());
            switch (alarm.optString("status")) {
                case "armed":
                case "blocked":
                case "requested":
                    register(context, state, alarm);
                    break;
                case "ringing":
                    if (reboot) {
                        alarm.put("status", "missed");
                        write(context, state);
                    }
                    break;
                default:
                    break;
            }
        }
    }

    static synchronized void deliver(Context context, Intent intent) throws JSONException {
        long deliveredAt = System.currentTimeMillis();
        JSONObject state = load(context);
        JSONObject alarm = records(state, "alarms").optJSONObject(intent.getStringExtra(OWNER));
        if (alarm == null || !alarm.optString(SESSION).equals(intent.getStringExtra(SESSION))
            || alarm.optInt(GENERATION) != intent.getIntExtra(GENERATION, -1)) return;
        String action = intent.getAction();
        String status = alarm.optString("status");

        if (FIRE.equals(action) && ("armed".equals(status) || "requested".equals(status))) {
            if (!ready(context)) {
                alarm.put("status", "blocked");
                write(context, state);
                return;
            }
            if (alarm.getLong("wakeAt") > deliveredAt) {
                register(context, state, alarm);
                return;
            }
            if (deliveredAt - alarm.getLong("wakeAt") > RING_MS) {
                alarm.put("status", "missed");
                write(context, state);
                return;
            }
            alarm.put("status", "ringing");
            write(context, state);
            try {
                WakeAlarmService.ring(context, alarm);
                AlarmManager manager = context.getSystemService(AlarmManager.class);
                manager.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + RING_MS,
                    action(context, EXPIRE, alarm));
            } catch (RuntimeException error) {
                alarm.put("status", "blocked");
                write(context, state);
                WakeAlarmService.stopIfRinging(context, alarm);
            }
            return;
        }

        if (!"ringing".equals(status)) return;
        if (DISMISS.equals(action)) {
            String eventId = alarm.optString(SESSION) + ":" + alarm.optInt(GENERATION);
            JSONObject event = new JSONObject().put("eventId", eventId).put(SESSION, alarm.optString(SESSION))
                .put(GENERATION, alarm.optInt(GENERATION)).put("dismissedAt", deliveredAt)
                .put("bedtimeAt", alarm.getLong("bedtimeAt")).put("zone", alarm.optString("zone"));
            records(records(state, "events"), alarm.optString(OWNER)).put(eventId, event);
            alarm.put("status", "dismissed");
            write(context, state);
        } else if (SNOOZE.equals(action)) {
            WakeAlarmService.stopIfRinging(context, alarm);
            cancelSystem(context, alarm);
            alarm.put(GENERATION, alarm.optInt(GENERATION) + 1).put("wakeAt", deliveredAt + SNOOZE_MS).put("status", "requested");
            write(context, state);
            register(context, state, alarm);
            return;
        } else if (EXPIRE.equals(action)) {
            alarm.put("status", "missed");
            write(context, state);
        } else return;

        cancelSystem(context, alarm);
        WakeAlarmService.stopIfRinging(context, alarm);
    }

    static synchronized JSONArray pending(Context context, String owner) throws JSONException {
        validateOwner(owner);
        JSONObject events = records(records(load(context), "events"), owner);
        JSONArray result = new JSONArray();
        Iterator<String> keys = events.keys();
        while (keys.hasNext()) result.put(events.getJSONObject(keys.next()));
        return result;
    }

    static synchronized void acknowledge(Context context, String owner, String eventId) throws JSONException {
        validateOwner(owner);
        JSONObject state = load(context);
        records(records(state, "events"), owner).remove(eventId);
        write(context, state);
    }
}
