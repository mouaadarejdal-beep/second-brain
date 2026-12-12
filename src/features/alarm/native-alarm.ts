import { Capacitor, registerPlugin } from '@capacitor/core'

export type AlarmEvent = {
  eventId: string
  sessionId: string
  generation: number
  dismissedAt: number
  bedtimeAt: number
  zone: string
}

export type AlarmStatus = 'idle' | 'requested' | 'armed' | 'ringing' | 'missed' | 'blocked' | 'dismissed'
export type AlarmPermission = 'exact' | 'notifications' | 'channel'
export type Capabilities = {
  status: AlarmStatus
  exact: boolean
  notifications: boolean
  channel: boolean
  fullScreen: boolean
  wakeAt?: number
  zone?: string
  sessionId?: string
}

export const androidAlarm = Capacitor.getPlatform() === 'android' && Capacitor.isNativePlatform()
export const WakeAlarm = registerPlugin<{
  getCapabilities(options: { owner: string }): Promise<Capabilities>
  openPermissionSettings(options: { kind: AlarmPermission }): Promise<void>
  arm(options: { owner: string; sessionId: string; bedtimeAt: number; wakeAt: number; zone: string }): Promise<Pick<Capabilities, 'status' | 'wakeAt'>>
  cancel(options: { owner: string; sessionId: string }): Promise<void>
  getPendingEvents(options: { owner: string }): Promise<{ events: AlarmEvent[] }>
  acknowledge(options: { owner: string; eventId: string }): Promise<void>
}>('WakeAlarm')
