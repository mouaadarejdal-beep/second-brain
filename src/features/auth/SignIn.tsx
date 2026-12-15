import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import './access.css'

export function SignIn({ onDemo, onDevice }: { onDemo: () => void; onDevice: () => void }) {
  const [creating, setCreating] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!supabase || inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const credentials = { email: email.trim(), password }
      if (creating) {
        const { data, error: failure } = await supabase.auth.signUp(credentials)
        if (failure) throw failure
        if (!data.session) {
          setMessage('Check your email to confirm your account, then sign in.')
          setCreating(false)
          setPassword('')
        }
      } else {
        const { error: failure } = await supabase.auth.signInWithPassword(credentials)
        if (failure) throw failure
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Account access failed. Please try again.')
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return <main className="access-page">
    <header className="access-header momentum-brand"><span className="momentum-mark" aria-hidden="true" />second brain</header>
    <div className="access-content">
      <form className="momentum-form momentum-card access-account" onSubmit={(event) => { void submit(event) }}>
        <h1 className="momentum-title">{creating ? 'Create an account' : 'Sign in'}</h1>
        <p className="muted">Sync your own workspace across devices.</p>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label>
        <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)}
          autoComplete={creating ? 'new-password' : 'current-password'} minLength={creating ? 6 : undefined} required /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        <button className="momentum-action" type="submit" disabled={busy}>
          {busy ? (creating ? 'Creating account…' : 'Signing in…') : creating ? 'Create account' : 'Sign in'}
        </button>
        <button className="btn" type="button" disabled={busy} onClick={() => {
          setCreating(!creating)
          setPassword('')
          setError('')
          setMessage('')
        }}>{creating ? 'Back to sign in' : 'Create an account'}</button>
      </form>
      <section className="momentum-card access-demo stack" aria-labelledby="access-demo-title">
        <h2 className="momentum-heading" id="access-demo-title">Try the demo</h2>
        <p>Explore Today, Program, and Progress with sample data. Demo changes are temporary.</p>
        <button type="button" className="momentum-action" disabled={busy} onClick={onDemo}>Open demo</button>
      </section>
      <button type="button" className="momentum-action secondary access-device" disabled={busy} onClick={onDevice}>Use on this device</button>
    </div>
  </main>
}
