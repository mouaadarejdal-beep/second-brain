import { reviewSelection } from '../../data/progress'
import { ReviewFilter } from '../progress/ReviewFilter'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlarmControls } from '../alarm/AlarmControls'
import { useAlarm } from '../alarm/alarm-context'
import { androidAlarm as nativeAlarm } from '../alarm/native-alarm'
import { IconMoon } from '../../components/Icons'
import { Sheet } from '../../components/ui'
import { useData } from '../../data/data-context'
import { completedNight, durationLabel, sleepMinutes } from '../../data/sleep'
import type { SleepEntry } from '../../data/types'
import { addDays, deviceZone, humanDate, localInput, localInstant, todayKey, validDay } from '../../lib/dates'
import { uid } from '../../lib/ids'

function newNight(time = new Date().toISOString()): SleepEntry {
  return {
    id: uid(), bedtime_at: time, wake_at: null, wake_date: null, wake_zone: deviceZone(),
    source: 'manual', alarm_session_id: null, created_at: time, updated_at: time,
  }
}

function EditNight({ night, close, date }: { night?: SleepEntry; close: () => void; date: string }) {
  const { execute, mode } = useData()
  const androidAlarm = nativeAlarm && mode !== 'demo'
  const alarm = useAlarm()
  const [record] = useState(() => night ?? newNight())
  const [bedtime, setBedtime] = useState(night ? localInput(night.bedtime_at) : `${addDays(date, -1)}T23:00`)
  const [wake, setWake] = useState(night?.wake_at ? localInput(night.wake_at) : `${date}T08:00`)
  const [late, setLate] = useState({ bedtime: false, wake: false })
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  return <Sheet open title={night?.wake_at ? 'Edit sleep times' : 'Enter sleep times'} onClose={() => { if (!pending) close() }}>
    <form className="momentum-form" onSubmit={async (event) => {
      event.preventDefault()
      if (pending) return
      setPending(true)
      setError('')
      try {
        const bedInstant = night && localInput(night.bedtime_at) === bedtime && !late.bedtime
          ? night.bedtime_at : localInstant(bedtime, late.bedtime ? 'second' : 'first')
        const wakeInstant = night?.wake_at && localInput(night.wake_at) === wake && !late.wake
          ? night.wake_at : localInstant(wake, late.wake ? 'second' : 'first')
        const row = completedNight(record, bedInstant, wakeInstant, night?.wake_zone ?? deviceZone())
        await execute(night ? { kind: 'update', table: 'sleep', id: row.id, patch: { ...row } } : { kind: 'insertOnce', table: 'sleep', row })
        if (androidAlarm && night && !night.wake_at) {
          try { await alarm.cancel(night.id) }
          catch {
            setError('Wake time saved. Check the Android alarm status before relying on cancellation.')
            return
          }
        }
        close()
      } catch (failure) {
        setError(failure && typeof failure === 'object' && 'message' in failure ? String(failure.message) : 'Couldn’t save this night.')
      } finally { setPending(false) }
    }}>
      <label>Bedtime<input required type="datetime-local" value={bedtime} onChange={(event) => setBedtime(event.target.value)} /></label>
      <label>Wake time<input required type="datetime-local" value={wake} onChange={(event) => setWake(event.target.value)} /></label>
      <details><summary>Clock change options</summary>
        <label className="sleep-clock-option"><input type="checkbox" checked={late.bedtime} onChange={(event) => setLate({ ...late, bedtime: event.target.checked })} />Use later occurrence for bedtime</label>
        <label className="sleep-clock-option"><input type="checkbox" checked={late.wake} onChange={(event) => setLate({ ...late, wake: event.target.checked })} />Use later occurrence for wake time</label>
      </details>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={pending} className="momentum-action">{pending ? 'Saving…' : 'Save sleep times'}</button>
    </form>
  </Sheet>
}

export function Sleep() {
  const { snap, execute, mode } = useData()
  const androidAlarm = nativeAlarm && mode !== 'demo'
  const [query] = useSearchParams()
  const review = reviewSelection(query, snap, 'sleep')
  const target = query.get('date')
  const today = validDay(target) ? target : todayKey()
  const lastWeek = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6))
  const history = snap.sleep.filter((night) => night.wake_date)
    .sort((a, b) => b.wake_date!.localeCompare(a.wake_date!))
  const filteredHistory = review ? [...review.records.sleep].sort((a, b) => b.wake_date!.localeCompare(a.wake_date!)) : history
  const bedtime = snap.sleep.filter((night) => night.wake_at === null)
    .sort((a, b) => b.bedtime_at.localeCompare(a.bedtime_at))[0]
  const latest = validDay(target) ? history.find((night) => night.wake_date === today) : filteredHistory[0]
  const [editing, setEditing] = useState<SleepEntry | 'new' | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<SleepEntry | null>(null)
  const [wakeTime, setWakeTime] = useState('08:00')
  const alarm = useAlarm()
  const alarmReady = alarm.capabilities?.exact && alarm.capabilities.notifications && alarm.capabilities.channel

  async function bedtimeNow() {
    if (pending) return
    const row = draft ?? newNight()
    setDraft(row)
    setPending(true)
    setError('')
    try {
      await execute({ kind: 'insertOnce', table: 'sleep', row })
      setDraft(null)
      if (androidAlarm && alarmReady && wakeTime) {
        try { await alarm.arm(row, wakeTime) }
        catch (failure) { setError(failure instanceof Error ? failure.message : 'Bedtime saved. Android could not arm the alarm.') }
      }
    } catch { setError('Couldn’t record bedtime. Try again.') }
    finally { setPending(false) }
  }

  async function wakeNow() {
    if (!bedtime || pending) return
    setPending(true)
    setError('')
    try {
      const row = completedNight(bedtime, bedtime.bedtime_at, new Date().toISOString(), deviceZone())
      await execute({ kind: 'update', table: 'sleep', id: row.id, patch: { ...row } })
      if (androidAlarm) {
        try { await alarm.cancel(row.id) }
        catch { setError('Wake time saved. Check the Android alarm status before relying on cancellation.') }
      }
    } catch (failure) {
      setError(failure && typeof failure === 'object' && 'message' in failure ? String(failure.message) : 'Couldn’t record wake time. Try again.')
    } finally { setPending(false) }
  }

  return <div className="momentum-page">
    <header className="momentum-page-header"><p className="momentum-kicker">Rest and recovery</p><h1 className="momentum-title">Sleep</h1></header>
    <div className="momentum-split">
      <div className="stack">
        <section className="momentum-card sleep-hero stack">
          <p className="momentum-kicker">{latest?.wake_date ? humanDate(latest.wake_date) : 'Latest night'}</p>
          {latest ? <>
            <strong className="sleep-value">{durationLabel(sleepMinutes(latest)!)}</strong>
            <p>{localInput(latest.bedtime_at).slice(11)} – {localInput(latest.wake_at!).slice(11)} · {latest.source === 'alarm' ? 'Estimate' : 'Manual entry'}</p>
            <div><button type="button" className="momentum-action secondary" onClick={() => setEditing(latest)}>Edit times</button></div>
          </> : <p className="muted">No sleep recorded for this view.</p>}
        </section>
        <section className="momentum-card stack">
          <h2 className="momentum-heading">Bedtime</h2>
          {bedtime ? <>
            <p>Bedtime recorded {localInput(bedtime.bedtime_at).replace('T', ' at ')}. Add your actual wake time when you’re ready.</p>
            <div className="momentum-actions">
              <button type="button" className="momentum-action lime" disabled={pending} onClick={() => { void wakeNow() }}>Wake now</button>
              <button type="button" className="momentum-action secondary" disabled={pending} onClick={() => setEditing(bedtime)}>Enter wake time</button>
            </div>
          </> : <div className="momentum-actions">
            <button className="momentum-action lime" type="button" disabled={pending} onClick={() => { void bedtimeNow() }}><IconMoon size={18} /> {pending ? 'Saving…' : androidAlarm ? 'Sleep' : 'Sleep now'}</button>
            <button className="momentum-action secondary" type="button" onClick={() => setEditing('new')}>Enter a night</button>
          </div>}
          {error && <p role="alert">{error}</p>}
          <AlarmControls time={wakeTime} onChange={setWakeTime} pending={pending} canCancel
            onArm={bedtime ? () => {
              setError('')
              setPending(true)
              void alarm.arm(bedtime, wakeTime)
                .catch((failure) => setError(failure instanceof Error ? failure.message : 'Couldn’t arm this alarm.'))
                .finally(() => setPending(false))
            } : undefined} />
        </section>
      </div>
      <div className="stack">
        <section className="momentum-card stack">
          <h2 className="momentum-heading">Last seven nights</h2>
          <p className="muted">{humanDate(lastWeek[0])} – {humanDate(today)}</p>
          <ul className="sleep-chart">
            {lastWeek.map((day) => {
              const night = history.find((entry) => entry.wake_date === day)
              const minutes = night ? sleepMinutes(night)! : null
              return <li key={day}>
                <button type="button" onClick={() => setEditing(night ?? 'new')} disabled={!night}
                  aria-label={`${humanDate(day)} · ${minutes === null ? 'No sleep recorded' : durationLabel(minutes)}`}>
                  {minutes !== null && <span className="sleep-bar" style={{ height: `${Math.min(100, minutes / 7.2)}%` }} />}
                  <small>{humanDate(day).split(',')[0]}</small>
                </button>
              </li>
            })}
          </ul>
          <details><summary>Recorded values</summary><ul>{lastWeek.map((day) => {
            const night = history.find((entry) => entry.wake_date === day)
            return <li key={day}>{humanDate(day)} · {night ? durationLabel(sleepMinutes(night)!) : 'Missing'}</li>
          })}</ul></details>
        </section>
        <section className="momentum-card stack">
          <h2 className="momentum-heading">History</h2>
          <ReviewFilter review={review} clear="/sleep" />
          {target && <Link to="/sleep">All nights</Link>}
          {filteredHistory.length ? <ul className="momentum-task-list">{filteredHistory.map((night) => <li key={night.id} className="momentum-task">
            <button type="button" className="momentum-task-title" onClick={() => setEditing(night)}>
              <strong>{humanDate(night.wake_date!)}</strong><small>{durationLabel(sleepMinutes(night)!)} · {night.source === 'alarm' ? 'Estimate' : 'Manual'}</small>
            </button>
          </li>)}</ul> : <p className="muted">Recorded nights will appear here.</p>}
        </section>
      </div>
    </div>
    {editing && <EditNight night={editing === 'new' ? undefined : editing} close={() => setEditing(null)} date={today} />}
  </div>
}
