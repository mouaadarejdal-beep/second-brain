import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useData } from '../../data/data-context'
import type { SleepEntry } from '../../data/types'
import { addDays, deviceZone, localInstant, todayKey } from '../../lib/dates'
import { AlarmContext } from './alarm-context'
import { androidAlarm, WakeAlarm } from './native-alarm'
import type { Capabilities } from './native-alarm'

export function AlarmProvider({ children }: { children: ReactNode }) {
  const { owner, execute, snap } = useData()
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null)
  const [error, setError] = useState('')
  const sleep = useRef(snap.sleep)
  const active = useRef(true)
  const refreshing = useRef<Promise<void> | null>(null)
  useEffect(() => { sleep.current = snap.sleep }, [snap.sleep])

  const refresh = useCallback(async () => {
    if (!androidAlarm) return
    if (refreshing.current) return refreshing.current
    const work = async () => {
      if (!active.current) return
      setError('')
      try {
        const next = await WakeAlarm.getCapabilities({ owner })
        if (!active.current) return
        setCapabilities(next)
        const { events } = await WakeAlarm.getPendingEvents({ owner })
        for (const event of events) {
          if (!active.current) return
          const night = sleep.current.find((entry) => entry.id === event.sessionId)
          if (!night) {
            setError('A wake-up is waiting for its original bedtime to load.')
            continue
          }
          if (!night.wake_at) {
            try {
              await execute({
                kind: 'alarmWake', sessionId: event.sessionId,
                wakeAt: new Date(event.dismissedAt).toISOString(), zone: event.zone,
              })
            } catch (failure) {
              if (!active.current) return
              setError(failure && typeof failure === 'object' && 'message' in failure
                ? String(failure.message) : 'Wake-up is pending. Reconnect or enter the wake time manually.')
              continue
            }
          }
          if (active.current) await WakeAlarm.acknowledge({ owner, eventId: event.eventId })
        }
      } catch {
        if (active.current) setError('Android alarm status could not be checked. You can still enter wake time manually.')
      }
    }
    refreshing.current = work().finally(() => { refreshing.current = null })
    return refreshing.current
  }, [execute, owner])

  useEffect(() => {
    if (!androidAlarm) return
    active.current = true
    const update = () => { if (document.visibilityState !== 'hidden') void refresh() }
    update()
    document.addEventListener('visibilitychange', update)
    window.addEventListener('focus', update)
    window.addEventListener('online', update)
    const poll = window.setInterval(update, 15_000)
    return () => {
      active.current = false
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('focus', update)
      window.removeEventListener('online', update)
      window.clearInterval(poll)
    }
  }, [refresh])

  async function arm(record: SleepEntry, time: string) {
    const today = todayKey()
    const now = new Date()
    const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    const wakeDay = time > nowTime ? today : addDays(today, 1)
    const wake = localInstant(`${wakeDay}T${time}`, 'first')
    const zone = deviceZone()
    const response = await WakeAlarm.arm({
      owner, sessionId: record.id, bedtimeAt: Date.parse(record.bedtime_at), wakeAt: Date.parse(wake), zone,
    })
    if (active.current && response.status === 'armed') {
      setCapabilities((current) => current ? { ...current, ...response, sessionId: record.id, zone } : current)
    }
    await refresh()
    if (response.status !== 'armed') throw new Error('Bedtime saved. Android could not arm this alarm. Check the permissions below.')
  }

  async function cancel(sessionId: string) {
    await WakeAlarm.cancel({ owner, sessionId })
    await refresh()
  }

  return <AlarmContext.Provider value={{ capabilities, error, refresh, arm, cancel }}>{children}</AlarmContext.Provider>
}
