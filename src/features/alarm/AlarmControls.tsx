import { useState } from 'react'
import { useData } from '../../data/data-context'
import { useAlarm } from './alarm-context'
import { androidAlarm, WakeAlarm } from './native-alarm'
import type { AlarmPermission, AlarmStatus } from './native-alarm'

const LABELS: Record<AlarmStatus, string> = {
  idle: 'No alarm armed', requested: 'Checking alarm', armed: 'Armed', ringing: 'Ringing',
  missed: 'Missed · enter your wake time', blocked: 'Alarm needs permission', dismissed: 'Dismissed',
}

export function AlarmControls({ time, onChange, pending, onArm, canCancel }: {
  time: string; onChange: (time: string) => void; pending: boolean; onArm?: () => void; canCancel: boolean
}) {
  const { capabilities, error, refresh, cancel } = useAlarm()
  const { mode } = useData()
  const [failure, setFailure] = useState('')
  if (!androidAlarm || mode === 'demo') return null
  const permissions: { key: AlarmPermission; label: string }[] = [
    { key: 'exact', label: 'Allow exact alarms' },
    { key: 'notifications', label: 'Allow notifications' },
    { key: 'channel', label: 'Enable the wake-up channel' },
  ]
  const ready = !!capabilities && capabilities.exact && capabilities.notifications && capabilities.channel
  return <div className="momentum-card stack">
    <h3 className="momentum-heading">Android wake-up alarm</h3>
    <label className="momentum-form">Wake-up time<input type="time" required value={time} onChange={(event) => onChange(event.target.value)} /></label>
    <p role="status">{capabilities ? LABELS[capabilities.status] : 'Checking Android alarm permissions…'}
      {capabilities?.status === 'armed' && capabilities.wakeAt && ` · ${new Date(capabilities.wakeAt).toLocaleString(undefined, { timeZone: capabilities.zone, timeZoneName: 'short' })}`}</p>
    {capabilities && permissions.filter(({ key }) => !capabilities[key]).map(({ key, label }) => (
      <button type="button" className="momentum-action secondary" key={key} onClick={() => {
        setFailure('')
        void WakeAlarm.openPermissionSettings({ kind: key }).catch(() => setFailure('Open Android Settings to update this permission.'))
      }}>{label}</button>
    ))}
    {capabilities && !ready && <p className="muted">You can still record bedtime and enter wake time manually.</p>}
    <div className="momentum-actions">
      {onArm && <button type="button" className="momentum-action" onClick={onArm} disabled={pending || !ready || !time}>Arm or replace alarm</button>}
      {canCancel && capabilities?.sessionId && ['armed', 'ringing', 'blocked', 'requested'].includes(capabilities.status) &&
        <button type="button" className="btn" disabled={pending} onClick={() => {
          setFailure('')
          void cancel(capabilities.sessionId!).catch(() => setFailure('Couldn’t cancel. Try again.'))
        }}>Cancel alarm</button>}
      <button type="button" className="btn" onClick={() => { void refresh() }}>Refresh alarm status</button>
    </div>
    {(failure || error) && <p role="alert">{failure || error}</p>}
  </div>
}
