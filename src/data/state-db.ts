import { emptySnapshot, type Snapshot } from './types'

type StoredState = { version: 1; revision: number; snapshot: Snapshot }
const storeName = 'workspace'
let connection: Promise<IDBDatabase> | undefined

function openState() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('second-brain-state', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(storeName)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Close other Second Brain tabs, then retry.'))
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close()
        connection = undefined
      }
      resolve(request.result)
    }
  }).catch((error: unknown) => {
    connection = undefined
    throw error
  })
  return connection
}

export async function transactState(initial: () => Snapshot, update?: (current: Snapshot) => Snapshot) {
  const database = await openState()
  return new Promise<Snapshot>((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readwrite')
    const store = transaction.objectStore(storeName)
    const request = store.get('current')
    let snapshot: Snapshot
    let failure: unknown
    transaction.oncomplete = () => resolve(snapshot)
    transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('Workspace storage was interrupted.'))
    request.onsuccess = () => {
      try {
        const stored = request.result as StoredState | undefined
        if (stored && (stored.version !== 1 || !stored.snapshot)) throw new Error('This workspace format could not be opened.')
        const current = stored ? { ...emptySnapshot(), ...stored.snapshot } : initial()
        snapshot = update ? update(current) : current
        if (!stored || update) store.put({ version: 1, revision: (stored?.revision ?? 0) + 1, snapshot }, 'current')
      } catch (error) {
        failure = error
        transaction.abort()
      }
    }
  })
}
