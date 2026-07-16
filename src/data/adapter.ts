import type { Op } from './ops'
import type { Attachment, Snapshot } from './types'

/**
 * Persistence boundary. Two implementations: `localAdapter` (on-device,
 * zero-setup) and `remoteAdapter` (Supabase cloud sync). The provider is
 * oblivious to which one it's talking to.
 */
export interface Adapter {
  mode: 'local' | 'cloud'
  load(): Promise<Snapshot>
  /** Persist one op; `next` is the full post-op snapshot (used by local). */
  commit(op: Op, next: Snapshot): Promise<void>
  /** Store a blob; returns a row patch (e.g. file_url) or null if queued. */
  putFile(att: Attachment, blob: Blob): Promise<Partial<Attachment> | null>
  /** Resolve something an <img>/<a> can load. */
  fileUrl(att: Attachment): Promise<string>
  deleteFile(att: Attachment): Promise<void>
}
