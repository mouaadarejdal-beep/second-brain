import { useEffect, useRef, useState } from 'react'
import { useData } from '../data/data-context'
import { attachmentsFor } from '../data/logic'
import type { Attachment } from '../data/types'
import { IconCamera, IconClip, IconX } from './Icons'

function fmtSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function isTouchDevice(): boolean {
  return typeof navigator !== 'undefined' && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window)
}

/** One attachment: image thumbnail or file chip, tappable to open. */
export function AttachmentTile({ att, label }: { att: Attachment; label?: string }) {
  const { attachmentUrl, openAttachment, removeAttachment, mode } = useData()
  const [url, setUrl] = useState<string | null>(null)
  const isImage = att.file_type.startsWith('image/')
  const queued = mode === 'cloud' && att.file_url === ''

  useEffect(() => {
    if (!isImage) return
    let live = true
    attachmentUrl(att)
      .then((u) => {
        if (live) setUrl(u)
      })
      .catch(() => {})
    return () => {
      live = false
    }
    // re-resolve when upload completes (file_url flips from '' to a path)
  }, [att, attachmentUrl, isImage])

  const title = label ? `${att.file_name} — ${label}` : att.file_name

  return (
    <span className={`att-tile${queued ? ' queued' : ''}`}>
      {isImage && url ? (
        <button type="button" className="att-thumb" title={title} aria-label={`Open ${att.file_name}`} onClick={() => openAttachment(att)}>
          <img src={url} alt={att.file_name} />
        </button>
      ) : (
        <button type="button" className="att-chip" title={title} aria-label={`Open ${att.file_name}`} onClick={() => openAttachment(att)}>
          <IconClip size={14} />
          <span className="att-name">{att.file_name}</span>
          <span className="att-size mono">{fmtSize(att.size)}</span>
        </button>
      )}
      {queued ? <span className="att-badge" title="Waiting to upload">⏳</span> : null}
      <button type="button" className="att-x" aria-label={`Remove ${att.file_name}`} onClick={() => removeAttachment(att)}>
        <IconX size={12} />
      </button>
    </span>
  )
}

/** A task/idea card's attachment row: existing files + add/camera buttons. */
export function AttachmentStrip({ parentType, parentId }: { parentType: 'task' | 'idea'; parentId: string }) {
  const { snap, attach, fileJobs, fileError, retryFiles, mode } = useData()
  const fileRef = useRef<HTMLInputElement>(null)
  const camRef = useRef<HTMLInputElement>(null)
  const touch = isTouchDevice()
  const atts = attachmentsFor(snap.attachments, parentType, parentId)

  const pending = fileJobs.filter((job) => job.attachment.parent_id === parentId &&
    job.attachment.parent_type === parentType && !atts.some((att) => att.id === job.attachment.id))

  if (mode === 'demo') return null

  const onFiles = (list: FileList | null) => {
    if (list && list.length > 0) void attach(parentType, parentId, [...list])
  }

  return (
    <div className="atts">
      {pending.map((job) => <span className="muted" key={job.attachment.id}>{job.attachment.file_name} · Pending</span>)}
      {fileError && <button type="button" className="btn small" title={fileError} onClick={() => { void retryFiles() }}>Retry files</button>}
      {atts.map((a) => (
        <AttachmentTile key={a.id} att={a} />
      ))}
      <button type="button" className="att-add" aria-label="Attach files" title="Attach files" onClick={() => fileRef.current?.click()}>
        <IconClip size={15} />
      </button>
      {touch ? (
        <button type="button" className="att-add" aria-label="Take a photo" title="Take a photo" onClick={() => camRef.current?.click()}>
          <IconCamera size={15} />
        </button>
      ) : null}
      <input
        ref={fileRef}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          onFiles(e.target.files)
          e.target.value = ''
        }}
      />
      {touch ? (
        <input
          ref={camRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => {
            onFiles(e.target.files)
            e.target.value = ''
          }}
        />
      ) : null}
    </div>
  )
}
