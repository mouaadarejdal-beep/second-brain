import { useState } from 'react'
import { useData } from '../../data/data-context'

export function useOnboarding() {
  const { mode, owner, snap } = useData()
  const key = `sb.onboarding.${owner}`
  const [dismissed, setDismissed] = useState(() => {
    if (mode === 'demo') return true
    try { return localStorage.getItem(key) === 'dismissed' } catch { return false }
  })
  const hasWork = Object.entries(snap).some(([table, rows]) => table !== 'tags' && table !== 'preferences' && Array.isArray(rows) && rows.length > 0)
  return {
    visible: !dismissed && !hasWork,
    dismiss() {
      try { localStorage.setItem(key, 'dismissed') } catch { /* Dismiss it for the current visit. */ }
      setDismissed(true)
    },
  }
}
