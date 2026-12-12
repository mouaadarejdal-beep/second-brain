import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import App from '../app/App'
import { eventsForDay } from '../data/calendar'
import { applyOp } from '../data/ops'
import { routinesDue } from '../data/logic'
import { emptySnapshot } from '../data/types'
import { addDays, parseKey, todayKey } from '../lib/dates'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

it('captures to the selected Program day and moves one task without changing the deadline', { timeout: 10000 }, async () => {
  const day = addDays(todayKey(), 1)
  const deadline = addDays(todayKey(), 2)
  const moved = addDays(todayKey(), 3)
  window.location.hash = `#/program?date=${day}&view=month`
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add to day' }))
  let dialog = await screen.findByRole('dialog')
  expect((within(dialog).getByLabelText('Scheduled for') as HTMLInputElement).value).toBe(day)
  fireEvent.change(within(dialog).getByLabelText('Task title'), { target: { value: 'Draft the report' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save task' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Draft the report' }))
  dialog = await screen.findByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('Due date'), { target: { value: deadline } })
  fireEvent.change(within(dialog).getByLabelText('Scheduled date'), { target: { value: moved } })
  fireEvent.change(within(dialog).getByLabelText('Starts at'), { target: { value: '09:00' } })
  fireEvent.change(within(dialog).getByLabelText('Ends at'), { target: { value: '10:00' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.queryByRole('checkbox', { name: 'Draft the report' })).toBeNull()
  fireEvent.click(screen.getAllByRole('link', { name: 'To-do' })[0])
  fireEvent.click(await screen.findByRole('button', { name: 'Upcoming' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Draft the report' }))
  dialog = await screen.findByRole('dialog')
  expect((within(dialog).getByLabelText('Scheduled date') as HTMLInputElement).value).toBe(moved)
  expect((within(dialog).getByLabelText('Due date') as HTMLInputElement).value).toBe(deadline)
  expect((within(dialog).getByLabelText('Starts at') as HTMLInputElement).value).toBe('09:00')
})

it('completes a Today priority and restores it with Undo', async () => {
  window.location.hash = '#/'
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add task' }))
  fireEvent.change(await screen.findByLabelText('Task title'), { target: { value: 'One daily task' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save task' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Mark done' }))
  expect(await screen.findByRole('checkbox', { name: 'One daily task', checked: true })).toBeTruthy()
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'One daily task', checked: true })).toBeNull())
  expect(await screen.findByRole('button', { name: 'Mark done' })).toBeTruthy()
})

it('remembers a routine occurrence after rescheduling and deduplicates retries', () => {
  const day = '2026-12-10'
  const routine = { id: 'routine', active: true, title: 'Walk', tag_id: null, created_at: '' }
  const snapshot = { ...emptySnapshot(), routines: [routine] }
  const row = { id: 'task', title: 'Walk', notes: null, scheduled_date: day, done: false, done_at: null,
    tag_id: null, routine_id: routine.id, routine_date: day, created_at: '' }
  const occurrence = applyOp(snapshot, { kind: 'routineOccurrence', row })
  const moved = applyOp(occurrence, { kind: 'schedule', id: row.id, patch: { scheduled_date: addDays(day, 1) }, event: null })
  expect(routinesDue(moved.routines, moved.tasks, day)).toEqual([])
  expect(applyOp(moved, { kind: 'routineOccurrence', row: { ...row, id: 'retry' } }).tasks).toHaveLength(1)
})

it('captures a dated note and opens it from the Program day', async () => {
  const day = '2026-12-10'
  window.location.hash = `#/program?date=${day}`
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add note' }))
  fireEvent.change(await screen.findByLabelText('Note title'), { target: { value: 'Reading notes' } })
  fireEvent.change(screen.getByLabelText('Note text'), { target: { value: 'A searchable paragraph.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save note' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  fireEvent.click(await screen.findByRole('link', { name: 'Reading notes' }))
  expect(await screen.findByText('A searchable paragraph.')).toBeTruthy()
})

it('clips a calendar block at the day boundary regardless of the backend timestamp format', () => {
  const day = '2026-12-10'
  const start = parseKey(addDays(day, 1)).toISOString()
  const end = new Date(Date.parse(start) + 3_600_000).toISOString()
  const event = { id: 'boundary', title: 'New day', start_at: start.replace('.000Z', '+00:00'),
    end_at: end, event_zone: 'UTC', event_date: addDays(day, 1), task_id: null, created_at: start }
  expect(eventsForDay([event], day)).toHaveLength(0)
  expect(eventsForDay([event], addDays(day, 1))).toHaveLength(1)
})

it('edits a standalone timed block from the selected day', { timeout: 12000 }, async () => {
  const date = todayKey()
  window.location.hash = `#/program?date=${date}&view=month`
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Time block' }))
  fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Practice' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save block' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  const selectedDay = screen.getByRole('region', { name: 'Selected day' })
  fireEvent.click(await within(selectedDay).findByRole('button', { name: /Practice/ }))
  expect((await screen.findByLabelText('Scheduled date') as HTMLInputElement).value).toBe(date)
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Guitar practice' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save block' }))
  expect(await within(selectedDay).findByRole('button', { name: /Guitar practice/ })).toBeTruthy()
})
