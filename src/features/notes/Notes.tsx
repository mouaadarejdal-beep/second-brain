import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { IconPlus } from '../../components/Icons'
import { TagPicker } from '../../components/TagBits'
import { Sheet } from '../../components/ui'
import { useData } from '../../data/data-context'
import { noteTitle } from '../../data/notes'
import type { Note } from '../../data/types'
import { humanDate, validDay } from '../../lib/dates'
import { useCapture } from '../capture/capture-context'
import { TagManager } from '../settings/SettingsSheet'

function NoteEditor({ note, close }: { note: Note; close: () => void }) {
  const { execute } = useData()
  const [draft, setDraft] = useState(note)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const change = (patch: Partial<Note>) => setDraft((current) => ({ ...current, ...patch }))
  return <Sheet open onClose={() => { if (!pending) close() }} title="Edit note">
    <form className="momentum-form" onSubmit={async (event) => {
      event.preventDefault()
      if (pending) return
      if ((!draft.title.trim() && !draft.body.trim()) || !validDay(draft.note_date)) {
        setError('Add a title or note text and a valid date.')
        return
      }
      setPending(true)
      setError('')
      try {
        await execute({ kind: 'update', table: 'notes', id: note.id, patch: {
          title: draft.title.trim(), body: draft.body.trim(), note_date: draft.note_date,
          tag_id: draft.tag_id, updated_at: new Date().toISOString(),
        } })
        close()
      } catch { setError('Couldn’t save the note. Try again.') }
      finally { setPending(false) }
    }}>
      <label>Title<input value={draft.title} onChange={(event) => change({ title: event.target.value })} /></label>
      <label>Note text<textarea value={draft.body} onChange={(event) => change({ body: event.target.value })} /></label>
      <label>Date<input required type="date" value={draft.note_date} onChange={(event) => change({ note_date: event.target.value })} /></label>
      <TagPicker value={draft.tag_id} onChange={(tag_id) => change({ tag_id })} />
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="momentum-action" disabled={pending}>{pending ? 'Saving…' : 'Save note changes'}</button>
    </form>
  </Sheet>
}

export function Notes() {
  const { snap } = useData()
  const [query, setQuery] = useSearchParams()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [organizing, setOrganizing] = useState(false)
  const [editing, setEditing] = useState(false)
  const date = query.get('date')
  const requested = query.get('note')
  const capture = useCapture()
  const notes = snap.notes.filter((note) =>
    (!validDay(date) || note.note_date === date) &&
    (!category || (note.tag_id ?? 'uncategorized') === category) &&
    `${note.title} ${note.body}`.toLowerCase().includes(search.toLowerCase().trim()),
  ).sort((a, b) => b.note_date.localeCompare(a.note_date) || b.updated_at.localeCompare(a.updated_at))
  const chosen = requested ? snap.notes.find((note) => note.id === requested) : undefined

  return <div className="momentum-page">
    <header className="momentum-page-header"><p className="momentum-kicker">{validDay(date) ? humanDate(date) : 'Your writing'}</p>
      <h1 className="momentum-title">Notes</h1></header>
    <div className="momentum-actions">
      <button type="button" className="momentum-action" onClick={(event) => capture('note', validDay(date) ? date : undefined, undefined, event.currentTarget)}><IconPlus size={18} /> New note</button>
      <button type="button" className="momentum-action secondary" onClick={() => setOrganizing(true)}>Categories</button>
      <Link className="momentum-action secondary" to="/ideas">Ideas</Link>
      {validDay(date) && <Link className="btn" to="/notes">All dates</Link>}
    </div>
    <div className="momentum-split notes-layout" data-note-open={Boolean(chosen)}>
      <section className="momentum-card stack notes-list" aria-label="Note list">
        <div className="momentum-form momentum-fields">
          <label>Search notes<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
          <label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All categories</option><option value="uncategorized">Uncategorized</option>
            {snap.tags.map((tag) => <option key={tag.id} value={tag.id}>{tag.name}</option>)}
          </select></label>
        </div>
        {notes.length ? <ul className="momentum-task-list">{notes.map((note) => <li className="momentum-task" key={note.id}>
          <button type="button" className="momentum-task-title" aria-pressed={requested === note.id}
            onClick={() => { const next = new URLSearchParams(query); next.set('note', note.id); setQuery(next) }}>
            <strong>{noteTitle(note)}</strong><small>{humanDate(note.note_date)} · {snap.tags.find((tag) => tag.id === note.tag_id)?.name ?? 'Uncategorized'}</small>
          </button>
        </li>)}</ul> : <p className="muted">{search || category ? 'No matching notes.' : 'No notes for this view.'}</p>}
      </section>
      {chosen && <article className="momentum-card stack note-reading">
        <div className="momentum-actions">
          <button type="button" className="btn notes-back" onClick={() => {
            const next = new URLSearchParams(query)
            next.delete('note')
            setQuery(next)
          }}>Back to notes</button>
          <p className="momentum-kicker">{humanDate(chosen.note_date)}</p>
          <button type="button" className="btn" onClick={() => setEditing(true)}>Edit note</button>
        </div>
        <h2 className="momentum-heading">{noteTitle(chosen)}</h2>
        {chosen.body && <p className="note-body">{chosen.body}</p>}
        <Link to={`/program?date=${chosen.note_date}`}>Open in Program</Link>
      </article>}
    </div>
    {organizing && <Sheet open onClose={() => setOrganizing(false)} title="Note categories">
      <p className="muted">Categories are shared tags. Renaming one updates it wherever it’s used. Removing it moves its notes to Uncategorized.</p>
      <TagManager />
    </Sheet>}
    {editing && chosen && <NoteEditor key={chosen.id} note={chosen} close={() => setEditing(false)} />}
  </div>
}
