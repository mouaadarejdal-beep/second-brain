// On-device adapter: snapshot JSON in localStorage, blobs in IndexedDB.
// Zero setup — this is what runs until Supabase keys exist in .env.

import { idbDelete, idbGet, idbPut } from '../lib/idb'
import { uid } from '../lib/ids'
import type { Adapter } from './adapter'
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

export function localAdapter(): Adapter {
  return {
    mode: 'local',

    async load() {
      const raw = localStorage.getItem(KEY)
      if (!raw) {
        const seeded = { ...emptySnapshot(), tags: starterTags() }
        localStorage.setItem(KEY, JSON.stringify(seeded))
        return seeded
      }
      try {
        return { ...emptySnapshot(), ...(JSON.parse(raw) as Partial<Snapshot>) }
      } catch {
        return emptySnapshot()
      }
    },

    async commit(_op, next) {
      localStorage.setItem(KEY, JSON.stringify(next))
    },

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
