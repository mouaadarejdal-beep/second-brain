// Vitest environment shims for browser APIs jsdom doesn't provide,
// plus Testing Library DOM cleanup (not automatic without vitest globals).

import { afterEach, beforeEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(cleanup)

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList) as typeof window.matchMedia
}

// The local adapter's transaction contract is exercised through the app in jsdom.
// Browser smoke checks exercise the actual IndexedDB implementation.
const state = vi.hoisted(() => ({ snapshot: undefined as import('../data/types').Snapshot | undefined }))
vi.mock('../data/state-db', () => ({
  transactState: async (
    initial: () => import('../data/types').Snapshot,
    update?: (snapshot: import('../data/types').Snapshot) => import('../data/types').Snapshot,
  ) => {
    const current = state.snapshot ?? initial()
    state.snapshot = update ? update(current) : current
    return state.snapshot
  },
}))
beforeEach(() => { state.snapshot = undefined })
