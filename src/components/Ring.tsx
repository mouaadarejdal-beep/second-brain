import { useId } from 'react'
import type { ReactNode } from 'react'

/**
 * Completion ring. pct === null renders an empty track ("no data" — a day
 * without tasks is not a perfect day).
 */
export function Ring({
  pct,
  size = 150,
  stroke = 11,
  children,
}: {
  pct: number | null
  size?: number
  stroke?: number
  children?: ReactNode
}) {
  const gradId = useId()
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = pct === null ? c : c - (c * Math.min(100, Math.max(0, pct))) / 100

  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--flame2)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--flame)' }} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          className="ring-prog"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  )
}
