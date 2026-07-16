import { useState } from 'react'
import { AttachmentStrip } from '../../components/Attachments'
import { IconArchive, IconArrowRight, IconCalendar, IconCompass, IconPencil, IconRepeat, IconTrash } from '../../components/Icons'
import { TagChip } from '../../components/TagBits'
import { EmptyState } from '../../components/ui'
import { useToast } from '../../components/toast-context'
import { useData } from '../../data/data-context'
import { archivedIdeas, inboxIdeas } from '../../data/logic'
import type { Idea } from '../../data/types'
import { humanDate, todayKey } from '../../lib/dates'

function IdeaCard({ idea }: { idea: Idea }) {
  const { snap, updateIdea, convertIdea, addProject } = useData()
  const toast = useToast()
  const tag = idea.tag_id ? snap.tags.find((t) => t.id === idea.tag_id) : undefined
  const project = snap.projects.find((p) => p.idea_id === idea.id)

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(idea.content)
  const [panel, setPanel] = useState<'none' | 'task' | 'schedule'>('none')
  const [date, setDate] = useState(idea.scheduled_date ?? todayKey())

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
        {idea.scheduled_date ? (
          <span className="badge-chip" title={`On the calendar for ${humanDate(idea.scheduled_date)}`}>
            <IconCalendar size={12} /> {humanDate(idea.scheduled_date)}
          </span>
        ) : null}
        {idea.converted_task_id ? (
          <span className="badge-chip" title="A task copy is on the calendar">
            <IconArrowRight size={12} /> task
          </span>
        ) : null}
        {project ? (
          <span className="badge-chip" title={`Project: ${project.name}`}>
            <IconCompass size={12} /> project
          </span>
        ) : null}
      </div>

      <div className="idea-actions">
        <button
          type="button"
          className="btn small"
          onClick={() => setPanel((p) => (p === 'schedule' ? 'none' : 'schedule'))}
        >
          <IconCalendar size={14} /> {idea.scheduled_date ? 'Reschedule' : 'Schedule'}
        </button>
        {!idea.converted_task_id ? (
          <button type="button" className="btn small" onClick={() => setPanel((p) => (p === 'task' ? 'none' : 'task'))}>
            <IconArrowRight size={14} /> Task
          </button>
        ) : null}
        {!project ? (
          <button
            type="button"
            className="btn small"
            onClick={() => {
              addProject({ name: idea.content, tag_id: idea.tag_id, idea_id: idea.id })
              toast('Project created — shape it in Plan')
            }}
          >
            <IconCompass size={14} /> Project
          </button>
        ) : null}
        <span className="row-actions">
          <button type="button" className="icon-btn" aria-label="Edit idea" onClick={() => setEditing(true)}>
            <IconPencil size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Archive idea"
            onClick={() => {
              updateIdea(idea.id, { archived_at: new Date().toISOString() })
              toast('Archived — it’s safe in the archive')
            }}
          >
            <IconArchive size={16} />
          </button>
        </span>
      </div>

      {panel === 'task' ? (
        <form
          className="convert-row"
          onSubmit={(e) => {
            e.preventDefault()
            convertIdea(idea, date)
            setPanel('none')
            toast(`Task scheduled for ${humanDate(date)} — the idea stays here`)
          }}
        >
          <label>
            Task on
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <button type="submit" className="btn primary small">
            Create task
          </button>
        </form>
      ) : null}

      {panel === 'schedule' ? (
        <form
          className="convert-row"
          onSubmit={(e) => {
            e.preventDefault()
            updateIdea(idea.id, { scheduled_date: date })
            setPanel('none')
            toast(`On the calendar for ${humanDate(date)} — still an idea`)
          }}
        >
          <label>
            Show on calendar on
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <button type="submit" className="btn primary small">
            Save date
          </button>
          {idea.scheduled_date ? (
            <button
              type="button"
              className="btn small"
              onClick={() => {
                updateIdea(idea.id, { scheduled_date: null })
                setPanel('none')
              }}
            >
              Clear
            </button>
          ) : null}
        </form>
      ) : null}

      <AttachmentStrip parentType="idea" parentId={idea.id} />
    </li>
  )
}

function ArchivedCard({ idea }: { idea: Idea }) {
  const { snap, updateIdea, removeIdea } = useData()
  const tag = idea.tag_id ? snap.tags.find((t) => t.id === idea.tag_id) : undefined
  return (
    <li className="card idea-card archived">
      <p className="idea-content">{idea.content}</p>
      <div className="idea-meta">
        <span className="mono muted">{humanDate(idea.captured_date)}</span>
        {tag ? <TagChip tag={tag} /> : null}
        {idea.converted_task_id ? (
          <span className="badge-chip">
            <IconArrowRight size={12} /> task
          </span>
        ) : null}
        <span className="row-actions">
          <button type="button" className="btn small" onClick={() => updateIdea(idea.id, { archived_at: null })}>
            <IconRepeat size={14} /> Restore
          </button>
          <button
            type="button"
            className="icon-btn danger"
            aria-label="Delete idea forever"
            onClick={() => {
              if (window.confirm('Delete this idea forever? Its attachments go too.')) removeIdea(idea)
            }}
          >
            <IconTrash size={16} />
          </button>
        </span>
      </div>
    </li>
  )
}

export function Ideas() {
  const { snap } = useData()
  const [tab, setTab] = useState<'inbox' | 'archive'>('inbox')
  const inbox = inboxIdeas(snap.ideas)
  const archived = archivedIdeas(snap.ideas)

  return (
    <div className="page stack">
      <header className="page-head">
        <div>
          <p className="eyebrow mono">Inbox</p>
          <h1>Ideas</h1>
        </div>
        <div className="seg" role="tablist" aria-label="Ideas view">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'inbox'}
            className={`seg-btn${tab === 'inbox' ? ' active' : ''}`}
            onClick={() => setTab('inbox')}
          >
            Inbox {inbox.length > 0 ? <span className="mono">{inbox.length}</span> : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'archive'}
            className={`seg-btn${tab === 'archive' ? ' active' : ''}`}
            onClick={() => setTab('archive')}
          >
            Archive {archived.length > 0 ? <span className="mono">{archived.length}</span> : null}
          </button>
        </div>
      </header>

      {tab === 'inbox' ? (
        inbox.length === 0 ? (
          <EmptyState
            emoji="💡"
            title="Ideas land here."
            hint="Tap + anywhere to capture one. Schedule it, make it a task, or grow it into a project."
          />
        ) : (
          <ul className="stack idea-list">
            {inbox.map((i) => (
              <IdeaCard key={i.id} idea={i} />
            ))}
          </ul>
        )
      ) : archived.length === 0 ? (
        <EmptyState emoji="🗄️" title="Nothing archived yet." hint="Archived ideas stay findable here forever." />
      ) : (
        <ul className="stack idea-list">
          {archived.map((i) => (
            <ArchivedCard key={i.id} idea={i} />
          ))}
        </ul>
      )}
    </div>
  )
}
