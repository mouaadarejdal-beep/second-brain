import { remainingFocus, type ActiveFocus } from '../../data/focus'
import { useNow } from '../../lib/useNow'
import { FOCUS_MINUTES } from './focus-context'

export function FocusClock({ timer }: { timer: ActiveFocus | null }) {
  const now = useNow(timer?.deadline == null ? null : 250)
  const seconds = timer ? Math.ceil(remainingFocus(timer, now.valueOf()) / 1000) : FOCUS_MINUTES.work * 60
  return <span className="focus-digits" role="timer" aria-label={timer ? 'Time remaining' : 'Focus duration'}>
    {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
  </span>
}
