# Second Brain

Cross-platform app running on **Windows (Electron)** and **Android (Capacitor)** from a single shared web codebase (React + Vite + TypeScript).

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
