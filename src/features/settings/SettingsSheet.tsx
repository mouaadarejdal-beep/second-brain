import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { IconLogOut, IconMonitor, IconMoon, IconSun, IconTrash } from '../../components/Icons'
import { Sheet } from '../../components/ui'
import { ProgressSettingsSection } from '../progress/DailyScore'
import { useData } from '../../data/data-context'
import { TAG_COLORS } from '../../data/types'
import type { WorkspaceActions } from '../auth/workspace'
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

function WorkspaceSettings({ actions, onClose }: { actions: WorkspaceActions; onClose: () => void }) {
  const { mode } = useData()
  const [resetting, setResetting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function signOut() {
    if (busy || !actions.signOut) return
    setBusy(true)
    setError('')
    try { await actions.signOut() }
    catch { setError('Couldn’t sign out. Check your connection and try again.') }
    finally { setBusy(false) }
  }

  return <section className="set-sec workspace-settings">
    <h3>Workspace</h3>
    <p className="muted small">{mode === 'cloud' ? (actions.email || 'Signed-in workspace') :
      mode === 'demo' ? 'Demo workspace. Changes disappear when you exit or reload.' : 'Personal workspace on this device.'}</p>
    <div className="momentum-actions">
      <Link className="momentum-action secondary" to="/welcome" onClick={onClose}>Getting started</Link>
      {actions.openDemo && <button type="button" className="momentum-action secondary" onClick={actions.openDemo}>Open demo</button>}
      {actions.useDevice && <button type="button" className="momentum-action secondary" onClick={actions.useDevice}>Use on this device</button>}
      {actions.openAccount && <button type="button" className="momentum-action secondary" onClick={actions.openAccount}>Open account access</button>}
      {actions.signOut && <button type="button" className="momentum-action secondary" disabled={busy} onClick={() => { void signOut() }}>
        <IconLogOut size={16} /> {busy ? 'Signing out…' : 'Sign out'}
      </button>}
      {actions.exitDemo && <button type="button" className="momentum-action secondary" onClick={actions.exitDemo}>Exit demo</button>}
      {actions.resetDemo && !resetting && <button type="button" className="momentum-action secondary" onClick={() => setResetting(true)}>Reset demo</button>}
    </div>
    {resetting && <div className="stack">
      <p>Restore the original sample data and discard your demo changes?</p>
      <div className="momentum-actions">
        <button type="button" className="momentum-action" onClick={actions.resetDemo}>Restore sample data</button>
        <button type="button" className="momentum-action secondary" onClick={() => setResetting(false)}>Cancel reset</button>
      </div>
    </div>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>
}

export function SettingsSheet({ open, onClose, actions, returnFocus }: {
  open: boolean; onClose: () => void; actions: WorkspaceActions; returnFocus: HTMLElement | null
}) {
  const { mode } = useData()
  const { pref, setPref } = useTheme()

  return (
    <Sheet open={open} onClose={onClose} returnFocus={returnFocus} title="Settings">
      <WorkspaceSettings actions={actions} onClose={onClose} />
      {mode !== 'demo' && <section className="set-sec">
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
      </section>}
      <section className="set-sec">
        <h3>Tags</h3>
        <p className="muted small">Tags color-code tasks, ideas, and the calendar.</p>
        <TagManager />
      </section>
      <ProgressSettingsSection />
    </Sheet>
  )
}
