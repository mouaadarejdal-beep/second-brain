import { clearFileJob, getStagedFile, type FileJob } from '../lib/idb'
import type { Adapter } from './adapter'
import type { Op } from './ops'

export async function runFileJob(job: FileJob, adapter: Adapter, execute: (op: Op) => Promise<void>) {
  const att = job.attachment
  if (job.kind === 'remove') {
    await execute({ kind: 'remove', table: 'attachments', id: att.id })
    await adapter.deleteFile(att)
    await clearFileJob(job, true)
    return
  }
  const blob = await getStagedFile(job.owner, att.id)
  if (!blob) throw new Error('This device no longer has the staged file.')
  if (adapter.mode === 'local') {
    await execute({ kind: 'insertOnce', table: 'attachments', row: { ...att, file_url: `idb:${att.id}` } })
    await clearFileJob(job)
    return
  }
  await execute({ kind: 'insertOnce', table: 'attachments', row: att })
  const patch = await adapter.putFile(att, blob)
  if (!patch) throw new Error('File upload is still pending.')
  await execute({ kind: 'update', table: 'attachments', id: att.id, patch })
  await clearFileJob(job, true)
}
