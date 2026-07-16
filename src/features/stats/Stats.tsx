import { IconFlame } from '../../components/Icons'
import { TagDot } from '../../components/TagBits'
import { EmptyState } from '../../components/ui'
import { useData } from '../../data/data-context'
import { bestStreak, currentStreak, moodCounts, reflectedSet, tagStats } from '../../data/logic'
import { MOODS } from '../../data/types'
import { addDays, todayKey } from '../../lib/dates'

export function Stats() {
  const { snap } = useData()
  const today = todayKey()
  const reflected = reflectedSet(snap.logs)
  const streak = currentStreak(reflected, today)
  const best = bestStreak(reflected)

  const weekStart = addDays(today, -6)
  const doneThisWeek = snap.tasks.filter((t) => t.done && t.scheduled_date >= weekStart && t.scheduled_date <= today).length

  const ideasTotal = snap.ideas.length
  const converted = snap.ideas.filter((i) => i.converted_task_id).length
  const conversion = ideasTotal > 0 ? Math.round((converted / ideasTotal) * 100) : null

  const moods = moodCounts(snap.logs)
  const moodMax = Math.max(1, ...MOODS.map((m) => moods[m.value]))
  const moodTotal = MOODS.reduce((sum, m) => sum + moods[m.value], 0)

  const perTag = tagStats(snap.tasks, snap.tags)

  const nothingYet = snap.tasks.length === 0 && ideasTotal === 0 && moodTotal === 0

  return (
    <div className="page stack">
      <header className="page-head">
        <div>
          <p className="eyebrow mono">Trends</p>
          <h1>Stats</h1>
        </div>
      </header>

      {nothingYet ? (
        <EmptyState emoji="📈" title="Nothing to chart yet." hint="Add tasks, capture ideas, and log evenings — numbers grow here." />
      ) : (
        <>
          <div className="stat-grid">
            <div className="card stat">
              <span className="stat-label muted">Current streak</span>
              <span className="stat-num mono">
                {streak} <IconFlame size={20} />
              </span>
            </div>
            <div className="card stat">
              <span className="stat-label muted">Best streak</span>
              <span className="stat-num mono">{best}</span>
            </div>
            <div className="card stat">
              <span className="stat-label muted">Done · last 7 days</span>
              <span className="stat-num mono">{doneThisWeek}</span>
            </div>
            <div className="card stat">
              <span className="stat-label muted">Ideas → tasks</span>
              <span className="stat-num mono">{conversion === null ? '—' : `${conversion}%`}</span>
            </div>
          </div>

          <section className="card">
            <header className="card-head">
              <h2>Mood</h2>
              <span className="mono muted">{moodTotal} night{moodTotal === 1 ? '' : 's'}</span>
            </header>
            {moodTotal === 0 ? (
              <p className="muted">No reflections yet — the night card appears on Home after 8pm.</p>
            ) : (
              <ul className="mood-bars">
                {MOODS.map((m) => (
                  <li key={m.value}>
                    <span className="mood-bar-label">
                      <span aria-hidden="true">{m.emoji}</span> {m.label}
                    </span>
                    <span className="bar">
                      <i style={{ width: `${(moods[m.value] / moodMax) * 100}%` }} />
                    </span>
                    <span className="mono muted">{moods[m.value]}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <header className="card-head">
              <h2>By tag</h2>
            </header>
            {perTag.length === 0 ? (
              <p className="muted">No tagged tasks yet. Tags color the calendar and group your work here.</p>
            ) : (
              <ul className="mood-bars">
                {perTag.map(({ tag, done, total }) => (
                  <li key={tag.id}>
                    <span className="mood-bar-label">
                      <TagDot color={tag.color} /> {tag.name}
                    </span>
                    <span className="bar">
                      <i style={{ width: `${(done / total) * 100}%`, background: tag.color }} />
                    </span>
                    <span className="mono muted">
                      {done}/{total}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
