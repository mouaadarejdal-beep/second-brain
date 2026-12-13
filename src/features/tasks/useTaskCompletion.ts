import { useToast } from '../../components/toast-context'
import { useData } from '../../data/data-context'
import type { Task } from '../../data/types'
import { dayInZone, deviceZone } from '../../lib/dates'

export function useTaskCompletion(onUndo?: (taskId: string) => void) {
  const { execute, snap } = useData()
  const toast = useToast()
  return async (task: Task, done = !task.done) => {
    const at = new Date().toISOString()
    const id = task.id
    const date = dayInZone(at, snap.preferences[0]?.report_zone ?? deviceZone())
    try {
      await execute({ kind: 'completion', id, done, at, date })
      if (done) {
        const undo = () => {
          void execute({ kind: 'completion', id, done: false, at, date, expectedAt: at })
            .then(() => {
              onUndo?.(id)
              toast('Task restored')
            })
            .catch(() => toast('Couldn’t undo the completion', { label: 'Retry', run: undo }))
        }
        toast('Task completed', { label: 'Undo', run: undo })
      }
    } catch {
      toast('Couldn’t update the task')
    }
  }
}
