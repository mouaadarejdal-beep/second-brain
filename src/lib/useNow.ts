import { useEffect, useState } from 'react'

/** Current time, re-rendering every `ms` — keeps "today" and the 8pm gate live. */
export function useNow(ms: number | null): Date {
  const [, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (ms === null) return
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return new Date()
}
