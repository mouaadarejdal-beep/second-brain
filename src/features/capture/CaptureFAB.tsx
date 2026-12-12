import { useState } from 'react'
import type { FormEvent } from 'react'
import { IconPlus } from '../../components/Icons'
import { TagPicker } from '../../components/TagBits'
import { Sheet } from '../../components/ui'
import { useToast } from '../../components/toast-context'
import { useData } from '../../data/data-context'

/**
 * The global "+" — always one tap away, always captures an idea (never
 * guesses at task vs idea; promotion is an explicit step in the inbox).
 */
export function CaptureFAB() {
  const { addIdea } = useData()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [content, setContent] = useState('')
  const [tagId, setTagId] = useState<string | null>(null)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!content.trim()) return
    addIdea({ content, tag_id: tagId })
    toast('Captured ✓')
    setContent('')
    setTagId(null)
    setOpen(false)
  }

  return (
    <>
      <button type="button" className="momentum-capture" aria-label="Capture an idea" onClick={() => setOpen(true)}>
        <IconPlus size={18} /><span>Capture</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Capture an idea">
        <form className="capture-form" onSubmit={submit}>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What’s on your mind?"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e)
            }}
          />
          <TagPicker value={tagId} onChange={setTagId} />
          <button className="btn primary" type="submit" disabled={!content.trim()}>
            Save idea
          </button>
        </form>
      </Sheet>
    </>
  )
}
