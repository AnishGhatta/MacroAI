import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import type { WeighIn, WeightUnit } from '../../types/weight.ts'
import { toLocalDateKey } from '../../utils/dates.ts'
import { roundTo } from '../../utils/units.ts'
import {
  convertDisplayedWeight,
  parseWeightForm,
  validateWeightForm,
  weightFromLbs,
} from '../../utils/weight.ts'
import { useDiscardGuard } from '../../hooks/useDiscardGuard.ts'
import Button from '../ui/Button.tsx'
import Dialog from '../ui/Dialog.tsx'
import DiscardChangesDialog from '../ui/DiscardChangesDialog.tsx'
import TextField from '../ui/TextField.tsx'
import { CONTROL_MOTION, FOCUS_RING } from '../ui/interactive.ts'

interface WeightLogDialogProps {
  today: Date
  displayUnit: WeightUnit
  existing: WeighIn | null
  existingDates: readonly string[]
  saveError?: string | null
  onClose: () => void
  onSave: (entry: WeighIn, unit: WeightUnit) => void
}

export default function WeightLogDialog({
  today,
  displayUnit,
  existing,
  existingDates,
  saveError,
  onClose,
  onSave,
}: WeightLogDialogProps) {
  const dateId = useId()
  const weightId = useId()
  const errorId = useId()
  const todayKey = toLocalDateKey(today)
  const [date, setDate] = useState(existing?.date ?? todayKey)
  const [unit, setUnit] = useState<WeightUnit>(displayUnit)
  const [canonicalLbs, setCanonicalLbs] = useState<number | null>(existing?.weightLbs ?? null)
  const [weight, setWeight] = useState(
    existing ? String(roundTo(weightFromLbs(existing.weightLbs, displayUnit), 1)) : '',
  )
  const [error, setError] = useState<string | null>(null)
  const editingDate = existing?.date ?? null
  const updatingExistingDate = existing === null && existingDates.includes(date)
  const validationEditingDate = editingDate ?? (updatingExistingDate ? date : null)
  const dateTaken = updatingExistingDate
    ? 'A weigh-in already exists for this date. Saving will update that existing record.'
    : null
  const initialWeight = existing
    ? String(roundTo(weightFromLbs(existing.weightLbs, displayUnit), 1))
    : ''
  const dirty = date !== (existing?.date ?? todayKey) || weight !== initialWeight || unit !== displayUnit
  const { confirmDiscard, requestClose, keepEditing, discard } = useDiscardGuard(dirty, onClose)

  const switchUnit = (next: WeightUnit) => {
    if (next === unit) return
    if (canonicalLbs !== null) {
      setWeight(String(roundTo(weightFromLbs(canonicalLbs, next), 1)))
    } else {
      const parsed = Number(weight)
      if (weight.trim() !== '' && Number.isFinite(parsed)) {
        setWeight(String(roundTo(convertDisplayedWeight(parsed, unit, next), 1)))
      }
    }
    setUnit(next)
    setError(null)
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const message = validateWeightForm(
      { date, weight, unit },
      today,
      existingDates,
      validationEditingDate,
    )
    if (message) {
      setError(message)
      return
    }
    const parsed = parseWeightForm(
      { date, weight, unit },
      today,
      existingDates,
      validationEditingDate,
    )
    if (!parsed) return
    onSave(parsed, unit)
  }

  return (
    <Dialog
      title={existing ? 'Edit weigh-in' : updatingExistingDate ? 'Update weigh-in' : 'Log weight'}
      onClose={requestClose}
    >
      <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
        <div>
          <label htmlFor={dateId} className="mb-1.5 block text-sm font-medium text-fg-secondary">
            Date
          </label>
          <input
            id={dateId}
            type="date"
            value={date}
            max={todayKey}
            onChange={(event) => {
              setDate(event.target.value)
              setError(null)
            }}
            className={`h-12 w-full rounded-xl border border-border bg-elevated px-3 text-base text-fg shadow-card ${FOCUS_RING}`}
          />
        </div>

        <TextField
          id={weightId}
          label="Weight"
          inputMode="decimal"
          value={weight}
          invalid={error !== null}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            const nextWeight = event.target.value
            setWeight(nextWeight)
            const parsed = Number(nextWeight)
            setCanonicalLbs(
              nextWeight.trim() !== '' && Number.isFinite(parsed)
                ? convertDisplayedWeight(parsed, unit, 'lb')
                : null,
            )
            setError(null)
          }}
        />

        <div role="radiogroup" aria-label="Weight unit" className="flex gap-2">
          {(['lb', 'kg'] as const).map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={unit === option}
              className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border text-sm font-semibold ${CONTROL_MOTION} ${FOCUS_RING} ${
                unit === option
                  ? 'border-accent-text bg-accent text-on-accent'
                  : 'border-border bg-elevated text-fg-secondary hover:bg-surface'
              }`}
              onClick={() => switchUnit(option)}
            >
              {option === 'lb' ? 'Pounds' : 'Kilograms'}
            </button>
          ))}
        </div>

        {dateTaken && !error && (
          <p className="text-sm text-muted">{dateTaken}</p>
        )}
        {error && (
          <p id={errorId} className="text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        {saveError && (
          <p className="text-sm font-medium text-warning" role="alert">
            {saveError}
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={requestClose}>
            Cancel
          </Button>
          <Button type="submit">
            {existing ? 'Save changes' : updatingExistingDate ? 'Update weigh-in' : 'Save weigh-in'}
          </Button>
        </div>
      </form>
      {confirmDiscard && (
        <DiscardChangesDialog onKeepEditing={keepEditing} onDiscard={discard} />
      )}
    </Dialog>
  )
}
