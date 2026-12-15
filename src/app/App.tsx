import { useState } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '../components/ui'
import { useData } from '../data/data-context'
import { DataProvider } from '../data/provider'
import type { Adapter } from '../data/adapter'
import { demoAdapter } from '../data/demo'
import { localAdapter } from '../data/local'
import { remoteAdapter } from '../data/remote'
import { AlarmProvider } from '../features/alarm/AlarmProvider'
import { CaptureProvider } from '../features/capture/CaptureFAB'
import { FocusProvider } from '../features/focus/FocusProvider'
import { SignIn } from '../features/auth/SignIn'
import { GettingStarted } from '../features/auth/GettingStarted'
import type { WorkspaceActions } from '../features/auth/workspace'
import { useSession } from '../features/auth/session'
import { Home } from '../features/home/Home'
import { Notes } from '../features/notes/Notes'
import { Ideas } from '../features/ideas/Ideas'
import { Plan } from '../features/plan/Plan'
import { Today } from '../features/today/Today'
import { Todo } from '../features/tasks/Todo'
import { Program } from '../features/program/Program'
import { Study } from '../features/study/Study'
import { Sleep } from '../features/sleep/Sleep'
import { Sports } from '../features/sports/Sports'
import { Progress } from '../features/progress/Progress'
import { Stats } from '../features/stats/Stats'
import { accountClient, supabase } from '../lib/supabase'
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

function Loaded({ actions }: { actions: WorkspaceActions }) {
  const { mode, ready, loadError, hasSnapshot, reload } = useData()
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
  const workspace = <CaptureProvider><FocusProvider><Shell actions={actions}>
    {loadError && <p className="sync-warning" role="alert">Refresh failed. Showing your last loaded data. <button type="button" className="btn small" onClick={reload}>Retry</button></p>}
    <Routes>
      <Route path="/" element={<Today />} />
      <Route path="/todo" element={<Todo />} />
      <Route path="/program" element={<Program />} />
      <Route path="/notes" element={<Notes />} />
      <Route path="/study" element={<Study />} />
      <Route path="/sports" element={<Sports />} />
      <Route path="/sleep" element={<Sleep />} />
      <Route path="/progress" element={<Progress />} />
      <Route path="/home" element={<Home />} />
      <Route path="/ideas" element={<Ideas />} />
      <Route path="/plan" element={<Plan />} />
      <Route path="/stats" element={<Stats />} />
      <Route path="/welcome" element={<GettingStarted />} />
      <Route path="*" element={<Today />} />
    </Routes>
  </Shell></FocusProvider></CaptureProvider>
  return <HashRouter>{mode === 'demo' ? workspace : <AlarmProvider>{workspace}</AlarmProvider>}</HashRouter>
}

function Workspace({ owner, createAdapter, actions }: { owner: string; createAdapter: () => Adapter; actions: WorkspaceActions }) {
  const [adapter] = useState(createAdapter)
  return <ToastProvider><DataProvider owner={owner} adapter={adapter}>
    <Loaded actions={actions} />
  </DataProvider></ToastProvider>
}

function resetWorkspaceRoute() {
  window.history.replaceState(null, '', '#/')
}

function Gate() {
  const [override, setOverride] = useState<'device' | 'demo' | null>(null)
  const [returnToDevice, setReturnToDevice] = useState(false)
  const [demoRun, setDemoRun] = useState(0)
  const session = useSession(() => { if (!override) resetWorkspaceRoute() })

  function openDevice() {
    resetWorkspaceRoute()
    setOverride('device')
  }
  function openAccount() {
    resetWorkspaceRoute()
    setOverride(null)
  }
  function openDemo() {
    resetWorkspaceRoute()
    setReturnToDevice(override === 'device')
    setOverride('demo')
  }
  function exitDemo() {
    resetWorkspaceRoute()
    setOverride(returnToDevice ? 'device' : null)
  }
  function resetDemo() {
    resetWorkspaceRoute()
    setDemoRun((run) => run + 1)
  }

  if (override === 'demo') return <Workspace key={`demo:${demoRun}`} owner="demo" createAdapter={demoAdapter} actions={{ exitDemo, resetDemo }} />
  if (override === 'device' || !supabase) {
    return <Workspace key="device" owner="local" createAdapter={localAdapter} actions={{ openDemo, openAccount: supabase ? openAccount : undefined }} />
  }
  if (session === undefined) return <Boot label="Checking session…" />
  if (!session) return <SignIn onDemo={openDemo} onDevice={openDevice} />

  const owner = session.user.id
  const auth = supabase.auth
  const signOut = async () => {
    const { error } = await auth.signOut({ scope: 'local' })
    if (error) throw error
  }
  return <Workspace key={`account:${owner}`} owner={owner} createAdapter={() => remoteAdapter(accountClient(owner), owner, auth)}
    actions={{ email: session.user.email, openDemo, useDevice: openDevice, signOut }} />
}

export default function App() {
  return <ThemeProvider><Gate /></ThemeProvider>
}
