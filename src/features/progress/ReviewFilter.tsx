import { Link } from 'react-router-dom'
import { LABELS, type reviewSelection } from '../../data/progress'

export function ReviewFilter({ review, clear }: { review: ReturnType<typeof reviewSelection>; clear: string }) {
  if (!review) return null
  return <div className="momentum-actions">
    <strong>{LABELS[review.category]} · {review.label}</strong>
    <Link className="btn small" to={clear}>Clear filter</Link>
    <Link className="btn small" to={review.back}>Back to Progress</Link>
  </div>
}
