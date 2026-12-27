import { homeHash } from '../../utils/homeRoute.ts'
import Card from '../ui/Card.tsx'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'

interface ProgressEmptyStateProps {
  title: string
  description: string
}

export default function ProgressEmptyState({ title, description }: ProgressEmptyStateProps) {
  return (
    <Card className="flex flex-col items-start gap-3">
      <h2 className="text-lg font-semibold tracking-tight text-fg">{title}</h2>
      <p className="text-sm text-muted">{description}</p>
      <a
        href={homeHash({ screen: 'dashboard', dateKey: null })}
        className={`inline-flex h-12 items-center justify-center rounded-xl bg-accent px-6 text-base font-semibold text-on-accent shadow-card hover:bg-accent-hover ${CONTROL_MOTION} ${FOCUS_RING}`}
      >
        Go to dashboard to log food
      </a>
    </Card>
  )
}
