import { useState } from 'react'
import { AttachmentStrip } from '../../components/Attachments'
import { IconArchive, IconArrowRight, IconCalendar, IconCompass, IconPencil, IconRepeat, IconTrash } from '../../components/Icons'
import { TagChip } from '../../components/TagBits'
import { EmptyState } from '../../components/ui'
import { useToast } from '../../components/toast-context'
import { useData } from '../../data/data-context'
import { allIdeas, todayIdeas } from '../../data/logic'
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

function ArchiveCard({ idea, today }: { idea: Idea; today: string }) {
  const { snap, updateIdea, removeIdea } = useData()
  const toast = useToast()
  const tag = idea.tag_id ? snap.tags.find((t) => t.id === idea.tag_id) : undefined
  const project = snap.projects.find((p) => p.idea_id === idea.id)
  const inToday = idea.captured_date === today && !idea.archived_at

  return (
    <li className={`card idea-card${inToday ? '' : ' archived'}`}>
      <p className="idea-content">{idea.content}</p>
      <div className="idea-meta">
        <span className="mono muted">{humanDate(idea.captured_date)}</span>
        {tag ? <TagChip tag={tag} /> : null}
        {idea.scheduled_date ? (
          <span className="badge-chip">
            <IconCalendar size={12} /> {humanDate(idea.scheduled_date)}
          </span>
        ) : null}
        {idea.converted_task_id ? (
          <span className="badge-chip">
            <IconArrowRight size={12} /> task
          </span>
        ) : null}
        {project ? (
          <span className="badge-chip">
            <IconCompass size={12} /> project
          </span>
        ) : null}
        <span className="row-actions">
          {!inToday ? (
            <button
              type="button"
              className="btn small"
              onClick={() => {
                updateIdea(idea.id, { captured_date: today, archived_at: null })
                toast('Back in today’s inbox')
              }}
            >
              <IconRepeat size={14} /> To today
            </button>
          ) : null}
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
  const [tab, setTab] = useState<'active' | 'archive'>('active')
  const today = todayKey()
  const active = todayIdeas(snap.ideas, today)
  const all = allIdeas(snap.ideas)

  return (
    <div className="page stack">
      <header className="page-head">
        <div>
          <p className="eyebrow mono">Capture</p>
          <h1>Ideas</h1>
        </div>
        <div className="seg" role="tablist" aria-label="Ideas view">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'active'}
            className={`seg-btn${tab === 'active' ? ' active' : ''}`}
            onClick={() => setTab('active')}
          >
            Active {active.length > 0 ? <span className="mono">{active.length}</span> : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'archive'}
            className={`seg-btn${tab === 'archive' ? ' active' : ''}`}
            onClick={() => setTab('archive')}
          >
            Archive {all.length > 0 ? <span className="mono">{all.length}</span> : null}
          </button>
        </div>
      </header>

      {tab === 'active' ? (
        active.length === 0 ? (
          <EmptyState
            emoji="💡"
            title="Nothing captured today."
            hint="Tap + anywhere to capture. Every idea you’ve ever written lives in Archive."
          />
        ) : (
          <ul className="stack idea-list">
            {active.map((i) => (
              <IdeaCard key={i.id} idea={i} />
            ))}
          </ul>
        )
      ) : all.length === 0 ? (
        <EmptyState emoji="🗄️" title="No ideas yet." hint="From your first capture on, everything is kept here." />
      ) : (
        <ul className="stack idea-list">
          {all.map((i) => (
            <ArchiveCard key={i.id} idea={i} today={today} />
          ))}
        </ul>
      )}
    </div>
  )
}
