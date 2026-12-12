// On-device adapter. Metadata and legacy file blobs use separate IndexedDB databases.
// Zero setup — this is what runs until Supabase keys exist in .env.

import { idbDelete, idbGet, idbPut } from '../lib/idb'
import { uid } from '../lib/ids'
import type { Adapter } from './adapter'
import { applyOp } from './ops'
import { transactState } from './state-db'
import type { Snapshot, Tag } from './types'
import { emptySnapshot } from './types'

const KEY = 'sb.data.v1'

const objectUrls = new Map<string, string>()

async function blobUrl(id: string): Promise<string> {
  const cached = objectUrls.get(id)
  if (cached) return cached
  const blob = await idbGet(id)
  if (!blob) throw new Error('File is missing from this device')
  const url = URL.createObjectURL(blob)
  objectUrls.set(id, url)
  return url
}

function starterTags(): Tag[] {
  const now = new Date().toISOString()
  return [
    { id: uid(), name: 'Work', color: '#7C8CF8', created_at: now },
    { id: uid(), name: 'Personal', color: '#F5A524', created_at: now },
    { id: uid(), name: 'Health', color: '#22C55E', created_at: now },
    { id: uid(), name: 'Learning', color: '#3B82F6', created_at: now },
  ]
}

export function readLegacySnapshot(raw: string | null): Snapshot {
  if (raw === null) return { ...emptySnapshot(), tags: starterTags() }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error()
    const snapshot = { ...emptySnapshot(), ...parsed } as Snapshot
    for (const table of Object.keys(emptySnapshot()) as (keyof Snapshot)[]) {
      const rows = snapshot[table]
      if (!Array.isArray(rows) || rows.some((row) => !row || typeof row.id !== 'string')) throw new Error()
    }
    snapshot.ideas = snapshot.ideas.map((idea) => ({
      ...idea, scheduled_date: idea.scheduled_date ?? null, archived_at: idea.archived_at ?? null,
    }))
    snapshot.tasks = snapshot.tasks.map((task) => ({ ...task, routine_id: task.routine_id ?? null }))
    return snapshot
  } catch {
    throw new Error('The saved workspace could not be read. Your original data is still on this device.')
  }
}

export function localAdapter(): Adapter {
  const initial = () => readLegacySnapshot(localStorage.getItem(KEY))
  return {
    mode: 'local',
    load: () => transactState(initial),
    commit: (op) => transactState(initial, (current) => applyOp(current, op)),

    async putFile(att, blob) {
      await idbPut(att.id, blob)
      return { file_url: `idb:${att.id}` }
    },

    fileUrl(att) {
      return blobUrl(att.id)
    },

    async deleteFile(att) {
      await idbDelete(att.id)
      const url = objectUrls.get(att.id)
      if (url) {
        URL.revokeObjectURL(url)
        objectUrls.delete(att.id)
      }
    },
  }
}
