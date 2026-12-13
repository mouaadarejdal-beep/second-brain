import { useLayoutEffect, useRef } from 'react'

type TaskPosition = { x: number; y: number; section: string | undefined }

export function useTodayTaskMotion() {
  const ref = useRef<HTMLDivElement>(null)
  const positions = useRef(new Map<string, TaskPosition>())
  const animations = useRef(new WeakMap<HTMLElement, Animation>())

  useLayoutEffect(() => {
    const current = new Map<string, TaskPosition>()
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const element of ref.current?.querySelectorAll<HTMLElement>('[data-today-task]') ?? []) {
      const id = element.dataset.todayTask
      if (!id) continue
      const previous = positions.current.get(id)
      const section = element.closest<HTMLElement>('[data-task-section]')?.dataset.taskSection
      const changesSection = previous && previous.section !== section
      if (changesSection) animations.current.get(element)?.cancel()
      const rect = element.getBoundingClientRect()
      const position = { x: rect.left + window.scrollX, y: rect.top + window.scrollY, section }
      current.set(id, position)
      if (!changesSection || reduceMotion || !element.animate) continue
      const deltaX = previous.x - position.x
      const deltaY = previous.y - position.y
      if (!deltaX && !deltaY) continue
      const quick = 'linear(0, .122, .352, .57, .736, .851, .922, .966, .988, .998, 1)'
      const easing = globalThis.CSS?.supports('animation-timing-function', quick) ? quick : 'cubic-bezier(0.2, 0.8, 0.2, 1)'
      animations.current.set(element, element.animate([
        { transform: `translate(${deltaX}px, ${deltaY}px)` },
        { transform: 'none' },
      ], { duration: 320, easing }))
    }
    positions.current = current
  })

  return ref
}
