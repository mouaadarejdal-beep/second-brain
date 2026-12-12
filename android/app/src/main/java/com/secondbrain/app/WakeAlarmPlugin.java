package com.secondbrain.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "WakeAlarm")
public class WakeAlarmPlugin extends Plugin {
    @PluginMethod
    public void getCapabilities(PluginCall call) {
        try {
            JSObject result = JSObject.fromJSONObject(WakeAlarm.status(getContext(), call.getString("owner")));
            result.put("exact", WakeAlarm.exactAllowed(getContext()));
            result.put("notifications", WakeAlarm.notificationsAllowed(getContext()));
            result.put("channel", WakeAlarm.channelAllowed(getContext()));
            result.put("fullScreen", false);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Android could not read the alarm status.", error);
        }
    }

    @PluginMethod
    public void arm(PluginCall call) {
        try {
            JSObject result = JSObject.fromJSONObject(WakeAlarm.arm(getContext(), call.getString("owner"),
                call.getString("sessionId"), call.getLong("bedtimeAt", 0L), call.getLong("wakeAt", 0L),
                call.getString("zone")));
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Android could not schedule that alarm.", error);
        }
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        try {
            WakeAlarm.cancel(getContext(), call.getString("owner"), call.getString("sessionId"));
            call.resolve();
        } catch (Exception error) {
            call.reject("Android could not cancel the alarm.", error);
        }
    }

    @PluginMethod
    public void getPendingEvents(PluginCall call) {
        try {
            call.resolve(new JSObject().put("events", WakeAlarm.pending(getContext(), call.getString("owner"))));
        } catch (Exception error) {
            call.reject("Android could not read outstanding alarm events.", error);
        }
    }

    @PluginMethod
    public void acknowledge(PluginCall call) {
        try {
            WakeAlarm.acknowledge(getContext(), call.getString("owner"), call.getString("eventId"));
            call.resolve();
        } catch (Exception error) {
            call.reject("Android could not acknowledge the recorded wake-up.", error);
        }
    }

    @PluginMethod
    public void openPermissionSettings(PluginCall call) {
        try {
            String kind = call.getString("kind");
            Intent intent;
            if ("exact".equals(kind) && Build.VERSION.SDK_INT >= 31) {
                intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getContext().getPackageName()));
            } else if ("channel".equals(kind) && Build.VERSION.SDK_INT >= 26) {
                WakeAlarm.channel(getContext());
                intent = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName())
                    .putExtra(Settings.EXTRA_CHANNEL_ID, WakeAlarm.CHANNEL);
            } else if (Build.VERSION.SDK_INT >= 26) {
                intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
            }
            getActivity().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Android could not open the settings screen.", error);
        }
    }
}
