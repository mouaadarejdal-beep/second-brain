import { createContext, useContext } from 'react'
import type { SleepEntry } from '../../data/types'
import type { Capabilities } from './native-alarm'

export const AlarmContext = createContext({
  capabilities: null as Capabilities | null,
  error: '',
  refresh: async () => {},
  arm: async (_record: SleepEntry, _time: string) => {},
  cancel: async (_id: string) => {},
})

export const useAlarm = () => useContext(AlarmContext)
