import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ThemeContext } from './theme-context'
import type { ThemePref } from './theme-context'

const STORE_KEY = 'sb.theme'

function systemDark(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
}

function readPref(): ThemePref {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    return raw === 'light' || raw === 'dark' ? raw : 'system'
  } catch {
    // Let the workspace recovery screen render even when storage is blocked.
    return 'system'
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<ThemePref>(readPref)
  const [sysDark, setSysDark] = useState(systemDark)

  useEffect(() => {
    if (typeof matchMedia === 'undefined') return
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setSysDark(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const resolved: 'light' | 'dark' = pref === 'system' ? (sysDark ? 'dark' : 'light') : pref

  useEffect(() => {
    document.documentElement.dataset.theme = resolved
  }, [resolved])

  const api = useMemo(
    () => ({
      pref,
      resolved,
      setPref(p: ThemePref) {
        setPrefState(p)
        try { localStorage.setItem(STORE_KEY, p) } catch { /* Keep the theme for this session. */ }
      },
    }),
    [pref, resolved],
  )

  return <ThemeContext.Provider value={api}>{children}</ThemeContext.Provider>
}
