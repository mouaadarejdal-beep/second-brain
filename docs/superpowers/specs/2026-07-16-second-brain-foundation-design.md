# Second Brain — Stage 1: Foundation (Design)

**Date:** 2026-07-16
**Status:** Implemented 2026-07-16 — at the user's request ("finish the application"), all four
stages were built together in one pass rather than staged. Two deviations from this spec, both
deliberate: (1) storage is **local-first with optional Supabase cloud sync** (the cloud adapter
activates when `.env` has keys — only the user can provision the Supabase project, so the app
had to work without it); (2) React Query was replaced by a ~40-line op-reducer + adapter
pattern (`src/data/ops.ts`) — same optimistic-write behavior, fewer moving parts, fully
unit-tested. Mood is captured via the night reflection card (4 one-tap options), streak =
consecutive reflected days, and attachments are item-level (task/idea) per the later-stages
addendum below.
**Stages (as originally planned):** 1 of 4 (Foundation). Stage 2 = Attachments.
Stage 3 = Calendar & Day Detail. Stage 4 = Stats/analytics.

## Context

`second-brain` is a cross-platform personal app (React 19 + Vite + TypeScript) running
from a single shared web build inside **Electron** (Windows) and a **Capacitor** Android
webview, plus the browser during dev. Today it is a bare scaffold: `App.tsx` renders only a
title. There is no router, no state/data layer, no persistence, no theming, no tests.

The user's north-star request is a **month-view calendar** whose day-detail surfaces tasks,
ideas, mood, completion %, and files. A calendar is a *view* over data that does not yet
exist. We therefore build in stages:

- **Stage 1 (this spec) — Foundation:** backend, auth, data layer, the responsive app shell
  (4-tab nav, theming, motion, shared tag component), and the daily surfaces (Home + Ideas
  Inbox + tags) that *produce* the data, including Home's motivational streak/ring/chain
  elements. Calendar and Stats appear as **placeholder** tabs; task/idea cards leave a **slot**
  for attachments.
- **Stage 2 — Attachments:** file attachments on tasks/ideas — Supabase Storage bucket + the
  `attachments` table, native pickers (Capacitor Camera/Filesystem on Android, Electron file
  dialog on Windows), thumbnails/chips on cards, upload progress, and an offline upload queue.
- **Stage 3 — Calendar:** interactive month grid with tag-dot activity indicators, Day Detail
  (which *aggregates* that day's item attachments), and future-date add-task.
- **Stage 4 — Stats:** analytics (mood/completion/streak trends, tag breakdowns).

## Goals (Stage 1)

Ship a usable, cloud-synced daily app where the user can:

1. Sign in (email + password); session persists; the app is gated behind auth.
2. Navigate via a **responsive nav** — bottom bar on mobile, **sidebar on desktop** — across
   **Home · Ideas · Calendar · Stats** (the last two are placeholders this stage).
3. Use the app in **light or dark** theme (follows system, with a manual toggle).
4. Manage **tags** (user-defined name + color), rendered **consistently everywhere** via one
   shared tag component (ideas, tasks — and Stage 2's calendar by construction).
5. Capture **ideas** instantly from anywhere via a global floating **+** button.
6. Work an **Ideas Inbox** and **convert** an idea into a scheduled task via a date picker.
7. Manage **tasks** on **Home**: quick-add, complete, and see future-dated tasks arrive
   automatically on their day.
8. See today's **completion %** (auto-derived) as a **completion ring**.
9. Log an evening **reflection** — an after-8pm card with **4 one-tap moods**
   (Rough / OK / Good / Great) saved to `daily_logs`.
10. Stay motivated with a **streak** (flame + count of consecutive reflection days), a
    **"don't break the chain" month grid** heat-colored by daily completion, and a small
    **confetti** celebration on 100% days.
11. Enjoy subtle **micro-animations** throughout — all suppressible via `prefers-reduced-motion`.
12. Have all of the above **persist to Supabase and sync across devices**.

## Non-goals (Stage 1)

Explicitly out of scope, to keep the stage honest:

- **File attachments** on tasks/ideas (Storage bucket, `attachments` table, native pickers,
  progress, offline queue) — **Stage 2** (its own stage). Stage 1 task/idea cards leave a
  **slot** for attachment thumbnails/chips, filled when Stage 2 lands.
- The **interactive** calendar (tag-dot month view + Day Detail) — **Stage 3**; nav shows a
  **Calendar placeholder**. The Home **chain grid is a read-only completion heatmap only**;
  both share a `MonthGrid` layout primitive built this stage.
- The **Stats/analytics** screen — brand-new subsystem, **Stage 4**; nav shows a **Stats
  placeholder**.
- Offline-first / local caching with conflict resolution.
- Task recurrence / repeating tasks.
- Live Realtime *push* sync — Stage 1 uses **refetch-on-focus** instead.
- In-app sign-up / multi-user / sharing — single account, seeded in the Supabase dashboard.

## Decisions (from brainstorming)

| Area | Decision |
|---|---|
| Backend | **Supabase** — Postgres + Auth + Storage + RLS + (later) Realtime |
| Users | Single user (personal). Every row scoped by `user_id = auth.uid()` |
| Sync | Cloud; Stage 1 freshness via React Query **refetch-on-focus** |
| Auth | **Email + password** (no redirect flow → works in Electron/Capacitor webviews) |
| Navigation | 4-tab **responsive** nav: **bottom bar on mobile → sidebar on desktop** (Home · Ideas · Calendar · Stats) |
| Theme | **Dark mode**: follows system + manual toggle; shared theme tokens (CSS variables) |
| Motion | **Micro-animations** as a small motion system; all gated by `prefers-reduced-motion` |
| Tags | User-defined name + color; **one (optional) tag per item**; one shared `Tag`/`TagDot` component, `color` = single source of truth |
| Mood | **4 one-tap** options (Rough/OK/Good/Great) via after-8pm reflection card → `daily_logs.mood` |
| Streak | Consecutive days with a **logged reflection** ("showed up"); flame + count on Home |
| Completion % | **Auto**: tasks done ÷ tasks scheduled that date. Never stored (derived on read). Shown as a ring |
| Capture | Global floating **+** always creates an **idea** (never guesses task vs idea) |
| Idea → Task | Explicit convert with a **date picker**; carries the tag over |
| Files | Attach to a day *or* a task/idea — **Stage 2** |

## Tech stack (added in Stage 1)

- `@supabase/supabase-js` — Postgres/Auth/Storage/Realtime client. Anon key ships in the
  client; this is safe because **Row-Level Security** enforces per-user access. Configured via
  `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in `.env` (gitignored; `.env.example` committed).
- `@tanstack/react-query` — data fetching/caching, optimistic writes, and cross-device
  freshness via `refetchOnWindowFocus`.
- `react-router-dom` with **`HashRouter`** — the build loads from `file://` in Electron and the
  Android webview, where path-based routing breaks. Hash routes (`#/home`, `#/ideas`,
  `#/calendar`, `#/stats`) work on all three targets. A hard constraint of the cross-platform setup.
- **Theming** via **CSS custom properties** (light/dark token sets) + a theme provider that
  follows `prefers-color-scheme` and supports a manual override — no UI-kit dependency.
- **Motion** via CSS transitions + minimal JS, centralized as motion tokens; every animation
  short-circuits under `prefers-reduced-motion`.
- A **small confetti** effect (a tiny self-contained canvas/DOM burst — no heavy dependency),
  gated on `prefers-reduced-motion`.
- `vitest` + `@testing-library/react` + `jsdom` — no test runner exists yet.

## Data model

Postgres. **RLS enabled on every table**, policy `user_id = auth.uid()` for select/insert/
update/delete. `user_id` defaults to `auth.uid()`.

```
tags       ( id uuid pk, user_id uuid, name text, color text, created_at timestamptz )
tasks      ( id uuid pk, user_id uuid, title text, notes text null,
             scheduled_date date, done boolean default false, done_at timestamptz null,
             tag_id uuid null → tags(id) on delete set null, created_at timestamptz )
ideas      ( id uuid pk, user_id uuid, content text,
             captured_date date default current_date,
             tag_id uuid null → tags(id) on delete set null,
             converted_task_id uuid null → tasks(id) on delete set null,
             created_at timestamptz )
daily_logs ( id uuid pk, user_id uuid, date date,
             mood text null check (mood in ('rough','ok','good','great')),
             reflected_at timestamptz null,
             note text null, created_at timestamptz,
             unique (user_id, date) )
```

Notes:

- **Completion % is not a column** — derived on read as `count(done) / count(*)` over the
  tasks whose `scheduled_date` equals that date. Cannot drift. Rendered as the completion ring
  and as the color of each chain-grid cell. A day with **no scheduled tasks** is treated as
  "no data" (empty ring / neutral grid cell), **not** 100% — so **confetti only fires when
  there was at least one task and all are done**.
- `daily_logs` stores only what isn't derivable: the evening **mood reflection** (+ optional
  day note). One row per date (`unique(user_id, date)`), upserted. `reflected_at` timestamps
  when the reflection was logged.
- **Streak** is derived from `daily_logs`: the run of consecutive dates — ending **today** if
  today is logged, otherwise ending **yesterday** (today still in progress is a grace day, not a
  break) — that each have a reflection. Pure function, unit-tested.
- `tag_id` nullable everywhere; deleting a tag **sets items' `tag_id` to null** (items survive,
  lose their color).
- An idea is **in the inbox** while `converted_task_id IS NULL`; converting stamps the link and
  removes it from the active inbox while preserving provenance.
- `attachments` table + Storage bucket are **added in Stage 2** (migrations are additive).

## Screens & global UI

- **Sign-in gate** — no session → sign-in screen; session → app. Session persisted; auth
  expiry bounces back to sign-in.
- **App shell** — `HashRouter` + a **responsive nav**: a **bottom tab bar** on narrow
  viewports and a **sidebar** on wide (desktop) viewports, with the four destinations
  **Home · Ideas · Calendar · Stats**. Includes the **theme toggle** (system / light / dark)
  and hosts the global capture FAB.
- **Global floating "+" (FAB)** — fixed on every screen. Opens a lightweight capture sheet:
  text + optional tag → saves an idea dated today into the Inbox. One tap to capture from
  anywhere.
- **Home** — the daily driver, top to bottom:
  - **Streak** header — flame icon + number of consecutive reflection days.
  - **Completion ring** — circular progress of today's completion %.
  - **Task list** — today's tasks (check to complete; quick-add a task). Future-dated tasks
    appear here automatically when their `scheduled_date` arrives.
  - **Chain grid** — read-only month heatmap; each day cell tinted by that day's completion %
    ("don't break the chain"). Built on the shared `MonthGrid` primitive.
  - **Night reflection card** — appears **after 8pm local time** when today isn't yet logged:
    "How was today?" with **4 one-tap moods** (Rough / OK / Good / Great) → upserts `daily_logs`.
  - **Confetti** — a small burst when today's completion reaches **100%**. **Suppressed under
    `prefers-reduced-motion`** (a static ✓ celebration state shown instead).
- **Ideas** (Inbox) — un-converted ideas, newest first; each row shows **text · date · tag**
  (via the shared tag component). Per idea:
  - **→ Task** — date picker (defaults today) → creates a task (`title` = idea text, `tag_id`
    carried over, `scheduled_date` = picked date) and stamps the idea's `converted_task_id`;
    idea leaves the inbox. A future date means the task appears on **Home** on that day.
  - inline **edit** and **delete**.
- **Calendar** — **placeholder** ("Coming soon") this stage; built in Stage 2.
- **Stats** — **placeholder** ("Coming soon") this stage; built in Stage 3.
- **Tag manager** — create / rename / recolor / delete tags. Colors flow into the shared tag
  component used everywhere.

## Shared UI primitives (built this stage, reused later)

- **`Tag` / `TagDot`** — the single way a tag is rendered anywhere. Reads the tag's `color`;
  guarantees ideas, tasks, and (Stage 2) calendar dots stay visually consistent by construction.
- **`MonthGrid`** — month-grid layout primitive. Home's completion heatmap uses it now; Stage 2's
  interactive calendar reuses it.
- **Theme tokens** — CSS custom properties for light/dark; all surfaces read from them (including
  the chain grid's completion ramp and tag colors' contrast).

## Data layer

- One typed module per entity (`tags`, `tasks`, `ideas`, `daily_logs`) wrapping the Supabase
  client, exposed through React Query hooks (`useTasks`, `useIdeas`, `useTags`,
  `useDailyLog`, `useReflect`, `useStreak`, …).
- Writes are **optimistic**: UI updates immediately; on error the cache change rolls back and a
  toast surfaces.
- **Completion %** is a pure function `completion(tasks): number` over a day's tasks — directly
  unit-testable.
- **Streak** is a pure function `streak(reflectedDates, today): number` over the set of dates
  with a reflection (incl. the today-in-progress grace rule) — directly unit-testable.
- **Reflection** is an upsert on `daily_logs` (one row per date) setting `mood` + `reflected_at`.
- **Idea → Task conversion** is a single operation that creates the task and stamps
  `converted_task_id` atomically via a Postgres **RPC (transaction)** so it cannot half-apply.

## Error handling

- Every query renders explicit **loading / empty / error** states. Empty states matter — a
  fresh account is entirely empty (no tasks, ideas, tags, or reflections; streak 0).
- A failed write rolls back the optimistic update and shows a toast.
- Expired/invalid auth returns the user to the sign-in gate.

## Accessibility & motion

- **`prefers-reduced-motion`** is honored everywhere: confetti, ring-fill, and all
  micro-animations degrade to instant/static states. No essential information is conveyed by
  motion alone.
- **Dark mode** meets contrast in both themes; theme tokens are chosen for legible contrast,
  and the completion ramp / tag colors remain distinguishable in both.
- The **responsive nav** is keyboard navigable with clear focus states; the current tab is
  marked for assistive tech (not by color alone).
- Streak, completion, and mood are reachable and labeled; **color is never the only signal** —
  the chain grid pairs each cell's tint with an accessible value, and mood/tag carry text labels.

## Testing

- **Vitest + Testing Library + jsdom** (added this stage).
- **Unit:** completion-% function; **streak function** (including the today-not-yet-logged
  grace rule); conversion payload builder; **after-8pm gating** logic; date helpers.
- **Component:** capture-FAB flow, inbox → task conversion, task completion toggle, evening
  reflection (4 moods) save, **confetti suppressed under reduced-motion**, and **theme toggle /
  responsive nav** behavior — with the Supabase client **mocked** (no live network in Stage 1).

## Project structure (proposed)

```
src/
  lib/supabase.ts          # client init from env
  auth/                    # session context + sign-in gate
  theme/                   # theme tokens (CSS variables), provider + toggle, motion tokens
  data/                    # typed entity modules + React Query hooks
    tags.ts  tasks.ts  ideas.ts  daily_logs.ts
  components/
    Tag.tsx                # shared tag / tag-dot (color = single source of truth)
    MonthGrid.tsx          # shared month-grid layout primitive (Home heatmap now, Stage 2 calendar later)
  features/
    home/                  # Home: streak, completion ring, tasks, chain grid, reflection, confetti
    ideas/                 # Ideas inbox + conversion  (nav label: "Ideas")
    tags/                  # Tag manager sheet
    capture/               # global FAB + capture sheet
    calendar/              # Stage 2 — placeholder screen this stage
    stats/                 # Stage 3 — placeholder screen this stage
  app/                     # shell, router, responsive nav (bottom bar ↔ sidebar)
  test/                    # setup + shared test utils
supabase/
  migrations/              # SQL: tables, RLS policies, conversion RPC
.env.example               # project root (Vite reads root .env); real .env gitignored
```

## Open follow-ups (not blocking Stage 1)

- Realtime push sync (upgrade from refetch-on-focus) — trivial add later.
- Offline-first caching for mobile (note: the Attachments stage introduces an offline *upload*
  queue, a first step toward this).
- Whether the streak should show a grace/"freeze" token for a single missed day.

## Later stages — captured requirements (specced separately)

**Stage 2 — Attachments** (its own spec/plan/build/review):
- `attachments` table: `id, user_id, parent_id, parent_type ('task'|'idea'), file_url,
  file_name, file_type, size, created_at`. RLS by `user_id`. A task or idea can have **many**
  attachments (images, PDFs, any type). Day-level direct attachment is **not** supported; the
  Stage 3 day-detail aggregates attachments from that day's items.
- **Supabase Storage** private bucket, path-prefixed per user; store the object path in
  `file_url` and resolve to signed URLs on read.
- **Platform pickers** behind one shared interface: Android (Capacitor) **Camera** (snap photo)
  + **Filesystem / file picker** (pick file/PDF); Windows (Electron) **native file dialog** via
  main-process IPC; browser `<input type="file">` for dev.
- **Upload progress** (resumable/tus or an XHR wrapper) and an **offline upload queue** that
  persists pending uploads and retries on reconnect.
- **Display**: image **thumbnails** and PDF/other **file chips** on task/idea cards, tappable to
  open. Rendered by extending the shared card component (the Stage 1 attachment "slot").

**Stage 3 — Calendar & Day Detail:** interactive month grid (reusing `MonthGrid`) with tag-dot
indicators, Day Detail aggregating that day's tasks/ideas/mood/completion/attachments, and
future-date add-task.

**Stage 4 — Stats:** analytics — mood/completion/streak trends, tag breakdowns.
