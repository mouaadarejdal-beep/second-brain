import { createContext, useContext } from 'react'
import type { Task } from '../../data/types'

export const FocusContext = createContext({
  start: (_mode: 'work' | 'break', _task?: Task, _subject?: string) => {},
})

export const useFocus = () => useContext(FocusContext)
