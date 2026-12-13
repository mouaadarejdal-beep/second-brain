import { useState } from 'react'
import { Link } from 'react-router-dom'
import { humanDate } from '../../lib/dates'
import { type activityBreakdown, CATEGORIES, LABELS, UNITS } from '../../data/progress'
import { durationLabel } from '../../data/sleep'
import type { ProgressCategory } from '../../data/types'

type Breakdown = ReturnType<typeof activityBreakdown>

export function ProgressTrend({ results, previous }: { results: Breakdown; previous: Breakdown }) {
  const [category, setCategory] = useState<ProgressCategory>('tasks')
  const priorDates = previous.dates
  const rows = results.dates.map((date, index) => ({
    date,
    current: results.byDay.get(date)?.[category] ?? null,
    prior: previous.byDay.get(priorDates[index])?.[category] ?? null,
  }))
  const max = Math.max(1, ...rows.flatMap((row) => [row.current ?? 0, row.prior ?? 0]))
  const describe = (value: number | null) => value === null ? 'Missing'
    : category === 'sleep' ? durationLabel(value * 60) : `${Number(value.toFixed(1))} ${UNITS[category]}`

  return <section className="momentum-card progress-trend stack">
    <header className="momentum-actions">
      <h2 className="momentum-heading">Activity by day</h2>
      <label>Measure <select value={category} onChange={(event) => setCategory(event.target.value as ProgressCategory)}>
        {CATEGORIES.map((item) => <option key={item} value={item}>{LABELS[item]}</option>)}
      </select></label>
    </header>
    <p className="muted">{LABELS[category]} in {UNITS[category]} · solid bars show the selected period and outlined bars show the prior period.</p>
    <ol className="activity-chart">
      {rows.map(({ date, current, prior }) => <li key={date}>
        <Link className="activity-chart-day" to={`/program?date=${date}`}
          aria-label={`${humanDate(date)}. Selected period: ${describe(current)}. Prior period: ${describe(prior)}.`}>
          <span className="activity-chart-bars" aria-hidden="true">
            <i className={current === null ? 'missing' : ''} style={{ height: `${100 * (current ?? 0) / max}%` }} />
            <i className={prior === null ? 'missing prior' : 'prior'} style={{ height: `${100 * (prior ?? 0) / max}%` }} />
          </span>
          <small>{date.slice(-2)}</small>
        </Link>
      </li>)}
    </ol>
    <details><summary>Chart values</summary>
      <table className="activity-values">
        <thead><tr><th scope="col">Day</th><th scope="col">Selected period</th><th scope="col">Prior period</th></tr></thead>
        <tbody>{rows.map(({ date, current, prior }, index) => <tr key={date}>
          <th scope="row"><Link to={`/program?date=${date}`}>{humanDate(date)}</Link></th>
          <td>{describe(current)}</td><td>{describe(prior)}{priorDates[index] && <small> · {humanDate(priorDates[index])}</small>}</td>
        </tr>)}</tbody>
      </table>
    </details>
  </section>
}
