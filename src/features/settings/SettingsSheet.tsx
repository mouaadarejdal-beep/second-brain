import { useState } from 'react'
import type { FormEvent } from 'react'
import { IconLogOut, IconMonitor, IconMoon, IconSun, IconTrash } from '../../components/Icons'
import { Sheet } from '../../components/ui'
import { ProgressSettingsSection } from '../progress/DailyScore'
import { useData } from '../../data/data-context'
import { TAG_COLORS } from '../../data/types'
import { useSession } from '../auth/session'
import { useTheme } from '../../theme/theme-context'
import type { ThemePref } from '../../theme/theme-context'

const THEME_OPTIONS: { value: ThemePref; label: string; icon: typeof IconSun }[] = [
  { value: 'system', label: 'System', icon: IconMonitor },
  { value: 'light', label: 'Light', icon: IconSun },
  { value: 'dark', label: 'Dark', icon: IconMoon },
]

export function TagManager() {
  const { snap, addTag, updateTag, removeTag } = useData()
  const [name, setName] = useState('')
  const [color, setColor] = useState(TAG_COLORS[0])
  const [colorFor, setColorFor] = useState<string | null>(null)

  function create(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    addTag(name, color)
    setName('')
  }

  return (
    <div className="tag-manager">
      {snap.tags.map((t) => (
        <div key={t.id} className="tag-row">
          <button
            type="button"
            className="tag-swatch"
            style={{ background: t.color }}
            aria-label={`Change color of ${t.name}`}
            onClick={() => setColorFor((v) => (v === t.id ? null : t.id))}
          />
          <input
            defaultValue={t.name}
            aria-label={`Rename ${t.name}`}
            onBlur={(e) => {
              const clean = e.target.value.trim()
              if (clean && clean !== t.name) updateTag(t.id, { name: clean })
            }}
          />
          <button
            type="button"
            className="icon-btn danger"
            aria-label={`Delete ${t.name}`}
            onClick={() => {
              if (window.confirm(`Delete "${t.name}"? Items keep living — they just lose this color.`)) removeTag(t.id)
            }}
          >
            <IconTrash size={16} />
          </button>
          {colorFor === t.id ? (
            <div className="swatch-row">
              {TAG_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`tag-swatch${t.color === c ? ' active' : ''}`}
                  style={{ background: c }}
                  aria-label={`Set color ${c}`}
                  onClick={() => {
                    updateTag(t.id, { color: c })
                    setColorFor(null)
                  }}
                />
              ))}
            </div>
          ) : null}
        </div>
      ))}

      <form className="tag-row new" onSubmit={create}>
        <span className="tag-swatch" style={{ background: color }} aria-hidden="true" />
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New tag name" aria-label="New tag name" />
        <button type="submit" className="btn small" disabled={!name.trim()}>
          Add
        </button>
        <div className="swatch-row">
          {TAG_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={`tag-swatch${color === c ? ' active' : ''}`}
              style={{ background: c }}
              aria-label={`Pick color ${c}`}
              onClick={() => setColor(c)}
            />
          ))}
        </div>
      </form>
    </div>
  )
}

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { mode, signOut } = useData()
  const { pref, setPref } = useTheme()
  const session = useSession()

  return (
    <Sheet open={open} onClose={onClose} title="Settings">
      <section className="set-sec">
        <h3>Appearance</h3>
        <div className="seg" role="radiogroup" aria-label="Theme">
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={pref === value}
              className={`seg-btn${pref === value ? ' active' : ''}`}
              onClick={() => setPref(value)}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>
      </section>

      <section className="set-sec">
        <h3>Tags</h3>
        <p className="muted small">Tags color-code tasks, ideas, and the calendar.</p>
        <TagManager />
      </section>

      <ProgressSettingsSection />

      <section className="set-sec">
        <h3>Sync</h3>
        {mode === 'cloud' ? (
          <div className="sync-row">
            <p className="muted small">
              Synced across devices{session?.user.email ? ` as ${session.user.email}` : ''}.
            </p>
            <button type="button" className="btn small" onClick={signOut}>
              <IconLogOut size={14} /> Sign out
            </button>
          </div>
        ) : (
          <p className="muted small">
            Your data lives on this device. To sync across devices, create a free Supabase project, run the SQL in
            supabase/migrations, and put its URL and anon key in .env — the app switches to cloud mode on next launch.
          </p>
        )}
      </section>
    </Sheet>
  )
}
