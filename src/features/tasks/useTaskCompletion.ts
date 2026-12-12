import { useToast } from '../../components/toast-context'
import { useData } from '../../data/data-context'
import type { Task } from '../../data/types'
import { todayKey } from '../../lib/dates'

export function useTaskCompletion() {
  const { execute } = useData()
  const toast = useToast()
  return async (task: Task, done = !task.done) => {
    const at = new Date().toISOString()
    const id = task.id
    try {
      await execute({ kind: 'completion', id, done, at, date: todayKey() })
      if (done) {
        const undo = () => {
          void execute({ kind: 'completion', id, done: false, at, date: todayKey(), expectedAt: at })
            .then(() => toast('Task restored'))
            .catch(() => toast('Couldn’t undo the completion', { label: 'Retry', run: undo }))
        }
        toast('Task completed', { label: 'Undo', run: undo })
      }
    } catch {
      toast('Couldn’t update the task')
    }
  }
}
