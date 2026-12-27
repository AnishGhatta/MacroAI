import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { formatWaterLiters, isOverTarget, progressPercent } from '../../utils/dashboardDisplay.ts'
import {
  formatWaterMlAsLiters,
  parseWaterMlInput,
  QUICK_ADD_WATER_ML,
} from '../../utils/water.ts'
import Card from '../ui/Card.tsx'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'

interface WaterCardProps {
  consumedMl: number
  targetLiters: number
  onAdjust: (deltaMl: number) => boolean
}

const CHIP = `inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border px-1.5 text-sm font-semibold whitespace-nowrap ${CONTROL_MOTION} ${FOCUS_RING} disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40`

export default function WaterCard({
  consumedMl,
  targetLiters,
  onAdjust,
}: WaterCardProps) {
  const customId = useId()
  const customErrorId = `${customId}-error`
  const [customMl, setCustomMl] = useState('')
  const [customError, setCustomError] = useState<string | null>(null)

  const consumedLiters = consumedMl / 1000
  const consumedLabel = formatWaterMlAsLiters(consumedMl)
  const targetLabel = formatWaterLiters(targetLiters)
  const percent = progressPercent(consumedLiters, targetLiters)
  const over = isOverTarget(consumedLiters, targetLiters)
  const share = targetLiters > 0 ? Math.round((consumedLiters / targetLiters) * 100) : 0
  const valueText = over
    ? `${consumedLabel} of ${targetLabel} liters, over target`
    : `${consumedLabel} of ${targetLabel} liters`

  const handleCustom = (event: FormEvent) => {
    event.preventDefault()
    const parsed = parseWaterMlInput(customMl)
    if (parsed === null) {
      setCustomError('Enter a whole number of milliliters.')
      return
    }
    setCustomError(null)
    if (!onAdjust(parsed)) return
    setCustomMl('')
  }

  return (
    <Card className="flex h-full min-w-0 flex-col p-5 sm:p-6 lg:p-7">
      <div className="flex items-start justify-between gap-3">
        <h2 id="water-heading" className="text-lg font-semibold tracking-tight text-fg">
          Hydration
        </h2>
        <p className={`text-sm font-semibold tabular-nums ${over ? 'text-warning' : 'text-muted'}`}>
          {share}%
        </p>
      </div>
      <p
        className={`mt-4 text-4xl font-extrabold tracking-tight tabular-nums ${over ? 'text-warning' : 'text-fg'}`}
      >
        {consumedLabel}
        <span className="text-xl font-semibold text-muted"> / {targetLabel} L</span>
      </p>
      <div
        className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-track"
        role="progressbar"
        aria-label="Water consumed"
        aria-valuemin={0}
        aria-valuemax={targetLiters}
        aria-valuenow={consumedLiters}
        aria-valuetext={valueText}
      >
        <div
          className="h-full rounded-full bg-water transition-[width] duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        {QUICK_ADD_WATER_ML.map((amount) => (
          <button
            key={`add-${amount}`}
            type="button"
            className={`${CHIP} border-water-border bg-water-soft text-water hover:border-water`}
            onClick={() => onAdjust(amount)}
          >
            +{amount} mL
          </button>
        ))}
        <button
          type="button"
          className={`${CHIP} border-border bg-elevated text-fg-secondary hover:border-border-strong hover:bg-surface`}
          onClick={() => onAdjust(-250)}
          disabled={consumedMl === 0}
          aria-label="Remove 250 milliliters"
        >
          −250 mL
        </button>
      </div>

      <form className="mt-3 flex min-w-0 items-start gap-2" onSubmit={handleCustom}>
        <div className="min-w-0 flex-1">
          <label htmlFor={customId} className="sr-only">
            Custom water amount in milliliters
          </label>
          <input
            id={customId}
            inputMode="numeric"
            name="custom-water-ml"
            value={customMl}
            onChange={(event) => {
              setCustomMl(event.target.value)
              if (customError) setCustomError(null)
            }}
            placeholder="Custom mL"
            autoComplete="off"
            aria-invalid={customError ? true : undefined}
            aria-describedby={customError ? customErrorId : undefined}
            className={`h-11 w-full rounded-xl border bg-elevated px-3 text-sm text-fg placeholder:text-subtle focus:outline-2 focus:outline-offset-0 focus:outline-focus ${CONTROL_MOTION} ${
              customError ? 'border-danger' : 'border-border hover:border-border-strong'
            }`}
          />
          {customError && (
            <p id={customErrorId} className="mt-1.5 text-xs text-danger" role="alert">
              {customError}
            </p>
          )}
        </div>
        <button
          type="submit"
          className={`${CHIP} max-w-[5.5rem] flex-none border-border bg-elevated px-3 text-fg hover:border-border-strong hover:bg-surface`}
          aria-label="Add custom water amount"
        >
          Add
        </button>
      </form>
    </Card>
  )
}
