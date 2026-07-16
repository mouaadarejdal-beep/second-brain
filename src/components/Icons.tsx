// Hand-drawn inline icon set — one visual voice, zero dependencies.

import type { ReactNode } from 'react'

function Svg({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function IconHome({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h5v-6h4v6h5V9.5" />
    </Svg>
  )
}

export function IconBulb({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M9 18h6" />
      <path d="M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.5 10.9c.9.7 1.5 1.6 1.5 2.6h4c0-1 .6-1.9 1.5-2.6A6 6 0 0 0 12 3Z" />
    </Svg>
  )
}

export function IconCalendar({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M3 10h18" />
      <path d="M8 3v4M16 3v4" />
    </Svg>
  )
}

export function IconChart({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M4 20V10" />
      <path d="M10 20V4" />
      <path d="M16 20v-7" />
      <path d="M22 20H2" />
    </Svg>
  )
}

export function IconPlus({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  )
}

export function IconFlame({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M12 22c4 0 7-2.7 7-6.6 0-2.8-1.7-4.8-3.2-6.6C14.4 7.1 13.4 5.3 13 3c-2.4 1.3-3.9 3.3-3.6 6-1-.3-1.8-1-2.2-2.2C5.6 8.5 5 10.6 5 12.9 5 19.3 8 22 12 22Z" />
      <path d="M12 22c1.8 0 3-1.4 3-3.2 0-1.6-1-2.6-1.8-3.6-.6-.8-1-1.5-1.2-2.5-1.4.9-2 2.1-2 3.5-.9 0-1.3-.4-1.6-1-.3.7-.4 1.4-.4 2.1C8 20.5 10.2 22 12 22Z" />
    </Svg>
  )
}

export function IconClip({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="m21 12.5-8.5 8.3a5.6 5.6 0 0 1-7.8-8L13 4.7a3.7 3.7 0 0 1 5.2 5.2l-8.3 8a1.9 1.9 0 0 1-2.6-2.6l7.8-7.6" />
    </Svg>
  )
}

export function IconCamera({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M4 8h2.5L9 5h6l2.5 3H20a1.5 1.5 0 0 1 1.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 19V9.5A1.5 1.5 0 0 1 4 8Z" />
      <circle cx="12" cy="14" r="3.6" />
    </Svg>
  )
}

export function IconX({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  )
}

export function IconCheck({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="m4.5 12.5 5 5L19.5 7" />
    </Svg>
  )
}

export function IconChevronLeft({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="m14.5 5.5-6.5 6.5 6.5 6.5" />
    </Svg>
  )
}

export function IconChevronRight({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />
    </Svg>
  )
}

export function IconArrowRight({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M4 12h16" />
      <path d="m13 5 7 7-7 7" />
    </Svg>
  )
}

export function IconPencil({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M4 20h4L20.5 7.5a2.1 2.1 0 0 0-3-3L5 17Z" />
      <path d="m13.5 6.5 3 3" />
    </Svg>
  )
}

export function IconTrash({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M4 7h16" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
      <path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" />
    </Svg>
  )
}

export function IconGear({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19 12c0-.6.5-1.2 1.1-1.7-.2-.8-.5-1.5-1-2.2-.7.2-1.5.1-2-.4s-.6-1.3-.4-2c-.7-.4-1.4-.8-2.2-1-.4.7-1 1.2-1.7 1.2h-1.6c-.7 0-1.3-.5-1.7-1.1-.8.2-1.5.5-2.2 1 .2.7.1 1.5-.4 2s-1.3.6-2 .4c-.4.7-.8 1.4-1 2.2.7.4 1.2 1 1.2 1.7v1.6c0 .7-.5 1.3-1.1 1.7.2.8.5 1.5 1 2.2.7-.2 1.5-.1 2 .4s.6 1.3.4 2c.7.4 1.4.8 2.2 1 .4-.7 1-1.2 1.7-1.2h1.6c.7 0 1.3.5 1.7 1.1.8-.2 1.5-.5 2.2-1-.2-.7-.1-1.5.4-2s1.3-.6 2-.4c.4-.7.8-1.4 1-2.2-.7-.4-1.2-1-1.2-1.7V12Z" />
    </Svg>
  )
}

export function IconSun({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </Svg>
  )
}

export function IconMoon({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
    </Svg>
  )
}

export function IconMonitor({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M9 21h6M12 17v4" />
    </Svg>
  )
}

export function IconCompass({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5Z" />
    </Svg>
  )
}

export function IconArchive({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <rect x="3" y="4" width="18" height="5" rx="1.2" />
      <path d="M5 9v10a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V9" />
      <path d="M10 13h4" />
    </Svg>
  )
}

export function IconRepeat({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M17 2.5 20.5 6 17 9.5" />
      <path d="M3.5 11V9.5A3.5 3.5 0 0 1 7 6h13.5" />
      <path d="M7 21.5 3.5 18 7 14.5" />
      <path d="M20.5 13v1.5A3.5 3.5 0 0 1 17 18H3.5" />
    </Svg>
  )
}

export function IconLogOut({ size }: { size?: number }) {
  return (
    <Svg size={size}>
      <path d="M14 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8" />
      <path d="m16 8 4 4-4 4M20 12H9" />
    </Svg>
  )
}
