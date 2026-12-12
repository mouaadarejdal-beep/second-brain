package com.secondbrain.app;

import android.app.Notification;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;
import org.json.JSONException;
import org.json.JSONObject;

public class WakeAlarmService extends Service {
    private static final int NOTIFICATION_ID = 711;
    private static volatile String playing;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private MediaPlayer player;
    private String identity;

    static void ring(Context context, JSONObject alarm) {
        Intent request = new Intent(context, WakeAlarmService.class).putExtra("alarm", alarm.toString());
        if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(request);
        else context.startService(request);
    }

    private static String identity(JSONObject alarm) {
        return alarm.optString(WakeAlarm.OWNER) + "/" + alarm.optString(WakeAlarm.SESSION) + "/" + alarm.optInt(WakeAlarm.GENERATION);
    }

    static void stopIfRinging(Context context, JSONObject alarm) {
        if (identity(alarm).equals(playing)) context.stopService(new Intent(context, WakeAlarmService.class));
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || intent.getStringExtra("alarm") == null) {
            stopSelf(startId);
            return START_NOT_STICKY;
        }

        try {
            JSONObject alarm = new JSONObject(intent.getStringExtra("alarm"));
            String next = identity(alarm);
            WakeAlarm.channel(this);
            Notification.Builder builder;
            if (Build.VERSION.SDK_INT >= 26) builder = new Notification.Builder(this, WakeAlarm.CHANNEL);
            else builder = new Notification.Builder(this).setPriority(Notification.PRIORITY_MAX);
            Notification notification = builder
                .setSmallIcon(R.drawable.ic_wake_alarm)
                .setContentTitle("Second Brain wake-up alarm")
                .setContentText("Dismiss to record your wake time, or snooze for 10 minutes.")
                .setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setContentIntent(WakeAlarm.openApp(this, alarm))
                .addAction(new Notification.Action.Builder(null, "Snooze", WakeAlarm.action(this, WakeAlarm.SNOOZE, alarm)).build())
                .addAction(new Notification.Action.Builder(null, "Dismiss", WakeAlarm.action(this, WakeAlarm.DISMISS, alarm)).build())
                .build();
            startForeground(NOTIFICATION_ID, notification);
            JSONObject current = WakeAlarm.status(this, alarm.getString(WakeAlarm.OWNER));
            if (!next.equals(identity(current)) || !"ringing".equals(current.optString("status"))) {
                stopSelf(startId);
                return START_NOT_STICKY;
            }
            if (next.equals(identity)) return START_NOT_STICKY;
            identity = next;
            playing = next;
            startSound(alarm);
        } catch (Exception error) {
            Log.w("WakeAlarm", "Unable to start alarm presentation", error);
            stopSelf(startId);
        }
        return START_NOT_STICKY;
    }

    private void startSound(JSONObject alarm) {
        releasePlayer();
        handler.removeCallbacksAndMessages(null);
        handler.postDelayed(() -> expire(alarm), WakeAlarm.RING_MS);
        Uri tone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (tone == null) tone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        if (tone == null) {
            expire(alarm);
            return;
        }

        try {
            player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            player.setDataSource(this, tone);
            player.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            player.setLooping(true);
            player.setOnPreparedListener(prepared -> {
                if (prepared == player) prepared.start();
            });
            player.setOnErrorListener((failed, what, extra) -> {
                if (failed == player) expire(alarm);
                return true;
            });
            player.prepareAsync();
        } catch (Exception error) {
            Log.w("WakeAlarm", "Could not play the selected system alarm tone", error);
            expire(alarm);
        }
    }

    private void expire(JSONObject alarm) {
        try {
            WakeAlarm.deliver(this, WakeAlarm.intent(this, WakeAlarm.EXPIRE, alarm));
        } catch (JSONException error) {
            Log.w("WakeAlarm", "Could not record alarm expiry", error);
        }
        stopSelf();
    }

    private void releasePlayer() {
        MediaPlayer previous = player;
        player = null;
        if (previous != null) previous.release();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        releasePlayer();
        if (identity != null && identity.equals(playing)) playing = null;
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
}
