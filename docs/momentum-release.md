# Second Brain release checks

## Existing data

- Device mode opens the validated contents of `sb.data.v1` once, stores the migrated metadata in `second-brain-state`, and leaves the original localStorage value and the `second-brain/files` blobs in place. If migration fails, use the startup retry after checking browser storage access. Preserve both stores when backing up a current profile. The old app has no IndexedDB metadata reader, so restoring only the legacy key omits new records.
- Cloud mode uses the configured Supabase project and the same account on each device. The app refreshes on focus and requires connectivity for record writes. Device workspaces remain separate. Confirm the current staging schema and back up real data before a separately authorized migration. Apply the numbered SQL files in order, beginning with the first migration that has yet to run.
- Check migrations with a legacy fixture and two staging accounts. Compare IDs and row counts before and after. Verify old and new clients, Storage object access, task rescheduling, offline attachment retry, cloud recovery after an account switch, and pagination beyond 1,000 rows.

## Web and Android

Run `npm ci`, `npm test`, `npm run lint` and `npm run build`. For Android, install API 36 and configure JDK 21, then run `npm run android:build`. The debug APK is under `android/app/build/outputs/apk/debug/`. Building the APK checks compilation. Delivery requires a separate physical device run.

In Android Sleep, select a wake time and record bedtime. Read Armed after Android reports that exact scheduling succeeded. Test replacement and permission revocation, Dismiss and ten-minute Snooze, airplane mode, a locked screen, app process recreation and reboot with a future alarm pending. Verify history after reopening twice, after cloud reconnection and after an intervening manual correction. Verify that missed alarms leave bedtime open. Record the tested Android version and device restrictions.

Android presents a lock-screen notification with actions and plays the system alarm tone on the alarm stream. Full-screen presentation is disabled. Lock-screen notification settings, alarm volume, device restrictions and a force-stopped app can affect delivery. Manual wake entry remains available. [Android exact alarms](https://developer.android.com/develop/background-work/services/alarms) · [Android notification permissions](https://developer.android.com/develop/ui/compose/notifications/notification-permission)
