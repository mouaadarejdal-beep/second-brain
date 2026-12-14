# Second Brain implementation audit

## Milestone 0 baseline

- Local checkout started on `main` at `17883af0a1b5333143ee5bbeebbc91dc151a8886`, with 28 modified tracked files and 118 untracked files. The local `origin/main` pointer is also at that commit. The app under review is the newer Momentum working tree. An Ideas/Plan/Stats-only baseline would miss its actual Progress route.
- GitHub’s `feature/expressive-momentum` was at `76cd516ccec8092870d66f5a6b0d4d46c5efe39c`, 18 commits ahead and one commit behind GitHub `main`. At that tip the Progress route, selectors, shell, styles, fonts, and Progress tests matched the working tree. The checkout additionally has changes to Study, Attachments, their associated tests, and local handoffs. Use the existing feature branch as the publish base and preserve those differences in the checkout.
- `package.json`, `package-lock.json`, `vite.config.ts` and `src/main.tsx` describe a TypeScript React 19 app built with Vite 8. The browser uses hash routes. Electron and Capacitor consume the same `dist/`. There is no FastAPI app, Storybook, monorepo, or Playwright suite in this baseline. The corresponding architecture proposals remain future work.
- Recent changes at the feature tip include capture and focus motion (`76cd516`), blocked-storage recovery (`c948f48`), cross-tab focus reconciliation (`3659ab3`), combined period totals/chart values (`cc38ba5`), and Progress source filters (`61c85b1`). The app keeps older routes available.

## Route and frame mapping

`src/app/App.tsx` registers these routes. `src/app/Shell.tsx` exposes eight primary desktop destinations and routes Study, Sports, Sleep and Progress through More on phones. The IDs below come from `second-brain-v1/reference/VISUAL_HANDOFF.md`. The route URLs are fragments under the app’s web root.

| Route and entry component under `src/features/` | Phone | Desktop | Other approved frame |
| --- | --- | --- | --- |
| `#/` → `today/Today.tsx` | `66:28` | `68:2` | Focus `70:183`, `70:262`, `70:619`, completion `70:437` |
| `#/todo` → `tasks/Todo.tsx` | `66:123` | `68:152` | |
| `#/program` → `program/Program.tsx` | `66:219` | `68:277` | Tablet `71:886`, Month `70:715`, Year `70:862` |
| `#/notes` → `notes/Notes.tsx` | `66:321` | `68:423` | |
| `#/study` → `study/Study.tsx` | `67:2` | `69:2` | The local Figma ZIP contains a desktop Study export |
| `#/sports` → `sports/Sports.tsx` | `67:97` | `69:140` | |
| `#/sleep` → `sleep/Sleep.tsx` | `67:183` | `69:270` | Dark reference treatment |
| `#/progress` → `progress/Progress.tsx` | `67:275` | `69:409` | Dedicated daily score and settings frames pending |
| Global capture → `capture/CaptureFAB.tsx` | `72:73`, `72:215`, `72:499` | `72:620` | |
| `#/home`, `#/ideas`, `#/plan`, `#/stats` → `home/Home.tsx`, `ideas/Ideas.tsx`, `plan/Plan.tsx`, `stats/Stats.tsx` | — | — | Legacy routes |

## Existing feature and verification matrix

The named Vitest files in `src/test/` exercise the indicated behaviors. Component tests use the mocked `transactState` in `src/test/setup.ts`. Browser persistence, staging, and physical-device acceptance require separate evidence.

| Area | File-level evidence | Existing tests and open checks |
| --- | --- | --- |
| Today, tasks and routines | `today/Today.tsx`, `tasks/TaskRow.tsx`, `tasks/useTaskCompletion.ts`, `home/Routines.tsx`, `src/data/calendar.ts` implement priority, completion/Undo and legacy routine occurrences. | `app`, `daily-workflow`, `task-management`, `interaction-handoff`, `logic`. Cross-device routine generation remains a staging gate. |
| Capture, ideas and planning | `capture/CaptureFAB.tsx` handles contextual Task, Note and Idea drafts. `ideas/Ideas.tsx` and `plan/Plan.tsx` retain legacy conversion and project-step scheduling. `program/Program.tsx` renders Week, Month and Year with selected-day details and timed blocks. | `capture-recovery`, `daily-workflow`, `app`, `logic`, `interaction-handoff`. Idea-to-task plus reload is covered across cases, and one continuous end-to-end browser replay remains open. |
| Notes and Study | `notes/Notes.tsx`, `src/data/notes.ts` support editing, tags and search. `study/Study.tsx` supports subject/file selection, pinning, uploads and focus history. | `daily-workflow`, `study`, `files`. The newer local Study layout is outside this milestone. Staging file access and full retry replay remain open. |
| Focus | `focus/FocusProvider.tsx` persists a deadline, pause state and dock presentation, and `src/data/focus.ts` derives elapsed activity. | `focus`, `interaction-handoff`. Real-browser reload, multi-view finalization and physical wrapper behavior remain separate checks. |
| Sports, Sleep and alarm | `sports/Sports.tsx`, `sleep/Sleep.tsx`, `src/data/sleep.ts`, `features/alarm/` provide logging, history, manual sleep, and Android dismissal reconciliation. `android/app/src/main/java/com/secondbrain/app/WakeAlarm*.java` provides the native schedule and actions. | `sports`, `sleep`, `alarm`, `alarm-bridge`. Physical AND-01–06 are unverified. Android requires SDK 36, JDK 21 and the wrapper uses min SDK 24. Local Java is 25 and no SDK or device is configured. |
| Weekly analytics | `progress/Progress.tsx`, `ProgressTrend.tsx`, `DailyScore.tsx`, `ReviewFilter.tsx`, `src/data/progress.ts` implement range-aware completed tasks, routines, work minutes, sports and recorded nights, configurable score and source links. | `progress` covers the fixture for WEB-13, date grouping and synthetic history over 1,000, score inputs and scoped sources. Staging pagination, incomplete loads, and the product’s later score formula remain separate. |
| Storage and sync | `src/data/local.ts`, `state-db.ts`, `remote.ts`, `provider.tsx`, `file-jobs.ts`, `src/lib/idb.ts`, `features/auth/session.ts`. | `storage`, `remote`, `files`, `capture-recovery`. Production and staging were outside this work. No service worker is registered. Offline cold launch and actual signed-in reconnect durability remain unverified. |
| Wrapper and theme | `electron/main.cjs` loads the same build from file in packaged mode, `capacitor.config.ts` sets `webDir: dist`, `ThemeProvider.tsx` supports system and explicit preferences. | Linux web build checks shared output. Windows Electron and Android device smoke checks remain unverified. |

## Storage and migration risks

- `sb.data.v1` contains legacy metadata in localStorage. `src/data/local.ts` validates and imports it into `second-brain-state/workspace/current` in a single IndexedDB transaction. Source data stays available and corrupt data triggers a retry screen. New writes go to IndexedDB, so a rollback to the older app reads stale legacy metadata. A recoverable rollback needs both stores or a forward fix.
- Existing blobs live in `second-brain/files`. The version 2 upgrade also creates `file-jobs`. File jobs use owner-prefixed keys and stage bytes with queue metadata. Record operations in `provider.tsx` have an in-memory pending list and there is no general durable cloud outbox. Capture drafts and timers have their own persisted keys. Any future migration must preserve origins, IDs, attachment associations, and pending jobs.
- `remote.ts` uses owner-scoped Supabase reads, paginates lists and invokes RPCs for multi-row operations. Treat table policies, signed URLs and cross-account isolation as staging hypotheses until exercised with two ordinary accounts and an anonymous client.
- `0001_init.sql` creates core tables, owner policies, `convert_idea` and private attachment Storage. `0002_v2_planning_routines.sql` adds schedule and archive fields, routines, projects and steps. `0003_grants.sql` adds authenticated privileges. `0004_program.sql` adds completion metadata, calendar events and schedule/completion RPCs. `0005_notes.sql` adds notes. `0006_study.sql` adds subjects and file links. `0007_focus.sql` adds sessions. `0008_sports.sql` adds sport types, sessions and logging RPC. `0009_sleep.sql` adds nights. `0010_progress.sql` adds workspace preferences. `0011_alarm_reconciliation.sql` adds native wake reconciliation. Check applied versions and old/new compatibility before any future staging cutover.
- `src/data/progress.ts` uses stored activity dates for focus, sport and sleep and computes fallback task completion dates in the report zone. Its current daily score uses tasks, routines, study, sports and sleep. The proposed weighting, habits/reflection input, and local-midnight interval splitting affect existing metrics and belong to future analytics work.

## Checks before reconstruction

| Check | Evidence and outcome |
| --- | --- |
| Lockfile install | **Pass.** `npm ci --offline --cache /home/xmarty/.npm --logs-max=0` in an isolated checkout of the feature tip. Node `22.23.1`, npm `10.9.8`. |
| Lint and build | **Pass in the working tree.** `npm run lint` and `npm run build` passed. The isolated GitHub tip passed lint and failed TypeScript at `src/test/interaction-handoff.test.tsx:140` because `getByRole` does not accept `exact`. The working tree already removes the unsupported option. |
| Working-tree tests | **Fail on initial default run.** 60 passed and 9 failed across 16 files. Failures included timeouts and capture assertions while waiting for dismissal. Preserve this baseline when running the same checks after the repair. |
| Local dev server | **Unverified.** `npm run dev -- --host 127.0.0.1 --port 4179 --strictPort` returned `listen EPERM` in the sandbox. |
| Browser baseline | **Unverified.** The browser access host was unavailable. Headless Chromium and Qt WebEngine exited before rendering with sandbox socket errors, and headless Firefox exited 139 before writing the PNG. No screenshot from those attempts is claimed. |
| Approved comparison | **Desktop reference inspected.** Figma design context returned the `69:409` frame and layer geometry. `67:275` and prototype interaction reads reached Figma’s Starter-plan call limit. The local export is Study desktop and the supplied Progress reference files specify behavior and tokens. |

## Prioritized gaps and scope

1. **Milestone 1.** `#/progress` renders Activity Breakdown and Daily Progress first and relegates a measure-filtered chart to the end. Desktop `69:409` places lime Study Focus at x=240, y=239 (638×442), with Week at a Glance beside it (420×442), a separate calendar link below, and the existing shell. The handoff requires the same reading order on phones. Preserve source filters and calculators, and keep the score and detailed controls secondary.
2. **Outstanding visual verification.** Reproduce the reference viewports with a fixed clock, UTC or the fixture’s report zone, light theme and synthetic data. Compare 412×870 with `67:275` once accessible. Check normal and reduced-motion playback, document remaining differences, and keep the visual gate open for missing evidence.
3. **Milestone 2.** Verify isolated account, anonymous and demo paths, reset and onboarding. Supplement existing owner-scoped behavior with staging evidence before claiming isolation.
4. **Later work.** Document and rehearse storage recovery, schema rollout and wrapper compatibility. Reconcile designed analytics periods and score semantics in their planned scope. Keep legacy views and the current local application runnable throughout.

The audit is documentation only. Roll back its commit by reverting it on the feature branch. Keep both local persistence stores for any future rollback of the application itself.

## Milestone 1 verification

The repaired route is `#/progress`. `Progress.tsx` composes Study Focus and the period summary before the secondary breakdown, score, and existing detailed trend. `StudyFocus.tsx` reads the existing aggregate of completed work minutes without counting breaks. Scheduled study blocks supply planned minutes. The task summary uses the distinct union of ordinary tasks scheduled in the range and ordinary tasks completed in the range as its denominator. This includes tasks completed after rescheduling and keeps the numerator consistent with the completion filter. The existing daily scoring, source filters, navigation and data stores are preserved. `src/data/progress.ts` adds Year through the selected date, compared with the preceding year for the same elapsed days up to its year end. Study Focus groups Month by week and Year by month. The shared shell, mark, and icons are reused.

| Case | Outcome and evidence |
| --- | --- |
| `progress.range` and WEB-13 | **Pass in Vitest.** The regression case in `src/test/progress.test.tsx` checks focus-first DOM order, work and break totals, planned minutes, the task denominator, Week → Month → Year → Week, Last week, preserved date and selector focus, and calendar navigation. The existing WEB-13 fixture still reconciles unique work, sports and recorded nights. |
| `progress.source` | **Pass in Vitest.** Existing tests verify scoped task, routine, study, sport and sleep histories, returning to the review, and missing sleep in chart values. The primary chart links to the contributing calendar date and opens a monthly calendar for yearly points. |
| Keyboard, responsive width and reduced-motion playback | **Partly verified.** The component test asserts the period selector keeps focus. The charts use native links. `progress.css` groups adjacent cards from 768 px and keeps them stacked in DOM order below that breakpoint, with CSS opting out of the 200 ms bar animation when reduced motion is set. Runtime focus indicators, narrow widths, zoom, and playback at either motion preference remain unverified because a browser could not launch. No trace was recorded. |
| Figma and before/after comparison | **Desktop target inspected, comparison unverified.** `69:409` showed the lime chart, three linked summary rows, and calendar action. The `67:275` phone render and prototype interaction reads hit the Figma call limit. Synthetic before/after previews use the same fixed clock, namespaced stores, records and bundled fonts. The localhost server was denied, the browser host was unavailable, and Playwright Chromium exited at sandbox socket initialization. No browser screenshots were produced. Compare both widths and playback with the approved frames once a browser is available. |
| Baseline reruns | The dirty working tree passed 69 tests on a single-worker run before the change and 70 after the initial implementation. The GitHub base passed 67 tests on the single-worker rerun with an extended timeout. The reviewed feature-branch snapshot passed the lockfile install, `npm run lint`, `npm run build`, and all 68 tests in 16 files with `npm test -- --maxWorkers=1`. The repair carries over the working tree’s one-line test typing fix so a fresh checkout can compile. |
| Wrapper and data gates | **Unverified.** Windows Electron, Android devices, staging sync and schema replay remain release checks. This repair has no storage or migration changes. |

Local evidence is in `/tmp/second-brain-v1-evidence/`. `reference-desktop-69-409.png` is the approved desktop image from Figma. `before.html#/progress` and `after.html#/progress` are runnable synthetic previews. Use 1360×880 and 412×870 and check 320 px. The existing Monday-start report was kept, so the fixture uses a Monday-through-Sunday week. The fixtures and reference image are outside the commit.

The feature branch is `feature/expressive-momentum`. Milestone 0 is `6758f72`. Local commits were prepared on a separate checkout so the working-tree changes stayed in place. Shell push could not resolve GitHub, and GitHub’s write tool required approval while this session’s approval policy is `never`. The last observed GitHub feature tip was `76cd516ccec8092870d66f5a6b0d4d46c5efe39c`. Reverting the repair commit restores the prior Progress screen without a storage rollback. Milestone 2 covers access, account isolation, controlled demo and onboarding.
