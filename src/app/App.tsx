import { HashRouter, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '../components/ui'
import { useData } from '../data/data-context'
import { DataProvider } from '../data/provider'
import { SignIn } from '../features/auth/SignIn'
import { useSession } from '../features/auth/session'
import { Home } from '../features/home/Home'
import { Ideas } from '../features/ideas/Ideas'
import { Plan } from '../features/plan/Plan'
import { Stats } from '../features/stats/Stats'
import { cloudEnabled } from '../lib/supabase'
import { ThemeProvider } from '../theme/ThemeProvider'
import { Shell } from './Shell'

function Boot({ label }: { label: string }) {
  return (
    <div className="boot">
      <span aria-hidden="true">🧠</span>
      <p>{label}</p>
    </div>
  )
}

function Loaded() {
  const { ready, loadError, hasSnapshot, reload } = useData()
  if (!ready) return <Boot label="Waking up…" />
  if (loadError && !hasSnapshot) {
    return (
      <div className="boot">
        <span aria-hidden="true">🧠</span>
        <p>Couldn’t load your data — {loadError}</p>
        <button type="button" className="btn primary" onClick={reload}>
          Try again
        </button>
      </div>
    )
  }
  return (
    <HashRouter>
      <Shell>
        {loadError && <p className="sync-warning" role="alert">Refresh failed. Showing your last loaded data. <button type="button" className="btn small" onClick={reload}>Retry</button></p>}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/home" element={<Home />} />
          <Route path="/ideas" element={<Ideas />} />
          <Route path="/plan" element={<Plan />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </Shell>
    </HashRouter>
  )
}

function Gate() {
  const session = useSession()
  if (cloudEnabled) {
    if (session === undefined) return <Boot label="Checking session…" />
    if (session === null) return <SignIn />
  }
  return (
    <DataProvider key={session?.user.id ?? 'local'} owner={session?.user.id ?? 'local'}>
      <Loaded />
    </DataProvider>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <Gate />
      </ToastProvider>
    </ThemeProvider>
  )
}
