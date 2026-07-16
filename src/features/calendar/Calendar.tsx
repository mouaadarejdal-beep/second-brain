import { useState } from 'react'
import { IconChevronLeft, IconChevronRight } from '../../components/Icons'
import { MonthGrid } from '../../components/MonthGrid'
import { TagDot } from '../../components/TagBits'
import { useData } from '../../data/data-context'
import { dayMarkers } from '../../data/logic'
import { humanDate, monthLabel, monthOf, parseKey, todayKey } from '../../lib/dates'
import { DayDetail } from './DayDetail'

export function Calendar() {
  const { snap } = useData()
  const today = todayKey()
  const [view, setView] = useState(() => monthOf(today))
  const [selected, setSelected] = useState<string | null>(null)

  function shift(delta: number) {
    setView((v) => {
      const m = v.month + delta
      if (m < 0) return { year: v.year - 1, month: 11 }
      if (m > 11) return { year: v.year + 1, month: 0 }
      return { ...v, month: m }
    })
  }

  return (
    <div className="page stack">
      <header className="page-head">
        <div>
          <p className="eyebrow mono">Month view</p>
          <h1>Calendar</h1>
        </div>
      </header>

      <section className="card">
        <header className="cal-nav">
          <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => shift(-1)}>
            <IconChevronLeft />
          </button>
          <h2 className="cal-title">{monthLabel(view.year, view.month)}</h2>
          <div className="cal-nav-right">
            <button type="button" className="btn small" onClick={() => setView(monthOf(today))}>
              Today
            </button>
            <button type="button" className="icon-btn" aria-label="Next month" onClick={() => shift(1)}>
              <IconChevronRight />
            </button>
          </div>
        </header>

        <MonthGrid
          year={view.year}
          month={view.month}
          renderDay={(key) => {
            const m = dayMarkers(snap.tasks, snap.ideas, key, snap.tags)
            const label = `${humanDate(key)}${m.count > 0 ? `, ${m.count} item${m.count === 1 ? '' : 's'}` : ', empty'}`
            return (
              <button
                type="button"
                className={`daycell${key === today ? ' is-today' : ''}${key < today ? ' is-past' : ''}`}
                aria-label={label}
                onClick={() => setSelected(key)}
              >
                <span className="dc-num mono">{parseKey(key).getDate()}</span>
                <span className="dc-dots">
                  {m.colors.map((c) => (
                    <TagDot key={c} color={c} size={6} />
                  ))}
                  {m.colors.length === 0 && m.count > 0 ? <TagDot color="var(--muted)" size={6} /> : null}
                  {m.extra > 0 ? <span className="dc-extra mono">+{m.extra}</span> : null}
                </span>
              </button>
            )
          }}
        />
      </section>

      <DayDetail date={selected} onClose={() => setSelected(null)} />
    </div>
  )
}
