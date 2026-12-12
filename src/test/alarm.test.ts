import { expect, it } from 'vitest'
import { applyOp } from '../data/ops'
import { sleepMinutes } from '../data/sleep'
import { emptySnapshot } from '../data/types'
import type { SleepEntry } from '../data/types'

const original: SleepEntry = {
  id: 'bedtime', bedtime_at: '2026-12-12T00:45:00.000Z', wake_at: null, wake_date: null,
  wake_zone: 'UTC', source: 'manual', alarm_session_id: null, created_at: '', updated_at: '',
}
const delivery = {
  kind: 'alarmWake' as const, sessionId: original.id, wakeAt: '2026-12-12T08:06:00.000Z', zone: 'UTC',
}

it('uses actual dismissal time and reapplies one event safely', () => {
  const snapshot = { ...emptySnapshot(), sleep: [original] }
  const wake = applyOp(snapshot, delivery)
  expect(wake.sleep[0]).toMatchObject({ wake_at: delivery.wakeAt, source: 'alarm', alarm_session_id: original.id })
  expect(sleepMinutes(wake.sleep[0])).toBe(441)
  expect(applyOp(wake, delivery)).toBe(wake)
})

it('preserves a manual correction across a redelivered alarm', () => {
  const corrected = { ...original, wake_at: '2026-12-12T08:18:00.000Z', wake_date: '2026-12-12' }
  const snapshot = { ...emptySnapshot(), sleep: [corrected] }
  expect(applyOp(snapshot, delivery)).toBe(snapshot)
  expect(snapshot.sleep[0].source).toBe('manual')
})

it('keeps a wake event unresolved when its date already belongs to another night', () => {
  const unrelated = { ...original, id: 'other-night', wake_at: delivery.wakeAt, wake_date: '2026-12-12' }
  const snapshot = { ...emptySnapshot(), sleep: [original, unrelated] }
  expect(() => applyOp(snapshot, delivery)).toThrow(/already has a sleep record/i)
  expect(snapshot.sleep[0].wake_at).toBeNull()
})
