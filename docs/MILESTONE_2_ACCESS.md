# Milestone 2 access and navigation

The feature branch started at `198fed60ed62741e36bfd61072e16241ba81a732`. The access screen and responsive navigation reuse the reviewed Progress typography, lime emphasis, action color, brand mark and active navigation treatment. Today retains its existing priority surface for first-visit guidance. Settings can reopen the guide after dismissal.

## Workspace boundaries

- **Account** uses the existing Supabase Auth sign-in and a user-scoped data client. The client resolves the current token at request time and rejects operations when its owner has changed. The provider, overlays, chart data and toasts remount when the account changes. Signing out clears the current session using the SDK’s local scope. Browser-side drafts and focus state remain keyed to their own workspace.
- **On this device** keeps the original localStorage import, IndexedDB workspace and attachment keys. A signed-out user must choose the device workspace explicitly when cloud access is configured. Signing in creates a separate workspace view without importing device records.
- **Demo** starts with editable sample data in memory. Reset and exit discard the demo’s data, drafts and focus timer. They leave personal records intact. File upload and native wake alarms are unavailable in the demo. The demo also leaves the device appearance preference intact.
- Cloud attachment staging now keys file bytes by owner and file ID. A durable legacy upload job can still locate its original staged bytes. Older unscoped bytes with only a metadata pointer remain on disk and require manual recovery because the app lacks reliable ownership evidence for automatic association.
- `0012_workspace_ownership.sql` adds owner-aware constraints for legacy links and checks routine and attachment ownership on new associations. It does not rewrite old rows. Inspect historical associations before validating the `NOT VALID` constraints in a deployment.

## Verification

| Check | Result |
| --- | --- |
| Two account sessions and demo reset | The Vitest access flow uses the production app and Supabase SDK with a controlled transport. Alice saved a task, signed out, and Bob saw only Bob’s records. Bob opened the demo, edited it, reset it and returned to the same account. The original device task and Alice’s new task remained. The transport checked that each cloud query’s owner filter matched its token. |
| Stale account operations | Passed in Vitest. An account A client rejected an RPC after account B signed in, before it reached the transport. |
| Account confirmation | Passed in Vitest. Sign-up returned the email-confirmation state without opening a workspace or fetching private records. Delivery of real email still needs staging verification. |
| Browser and demo reset | Firefox rendered the actual Vite build with a disposable profile and synthetic data. It exercised Settings, demo entry, capture, reset, exit, device-task recovery and Progress at 1360×880 and 412×870. The reviewed layout remains the reference for the access surfaces. |
| Progress period label | The heading uses the compact inclusive range, such as `7–13 December`. A cross-year range displays both years. Date boundaries and metric calculations use the existing selectors. |
| Real Supabase enforcement | **Open.** This session has no staging endpoint, PostgreSQL client or usable local Supabase instance. The browser and fixture runs establish application behavior. The SQL smoke test still needs a database run. |

The locked install, `npm run lint`, and `npm run build` passed. `npm test -- --maxWorkers=1` passed 72 tests across 17 files. Apply the numbered migrations to a disposable Supabase stack before the backend check. The SQL smoke uses two authenticated owner identities and an anonymous role, exercises row and object access, and rolls back its data.

```bash
psql "$LOCAL_SUPABASE_DB_URL" -X -v ON_ERROR_STOP=1 -f supabase/tests/workspace_isolation.sql
```

With a staging build, sign in with two ordinary test accounts. Save uniquely named records in each account, switch back and forth, and verify that each account sees its own records. Use **Open demo** from Settings, add an item, select **Reset demo** and confirm **Restore sample data**. Check both accounts and the device workspace afterward.

## Open visual QA

- Compare the phone UI with approved Figma Progress frame `67:275` and inspect design-system frame `73:33` when available. The prior desktop frame `69:409` and browser captures supply the current comparison baseline.
- Run trusted keyboard navigation and focus restoration, pointer hover and press, and physical touch capture, workspace switching and demo reset. The headless browser exercised actual DOM controls through scripts.
- Check Windows Electron and Android Capacitor access flows before release. The demo suppresses native alarms by design, so real-device isolation of account alarm events remains a wrapper check.

The local dev server cannot bind TCP inside this managed session and exits with `listen EPERM`. The browser evidence uses Firefox with the locally built application and a disposable profile. This verification used disposable browser profiles and controlled records. Reverting the Milestone 2 app commit restores the previous UI. A separately applied database migration needs its own rollback review.
