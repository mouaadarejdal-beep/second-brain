import { createContext, useContext } from 'react'

export type CaptureType = 'task' | 'idea' | 'note'
export const CaptureContext = createContext<(type?: CaptureType, date?: string, subject?: string) => void>(() => {})
export const useCapture = () => useContext(CaptureContext)
