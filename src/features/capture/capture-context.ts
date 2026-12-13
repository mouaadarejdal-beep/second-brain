import { createContext, useContext } from 'react'

export type CaptureType = 'task' | 'idea' | 'note'
export const CaptureContext = createContext<(type?: CaptureType, date?: string, subject?: string, trigger?: HTMLElement) => void>(() => {})
export const useCapture = () => useContext(CaptureContext)
