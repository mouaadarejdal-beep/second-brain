import { useContentTransition } from '../../lib/use-content-transition'
import type { ProgressCategory } from '../../data/types'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { IconCalendar } from '../../components/Icons'
import { ProgressTrend } from './ProgressTrend'
import { DailyScore } from './DailyScore'
import { activityBreakdown, dateRangeLabel, defaultPreferences, PERIODS, periodRange, progressPeriodLabel, type Period } from '../../data/progress'
import { durationLabel, sleepMinutes } from '../../data/sleep'
import { useData } from '../../data/data-context'
import { addDays, dayInZone, humanDate, validDay, weekStart } from '../../lib/dates'
import { StudyFocus } from './StudyFocus'
import './progress.css'

const WEEK_PERIODS = ['This week', 'Last week'] as const

const SUMMARY_TITLE: Record<Period, string> = {
  Day: 'Day at a Glance', 'This week': 'Week at a Glance', 'Last week': 'Week at a Glance',
  Month: 'Month at a Glance', Year: 'Year at a Glance',
}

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
  const [showOptions, setShowOptions] = useState(period === 'Day' || period === 'Month' || period === 'Year')
  const metricsRegion = useContentTransition<HTMLDivElement>(period + day, 200)
  const range = periodRange(period, day)
  const results = activityBreakdown(snap, range.start, range.end, prefs.report_zone)
  const priorStart = period === 'Year' ? `${addDays(range.start, -1).slice(0, 4)}-01-01` : addDays(range.start, -results.dates.length)
  const priorCandidateEnd = period === 'Year' ? addDays(priorStart, results.dates.length) : range.start
  const priorEnd = priorCandidateEnd < range.start ? priorCandidateEnd : range.start
  const prior = activityBreakdown(snap, priorStart, priorEnd, prefs.report_zone)
  const setPeriod = (selection: Period, date = day) => setQuery({ date, period: selection.toLowerCase() })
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

  // Track completed records by their completion day, including tasks planned outside the review.
  const taskProgress = (activity: typeof results, start: string, end: string) => {
    const done = activity.tasks.filter((task) => !task.routine_id)
    const eligible = new Set(done.map((task) => task.id))
    for (const task of snap.tasks) {
      if (!task.routine_id && task.scheduled_date >= start && task.scheduled_date < end) eligible.add(task.id)
    }
    return `${done.length} of ${eligible.size}`
  }
  const compareWeek = weekStart(day)
  // Both weekly buttons share a scale covering their visible bars and prior comparison windows.
  const scaleStart = period === 'Day' ? priorStart : addDays(compareWeek, -14)
  const scaleEnd = period === 'Day' ? range.end : addDays(day, 1)
  const focusByDay = new Map<string, number>()
  if (period !== 'Month' && period !== 'Year') {
    for (const session of snap.focus) {
      const { activity_date: date, mode, focused_seconds: seconds } = session
      if (mode === 'work' && date >= scaleStart && date < scaleEnd) {
        focusByDay.set(date, (focusByDay.get(date) ?? 0) + seconds / 60)
      }
    }
  }
  const plannedMinutes = snap.events.reduce((total, event) => {
    if (event.activity_kind !== 'study' || event.event_date < range.start || event.event_date >= range.end) return total
    const duration = (Date.parse(event.end_at) - Date.parse(event.start_at)) / 60_000
    return duration > 0 ? total + duration : total
  }, 0)
  const sleeping = (minutes: number | null) => minutes === null ? 'Missing' : durationLabel(minutes)
  const highlights = [
    { label: 'Tasks completed', value: taskProgress(results, range.start, range.end), previous: taskProgress(prior, priorStart, priorEnd), to: source('/todo', 'tasks') },
    { label: 'Sport sessions', value: results.sports.length, previous: prior.sports.length, to: source('/sports', 'sports') },
    { label: 'Average sleep', value: sleeping(results.averageSleep), previous: sleeping(prior.averageSleep), to: source('/sleep', 'sleep') },
  ]
  const calendarDate = period === 'Last week' ? addDays(day, -7) : day
  const calendarView = period === 'Year' ? 'year' : period === 'Month' ? 'month' : 'week'

  return <div className="momentum-page progress-page">
    <header className="momentum-page-header"><p className="momentum-kicker">{progressPeriodLabel(range.start, range.end, today.slice(0, 4))}</p><h1 className="momentum-title">Progress</h1></header>
    <div className="review-controls">
      <div className="momentum-segment review-weeks" role="group" aria-label="Review week">
        {WEEK_PERIODS.map((item) => <button type="button" key={item} aria-pressed={period === item} onClick={() => setPeriod(item)}>{item}</button>)}
      </div>
      <details className="review-options" open={showOptions} onToggle={(event) => setShowOptions(event.currentTarget.open)}>
        <summary>{WEEK_PERIODS.some((item) => period === item) ? 'Review options' : `Review options (${period})`}</summary>
        <div className="momentum-actions">
          <label>Review period <select value={period} onChange={(event) => setPeriod(event.target.value as Period)}>
            {PERIODS.map((item) => <option key={item}>{item}</option>)}
          </select></label>
          <label>Review date <input type="date" value={day} max={today} onChange={(event) => {
            const date = event.target.value
            if (validDay(date) && date <= today) setPeriod(period, date)
          }} /></label>
        </div>
      </details>
    </div>
    <div className="review-primary">
      <StudyFocus current={results} prior={prior} period={period} plannedMinutes={plannedMinutes}
        dailyMaximum={Math.max(0, ...focusByDay.values())} />
      <section className="momentum-card review-glance" aria-labelledby="review-glance-title">
        <h2 id="review-glance-title" className="momentum-heading">{SUMMARY_TITLE[period]}</h2>
        <div className="review-highlights">
          {highlights.map(({ label, value, previous, to }) => <Link key={label} className="review-highlight" to={to}>
            <strong>{label}</strong><span>{value}</span><small>{previous} in prior period</small>
          </Link>)}
        </div>
      </section>
    </div>
    <div className="review-calendar momentum-actions">
      <Link className="momentum-action secondary" to={`/program?${new URLSearchParams({ date: calendarDate, view: calendarView })}`}>
        <IconCalendar size={18} /> Open calendar
      </Link>
      <p className="muted">Charts use recorded focus sessions and sleep estimates. Missing sleep stays separate from zero activity.</p>
    </div>
    <div className="momentum-split">
      <section className="momentum-card stack" aria-label="Activity breakdown">
        <h2 className="momentum-heading">Activity breakdown</h2>
        <p className="muted">Compared with {dateRangeLabel(priorStart, priorEnd)} · {prefs.report_zone}</p>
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
