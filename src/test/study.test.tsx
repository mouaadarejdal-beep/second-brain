import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import App from '../app/App'

const files = vi.hoisted(() => new Map<string, Blob>())
vi.mock('../lib/idb', () => ({
  idbGet: async (id: string) => files.get(id),
  getStagedFile: async (owner: string, id: string) => owner === 'local' ? files.get(id) : undefined,
  idbDelete: async (id: string) => { files.delete(id) },
  idbPut: async (id: string, file: Blob) => { files.set(id, file) },
  saveFileJob: async (job: { attachment: { id: string } }, file?: Blob) => {
    if (file) files.set(job.attachment.id, file)
  },
  clearFileJob: async () => {},
  listFileJobs: async () => [],
}))

it('organizes one uploaded study file under a subject and pins the existing record', async () => {
  localStorage.clear()
  window.location.hash = '#/study'
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'New subject' }))
  fireEvent.change(await screen.findByLabelText('Subject name'), { target: { value: 'Mathematics' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save subject' }))
  const subject = await screen.findByRole('option', { name: 'Mathematics' })
  fireEvent.change(screen.getByLabelText('Study subject'), { target: { value: (subject as HTMLOptionElement).value } })
  fireEvent.change(screen.getByLabelText('Upload files'), { target: {
    files: [new File(['fixture'], 'timetable.pdf', { type: 'application/pdf' })],
  } })
  fireEvent.click(await screen.findByRole('button', { name: 'Pin file' }))
  expect(await screen.findByRole('button', { name: 'Unpin' })).toBeTruthy()
  expect(files.size).toBe(1)
  expect(screen.getAllByRole('button', { name: 'Open timetable.pdf' })).toHaveLength(2)
})
