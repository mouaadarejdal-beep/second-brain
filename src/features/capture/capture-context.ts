import { createContext, useContext } from 'react'

export type CaptureType = 'task' | 'idea'
export const CaptureContext = createContext<(type?: CaptureType, date?: string) => void>(() => {})
export const useCapture = () => useContext(CaptureContext)
