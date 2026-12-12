// Supabase adapter: Postgres tables + Storage bucket, all behind RLS.
// Activated automatically when VITE_SUPABASE_URL / _ANON_KEY are set.

import type { SupabaseClient } from '@supabase/supabase-js'
import { idbDelete, idbGet } from '../lib/idb'
import type { Adapter } from './adapter'
import type { Op, TableName } from './ops'
import type { Snapshot } from './types'

const TABLE: Record<TableName, string> = {
  tags: 'tags',
  tasks: 'tasks',
  ideas: 'ideas',
  routines: 'routines',
  projects: 'projects',
  steps: 'project_steps',
  logs: 'daily_logs',
  attachments: 'attachments',
}

const BUCKET = 'files'

// user_id is never sent: the DB defaults it to auth.uid().
const COLS: Record<TableName, string[]> = {
  tags: ['id', 'name', 'color', 'created_at'],
  tasks: ['id', 'title', 'notes', 'scheduled_date', 'done', 'done_at', 'tag_id', 'routine_id', 'created_at'],
  ideas: ['id', 'content', 'captured_date', 'scheduled_date', 'tag_id', 'converted_task_id', 'archived_at', 'created_at'],
  routines: ['id', 'title', 'tag_id', 'active', 'created_at'],
  projects: ['id', 'name', 'description', 'tag_id', 'target_date', 'status', 'idea_id', 'archived_at', 'created_at'],
  steps: ['id', 'project_id', 'title', 'done', 'position', 'created_at'],
  logs: ['id', 'date', 'mood', 'reflected_at', 'note', 'created_at'],
  attachments: ['id', 'parent_id', 'parent_type', 'file_url', 'file_name', 'file_type', 'size', 'created_at'],
}

function pick(table: TableName, row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const c of COLS[table]) if (c in row) out[c] = row[c]
  return out
}

export function remoteAdapter(client: SupabaseClient, owner: string): Adapter {
  const signedUrls = new Map<string, { url: string; expires: number }>()

  async function requireUserId(): Promise<string> {
    const { data, error } = await client.auth.getSession()
    if (error || data.session?.user.id !== owner) throw error ?? new Error('This workspace is no longer signed in.')
    return owner
  }

  return {
    mode: 'cloud',

    async load() {
      const names: TableName[] = ['tags', 'tasks', 'ideas', 'routines', 'projects', 'steps', 'logs', 'attachments']
      await requireUserId()
      const results = await Promise.all(names.map(async (name) => {
        const rows: unknown[] = []
        const pageSize = 250
        for (;;) {
          const { data, error } = await client.from(TABLE[name]).select('*').eq('user_id', owner)
            .order('id', { ascending: true }).range(rows.length, rows.length + pageSize - 1)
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
      await idbDelete(att.id).catch(() => {}) // uploaded — drop the queued copy
      return { file_url: path }
    },

    async fileUrl(att) {
      await requireUserId()
      // Queued or still on-device: serve the local blob.
      if (!att.file_url || att.file_url.startsWith('idb:')) {
        const blob = await idbGet(att.id)
        if (!blob) throw new Error('File not uploaded yet')
        return URL.createObjectURL(blob)
      }
      const cached = signedUrls.get(att.id)
      if (cached && cached.expires > Date.now()) return cached.url
      const { data, error } = await client.storage.from(BUCKET).createSignedUrl(att.file_url, 3600)
      if (error || !data) throw error ?? new Error('Could not sign file URL')
      signedUrls.set(att.id, { url: data.signedUrl, expires: Date.now() + 3300_000 })
      return data.signedUrl
    },

    async deleteFile(att) {
      await idbDelete(att.id).catch(() => {})
      if (att.file_url && !att.file_url.startsWith('idb:')) {
        await client.storage.from(BUCKET).remove([att.file_url]).catch(() => {})
      }
    },
  }
}
