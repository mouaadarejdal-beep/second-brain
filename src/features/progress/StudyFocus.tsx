import { Link } from 'react-router-dom'
import { humanDate, parseKey, weekStart } from '../../lib/dates'
import { useContentTransition } from '../../lib/use-content-transition'
import type { activityBreakdown, Period } from '../../data/progress'

type Activity = ReturnType<typeof activityBreakdown>

function chartPoints(activity: Activity, period: Period) {
  const points = new Map<string, { date: string; label: string; description: string; minutes: number }>()
  for (const date of activity.dates) {
    const key = period === 'Year' ? `${date.slice(0, 7)}-01` : period === 'Month' ? weekStart(date) : date
    const minutes = activity.byDay.get(date)?.study ?? 0
    const point = points.get(key)
    if (point) {
      point.minutes += minutes
      continue
    }
    const label = period === 'Year' ? parseKey(date).toLocaleDateString(undefined, { month: 'narrow' })
      : period === 'Month' ? String(parseKey(date).getDate())
      : parseKey(date).toLocaleDateString(undefined, { weekday: 'narrow' })
    const description = period === 'Year' ? parseKey(date).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      : period === 'Month' ? `Week of ${humanDate(key)}` : humanDate(date)
    points.set(key, { date, label, description, minutes })
  }
  return [...points.values()]
}

export function StudyFocus({ current, prior, period, plannedMinutes, dailyMaximum }: {
  current: Activity; prior: Activity; period: Period; plannedMinutes: number; dailyMaximum: number
}) {
  const points = chartPoints(current, period)
  const aggregate = period === 'Month' || period === 'Year'
  const chartGroup = aggregate ? period : 'daily'
  const chart = useContentTransition<HTMLOListElement>(chartGroup, 200)
  const peak = aggregate ? Math.max(...points.map((point) => point.minutes), ...chartPoints(prior, period).map((point) => point.minutes)) : dailyMaximum
  const scale = Math.max(30, Math.ceil(peak / 30) * 30)
  const total = Number(current.minutes.toFixed(1))
  const delta = Number((current.minutes - prior.minutes).toFixed(1))
  const chartLabel = period === 'Year' ? 'Focus minutes by month' : period === 'Month' ? 'Focus minutes by week' : 'Daily focus minutes'

  return <section className="review-focus" aria-labelledby="review-focus-title">
    <h2 id="review-focus-title" className="review-focus-title">Study Focus</h2>
    <p className="review-focus-total" aria-live="polite">{total} min</p>
    <p className="review-focus-context">
      {plannedMinutes > 0 && <>{Number(plannedMinutes.toFixed(1))} min planned · </>}
      {current.focus.length || prior.focus.length ? <>{delta > 0 ? '+' : ''}{delta} min vs prior period</> : 'No focus sessions recorded'}
    </p>
    <figure className="review-focus-chart" aria-label={chartLabel}>
      <div className="review-chart-axis" aria-hidden="true"><span>{scale}</span><span>{scale / 2}</span><span>0</span></div>
      <ol ref={chart} className="review-chart-points" key={chartGroup}>
        {points.map(({ date, label, description, minutes }, index) => {
          const detail = `${description}: ${Number(minutes.toFixed(1))} min`
          return <li key={index}>
            <Link className="review-chart-point" to={`/program?date=${date}${period === 'Year' ? '&view=month' : ''}`} aria-label={detail} title={detail}>
              <span className="review-chart-column" aria-hidden="true"><span style={{ height: `${100 * minutes / scale}%` }} /></span>
              <span aria-hidden="true">{label}</span>
            </Link>
          </li>
        })}
      </ol>
    </figure>
  </section>
}
