# Second Brain — v2: Planning, Routines, Archives (Design)

**Date:** 2026-07-17
**Status:** Implemented same day, per user request (direct build, no staged plan).
**Builds on:** `2026-07-16-second-brain-foundation-design.md` (v1, commit c9c006e).

## User requests → decisions

1. **Remove the Calendar page; move its features into Home's calendar.**
   The Home chain heatmap and the Calendar page merged into one `HomeCalendar`:
   month navigation, completion heat tint, day markers, reflection corner-dot,
   tap-through to Day Detail (including planning tasks onto future days). The
   `/calendar` route and nav tab are gone; old links fall through to Home.

2. **Replace the Calendar tab with a Planning page ("Plan", route `/plan`).**
   Projects with tools: name / tag / target date / notes, a **steps checklist**
   with progress bar, **schedule a step onto the calendar** as a task (carries
   the project's tag), mark done, archive. Ideas can be promoted with
   **→ Project** from the inbox (keeps the idea, links `project.idea_id`).

3. **Scheduling an idea keeps it in place; a copy shows on the calendar.**
   Two distinct actions on an idea, both non-destructive:
   - **Schedule** sets `ideas.scheduled_date` — the idea stays in the inbox and
     appears on the calendar that day *as an idea*.
   - **→ Task** creates a task copy for the picked date and stamps
     `converted_task_id`; the idea itself now **stays in the inbox** (v2 change —
     v1 hid it) with a "→ task" badge.

4. **Tasks and ideas look different on the calendar.**
   Day cells render two marker rows: **filled dots = tasks**, **hollow rings =
   ideas**, each colored by tag (muted marker when untagged). Day Detail labels
   each idea "planned" or "captured". Legend under the grid.

5. **Archives.** Ideas: `archived_at` + an **Inbox | Archive** tab pair —
   archive (replaces delete as the primary action), restore, or delete forever
   (from the archive only). Projects: **Active | History** — done or archived
   projects are kept forever, restorable/reopenable.

6. **Two morning task groups, both editable.**
   - **Routines** — a template list (`routines` table: title, tag, active) that
     **materializes into a real task every day** (`tasks.routine_id` marks
     provenance). Instances are ordinary editable/checkable tasks; the template
     is managed inline on Home (add / rename / pause / delete — deleting keeps
     today's copy as a normal task). Materialization runs on load, tab focus,
     and a 60s timer (catches midnight); `routinesDue()` is pure and tested.
   - **Today's focus** — day-specific tasks filled each morning via quick-add
     (or planned ahead from the calendar / a project step).
   Completion %, chain heat, and stats count both groups (they are all tasks).

## Schema (migration 0002)

```
ideas    + scheduled_date date, archived_at timestamptz
tasks    + routine_id uuid
routines ( id, user_id, title, tag_id → set null, active, created_at )
projects ( id, user_id, name, description, tag_id → set null, target_date,
           status 'active'|'done', idea_id → set null, archived_at, created_at )
project_steps ( id, user_id, project_id → cascade, title, done, position, created_at )
```
RLS `user_id = auth.uid()` on all new tables. Local snapshots from v1 are
normalized on load (new fields defaulted).

## Known limits (accepted)

- Cloud mode on two devices at the same dawn could double-materialize a
  routine's daily instance (rare; harmless duplicate task, deletable).
- Editing a routine's title changes future instances only — today's copy is
  already a task the user may have edited.
