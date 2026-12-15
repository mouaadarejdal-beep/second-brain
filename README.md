# Second Brain

A personal daily OS — tasks, idea capture, mood reflections, streaks, and a color-coded calendar — running on **Windows (Electron)** and **Android (Capacitor)** from a single shared web codebase (React + Vite + TypeScript).

## Features

- **Home** — daily completion ring, streak flame (kept alive by nightly reflections), **Routines** (a template list that materializes into editable tasks every morning) plus **Today's focus** (day-specific tasks you fill each morning), the full month calendar (completion heat, filled dots = tasks, hollow rings = ideas, tap any day for its detail, plan tasks onto future days), an after-8pm reflection card (4 one-tap moods), and confetti on 100% days (respects reduced motion).
- **Ideas** — a global floating **+** captures an idea from any screen. An idea can be **scheduled** to a calendar day (it stays put; a copy shows on the calendar as an idea), converted to a **task** (task copy goes to the calendar; the idea stays, badged), or promoted to a **project**. **Active | Archive** tabs: Active is today's captures; Archive is every idea ever written, with "To today" to pull one back.
- **Plan** — projects with steps checklists, progress bars, target dates, notes, and "schedule this step" (pushes a step onto the calendar as a task). **Active | Archive** tabs: Active is what you're working on; Archive keeps every project ever.
- **Stats** — current/best streak, weekly done count, idea→task conversion, mood distribution, per-tag completion.
- **Attachments** — images/PDFs/any file on tasks and ideas: thumbnails and chips, tap to open. Native file picker everywhere; camera capture on touch devices.
- **Dark mode** — follows system with a manual override. Color-coded tags are consistent across ideas, tasks, projects, and the calendar by construction (one shared component).

## Storage: local-first, cloud-optional

Out of the box everything persists **on-device** (IndexedDB for records and files) — no account, works offline.

To sync across devices with **Supabase**, apply the numbered migrations to a development project and configure the project URL and public key using `.env.example`. Enable email/password sign-up and configure the email confirmation redirect for the app. Existing accounts can sign in, and new users can create an account. Row-level security scopes cloud records and private files to their owner.

**Use on this device** opens the existing on-device workspace. Switching to a signed-in workspace keeps its records separate. The demo runs with temporary sample data. Settings provides **Reset demo** and **Exit demo**. Neither action changes device or account data.

## Folder structure

```
second-brain/
├── src/                 # Shared web app (React) — ALL app code lives here
├── electron/            # Electron wrapper (main process + preload) — Windows shell only
│   ├── main.cjs
│   └── preload.cjs
├── android/             # Capacitor-generated Android project — Android shell only
├── dist/                # Vite build output (generated; consumed by both shells)
├── release/             # electron-builder output (generated; .exe installers)
├── capacitor.config.ts  # Capacitor config (appId, webDir)
├── vite.config.ts       # base: './' so builds load in Electron & the Android webview
└── package.json         # main: electron/main.cjs + electron-builder config
```

Both platforms consume the same `dist/` produced by `npm run build`. Never edit `android/app/src/main/assets/public` — it's overwritten by `cap sync`.

## Commands

| Task | Command |
|---|---|
| Tests (vitest + Testing Library) | `npm test` |
| Lint (oxlint) | `npm run lint` |
| Web dev server (browser, HMR) | `npm run dev` |
| Dev server inside Electron window | `npm run electron:dev` |
| Build Windows app (installer + portable .exe → `release/`) | `npm run electron:build` |
| Build Android debug APK | `npm run android:build` |
| Sync web build into Android project | `npm run android:sync` |
| Open Android project in Android Studio | `npm run android:open` |

The debug APK lands at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Prerequisites

- Node.js 22.13+ on 22.x, or Node.js 24
- Android SDK 36 and JDK 21 for APK builds. Configure the SDK through Android Studio or `ANDROID_HOME`, and the JDK through Android Studio or `JAVA_HOME`.

See [release checks](docs/momentum-release.md) for migration recovery and physical-device alarm verification.
