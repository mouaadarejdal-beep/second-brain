import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { cloudEnabled, supabase } from '../../lib/supabase'

/** undefined = still checking, null = signed out, Session = signed in. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(cloudEnabled ? undefined : null)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  return session
}
