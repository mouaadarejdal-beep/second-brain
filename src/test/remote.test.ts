import type { SupabaseClient } from '@supabase/supabase-js'
import { expect, it, vi } from 'vitest'
import { remoteAdapter } from '../data/remote'

it('loads all records beyond the cloud row limit and reads under the current owner', async () => {
  const owner = 'owner'
  const tasks = Array.from({ length: 1051 }, (_, index) => ({ id: String(index).padStart(4, '0'), title: 'Task' }))
  const filter = vi.fn()
  const ranges = vi.fn()
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: owner } } } }) },
    from: (table: string) => ({
      select: () => ({
        eq: (field: string, value: string) => {
          filter(field, value)
          return {
            order: () => ({
              range: (first: number, last: number) => {
                if (table === 'tasks') ranges(first, last)
                // A lower server cap still requires all offset pages.
                const rows = table === 'tasks' ? tasks.slice(first, Math.min(first + 120, last + 1)) : []
                return Promise.resolve({ data: rows })
              },
            }),
          }
        },
      }),
    }),
  } as unknown as SupabaseClient
  const snapshot = await remoteAdapter(client, owner).load()
  expect(snapshot.tasks).toHaveLength(1051)
  expect(snapshot.tasks.at(-1)?.id).toBe('1050')
  expect(ranges).toHaveBeenCalledTimes(10)
  expect(filter.mock.calls.every((call) => call[0] === 'user_id' && call[1] === owner)).toBe(true)
})
