import type { Note } from './types'

export function noteTitle(note: Note) {
  return note.title.trim() || note.body.trim().split('\n')[0].slice(0, 80)
}
