import { useState } from 'react'
import { CATEGORIES, dailyProgress, defaultPreferences, LABELS, UNITS } from '../../data/progress'
import { useData } from '../../data/data-context'
import type { Preferences, ProgressCategory } from '../../data/types'
import { dayInZone, humanDate } from '../../lib/dates'

export function ScoreBreakdown({ result }: { result: ReturnType<typeof dailyProgress> }) {
  return <>
    <p className="score-value">{result.score === null ? 'No score yet' : <>{result.score}<small> / 100</small></>}</p>
    <ul className="momentum-task-list">
      {result.rows.map((row) => <li className="score-row" key={row.category}>
        <strong>{LABELS[row.category]}</strong>
        <span>{row.score === null ? row.reason : `${Number(row.actual.toFixed(2))} / ${row.goal} ${UNITS[row.category]}`}</span>
        <span>{row.score === null ? '—' : `${Math.round(row.score)}%`}</span>
      </li>)}
    </ul>
  </>
}

export function ProgressSettings({ current }: { current: Preferences }) {
  const { snap, execute } = useData()
  const [draft, setDraft] = useState(current)
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState('')
  const [failed, setFailed] = useState(false)
  let zone = draft.report_zone
  try { dayInZone(new Date(), zone) } catch { zone = current.report_zone }
  const date = dayInZone(new Date(), zone)
  const preview = dailyProgress(snap, date, { ...draft, report_zone: zone, days_off: current.days_off })
  return <form className="momentum-form" onSubmit={async (event) => {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setFailed(false)
    setStatus('')
    try {
      dayInZone(new Date(), draft.report_zone.trim())
      if (CATEGORIES.some((category) => {
        const { goal, weight } = draft.goals[category]
        return !Number.isFinite(weight) || weight < 0 || (goal !== null && (!Number.isFinite(goal) || goal <= 0))
      })) throw new Error('Use positive goals and weights of zero or more.')
      await execute({ kind: 'preferences', row: { ...draft, report_zone: draft.report_zone.trim(), days_off: current.days_off } })
      setStatus('Progress settings saved.')
    } catch {
      setFailed(true)
      setStatus('Couldn’t save settings. Check the time zone, goals and weights, then try again.')
    } finally { setPending(false) }
  }}>
    <p>Each included category is capped at 100%. Only eligible categories contribute to the weighted average.</p>
    <label>Report time zone<input required value={draft.report_zone} onChange={(event) => setDraft({ ...draft, report_zone: event.target.value })} /></label>
    {CATEGORIES.map((category) => {
      const value = draft.goals[category]
      const update = (patch: Partial<typeof value>) => setDraft((previous) => ({
        ...previous, goals: { ...previous.goals, [category]: { ...previous.goals[category], ...patch } },
      }))
      const adjustablePlan = category === 'tasks' || category === 'routines'
      return <fieldset key={category} className="progress-fieldset">
        <legend>{LABELS[category]}</legend>
        <label className="progress-check"><input type="checkbox" checked={value.enabled}
          onChange={(event) => update({ enabled: event.target.checked })} /> Include {LABELS[category].toLowerCase()}</label>
        <div className="momentum-fields">
          <label>Goal ({UNITS[category]})<input type="number" min={category === 'sleep' ? '.25' : '1'}
            step={category === 'sleep' ? '.25' : '1'} required={!adjustablePlan}
            placeholder={adjustablePlan ? 'Planned count' : undefined}
            value={value.goal ?? ''} onChange={(event) => update({ goal: event.target.value ? Number(event.target.value) : null })} /></label>
          <label>Weight<input type="number" min="0" step="0.1" required value={value.weight}
            onChange={(event) => update({ weight: Number(event.target.value) })} /></label>
        </div>
      </fieldset>
    })}
    <section className="momentum-card stack" aria-label="Score preview">
      <h3 className="momentum-heading">Preview for {humanDate(date)}</h3>
      <ScoreBreakdown result={preview} />
    </section>
    {status && <p role={failed ? 'alert' : 'status'}>{status}</p>}
    <button type="submit" className="momentum-action" disabled={pending}>{pending ? 'Saving…' : 'Save progress settings'}</button>
  </form>
}

export function ProgressSettingsSection() {
  const { snap, owner } = useData()
  return <details className="momentum-card stack">
    <summary>Progress</summary>
    <ProgressSettings current={snap.preferences[0] ?? defaultPreferences(owner)} />
  </details>
}

export function DailyScore({ date, preferences }: { date: string; preferences: Preferences }) {
  const { snap, execute } = useData()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const result = dailyProgress(snap, date, preferences)
  async function markOff(category: ProgressCategory, off: boolean) {
    if (pending) return
    setPending(true)
    setError('')
    const current = preferences.days_off[date] ?? []
    const next = off ? [...new Set([...current, category])] : current.filter((item) => item !== category)
    const days = { ...preferences.days_off }
    if (next.length) days[date] = next
    else delete days[date]
    try { await execute({ kind: 'preferences', row: { ...preferences, days_off: days } }) }
    catch { setError('Couldn’t update this day. Try again.') }
    finally { setPending(false) }
  }
  return <section className="momentum-card stack" aria-label="Daily progress score">
    <header><p className="momentum-kicker">{humanDate(date)}</p><h2 className="momentum-heading">Daily progress</h2></header>
    <ScoreBreakdown result={result} />
    {error && <p role="alert">{error}</p>}
    <details><summary>Mark categories as a day off</summary>
      <div className="stack">{result.rows.map((row) => <label className="progress-check" key={row.category}>
        <input type="checkbox" disabled={pending} checked={row.off} onChange={(event) => { void markOff(row.category, event.target.checked) }} />
        {LABELS[row.category]} day off
      </label>)}</div>
    </details>
  </section>
}
