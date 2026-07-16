// Mutations are expressed as ops: one pure reducer applies them to the local
// snapshot (optimistic UI) and each adapter translates them to its own
// persistence. Both sides consume the same op, so they cannot drift.

import type { Attachment, DailyLog, Idea, Project, ProjectStep, Routine, Snapshot, Tag, Task } from './types'

export type TableName = 'tags' | 'tasks' | 'ideas' | 'routines' | 'projects' | 'steps' | 'logs' | 'attachments'
export type AnyRow = Tag | Task | Idea | Routine | Project | ProjectStep | DailyLog | Attachment

export type Op =
  | { kind: 'insert'; table: TableName; row: AnyRow }
  | { kind: 'update'; table: TableName; id: string; patch: Record<string, unknown> }
  | { kind: 'remove'; table: TableName; id: string }
  /** Create the task copy and stamp the idea's converted_task_id (idea stays). */
  | { kind: 'convert'; idea: Idea; task: Task }
  /** Delete a tag; items keep living with tag_id nulled (mirrors DB set-null). */
  | { kind: 'deleteTag'; id: string }
  /** Delete a task/idea together with its attachment rows. */
  | { kind: 'removeItem'; table: 'tasks' | 'ideas'; id: string; attachmentIds: string[] }
  /** Delete a project and all of its steps. */
  | { kind: 'removeProject'; id: string }

function listOf(s: Snapshot, table: TableName): AnyRow[] {
  return s[table] as AnyRow[]
}

function withList(s: Snapshot, table: TableName, rows: AnyRow[]): Snapshot {
  return { ...s, [table]: rows }
}

export function applyOp(s: Snapshot, op: Op): Snapshot {
  switch (op.kind) {
    case 'insert':
      return withList(s, op.table, [...listOf(s, op.table), op.row])
    case 'update':
      return withList(
        s,
        op.table,
        listOf(s, op.table).map((r) => (r.id === op.id ? ({ ...r, ...op.patch } as AnyRow) : r)),
      )
    case 'remove':
      return withList(
        s,
        op.table,
        listOf(s, op.table).filter((r) => r.id !== op.id),
      )
    case 'convert':
      return {
        ...s,
        tasks: [...s.tasks, op.task],
        ideas: s.ideas.map((i) => (i.id === op.idea.id ? { ...i, converted_task_id: op.task.id } : i)),
      }
    case 'deleteTag':
      return {
        ...s,
        tags: s.tags.filter((t) => t.id !== op.id),
        tasks: s.tasks.map((t) => (t.tag_id === op.id ? { ...t, tag_id: null } : t)),
        ideas: s.ideas.map((i) => (i.tag_id === op.id ? { ...i, tag_id: null } : i)),
        routines: s.routines.map((r) => (r.tag_id === op.id ? { ...r, tag_id: null } : r)),
        projects: s.projects.map((p) => (p.tag_id === op.id ? { ...p, tag_id: null } : p)),
      }
    case 'removeItem':
      return {
        ...s,
        [op.table]: (s[op.table] as AnyRow[]).filter((r) => r.id !== op.id),
        attachments: s.attachments.filter((a) => !op.attachmentIds.includes(a.id)),
      } as Snapshot
    case 'removeProject':
      return {
        ...s,
        projects: s.projects.filter((p) => p.id !== op.id),
        steps: s.steps.filter((st) => st.project_id !== op.id),
      }
  }
}
