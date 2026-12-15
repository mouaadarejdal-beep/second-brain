import { useEffect, useEffectEvent, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { cloudEnabled, supabase } from '../../lib/supabase'

/** undefined = still checking, null = signed out, Session = signed in. */
export function useSession(onOwnerChanged: () => void): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(cloudEnabled ? undefined : null)

  const ownerChanged = useEffectEvent(onOwnerChanged)

  useEffect(() => {
    if (!supabase) return
    let initialized = false
    let owner: string | undefined
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'INITIAL_SESSION' && initialized) return
      const nextOwner = next?.user.id
      if (owner && owner !== nextOwner) ownerChanged()
      initialized = true
      owner = nextOwner
      setSession(next)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  return session
}
