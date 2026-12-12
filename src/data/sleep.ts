import { dayInZone } from '../lib/dates'
import type { SleepEntry } from './types'

export function sleepMinutes(entry: SleepEntry) {
  return entry.wake_at ? (Date.parse(entry.wake_at) - Date.parse(entry.bedtime_at)) / 60_000 : null
}

export function durationLabel(minutes: number) {
  const rounded = Math.round(minutes)
  return `${Math.floor(rounded / 60)} h ${rounded % 60} min`
}

export function completedNight(entry: SleepEntry, bedtime: string, wake: string, zone: string): SleepEntry {
  if (!Number.isFinite(Date.parse(bedtime)) || !Number.isFinite(Date.parse(wake)) || wake <= bedtime) {
    throw new Error('Wake time must come after bedtime.')
  }
  return {
    ...entry, bedtime_at: bedtime, wake_at: wake, wake_zone: zone, wake_date: dayInZone(wake, zone),
    updated_at: new Date().toISOString(), source: 'manual',
  }
}
