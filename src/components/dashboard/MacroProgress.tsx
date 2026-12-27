import {
  formatGrams,
  isOverTarget,
  overTargetAmount,
  progressPercent,
} from '../../utils/dashboardDisplay.ts'

export type MacroAccent = 'protein' | 'carbs' | 'fat'

interface MacroProgressProps {
  label: string
  consumed: number
  target: number
  accent: MacroAccent
}

const ACCENT: Record<MacroAccent, { bar: string; icon: string }> = {
  protein: { bar: 'bg-protein', icon: 'bg-accent-soft text-protein' },
  carbs: { bar: 'bg-carbs', icon: 'bg-water-soft text-carbs' },
  fat: { bar: 'bg-fat', icon: 'bg-warning-soft text-fat' },
}

export default function MacroProgress({
  label,
  consumed,
  target,
  accent,
}: MacroProgressProps) {
  const percent = progressPercent(consumed, target)
  const over = overTargetAmount(consumed, target)
  const overTarget = isOverTarget(consumed, target)
  const colors = ACCENT[accent]
  const share = target > 0 ? Math.round((consumed / target) * 100) : 0
  const valueAria = overTarget
    ? `${consumed} of ${target} grams, ${formatGrams(over)} grams over`
    : `${consumed} of ${target} grams`

  return (
    <div className="min-w-0">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${colors.icon}`}
        >
          {label.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[15px] font-semibold text-fg">{label}</p>
            <p
              className={`text-base font-semibold tabular-nums ${overTarget ? 'text-warning' : 'text-fg'}`}
            >
              {formatGrams(consumed)} / {formatGrams(target)} g
              <span className="ml-2 text-sm text-muted">{share}%</span>
            </p>
          </div>
          <div
            className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-track"
            role="progressbar"
            aria-label={`${label} consumed`}
            aria-valuemin={0}
            aria-valuemax={target}
            aria-valuenow={consumed}
            aria-valuetext={valueAria}
          >
            <div
              className={`h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none ${overTarget ? 'bg-warning' : colors.bar}`}
              style={{ width: `${percent}%` }}
            />
          </div>
          {overTarget && (
            <p className="mt-1 text-xs font-semibold text-warning">{formatGrams(over)} g over</p>
          )}
        </div>
      </div>
    </div>
  )
}
