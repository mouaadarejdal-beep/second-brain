// Planning: turn ideas into projects, break projects into steps, push steps
// onto the calendar as tasks. History keeps every finished/archived project.

import { useState } from 'react'
import type { FormEvent } from 'react'
import { IconArchive, IconCalendar, IconCheck, IconPencil, IconPlus, IconRepeat, IconTrash } from '../../components/Icons'
import { TagDot } from '../../components/TagBits'
import { EmptyState } from '../../components/ui'
import { useToast } from '../../components/toast-context'
import { useData } from '../../data/data-context'
import { activeProjects, allProjects, projectProgress, projectSteps } from '../../data/logic'
import type { Project, ProjectStep } from '../../data/types'
import { humanDate, todayKey } from '../../lib/dates'

function StepRow({ step, project }: { step: ProjectStep; project: Project }) {
  const { updateStep, removeStep, addTask } = useData()
  const toast = useToast()
  const [scheduling, setScheduling] = useState(false)
  const [date, setDate] = useState(todayKey())

  return (
    <li className={`task-row${step.done ? ' done' : ''}`}>
      <div className="task-main">
        <button
          type="button"
          className="checkbox"
          role="checkbox"
          aria-checked={step.done}
          aria-label={step.title}
          onClick={() => updateStep(step.id, { done: !step.done })}
        >
          {step.done ? <IconCheck size={14} /> : null}
        </button>
        <span className="task-title">{step.title}</span>
        <span className="row-actions">
          <button
            type="button"
            className="icon-btn"
            aria-label={`Schedule step: ${step.title}`}
            title="Put this step on the calendar as a task"
            onClick={() => setScheduling((v) => !v)}
          >
            <IconCalendar size={16} />
          </button>
          <button type="button" className="icon-btn danger" aria-label="Delete step" onClick={() => removeStep(step.id)}>
            <IconTrash size={16} />
          </button>
        </span>
      </div>
      {scheduling ? (
        <form
          className="convert-row"
          onSubmit={(e) => {
            e.preventDefault()
            addTask({ title: step.title, scheduled_date: date, tag_id: project.tag_id })
            setScheduling(false)
            toast(`Task scheduled for ${humanDate(date)}`)
          }}
        >
          <label>
            Task on
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <button type="submit" className="btn primary small">
            Schedule
          </button>
        </form>
      ) : null}
    </li>
  )
}

function ProjectCard({ project, history }: { project: Project; history: boolean }) {
  const { snap, updateProject, removeProject, addStep } = useData()
  const toast = useToast()
  const tag = project.tag_id ? snap.tags.find((t) => t.id === project.tag_id) : undefined
  const steps = projectSteps(snap.steps, project.id)
  const prog = projectProgress(snap.steps, project.id)
  const [stepTitle, setStepTitle] = useState('')
  const [editingDesc, setEditingDesc] = useState(false)
  const [editingName, setEditingName] = useState(false)

  function createStep(e: FormEvent) {
    e.preventDefault()
    if (!stepTitle.trim()) return
    addStep(project.id, stepTitle)
    setStepTitle('')
  }

  return (
    <li className={`card proj-card${history ? ' archived' : ''}`}>
      <header className="proj-head">
        {tag ? <TagDot color={tag.color} size={10} /> : null}
        {editingName ? (
          <input
            className="proj-name-edit"
            defaultValue={project.name}
            autoFocus
            onBlur={(e) => {
              const clean = e.target.value.trim()
              if (clean && clean !== project.name) updateProject(project.id, { name: clean })
              setEditingName(false)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
              if (e.key === 'Escape') setEditingName(false)
            }}
          />
        ) : (
          <h2 className="proj-name">{project.name}</h2>
        )}
        {!history ? (
          <button type="button" className="icon-btn" aria-label="Rename project" onClick={() => setEditingName(true)}>
            <IconPencil size={15} />
          </button>
        ) : null}
        {project.status === 'done' ? <span className="badge-chip done-chip">✓ done</span> : null}
        {project.target_date ? (
          <span className="badge-chip" title="Target date">
            🎯 {humanDate(project.target_date)}
          </span>
        ) : null}
      </header>

      {prog.total > 0 ? (
        <div className="proj-progress">
          <span className="bar">
            <i style={{ width: `${prog.pct ?? 0}%`, ...(tag ? { background: tag.color } : {}) }} />
          </span>
          <span className="mono muted">
            {prog.done}/{prog.total}
          </span>
        </div>
      ) : null}

      {editingDesc ? (
        <textarea
          defaultValue={project.description ?? ''}
          autoFocus
          placeholder="Notes, scope, why this matters…"
          onBlur={(e) => {
            updateProject(project.id, { description: e.target.value.trim() || null })
            setEditingDesc(false)
          }}
        />
      ) : project.description ? (
        <p className="muted proj-desc" onClick={() => !history && setEditingDesc(true)}>
          {project.description}
        </p>
      ) : !history ? (
        <button type="button" className="btn small ghost" onClick={() => setEditingDesc(true)}>
          <IconPencil size={13} /> Add notes
        </button>
      ) : null}

      {steps.length > 0 ? (
        <ul className="task-list">
          {steps.map((s) => (
            <StepRow key={s.id} step={s} project={project} />
          ))}
        </ul>
      ) : null}

      {!history ? (
        <form className="quickadd" onSubmit={createStep}>
          <input
            value={stepTitle}
            onChange={(e) => setStepTitle(e.target.value)}
            placeholder="Add a step…"
            aria-label={`Add a step to ${project.name}`}
          />
          <button type="submit" className="btn small" disabled={!stepTitle.trim()}>
            <IconPlus size={14} /> Step
          </button>
        </form>
      ) : null}

      <footer className="proj-actions">
        {project.status === 'active' ? (
          <button
            type="button"
            className="btn small"
            onClick={() => {
              updateProject(project.id, { status: 'done' })
              toast('Project done 🎉 — kept in Archive')
            }}
          >
            <IconCheck size={14} /> Mark done
          </button>
        ) : (
          <button type="button" className="btn small" onClick={() => updateProject(project.id, { status: 'active', archived_at: null })}>
            <IconRepeat size={14} /> Reopen
          </button>
        )}
        {!project.archived_at ? (
          <button
            type="button"
            className="btn small"
            onClick={() => updateProject(project.id, { archived_at: new Date().toISOString() })}
          >
            <IconArchive size={14} /> Archive
          </button>
        ) : (
          <button type="button" className="btn small" onClick={() => updateProject(project.id, { archived_at: null })}>
            <IconRepeat size={14} /> Restore
          </button>
        )}
        <button
          type="button"
          className="icon-btn danger"
          aria-label={`Delete project ${project.name}`}
          onClick={() => {
            if (window.confirm(`Delete "${project.name}" and its steps forever?`)) removeProject(project.id)
          }}
        >
          <IconTrash size={16} />
        </button>
      </footer>
    </li>
  )
}

function NewProject() {
  const { snap, addProject } = useData()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [tagId, setTagId] = useState('')
  const [target, setTarget] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    addProject({ name, tag_id: tagId || null, target_date: target || null })
    setName('')
    setTarget('')
    setOpen(false)
    toast('Project created')
  }

  if (!open) {
    return (
      <button type="button" className="btn primary" onClick={() => setOpen(true)}>
        <IconPlus size={16} /> New project
      </button>
    )
  }

  return (
    <form className="card stack new-proj" onSubmit={submit}>
      <label>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="What are you building?" autoFocus required />
      </label>
      <div className="quickadd">
        <select value={tagId} onChange={(e) => setTagId(e.target.value)} aria-label="Project tag">
          <option value="">No tag</option>
          {snap.tags.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <label className="target-label">
          Target date
          <input type="date" value={target} onChange={(e) => setTarget(e.target.value)} />
        </label>
      </div>
      <div className="proj-actions">
        <button type="submit" className="btn primary" disabled={!name.trim()}>
          Create
        </button>
        <button type="button" className="btn" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export function Plan() {
  const { snap } = useData()
  const [tab, setTab] = useState<'active' | 'archive'>('active')
  const active = activeProjects(snap.projects)
  const all = allProjects(snap.projects)

  return (
    <div className="page stack">
      <header className="page-head">
        <div>
          <p className="eyebrow mono">Planification</p>
          <h1>Plan</h1>
        </div>
        <div className="seg" role="tablist" aria-label="Projects view">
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
        <>
          <NewProject />
          {active.length === 0 ? (
            <EmptyState
              emoji="🧭"
              title="Nothing in the works."
              hint="Start a project here, or promote an idea from your inbox with → Project."
            />
          ) : (
            <ul className="stack">
              {active.map((p) => (
                <ProjectCard key={p.id} project={p} history={false} />
              ))}
            </ul>
          )}
        </>
      ) : all.length === 0 ? (
        <EmptyState emoji="🗄️" title="No projects yet." hint="Every project you ever start is kept here, whatever became of it." />
      ) : (
        <ul className="stack">
          {all.map((p) => (
            <ProjectCard key={p.id} project={p} history={p.status !== 'active' || !!p.archived_at} />
          ))}
        </ul>
      )}
    </div>
  )
}
