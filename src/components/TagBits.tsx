// The single way tags render anywhere — ideas, tasks, calendar dots all read
// the tag's color from here, so they cannot drift apart.

import { useData } from '../data/data-context'
import type { Tag } from '../data/types'

export function TagDot({ color, size = 8 }: { color: string; size?: number }) {
  return (
    <span
      className="tag-dot"
      style={{ width: size, height: size, background: color }}
      aria-hidden="true"
    />
  )
}

export function TagChip({ tag }: { tag: Tag }) {
  return (
    <span className="tag-chip" style={{ borderColor: `color-mix(in srgb, ${tag.color} 45%, transparent)` }}>
      <TagDot color={tag.color} />
      {tag.name}
    </span>
  )
}

/** Row of selectable tag chips (plus "No tag"). */
export function TagPicker({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const { snap } = useData()
  return (
    <div className="tag-picker" role="radiogroup" aria-label="Tag">
      <button
        type="button"
        role="radio"
        aria-checked={value === null}
        className={`tag-option${value === null ? ' active' : ''}`}
        onClick={() => onChange(null)}
      >
        No tag
      </button>
      {snap.tags.map((t) => (
        <button
          key={t.id}
          type="button"
          role="radio"
          aria-checked={value === t.id}
          className={`tag-option${value === t.id ? ' active' : ''}`}
          style={value === t.id ? { borderColor: t.color, background: `color-mix(in srgb, ${t.color} 14%, transparent)` } : undefined}
          onClick={() => onChange(t.id)}
        >
          <TagDot color={t.color} />
          {t.name}
        </button>
      ))}
    </div>
  )
}
