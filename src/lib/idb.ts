// Minimal IndexedDB blob store for attachment payloads.
// Local mode keeps blobs here permanently; cloud mode uses it as the offline
// upload queue and preview cache.

import type { Attachment } from '../data/types'

const DB_NAME = 'second-brain'
const STORE = 'files'
const JOBS = 'file-jobs'

let dbPromise: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('File storage is unavailable on this device'))
      return
    }
    const req = indexedDB.open(DB_NAME, 2)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE)
      if (!req.result.objectStoreNames.contains(JOBS)) req.result.createObjectStore(JOBS)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Could not open file storage'))
  })
  dbPromise.catch(() => {
    dbPromise = null
  })
  return dbPromise
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('File storage error'))
  })
}

export async function idbPut(id: string, blob: Blob): Promise<void> {
  const db = await open()
  await request(db.transaction(STORE, 'readwrite').objectStore(STORE).put(blob, id))
}

export async function idbGet(id: string): Promise<Blob | undefined> {
  const db = await open()
  return request<Blob | undefined>(db.transaction(STORE, 'readonly').objectStore(STORE).get(id))
}

export async function idbDelete(id: string): Promise<void> {
  const db = await open()
  await request(db.transaction(STORE, 'readwrite').objectStore(STORE).delete(id))
}

export type FileJob = { owner: string; attachment: Attachment; kind: 'upload' | 'remove' }
const jobKey = (job: FileJob) => `${job.owner}/${job.attachment.id}`

function waitForTransaction(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('File storage was interrupted.'))
  })
}

export async function saveFileJob(job: FileJob, file?: Blob): Promise<void> {
  const db = await open()
  const transaction = db.transaction([STORE, JOBS], 'readwrite')
  const done = waitForTransaction(transaction)
  if (file) transaction.objectStore(STORE).put(file, job.attachment.id)
  transaction.objectStore(JOBS).put(job, jobKey(job))
  await done
}

export async function listFileJobs(owner: string): Promise<FileJob[]> {
  const db = await open()
  const range = IDBKeyRange.bound(`${owner}/`, `${owner}/\uffff`)
  return request<FileJob[]>(db.transaction(JOBS, 'readonly').objectStore(JOBS).getAll(range))
}

export async function clearFileJob(job: FileJob, clearBlob = false): Promise<void> {
  const db = await open()
  const transaction = db.transaction([STORE, JOBS], 'readwrite')
  const done = waitForTransaction(transaction)
  transaction.objectStore(JOBS).delete(jobKey(job))
  if (clearBlob) transaction.objectStore(STORE).delete(job.attachment.id)
  await done
}
