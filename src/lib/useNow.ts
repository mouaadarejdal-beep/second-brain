import { useEffect, useState } from 'react'

/** Current time, re-rendering every `ms` — keeps "today" and the 8pm gate live. */
export function useNow(ms: number): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}
