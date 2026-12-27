import {
  calorieBalanceLabel,
  isOverTarget,
  overTargetAmount,
  progressPercent,
  remainingOf,
} from '../../utils/dashboardDisplay.ts'
import { formatNumber } from '../../utils/format.ts'
import Card from '../ui/Card.tsx'
import ProgressRing from './ProgressRing.tsx'

interface CalorieProgressProps {
  consumed: number
  target: number
}

export default function CalorieProgress({ consumed, target }: CalorieProgressProps) {
  const over = isOverTarget(consumed, target)
  const percent = progressPercent(consumed, target)
  const remaining = remainingOf({ consumed, target })
  const overAmount = overTargetAmount(consumed, target)
  const balance = calorieBalanceLabel(consumed, target)
  const label = `${formatNumber(consumed)} of ${formatNumber(target)} kcal, ${balance}`
  const hero = over ? overAmount : remaining
  const heroCaption = over ? 'kcal over' : 'kcal remaining'
  const targetShare = target > 0 ? Math.round((consumed / target) * 100) : 0

  return (
    <Card className="flex h-full min-w-0 flex-col p-5 sm:p-6 lg:p-7">
      <h2 className="text-lg font-semibold tracking-tight text-fg">Calories</h2>
      <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row sm:items-center lg:gap-8">
        <div
          className="relative shrink-0"
          role="progressbar"
          aria-label="Calories consumed"
          aria-valuemin={0}
          aria-valuemax={target}
          aria-valuenow={consumed}
          aria-valuetext={label}
        >
          <ProgressRing
            percent={percent}
            size={196}
            strokeWidth={14}
            strokeClassName={over ? 'stroke-warning' : 'stroke-protein'}
            trackClassName="stroke-track"
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <p className="text-5xl font-extrabold tracking-tight text-fg tabular-nums">
              {formatNumber(hero)}
            </p>
            <p className="mt-1 text-sm font-medium text-muted">{heroCaption}</p>
          </div>
        </div>
        <dl className="grid w-full min-w-0 grid-cols-2 gap-4 sm:grid-cols-1">
          <div>
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Consumed</dt>
            <dd className="mt-1 text-3xl font-bold tabular-nums text-fg">
              {formatNumber(consumed)}
              <span className="ml-1 text-sm font-medium text-muted">kcal</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Daily target</dt>
            <dd className="mt-1 text-3xl font-bold tabular-nums text-fg">
              {formatNumber(target)}
              <span className="ml-1 text-sm font-medium text-muted">kcal</span>
            </dd>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p
              className={`inline-flex rounded-lg px-2.5 py-1 text-sm font-semibold ${
                over ? 'bg-warning-soft text-warning' : 'bg-accent-soft text-accent-text'
              }`}
            >
              {over ? balance : `${targetShare}% of daily target`}
            </p>
          </div>
        </dl>
      </div>
    </Card>
  )
}
