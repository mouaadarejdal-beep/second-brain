import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import App from '../app/App'
import { readLegacySnapshot } from '../data/local'

beforeEach(() => localStorage.clear())

it('reads a legacy snapshot without replacing existing records or references', () => {
  const raw = {
    tasks: [{ id: 'task', title: 'Legacy task', scheduled_date: '2026-12-10' }],
    ideas: [{ id: 'idea', converted_task_id: 'task' }],
    attachments: [{ id: 'file', parent_id: 'task', file_url: 'idb:file' }],
  }
  const loaded = readLegacySnapshot(JSON.stringify(raw))
  expect(loaded.tasks[0]).toEqual({ ...raw.tasks[0], routine_id: null })
  expect(loaded.ideas[0]).toMatchObject({ ...raw.ideas[0], scheduled_date: null, archived_at: null })
  expect(loaded.attachments).toEqual(raw.attachments)
})

it('offers recovery and leaves a corrupt legacy snapshot intact', async () => {
  localStorage.setItem('sb.data.v1', '{"tasks": [')
  render(<App />)
  expect(await screen.findByText(/original data is still on this device/i)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  expect(localStorage.getItem('sb.data.v1')).toBe('{"tasks": [')
})

it('reaches recovery when browser storage is blocked before theme initialization, then retries', async () => {
  window.location.hash = '#/'
  const blocked = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('Device storage blocked', 'SecurityError')
  })
  try {
    render(<App />)
    expect(await screen.findByText(/Device storage blocked/)).toBeTruthy()
  } finally {
    blocked.mockRestore()
  }
  fireEvent.click(screen.getByText('Try again'))
  expect(await screen.findByRole('heading', { name: 'Get started' })).toBeTruthy()
})
