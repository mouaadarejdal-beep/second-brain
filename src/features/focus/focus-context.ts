import { createContext, useContext, type ReactNode } from 'react'
import type { ActiveFocus } from '../../data/focus'
import type { Task } from '../../data/types'

export const FOCUS_MINUTES = { work: 25, break: 5 }

export const FocusContext = createContext<{
  start: (mode: 'work' | 'break', task?: Task, subject?: string) => void
  timer: ActiveFocus | null
  todayControls?: ReactNode
  todayExpanded: boolean
  restoring: boolean
}>({ start: () => {}, timer: null, todayExpanded: false, restoring: false })

export const useFocus = () => useContext(FocusContext)
