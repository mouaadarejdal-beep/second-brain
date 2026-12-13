import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../app/App'
import { addDays, humanDate, todayKey } from '../lib/dates'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  window.location.hash = '#/'
})

afterEach(() => vi.restoreAllMocks())

it('keeps the Today priority and session across start, pause, dock, navigation and restore', { timeout: 12000 }, async () => {
  const date = todayKey()
  localStorage.setItem('sb.data.v1', JSON.stringify({ tasks: [
    { id: 'vns', title: 'Revise VNS', scheduled_date: date, tag_id: null, done: false, created_at: '' },
  ] }))
  render(<App />)
  const priority = (await screen.findByText('Current priority')).closest('section')!
  const title = within(priority).getByRole('heading', { name: 'Revise VNS' })
  fireEvent.click(within(priority).getByRole('button', { name: 'Start focus' }))
  const controls = within(priority).getByRole('region', { name: 'Focus timer' })
  expect(within(priority).getByRole('heading', { name: 'Revise VNS' })).toBe(title)
  const pause = within(controls).getByRole('button', { name: 'Pause' })
  expect(document.activeElement).toBe(pause)
  fireEvent.click(pause)
  const saved = JSON.parse(localStorage.getItem('sb.focus.local')!)
  expect(saved).toMatchObject({ taskId: 'vns', deadline: null })
  fireEvent.click(within(controls).getByRole('button', { name: 'Minimize' }))
  const dock = screen.getByRole('button', { name: /Restore/ })
  expect(document.activeElement).toBe(dock)
  fireEvent.click(screen.getAllByRole('link', { name: 'Program' })[0])
  await screen.findByRole('heading', { name: 'Program' })
  fireEvent.click(screen.getAllByRole('link', { name: 'Today' })[0])
  fireEvent.click(await screen.findByRole('button', { name: /Restore/ }))
  expect(await screen.findByRole('button', { name: 'Resume' })).toBeTruthy()
  expect(JSON.parse(localStorage.getItem('sb.focus.local')!)).toEqual(saved)
  fireEvent.keyDown(screen.getByRole('button', { name: 'Resume' }), { key: 'Escape' })
  expect(document.activeElement).toBe(await screen.findByRole('button', { name: /Restore/ }))
})

it('keeps Today beneath the Capture drawer and restores its opener after keyboard close', async () => {
  render(<App />)
  const capture = await screen.findByRole('button', { name: 'Quick capture' })
  fireEvent.click(screen.getByText('Evening'))
  fireEvent.click(capture)
  const dialog = await screen.findByRole('dialog', { name: 'Quick capture' })
  expect(dialog.classList.contains('sheet-capture')).toBe(true)
  const close = within(dialog).getByRole('button', { name: 'Close' })
  expect(document.activeElement).toBe(close)
  fireEvent.keyDown(close, { key: 'Escape' })
  expect(dialog.getAttribute('data-closing')).toBe('true')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(document.activeElement).toBe(capture)
  expect(screen.getByText('Evening').getAttribute('aria-pressed')).toBe('true')
  expect(window.location.hash).toBe('#/')
})

it('keeps the typed draft and contextual date when Capture changes to Note and saves once', { timeout: 12000 }, async () => {
  const date = addDays(todayKey(), 1)
  window.location.hash = `#/program?view=month&date=${date}`
  render(<App />)
  const add = await screen.findByRole('button', { name: 'Add to day' })
  fireEvent.click(add)
  const dialog = await screen.findByRole('dialog', { name: 'Quick capture' })
  fireEvent.change(within(dialog).getByLabelText('Task title'), { target: { value: 'Lecture observations' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Note' }))
  expect(screen.getByRole('dialog')).toBe(dialog)
  expect((within(dialog).getByLabelText('Note title') as HTMLTextAreaElement).value).toBe('Lecture observations')
  expect((within(dialog).getByLabelText('Scheduled for') as HTMLInputElement).value).toBe(date)
  const save = within(dialog).getByRole('button', { name: 'Save note' })
  act(() => {
    save.click()
    save.click()
  })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(screen.getAllByRole('link', { name: 'Lecture observations' })).toHaveLength(1)
  expect(document.activeElement).toBe(add)
  expect(new URLSearchParams(window.location.hash.split('?')[1]).get('date')).toBe(date)
})

it('keeps the selected date through Week, Month, Year, and browser Back', { timeout: 12000 }, async () => {
  const date = '2026-11-11'
  window.location.hash = `#/program?view=week&date=${date}`
  render(<App />)
  const month = await screen.findByRole('button', { name: 'Month' })
  month.focus()
  fireEvent.click(month)
  expect(await screen.findByRole('button', { name: `${humanDate(date)}, 0 items`, pressed: true })).toBeTruthy()
  expect(document.activeElement).toBe(month)
  fireEvent.click(screen.getByRole('button', { name: 'Year' }))
  expect(await screen.findByRole('region', { name: 'Year calendar' })).toBeTruthy()
  expect(within(screen.getByRole('region', { name: 'Selected day' })).getByRole('heading', { name: humanDate(date) })).toBeTruthy()
  window.history.back()
  expect(await screen.findByRole('region', { name: 'Month calendar' })).toBeTruthy()
  expect(new URLSearchParams(window.location.hash.split('?')[1]).get('date')).toBe(date)
})

it('skips the closing delay under reduced motion and retains keyboard focus', async () => {
  const matchMedia = window.matchMedia
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    ...matchMedia(query), matches: query.includes('reduced-motion'),
  }))
  render(<App />)
  const capture = await screen.findByRole('button', { name: 'Quick capture' })
  fireEvent.click(capture)
  const dialog = await screen.findByRole('dialog', { name: 'Quick capture' })
  const close = within(dialog).getByRole('button', { name: 'Close' })
  fireEvent.keyDown(close, { key: 'Escape' })
  expect(dialog.hasAttribute('data-closing')).toBe(false)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(document.activeElement).toBe(capture)
})

it('moves one priority to Completed and returns focus to the same task after Undo', { timeout: 12000 }, async () => {
  const date = todayKey()
  localStorage.setItem('sb.data.v1', JSON.stringify({ tasks: [
    { id: 'vns', title: 'Revise VNS', scheduled_date: date, tag_id: null, done: false, created_at: '' },
  ] }))
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Mark done' }))
  const completed = await screen.findByRole('checkbox', { name: 'Revise VNS', checked: true })
  expect(completed.closest('[data-task-section]')?.getAttribute('data-task-section')).toBe('completed')
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  await waitFor(() => {
    const restored = screen.getByRole('button', { name: 'Edit Revise VNS' })
    expect(restored.getAttribute('data-today-task')).toBe('vns')
    expect(restored.closest('[data-task-section]')?.getAttribute('data-task-section')).toBe('priority')
    expect(document.activeElement).toBe(restored)
  })
})

it('opens secondary destinations from More and marks More active on the phone shell', async () => {
  render(<App />)
  const more = await screen.findByRole('button', { name: 'More' })
  fireEvent.click(more)
  const sheet = await screen.findByRole('dialog', { name: 'More' })
  fireEvent.click(within(sheet).getByRole('link', { name: 'Study' }))
  expect(await screen.findByRole('heading', { name: 'Study', exact: true })).toBeTruthy()
  expect(more.getAttribute('aria-current')).toBe('page')
})

it('opens and dismisses the routine editor without leaving the current To-do scope', async () => {
  window.location.hash = '#/todo?filter=upcoming'
  render(<App />)
  const opener = await screen.findByRole('button', { name: 'Edit routines' })
  fireEvent.click(opener)
  const editor = await screen.findByRole('dialog', { name: 'Daily routines' })
  expect(within(editor).getByLabelText('New routine')).toBeTruthy()
  fireEvent.keyDown(within(editor).getByRole('button', { name: 'Close' }), { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(opener)
  expect(window.location.hash).toBe('#/todo?filter=upcoming')
})
