import { useLayoutEffect, useRef } from 'react'

export function useContentTransition<T extends HTMLElement>(selection: string, duration: number) {
  const ref = useRef<T>(null)
  const previous = useRef(selection)
  useLayoutEffect(() => {
    if (previous.current === selection) return
    previous.current = selection
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const animation = ref.current?.animate?.([{ opacity: 0.35 }, { opacity: 1 }], {
      duration, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    })
    return () => animation?.cancel()
  }, [selection, duration])
  return ref
}
