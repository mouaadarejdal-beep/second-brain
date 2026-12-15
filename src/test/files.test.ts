import { expect, it, vi } from 'vitest'
import type { Adapter } from '../data/adapter'
import { runFileJob } from '../data/file-jobs'
import type { FileJob } from '../lib/idb'
import { clearFileJob, getStagedFile } from '../lib/idb'

vi.mock('../lib/idb', () => ({ clearFileJob: vi.fn(), getStagedFile: vi.fn() }))

it('retains staged bytes after a storage success and failed metadata update, then retries the same ID', async () => {
  const job: FileJob = { owner: 'owner', kind: 'upload', attachment: {
    id: 'file', parent_id: 'file', parent_type: 'study', file_url: '', file_name: 'plan.pdf',
    size: 8, file_type: 'application/pdf', created_at: '',
  } }
  vi.mocked(getStagedFile).mockResolvedValue(new Blob(['test']))
  const upload = vi.fn().mockResolvedValue({ file_url: 'owner/file/plan.pdf' })
  const adapter = { mode: 'cloud', putFile: upload } as unknown as Adapter
  const execute = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('Offline'))
  await expect(runFileJob(job, adapter, execute)).rejects.toThrow('Offline')
  expect(clearFileJob).not.toHaveBeenCalled()
  await runFileJob(job, adapter, execute)
  expect(upload).toHaveBeenCalledTimes(2)
  expect(getStagedFile).toHaveBeenCalledWith('owner', 'file')
  expect(execute.mock.calls[0][0]).toEqual(execute.mock.calls[2][0])
  expect(clearFileJob).toHaveBeenCalledWith(job, true)
})
