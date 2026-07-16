import type { ReactNode } from 'react'
import { monthMatrix, weekdayLabels } from '../lib/dates'

/**
 * Month layout primitive shared by Home's chain heatmap and the Calendar —
 * layout only; each consumer renders its own day cells.
 */
export function MonthGrid({
  year,
  month,
  renderDay,
}: {
  year: number
  month: number
  renderDay: (key: string) => ReactNode
}) {
  const rows = monthMatrix(year, month)
  return (
    <div className="monthgrid">
      <div className="mg-head" aria-hidden="true">
        {weekdayLabels().map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      {rows.map((row, i) => (
        <div className="mg-row" key={i}>
          {row.map((key, j) => (
            <div className="mg-cell" key={key ?? `blank-${i}-${j}`}>
              {key ? renderDay(key) : null}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
