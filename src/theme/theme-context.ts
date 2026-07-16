import { createContext, useContext } from 'react'

export type ThemePref = 'system' | 'light' | 'dark'

export interface ThemeApi {
  pref: ThemePref
  resolved: 'light' | 'dark'
  setPref(p: ThemePref): void
}

export const ThemeContext = createContext<ThemeApi>({
  pref: 'system',
  resolved: 'light',
  setPref: () => {},
})

export function useTheme(): ThemeApi {
  return useContext(ThemeContext)
}
