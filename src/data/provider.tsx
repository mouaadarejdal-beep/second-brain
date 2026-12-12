import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useToast } from '../components/toast-context'
import { uid } from '../lib/ids'
import { idbGet, listFileJobs, saveFileJob, type FileJob } from '../lib/idb'
import { runFileJob } from './file-jobs'
import { todayKey } from '../lib/dates'
import { supabase } from '../lib/supabase'
import type { Adapter } from './adapter'
import { DataContext } from './data-context'
import type { DataApi } from './data-context'
import { localAdapter } from './local'
import { attachmentsFor, ideaToTask, logFor, routinesDue } from './logic'
import type { Op } from './ops'
import { applyOp } from './ops'
import { remoteAdapter } from './remote'
import type { Attachment, Routine, Snapshot, Task } from './types'
import { emptySnapshot } from './types'

function replay(snapshot: Snapshot, operations: Op[]) {
  return operations.reduce((current, op) => {
    try { return applyOp(current, op) } catch { return current }
  }, snapshot)
}

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message)
  return 'something went wrong'
}

export function DataProvider({ children, owner = 'local' }: { children: ReactNode; owner?: string }) {
  const toast = useToast()
  const adapterRef = useRef<Adapter | null>(null)
  if (adapterRef.current === null) {
    adapterRef.current = supabase ? remoteAdapter(supabase, owner) : localAdapter()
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

  const confirmed = useRef(snap)
  const pending = useRef<Op[]>([])
  const writes = useRef(Promise.resolve())
  const generation = useRef(0)
  const active = useRef(true)
  const [hasSnapshot, setHasSnapshot] = useState(false)

  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])

  const reload = useCallback(() => {
    const request = ++generation.current
    void writes.current.then(async () => {
      if (!active.current || request !== generation.current) return
      try {
        const loaded = await adapter.load()
        if (!active.current || request !== generation.current) return
        confirmed.current = loaded
        setSnapshot(replay(loaded, pending.current))
        setHasSnapshot(true)
        setLoadError(null)
        setReady(true)
      } catch (e) {
        if (!active.current || request !== generation.current) return
        setLoadError(errMsg(e))
        setReady(true)
      }
    })
  }, [adapter, setSnapshot])

  useEffect(reload, [reload])

  const execute = useCallback((op: Op): Promise<void> => {
    let optimistic: Snapshot
    try {
      optimistic = applyOp(snapRef.current, op)
    } catch (error) {
      return Promise.reject(error)
    }
    generation.current++
    pending.current.push(op)
    setSnapshot(optimistic)
    const persist = writes.current.then(async () => {
      if (!active.current) throw new Error('This workspace is closed.')
      const canonical = await adapter.commit(op)
      confirmed.current = canonical ?? applyOp(confirmed.current, op)
    })
    const settle = () => {
      pending.current = pending.current.filter((entry) => entry !== op)
      if (active.current) setSnapshot(replay(confirmed.current, pending.current))
    }
    writes.current = persist.then(settle, settle)
    return persist.then(() => undefined)
  }, [adapter, setSnapshot])

  const commitOp = useCallback((op: Op) => {
    void execute(op).catch((e) => {
      if (active.current) toast(`Couldn't save — ${errMsg(e)}`)
    })
  }, [execute, toast])

  const [fileJobs, setFileJobs] = useState<FileJob[]>([])
  const [fileError, setFileError] = useState<string | null>(null)
  const activeJobs = useRef(new Map<string, Promise<void>>())

  const processFile = useCallback((job: FileJob) => {
    const id = job.attachment.id
    const running = activeJobs.current.get(id)
    if (running) return running
    const request = runFileJob(job, adapter, execute)
      .then(() => {
        if (active.current) setFileJobs((jobs) => jobs.filter((item) => item.attachment.id !== id))
      })
      .catch((error) => {
        if (active.current) setFileError(errMsg(error))
        throw error
      })
      .finally(() => activeJobs.current.delete(id))
    activeJobs.current.set(id, request)
    return request
  }, [adapter, execute])

  const retryFiles = useCallback(async () => {
    if (!active.current || typeof indexedDB === 'undefined') return
    try {
      const jobs = await listFileJobs(owner)
      if (!active.current) return
      setFileJobs(jobs)
      setFileError(null)
      await Promise.allSettled(jobs.map(processFile))
      if (adapter.mode !== 'cloud') return
      // Older clients stored queued bytes with only the attachment row as a pointer.
      const known = new Set(jobs.map(({ attachment }) => attachment.id))
      for (const att of snapRef.current.attachments) {
        if (att.file_url || known.has(att.id) || !(await idbGet(att.id))) continue
        const job: FileJob = { owner, attachment: att, kind: 'upload' }
        await saveFileJob(job)
        await processFile(job).catch(() => {})
      }
    } catch (error) {
      if (active.current) setFileError(errMsg(error))
    }
  }, [adapter, owner, processFile])

  useEffect(() => {
    if (!hasSnapshot) return
    void retryFiles()
    const refresh = () => {
      if (document.visibilityState === 'hidden') return
      reload()
      void retryFiles()
    }
    const online = () => { void retryFiles() }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', online)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', online)
    }
  }, [hasSnapshot, reload, retryFiles])

  // Morning routines: each active routine materializes into a real (editable)
  // task for today. Runs on load, on tab focus, and past midnight rollover.
  const materializeRoutines = useCallback(() => {
    const today = todayKey()
    for (const r of routinesDue(snapRef.current.routines, snapRef.current.tasks, today)) {
      const row: Task = {
        id: uid(),
        title: r.title,
        notes: null,
        scheduled_date: today,
        done: false,
        done_at: null,
        tag_id: r.tag_id,
        routine_id: r.id,
        routine_date: today,
        created_at: new Date().toISOString(),
      }
      commitOp({ kind: 'routineOccurrence', row })
    }
  }, [commitOp])

  useEffect(() => {
    if (!hasSnapshot) return
    materializeRoutines()
    const onVisible = () => {
      if (document.visibilityState === 'visible') materializeRoutines()
    }
    document.addEventListener('visibilitychange', onVisible)
    const timer = setInterval(materializeRoutines, 60_000) // catches midnight
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      clearInterval(timer)
    }
  }, [hasSnapshot, materializeRoutines])

  const api = useMemo<DataApi>(() => {
    const nowIso = () => new Date().toISOString()

    return {
      snap,
      ready,
      loadError,
      hasSnapshot,
      owner,
      execute,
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
            routine_id: null,
            created_at: nowIso(),
          },
        })
      },

      updateTask(id, patch) {
        commitOp({ kind: 'update', table: 'tasks', id, patch })
      },

      toggleTask(task) {
        commitOp({ kind: 'completion', id: task.id, done: !task.done, at: nowIso(), date: todayKey() })
      },

      removeTask(task) {
        const atts = attachmentsFor(snapRef.current.attachments, 'task', task.id)
        void execute({ kind: 'removeItem', table: 'tasks', id: task.id, attachmentIds: atts.map((a) => a.id) })
          .then(() => Promise.all(atts.map((a) => adapter.deleteFile(a))))
          .catch((error) => toast(`Couldn't remove task or files — ${errMsg(error)}`))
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
            scheduled_date: null,
            tag_id,
            converted_task_id: null,
            archived_at: null,
            created_at: nowIso(),
          },
        })
      },

      updateIdea(id, patch) {
        commitOp({ kind: 'update', table: 'ideas', id, patch })
      },

      removeIdea(idea) {
        const atts = attachmentsFor(snapRef.current.attachments, 'idea', idea.id)
        void execute({ kind: 'removeItem', table: 'ideas', id: idea.id, attachmentIds: atts.map((a) => a.id) })
          .then(() => Promise.all(atts.map((a) => adapter.deleteFile(a))))
          .catch((error) => toast(`Couldn't remove idea or files — ${errMsg(error)}`))
      },

      convertIdea(idea, scheduledDate) {
        commitOp({ kind: 'convert', idea, task: ideaToTask(idea, scheduledDate, nowIso(), uid()) })
      },

      addRoutine(title, tagId) {
        const clean = title.trim()
        if (!clean) return
        const routine: Routine = { id: uid(), title: clean, tag_id: tagId, active: true, created_at: nowIso() }
        commitOp({ kind: 'insert', table: 'routines', row: routine })
        const today = todayKey()
        commitOp({
          kind: 'routineOccurrence',
          row: {
            id: uid(), title: clean, notes: null, scheduled_date: today, done: false,
            done_at: null, tag_id: tagId, routine_id: routine.id, routine_date: today, created_at: nowIso(),
          },
        })
      },

      updateRoutine(id, patch) {
        commitOp({ kind: 'update', table: 'routines', id, patch })
      },

      removeRoutine(id) {
        commitOp({ kind: 'remove', table: 'routines', id })
      },

      addProject({ name, description = null, tag_id = null, target_date = null, idea_id = null }) {
        const clean = name.trim()
        if (!clean) return
        commitOp({
          kind: 'insert',
          table: 'projects',
          row: {
            id: uid(),
            name: clean,
            description,
            tag_id,
            target_date,
            status: 'active',
            idea_id,
            archived_at: null,
            created_at: nowIso(),
          },
        })
      },

      updateProject(id, patch) {
        commitOp({ kind: 'update', table: 'projects', id, patch })
      },

      removeProject(id) {
        commitOp({ kind: 'removeProject', id })
      },

      addStep(projectId, title) {
        const clean = title.trim()
        if (!clean) return
        const position = Math.max(0, ...snapRef.current.steps.filter((s) => s.project_id === projectId).map((s) => s.position)) + 1
        commitOp({
          kind: 'insert',
          table: 'steps',
          row: { id: uid(), project_id: projectId, title: clean, done: false, position, created_at: nowIso() },
        })
      },

      updateStep(id, patch) {
        commitOp({ kind: 'update', table: 'steps', id, patch })
      },

      removeStep(id) {
        commitOp({ kind: 'remove', table: 'steps', id })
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

      fileJobs,
      fileError,
      retryFiles,

      async attach(parentType, parentId, files, subjectId) {
        for (const file of files) {
          if (file.size > 25 * 1024 * 1024) {
            setFileError('Choose a file that is 25 MiB or smaller.')
            continue
          }
          const id = uid()
          const att: Attachment = {
            id, parent_id: parentType === 'study' ? id : parentId, parent_type: parentType,
            ...(parentType === 'study' ? { subject_id: subjectId ?? null, pinned_at: null } : {}),
            file_url: '', file_name: file.name || `photo-${Date.now()}.jpg`,
            file_type: file.type || 'application/octet-stream', size: file.size, created_at: nowIso(),
          }
          const job: FileJob = { owner, attachment: att, kind: 'upload' }
          try {
            await saveFileJob(job, file)
            setFileJobs((jobs) => [...jobs, job])
            setFileError(null)
            await processFile(job)
          } catch (error) {
            setFileError(errMsg(error))
            toast('The file could not finish saving. Open Files to retry.')
          }
        }
      },

      async removeAttachment(att) {
        const running = activeJobs.current.get(att.id)
        if (running) await running.catch(() => {})
        const current = snapRef.current.attachments.find((row) => row.id === att.id) ?? att
        const job: FileJob = { owner, attachment: current, kind: 'remove' }
        try {
          await saveFileJob(job)
          setFileJobs((jobs) => [...jobs.filter((item) => item.attachment.id !== att.id), job])
          await processFile(job)
        } catch (error) {
          setFileError(errMsg(error))
          toast('File removal is pending.')
        }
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
        try { sessionStorage.removeItem(`sb.capture.${owner}`) } catch { /* Storage may be unavailable. */ }
        supabase?.auth.signOut()
      },
    }
  }, [adapter, commitOp, execute, fileError, fileJobs, hasSnapshot, loadError, owner, processFile, ready, reload, retryFiles, snap, toast])

  return <DataContext.Provider value={api}>{children}</DataContext.Provider>
}
