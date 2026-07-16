// Morning routines: a template list that materializes into editable tasks
// every day. The section shows today's instances; "Manage" edits the template.

import { useState } from 'react'
import type { FormEvent } from 'react'
import { IconGear, IconTrash } from '../../components/Icons'
import { TagDot } from '../../components/TagBits'
import { useData } from '../../data/data-context'

export function RoutineManager() {
  const { snap, addRoutine, updateRoutine, removeRoutine } = useData()
  const [title, setTitle] = useState('')
  const [tagId, setTagId] = useState('')

  function create(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    addRoutine(title, tagId || null)
    setTitle('')
  }

  return (
    <div className="routine-manager">
      {snap.routines.length === 0 ? (
        <p className="muted small">No routines yet. Add the things you do every morning.</p>
      ) : (
        snap.routines.map((r) => {
          const tag = r.tag_id ? snap.tags.find((t) => t.id === r.tag_id) : undefined
          return (
            <div key={r.id} className={`tag-row${r.active ? '' : ' inactive'}`}>
              {tag ? <TagDot color={tag.color} /> : <TagDot color="var(--line)" />}
              <input
                defaultValue={r.title}
                aria-label={`Rename routine ${r.title}`}
                onBlur={(e) => {
                  const clean = e.target.value.trim()
                  if (clean && clean !== r.title) updateRoutine(r.id, { title: clean })
                }}
              />
              <label className="pause-toggle">
                <input
                  type="checkbox"
                  checked={r.active}
                  onChange={(e) => updateRoutine(r.id, { active: e.target.checked })}
                />
                <span className="small">{r.active ? 'On' : 'Paused'}</span>
              </label>
              <button
                type="button"
                className="icon-btn danger"
                aria-label={`Delete routine ${r.title}`}
                onClick={() => {
                  if (window.confirm(`Delete routine "${r.title}"? Today's copy stays as a normal task.`))
                    removeRoutine(r.id)
                }}
              >
                <IconTrash size={16} />
              </button>
            </div>
          )
        })
      )}

      <form className="tag-row new" onSubmit={create}>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New routine…"
          aria-label="New routine"
        />
        <select value={tagId} onChange={(e) => setTagId(e.target.value)} aria-label="Tag for the new routine">
          <option value="">No tag</option>
          {snap.tags.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button type="submit" className="btn small" disabled={!title.trim()}>
          Add
        </button>
      </form>
    </div>
  )
}

export function ManageRoutinesButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={`btn small${open ? ' active' : ''}`}
      aria-label="Manage routines"
      aria-expanded={open}
      onClick={onToggle}
    >
      <IconGear size={14} /> Manage
    </button>
  )
}
