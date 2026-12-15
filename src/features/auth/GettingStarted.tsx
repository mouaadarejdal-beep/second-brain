import { Link } from 'react-router-dom'
import { IconPlus } from '../../components/Icons'
import { useCapture } from '../capture/capture-context'

export function GettingStarted() {
  const capture = useCapture()
  return <div className="momentum-page">
    <header className="momentum-page-header"><h1 className="momentum-title">Get started</h1></header>
    <section className="momentum-card stack access-guide">
      <p>Capture a task, choose a day in Program, and start a focus session from Today. Progress brings your recorded activity together.</p>
      <div className="momentum-actions">
        <button type="button" className="momentum-action" onClick={(event) => capture('task', undefined, undefined, event.currentTarget)}>
          <IconPlus size={18} /> Capture a task
        </button>
        <Link to="/program" className="momentum-action secondary">Open Program</Link>
      </div>
      <Link to="/progress">View Progress</Link>
    </section>
  </div>
}
