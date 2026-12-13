import { useCallback, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { uid } from '../lib/ids'
import { IconX } from './Icons'
import { ToastContext, type ToastAction } from './toast-context'

/* ---------- Toasts ---------- */

interface ToastItem {
  id: string
  msg: string
  action?: ToastAction
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const show = useCallback((msg: string, action?: ToastAction) => {
    const id = uid()
    setItems((list) => [...list.slice(-2), { id, msg, action }])
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), action ? 12000 : 3600)
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="toast">
            {t.msg}
            {t.action && <button type="button" className="btn small" onClick={() => {
              setItems((list) => list.filter((item) => item.id !== t.id))
              t.action?.run()
            }}>{t.action.label}</button>}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

/* ---------- Sheet ---------- */

const openSheets: HTMLDialogElement[] = []

export function Sheet({
  open,
  onClose,
  title,
  children,
  presentation = 'detail',
  closing = false,
  returnFocus,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  presentation?: 'detail' | 'capture'
  closing?: boolean
  returnFocus?: HTMLElement | null
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const close = useEffectEvent(onClose)
  const openerForSheet = useEffectEvent(() =>
    returnFocus ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null))

  useLayoutEffect(() => {
    if (!open) return
    const element = dialog.current
    if (!element) return
    const opener = openerForSheet()
    if (typeof element.showModal === 'function') element.showModal()
    else element.setAttribute('open', '')
    openSheets.push(element)
    const focusable = () => Array.from(element.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], summary, [tabindex="0"]',
    )).filter((node) => !node.closest('[hidden]') && (!node.closest('details:not([open])') || node.tagName === 'SUMMARY'))
    const initial = element.querySelector<HTMLElement>('[data-sheet-focus]') ?? focusable()[0]
    initial?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      if (openSheets.at(-1) !== element) return
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
      }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    document.body.classList.add('no-scroll')
    return () => {
      window.removeEventListener('keydown', onKey)
      const topmost = openSheets.at(-1) === element
      openSheets.splice(openSheets.indexOf(element), 1)
      if (typeof element.close === 'function') element.close()
      else element.removeAttribute('open')
      if (!openSheets.length) document.body.classList.remove('no-scroll')
      if (topmost && opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [open])

  if (!open) return null

  return (
    <dialog ref={dialog} className={`sheet-backdrop sheet-${presentation}`} aria-modal="true" aria-label={title}
      data-closing={closing || undefined}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="sheet">
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <IconX />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </dialog>
  )
}

/* ---------- Empty state ---------- */

export function EmptyState({ emoji, title, hint }: { emoji: string; title: string; hint?: string }) {
  return (
    <div className="empty">
      <span className="empty-emoji" aria-hidden="true">
        {emoji}
      </span>
      <p className="empty-title">{title}</p>
      {hint ? <p className="empty-hint">{hint}</p> : null}
    </div>
  )
}
