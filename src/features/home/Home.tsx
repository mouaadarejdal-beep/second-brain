import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AttachmentStrip } from '../../components/Attachments'
import { ConfettiBurst } from '../../components/Confetti'
import { IconCheck, IconClip, IconFlame, IconPencil, IconRepeat, IconTrash } from '../../components/Icons'
import { Ring } from '../../components/Ring'
import { TagDot } from '../../components/TagBits'
import { useToast } from '../../components/toast-context'
import { useData } from '../../data/data-context'
import { attachmentsFor, completionFor, currentStreak, logFor, reflectedSet, splitTodayTasks, tasksOn } from '../../data/logic'
import type { Task } from '../../data/types'
import { MOODS } from '../../data/types'
import { dateKey, humanDate, isEvening } from '../../lib/dates'
import { useNow } from '../../lib/useNow'
import { HomeCalendar } from './HomeCalendar'
import { ManageRoutinesButton, RoutineManager } from './Routines'

function greeting(d: Date): string {
  const h = d.getHours()
  if (h < 5) return 'Up late'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function QuickAdd({ today }: { today: string }) {
  const { snap, addTask } = useData()
  const [title, setTitle] = useState('')
  const [tagId, setTagId] = useState<string>('')

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    addTask({ title, scheduled_date: today, tag_id: tagId || null })
    setTitle('')
  }

  return (
    <form className="quickadd" onSubmit={submit}>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a task for today…"
        aria-label="Add a task for today"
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

function TaskRow({ task }: { task: Task }) {
  const { snap, toggleTask, removeTask, updateTask } = useData()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(task.title)
  const tag = task.tag_id ? snap.tags.find((t) => t.id === task.tag_id) : undefined
  const attCount = attachmentsFor(snap.attachments, 'task', task.id).length
  const [showAtts, setShowAtts] = useState(false)

  function commitEdit() {
    const clean = draft.trim()
    if (clean && clean !== task.title) updateTask(task.id, { title: clean })
    setEditing(false)
  }

  return (
    <li className={`task-row${task.done ? ' done' : ''}`}>
      <div className="task-main">
        <button
          type="button"
          className="checkbox"
          role="checkbox"
          aria-checked={task.done}
          aria-label={`${task.title}`}
          onClick={() => toggleTask(task)}
        >
          {task.done ? <IconCheck size={14} /> : null}
        </button>
        {editing ? (
          <input
            className="task-edit"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit()
              if (e.key === 'Escape') setEditing(false)
            }}
            autoFocus
          />
        ) : (
          <span className="task-title">{task.title}</span>
        )}
        {tag ? <TagDot color={tag.color} /> : null}
        <span className="row-actions">
          <button
            type="button"
            className="icon-btn"
            aria-label={attCount > 0 ? `Files (${attCount})` : 'Attach files'}
            onClick={() => setShowAtts((v) => !v)}
          >
            <IconClip size={16} />
            {attCount > 0 ? <i className="count-pip mono">{attCount}</i> : null}
          </button>
          <button type="button" className="icon-btn" aria-label="Edit task" onClick={() => setEditing(true)}>
            <IconPencil size={16} />
          </button>
          <button type="button" className="icon-btn danger" aria-label="Delete task" onClick={() => removeTask(task)}>
            <IconTrash size={16} />
          </button>
        </span>
      </div>
      {showAtts || attCount > 0 ? <AttachmentStrip parentType="task" parentId={task.id} /> : null}
    </li>
  )
}

export function ReflectionCard({ today }: { today: string }) {
  const { snap, saveMood } = useData()
  const toast = useToast()
  const log = logFor(snap.logs, today)
  if (log?.mood) return null

  return (
    <section className="card reflection">
      <h2>How was today?</h2>
      <p className="muted">One tap keeps the chain alive.</p>
      <div className="mood-row">
        {MOODS.map((m) => (
          <button
            key={m.value}
            type="button"
            className="mood-btn"
            onClick={() => {
              saveMood(today, m.value)
              toast('Night logged ✨')
            }}
          >
            <span className="mood-emoji" aria-hidden="true">
              {m.emoji}
            </span>
            <span>{m.label}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

export function Home() {
  const { snap } = useData()
  const now = useNow(30_000)
  const today = dateKey(now)

  const comp = completionFor(snap.tasks, today)
  const { routineTasks, focusTasks } = splitTodayTasks(tasksOn(snap.tasks, today))
  const streak = currentStreak(reflectedSet(snap.logs), today)
  const [manageOpen, setManageOpen] = useState(false)

  // Confetti when today first reaches 100% (never on initial load).
  const [burst, setBurst] = useState(0)
  const prevPct = useRef<number | null>(null)
  useEffect(() => {
    if (comp.pct === 100 && prevPct.current !== null && prevPct.current !== 100) setBurst((b) => b + 1)
    prevPct.current = comp.pct
  }, [comp.pct])

  return (
    <div className="page stack">
      <header className="page-head">
        <div>
          <p className="eyebrow mono">{humanDate(today)}</p>
          <h1>{greeting(now)}</h1>
        </div>
        <span className="streak-chip" title={`${streak} day streak — kept by logging a nightly reflection`}>
          <IconFlame size={18} />
          <span className="mono">{streak}</span>
        </span>
      </header>

      <section className="card hero-card">
        <Ring pct={comp.pct}>
          <span className="ring-num mono">{comp.pct === null ? '—' : `${comp.pct}%`}</span>
          <span className="ring-sub muted">
            {comp.total === 0 ? 'no tasks yet' : `${comp.done} of ${comp.total} done`}
          </span>
        </Ring>
        <div className="hero-side">
          <h2>Today</h2>
          <QuickAdd today={today} />
          {comp.pct === 100 ? (
            <p className="perfect">
              <IconCheck size={16} /> Perfect day — every task done
            </p>
          ) : null}
        </div>
      </section>

      {isEvening(now) ? <ReflectionCard today={today} /> : null}

      <section className="card">
        <header className="card-head">
          <h2>
            <IconRepeat size={15} /> Routines
          </h2>
          <ManageRoutinesButton open={manageOpen} onToggle={() => setManageOpen((v) => !v)} />
        </header>
        {manageOpen ? <RoutineManager /> : null}
        {routineTasks.length === 0 ? (
          manageOpen ? null : (
            <p className="muted small">The same every morning — add your daily habits via Manage.</p>
          )
        ) : (
          <ul className="task-list">
            {routineTasks.map((t) => (
              <TaskRow key={t.id} task={t} />
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <header className="card-head">
          <h2>Today’s focus</h2>
          {focusTasks.length > 0 ? (
            <span className="mono muted">
              {focusTasks.filter((t) => t.done).length}/{focusTasks.length}
            </span>
          ) : null}
        </header>
        {focusTasks.length === 0 ? (
          <p className="muted">Fresh every morning — fill it above, or plan ahead from the calendar below.</p>
        ) : (
          <ul className="task-list">
            {focusTasks.map((t) => (
              <TaskRow key={t.id} task={t} />
            ))}
          </ul>
        )}
      </section>

      <HomeCalendar today={today} />
      <ConfettiBurst fireKey={burst} />
    </div>
  )
}
