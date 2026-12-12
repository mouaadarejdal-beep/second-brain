import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from '../app/App'
import { completedNight, durationLabel, sleepMinutes } from '../data/sleep'
import type { SleepEntry } from '../data/types'

const entry: SleepEntry = {
  id: 'night', bedtime_at: '', wake_at: null, wake_date: null, wake_zone: 'Europe/Paris',
  source: 'manual', alarm_session_id: null, created_at: '', updated_at: '',
}

it('uses elapsed instants across a daylight offset change', () => {
  const night = completedNight(entry, '2026-10-24T21:00:00.000Z', '2026-10-25T06:00:00.000Z', 'Europe/Paris')
  expect(night.wake_date).toBe('2026-10-25')
  expect(durationLabel(sleepMinutes(night)!)).toBe('9 h 0 min')
})

it('records and edits a manual night from the Sleep route', async () => {
  localStorage.clear()
  window.location.hash = '#/sleep'
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Enter a night' }))
  fireEvent.change(await screen.findByLabelText('Bedtime'), { target: { value: '2026-12-11T00:45' } })
  fireEvent.change(screen.getByLabelText('Wake time'), { target: { value: '2026-12-11T08:06' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save sleep times' }))
  expect(await screen.findByText('7 h 21 min', { exact: true })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Edit times' }))
  fireEvent.change(await screen.findByLabelText('Wake time'), { target: { value: '2026-12-11T08:15' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save sleep times' }))
  expect(await screen.findByText('7 h 30 min', { exact: true })).toBeTruthy()
  expect(screen.queryByText('7 h 21 min', { exact: true })).toBeNull()
})
