import { useEffect, useRef } from 'react'

const COLORS = ['#F5A524', '#FF8A3C', '#7C8CF8', '#22C55E', '#EC4899']

/**
 * Small celebratory burst. Fires whenever `fireKey` increments past 0.
 * No-ops entirely under prefers-reduced-motion — callers show a static
 * state instead.
 */
export function ConfettiBurst({ fireKey }: { fireKey: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!fireKey) return
    if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    canvas.width = window.innerWidth
    canvas.height = window.innerHeight

    const cx = canvas.width / 2
    const cy = Math.min(canvas.height * 0.35, 320)
    const parts = Array.from({ length: 90 }, () => {
      const angle = Math.PI * (1.15 + Math.random() * 0.7) // upward fan
      const speed = 5 + Math.random() * 8
      return {
        x: cx + (Math.random() - 0.5) * 60,
        y: cy,
        vx: Math.cos(angle) * speed * (Math.random() > 0.5 ? 1 : -1),
        vy: Math.sin(angle) * speed,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        w: 5 + Math.random() * 4,
        h: 8 + Math.random() * 6,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      }
    })

    const started = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const elapsed = t - started
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      if (elapsed > 1400) return
      const fade = elapsed < 1000 ? 1 : 1 - (elapsed - 1000) / 400
      ctx.globalAlpha = Math.max(0, fade)
      for (const p of parts) {
        p.x += p.vx
        p.y += p.vy
        p.vy += 0.22 // gravity
        p.vx *= 0.99
        p.rot += p.vr
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.fillStyle = p.color
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
        ctx.restore()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [fireKey])

  return <canvas ref={ref} className="confetti" aria-hidden="true" />
}
