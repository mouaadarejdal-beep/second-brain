import { act, render, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { AlarmProvider } from '../features/alarm/AlarmProvider'
import type { AlarmEvent } from '../features/alarm/native-alarm'
import type { SleepEntry } from '../data/types'

const mock = vi.hoisted(() => ({
  execute: vi.fn(),
  acknowledge: vi.fn().mockResolvedValue(undefined),
  events: vi.fn(),
  owner: 'original-owner',
  sleep: [] as SleepEntry[],
}))

vi.mock('../data/data-context', () => ({
  useData: () => ({ owner: mock.owner, execute: mock.execute, snap: { sleep: mock.sleep } }),
}))
vi.mock('../features/alarm/native-alarm', () => ({
  androidAlarm: true,
  WakeAlarm: {
    getCapabilities: async () => ({ status: 'dismissed', exact: true, notifications: true, channel: true }),
    getPendingEvents: mock.events,
    acknowledge: mock.acknowledge,
  },
}))

it('keeps the owner-scoped Dismiss event pending until its sleep write succeeds', async () => {
  const event: AlarmEvent = {
    eventId: 'night:2', sessionId: 'night', generation: 2, zone: 'UTC',
    dismissedAt: Date.parse('2026-12-12T08:06:00Z'), bedtimeAt: Date.parse('2026-12-12T00:45:00Z'),
  }
  mock.sleep = [{
    id: event.sessionId, bedtime_at: new Date(event.bedtimeAt).toISOString(), wake_at: null, wake_date: null,
    wake_zone: 'UTC', source: 'manual', alarm_session_id: null, created_at: '', updated_at: '',
  }]
  mock.events.mockResolvedValue({ events: [event] })
  mock.execute.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(undefined)
  await act(async () => { render(<AlarmProvider><p>Workspace</p></AlarmProvider>) })
  await waitFor(() => expect(mock.execute).toHaveBeenCalledTimes(1))
  expect(mock.acknowledge).not.toHaveBeenCalled()
  expect(mock.events).toHaveBeenCalledWith({ owner: 'original-owner' })
  await act(async () => { window.dispatchEvent(new Event('online')) })
  expect(mock.acknowledge).toHaveBeenCalledWith({ owner: 'original-owner', eventId: event.eventId })
  expect(mock.execute.mock.calls[0]).toEqual(mock.execute.mock.calls[1])
})
