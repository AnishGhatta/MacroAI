import type { ReactNode } from 'react'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'
import { formatDashboardDate, greetingForHour } from '../../utils/dates.ts'
import { useState } from 'react'

interface DashboardHeaderProps {
  firstName: string
  date: Date
  toolbar?: ReactNode
  onLogFood: () => void
}

export default function DashboardHeader({
  firstName,
  date,
  toolbar,
  onLogFood,
}: DashboardHeaderProps) {
  const [greeting] = useState(() => greetingForHour(new Date().getHours()))

  return (
    <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-medium text-muted sm:text-base">{formatDashboardDate(date)}</p>
        <h1 className="mt-1.5 text-[2rem] font-extrabold tracking-tight text-fg sm:text-4xl lg:text-[2.75rem] lg:leading-tight">
          {greeting}, {firstName}
        </h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {toolbar}
        <button
          type="button"
          className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent shadow-card hover:bg-accent-hover ${CONTROL_MOTION} ${FOCUS_RING}`}
          onClick={onLogFood}
        >
          <span aria-hidden="true" className="text-lg leading-none">
            +
          </span>
          Log Food
        </button>
      </div>
    </header>
  )
}
