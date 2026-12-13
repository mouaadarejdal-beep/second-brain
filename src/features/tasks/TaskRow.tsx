import { useState } from 'react'
import { useTaskCompletion } from './useTaskCompletion'
import { AttachmentStrip } from '../../components/Attachments'
import { IconCheck } from '../../components/Icons'
import { Sheet } from '../../components/ui'
import { TagPicker } from '../../components/TagBits'
import { useData } from '../../data/data-context'
import { calendarEvent, eventTime } from '../../data/calendar'
import type { CalendarEvent, Task } from '../../data/types'
import { humanDate, localInput, validDay } from '../../lib/dates'

export function TaskEditor({ task, event, close }: { task: Task; event?: CalendarEvent; close: () => void }) {
  const { execute, removeTask } = useData()
  const [title, setTitle] = useState(task.title)
  const [notes, setNotes] = useState(task.notes ?? '')
  const [day, setDay] = useState(task.scheduled_date)
  const [due, setDue] = useState(task.due_date ?? '')
  const [start, setStart] = useState(event ? eventTime(event) : '')
  const [end, setEnd] = useState(event ? localInput(event.end_at).slice(11) : '')
  const [tag, setTag] = useState(task.tag_id)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  return <Sheet open onClose={() => { if (!pending) close() }} title="Edit task">
    <form className="momentum-form" onSubmit={async (submit) => {
      submit.preventDefault()
      if (pending) return
      setPending(true)
      setError('')
      try {
        if (!title.trim() || !validDay(day) || (due && !validDay(due))) throw new Error('Enter a title and valid dates.')
        if (!!start !== !!end) throw new Error('Enter both times, or leave them both blank.')
        const patch = { title: title.trim(), notes: notes.trim() || null, scheduled_date: day, due_date: due || null, tag_id: tag }
        const block = start ? calendarEvent({ title: null, day, start, end, taskId: task.id, existing: event }) : null
        await execute({ kind: 'schedule', id: task.id, patch, event: block })
        close()
      } catch (failure) {
        setError(failure && typeof failure === 'object' && 'message' in failure ? String(failure.message) : 'Couldn’t save. Try again.')
      } finally { setPending(false) }
    }}>
      <label>Task title<input required value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label>Notes<textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      <div className="momentum-fields">
        <label>Scheduled date<input required type="date" value={day} onChange={(e) => setDay(e.target.value)} /></label>
        <label>Due date<input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
        <label>Starts at<input type="time" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label>Ends at<input type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
      </div>
      <TagPicker value={tag} onChange={setTag} />
      <AttachmentStrip parentType="task" parentId={task.id} />
      {error && <p role="alert">{error}</p>}
      <button className="momentum-action" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save changes'}</button>
      {confirmDelete ? <div className="stack">
        <p role="alert">Delete this task and its attachments? This cannot be undone.</p>
        <div className="momentum-actions">
          <button className="btn" type="button" onClick={() => setConfirmDelete(false)}>Keep task</button>
          <button className="btn danger" type="button" disabled={pending} onClick={() => { removeTask(task); close() }}>Confirm deletion</button>
        </div>
      </div> : <button className="btn danger" type="button" disabled={pending} onClick={() => setConfirmDelete(true)}>Delete task</button>}
    </form>
  </Sheet>
}

export function TaskRow({ task, event }: { task: Task; event?: CalendarEvent }) {
  const { snap } = useData()
  const [editing, setEditing] = useState(false)
  const toggle = useTaskCompletion()
  const block = snap.events.find((item) => item.task_id === task.id)
  const tag = snap.tags.find((item) => item.id === task.tag_id)
  const context = [tag?.name, task.routine_id ? 'Routine' : null, task.due_date ? `Due ${humanDate(task.due_date)}` : null]
    .filter(Boolean).join(' · ')
  return <li className={`momentum-task${task.done ? ' is-complete' : ''}`}>
    <button type="button" className="momentum-check" role="checkbox" aria-checked={task.done}
      aria-label={task.title} onClick={() => { void toggle(task) }}><span>{task.done && <IconCheck size={14} />}</span></button>
    {(event ?? block) && <time className="momentum-time">{eventTime((event ?? block)!)}</time>}
    <button type="button" className="momentum-task-title" data-today-task={task.id} aria-label={`Edit ${task.title}`} onClick={() => setEditing(true)}>
      <strong>{task.title}</strong>
      <small>{context || humanDate(task.scheduled_date)}</small>
    </button>
    {editing && <TaskEditor task={task} event={block} close={() => setEditing(false)} />}
  </li>
}
