// Supabase adapter: Postgres tables + Storage bucket, all behind RLS.
// Activated automatically when VITE_SUPABASE_URL / _ANON_KEY are set.

import type { SupabaseClient } from '@supabase/supabase-js'
import { fileBlobKey, getStagedFile, idbDelete } from '../lib/idb'
import type { Adapter } from './adapter'
import type { Op, TableName } from './ops'
import type { Snapshot } from './types'

const TABLE: Record<TableName, string> = {
  tags: 'tags',
  tasks: 'tasks',
  ideas: 'ideas',
  notes: 'notes',
  subjects: 'study_subjects',
  focus: 'focus_sessions',
  sportTypes: 'sport_types',
  sports: 'sport_sessions',
  sleep: 'sleep_entries',
  preferences: 'workspace_preferences',
  routines: 'routines',
  projects: 'projects',
  steps: 'project_steps',
  logs: 'daily_logs',
  attachments: 'attachments',
  events: 'calendar_events',
}

const BUCKET = 'files'

// The owner is set explicitly on writes and checked by database policies.
const COLS: Record<TableName, string[]> = {
  tags: ['id', 'name', 'color', 'created_at'],
  tasks: ['id', 'title', 'notes', 'scheduled_date', 'done', 'done_at', 'tag_id', 'routine_id', 'routine_date', 'due_date', 'completion_date', 'study_subject_id', 'created_at'],
  sportTypes: ['id', 'name', 'icon_key', 'preset', 'archived_at', 'created_at'],
  preferences: ['id', 'report_zone', 'goals', 'days_off'],
  sleep: ['id', 'bedtime_at', 'wake_at', 'wake_date', 'wake_zone', 'source', 'alarm_session_id', 'created_at', 'updated_at'],
  sports: ['id', 'sport_type_id', 'sport_date', 'duration_minutes', 'notes', 'created_at'],
  focus: ['id', 'task_id', 'subject_id', 'mode', 'start_at', 'end_at', 'focused_seconds', 'activity_date', 'activity_zone', 'outcome'],
  subjects: ['id', 'name', 'tag_id', 'archived_at', 'created_at'],
  notes: ['id', 'title', 'body', 'note_date', 'tag_id', 'study_file_id', 'created_at', 'updated_at'],
  ideas: ['id', 'content', 'captured_date', 'scheduled_date', 'tag_id', 'converted_task_id', 'archived_at', 'created_at'],
  routines: ['id', 'title', 'tag_id', 'active', 'created_at'],
  projects: ['id', 'name', 'description', 'tag_id', 'target_date', 'status', 'idea_id', 'archived_at', 'created_at'],
  steps: ['id', 'project_id', 'title', 'done', 'position', 'created_at'],
  logs: ['id', 'date', 'mood', 'reflected_at', 'note', 'created_at'],
  events: ['id', 'title', 'start_at', 'end_at', 'event_zone', 'event_date', 'task_id', 'activity_kind', 'created_at'],
  attachments: ['id', 'parent_id', 'parent_type', 'file_url', 'file_name', 'file_type', 'size', 'subject_id', 'pinned_at', 'created_at'],
}

function pick(table: TableName, row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const c of COLS[table]) if (c in row) out[c] = row[c]
  return out
}

export function remoteAdapter(client: SupabaseClient, owner: string, auth = client.auth): Adapter {
  const signedUrls = new Map<string, { url: string; expires: number }>()

  async function requireUserId(): Promise<string> {
    const { data, error } = await auth.getSession()
    if (error || data.session?.user.id !== owner) throw error ?? new Error('This workspace is no longer signed in.')
    return owner
  }

  return {
    mode: 'cloud',

    async load() {
      const names = Object.keys(TABLE) as TableName[]
      await requireUserId()
      const results = await Promise.all(names.map(async (name) => {
        const rows: unknown[] = []
        const pageSize = 250
        for (;;) {
          const { data, error } = await client.from(TABLE[name]).select('*').eq('user_id', owner)
            .order('id', { ascending: true }).range(rows.length, rows.length + pageSize - 1)
          if (error && ['events', 'notes', 'subjects', 'focus', 'sportTypes', 'sports', 'sleep', 'preferences'].includes(name) && ['42P01', 'PGRST205'].includes(error.code)) break
          if (error) throw error
          if (!data?.length) break
          rows.push(...data)
        }
        return [name, rows]
      }))
      return Object.fromEntries(results) as unknown as Snapshot
    },

    async commit(op: Op) {
      await requireUserId()
      switch (op.kind) {
        case 'insert': {
          const { error } = await client.from(TABLE[op.table]).insert({ ...pick(op.table, op.row as unknown as Record<string, unknown>), user_id: owner })
          if (error) throw error
          return
        }
        case 'insertOnce': {
          const row = pick(op.table, op.row as unknown as Record<string, unknown>)
          const { error } = await client.from(TABLE[op.table]).upsert({ ...row, user_id: owner }, { onConflict: 'id', ignoreDuplicates: true })
          if (error) throw error
          return
        }
        case 'logSport': {
          const { error } = await client.rpc('log_sport', {
            p_id: op.row.id, p_type: op.row.sport_type_id, p_date: op.row.sport_date,
            p_created: op.row.created_at, p_preset: op.type?.preset ?? null,
          })
          if (error) throw error
          if (op.type?.preset) return this.load()
          return
        }
        case 'alarmWake': {
          const { error } = await client.rpc('record_alarm_wake', {
            p_session: op.sessionId, p_wake: op.wakeAt, p_zone: op.zone,
          })
          if (error) throw error
          return this.load()
        }
        case 'preferences': {
          const { error } = await client.from('workspace_preferences').upsert({ ...op.row, user_id: owner }, { onConflict: 'id' })
          if (error) throw error
          return
        }
        case 'routineOccurrence': {
          const { data, error } = await client.from('tasks')
            .upsert({ ...op.row, user_id: owner }, { onConflict: 'user_id,routine_id,routine_date', ignoreDuplicates: true }).select('id')
          if (error?.code === 'PGRST204') {
            const { routine_date: _routineDate, ...legacy } = op.row
            const result = await client.from('tasks').insert({ ...legacy, user_id: owner })
            if (result.error) throw result.error
            return
          }
          if (error) throw error
          if (!data?.length) return this.load()
          return
        }
        case 'completion': {
          const { error } = await client.rpc('set_task_completion', {
            p_id: op.id, p_done: op.done, p_at: op.at, p_date: op.date,
            p_expected: op.expectedAt ?? null, p_compare: op.expectedAt !== undefined,
          })
          if (error?.code === 'PGRST202') {
            const patch = { done: op.done, done_at: op.done ? op.at : null }
            const query = client.from('tasks').update(patch).eq('id', op.id).eq('user_id', owner)
            const result = await (op.expectedAt === undefined ? query :
              op.expectedAt === null ? query.is('done_at', null) : query.eq('done_at', op.expectedAt))
            if (result.error) throw result.error
            return
          }
          if (error) throw error
          return
        }
        case 'schedule': {
          const { error } = await client.rpc('schedule_task', { p_id: op.id, p_patch: op.patch, p_event: op.event })
          if (error) throw error
          return
        }
        case 'update': {
          const { error } = await client.from(TABLE[op.table]).update(pick(op.table, op.patch)).eq('id', op.id).eq('user_id', owner)
          if (error) throw error
          return
        }
        case 'remove': {
          const { error } = await client.from(TABLE[op.table]).delete().eq('id', op.id).eq('user_id', owner)
          if (error) throw error
          return
        }
        case 'convert': {
          // Single transaction server-side: create task + stamp the idea.
          const { error } = await client.rpc('convert_idea', {
            p_idea_id: op.idea.id,
            p_task_id: op.task.id,
            p_scheduled_date: op.task.scheduled_date,
          })
          if (error) throw error
          return
        }
        case 'deleteTag': {
          // FK is ON DELETE SET NULL — items survive, lose their color.
          const { error } = await client.from('tags').delete().eq('id', op.id).eq('user_id', owner)
          if (error) throw error
          return
        }
        case 'removeItem': {
          if (op.attachmentIds.length > 0) {
            const { error: attErr } = await client.from('attachments').delete().in('id', op.attachmentIds).eq('user_id', owner)
            if (attErr) throw attErr
          }
          const { error } = await client.from(TABLE[op.table]).delete().eq('id', op.id).eq('user_id', owner)
          if (error) throw error
          return
        }
        case 'removeProject': {
          const { error: stepErr } = await client.from('project_steps').delete().eq('project_id', op.id).eq('user_id', owner)
          if (stepErr) throw stepErr
          const { error } = await client.from('projects').delete().eq('id', op.id).eq('user_id', owner)
          if (error) throw error
          return
        }
      }
    },

    async putFile(att, blob) {
      const owner = await requireUserId()
      const safeName = att.file_name.replace(/[^\w.-]+/g, '_')
      const path = `${owner}/${att.id}/${safeName}`
      const { error } = await client.storage.from(BUCKET).upload(path, blob, {
        contentType: att.file_type,
        upsert: true,
      })
      if (error) throw error
      return { file_url: path }
    },

    async fileUrl(att) {
      await requireUserId()
      // Queued or still on-device: serve the local blob.
      if (!att.file_url || att.file_url.startsWith('idb:')) {
        const blob = await getStagedFile(owner, att.id)
        if (!blob) throw new Error('File not uploaded yet')
        return URL.createObjectURL(blob)
      }
      if (!att.file_url.startsWith(`${owner}/`)) throw new Error('This file is outside the signed-in workspace.')
      const cached = signedUrls.get(att.id)
      if (cached && cached.expires > Date.now()) return cached.url
      const { data, error } = await client.storage.from(BUCKET).createSignedUrl(att.file_url, 3600)
      if (error || !data) throw error ?? new Error('Could not sign file URL')
      signedUrls.set(att.id, { url: data.signedUrl, expires: Date.now() + 3300_000 })
      return data.signedUrl
    },

    async deleteFile(att) {
      await requireUserId()
      await idbDelete(fileBlobKey(owner, att.id)).catch(() => {})
      if (att.file_url.startsWith(`${owner}/`)) {
        const { error } = await client.storage.from(BUCKET).remove([att.file_url])
        if (error) throw error
      }
    },
  }
}
