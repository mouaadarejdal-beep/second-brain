import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from '../app/App'
import { activityBreakdown, dailyProgress, defaultPreferences } from '../data/progress'
import { todayKey } from '../lib/dates'
import { emptySnapshot } from '../data/types'
import type { FocusSession, SleepEntry, Task } from '../data/types'

const date = '2026-12-11'
const task: Task = {
  id: 'task', title: 'Planned', notes: null, scheduled_date: date, done: false, done_at: null,
  tag_id: null, routine_id: null, created_at: '',
}
const work: FocusSession = {
  id: 'work', mode: 'work', outcome: 'complete', start_at: '2026-12-11T12:00:00Z',
  end_at: '2026-12-11T12:25:00Z', activity_date: date, activity_zone: 'UTC',
  task_id: null, subject_id: null, focused_seconds: 1500,
}
const night = (id: string, day: string, hours: string): SleepEntry => ({
  id, wake_at: `${day}T08:00:00Z`, bedtime_at: `${day}T${hours}:00:00Z`, wake_date: day, wake_zone: 'UTC',
  source: 'manual', alarm_session_id: null, created_at: '', updated_at: '',
})

it('includes planned zero, caps excess, excludes a day off and missing sleep, and uses configured weights', () => {
  const preferences = defaultPreferences('local')
  const snapshot = { ...emptySnapshot(), tasks: [task], focus: [{ ...work, focused_seconds: 3000 }] }
  expect(dailyProgress(emptySnapshot(), date, preferences).score).toBeNull()
  const equal = dailyProgress(snapshot, date, preferences)
  expect(equal.score).toBe(50)
  expect(equal.rows.find((row) => row.category === 'sleep')?.score).toBeNull()
  preferences.goals.tasks.weight = 3
  expect(dailyProgress(snapshot, date, preferences).score).toBe(25)
  preferences.days_off[date] = ['tasks']
  expect(dailyProgress(snapshot, date, preferences).score).toBe(100)
  preferences.goals.study.enabled = false
  expect(dailyProgress(snapshot, date, preferences).score).toBeNull()
})

it('calculates the period fixture using recorded units and leaves missing sleep as gaps', () => {
  const snapshot = {
    ...emptySnapshot(), tasks: [{ ...task, done: true }, { ...task, id: 'second', done: true }],
    focus: [work, { ...work, id: 'break', mode: 'break' as const, focused_seconds: 300 }],
    sports: [{ id: 'sport', sport_type_id: 'football', sport_date: date, notes: null, duration_minutes: null, created_at: '' }],
    sleep: [night('one', date, '01'), night('two', '2026-12-12', '00')],
  }
  const result = activityBreakdown(snapshot, '2026-12-07', '2026-12-14', 'UTC')
  expect(result.tasks).toHaveLength(2)
  expect(result.minutes).toBe(25)
  expect(result.sports).toHaveLength(1)
  expect(result.sportDurations).toBe(0)
  expect(result.averageSleep).toBe(450)
  expect(result.dates.length - result.sleep.length).toBe(5)
})

it('previews progress controls in Settings and records a day off from Progress', async () => {
  localStorage.clear()
  window.location.hash = '#/progress'
  render(<App />)
  expect(await screen.findByText('No score yet')).toBeTruthy()
  const score = await screen.findByRole('region', { name: 'Daily progress score' })
  fireEvent.click(within(score).getByLabelText('Tasks day off'))
  expect(await within(score).findByText('Day off')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
  const settings = await screen.findByRole('dialog', { name: 'Settings' })
  fireEvent.click(within(settings).getByText('Progress', { exact: true }))
  expect(within(settings).getByRole('region', { name: 'Score preview' })).toBeTruthy()
  fireEvent.click(within(settings).getByLabelText('Include study'))
  fireEvent.click(within(settings).getByRole('button', { name: 'Save progress settings' }))
  expect(await within(settings).findByText('Progress settings saved.')).toBeTruthy()
})

it('links chart dates to Program and exposes missing sleep in the values view', async () => {
  localStorage.clear()
  const today = todayKey()
  window.location.hash = `#/progress?period=day&date=${today}`
  render(<App />)
  fireEvent.change(await screen.findByLabelText('Measure'), { target: { value: 'sleep' } })
  const chartPoint = await screen.findByRole('link', { name: /Selected period: Missing. Prior period: Missing./ })
  expect(chartPoint.getAttribute('href')).toContain(`/program?date=${today}`)
  fireEvent.click(screen.getByText('Chart values'))
  expect(screen.getByRole('columnheader', { name: 'Prior period' })).toBeTruthy()
})

it('opens only the tasks or routines counted in the selected period and returns to that review', async () => {
  localStorage.clear()
  localStorage.setItem('sb.data.v1', JSON.stringify({ tasks: [
    { ...task, title: 'Late delivery', scheduled_date: '2026-11-30', completion_date: date, done: true },
    { ...task, title: 'Other day', id: 'other', completion_date: '2026-12-10', done: true },
    { ...task, title: 'Walk', id: 'walk', routine_id: 'routine', completion_date: date, done: true },
  ] }))
  window.location.hash = `#/progress?period=day&date=${date}`
  render(<App />)
  const tasks = await screen.findByRole('link', { name: 'Completed tasks' })
  expect(tasks.closest('article')?.querySelector('strong')?.textContent).toBe('1 task')
  fireEvent.click(tasks)
  expect(await screen.findByRole('checkbox', { name: 'Late delivery' })).toBeTruthy()
  expect(screen.getAllByRole('checkbox')).toHaveLength(1)
  fireEvent.click(screen.getByText('Back to Progress'))
  fireEvent.click(await screen.findByRole('link', { name: 'Completed routines' }))
  expect(await screen.findByRole('checkbox', { name: 'Walk' })).toBeTruthy()
  expect(screen.getAllByRole('checkbox')).toHaveLength(1)
  fireEvent.click(screen.getByText('Clear filter'))
  expect(await screen.findByRole('checkbox', { name: 'Other day' })).toBeTruthy()
  expect(screen.getAllByRole('checkbox')).toHaveLength(3)
})

it('opens the selected focus history without breaks or unrelated dates', async () => {
  localStorage.clear()
  localStorage.setItem('sb.data.v1', JSON.stringify({ focus: [
    work, { ...work, id: 'rest', mode: 'break' }, { ...work, id: 'earlier', activity_date: '2026-12-08' },
  ] }))
  window.location.hash = `#/progress?period=day&date=${date}`
  render(<App />)
  fireEvent.click(await screen.findByRole('link', { name: 'Focused time' }))
  expect(await screen.findAllByText('Focus · 25 min 0 sec')).toHaveLength(1)
  expect(screen.queryByText(/Break ·/)).toBeNull()
  fireEvent.click(screen.getByText('Clear filter'))
  expect(await screen.findByText(/Break ·/)).toBeTruthy()
  expect(screen.getAllByText('Focus · 25 min 0 sec')).toHaveLength(2)
})

it('filters sports and sleep history to the dates contributing to the report', async () => {
  localStorage.clear()
  const sport = { id: 'one', sport_type_id: 'sport', sport_date: date, notes: 'Evening run', duration_minutes: 20, created_at: '' }
  localStorage.setItem('sb.data.v1', JSON.stringify({
    sleep: [night('one', date, '01'), night('two', '2026-12-10', '03')],
    sports: [sport, { ...sport, id: 'other', sport_date: '2026-12-10', notes: 'Morning run' }],
  }))
  window.location.hash = `#/progress?period=day&date=${date}`
  render(<App />)
  fireEvent.click(await screen.findByRole('link', { name: 'Logged sports' }))
  expect(await screen.findByText('Evening run')).toBeTruthy()
  expect(screen.queryByText('Morning run')).toBeNull()
  fireEvent.click(screen.getByText('Back to Progress'))
  fireEvent.click(await screen.findByRole('link', { name: 'Average sleep' }))
  expect(await screen.findByText('7 h 0 min · Manual')).toBeTruthy()
  expect(screen.queryByText('5 h 0 min · Manual')).toBeNull()
  fireEvent.click(screen.getByText('Clear filter'))
  expect(await screen.findByText('5 h 0 min · Manual')).toBeTruthy()
})

it('groups a large legacy history by report zone while preserving stored days and missing sleep', () => {
  const tasks = Array.from({ length: 1051 }, (_, index) => ({
    ...task, id: String(index), done: true, done_at: '2026-12-11T00:15:00Z',
  }))
  const snapshot = {
    ...emptySnapshot(), tasks: [...tasks, { ...tasks[0], id: 'routine', routine_id: 'walk', completion_date: date }],
    focus: [work, { ...work, mode: 'break' as const }], sleep: [night('one', date, '01')],
  }
  const local = activityBreakdown(snapshot, '2026-12-01', '2027-01-01', 'America/New_York')
  expect(local.byDay.size).toBe(31)
  expect(local.byDay.get('2026-12-10')).toMatchObject({ tasks: 1051, sleep: null })
  expect(local.byDay.get(date)).toEqual({ tasks: 0, routines: 1, study: 25, sports: 0, sleep: 7 })
  expect(activityBreakdown(snapshot, date, '2026-12-12', 'UTC').byDay.get(date)?.tasks).toBe(1051)
})
