import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useToast } from '../components/toast-context'
import { uid } from '../lib/ids'
import { idbGet, idbPut } from '../lib/idb'
import { todayKey } from '../lib/dates'
import { supabase } from '../lib/supabase'
import type { Adapter } from './adapter'
import { DataContext } from './data-context'
import type { DataApi } from './data-context'
import { localAdapter } from './local'
import { attachmentsFor, ideaToTask, logFor } from './logic'
import type { Op } from './ops'
import { applyOp } from './ops'
import { remoteAdapter } from './remote'
import type { Attachment, Snapshot } from './types'
import { emptySnapshot } from './types'

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message)
  return 'something went wrong'
}

export function DataProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const adapterRef = useRef<Adapter | null>(null)
  if (adapterRef.current === null) {
    adapterRef.current = supabase ? remoteAdapter(supabase) : localAdapter()
  }
  const adapter = adapterRef.current

  const [snap, setSnap] = useState<Snapshot>(emptySnapshot)
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const snapRef = useRef(snap)

  const setSnapshot = useCallback((next: Snapshot) => {
    snapRef.current = next
    setSnap(next)
  }, [])

  const reload = useCallback(() => {
    adapter
      .load()
      .then((s) => {
        setSnapshot(s)
        setLoadError(null)
        setReady(true)
      })
      .catch((e) => {
        setLoadError(errMsg(e))
        setReady(true)
      })
  }, [adapter, setSnapshot])

  useEffect(reload, [reload])

  // Optimistic write: apply locally, persist, and on failure resync from the
  // source of truth (simpler and safer than patch-level rollback).
  const commitOp = useCallback(
    (op: Op) => {
      const next = applyOp(snapRef.current, op)
      setSnapshot(next)
      adapter.commit(op, next).catch((e) => {
        toast(`Couldn't save — ${errMsg(e)}`)
        reload()
      })
    },
    [adapter, reload, setSnapshot, toast],
  )

  // Cloud freshness: refetch when the window regains focus (device hopping),
  // and retry queued attachment uploads when the network returns.
  const retryQueuedUploads = useCallback(() => {
    if (adapter.mode !== 'cloud') return
    for (const att of snapRef.current.attachments.filter((a) => a.file_url === '')) {
      idbGet(att.id)
        .then((blob) => (blob ? adapter.putFile(att, blob) : null))
        .then((patch) => {
          if (patch) commitOp({ kind: 'update', table: 'attachments', id: att.id, patch })
        })
        .catch(() => {}) // still offline — next retry will pick it up
    }
  }, [adapter, commitOp])

  useEffect(() => {
    if (adapter.mode !== 'cloud') return
    let last = Date.now()
    const onFocus = () => {
      if (document.visibilityState === 'hidden') return
      if (Date.now() - last < 15_000) return
      last = Date.now()
      reload()
      retryQueuedUploads()
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener('online', retryQueuedUploads)
    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
      window.removeEventListener('online', retryQueuedUploads)
    }
  }, [adapter, reload, retryQueuedUploads])

  useEffect(() => {
    if (ready) retryQueuedUploads()
  }, [ready, retryQueuedUploads])

  const api = useMemo<DataApi>(() => {
    const nowIso = () => new Date().toISOString()

    return {
      snap,
      ready,
      loadError,
      mode: adapter.mode,
      reload,

      addTask({ title, scheduled_date, tag_id = null }) {
        const clean = title.trim()
        if (!clean) return
        commitOp({
          kind: 'insert',
          table: 'tasks',
          row: {
            id: uid(),
            title: clean,
            notes: null,
            scheduled_date,
            done: false,
            done_at: null,
            tag_id,
            created_at: nowIso(),
          },
        })
      },

      updateTask(id, patch) {
        commitOp({ kind: 'update', table: 'tasks', id, patch })
      },

      toggleTask(task) {
        commitOp({
          kind: 'update',
          table: 'tasks',
          id: task.id,
          patch: task.done ? { done: false, done_at: null } : { done: true, done_at: nowIso() },
        })
      },

      removeTask(task) {
        const atts = attachmentsFor(snapRef.current.attachments, 'task', task.id)
        commitOp({ kind: 'removeItem', table: 'tasks', id: task.id, attachmentIds: atts.map((a) => a.id) })
        for (const a of atts) adapter.deleteFile(a).catch(() => {})
      },

      addIdea({ content, tag_id = null }) {
        const clean = content.trim()
        if (!clean) return
        commitOp({
          kind: 'insert',
          table: 'ideas',
          row: {
            id: uid(),
            content: clean,
            captured_date: todayKey(),
            tag_id,
            converted_task_id: null,
            created_at: nowIso(),
          },
        })
      },

      updateIdea(id, patch) {
        commitOp({ kind: 'update', table: 'ideas', id, patch })
      },

      removeIdea(idea) {
        const atts = attachmentsFor(snapRef.current.attachments, 'idea', idea.id)
        commitOp({ kind: 'removeItem', table: 'ideas', id: idea.id, attachmentIds: atts.map((a) => a.id) })
        for (const a of atts) adapter.deleteFile(a).catch(() => {})
      },

      convertIdea(idea, scheduledDate) {
        commitOp({ kind: 'convert', idea, task: ideaToTask(idea, scheduledDate, nowIso(), uid()) })
      },

      saveMood(date, mood) {
        const existing = logFor(snapRef.current.logs, date)
        if (existing) {
          commitOp({ kind: 'update', table: 'logs', id: existing.id, patch: { mood, reflected_at: nowIso() } })
        } else {
          commitOp({
            kind: 'insert',
            table: 'logs',
            row: { id: uid(), date, mood, reflected_at: nowIso(), note: null, created_at: nowIso() },
          })
        }
      },

      addTag(name, color) {
        const clean = name.trim()
        if (!clean) return
        commitOp({ kind: 'insert', table: 'tags', row: { id: uid(), name: clean, color, created_at: nowIso() } })
      },

      updateTag(id, patch) {
        commitOp({ kind: 'update', table: 'tags', id, patch })
      },

      removeTag(id) {
        commitOp({ kind: 'deleteTag', id })
      },

      async attach(parentType, parentId, files) {
        for (const file of files) {
          const att: Attachment = {
            id: uid(),
            parent_id: parentId,
            parent_type: parentType,
            file_url: '',
            file_name: file.name || `photo-${Date.now()}.jpg`,
            file_type: file.type || 'application/octet-stream',
            size: file.size,
            created_at: nowIso(),
          }
          try {
            await idbPut(att.id, file)
          } catch (e) {
            toast(errMsg(e))
            continue
          }
          commitOp({ kind: 'insert', table: 'attachments', row: att })
          adapter
            .putFile(att, file)
            .then((patch) => {
              if (patch) commitOp({ kind: 'update', table: 'attachments', id: att.id, patch })
            })
            .catch(() => toast('Upload queued — retrying when you’re back online'))
        }
      },

      removeAttachment(att) {
        commitOp({ kind: 'remove', table: 'attachments', id: att.id })
        adapter.deleteFile(att).catch(() => {})
      },

      async openAttachment(att) {
        try {
          const url = await adapter.fileUrl(att)
          const a = document.createElement('a')
          a.href = url
          a.target = '_blank'
          a.rel = 'noreferrer'
          document.body.appendChild(a)
          a.click()
          a.remove()
        } catch (e) {
          toast(`Couldn't open file — ${errMsg(e)}`)
        }
      },

      attachmentUrl(att) {
        return adapter.fileUrl(att)
      },

      signOut() {
        supabase?.auth.signOut()
      },
    }
  }, [adapter, commitOp, loadError, ready, reload, snap, toast])

  return <DataContext.Provider value={api}>{children}</DataContext.Provider>
}
