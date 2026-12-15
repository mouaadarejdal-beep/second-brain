import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

// Cloud sync is optional: with no keys in .env the app runs fully on-device.
// The anon key is safe to ship — Row-Level Security scopes every row.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null

export const cloudEnabled = supabase !== null

/** Each request gets a token from the current session only if it still belongs to this workspace. */
export function createAccountClient(authClient: SupabaseClient, projectUrl: string, key: string, owner: string, fetch?: typeof globalThis.fetch) {
  return createClient(projectUrl, key, {
    global: { fetch },
    async accessToken() {
      const { data, error } = await authClient.auth.getSession()
      if (error || data.session?.user.id !== owner) throw error ?? new Error('This workspace is no longer signed in.')
      return data.session.access_token
    },
  })
}

export function accountClient(owner: string) {
  if (!supabase || !url || !anonKey) throw new Error('Account sync is unavailable.')
  return createAccountClient(supabase, url, anonKey, owner)
}
