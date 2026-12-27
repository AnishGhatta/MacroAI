import type { WeighIn, WeightUnit } from '../../types/weight.ts'
import { formatWeightValue, formatWeighInDate } from '../../utils/weightDisplay.ts'
import Button from '../ui/Button.tsx'
import Dialog from '../ui/Dialog.tsx'

interface DeleteWeighInDialogProps {
  entry: WeighIn
  unit: WeightUnit
  saveError?: string | null
  onCancel: () => void
  onConfirm: () => void
}

export default function DeleteWeighInDialog({
  entry,
  unit,
  saveError,
  onCancel,
  onConfirm,
}: DeleteWeighInDialogProps) {
  return (
    <Dialog title="Delete weigh-in?" onClose={onCancel}>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Remove the {formatWeightValue(entry.weightLbs, unit)} weigh-in from{' '}
        {formatWeighInDate(entry.date)}? This cannot be undone.
      </p>
      {saveError && (
        <p className="mt-3 text-sm font-medium text-warning" role="alert">
          {saveError}
        </p>
      )}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" className="sm:min-w-[8rem]" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" variant="danger" className="sm:min-w-[8rem]" onClick={onConfirm}>
          Delete
        </Button>
      </div>
    </Dialog>
  )
}
