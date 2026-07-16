import { createContext, useContext } from 'react'
import type { Attachment, Idea, Mood, Snapshot, Tag, Task } from './types'
import { emptySnapshot } from './types'

export interface DataApi {
  snap: Snapshot
  ready: boolean
  loadError: string | null
  mode: 'local' | 'cloud'
  reload(): void

  addTask(input: { title: string; scheduled_date: string; tag_id?: string | null }): void
  updateTask(id: string, patch: Partial<Task>): void
  toggleTask(task: Task): void
  removeTask(task: Task): void

  addIdea(input: { content: string; tag_id?: string | null }): void
  updateIdea(id: string, patch: Partial<Idea>): void
  removeIdea(idea: Idea): void
  convertIdea(idea: Idea, scheduledDate: string): void

  saveMood(date: string, mood: Mood): void

  addTag(name: string, color: string): void
  updateTag(id: string, patch: Partial<Tag>): void
  removeTag(id: string): void

  attach(parentType: 'task' | 'idea', parentId: string, files: File[]): Promise<void>
  removeAttachment(att: Attachment): void
  openAttachment(att: Attachment): Promise<void>
  attachmentUrl(att: Attachment): Promise<string>

  signOut(): void
}

const noop = () => {}

export const DataContext = createContext<DataApi>({
  snap: emptySnapshot(),
  ready: false,
  loadError: null,
  mode: 'local',
  reload: noop,
  addTask: noop,
  updateTask: noop,
  toggleTask: noop,
  removeTask: noop,
  addIdea: noop,
  updateIdea: noop,
  removeIdea: noop,
  convertIdea: noop,
  saveMood: noop,
  addTag: noop,
  updateTag: noop,
  removeTag: noop,
  attach: async () => {},
  removeAttachment: noop,
  openAttachment: async () => {},
  attachmentUrl: async () => '',
  signOut: noop,
})

export function useData(): DataApi {
  return useContext(DataContext)
}
