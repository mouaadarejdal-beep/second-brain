# Second Brain

A personal daily OS — tasks, idea capture, mood reflections, streaks, and a color-coded calendar — running on **Windows (Electron)** and **Android (Capacitor)** from a single shared web codebase (React + Vite + TypeScript).

## Try it in your browser

Use Node.js **22.13+ on the 22.x line**, or **Node.js 24**. No Supabase account or `.env` file is required for local use.

```bash
git clone https://github.com/mouaadarejdal-beep/second-brain.git
cd second-brain
npm ci
npm run dev
```

Open **http://localhost:5173**. Local data stays in this browser profile at this address. Cloud sync is opt-in.

### From idea to scheduled task

1. Select **Capture an idea**, write a short idea, then choose **Save idea**.
2. Open **Ideas**, select **Task** on that idea, pick a date, and choose **Create task**.
3. Open the day in the calendar to see the task. The original idea stays in your inbox.

| Captured idea | Scheduled task |
| --- | --- |
| ![Idea saved in Ideas](docs/images/capture-idea.jpg) | ![Idea converted to a task shown on Home](docs/images/scheduled-task.jpg) |

## Features

- **Home** — daily completion ring, streak flame (kept alive by nightly reflections), **Routines** (a template list that materializes into editable tasks every morning) plus **Today's focus** (day-specific tasks you fill each morning), the full month calendar (completion heat, filled dots = tasks, hollow rings = ideas, tap any day for its detail, plan tasks onto future days), an after-8pm reflection card (4 one-tap moods), and confetti on 100% days (respects reduced motion).
- **Ideas** — a global floating **+** captures an idea from any screen. An idea can be **scheduled** to a calendar day (it stays put; a copy shows on the calendar as an idea), converted to a **task** (task copy goes to the calendar; the idea stays, badged), or promoted to a **project**. **Active | Archive** tabs: Active is today's captures; Archive is every idea ever written, with "To today" to pull one back.
- **Plan** — projects with steps checklists, progress bars, target dates, notes, and "schedule this step" (pushes a step onto the calendar as a task). **Active | Archive** tabs: Active is what you're working on; Archive keeps every project ever.
- **Stats** — current/best streak, weekly done count, idea→task conversion, mood distribution, per-tag completion.
- **Attachments** — images/PDFs/any file on tasks and ideas: thumbnails and chips, tap to open. Native file picker everywhere; camera capture on touch devices.
- **Dark mode** — follows system with a manual override. Color-coded tags are consistent across ideas, tasks, projects, and the calendar by construction (one shared component).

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

- Node.js 22.13+ on 22.x, or Node.js 24
- Android SDK (installed via Android Studio). `android/local.properties` points at it, and `android/gradle.properties` points Gradle at Android Studio's bundled JDK 21 — both are machine-specific paths; adjust on other machines.
