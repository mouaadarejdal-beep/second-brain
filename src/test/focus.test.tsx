import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from '../app/App'
import { focusResult, pauseFocus, remainingFocus } from '../data/focus'
import type { ActiveFocus } from '../data/focus'

const started = Date.parse('2026-12-11T16:00:00Z')
const timer: ActiveFocus = {
  id: 'focus-1', title: 'Read the chapter', taskId: null, subjectId: null, mode: 'work',
  start: started, planned: 1_500_000, remaining: 1_500_000, deadline: started + 1_500_000, zone: 'UTC',
}

it('excludes pauses and caps natural completion at the deadline', () => {
  const paused = pauseFocus(timer, started + 300_000)
  expect(remainingFocus(paused, started + 900_000)).toBe(1_200_000)
  const resumed = { ...paused, deadline: started + 900_000 + paused.remaining }
  expect(focusResult(resumed, started + 3_000_000, 'complete')).toMatchObject({
    id: timer.id, focused_seconds: 1500, end_at: '2026-12-11T16:35:00.000Z',
  })
})

it('restores the same paused timer after reload and saves it once from Study', async () => {
  localStorage.clear()
  window.location.hash = '#/study'
  const first = render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Start 25-minute focus' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Pause' }))
  const before = JSON.parse(localStorage.getItem('sb.focus.local')!) as ActiveFocus
  expect(before.deadline).toBeNull()
  first.unmount()
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /restore/i }))
  expect(await screen.findByRole('button', { name: 'Resume' })).toBeTruthy()
  expect((JSON.parse(localStorage.getItem('sb.focus.local')!) as ActiveFocus).id).toBe(before.id)
  fireEvent.click(screen.getByRole('button', { name: 'End session' }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save elapsed time' })))
  expect(localStorage.getItem('sb.focus.local')).toBeNull()
  expect(await screen.findAllByText(/Focus · .* sec/)).toHaveLength(1)
})

it('closes stale end controls when a timer is minimized or removed in a second tab', async () => {
  localStorage.clear()
  window.location.hash = '#/study'
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Start 25-minute focus' }))
  fireEvent.click(await screen.findByText('End session'))
  fireEvent.click(screen.getByText('Minimize'))
  fireEvent.click(screen.getByText('Restore'))
  expect(screen.queryByText('Discard session')).toBeNull()
  fireEvent.click(screen.getByText('End session'))
  const key = 'sb.focus.local'
  localStorage.removeItem(key)
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key, newValue: null })) })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.queryByText('Restore')).toBeNull()
  expect(document.body.classList.contains('no-scroll')).toBe(false)
})
