import { useContentTransition } from '../../lib/use-content-transition'
import type { ProgressCategory } from '../../data/types'
import { Link, useSearchParams } from 'react-router-dom'
import { ProgressTrend } from './ProgressTrend'
import { DailyScore } from './DailyScore'
import { activityBreakdown, dateRangeLabel, defaultPreferences, PERIODS, periodRange } from '../../data/progress'
import { durationLabel, sleepMinutes } from '../../data/sleep'
import { useData } from '../../data/data-context'
import { addDays, dayInZone, humanDate, validDay } from '../../lib/dates'

function unitLabel(value: number | string, units: string) {
  return value === 1 && units.endsWith('s') ? units.slice(0, -1) : units
}

export function Progress() {
  const { snap, owner } = useData()
  const [query, setQuery] = useSearchParams()
  const prefs = snap.preferences[0] ?? defaultPreferences(owner)
  const today = dayInZone(new Date(), prefs.report_zone)
  const proposed = query.get('date')
  const day = validDay(proposed) && proposed <= today ? proposed : today
  const period = PERIODS.find((item) => item.toLowerCase() === query.get('period')) ?? 'This week'
  const metricsRegion = useContentTransition<HTMLDivElement>(period + day, 200)
  const range = periodRange(period, day)
  const results = activityBreakdown(snap, range.start, range.end, prefs.report_zone)
  const priorStart = addDays(range.start, -results.dates.length)
  const prior = activityBreakdown(snap, priorStart, range.start, prefs.report_zone)
  const source = (path: string, review: ProgressCategory) => {
    const params = new URLSearchParams({ review, reviewDate: day, period: period.toLowerCase() })
    if (path === '/todo') params.set('filter', 'done')
    return `${path}?${params}`
  }
  const metrics = [
    { label: 'Completed tasks', value: results.tasks.length - results.routines, previous: prior.tasks.length - prior.routines, units: 'tasks', link: source('/todo', 'tasks') },
    { label: 'Completed routines', value: results.routines, previous: prior.routines, units: 'routines', link: source('/todo', 'routines') },
    { label: 'Focused time', value: Number(results.minutes.toFixed(1)), previous: Number(prior.minutes.toFixed(1)), units: 'min', link: source('/study', 'study') },
    { label: 'Logged sports', value: results.sports.length, previous: prior.sports.length, units: 'sessions', link: source('/sports', 'sports') },
    { label: 'Average sleep', value: results.averageSleep === null ? 'Missing' : durationLabel(results.averageSleep),
      previous: prior.averageSleep === null ? 'Missing' : durationLabel(prior.averageSleep), units: '', link: source('/sleep', 'sleep') },
  ]

  return <div className="momentum-page">
    <header className="momentum-page-header"><p className="momentum-kicker">{dateRangeLabel(range.start, range.end)}</p><h1 className="momentum-title">Progress</h1></header>
    <div className="momentum-actions">
      <div className="momentum-segment momentum-filter" aria-label="Review period">
        {PERIODS.map((item) => <button type="button" key={item} aria-pressed={period === item} onClick={() => setQuery({ date: day, period: item.toLowerCase() })}>{item}</button>)}
      </div>
      <label>Review date <input type="date" value={day} max={today} onChange={(event) => {
        if (validDay(event.target.value)) setQuery({ date: event.target.value, period: period.toLowerCase() })
      }} /></label>
    </div>
    <div className="momentum-split">
      <section className="momentum-card stack" aria-label="Activity breakdown">
        <h2 className="momentum-heading">Activity breakdown</h2>
        <p className="muted">Compared with {dateRangeLabel(priorStart, range.start)} · {prefs.report_zone}</p>
        <div ref={metricsRegion} className="progress-metrics">{metrics.map(({ label, value, previous, units, link }) => (
          <article key={label} className="progress-metric">
            <Link to={link}>{label}</Link>
            <strong>{value}{units && <small> {unitLabel(value, units)}</small>}</strong>
            <small>Previous · {previous} {unitLabel(previous, units)}</small>
          </article>
        ))}</div>
        <p>{results.sleep.length} of {results.dates.length} nights recorded. {results.sportDurations} of {results.sports.length} sports sessions have a duration.</p>
        {results.sportDurations > 0 && <p>{results.sportMinutes} recorded sports minutes</p>}
        <details><summary>Contributing dates</summary><ul>
          {results.dates.map((date) => {
            const night = results.sleep.find((row) => row.wake_date === date)
            return <li key={date}><Link to={`/program?date=${date}`}>{humanDate(date)}</Link> · {night ? durationLabel(sleepMinutes(night)!) : 'Sleep missing'}</li>
          })}
        </ul></details>
      </section>
      <DailyScore date={day} preferences={prefs} />
    </div>
    <ProgressTrend results={results} previous={prior} />
  </div>
}
