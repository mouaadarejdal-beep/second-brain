import { useState } from 'react'
import type { FormEvent } from 'react'
import { AttachmentTile } from '../../components/Attachments'
import { IconCheck } from '../../components/Icons'
import { Ring } from '../../components/Ring'
import { TagChip, TagDot } from '../../components/TagBits'
import { Sheet } from '../../components/ui'
import { useData } from '../../data/data-context'
import { attachmentsForDay, completionFor, ideasForDay, logFor, tasksOn } from '../../data/logic'
import { MOODS } from '../../data/types'
import { humanDate, todayKey } from '../../lib/dates'

function AddTaskInline({ date }: { date: string }) {
  const { snap, addTask } = useData()
  const [title, setTitle] = useState('')
  const [tagId, setTagId] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    addTask({ title, scheduled_date: date, tag_id: tagId || null })
    setTitle('')
  }

  return (
    <form className="quickadd" onSubmit={submit}>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a task for this day…"
        aria-label="Add a task for this day"
      />
      <select value={tagId} onChange={(e) => setTagId(e.target.value)} aria-label="Tag for the new task">
        <option value="">No tag</option>
        {snap.tags.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      <button type="submit" className="btn primary" disabled={!title.trim()}>
        Add
      </button>
    </form>
  )
}

/** Everything tied to one date: tasks, ideas, mood, completion, files. */
export function DayDetail({ date, onClose }: { date: string | null; onClose: () => void }) {
  const { snap, toggleTask, saveMood } = useData()
  const today = todayKey()

  if (!date) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>

  const comp = completionFor(snap.tasks, date)
  const tasks = tasksOn(snap.tasks, date)
  const ideas = ideasForDay(snap.ideas, date)
  const log = logFor(snap.logs, date)
  const files = attachmentsForDay(snap.attachments, snap.tasks, snap.ideas, date)
  const isFuture = date > today

  return (
    <Sheet open onClose={onClose} title={humanDate(date)}>
      <div className="day-summary">
        <Ring pct={comp.pct} size={72} stroke={7}>
          <span className="mono day-pct">{comp.pct === null ? '—' : `${comp.pct}%`}</span>
        </Ring>
        <div>
          <p className="mono muted">{comp.total === 0 ? 'No tasks' : `${comp.done} of ${comp.total} tasks done`}</p>
          {isFuture ? (
            <p className="muted">Plan ahead — tasks land in Today when this day arrives.</p>
          ) : (
            <div className="mood-inline" role="radiogroup" aria-label="Mood for this day">
              {MOODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  role="radio"
                  aria-checked={log?.mood === m.value}
                  className={`mood-mini${log?.mood === m.value ? ' active' : ''}`}
                  title={m.label}
                  onClick={() => saveMood(date, m.value)}
                >
                  <span aria-hidden="true">{m.emoji}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <section className="day-section">
        <h3>Tasks</h3>
        <AddTaskInline date={date} />
        {tasks.length === 0 ? (
          <p className="muted">{isFuture ? 'Nothing planned yet.' : 'Nothing was scheduled.'}</p>
        ) : (
          <ul className="task-list">
            {tasks.map((t) => {
              const tag = t.tag_id ? snap.tags.find((x) => x.id === t.tag_id) : undefined
              return (
                <li key={t.id} className={`task-row${t.done ? ' done' : ''}`}>
                  <div className="task-main">
                    <button
                      type="button"
                      className="checkbox"
                      role="checkbox"
                      aria-checked={t.done}
                      aria-label={t.title}
                      onClick={() => toggleTask(t)}
                    >
                      {t.done ? <IconCheck size={14} /> : null}
                    </button>
                    <span className="task-title">{t.title}</span>
                    {tag ? <TagDot color={tag.color} /> : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="day-section">
        <h3>Ideas</h3>
        {ideas.length === 0 ? (
          <p className="muted">None this day.</p>
        ) : (
          <ul className="day-ideas">
            {ideas.map((i) => {
              const tag = i.tag_id ? snap.tags.find((x) => x.id === i.tag_id) : undefined
              return (
                <li key={i.id}>
                  <span className="mark-idea" style={tag ? { borderColor: tag.color } : undefined} aria-hidden="true" />
                  <span>{i.content}</span>
                  {tag ? <TagChip tag={tag} /> : null}
                  <span className="muted small">{i.scheduled_date === date ? 'planned' : 'captured'}</span>
                  {i.converted_task_id ? <span className="muted small">· → task</span> : null}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="day-section">
        <h3>Files</h3>
        {files.length === 0 ? (
          <p className="muted">No files attached to this day’s items.</p>
        ) : (
          <div className="atts">
            {files.map(({ att, label }) => (
              <AttachmentTile key={att.id} att={att} label={label} />
            ))}
          </div>
        )}
      </section>
    </Sheet>
  )
}
