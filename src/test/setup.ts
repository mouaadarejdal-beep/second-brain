// Vitest environment shims for browser APIs jsdom doesn't provide,
// plus Testing Library DOM cleanup (not automatic without vitest globals).

import { afterEach } from 'vitest'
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
