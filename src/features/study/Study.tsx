import { reviewSelection } from '../../data/progress'
import { ReviewFilter } from '../progress/ReviewFilter'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AttachmentTile } from '../../components/Attachments'
import { IconPlus } from '../../components/Icons'
import { TagPicker } from '../../components/TagBits'
import { Sheet } from '../../components/ui'
import { useData } from '../../data/data-context'
import type { Attachment, StudySubject } from '../../data/types'
import { humanDate, todayKey } from '../../lib/dates'
import { uid } from '../../lib/ids'
import { useCapture } from '../capture/capture-context'
import { useFocus } from '../focus/focus-context'
import { TaskRow } from '../tasks/TaskRow'

function SubjectEditor({ subject, close }: { subject?: StudySubject; close: () => void }) {
  const { execute } = useData()
  const [id] = useState(() => subject?.id ?? uid())
  const [name, setName] = useState(subject?.name ?? '')
  const [tag, setTag] = useState(subject?.tag_id ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save(archive = false) {
    if (busy || !name.trim()) return
    setBusy(true)
    setError('')
    try {
      const row = { id, name: name.trim(), tag_id: tag, archived_at: archive ? new Date().toISOString() : subject?.archived_at ?? null,
        created_at: subject?.created_at ?? new Date().toISOString() }
      await execute(subject ? { kind: 'update', table: 'subjects', id, patch: row } : { kind: 'insertOnce', table: 'subjects', row })
      close()
    } catch { setError('Couldn’t save the subject. Try again.') }
    finally { setBusy(false) }
  }
  return <Sheet open onClose={() => { if (!busy) close() }} title={subject ? 'Edit subject' : 'New subject'}>
    <form className="momentum-form" onSubmit={(event) => { event.preventDefault(); void save() }}>
      <label>Subject name<input required value={name} onChange={(event) => setName(event.target.value)} /></label>
      <TagPicker value={tag} onChange={setTag} />
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="momentum-action" disabled={busy}>{busy ? 'Saving…' : 'Save subject'}</button>
      {subject && !subject.archived_at && <button type="button" className="btn" disabled={busy} onClick={() => { void save(true) }}>Archive subject</button>}
    </form>
  </Sheet>
}

function LibraryFile({ file, pending }: { file: Attachment; pending: boolean }) {
  const { execute, removeAttachment, snap } = useData()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function update(patch: Partial<Attachment>) {
    setError('')
    setBusy(true)
    try { await execute({ kind: 'update', table: 'attachments', id: file.id, patch }) }
    catch { setError('Couldn’t update this file. Try again.') }
    finally { setBusy(false) }
  }
  return <li className="study-file">
    {pending ? <strong>{file.file_name} <span className="muted">· Pending</span></strong> : <AttachmentTile att={file} />}
    <small>{file.file_type} · {Math.round(file.size / 1024)} KiB</small>
    <div className="momentum-actions">
      <button type="button" className="btn small" disabled={pending || busy}
        onClick={() => { void update({ pinned_at: file.pinned_at ? null : new Date().toISOString() }) }}>
        {file.pinned_at ? 'Unpin' : 'Pin file'}
      </button>
      <select aria-label={`Subject for ${file.file_name}`} disabled={pending || busy} value={file.subject_id ?? ''}
        onChange={(event) => { void update({ subject_id: event.target.value || null }) }}>
        <option value="">Unassigned</option>
        {snap.subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
      </select>
      {pending && <button type="button" className="btn small" onClick={() => { void removeAttachment(file) }}>Remove pending file</button>}
    </div>
    {error && <p role="alert">{error}</p>}
  </li>
}

export function Study() {
  const { snap, attach, fileJobs, fileError, retryFiles, mode, execute } = useData()
  const [query, setQuery] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const capture = useCapture()
  const focus = useFocus()
  const [focusTask, setFocusTask] = useState('')
  const selected = snap.subjects.find((subject) => subject.id === query.get('subject'))
  const subjects = snap.subjects.filter((subject) => !subject.archived_at)
  const allFiles = new Map(snap.attachments.filter((file) => file.parent_type === 'study').map((file) => [file.id, file]))
  for (const job of fileJobs) {
    if (job.attachment.parent_type === 'study' && job.kind === 'upload' && !allFiles.has(job.attachment.id)) {
      allFiles.set(job.attachment.id, job.attachment)
    }
  }
  const files = [...allFiles.values()].filter((file) => !selected || file.subject_id === selected.id)
  const library = files.filter((file) => file.file_name.toLowerCase().includes(search.toLowerCase().trim()))
  const pins = files.filter((file) => file.pinned_at)
  const tasks = snap.tasks.filter((task) => task.study_subject_id && (!selected || task.study_subject_id === selected.id))
  const review = reviewSelection(query, snap, 'study')
  const history = (review?.records.focus ?? snap.focus).filter((session) => !selected || session.subject_id === selected.id)
    .sort((a, b) => b.end_at.localeCompare(a.end_at))
  const [historyLimit, setHistoryLimit] = useState(10)
  return <div className="momentum-page">
    <header className="momentum-page-header"><p className="momentum-kicker">Learning workspace</p><h1 className="momentum-title">Study</h1></header>
    <div className="momentum-actions">
      <select aria-label="Study subject" value={selected?.id ?? ''} onChange={(event) => setQuery(event.target.value ? { subject: event.target.value } : {})}>
        <option value="">All subjects</option>
        {[...subjects, ...(selected?.archived_at ? [selected] : [])].map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
      </select>
      <button type="button" className="momentum-action secondary" onClick={() => setEditing(true)}>{selected ? 'Edit subject' : 'New subject'}</button>
    </div>
    <div className="momentum-split">
      <div className="stack">
        <section className="momentum-card stack">
          <h2 className="momentum-heading">Pomodoro</h2>
          <select aria-label="Task for focus" value={focusTask} onChange={(event) => setFocusTask(event.target.value)}>
            <option value="">Focus without a task</option>
            {tasks.filter((task) => !task.done).map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
          </select>
          <div className="momentum-actions">
            <button type="button" className="momentum-action" onClick={() => focus.start('work', tasks.find((task) => task.id === focusTask), selected?.id)}>Start 25-minute focus</button>
            <button type="button" className="momentum-action secondary" onClick={() => focus.start('break', undefined, selected?.id)}>Start 5-minute break</button>
          </div>
        </section>
        <section className="momentum-card stack">
          <h2 className="momentum-heading">Study plan</h2>
          {tasks.length ? <ul className="momentum-task-list">{tasks.map((task) => <TaskRow key={task.id} task={task} />)}</ul>
            : <p className="muted">No study tasks in this view.</p>}
          {selected && !selected.archived_at && <div className="momentum-actions">
            <button type="button" className="momentum-action" onClick={() => capture('task', todayKey(), selected.id)}><IconPlus size={18} /> Add study task</button>
            <select aria-label="Link an existing task" value="" onChange={(event) => {
              if (!event.target.value) return
              setError('')
              void execute({ kind: 'update', table: 'tasks', id: event.target.value, patch: { study_subject_id: selected.id } })
                .catch(() => setError('Couldn’t link this task. Try again.'))
            }}>
              <option value="">Link an existing task</option>
              {snap.tasks.filter((task) => task.study_subject_id !== selected.id).map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
            </select>
          </div>}
          {error && <p role="alert">{error}</p>}
        </section>
        <section className="momentum-card stack">
          <h2 className="momentum-heading">Focus history</h2>
          <ReviewFilter review={review} clear="/study" />
          {history.length ? <ul className="momentum-task-list">{history.slice(0, historyLimit).map((session) => <li className="momentum-task" key={session.id}>
            <time className="momentum-time">{humanDate(session.activity_date)}</time>
            <span>{snap.tasks.find((task) => task.id === session.task_id)?.title ?? (session.mode === 'work' ? 'Focus' : 'Break')} · {Math.floor(session.focused_seconds / 60)} min {session.focused_seconds % 60} sec</span>
          </li>)}</ul> : <p className="muted">No saved sessions yet.</p>}
          {history.length > historyLimit && <button type="button" className="btn"
            onClick={() => setHistoryLimit((limit) => limit + 10)}>Show more sessions</button>}
        </section>
        <section className="momentum-card stack">
          <h2 className="momentum-heading">Pinned material</h2>
          {pins.length ? <div className="momentum-actions">{pins.map((file) => <AttachmentTile key={file.id} att={file} />)}</div>
            : <p className="muted">Pin a timetable or a reference from the library.</p>}
        </section>
      </div>
      <section className="momentum-card stack">
        <h2 className="momentum-heading">Library</h2>
        <div className="momentum-form">
          <label>Upload files<input type="file" multiple disabled={mode === 'demo'} onChange={(event) => {
            const picked = Array.from(event.target.files ?? [])
            event.target.value = ''
            void attach('study', '', picked, selected?.id)
          }} /></label>
          {mode === 'demo' && <p className="muted">File uploads are available in personal workspaces.</p>}
          <label>Search files<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        </div>
        {fileError && <div role="alert" className="stack">
          <p>{fileError}</p><button type="button" className="btn" onClick={() => { void retryFiles() }}>Retry files</button>
        </div>}
        {library.length ? <ul className="momentum-task-list">{library.map((file) =>
          <LibraryFile key={file.id} file={file} pending={!file.file_url || fileJobs.some((job) => job.attachment.id === file.id)} />)}</ul> :
          <p className="muted">No files in this view.</p>}
      </section>
    </div>
    {editing && <SubjectEditor subject={selected} close={() => setEditing(false)} />}
  </div>
}
