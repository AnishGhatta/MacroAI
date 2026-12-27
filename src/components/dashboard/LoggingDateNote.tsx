import { formatDashboardDate, parseLocalDateKey } from '../../utils/dates.ts'

export default function LoggingDateNote({ dateKey }: { dateKey: string }) {
  const date = parseLocalDateKey(dateKey)
  if (!date) return null
  return (
    <p className="inline-flex min-h-8 items-center rounded-lg bg-surface px-2.5 text-sm font-medium text-fg-secondary">
      Logging to {formatDashboardDate(date)}
    </p>
  )
}
