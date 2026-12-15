import { useContentTransition } from '../lib/use-content-transition'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { IconArchive, IconBulb, IconCalendar, IconChart, IconCheck, IconCompass, IconFlame, IconGear, IconHome, IconMoon, IconPencil } from '../components/Icons'
import { Sheet } from '../components/ui'
import { useData } from '../data/data-context'
import type { WorkspaceActions } from '../features/auth/workspace'
import { CaptureFAB } from '../features/capture/CaptureFAB'
import { SettingsSheet } from '../features/settings/SettingsSheet'

const PRIMARY = [
  { to: '/', label: 'Today', icon: IconHome },
  { to: '/todo', label: 'To-do', icon: IconCheck },
  { to: '/program', label: 'Program', icon: IconCalendar },
]

const LEGACY = [
  { to: '/ideas', label: 'Ideas', icon: IconBulb },
  { to: '/plan', label: 'Plan', icon: IconCompass },
  { to: '/stats', label: 'Stats', icon: IconChart },
  { to: '/home', label: 'Classic Home', icon: IconHome },
]

const NOTES = { to: '/notes', label: 'Notes', icon: IconPencil }
const MODULES: typeof LEGACY = [{ to: '/study', label: 'Study', icon: IconCompass }, { to: '/sports', label: 'Sports', icon: IconFlame }, NOTES, { to: '/sleep', label: 'Sleep', icon: IconMoon }, { to: '/progress', label: 'Progress', icon: IconChart }]
const PHONE: typeof LEGACY = [NOTES]

function Brand() {
  return <Link to="/" className="momentum-brand"><span className="momentum-mark" aria-hidden="true" />second brain</Link>
}

function NavItems({ items, onClick }: { items: typeof LEGACY; onClick?: () => void }) {
  return items.map(({ to, label, icon: Icon }) => (
    <NavLink key={to} to={to} end={to === '/'} onClick={onClick} className="momentum-nav-item">
      <span className="momentum-nav-icon"><Icon size={20} /></span>
      <span>{label}</span>
    </NavLink>
  ))
}

export function Shell({ children, actions }: { children: ReactNode; actions: WorkspaceActions }) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreTrigger = useRef<HTMLButtonElement>(null)
  const settingsOpener = useRef<HTMLElement | null>(null)
  const { mode } = useData()
  const location = useLocation()
  const isNight = location.pathname === '/sleep'
  const route = useContentTransition<HTMLElement>(location.pathname, 160)
  const moreActive = [...MODULES, ...LEGACY].some(({ to }) => to === location.pathname && to !== NOTES.to)
  function settings(opener: HTMLElement | null) {
    settingsOpener.current = opener
    setMoreOpen(false)
    setSettingsOpen(true)
  }
  return (
    <div className={`momentum-shell${isNight ? ' momentum-night' : ''}`}>
      <button type="button" className="momentum-skip" onClick={() => route.current?.focus()}>Skip to content</button>
      <aside className="momentum-rail">
        <Brand />
        <nav aria-label="Workspace" className="momentum-rail-nav">
          <NavItems items={[...PRIMARY, ...MODULES]} />
        </nav>
        <nav aria-label="Legacy workspace" className="momentum-rail-nav momentum-rail-secondary">
          <NavItems items={LEGACY} />
        </nav>
        <footer className="momentum-workspace">
          <button type="button" className="momentum-nav-item" onClick={(event) => settings(event.currentTarget)}><IconGear size={20} /> Settings</button>
          <small>{mode === 'cloud' ? 'Cloud workspace' : mode === 'demo' ? 'Demo workspace' : 'On this device'}</small>
        </footer>
      </aside>
      <div className="momentum-main">
        <header className="momentum-top">
          <Brand />
          <CaptureFAB />
        </header>
        <main ref={route} className="momentum-content" id="workspace-main" tabIndex={-1}>
          {actions.exitDemo && <div className="workspace-demo-notice">
            <p><strong>Demo workspace</strong> · Sample data</p>
            <button type="button" className="btn" onClick={actions.exitDemo}>Exit demo</button>
          </div>}
          {children}
        </main>
      </div>
      <nav aria-label="Primary" className="momentum-tabs">
        <NavItems items={[...PRIMARY, ...PHONE]} />
        <button ref={moreTrigger} type="button" className="momentum-nav-item" aria-haspopup="dialog" aria-current={moreActive ? 'page' : undefined}
          aria-expanded={moreOpen} onClick={() => setMoreOpen(true)}>
          <span className="momentum-nav-icon"><IconArchive size={20} /></span>More
        </button>
      </nav>
      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="More">
        <nav aria-label="More destinations" className="momentum-more">
          <NavItems items={[...MODULES, ...LEGACY]} onClick={() => setMoreOpen(false)} />
          <button type="button" className="momentum-nav-item" onClick={() => settings(moreTrigger.current)}><IconGear size={20} /> Settings</button>
        </nav>
      </Sheet>
      <SettingsSheet actions={actions} open={settingsOpen} returnFocus={settingsOpener.current} onClose={() => setSettingsOpen(false)} />
    </div>
  )
}
