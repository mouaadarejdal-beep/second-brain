import { createContext, useContext } from 'react'

/** Fire a transient toast message. */
export const ToastContext = createContext<(msg: string) => void>(() => {})

export function useToast(): (msg: string) => void {
  return useContext(ToastContext)
}
