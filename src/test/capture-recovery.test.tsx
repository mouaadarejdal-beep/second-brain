import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import App from '../app/App'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  window.location.hash = '#/notes'
})

it('restores a note opened directly after interruption, even from the global task shortcut', async () => {
  const view = render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'New note' }))
  fireEvent.change(await screen.findByLabelText('Note text'), { target: { value: 'Read this later' } })
  fireEvent.change(screen.getByLabelText('Scheduled for'), { target: { value: '2026-09-14' } })
  view.unmount()
  window.location.hash = '#/notes'
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Quick capture' }))
  const body = await screen.findByLabelText('Note text')
  expect((body as HTMLTextAreaElement).value).toBe('Read this later')
  expect((screen.getByLabelText('Scheduled for') as HTMLInputElement).value).toBe('2026-09-14')
  fireEvent.keyDown(body, { key: 'Enter', ctrlKey: true })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(await screen.findByText('Read this later')).toBeTruthy()
  expect(sessionStorage.getItem('sb.capture.local')).toBeNull()
})

it('keeps newer navigation intact when a capture saves', async () => {
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Quick capture' }))
  fireEvent.change(await screen.findByLabelText('Task title'), { target: { value: 'Finish outline' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save task' }))
  fireEvent.click(screen.getAllByRole('link', { name: 'To-do' })[0])
  expect(await screen.findByRole('checkbox', { name: 'Finish outline' })).toBeTruthy()
})
