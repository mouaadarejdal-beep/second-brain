// The one calendar: month navigation, completion heat, distinct markers for
// tasks (filled dots) vs ideas (hollow rings), reflection corner-dot, and a
// tap-through to the full Day Detail (including planning future days).

import { useState } from 'react'
import { IconChevronLeft, IconChevronRight } from '../../components/Icons'
import { MonthGrid } from '../../components/MonthGrid'
import { useData } from '../../data/data-context'
import { completionFor, dayItemMarkers, reflectedSet } from '../../data/logic'
import { humanDate, monthLabel, monthOf, parseKey } from '../../lib/dates'
import { DayDetail } from '../calendar/DayDetail'

export function HomeCalendar({ today }: { today: string }) {
  const { snap } = useData()
  const [view, setView] = useState(() => monthOf(today))
  const [selected, setSelected] = useState<string | null>(null)
  const reflected = reflectedSet(snap.logs)

  function shift(delta: number) {
    setView((v) => {
      const m = v.month + delta
      if (m < 0) return { year: v.year - 1, month: 11 }
      if (m > 11) return { year: v.year + 1, month: 0 }
      return { ...v, month: m }
    })
  }

  return (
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
          const comp = completionFor(snap.tasks, key)
          const m = dayItemMarkers(snap.tasks, snap.ideas, key, snap.tags)
          const hasReflection = reflected.has(key)
          const label =
            `${humanDate(key)} — ${comp.pct === null ? 'no tasks' : `${comp.pct}% done`}` +
            `${m.tasks.count ? `, ${m.tasks.count} task${m.tasks.count === 1 ? '' : 's'}` : ''}` +
            `${m.ideas.count ? `, ${m.ideas.count} idea${m.ideas.count === 1 ? '' : 's'}` : ''}` +
            `${hasReflection ? ', reflected' : ''}`
          return (
            <button
              type="button"
              className={`cal-cell${key === today ? ' is-today' : ''}`}
              style={
                comp.pct !== null
                  ? { background: `color-mix(in srgb, var(--flame) ${12 + Math.round(comp.pct * 0.5)}%, transparent)` }
                  : undefined
              }
              aria-label={label}
              title={label}
              onClick={() => setSelected(key)}
            >
              <span className="dc-num mono">{parseKey(key).getDate()}</span>
              <span className="dc-dots">
                {m.tasks.colors.map((c) => (
                  <i key={`t${c}`} className="mark-task" style={{ background: c }} />
                ))}
                {m.tasks.extra > 0 ? <span className="dc-extra mono">+{m.tasks.extra}</span> : null}
              </span>
              <span className="dc-dots">
                {m.ideas.colors.map((c) => (
                  <i key={`i${c}`} className="mark-idea" style={{ borderColor: c }} />
                ))}
                {m.ideas.extra > 0 ? <span className="dc-extra mono">+{m.ideas.extra}</span> : null}
              </span>
              {hasReflection ? <i className="cal-reflect" /> : null}
            </button>
          )
        }}
      />

      <p className="legend muted">
        <span className="legend-swatch" /> completion · <i className="mark-task inline" /> tasks ·{' '}
        <i className="mark-idea inline" /> ideas · <i className="cal-reflect inline" /> reflected
      </p>

      <DayDetail date={selected} onClose={() => setSelected(null)} />
    </section>
  )
}
