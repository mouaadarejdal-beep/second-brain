import { useState } from 'react'
import { AttachmentStrip } from '../../components/Attachments'
import { IconArrowRight, IconPencil, IconTrash } from '../../components/Icons'
import { TagChip } from '../../components/TagBits'
import { EmptyState } from '../../components/ui'
import { useToast } from '../../components/toast-context'
import { useData } from '../../data/data-context'
import { inboxIdeas } from '../../data/logic'
import type { Idea } from '../../data/types'
import { humanDate, todayKey } from '../../lib/dates'

function IdeaCard({ idea }: { idea: Idea }) {
  const { snap, updateIdea, removeIdea, convertIdea } = useData()
  const toast = useToast()
  const tag = idea.tag_id ? snap.tags.find((t) => t.id === idea.tag_id) : undefined

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(idea.content)
  const [converting, setConverting] = useState(false)
  const [date, setDate] = useState(todayKey())

  function commitEdit() {
    const clean = draft.trim()
    if (clean && clean !== idea.content) updateIdea(idea.id, { content: clean })
    setEditing(false)
  }

  return (
    <li className="card idea-card">
      {editing ? (
        <textarea
          className="idea-edit"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) commitEdit()
            if (e.key === 'Escape') setEditing(false)
          }}
          autoFocus
        />
      ) : (
        <p className="idea-content">{idea.content}</p>
      )}

      <div className="idea-meta">
        <span className="mono muted">{humanDate(idea.captured_date)}</span>
        {tag ? <TagChip tag={tag} /> : null}
        <span className="row-actions">
          <button type="button" className="btn small" onClick={() => setConverting((v) => !v)}>
            <IconArrowRight size={14} /> Task
          </button>
          <button type="button" className="icon-btn" aria-label="Edit idea" onClick={() => setEditing(true)}>
            <IconPencil size={16} />
          </button>
          <button type="button" className="icon-btn danger" aria-label="Delete idea" onClick={() => removeIdea(idea)}>
            <IconTrash size={16} />
          </button>
        </span>
      </div>

      {converting ? (
        <form
          className="convert-row"
          onSubmit={(e) => {
            e.preventDefault()
            convertIdea(idea, date)
            toast(`Task scheduled for ${humanDate(date)}`)
          }}
        >
          <label>
            Schedule for
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <button type="submit" className="btn primary small">
            Schedule
          </button>
        </form>
      ) : null}

      <AttachmentStrip parentType="idea" parentId={idea.id} />
    </li>
  )
}

export function Ideas() {
  const { snap } = useData()
  const ideas = inboxIdeas(snap.ideas)

  return (
    <div className="page stack">
      <header className="page-head">
        <div>
          <p className="eyebrow mono">Inbox</p>
          <h1>Ideas</h1>
        </div>
        {ideas.length > 0 ? <span className="count-chip mono">{ideas.length}</span> : null}
      </header>

      {ideas.length === 0 ? (
        <EmptyState emoji="💡" title="Ideas land here." hint="Tap + anywhere to capture one. Convert it to a task when it's ready." />
      ) : (
        <ul className="stack idea-list">
          {ideas.map((i) => (
            <IdeaCard key={i.id} idea={i} />
          ))}
        </ul>
      )}
    </div>
  )
}
