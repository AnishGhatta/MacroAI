import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'
import { formatDashboardDate } from '../../utils/dates.ts'

interface DateNavigatorProps {
  selectedDate: Date
  today: Date
  isToday: boolean
  canGoNext: boolean
  onPrevious: () => void
  onToday: () => void
  onNext: () => void
  className?: string
}

const BTN = `inline-flex size-11 items-center justify-center rounded-lg text-sm font-semibold ${CONTROL_MOTION} ${FOCUS_RING} disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40`

export default function DateNavigator({
  selectedDate,
  today,
  isToday,
  canGoNext,
  onPrevious,
  onToday,
  onNext,
  className = '',
}: DateNavigatorProps) {
  const selectedLabel = formatDashboardDate(selectedDate)

  return (
    <div
      role="group"
      aria-label="Choose a date"
      className={`inline-flex items-center rounded-xl border border-border bg-elevated p-1 ${className}`}
    >
      <button
        type="button"
        className={`${BTN} text-fg-secondary hover:bg-surface`}
        aria-label="Previous day"
        onClick={onPrevious}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M14.5 6 9 12l5.5 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      <button
        type="button"
        className={`inline-flex h-11 min-w-[4.75rem] items-center justify-center rounded-lg px-3 text-sm font-semibold ${CONTROL_MOTION} ${FOCUS_RING} ${
          isToday ? 'bg-accent text-on-accent' : 'text-fg-secondary hover:bg-surface'
        }`}
        aria-pressed={isToday}
        aria-current={isToday ? 'date' : undefined}
        onClick={onToday}
      >
        Today
      </button>
      <button
        type="button"
        className={`${BTN} text-fg-secondary hover:bg-surface`}
        onClick={onNext}
        disabled={!canGoNext}
        aria-label={
          canGoNext
            ? 'Next day'
            : `Next day unavailable. ${today.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} is the latest date.`
        }
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M9.5 6 15 12l-5.5 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      <span className="sr-only">Showing {selectedLabel}</span>
    </div>
  )
}
