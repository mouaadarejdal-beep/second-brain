# Second Brain

A personal daily OS — tasks, idea capture, mood reflections, streaks, and a color-coded calendar — running on **Windows (Electron)** and **Android (Capacitor)** from a single shared web codebase (React + Vite + TypeScript).

## Features

- **Home** — daily completion ring, streak flame (kept alive by nightly reflections), today's tasks with tags and file attachments, a "don't break the chain" month heatmap, an after-8pm reflection card (4 one-tap moods), and confetti on 100% days (respects reduced motion).
- **Ideas** — a global floating **+** captures an idea from any screen into an inbox; each idea converts to a scheduled task via **→ Task** with a date picker. Future-dated tasks appear in Today when their day arrives.
- **Calendar** — month view with up-to-3 tag-colored dots per day; tapping a day opens everything tied to it (tasks done/pending, ideas, mood, completion %, files); tapping a future day lets you plan tasks for it.
- **Stats** — current/best streak, weekly done count, idea→task conversion, mood distribution, per-tag completion.
- **Attachments** — images/PDFs/any file on tasks and ideas: thumbnails and chips, tap to open. Native file picker everywhere; camera capture on touch devices.
- **Dark mode** — follows system with a manual override. Color-coded tags are consistent across ideas, tasks, and calendar by construction (one shared component).

## Storage: local-first, cloud-optional

Out of the box everything persists **on-device** (localStorage + IndexedDB for files) — no account, works offline.

To sync across devices via **Supabase**: create a free project, run `supabase/migrations/0001_init.sql` in its SQL editor, add one user under Authentication, then copy `.env.example` to `.env` and fill in the URL + anon key. On next launch the app gates behind sign-in and syncs everything (row-level security scopes all data to your user; attachments upload to private Storage with an offline retry queue).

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

- Node 18+
- Android SDK (installed via Android Studio). `android/local.properties` points at it, and `android/gradle.properties` points Gradle at Android Studio's bundled JDK 21 — both are machine-specific paths; adjust on other machines.
