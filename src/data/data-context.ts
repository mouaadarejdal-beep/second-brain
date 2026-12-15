import { createContext, useContext } from 'react'
import type { Attachment, Idea, Mood, Project, ProjectStep, Routine, Snapshot, Tag, Task } from './types'
import { emptySnapshot } from './types'
import type { FileJob } from '../lib/idb'
import type { Op } from './ops'
import type { Adapter } from './adapter'

export interface DataApi {
  snap: Snapshot
  ready: boolean
  loadError: string | null
  hasSnapshot: boolean
  owner: string
  execute(op: Op): Promise<void>
  mode: Adapter['mode']
  reload(): void

  addTask(input: { title: string; scheduled_date: string; tag_id?: string | null }): void
  updateTask(id: string, patch: Partial<Task>): void
  toggleTask(task: Task): void
  removeTask(task: Task): void

  addIdea(input: { content: string; tag_id?: string | null }): void
  updateIdea(id: string, patch: Partial<Idea>): void
  removeIdea(idea: Idea): void
  convertIdea(idea: Idea, scheduledDate: string): void

  addRoutine(title: string, tagId: string | null): void
  updateRoutine(id: string, patch: Partial<Routine>): void
  removeRoutine(id: string): void

  addProject(input: {
    name: string
    description?: string | null
    tag_id?: string | null
    target_date?: string | null
    idea_id?: string | null
  }): void
  updateProject(id: string, patch: Partial<Project>): void
  removeProject(id: string): void
  addStep(projectId: string, title: string): void
  updateStep(id: string, patch: Partial<ProjectStep>): void
  removeStep(id: string): void

  saveMood(date: string, mood: Mood): void

  addTag(name: string, color: string): void
  updateTag(id: string, patch: Partial<Tag>): void
  removeTag(id: string): void

  fileJobs: FileJob[]
  fileError: string | null
  retryFiles(): Promise<void>
  attach(parentType: Attachment['parent_type'], parentId: string, files: File[], subjectId?: string | null): Promise<void>
  removeAttachment(att: Attachment): void
  openAttachment(att: Attachment): Promise<void>
  attachmentUrl(att: Attachment): Promise<string>

}

const noop = () => {}

export const DataContext = createContext<DataApi>({
  snap: emptySnapshot(),
  ready: false,
  loadError: null,
  hasSnapshot: false,
  owner: 'local',
  execute: async () => {},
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
  addRoutine: noop,
  updateRoutine: noop,
  removeRoutine: noop,
  addProject: noop,
  updateProject: noop,
  removeProject: noop,
  addStep: noop,
  updateStep: noop,
  removeStep: noop,
  saveMood: noop,
  addTag: noop,
  updateTag: noop,
  removeTag: noop,
  fileJobs: [],
  fileError: null,
  retryFiles: async () => {},
  attach: async () => {},
  removeAttachment: noop,
  openAttachment: async () => {},
  attachmentUrl: async () => '',
})

export function useData(): DataApi {
  return useContext(DataContext)
}
