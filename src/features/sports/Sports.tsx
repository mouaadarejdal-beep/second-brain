import { reviewSelection } from '../../data/progress'
import { ReviewFilter } from '../progress/ReviewFilter'
import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { IconFlame, IconPlus } from '../../components/Icons'
import { useToast } from '../../components/toast-context'
import { Sheet } from '../../components/ui'
import { useData } from '../../data/data-context'
import type { SportSession, SportType } from '../../data/types'
import { humanDate, todayKey, validDay } from '../../lib/dates'
import { uid } from '../../lib/ids'

const ICONS = { football: '⚽', gym: '🏋', run: '🏃', bike: '🚲', other: '◆' }
const PRESETS = ['football', 'gym'] as const
const PRESET_LABEL = { football: 'Football', gym: 'Gym' }

function SportEditor({ sport, close }: { sport?: SportType; close: () => void }) {
  const { execute } = useData()
  const [id] = useState(() => sport?.id ?? uid())
  const [name, setName] = useState(sport?.name ?? '')
  const [icon, setIcon] = useState<SportType['icon_key']>(sport?.icon_key ?? 'other')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function save(archive: boolean) {
    if (pending || !name.trim()) return
    const now = new Date().toISOString()
    setPending(true)
    setError('')
    try {
      await execute(sport
        ? { kind: 'update', table: 'sportTypes', id, patch: { name: name.trim(), icon_key: icon, archived_at: archive ? now : null } }
        : { kind: 'insertOnce', table: 'sportTypes', row: { id, name: name.trim(), icon_key: icon, preset: null, archived_at: null, created_at: now } })
      close()
    } catch { setError('Couldn’t save this sport. Try again.') }
    finally { setPending(false) }
  }
  return <Sheet open title={sport ? 'Edit sport' : 'New sport'} onClose={() => { if (!pending) close() }}>
    <form className="momentum-form" onSubmit={(event) => { event.preventDefault(); void save(false) }}>
      <label>Sport name<input value={name} required onChange={(event) => setName(event.target.value)} /></label>
      <label>Icon<select value={icon} onChange={(event) => setIcon(event.target.value as SportType['icon_key'])}>
        {Object.entries(ICONS).map(([id, symbol]) => <option key={id} value={id}>{symbol} {id}</option>)}
      </select></label>
      {error && <p role="alert">{error}</p>}
      <button className="momentum-action" type="submit" disabled={pending}>Save sport</button>
      {sport && !sport.archived_at && <button className="btn" type="button" disabled={pending} onClick={() => { void save(true) }}>Archive sport</button>}
    </form>
  </Sheet>
}

function SessionEditor({ session, close }: { session: SportSession; close: () => void }) {
  const { execute } = useData()
  const [date, setDate] = useState(session.sport_date)
  const [minutes, setMinutes] = useState(session.duration_minutes?.toString() ?? '')
  const [notes, setNotes] = useState(session.notes ?? '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  return <Sheet open title="Edit sports session" onClose={() => { if (!pending) close() }}>
    <form className="momentum-form" onSubmit={async (event) => {
      event.preventDefault()
      if (pending || !validDay(date)) return
      setPending(true)
      setError('')
      try {
        await execute({ kind: 'update', table: 'sports', id: session.id, patch: {
          sport_date: date, duration_minutes: minutes ? Number(minutes) : null, notes: notes.trim() || null,
        } })
        close()
      } catch { setError('Couldn’t save the session. Try again.') }
      finally { setPending(false) }
    }}>
      <label>Date<input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label>
      <label>Minutes (optional)<input type="number" min="1" max="1440" value={minutes} onChange={(event) => setMinutes(event.target.value)} /></label>
      <label>Notes<textarea value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="momentum-action" disabled={pending}>Save session</button>
    </form>
  </Sheet>
}

export function Sports() {
  const { snap, execute } = useData()
  const toast = useToast()
  const [query] = useSearchParams()
  const sourceDate = query.get('date')
  const [day, setDay] = useState(validDay(sourceDate) ? sourceDate : todayKey())
  const [editing, setEditing] = useState<SportType | 'new' | null>(null)
  const [session, setSession] = useState<SportSession | null>(null)
  const [latestLogId, setLatestLogId] = useState('')
  const latestLog = snap.sports.find((item) => item.id === latestLogId)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const job = useRef<{ row: SportSession; type?: SportType } | null>(null)

  async function saveLog(record: { row: SportSession; type?: SportType }) {
    if (pending) return
    setPending(true)
    setError('')
    job.current = record
    try {
      await execute({ kind: 'logSport', ...record })
      job.current = null
      setLatestLogId(record.row.id)
      toast('Sport logged', { label: 'Undo', run: () => {
        void execute({ kind: 'remove', table: 'sports', id: record.row.id }).then(() => toast('Log removed'))
          .catch(() => toast('Couldn’t undo the log.'))
      } })
    } catch { setError('Couldn’t log this session. Try again.') }
    finally { setPending(false) }
  }

  function logSport(sport?: SportType, preset?: (typeof PRESETS)[number]) {
    if (pending || !validDay(day)) return
    const now = new Date().toISOString()
    const type = sport ?? (preset ? {
      id: uid(), name: PRESET_LABEL[preset], icon_key: preset, preset, archived_at: null, created_at: now,
    } : undefined)
    if (!type) return
    void saveLog({ row: { id: uid(), sport_type_id: type.id, sport_date: day, duration_minutes: null, notes: null, created_at: now }, type: preset ? type : undefined })
  }

  const review = reviewSelection(query, snap, 'sports')
  const history = (review?.records.sports ?? snap.sports).filter((item) => !validDay(sourceDate) || item.sport_date === sourceDate)
    .sort((a, b) => b.sport_date.localeCompare(a.sport_date) || b.created_at.localeCompare(a.created_at))
  return <div className="momentum-page">
    <header className="momentum-page-header"><p className="momentum-kicker">Movement log</p><h1 className="momentum-title">Sports</h1></header>
    <div className="momentum-split">
      <section className="momentum-card stack">
        <h2 className="momentum-heading">Quick log</h2>
        <label className="momentum-form">Log date<input type="date" value={day} onChange={(event) => setDay(event.target.value)} /></label>
        <div className="momentum-actions">
          {PRESETS.filter((preset) => !snap.sportTypes.some((item) => item.preset === preset)).map((preset) =>
            <button type="button" className="momentum-action secondary" key={preset} disabled={pending}
              onClick={() => logSport(undefined, preset)}>{ICONS[preset]} {PRESET_LABEL[preset]}</button>)}
          {snap.sportTypes.filter((sport) => !sport.archived_at).map((sport) => <button type="button" key={sport.id}
            className="momentum-action secondary" disabled={pending} onClick={() => logSport(sport)}>{ICONS[sport.icon_key]} {sport.name}</button>)}
          <button type="button" className="momentum-action" onClick={() => setEditing('new')}><IconPlus size={18} /> Add sport</button>
        </div>
        {latestLog && <button type="button" className="btn" onClick={() => setSession(latestLog)}>Edit details</button>}
        {error && <div role="alert">{error} <button type="button" className="btn" onClick={() => { if (job.current) void saveLog(job.current) }}>Retry log</button></div>}
        {snap.sportTypes.length > 0 && <div className="momentum-actions">
          {snap.sportTypes.map((sport) => <button type="button" className="btn" key={sport.id} onClick={() => setEditing(sport)}>
            {sport.archived_at ? 'Restore' : 'Edit'} {sport.name}
          </button>)}
        </div>}
      </section>
      <section className="momentum-card stack">
        <h2 className="momentum-heading">History</h2>
        <ReviewFilter review={review} clear="/sports" />
        {validDay(sourceDate) && <Link to="/sports">All sports history</Link>}
        {history.length ? <ul className="momentum-task-list">{history.map((item) => {
          const type = snap.sportTypes.find((sport) => sport.id === item.sport_type_id)
          return <li className="momentum-task" key={item.id}>
            <IconFlame size={18} />
            <button type="button" className="momentum-task-title" onClick={() => setSession(item)}>
              <strong>{type?.name ?? 'Sport session'}</strong>
              <small>{humanDate(item.sport_date)}{item.duration_minutes === null ? '' : ` · ${item.duration_minutes} min`}</small>
              {item.notes && <span>{item.notes}</span>}
            </button>
          </li>
        })}</ul> : <p className="muted">No sports sessions for this view.</p>}
      </section>
    </div>
    {editing && <SportEditor sport={editing === 'new' ? undefined : editing} close={() => setEditing(null)} />}
    {session && <SessionEditor session={session} close={() => setSession(null)} />}
  </div>
}
