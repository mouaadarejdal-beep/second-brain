import type { Op } from './ops'
import type { Attachment, Snapshot } from './types'

/** The persistence boundary for on-device, signed-in, and temporary demo workspaces. */
export interface Adapter {
  mode: 'local' | 'cloud' | 'demo'
  load(): Promise<Snapshot>
  /** Commit one operation and return the canonical snapshot when available. */
  commit(op: Op): Promise<Snapshot | void>
  /** Store a blob; returns a row patch (e.g. file_url) or null if queued. */
  putFile(att: Attachment, blob: Blob): Promise<Partial<Attachment> | null>
  /** Resolve something an <img>/<a> can load. */
  fileUrl(att: Attachment): Promise<string>
  deleteFile(att: Attachment): Promise<void>
}
