import { useState } from 'react'
import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { IconBulb, IconCalendar, IconChart, IconGear, IconHome } from '../components/Icons'
import { useData } from '../data/data-context'
import { CaptureFAB } from '../features/capture/CaptureFAB'
import { SettingsSheet } from '../features/settings/SettingsSheet'

const NAV = [
  { to: '/', label: 'Home', icon: IconHome, end: true },
  { to: '/ideas', label: 'Ideas', icon: IconBulb, end: false },
  { to: '/calendar', label: 'Calendar', icon: IconCalendar, end: false },
  { to: '/stats', label: 'Stats', icon: IconChart, end: false },
]

function ModeBadge() {
  const { mode } = useData()
  return (
    <span className={`mode-badge ${mode}`}>
      <i />
      {mode === 'cloud' ? 'Synced' : 'On this device'}
    </span>
  )
}

/** Responsive frame: sidebar ≥900px, bottom tab bar below. */
export function Shell({ children }: { children: ReactNode }) {
  const [settingsOpen, setSettingsOpen] = useState(false)

  const links = NAV.map(({ to, label, icon: Icon, end }) => (
    <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
      <Icon />
      <span>{label}</span>
    </NavLink>
  ))

  return (
    <div className="shell">
      <aside className="sidenav">
        <div className="brand">
          <span aria-hidden="true">🧠</span> Second Brain
        </div>
        <nav aria-label="Main">{links}</nav>
        <div className="sidenav-foot">
          <button type="button" className="nav-item" onClick={() => setSettingsOpen(true)}>
            <IconGear />
            <span>Settings</span>
          </button>
          <ModeBadge />
        </div>
      </aside>

      <main className="content">{children}</main>

      <nav className="tabbar" aria-label="Main">
        {links}
        <button type="button" className="nav-item" onClick={() => setSettingsOpen(true)}>
          <IconGear />
          <span>More</span>
        </button>
      </nav>

      <CaptureFAB />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  )
}
